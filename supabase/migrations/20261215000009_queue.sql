-- Apply after 1–8. No outbound calls or changes to existing archives.
create index if not exists tasks_group_peer on public.agent_tasks(owner_id,group_id,agent_id) where group_id is not null;
create index if not exists tasks_recent_dispatch on public.agent_tasks(owner_id,agent_id,dispatched_at);

create or replace function public.is_academy_owner(p_owner uuid) returns boolean
language sql stable security definer set search_path = pg_catalog as $$
  select exists(select from auth.users u join private.owner_allowlist a on a.email=lower(u.email) where u.id=p_owner);
$$;
revoke all on function public.is_academy_owner(uuid) from public,anon,authenticated;
grant execute on function public.is_academy_owner(uuid) to service_role;

create or replace function public.require_owner() returns uuid
language plpgsql stable security definer set search_path = pg_catalog as $$
begin
  if not public.is_academy_owner(auth.uid()) then raise exception 'Not authenticated' using errcode='28000'; end if;
  return auth.uid();
end;
$$;
revoke all on function public.require_owner() from public,anon,authenticated;
grant execute on function public.require_owner() to authenticated;

create or replace function private.ready(t public.agent_tasks) returns boolean
language sql stable set search_path=pg_catalog as $$
  select t.mode <> 'BOTH' or t.agent_id <> 'claude' or exists(
    select from public.agent_tasks g join public.agent_responses r on r.task_id=g.id
    where g.owner_id=t.owner_id and g.group_id=t.group_id and g.source_message_id=t.source_message_id
    and g.agent_id='gpt' and g.status='COMPLETED' and r.accepted and r.channel='github_webhook');
$$;

-- Serialize queue limits even for concurrent tabs. Fail closed if a prerequisite is missing.
create or replace function private.queue_limit() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin
  if current_setting('app.restoring',true)='on' then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended(new.owner_id::text,1));
  if (select count(*) from public.agent_tasks where owner_id=new.owner_id and status in ('QUEUED','RUNNING','DISPATCHED')) >= 100 then
    raise exception 'Queue full' using errcode='54000';
  end if;
  return new;
end;
$$;
drop trigger if exists queue_limit on public.agent_tasks;
create trigger queue_limit before insert on public.agent_tasks for each row execute function private.queue_limit();

create or replace function private.propagate_dependency() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin
  if new.agent_id='gpt' and new.mode='BOTH' then
    if new.status in ('FAILED','BLOCKED','CANCELLED') then
      update public.agent_tasks set status='BLOCKED',status_reason='dependency:'||new.status
        where owner_id=new.owner_id and group_id=new.group_id and agent_id='claude' and status='QUEUED';
    elsif new.status='QUEUED' and old.status in ('FAILED','BLOCKED') then
      update public.agent_tasks set status='QUEUED',status_reason=null
        where owner_id=new.owner_id and group_id=new.group_id and agent_id='claude' and status='BLOCKED' and status_reason like 'dependency:%';
    end if;
  end if;
  if new.status in ('FAILED','BLOCKED','CANCELLED') then
    update public.messages set status=case when new.status='FAILED' then 'failed' else 'blocked' end where id=new.source_message_id and owner_id=new.owner_id;
  end if;
  return new;
end;
$$;
drop trigger if exists propagate_dependency on public.agent_tasks;
create trigger propagate_dependency after update of status on public.agent_tasks for each row
when (new.status is distinct from old.status) execute function private.propagate_dependency();

create or replace function public.expire_tasks() returns integer language plpgsql security definer set search_path=pg_catalog as $$
declare n int;
begin
  update public.agent_tasks set status='BLOCKED',status_reason='TIMEOUT: 3 saat ərzində nəticə alınmadı'
  where owner_id=public.require_owner() and status in ('RUNNING','DISPATCHED') and dispatched_at<=now()-interval '3 hours';
  get diagnostics n=row_count;
  return n;
