-- Valeh AI Academy — conversations, messages (immutable archive), agent queue, memory

-- ---------------------------------------------------------------------------
-- Agents (global registry, read-only for clients)
-- ---------------------------------------------------------------------------
create table if not exists public.agents (
  id text primary key check (id in ('claude', 'gpt')),
  name text not null,
  provider text not null,
  roles text[] not null default '{}',
  mechanism text not null,
  created_at timestamptz not null default now()
);

insert into public.agents (id, name, provider, roles, mechanism) values
  ('claude', 'Claude', 'Anthropic (Claude Pro, Claude Code cloud scheduled task)',
   array['tutor', 'code', 'practice', 'questions', 'exam_simulation', 'error_review', 'english_practice'],
   'API trigger (/fire) -> new cloud session -> agent-api callback'),
  ('gpt', 'GPT Work', 'OpenAI (ChatGPT Plus, ChatGPT Work event-triggered task)',
   array['research', 'video_sources', 'notes_az', 'key_concepts_en', 'translation', 'documents', 'planning', 'certificates', 'stats_review'],
   'Draft PR in private repo -> ChatGPT event-triggered task -> PR comment -> GitHub webhook')
on conflict (id) do update set name = excluded.name, provider = excluded.provider, roles = excluded.roles, mechanism = excluded.mechanism;

-- ---------------------------------------------------------------------------
-- Conversations & messages
-- ---------------------------------------------------------------------------
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null default 'Yeni söhbət' check (char_length(title) between 1 and 200),
  course_id uuid references public.courses(id) on delete set null,
  lesson_id uuid references public.lessons(id) on delete set null,
  topic text check (char_length(topic) <= 200),
  default_mode text not null default 'AUTO' check (default_mode in ('AUTO', 'GPT', 'CLAUDE', 'BOTH')),
  bootstrap_checkpoint_id uuid,
  archived_at timestamptz,
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists conversations_owner on public.conversations (owner_id, coalesce(last_message_at, created_at) desc);
create trigger conversations_updated before update on public.conversations for each row execute function public.set_updated_at();

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system')),
  agent_id text references public.agents(id),
  content text not null check (char_length(content) between 1 and 100000),
  content_sha256 text not null default '',
  client_msg_id uuid,
  mode text check (mode in ('AUTO', 'GPT', 'CLAUDE', 'BOTH')),
  status text not null default 'saved' check (status in ('saved', 'queued', 'dispatched', 'answered', 'partial', 'failed', 'blocked')),
  task_group_id uuid,
  reply_to uuid references public.messages(id) on delete set null,
  metadata jsonb not null default '{}'::jsonb,
  fts tsvector generated always as (to_tsvector('simple', content)) stored,
  created_at timestamptz not null default now()
);
create unique index if not exists messages_client_id on public.messages (owner_id, client_msg_id) where client_msg_id is not null;
create index if not exists messages_conv_time on public.messages (conversation_id, created_at);
create index if not exists messages_owner_time on public.messages (owner_id, created_at desc);
create index if not exists messages_fts on public.messages using gin (fts);

-- Archive integrity: hash on insert, content immutable, deletes only through delete_my_data().
create or replace function public.messages_before_insert()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.content_sha256 := public.sha256_hex(new.content);
  return new;
end;
$$;
create trigger messages_hash before insert on public.messages for each row execute function public.messages_before_insert();

create or replace function public.messages_guard_update()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.content is distinct from old.content
     or new.role is distinct from old.role
     or new.agent_id is distinct from old.agent_id
     or new.conversation_id is distinct from old.conversation_id
     or new.owner_id is distinct from old.owner_id
     or new.created_at is distinct from old.created_at
     or new.content_sha256 is distinct from old.content_sha256 then
    raise exception 'Archived messages are immutable' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger messages_immutable before update on public.messages for each row execute function public.messages_guard_update();

create or replace function public.messages_guard_delete()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if coalesce(current_setting('app.allow_purge', true), '') <> 'on' then
    raise exception 'Archived messages can only be removed with delete_my_data()' using errcode = '42501';
  end if;
  return old;
