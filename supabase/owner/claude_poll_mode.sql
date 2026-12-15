-- Sahib üçün: Supabase SQL Editor-a yapışdırıb Run basın (2026-12-15, tokensiz Claude rejimi). Təkrar işə salmaq təhlükəsizdir.
-- Token-less Claude mode (owner decision 2026-12-15: "Tokensiz / API-siz variant").
-- The site only queues tasks. A Claude scheduled task (cron and/or "Run now" in the Claude app) polls the queue
-- through agent-api with a narrow poll key, then uses the normal per-task capability (claim -> submit).
-- The poll key can only take the owner's oldest QUEUED Claude task; it cannot read or change anything else.

create table if not exists private.agent_poll_keys (
  owner_id uuid not null references auth.users (id) on delete cascade,
  agent text not null check (agent in ('claude')),
  key_hash text not null check (key_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  primary key (owner_id, agent)
);
revoke all on private.agent_poll_keys from public, anon, authenticated;

create or replace function public.agent_poll(p_agent text, p_key text)
returns jsonb
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare
  v_owner uuid;
  v_task uuid;
  v_prep jsonb;
  v_mode text;
begin
  -- Only the edge function (service_role) or a direct database admin session may poll.
  if coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{"role":"service_role"}')::jsonb ->> 'role' <> 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_agent is distinct from 'claude' or coalesce(p_key, '') !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_request');
  end if;
  select k.owner_id into v_owner from private.agent_poll_keys k
   where k.agent = p_agent and k.key_hash = public.sha256_hex(p_key);
  if v_owner is null then
    return jsonb_build_object('ok', false, 'reason', 'invalid_key');
  end if;
  select s.config ->> 'mode' into v_mode from public.integration_settings s where s.owner_id = v_owner and s.provider = p_agent;
  if v_mode is distinct from 'poll' then
    return jsonb_build_object('ok', false, 'reason', 'poll_mode_off');
  end if;
  update private.agent_poll_keys set last_used_at = now() where owner_id = v_owner and agent = p_agent;
  select t.id into v_task from public.agent_tasks t
   where t.owner_id = v_owner and t.agent_id = p_agent and t.status = 'QUEUED'
   order by t.created_at
   limit 1
   for update skip locked;
  if v_task is null then
    return jsonb_build_object('ok', true, 'empty', true);
  end if;
  v_prep := public.dispatch_prepare(v_task, v_owner);
  if not coalesce((v_prep ->> 'ok')::boolean, false) then
    return jsonb_build_object('ok', false, 'reason', v_prep ->> 'reason');
  end if;
  perform public.dispatch_mark(v_task, true, 'poll', null);
  return jsonb_build_object('ok', true, 'empty', false, 'task_id', v_task, 'token', v_prep ->> 'token');
end;
$$;

-- Claude config now accepts {"mode":"poll"} (token-less) or {"fire_url": ...} (API trigger).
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
    if p_config ->> 'mode' = 'poll' then
      v_clean := jsonb_build_object('mode', 'poll');
    elsif coalesce(p_config ->> 'fire_url', '') !~ '^https://api\.anthropic\.com/v1/claude_code/routines/trig_[A-Za-z0-9]{10,40}/fire$' then
      raise exception 'Fire URL must be https://api.anthropic.com/v1/claude_code/routines/<trig_id>/fire' using errcode = '22023';
    else
      v_clean := jsonb_build_object('fire_url', p_config ->> 'fire_url');
    end if;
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

revoke all on function public.agent_poll(text, text) from public, anon, authenticated;
grant execute on function public.agent_poll(text, text) to service_role;

-- Yoxlama: anon_exec = false, poll_fn = 1 olmalıdır.
select has_function_privilege('anon', 'public.agent_poll(text, text)', 'execute') as anon_exec,
       (select count(*) from pg_proc where proname = 'agent_poll') as poll_fn;