end;
$$;
revoke all on function public.expire_tasks() from public,anon;
grant execute on function public.expire_tasks() to authenticated;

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
  perform pg_advisory_xact_lock(hashtextextended(p_owner::text,2));
  select * into st from public.system_state where owner_id = p_owner for share;
  select * into t from public.agent_tasks where id = p_task_id and owner_id = p_owner for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if t.status <> 'QUEUED' then
    return jsonb_build_object('ok', false, 'reason', 'not_queued', 'status', t.status);
  end if;
  if not private.ready(t) then return jsonb_build_object('ok',false,'reason','waiting_for_gpt'); end if;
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
  update public.agent_tasks set status = 'DISPATCHED', dispatched_at = now(), dispatch_count = dispatch_count + 1, provider_ref=null, finished_at=null, started_at=null, heartbeat_at=null, status_reason = null
   where id = t.id;
  update public.messages set status = 'dispatched' where id = t.source_message_id and status = 'queued';
  return jsonb_build_object('ok', true, 'task_id', t.id, 'agent', t.agent_id, 'token', v_token, 'role_hint', t.role_hint);
end;
$$;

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
  if not public.is_academy_owner(v_owner) then
    return jsonb_build_object('ok', false, 'reason', 'invalid_key');
  end if;
  select s.config ->> 'mode' into v_mode from public.integration_settings s where s.owner_id = v_owner and s.provider = p_agent;
  if v_mode is distinct from 'poll' then
    return jsonb_build_object('ok', false, 'reason', 'poll_mode_off');
  end if;
  update private.agent_poll_keys set last_used_at = now() where owner_id = v_owner and agent = p_agent;
  select t.id into v_task from public.agent_tasks t
   where t.owner_id = v_owner and t.agent_id = p_agent and t.status = 'QUEUED' and private.ready(t)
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
    if coalesce(p_config->>'app_id','') !~ '^([1-9][0-9]{0,15})?$' or coalesce(p_config->>'author_id','') !~ '^([1-9][0-9]{0,15})?$' then
      raise exception 'Invalid GitHub IDs' using errcode='22023';
    end if;
    v_clean := jsonb_build_object('repo',p_config->>'repo','app_id',p_config->>'app_id','author_id',p_config->>'author_id');
  elsif p_provider = 'gdrive' then
    v_clean := jsonb_build_object('folder_url', p_config ->> 'folder_url');
  else
    raise exception 'Unknown provider' using errcode = '22023';
  end if;
  insert into public.integration_settings (owner_id, provider, config, status)
  values (v_owner, p_provider, v_clean, 'CONFIGURED')
  on conflict (owner_id, provider) do update set config = excluded.config, last_verified_at=case when integration_settings.config=excluded.config then integration_settings.last_verified_at end,
    status = case when public.integration_settings.status = 'VERIFIED' and public.integration_settings.config = excluded.config then 'VERIFIED' else 'CONFIGURED' end;
  insert into public.audit_logs (owner_id, actor, action, entity, details)
  values (v_owner, 'owner', 'integration.config', p_provider, v_clean);
  return v_clean;