end;
$$;
create trigger messages_no_delete before delete on public.messages for each row execute function public.messages_guard_delete();

-- ---------------------------------------------------------------------------
-- Source documents (URL cache — the same URL is not researched twice)
-- ---------------------------------------------------------------------------
create table if not exists public.source_documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  url text not null check (url ~ '^https://' and char_length(url) <= 2000),
  normalized_url text not null,
  kind text not null default 'web' check (kind in ('youtube', 'playlist', 'web', 'pdf', 'github', 'course')),
  title text,
  author text,
  lesson_id uuid references public.lessons(id) on delete set null,
  analysis text,
  analysis_by text check (analysis_by in ('claude', 'gpt', 'owner')),
  analyzed_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, normalized_url)
);
create trigger source_documents_updated before update on public.source_documents for each row execute function public.set_updated_at();

create table if not exists public.attachments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete set null,
  message_id uuid references public.messages(id) on delete set null,
  storage_path text not null check (storage_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9._-]{1,200}$'),
  file_name text not null check (char_length(file_name) between 1 and 200),
  mime_type text not null check (mime_type in ('application/pdf', 'image/png', 'image/jpeg', 'text/plain', 'text/markdown')),
  size_bytes int not null check (size_bytes between 1 and 10485760),
  sha256 text check (sha256 ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  unique (owner_id, storage_path)
);

-- ---------------------------------------------------------------------------
-- Agent queue
-- ---------------------------------------------------------------------------
create table if not exists public.agent_tasks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  agent_id text not null references public.agents(id),
  conversation_id uuid references public.conversations(id) on delete set null,
  source_message_id uuid references public.messages(id) on delete set null,
  source_type text not null default 'chat' check (source_type in ('chat', 'lesson', 'compact', 'command', 'smoke_test')),
  source_id uuid,
  group_id uuid,
  mode text not null check (mode in ('AUTO', 'GPT', 'CLAUDE', 'BOTH')),
  role_hint text not null default 'general' check (char_length(role_hint) <= 60),
  route_reason text check (char_length(route_reason) <= 300),
  status text not null default 'QUEUED' check (status in ('QUEUED', 'DISPATCHED', 'RUNNING', 'COMPLETED', 'FAILED', 'BLOCKED', 'CANCELLED')),
  idempotency_key text not null check (char_length(idempotency_key) between 8 and 200),
  instructions text check (char_length(instructions) <= 4000),
  context_chars int,
  provider_ref text check (char_length(provider_ref) <= 500),
  status_reason text check (char_length(status_reason) <= 1000),
  dispatch_count int not null default 0,
  dispatched_at timestamptz,
  started_at timestamptz,
  heartbeat_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, idempotency_key)
);
create index if not exists agent_tasks_owner_status on public.agent_tasks (owner_id, status, created_at desc);
create index if not exists agent_tasks_agent_status on public.agent_tasks (agent_id, status);
create index if not exists agent_tasks_group on public.agent_tasks (group_id) where group_id is not null;
create trigger agent_tasks_updated before update on public.agent_tasks for each row execute function public.set_updated_at();

create table if not exists public.task_events (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  task_id uuid not null references public.agent_tasks(id) on delete cascade,
  from_status text,
  to_status text not null,
  actor text not null default 'system',
  note text check (char_length(note) <= 1000),
  created_at timestamptz not null default now()
);
create index if not exists task_events_task on public.task_events (task_id, id);

-- Queue state machine (enforced in the database for every writer)
create or replace function public.task_transition_allowed(p_from text, p_to text)
returns boolean
language sql
immutable
set search_path = public, pg_temp
as $$
  select case p_from
    when 'QUEUED' then p_to in ('DISPATCHED', 'CANCELLED', 'BLOCKED')
    when 'DISPATCHED' then p_to in ('RUNNING', 'COMPLETED', 'FAILED', 'BLOCKED', 'CANCELLED')
    when 'RUNNING' then p_to in ('COMPLETED', 'FAILED', 'BLOCKED', 'CANCELLED')
    when 'BLOCKED' then p_to in ('QUEUED', 'CANCELLED')
    when 'FAILED' then p_to in ('QUEUED', 'CANCELLED')
    else false
  end;
