-- Fix (2026-12-15 live check): Agents → "Real test (smoke test)" called enqueue_task with source_type smoke_test,
-- which agent_tasks allows but enqueue_task rejected ("Invalid task"). Smoke tests stay isolated (no source, fixed role).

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
  if p_agent not in ('claude', 'gpt') or p_source_type not in ('lesson', 'compact', 'command', 'smoke_test') then
    raise exception 'Invalid task' using errcode = '22023';
  end if;
  -- A smoke test is isolated: no source row, fixed role (build_agent_context sends no memory for it).
  if p_source_type = 'smoke_test' and (p_source_id is not null or coalesce(p_role_hint, 'smoke_test') <> 'smoke_test') then
    raise exception 'Invalid smoke test' using errcode = '22023';
  end if;
  if p_conversation_id is not null and not exists (select 1 from public.conversations c where c.id = p_conversation_id and c.owner_id = v_owner) then
    raise exception 'Conversation not found' using errcode = '42501';
  end if;
  insert into public.agent_tasks (owner_id, agent_id, conversation_id, source_type, source_id, mode, role_hint, instructions, idempotency_key, route_reason)
  values (v_owner, p_agent, p_conversation_id, p_source_type, p_source_id,
          case p_agent when 'claude' then 'CLAUDE' else 'GPT' end, coalesce(p_role_hint, case when p_source_type = 'smoke_test' then 'smoke_test' else 'general' end), left(p_instructions, 4000),
          p_idempotency_key, 'explicit:' || p_source_type)
  on conflict (owner_id, idempotency_key) do nothing
  returning id into v_id;
  if v_id is null then
    select id into v_id from public.agent_tasks where owner_id = v_owner and idempotency_key = p_idempotency_key;
  end if;
  return v_id;
end;
$$;