end;
$$;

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
  update public.integration_settings set status=case when nullif(trim(p_value),'') is null then 'NOT_CONFIGURED' else 'CONFIGURED' end,
    last_verified_at=null,last_error=null where owner_id=v_owner and provider=case when p_name='CLAUDE_ROUTINE_TOKEN' then 'claude' else 'gpt' end;
  insert into public.audit_logs (owner_id, actor, action, entity, details)
  values (v_owner, 'owner', 'secret.set', 'integration_secret', jsonb_build_object('name', p_name, 'cleared', p_value is null or char_length(trim(p_value)) = 0));
  return jsonb_build_object('name', p_name, 'stored', not (p_value is null or char_length(trim(p_value)) = 0));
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
  return jsonb_build_object('ok', found);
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
  if not private.check_capability(p_task_id,p_token,false) or not exists(
    select from public.agent_tasks t join private.task_capabilities c on c.task_id=t.id
    where t.id=p_task_id and t.agent_id='claude' and c.claimed_at is not null) then
    return jsonb_build_object('ok',false,'reason','claim_required');
  end if;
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
  if nullif(trim(p_content),'') is null or length(p_content)>100000 then raise exception 'Invalid result'; end if;
  if p_status<>'COMPLETED' then p_terms:='[]'; p_memory:='[]'; end if;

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

    if p_channel in ('github_webhook','agent_api') then
      if p_status='COMPLETED' then
        perform public.mark_integration(t.owner_id,t.agent_id,'VERIFIED',null);
        insert into public.lesson_progress(owner_id,lesson_id,status,started_at)
          select t.owner_id,coalesce(t.source_id,c.lesson_id),'in_progress',now() from public.conversations c
          where c.id=t.conversation_id and c.owner_id=t.owner_id and coalesce(t.source_id,c.lesson_id) is not null and t.source_type='chat'
          on conflict(owner_id,lesson_id) do update set status='in_progress', started_at=coalesce(lesson_progress.started_at,now())
          where lesson_progress.status='not_started';
      else
        perform public.mark_integration(t.owner_id,t.agent_id,'BLOCKED',p_status);
      end if;
    end if;
    -- Terms proposed by the agent go to memory (compact moves them to the vocabulary)
    for v_item in select * from jsonb_array_elements(coalesce(p_terms, '[]'::jsonb)) limit 30 loop
      if coalesce(v_item ->> 'term', '') <> '' and coalesce(v_item ->> 'az', '') <> '' then
        insert into public.memory_entries (owner_id, tier, kind, title, content, author, tags)
        values (t.owner_id, 'working', 'term', left(v_item ->> 'term', 120),
                jsonb_build_object('az', left(v_item ->> 'az', 200), 'pron', left(v_item ->> 'pron', 120),
                                   'definition', left(v_item ->> 'definition', 1000), 'example_en', left(v_item ->> 'example_en', 500))::text,
                t.agent_id, array['term'])
        returning id into v_entry;
        insert into public.memory_sources (owner_id, memory_entry_id, message_id) values (t.owner_id, v_entry, coalesce(v_msg_id,t.source_message_id));
      end if;
    end loop;

    for v_item in select * from jsonb_array_elements(coalesce(p_memory, '[]'::jsonb)) limit 20 loop
      if coalesce(v_item ->> 'kind', '') in ('concept', 'decision', 'weak_topic', 'strong_topic', 'open_task', 'next_step', 'fact')
         and coalesce(v_item ->> 'title', '') <> '' then
        insert into public.memory_entries (owner_id, tier, kind, title, content, author, importance)
        values (t.owner_id, 'working', v_item ->> 'kind', left(v_item ->> 'title', 200), left(coalesce(v_item ->> 'content', ''), 2000), t.agent_id,
                least(greatest(case when v_item->>'importance' ~ '^[1-5]$' then (v_item->>'importance')::int else 3 end, 1), 5))
        returning id into v_entry;
        insert into public.memory_sources (owner_id, memory_entry_id, message_id) values (t.owner_id, v_entry, coalesce(v_msg_id,t.source_message_id));
      end if;
    end loop;

    if t.source_message_id is not null then
      select count(*) into v_group_open from public.agent_tasks o
       where o.source_message_id = t.source_message_id and o.status in ('QUEUED', 'DISPATCHED', 'RUNNING');
      update public.messages set status = case when p_status='FAILED' then 'failed' when p_status='BLOCKED' then 'blocked'
        when exists(select from public.agent_tasks a where a.source_message_id=t.source_message_id and a.group_id is not distinct from t.group_id and not exists(select from public.agent_tasks n where n.idempotency_key='retry:'||a.id) and a.status in ('BLOCKED','CANCELLED','FAILED')) then 'partial'
        when v_group_open = 0 then 'answered' else 'partial' end where id = t.source_message_id;
    end if;
  end if;

  update private.task_capabilities set used_at = now() where task_id = t.id;
  perform private.audit(t.owner_id, ('agent:' || t.agent_id), 'task.result', 'agent_task', t.id::text,
                        jsonb_build_object('status', p_status, 'channel', p_channel, 'accepted', v_accepted));
  return jsonb_build_object('ok', true, 'duplicate', false, 'response_id', v_resp_id, 'message_id', v_msg_id, 'accepted', v_accepted);