$$;

create or replace function public.agent_tasks_guard()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'INSERT' then
    if coalesce(current_setting('app.restoring', true), '') = 'on' then
      return new;  -- restore_backup() re-inserts historical tasks as they were
    end if;
    if new.status <> 'QUEUED' then
      raise exception 'New tasks must start in QUEUED' using errcode = '22023';
    end if;
    if (select count(*) from public.agent_tasks t
        where t.owner_id = new.owner_id and t.created_at > now() - interval '1 hour') > 60 then
      raise exception 'Rate limit: too many agent tasks in one hour' using errcode = '54000';
    end if;
    insert into public.task_events (owner_id, task_id, from_status, to_status, actor, note)
    values (new.owner_id, new.id, null, 'QUEUED', 'system', new.route_reason);
    return new;
  end if;
  if new.owner_id is distinct from old.owner_id or new.agent_id is distinct from old.agent_id
     or new.idempotency_key is distinct from old.idempotency_key then
    raise exception 'Task identity fields are immutable' using errcode = '42501';
  end if;
  if new.status is distinct from old.status then
    if not public.task_transition_allowed(old.status, new.status) then
      raise exception 'Invalid task transition % -> %', old.status, new.status using errcode = '22023';
    end if;
    if new.status in ('COMPLETED', 'FAILED', 'BLOCKED', 'CANCELLED') then
      new.finished_at := now();
    end if;
    insert into public.task_events (owner_id, task_id, from_status, to_status, actor, note)
    values (new.owner_id, new.id, old.status, new.status,
            coalesce(nullif(current_setting('app.actor', true), ''), 'owner'), new.status_reason);
  end if;
  return new;
end;
$$;
create trigger agent_tasks_guard_ins after insert on public.agent_tasks for each row execute function public.agent_tasks_guard();
create trigger agent_tasks_guard_upd before update on public.agent_tasks for each row execute function public.agent_tasks_guard();
-- Trigger-only function: nobody may call it through the REST API (Supabase advisor 0028/0029).
revoke all on function public.agent_tasks_guard() from public, anon, authenticated;

create table if not exists public.agent_responses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  task_id uuid not null unique references public.agent_tasks(id) on delete cascade,
  agent_id text not null references public.agents(id),
  message_id uuid references public.messages(id) on delete set null,
  content text not null check (char_length(content) between 1 and 100000),
  content_sha256 text not null,
  sources jsonb not null default '[]'::jsonb,
  channel text not null check (channel in ('agent_api', 'github_webhook', 'manual_fallback')),
  accepted boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists agent_responses_owner on public.agent_responses (owner_id, created_at desc);

-- One-time capability tokens for agent callbacks (service role only)
create table if not exists private.task_capabilities (
  task_id uuid primary key references public.agent_tasks(id) on delete cascade,
  token_hash text not null,
  expires_at timestamptz not null,
  claimed_at timestamptz,
  used_at timestamptz
);
revoke all on private.task_capabilities from public, anon, authenticated;

-- Webhook replay protection (service role only)
create table if not exists private.webhook_deliveries (
  delivery_id text primary key check (char_length(delivery_id) between 8 and 100),
  event text not null,
  received_at timestamptz not null default now(),
  outcome text
);
revoke all on private.webhook_deliveries from public, anon, authenticated;

-- Integration secrets entered by the owner in Settings (write-only from the client)
create table if not exists private.integration_secrets (
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (name in ('CLAUDE_ROUTINE_TOKEN', 'GITHUB_TOKEN', 'GITHUB_WEBHOOK_SECRET')),
  value text not null check (char_length(value) between 16 and 500),
  updated_at timestamptz not null default now(),
  primary key (owner_id, name)
);
revoke all on private.integration_secrets from public, anon, authenticated;

