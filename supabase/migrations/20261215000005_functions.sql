-- Valeh AI Academy — RPC functions (owner) and service functions (edge functions only)

-- ===========================================================================
-- Shared helpers
-- ===========================================================================
create or replace function public.require_owner()
returns uuid
language plpgsql
stable
set search_path = public, pg_temp
as $$
declare v uuid := auth.uid();
begin
  if v is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  return v;
end;
$$;

create or replace function public.baku_today()
returns date
language sql
stable
set search_path = public, pg_temp
as $$ select (now() at time zone 'Asia/Baku')::date; $$;

-- OR-query of the most informative words (no paid embeddings; PostgreSQL FTS)
create or replace function public.keywords_tsquery(p_text text)
returns tsquery
language sql
immutable
set search_path = public, pg_temp
as $$
  select case when count(*) = 0 then null
              else to_tsquery('simple', string_agg(quote_literal(w) || ':*', ' | ')) end
  from (
    select distinct w
    from regexp_split_to_table(lower(regexp_replace(coalesce(p_text, ''), '[^[:alnum:]]+', ' ', 'g')), '\s+') as w
    where char_length(w) >= 4
    limit 12
  ) s;
$$;

create or replace function public.normalize_url(p_url text)
returns text
language plpgsql
immutable
set search_path = public, pg_temp
as $$
declare
  u text := lower(trim(p_url));
  vid text;
begin
  vid := substring(p_url from '(?:youtube\.com/watch\?(?:.*&)?v=|youtu\.be/|youtube\.com/embed/|youtube\.com/shorts/)([A-Za-z0-9_-]{11})');
  if vid is not null then
    return 'youtube:' || vid;
  end if;
  u := regexp_replace(u, '^https?://(www\.)?', '');
  u := regexp_replace(u, '#.*$', '');
  u := regexp_replace(u, '[?&](utm_[a-z]+|si|feature)=[^&]*', '', 'g');
  u := regexp_replace(u, '/+$', '');
  return u;
end;
$$;