end;
$$;

-- Retire the old signature. The signed PR and selected owner must match the dispatch record.
drop function if exists public.github_result(text,text,uuid,text,text);
create or replace function public.github_result(p_delivery_id text, p_event text, p_task_id uuid, p_content text, p_owner uuid, p_pr text, p_status text default 'COMPLETED')
returns jsonb
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare v_res jsonb;
begin
  if p_event is distinct from 'issue_comment' or p_pr is null or not exists(
    select from public.agent_tasks where id=p_task_id and agent_id='gpt' and owner_id=p_owner and provider_ref=p_pr
      and dispatched_at>now()-interval '3 hours' for update) then
    return jsonb_build_object('ok',false,'reason','wrong_or_expired_dispatch');
  end if;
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
  if p_status='COMPLETED' and v_res->>'accepted'='true' then
    v_res:=v_res||jsonb_build_object('next_task',(select c.id from public.agent_tasks c join public.agent_tasks g
       on g.group_id=c.group_id and c.owner_id=g.owner_id where g.id=p_task_id and c.agent_id='claude' and c.status='QUEUED' limit 1));
  end if;
  return v_res;
end;
$$;


revoke all on function public.github_result(text,text,uuid,text,uuid,text,text) from public,anon,authenticated;
grant execute on function public.github_result(text,text,uuid,text,uuid,text,text) to service_role;

-- A retry is a new attempt, never reuse the branch, result, or capability of a failed run.
create or replace function public.retry_task(p_task_id uuid) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare
  o uuid:=public.require_owner(); t public.agent_tasks; new_id uuid; grp uuid;
begin
  select * into t from public.agent_tasks where owner_id=o and id=p_task_id for update;
  if not found or t.status not in ('BLOCKED','FAILED') or not private.ready(t) then
    raise exception 'Retry the failed prerequisite first' using errcode='22023';
  end if;
  grp:=case when t.mode='BOTH' and t.agent_id='gpt' then gen_random_uuid() else t.group_id end;
  insert into public.agent_tasks(owner_id,agent_id,conversation_id,source_message_id,source_type,source_id,group_id,mode,
    role_hint,route_reason,instructions,idempotency_key)
  values(o,t.agent_id,t.conversation_id,t.source_message_id,t.source_type,t.source_id,grp,t.mode,
    t.role_hint,t.route_reason,t.instructions,'retry:'||t.id)
  on conflict(owner_id,idempotency_key) do nothing returning id into new_id;
  if new_id is null then raise exception 'Bu cəhd artıq təkrarlanıb'; end if;
  if grp is distinct from t.group_id then
    insert into public.agent_tasks(owner_id,agent_id,conversation_id,source_message_id,source_type,source_id,group_id,mode,
      role_hint,route_reason,instructions,idempotency_key)
    select o,'claude',conversation_id,source_message_id,source_type,source_id,grp,mode,role_hint,route_reason,instructions,'retry:'||id
      from public.agent_tasks where owner_id=o and group_id=t.group_id and agent_id='claude' and status_reason like 'dependency:%';
  end if;
  update public.messages set status='queued' where owner_id=o and id=t.source_message_id;
  return jsonb_build_object('task_id',new_id,'status','QUEUED');
end;
$$;