create table if not exists public.integration_settings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  provider text not null check (provider in ('claude', 'gpt', 'gdrive', 'github_pages')),
  config jsonb not null default '{}'::jsonb,
  status text not null default 'NOT_CONFIGURED' check (status in ('NOT_CONFIGURED', 'CONFIGURED', 'VERIFIED', 'BLOCKED')),
  last_verified_at timestamptz,
  last_error text check (char_length(last_error) <= 1000),
  updated_at timestamptz not null default now(),
  unique (owner_id, provider)
);
create trigger integration_settings_updated before update on public.integration_settings for each row execute function public.set_updated_at();

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  level text not null default 'info' check (level in ('info', 'success', 'warning', 'error')),
  title text not null check (char_length(title) <= 200),
  body text check (char_length(body) <= 2000),
  link text check (char_length(link) <= 500),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_owner on public.notifications (owner_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Memory engine
-- ---------------------------------------------------------------------------
create table if not exists public.memory_checkpoints (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version int not null check (version > 0),
  kind text not null check (kind in ('day_end', 'compact_now', 'session')),
  day date not null,
  status text not null check (status in ('VERIFIED', 'PARTIAL', 'BLOCKED')),
  bootstrap_context text not null,
  gpt_summary text not null,
  claude_summary text not null,
  stats jsonb not null default '{}'::jsonb,
  checks jsonb not null default '{}'::jsonb,
  message_count int not null default 0,
  last_message_id uuid,
  archive_hash text,
  created_at timestamptz not null default now(),
  unique (owner_id, version)
);
create index if not exists memory_checkpoints_owner on public.memory_checkpoints (owner_id, version desc);

create table if not exists public.memory_entries (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tier text not null check (tier in ('working', 'compact', 'long_term')),
  kind text not null check (kind in ('concept', 'decision', 'weak_topic', 'strong_topic', 'level', 'open_task', 'next_step', 'term', 'agent_state', 'summary', 'note', 'fact')),
  title text not null check (char_length(title) between 1 and 200),
  content text not null default '' check (char_length(content) <= 20000),
  tags text[] not null default '{}',
  course_id uuid references public.courses(id) on delete set null,
  lesson_id uuid references public.lessons(id) on delete set null,
  importance int not null default 3 check (importance between 1 and 5),
  author text not null default 'system' check (author in ('owner', 'claude', 'gpt', 'system')),
  active boolean not null default true,
  version int not null default 1,
  checkpoint_id uuid references public.memory_checkpoints(id) on delete set null,
  fts tsvector generated always as (to_tsvector('simple', title || ' ' || content)) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists memory_entries_owner on public.memory_entries (owner_id, tier, kind) where active;
create index if not exists memory_entries_fts on public.memory_entries using gin (fts);
create unique index if not exists memory_entries_unique_active on public.memory_entries (owner_id, kind, lower(title)) where active and tier = 'compact';
create trigger memory_entries_updated before update on public.memory_entries for each row execute function public.set_updated_at();

create table if not exists public.memory_sources (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  memory_entry_id uuid references public.memory_entries(id) on delete cascade,
  checkpoint_id uuid references public.memory_checkpoints(id) on delete cascade,
  message_id uuid references public.messages(id) on delete cascade,
  first_message_id uuid references public.messages(id) on delete set null,
  last_message_id uuid references public.messages(id) on delete set null,
  message_count int,
  created_at timestamptz not null default now(),
  check (memory_entry_id is not null or checkpoint_id is not null),
  check (message_id is not null or (first_message_id is not null and last_message_id is not null))
);
create index if not exists memory_sources_entry on public.memory_sources (memory_entry_id);
create index if not exists memory_sources_checkpoint on public.memory_sources (checkpoint_id);

create table if not exists public.compact_runs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  run_type text not null check (run_type in ('day_end', 'compact_now')),
  day date not null,
  idempotency_key text not null,
  status text not null default 'RUNNING' check (status in ('RUNNING', 'VERIFIED', 'PARTIAL', 'BLOCKED')),
  checkpoint_id uuid references public.memory_checkpoints(id) on delete set null,
  steps jsonb not null default '[]'::jsonb,
  native_compact text not null default 'NOT_AVAILABLE' check (native_compact in ('NOT_AVAILABLE', 'REQUESTED', 'VERIFIED', 'FAILED')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  unique (owner_id, idempotency_key)
);
create index if not exists compact_runs_owner on public.compact_runs (owner_id, started_at desc);