-- ===========================================================================
-- Chat: enqueue a user message and its agent tasks in one transaction
-- ===========================================================================
create or replace function public.enqueue_message(
  p_conversation_id uuid,
  p_content text,
  p_mode text,
  p_agents text[],
  p_route_reason text,
  p_client_msg_id uuid,
  p_role_hints jsonb default '{}'::jsonb,
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner uuid := public.require_owner();
  v_msg public.messages;
  v_agent text;
  v_task_ids uuid[] := '{}';
  v_task_id uuid;
  v_group uuid;
begin
  if p_mode not in ('AUTO', 'GPT', 'CLAUDE', 'BOTH') then
    raise exception 'Invalid mode' using errcode = '22023';
  end if;
  if p_agents is null or cardinality(p_agents) > 2
     or exists (select 1 from unnest(p_agents) a where a not in ('claude', 'gpt'))
     or (select count(distinct a) from unnest(p_agents) a) <> cardinality(p_agents) then
    raise exception 'Invalid agent list' using errcode = '22023';
  end if;
  if p_mode = 'BOTH' and cardinality(p_agents) <> 2 then
    raise exception 'BOTH requires both agents' using errcode = '22023';
  end if;
  if p_mode in ('GPT', 'CLAUDE', 'AUTO') and cardinality(p_agents) > 1 then
    raise exception 'Only BOTH may use two agents' using errcode = '22023';
  end if;
  if p_client_msg_id is null then
    raise exception 'client_msg_id is required for idempotency' using errcode = '22023';
  end if;
  if not exists (select 1 from public.conversations c where c.id = p_conversation_id and c.owner_id = v_owner) then
    raise exception 'Conversation not found' using errcode = '42501';
  end if;
  if (select count(*) from public.messages m where m.owner_id = v_owner and m.role = 'user'
      and m.created_at > now() - interval '1 hour') >= 200 then
    raise exception 'Rate limit: too many messages in one hour' using errcode = '54000';
  end if;

  -- Idempotent replay: same client id returns the original message and tasks
  select * into v_msg from public.messages m where m.owner_id = v_owner and m.client_msg_id = p_client_msg_id;
  if found then
    return jsonb_build_object(
      'message_id', v_msg.id, 'duplicate', true,
      'task_ids', coalesce((select jsonb_agg(t.id order by t.agent_id) from public.agent_tasks t where t.source_message_id = v_msg.id), '[]'::jsonb));
  end if;

  v_group := case when cardinality(p_agents) = 2 then gen_random_uuid() else null end;

  insert into public.messages (owner_id, conversation_id, role, content, client_msg_id, mode, status, task_group_id, metadata)
  values (v_owner, p_conversation_id, 'user', p_content, p_client_msg_id, p_mode,
          case when cardinality(p_agents) = 0 then 'saved' else 'queued' end, v_group, coalesce(p_metadata, '{}'::jsonb))
  returning * into v_msg;

  foreach v_agent in array p_agents loop
    insert into public.agent_tasks (owner_id, agent_id, conversation_id, source_message_id, source_type, group_id, mode,
                                    role_hint, route_reason, idempotency_key)
    values (v_owner, v_agent, p_conversation_id, v_msg.id, 'chat', v_group, p_mode,
            coalesce(p_role_hints ->> v_agent, 'general'), left(p_route_reason, 300), 'msg:' || v_msg.id || ':' || v_agent)
    returning id into v_task_id;
    v_task_ids := v_task_ids || v_task_id;
  end loop;

  update public.conversations set last_message_at = now() where id = p_conversation_id;

  return jsonb_build_object('message_id', v_msg.id, 'duplicate', false, 'task_ids', to_jsonb(v_task_ids));
end;
$$;

-- Queue a task that is not a chat message (lesson analysis, compact summary request...)
create or replace function public.enqueue_task(
  p_agent text, p_source_type text, p_source_id uuid, p_role_hint text, p_instructions text,
  p_idempotency_key text, p_conversation_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner uuid := public.require_owner();
  v_id uuid;
begin
  if p_agent not in ('claude', 'gpt') or p_source_type not in ('lesson', 'compact', 'command') then
    raise exception 'Invalid task' using errcode = '22023';
  end if;
  if p_conversation_id is not null and not exists (select 1 from public.conversations c where c.id = p_conversation_id and c.owner_id = v_owner) then
    raise exception 'Conversation not found' using errcode = '42501';
  end if;
  insert into public.agent_tasks (owner_id, agent_id, conversation_id, source_type, source_id, mode, role_hint, instructions, idempotency_key, route_reason)
  values (v_owner, p_agent, p_conversation_id, p_source_type, p_source_id,
          case p_agent when 'claude' then 'CLAUDE' else 'GPT' end, coalesce(p_role_hint, 'general'), left(p_instructions, 4000),
          p_idempotency_key, 'explicit:' || p_source_type)
  on conflict (owner_id, idempotency_key) do nothing
  returning id into v_id;
  if v_id is null then
    select id into v_id from public.agent_tasks where owner_id = v_owner and idempotency_key = p_idempotency_key;
  end if;
  return v_id;
end;
$$;

create or replace function public.cancel_task(p_task_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner uuid := public.require_owner();
  v_task public.agent_tasks;
  v_note text;
begin
  select * into v_task from public.agent_tasks where id = p_task_id and owner_id = v_owner for update;
  if not found then raise exception 'Task not found' using errcode = '42501'; end if;
  if v_task.status in ('COMPLETED', 'CANCELLED') then
    return jsonb_build_object('status', v_task.status, 'changed', false);
  end if;
  v_note := case when v_task.status in ('DISPATCHED', 'RUNNING')
    then 'Queue cancelled. A provider run that already started cannot be stopped from here; stop it in the provider UI if needed. A late result will be stored as not accepted.'
    else 'Cancelled before dispatch.' end;
  perform set_config('app.actor', 'owner', true);
  update public.agent_tasks set status = 'CANCELLED', status_reason = v_note where id = p_task_id;
  insert into public.audit_logs (owner_id, actor, action, entity, entity_id, details)
  values (v_owner, 'owner', 'task.cancel', 'agent_task', p_task_id::text, jsonb_build_object('from', v_task.status));
  return jsonb_build_object('status', 'CANCELLED', 'changed', true, 'provider_run_may_continue', v_task.status in ('DISPATCHED', 'RUNNING'), 'note', v_note);
end;
$$;

create or replace function public.retry_task(p_task_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner uuid := public.require_owner();
  v_task public.agent_tasks;
begin
  select * into v_task from public.agent_tasks where id = p_task_id and owner_id = v_owner for update;
  if not found then raise exception 'Task not found' using errcode = '42501'; end if;
  if v_task.status not in ('BLOCKED', 'FAILED') then
    raise exception 'Only BLOCKED or FAILED tasks can be retried (owner action)' using errcode = '22023';
  end if;
  if exists (select 1 from public.agent_responses r where r.task_id = p_task_id) then
    raise exception 'Task already has a response' using errcode = '22023';
  end if;
  perform set_config('app.actor', 'owner', true);
  update public.agent_tasks set status = 'QUEUED', status_reason = 'Owner retry' where id = p_task_id;
  insert into public.audit_logs (owner_id, actor, action, entity, entity_id, details)
  values (v_owner, 'owner', 'task.retry', 'agent_task', p_task_id::text, jsonb_build_object('from', v_task.status));
  return jsonb_build_object('status', 'QUEUED');
end;
$$;

-- ===========================================================================
-- Commands: SAXLA / DAVAM / YOXLA
-- ===========================================================================
create or replace function public.set_dispatch_paused(p_paused boolean, p_reason text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner uuid := public.require_owner();
  v_queued int;
begin
  insert into public.system_state (owner_id) values (v_owner) on conflict (owner_id) do nothing;
  update public.system_state
     set dispatch_paused = p_paused,
         paused_at = case when p_paused then now() else null end,
         paused_reason = case when p_paused then left(coalesce(p_reason, 'SAXLA'), 200) else null end
   where owner_id = v_owner;
  select count(*) into v_queued from public.agent_tasks where owner_id = v_owner and status = 'QUEUED';
  insert into public.audit_logs (owner_id, actor, action, entity, details)
  values (v_owner, 'owner', case when p_paused then 'command.saxla' else 'command.davam' end, 'system_state',
          jsonb_build_object('queued', v_queued));
  return jsonb_build_object('dispatch_paused', p_paused, 'queued_tasks', v_queued,
    'running_tasks', (select count(*) from public.agent_tasks where owner_id = v_owner and status in ('DISPATCHED', 'RUNNING')),
    'note', case when p_paused then 'New dispatches stopped. Already running provider runs are not cancelled automatically.' else 'Dispatch resumed. Queued tasks are dispatched once; nothing is duplicated.' end);
end;
$$;

create or replace function public.archive_integrity_check()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner uuid := public.require_owner();
  v_total int;
  v_bad int;
  v_hash text;
begin
  select count(*), count(*) filter (where content_sha256 <> public.sha256_hex(content)),
         public.sha256_hex(coalesce(string_agg(content_sha256, '' order by created_at, id), ''))
    into v_total, v_bad, v_hash
    from public.messages where owner_id = v_owner;
  return jsonb_build_object('total_messages', v_total, 'mismatched', v_bad, 'archive_hash', v_hash, 'ok', v_bad = 0);
end;
$$;

create or replace function public.system_check()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner uuid := public.require_owner();
  v_state public.system_state;
  v_cp public.memory_checkpoints;
begin
  select * into v_state from public.system_state where owner_id = v_owner;
  select * into v_cp from public.memory_checkpoints where owner_id = v_owner order by version desc limit 1;
  return jsonb_build_object(
    'dispatch_paused', coalesce(v_state.dispatch_paused, false),
    'tasks', coalesce((select jsonb_object_agg(status, n) from (select status, count(*) n from public.agent_tasks where owner_id = v_owner group by status) s), '{}'::jsonb),
    'stale_running', (select count(*) from public.agent_tasks where owner_id = v_owner and status in ('DISPATCHED', 'RUNNING') and coalesce(heartbeat_at, dispatched_at) < now() - interval '30 minutes'),
    'last_checkpoint', case when v_cp.id is null then null else jsonb_build_object('version', v_cp.version, 'status', v_cp.status, 'created_at', v_cp.created_at) end,
    'archive', public.archive_integrity_check(),
    'integrations', coalesce((select jsonb_object_agg(provider, status) from public.integration_settings where owner_id = v_owner), '{}'::jsonb),
    'checked_at', now());
end;
$$;

-- ===========================================================================
-- Integrations: secrets are write-only from the client
-- ===========================================================================
create or replace function public.set_integration_secret(p_name text, p_value text)
returns jsonb
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare v_owner uuid := public.require_owner();
begin
  if p_name not in ('CLAUDE_ROUTINE_TOKEN', 'GITHUB_TOKEN', 'GITHUB_WEBHOOK_SECRET') then
    raise exception 'Unknown secret name' using errcode = '22023';
  end if;
  if p_value is null or char_length(trim(p_value)) = 0 then
    delete from private.integration_secrets where owner_id = v_owner and name = p_name;
  else
    if char_length(trim(p_value)) < 16 or char_length(trim(p_value)) > 500 or trim(p_value) ~ '\s' then
      raise exception 'Secret format rejected' using errcode = '22023';
    end if;
    insert into private.integration_secrets (owner_id, name, value) values (v_owner, p_name, trim(p_value))
    on conflict (owner_id, name) do update set value = excluded.value, updated_at = now();
  end if;
  insert into public.audit_logs (owner_id, actor, action, entity, details)
  values (v_owner, 'owner', 'secret.set', 'integration_secret', jsonb_build_object('name', p_name, 'cleared', p_value is null or char_length(trim(p_value)) = 0));
  return jsonb_build_object('name', p_name, 'stored', not (p_value is null or char_length(trim(p_value)) = 0));
end;
$$;

create or replace function public.integration_secret_status()
returns table (name text, updated_at timestamptz)
language sql
security definer
set search_path = public, private, pg_temp
as $$
  select s.name, s.updated_at from private.integration_secrets s where s.owner_id = auth.uid();
$$;

create or replace function public.set_integration_config(p_provider text, p_config jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner uuid := public.require_owner();
  v_clean jsonb;
begin
  if p_provider = 'claude' then
    if coalesce(p_config ->> 'fire_url', '') !~ '^https://api\.anthropic\.com/v1/claude_code/routines/trig_[A-Za-z0-9]{10,40}/fire$' then
      raise exception 'Fire URL must be https://api.anthropic.com/v1/claude_code/routines/<trig_id>/fire' using errcode = '22023';
    end if;
    v_clean := jsonb_build_object('fire_url', p_config ->> 'fire_url');
  elsif p_provider = 'gpt' then
    if coalesce(p_config ->> 'repo', '') !~ '^[A-Za-z0-9-]{1,39}/[A-Za-z0-9._-]{1,100}$' then
      raise exception 'Repository must be owner/name' using errcode = '22023';
    end if;
    v_clean := jsonb_build_object('repo', p_config ->> 'repo');
  elsif p_provider = 'gdrive' then
    v_clean := jsonb_build_object('folder_url', p_config ->> 'folder_url');
  else
    raise exception 'Unknown provider' using errcode = '22023';
  end if;
  insert into public.integration_settings (owner_id, provider, config, status)
  values (v_owner, p_provider, v_clean, 'CONFIGURED')
  on conflict (owner_id, provider) do update set config = excluded.config,
    status = case when public.integration_settings.status = 'VERIFIED' and public.integration_settings.config = excluded.config then 'VERIFIED' else 'CONFIGURED' end;
  insert into public.audit_logs (owner_id, actor, action, entity, details)
  values (v_owner, 'owner', 'integration.config', p_provider, v_clean);
  return v_clean;
end;
$$;

-- ===========================================================================
-- Memory search (PostgreSQL full-text, no embeddings)
-- ===========================================================================
create or replace function public.search_memory(p_query text, p_limit int default 20)
returns table (source text, id uuid, title text, snippet text, rank real, created_at timestamptz)
language plpgsql
stable
security invoker
set search_path = public, pg_temp
as $$
declare
  q tsquery := coalesce(websearch_to_tsquery('simple', coalesce(p_query, '')), public.keywords_tsquery(p_query));
  lim int := least(greatest(coalesce(p_limit, 20), 1), 100);
begin
  if q is null or q::text = '' then
    q := public.keywords_tsquery(p_query);
  end if;
  if q is null then return; end if;
  return query
  select * from (
    select 'message'::text, m.id, left(m.content, 80), ts_headline('simple', m.content, q, 'MaxWords=30,MinWords=10'), ts_rank(m.fts, q), m.created_at
      from public.messages m where m.owner_id = auth.uid() and m.fts @@ q
    union all
    select 'memory', e.id, e.title, ts_headline('simple', e.content, q, 'MaxWords=30,MinWords=10'), (ts_rank(e.fts, q) * 1.5)::real, e.created_at
      from public.memory_entries e where e.owner_id = auth.uid() and e.active and e.fts @@ q
    union all
    select 'note', n.id, n.title, ts_headline('simple', n.content, q, 'MaxWords=30,MinWords=10'), (ts_rank(n.fts, q) * 1.2)::real, n.created_at
      from public.notes n where n.owner_id = auth.uid() and n.fts @@ q
    union all
    select 'vocabulary', v.id, v.term, v.translation_az || coalesce(' — ' || v.definition, ''), ts_rank(v.fts, q), v.created_at
      from public.vocabulary v where v.owner_id = auth.uid() and v.fts @@ q
  ) r
  order by 5 desc, 6 desc
  limit lim;
end;
$$;

-- ===========================================================================
-- Spaced repetition (SM-2)
-- ===========================================================================
create or replace function public.review_flashcard(p_flashcard_id uuid, p_grade int, p_mode text default 'flashcard')
returns public.flashcards
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  c public.flashcards;
  v_ease numeric;
  v_interval int;
  v_reps int;
  v_lapses int;
begin
  perform public.require_owner();
  if p_grade < 0 or p_grade > 5 then raise exception 'grade 0..5' using errcode = '22023'; end if;
  select * into c from public.flashcards where id = p_flashcard_id for update;
  if not found then raise exception 'Flashcard not found' using errcode = '42501'; end if;
  v_ease := greatest(1.3, least(3.0, c.ease + (0.1 - (5 - p_grade) * (0.08 + (5 - p_grade) * 0.02))));
  if p_grade < 3 then
    v_reps := 0; v_interval := 1; v_lapses := c.lapses + 1;
  else
    v_reps := c.repetitions + 1; v_lapses := c.lapses;
    v_interval := case when v_reps = 1 then 1 when v_reps = 2 then 6 else greatest(1, round(c.interval_days * v_ease)::int) end;
  end if;
  insert into public.reviews (owner_id, flashcard_id, grade, mode, prev_interval, new_interval)
  values (c.owner_id, c.id, p_grade, coalesce(p_mode, 'flashcard'), c.interval_days, v_interval);
  update public.flashcards
     set ease = v_ease, interval_days = v_interval, repetitions = v_reps, lapses = v_lapses,
         due_at = now() + make_interval(days => v_interval), last_reviewed_at = now()
   where id = c.id
  returning * into c;
  if c.vocabulary_id is not null then
    update public.vocabulary
       set status = case when v_interval >= 21 then 'learned' when v_reps >= 2 then 'review' else 'learning' end,
           times_forgotten = times_forgotten + case when p_grade < 3 then 1 else 0 end
     where id = c.vocabulary_id;
  end if;
  return c;
end;
$$;

-- ===========================================================================
-- Daily plan generator (Python 25% / AI 30% / Practice 25% / English 20%)
-- ===========================================================================
create or replace function public.generate_daily_plan(p_date date default null, p_minutes int default null, p_source text default 'generator')
returns public.daily_plans
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner uuid := public.require_owner();
  v_date date := coalesce(p_date, public.baku_today());
  v_prof public.profiles;
  v_min int;
  v_prev public.daily_plans;
  v_prev_rate numeric := null;
  v_items jsonb := '[]'::jsonb;
  v_py public.lessons;
  v_ai record;
  v_ex public.exercises;
  v_due int;
  v_weak text;
  v_ai_share numeric := 0.30;
  v_review_share numeric := 0.0;
  v_plan public.daily_plans;
  v_carry jsonb := '[]'::jsonb;
begin
  select * into v_prof from public.profiles where id = v_owner;
  v_min := coalesce(p_minutes, v_prof.daily_minutes, 180);
  if v_min < 15 or v_min > 720 then raise exception 'minutes 15..720' using errcode = '22023'; end if;

  select * into v_prev from public.daily_plans where owner_id = v_owner and plan_date < v_date order by plan_date desc limit 1;
  if v_prev.id is not null and jsonb_array_length(v_prev.items) > 0 then
    select avg(case when (i ->> 'done')::boolean then 1 else 0 end) into v_prev_rate from jsonb_array_elements(v_prev.items) i;
    select coalesce(jsonb_agg(i || jsonb_build_object('carried', true, 'done', false)), '[]'::jsonb) into v_carry
      from jsonb_array_elements(v_prev.items) i
     where not coalesce((i ->> 'done')::boolean, false) and coalesce(i ->> 'category', '') in ('python', 'ai', 'practice');
  end if;
  if v_prev_rate is not null and v_prev_rate < 0.5 then
    v_ai_share := 0.20; v_review_share := 0.10;  -- less new material, more review
  end if;

  select * into v_py from public.lessons l
   where l.course_id = (select id from public.courses where slug = 'cs50p' and owner_id is null)
     and not exists (select 1 from public.lesson_progress p where p.lesson_id = l.id and p.owner_id = v_owner and p.status = 'completed')
   order by l.position limit 1;

  select c.slug, c.title, c.official_url into v_ai from public.courses c
   where c.owner_id is null and c.roadmap_month = coalesce(v_prof.current_month, 1) and c.slug <> 'cs50p'
   order by c.slug limit 1;

  select * into v_ex from public.exercises e where e.owner_id = v_owner and e.status in ('open', 'in_progress') order by e.created_at limit 1;
  select count(*) into v_due from public.flashcards f where f.owner_id = v_owner and f.due_at <= (v_date + 1)::timestamptz;
  select string_agg(title, ', ') into v_weak from (select title from public.memory_entries
    where owner_id = v_owner and active and kind = 'weak_topic' order by importance desc, updated_at desc limit 3) w;

  if extract(isodow from v_date) = 7 then
    v_items := jsonb_build_array(
      jsonb_build_object('id', 'review-cards', 'category', 'english', 'minutes', least(30, v_min), 'title', 'Flashcards təkrarı (' || v_due || ' kart)', 'done', false),
      jsonb_build_object('id', 'review-weak', 'category', 'review', 'minutes', least(30, greatest(v_min - 30, 0)), 'title', 'Zəif mövzuların təkrarı: ' || coalesce(v_weak, 'həftənin mövzuları'), 'done', false));
  else
    v_items := jsonb_build_array(
      jsonb_build_object('id', 'python', 'category', 'python', 'minutes', round(v_min * 0.25),
        'title', coalesce('CS50P: ' || v_py.title, 'CS50P — növbəti dərs'), 'lesson_id', v_py.id, 'url', coalesce(v_py.notes_url, v_py.video_url), 'done', false),
      jsonb_build_object('id', 'ai', 'category', 'ai', 'minutes', round(v_min * v_ai_share),
        'title', coalesce(v_ai.title, 'AI kursu'), 'course_slug', v_ai.slug, 'url', v_ai.official_url, 'done', false),
      jsonb_build_object('id', 'practice', 'category', 'practice', 'minutes', round(v_min * 0.25),
        'title', coalesce('Məşq: ' || v_ex.title, 'Müstəqil kod məşqi (rəsmi tapşırıqdan fərqli)'), 'exercise_id', v_ex.id, 'done', false),
      jsonb_build_object('id', 'english', 'category', 'english', 'minutes', round(v_min * 0.20),
        'title', 'Texniki ingilis dili: ' || v_due || ' kart + 5 yeni termin', 'done', false));
    if v_review_share > 0 then
      v_items := v_items || jsonb_build_array(jsonb_build_object('id', 'review', 'category', 'review', 'minutes', round(v_min * v_review_share),
        'title', 'Dünənki yarımçıq işlərin təkrarı', 'done', false));
    end if;
  end if;

  insert into public.daily_plans (owner_id, plan_date, total_minutes, is_rest_day, items, source, adjusted_from)
  values (v_owner, v_date, v_min, extract(isodow from v_date) = 7, v_items,
          coalesce(p_source, 'generator'), case when v_prev_rate is not null and v_prev_rate < 0.5 then v_prev.id end)
  on conflict (owner_id, plan_date) do update
    set total_minutes = excluded.total_minutes, is_rest_day = excluded.is_rest_day,
        -- keep done flags of items that still exist
        items = (select coalesce(jsonb_agg(case when exists (select 1 from jsonb_array_elements(public.daily_plans.items) o
                    where o ->> 'id' = n ->> 'id' and coalesce((o ->> 'done')::boolean, false))
                  then n || jsonb_build_object('done', true) else n end), '[]'::jsonb)
                 from jsonb_array_elements(excluded.items) n),
        source = excluded.source, adjusted_from = excluded.adjusted_from
  returning * into v_plan;

  if jsonb_array_length(v_carry) > 0 then
    update public.daily_plans set items = items || jsonb_build_array(jsonb_build_object('id', 'carry', 'category', 'review', 'minutes', 0,
      'title', 'Dünəndən qalan: ' || (select string_agg(c ->> 'title', '; ') from jsonb_array_elements(v_carry) c), 'done', false))
     where id = v_plan.id and not exists (select 1 from jsonb_array_elements(items) x where x ->> 'id' = 'carry');
    select * into v_plan from public.daily_plans where id = v_plan.id;
  end if;
  return v_plan;
end;
$$;

-- ===========================================================================
-- YENİ SESSİYA: new conversation that starts from the latest checkpoint (memory is kept)
-- ===========================================================================
create or replace function public.new_session(p_title text default null, p_course_id uuid default null, p_lesson_id uuid default null)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner uuid := public.require_owner();
  v_id uuid;
  v_cp uuid;
begin
  select id into v_cp from public.memory_checkpoints where owner_id = v_owner order by version desc limit 1;
  insert into public.conversations (owner_id, title, course_id, lesson_id, bootstrap_checkpoint_id)
  values (v_owner, coalesce(nullif(trim(p_title), ''), 'Yeni sessiya ' || to_char(now() at time zone 'Asia/Baku', 'DD.MM HH24:MI')),
          p_course_id, p_lesson_id, v_cp)
  returning id into v_id;
  update public.system_state set active_conversation_id = v_id where owner_id = v_owner;
  insert into public.audit_logs (owner_id, actor, action, entity, entity_id, details)
  values (v_owner, 'owner', 'command.yeni_sessiya', 'conversation', v_id::text, jsonb_build_object('checkpoint', v_cp));
  return v_id;
end;
$$;

-- ===========================================================================
-- Agent context builder (service role only) — minimum relevant context
-- ===========================================================================
create or replace function public.build_agent_context(p_task_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  t public.agent_tasks;
  p public.profiles;
  cp public.memory_checkpoints;
  conv public.conversations;
  src public.messages;
  budget int;
  v_recent jsonb;
  v_compact jsonb;
  v_related jsonb;
  v_lesson jsonb;
  v_sources jsonb;
  v_group jsonb;
  q tsquery;
  result jsonb;
begin
  select * into t from public.agent_tasks where id = p_task_id;
  if not found then raise exception 'Task not found'; end if;
  select * into p from public.profiles where id = t.owner_id;
  budget := case when p.token_saver then least(p.context_budget_chars, 4000) else p.context_budget_chars end;
  select * into conv from public.conversations where id = t.conversation_id;
  select * into src from public.messages where id = t.source_message_id;
  select * into cp from public.memory_checkpoints
   where owner_id = t.owner_id and (conv.bootstrap_checkpoint_id is null or version >= (select version from public.memory_checkpoints where id = conv.bootstrap_checkpoint_id))
   order by version desc limit 1;

  select coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'title', title, 'content', left(content, 300)) order by importance desc, updated_at desc), '[]'::jsonb)
    into v_compact
    from (select * from public.memory_entries where owner_id = t.owner_id and active and tier = 'compact'
          order by importance desc, updated_at desc limit case when p.token_saver then 6 else 15 end) e;

  -- recent conversation turns, newest last, trimmed to ~35% of the budget
  select coalesce(jsonb_agg(x order by x ->> 'at'), '[]'::jsonb) into v_recent from (
    select jsonb_build_object('role', role, 'agent', agent_id, 'at', created_at, 'content', left(content, 1500)) x,
           sum(least(char_length(content), 1500)) over (order by created_at desc) running
      from public.messages
     where conversation_id = t.conversation_id and (src.id is null or created_at <= src.created_at) and id is distinct from src.id
     order by created_at desc limit case when p.token_saver then 4 else 12 end
  ) r where running <= budget * 0.35;

  q := public.keywords_tsquery(left(coalesce(src.content, t.instructions, ''), 400));
  if q is not null then
    select coalesce(jsonb_agg(jsonb_build_object('source', s, 'title', title, 'snippet', snip)), '[]'::jsonb) into v_related from (
      select 'memory' s, title, left(content, 300) snip, ts_rank(fts, q) * 1.5 rk from public.memory_entries
       where owner_id = t.owner_id and active and fts @@ q
      union all
      select 'note', title, left(content, 300), ts_rank(fts, q) * 1.2 from public.notes where owner_id = t.owner_id and fts @@ q
      union all
      select 'message', left(content, 60), left(content, 300), ts_rank(fts, q) from public.messages
       where owner_id = t.owner_id and fts @@ q and conversation_id is distinct from t.conversation_id
      order by rk desc limit case when p.token_saver then 2 else 5 end) rel;
  end if;

  select jsonb_build_object('lesson', l.title, 'topic', l.topic, 'video_url', l.video_url, 'notes_url', l.notes_url,
                            'course', c.title, 'course_slug', c.slug, 'academic_policy_url', c.academic_policy_url)
    into v_lesson
    from public.lessons l join public.courses c on c.id = l.course_id
   where l.id = coalesce(conv.lesson_id, case when t.source_type = 'lesson' then t.source_id end);
  if v_lesson is null and conv.course_id is not null then
    select jsonb_build_object('course', c.title, 'course_slug', c.slug, 'academic_policy_url', c.academic_policy_url) into v_lesson
      from public.courses c where c.id = conv.course_id;
  end if;

  -- cached source analyses for URLs in the message (avoid researching the same URL twice)
  select coalesce(jsonb_agg(jsonb_build_object('url', d.url, 'title', d.title, 'analysis', left(d.analysis, 1500), 'analyzed_at', d.analyzed_at)), '[]'::jsonb)
    into v_sources
    from public.source_documents d
   where d.owner_id = t.owner_id and d.analysis is not null
     and d.normalized_url in (select public.normalize_url(u[1]) from regexp_matches(coalesce(src.content, t.instructions, ''), '(https://[^\s)>\]]+)', 'g') u);

  if t.group_id is not null then
    select jsonb_build_object('partner_agent', o.agent_id, 'partner_role', o.role_hint) into v_group
      from public.agent_tasks o where o.group_id = t.group_id and o.id <> t.id limit 1;
  end if;

  result := jsonb_build_object(
    'task', jsonb_build_object('id', t.id, 'agent', t.agent_id, 'mode', t.mode, 'role_hint', t.role_hint, 'source_type', t.source_type,
                               'instructions', t.instructions, 'route_reason', t.route_reason),
    'owner', jsonb_build_object('name', p.display_name, 'level', p.level, 'roadmap_month', p.current_month, 'language', 'az (English terms in parallel)', 'timezone', p.timezone),
    'message', case when src.id is null then null else jsonb_build_object('id', src.id, 'content', left(src.content, greatest(budget / 3, 2000))) end,
    'checkpoint', case when cp.id is null then null else jsonb_build_object('version', cp.version, 'day', cp.day,
       'bootstrap', left(cp.bootstrap_context, (budget * 0.25)::int),
       'agent_summary', left(case when t.agent_id = 'gpt' then cp.gpt_summary else cp.claude_summary end, (budget * 0.15)::int)) end,
    'compact_memory', v_compact,
    'recent_messages', coalesce(v_recent, '[]'::jsonb),
    'related', coalesce(v_related, '[]'::jsonb),
    'lesson', v_lesson,
    'cached_sources', v_sources,
    'both_mode', v_group,
    'budget_chars', budget);
  update public.agent_tasks set context_chars = char_length(result::text) where id = t.id;
  return result;
end;
$$;

-- ===========================================================================
-- Dispatch (service role only, called by the `bridge` edge function)
-- ===========================================================================
create or replace function public.dispatch_prepare(p_task_id uuid, p_owner uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, private, extensions, pg_temp
as $$
declare
  t public.agent_tasks;
  st public.system_state;
  v_token text;
  v_recent int;
begin
  select * into st from public.system_state where owner_id = p_owner for share;
  select * into t from public.agent_tasks where id = p_task_id and owner_id = p_owner for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if t.status <> 'QUEUED' then
    return jsonb_build_object('ok', false, 'reason', 'not_queued', 'status', t.status);
  end if;
  if coalesce(st.dispatch_paused, false) then
    return jsonb_build_object('ok', false, 'reason', 'paused');
  end if;
  select count(*) into v_recent from public.agent_tasks
   where owner_id = p_owner and agent_id = t.agent_id and dispatched_at > now() - interval '1 hour';
  if v_recent >= 25 then
    return jsonb_build_object('ok', false, 'reason', 'rate_limited', 'note', 'Hourly dispatch limit reached; task stays QUEUED.');
  end if;
  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into private.task_capabilities (task_id, token_hash, expires_at)
  values (t.id, public.sha256_hex(v_token), now() + interval '3 hours')
  on conflict (task_id) do update set token_hash = excluded.token_hash, expires_at = excluded.expires_at, claimed_at = null, used_at = null;
  perform set_config('app.actor', 'system', true);
  update public.agent_tasks set status = 'DISPATCHED', dispatched_at = now(), dispatch_count = dispatch_count + 1, status_reason = null
   where id = t.id;
  update public.messages set status = 'dispatched' where id = t.source_message_id and status = 'queued';
  return jsonb_build_object('ok', true, 'task_id', t.id, 'agent', t.agent_id, 'token', v_token, 'role_hint', t.role_hint);
end;
$$;

create or replace function public.dispatch_mark(p_task_id uuid, p_ok boolean, p_provider_ref text, p_reason text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare t public.agent_tasks;
begin
  select * into t from public.agent_tasks where id = p_task_id for update;
  if not found then return; end if;
  perform set_config('app.actor', 'system', true);
  if p_ok then
    update public.agent_tasks set provider_ref = left(p_provider_ref, 500) where id = p_task_id;
  elsif t.status = 'DISPATCHED' then
    update public.agent_tasks set status = 'BLOCKED', status_reason = left(p_reason, 1000) where id = p_task_id;
    update public.messages set status = 'blocked' where id = t.source_message_id;
    insert into public.notifications (owner_id, level, title, body)
    values (t.owner_id, 'warning', 'Agent tapşırığı bloklandı (' || t.agent_id || ')', left(p_reason, 2000));
  end if;
  perform private.audit(t.owner_id, 'system', case when p_ok then 'task.dispatched' else 'task.dispatch_blocked' end,
                        'agent_task', p_task_id::text, jsonb_build_object('ref', p_provider_ref, 'reason', p_reason));
end;
$$;

-- Validate a capability token (constant-time comparison is done on hashes)
create or replace function private.check_capability(p_task_id uuid, p_token text, p_for_submit boolean)
returns boolean
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare c private.task_capabilities;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return false; end if;
  select * into c from private.task_capabilities where task_id = p_task_id for update;
  if not found or c.token_hash <> public.sha256_hex(p_token) or c.expires_at < now() then return false; end if;
  if p_for_submit and c.used_at is not null then return false; end if;
  return true;
end;
$$;

create or replace function public.agent_claim(p_task_id uuid, p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare t public.agent_tasks;
begin
  if not private.check_capability(p_task_id, p_token, false) then
    return jsonb_build_object('ok', false, 'reason', 'invalid_or_expired_token');
  end if;
  select * into t from public.agent_tasks where id = p_task_id for update;
  if t.status = 'DISPATCHED' then
    perform set_config('app.actor', 'agent:' || t.agent_id, true);
    update public.agent_tasks set status = 'RUNNING', started_at = now(), heartbeat_at = now() where id = t.id;
    update private.task_capabilities set claimed_at = now() where task_id = t.id;
  elsif t.status <> 'RUNNING' then
    return jsonb_build_object('ok', false, 'reason', 'task_not_active', 'status', t.status);
  end if;
  return jsonb_build_object('ok', true, 'context', public.build_agent_context(t.id));
end;
$$;

create or replace function public.agent_heartbeat(p_task_id uuid, p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
begin
  if not private.check_capability(p_task_id, p_token, true) then
    return jsonb_build_object('ok', false, 'reason', 'invalid_or_expired_token');
  end if;
  update public.agent_tasks set heartbeat_at = now() where id = p_task_id and status = 'RUNNING';
  return jsonb_build_object('ok', true);
end;
$$;

-- Store an agent result exactly once and correlate it to the task / message / conversation
create or replace function private.store_agent_result(
  p_task_id uuid, p_status text, p_content text, p_sources jsonb, p_terms jsonb, p_memory jsonb, p_channel text
)
returns jsonb
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare
  t public.agent_tasks;
  v_msg_id uuid;
  v_resp_id uuid;
  v_accepted boolean;
  v_item jsonb;
  v_entry uuid;
  v_group_open int;
begin
  if p_status not in ('COMPLETED', 'FAILED', 'BLOCKED') then
    return jsonb_build_object('ok', false, 'reason', 'invalid_status');
  end if;
  select * into t from public.agent_tasks where id = p_task_id for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select id, message_id into v_resp_id, v_msg_id from public.agent_responses where task_id = p_task_id;
  if v_resp_id is not null then
    return jsonb_build_object('ok', true, 'duplicate', true, 'response_id', v_resp_id, 'message_id', v_msg_id);
  end if;
  v_accepted := t.status in ('DISPATCHED', 'RUNNING');
  if not v_accepted and t.status <> 'CANCELLED' then
    return jsonb_build_object('ok', false, 'reason', 'task_not_active', 'status', t.status);
  end if;
  p_content := left(coalesce(nullif(trim(p_content), ''), '(boş cavab)'), 100000);

  if t.conversation_id is not null then
    insert into public.messages (owner_id, conversation_id, role, agent_id, content, status, task_group_id, reply_to, metadata)
    values (t.owner_id, t.conversation_id, 'assistant', t.agent_id, p_content,
            case p_status when 'COMPLETED' then 'answered' when 'BLOCKED' then 'blocked' else 'failed' end,
            t.group_id, t.source_message_id,
            jsonb_build_object('task_id', t.id, 'channel', p_channel, 'accepted', v_accepted, 'role_hint', t.role_hint,
                               'sources', coalesce(p_sources, '[]'::jsonb)))
    returning id into v_msg_id;
    update public.conversations set last_message_at = now() where id = t.conversation_id;
  end if;

  insert into public.agent_responses (owner_id, task_id, agent_id, message_id, content, content_sha256, sources, channel, accepted)
  values (t.owner_id, t.id, t.agent_id, v_msg_id, p_content, public.sha256_hex(p_content),
          coalesce(p_sources, '[]'::jsonb), p_channel, v_accepted)
  returning id into v_resp_id;

  if v_accepted then
    perform set_config('app.actor', 'agent:' || t.agent_id, true);
    update public.agent_tasks set status = p_status, status_reason = case when p_status = 'COMPLETED' then null else left(p_content, 1000) end
     where id = t.id;

    -- Terms proposed by the agent go to memory (compact moves them to the vocabulary)
    for v_item in select * from jsonb_array_elements(coalesce(p_terms, '[]'::jsonb)) limit 30 loop
      if coalesce(v_item ->> 'term', '') <> '' and coalesce(v_item ->> 'az', '') <> '' then
        insert into public.memory_entries (owner_id, tier, kind, title, content, author, tags)
        values (t.owner_id, 'working', 'term', left(v_item ->> 'term', 120),
                jsonb_build_object('az', left(v_item ->> 'az', 200), 'pron', left(v_item ->> 'pron', 120),
                                   'definition', left(v_item ->> 'definition', 1000), 'example_en', left(v_item ->> 'example_en', 500))::text,
                t.agent_id, array['term'])
        returning id into v_entry;
        insert into public.memory_sources (owner_id, memory_entry_id, message_id) values (t.owner_id, v_entry, coalesce(t.source_message_id, v_msg_id));
      end if;
    end loop;

    for v_item in select * from jsonb_array_elements(coalesce(p_memory, '[]'::jsonb)) limit 20 loop
      if coalesce(v_item ->> 'kind', '') in ('concept', 'decision', 'weak_topic', 'strong_topic', 'open_task', 'next_step', 'fact')
         and coalesce(v_item ->> 'title', '') <> '' then
        insert into public.memory_entries (owner_id, tier, kind, title, content, author, importance)
        values (t.owner_id, 'working', v_item ->> 'kind', left(v_item ->> 'title', 200), left(coalesce(v_item ->> 'content', ''), 2000), t.agent_id,
                least(greatest(coalesce((v_item ->> 'importance')::int, 3), 1), 5))
        returning id into v_entry;
        insert into public.memory_sources (owner_id, memory_entry_id, message_id) values (t.owner_id, v_entry, coalesce(t.source_message_id, v_msg_id));
      end if;
    end loop;

    if t.source_message_id is not null then
      select count(*) into v_group_open from public.agent_tasks o
       where o.source_message_id = t.source_message_id and o.status in ('QUEUED', 'DISPATCHED', 'RUNNING');
      update public.messages set status = case when v_group_open = 0 then 'answered' else 'partial' end where id = t.source_message_id;
    end if;
  end if;

  update private.task_capabilities set used_at = now() where task_id = t.id;
  perform private.audit(t.owner_id, ('agent:' || t.agent_id), 'task.result', 'agent_task', t.id::text,
                        jsonb_build_object('status', p_status, 'channel', p_channel, 'accepted', v_accepted));
  return jsonb_build_object('ok', true, 'duplicate', false, 'response_id', v_resp_id, 'message_id', v_msg_id, 'accepted', v_accepted);
end;
$$;

create or replace function public.agent_submit(p_task_id uuid, p_token text, p_status text, p_content text,
                                               p_sources jsonb default '[]', p_terms jsonb default '[]', p_memory jsonb default '[]')
returns jsonb
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare v_existing uuid;
begin
  select id into v_existing from public.agent_responses where task_id = p_task_id;
  if v_existing is not null then
    return jsonb_build_object('ok', true, 'duplicate', true, 'response_id', v_existing);
  end if;
  if not private.check_capability(p_task_id, p_token, true) then
    return jsonb_build_object('ok', false, 'reason', 'invalid_or_expired_token');
  end if;
  return private.store_agent_result(p_task_id, p_status, p_content, p_sources, p_terms, p_memory, 'agent_api');
end;
$$;

-- GitHub webhook result (signature already verified by the edge function)
create or replace function public.github_result(p_delivery_id text, p_event text, p_task_id uuid, p_content text, p_status text default 'COMPLETED')
returns jsonb
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare v_res jsonb;
begin
  insert into private.webhook_deliveries (delivery_id, event) values (p_delivery_id, p_event)
  on conflict (delivery_id) do nothing;
  if not found then
    return jsonb_build_object('ok', true, 'duplicate_delivery', true);
  end if;
  if not exists (select 1 from public.agent_tasks where id = p_task_id and agent_id = 'gpt') then
    update private.webhook_deliveries set outcome = 'unknown_task' where delivery_id = p_delivery_id;
    return jsonb_build_object('ok', false, 'reason', 'unknown_task');
  end if;
  v_res := private.store_agent_result(p_task_id, p_status, p_content, '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, 'github_webhook');
  update private.webhook_deliveries set outcome = v_res ->> 'ok' where delivery_id = p_delivery_id;
  return v_res;
end;
$$;

create or replace function public.webhook_seen(p_delivery_id text, p_event text, p_outcome text)
returns boolean
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
begin
  insert into private.webhook_deliveries (delivery_id, event, outcome) values (p_delivery_id, p_event, p_outcome)
  on conflict (delivery_id) do nothing;
  return not found;
end;
$$;

create or replace function public.get_integration_secret(p_owner uuid, p_name text)
returns text
language sql
security definer
set search_path = public, private, pg_temp
as $$
  select value from private.integration_secrets where owner_id = p_owner and name = p_name;
$$;

create or replace function public.mark_integration(p_owner uuid, p_provider text, p_status text, p_error text)
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  insert into public.integration_settings (owner_id, provider, status, last_error, last_verified_at)
  values (p_owner, p_provider, p_status, left(p_error, 1000), case when p_status = 'VERIFIED' then now() end)
  on conflict (owner_id, provider) do update
    set status = excluded.status, last_error = excluded.last_error,
        last_verified_at = coalesce(excluded.last_verified_at, public.integration_settings.last_verified_at);
$$;

-- ===========================================================================
-- Grants
-- ===========================================================================
revoke all on function public.enqueue_message(uuid, text, text, text[], text, uuid, jsonb, jsonb) from public, anon;
revoke all on function public.enqueue_task(text, text, uuid, text, text, text, uuid) from public, anon;
revoke all on function public.cancel_task(uuid) from public, anon;
revoke all on function public.retry_task(uuid) from public, anon;
revoke all on function public.set_dispatch_paused(boolean, text) from public, anon;
revoke all on function public.archive_integrity_check() from public, anon;
revoke all on function public.system_check() from public, anon;
revoke all on function public.set_integration_secret(text, text) from public, anon;
revoke all on function public.integration_secret_status() from public, anon;
revoke all on function public.set_integration_config(text, jsonb) from public, anon;
revoke all on function public.search_memory(text, int) from public, anon;
revoke all on function public.review_flashcard(uuid, int, text) from public, anon;
revoke all on function public.generate_daily_plan(date, int, text) from public, anon;
revoke all on function public.new_session(text, uuid, uuid) from public, anon;

grant execute on function public.enqueue_message(uuid, text, text, text[], text, uuid, jsonb, jsonb) to authenticated;
grant execute on function public.enqueue_task(text, text, uuid, text, text, text, uuid) to authenticated;
grant execute on function public.cancel_task(uuid) to authenticated;
grant execute on function public.retry_task(uuid) to authenticated;
grant execute on function public.set_dispatch_paused(boolean, text) to authenticated;
grant execute on function public.archive_integrity_check() to authenticated;
grant execute on function public.system_check() to authenticated;
grant execute on function public.set_integration_secret(text, text) to authenticated;
grant execute on function public.integration_secret_status() to authenticated;
grant execute on function public.set_integration_config(text, jsonb) to authenticated;
grant execute on function public.search_memory(text, int) to authenticated;
grant execute on function public.review_flashcard(uuid, int, text) to authenticated;
grant execute on function public.generate_daily_plan(date, int, text) to authenticated;
grant execute on function public.new_session(text, uuid, uuid) to authenticated;
grant execute on function public.require_owner() to authenticated;
grant execute on function public.baku_today() to authenticated;
grant execute on function public.keywords_tsquery(text) to authenticated;
grant execute on function public.normalize_url(text) to authenticated;
grant execute on function public.sha256_hex(text) to authenticated;
grant execute on function public.task_transition_allowed(text, text) to authenticated;

-- Service-only (edge functions use the service role key server-side)
do $$
declare f text;
begin
  foreach f in array array[
    'public.build_agent_context(uuid)',
    'public.dispatch_prepare(uuid, uuid)',
    'public.dispatch_mark(uuid, boolean, text, text)',
    'public.agent_claim(uuid, text)',
    'public.agent_heartbeat(uuid, text)',
    'public.agent_submit(uuid, text, text, text, jsonb, jsonb, jsonb)',
    'public.github_result(text, text, uuid, text, text)',
    'public.webhook_seen(text, text, text)',
    'public.get_integration_secret(uuid, text)',
    'public.mark_integration(uuid, text, text, text)']
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
revoke all on function private.check_capability(uuid, text, boolean) from public, anon, authenticated;
revoke all on function private.store_agent_result(uuid, text, text, jsonb, jsonb, jsonb, text) from public, anon, authenticated;
