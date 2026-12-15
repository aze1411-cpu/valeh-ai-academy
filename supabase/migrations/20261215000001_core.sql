-- Valeh AI Academy — core: schemas, helpers, owner guard, profiles, system state, audit
-- No secrets or personal data in this file (public repository).

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to service_role;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.sha256_hex(p text)
returns text
language sql
immutable
set search_path = public, pg_temp
as $$
  select encode(sha256(convert_to(coalesce(p, ''), 'UTF8')), 'hex');
$$;

-- ---------------------------------------------------------------------------
-- Owner-only sign-up guard. The allowlist lives in the private schema and is
-- filled outside the repository (see docs/OWNER_SETUP.md).
-- ---------------------------------------------------------------------------
create table if not exists private.owner_allowlist (
  email text primary key check (email = lower(email)),
  created_at timestamptz not null default now()
);
revoke all on private.owner_allowlist from public, anon, authenticated;

create or replace function private.guard_owner_signup()
returns trigger
language plpgsql
security definer
set search_path = private, pg_temp
as $$
begin
  if not exists (select 1 from private.owner_allowlist a where a.email = lower(new.email)) then
    raise exception 'Sign-up is restricted to the platform owner'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_owner_signup on auth.users;
create trigger guard_owner_signup
  before insert on auth.users
  for each row execute function private.guard_owner_signup();

-- ---------------------------------------------------------------------------
-- Profiles (1:1 with auth.users)
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Valeh' check (char_length(display_name) <= 80),
  locale text not null default 'az' check (locale in ('az', 'en')),
  timezone text not null default 'Asia/Baku',
  daily_minutes int not null default 180 check (daily_minutes between 15 and 720),
  theme text not null default 'system' check (theme in ('system', 'light', 'dark')),
  token_saver boolean not null default false,
  context_budget_chars int not null default 12000 check (context_budget_chars between 2000 and 60000),
  current_month int not null default 1 check (current_month between 1 and 6),
  level text not null default 'beginner' check (level in ('beginner', 'elementary', 'intermediate', 'advanced')),
  demo_mode boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  insert into public.system_state (owner_id) values (new.id) on conflict (owner_id) do nothing;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- System state (dispatch pause etc.), one row per owner
-- ---------------------------------------------------------------------------
create table if not exists public.system_state (
  owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  dispatch_paused boolean not null default false,
  paused_at timestamptz,
  paused_reason text check (char_length(paused_reason) <= 200),
  active_conversation_id uuid,
  current_lesson_id uuid,
  compact_in_progress boolean not null default false,
  updated_at timestamptz not null default now()
);
create trigger system_state_updated before update on public.system_state
  for each row execute function public.set_updated_at();

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------------
-- Audit trail (append-only)
-- ---------------------------------------------------------------------------
create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  actor text not null check (actor in ('owner', 'agent:claude', 'agent:gpt', 'system', 'webhook')),
  action text not null check (char_length(action) <= 80),
  entity text,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists audit_logs_owner_created on public.audit_logs (owner_id, created_at desc);

create or replace function private.audit(p_owner uuid, p_actor text, p_action text, p_entity text, p_entity_id text, p_details jsonb default '{}'::jsonb)
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  insert into public.audit_logs (owner_id, actor, action, entity, entity_id, details)
  values (p_owner, p_actor, p_action, p_entity, p_entity_id, coalesce(p_details, '{}'::jsonb));
$$;
revoke all on function private.audit(uuid, text, text, text, text, jsonb) from public, anon, authenticated;
