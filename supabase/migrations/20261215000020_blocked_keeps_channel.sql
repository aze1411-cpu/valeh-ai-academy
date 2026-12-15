-- Live finding 2026-12-16 (Lecture 0 BOTH): GPT answered BLOCKED for a content reason through the signed webhook,
-- and that flipped the GPT integration from VERIFIED to BLOCKED although the channel worked.
-- From now on only FAILED downgrades a channel; BLOCKED neither verifies nor downgrades it.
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
  if p_status<>'COMPLETED' or p_channel='manual_fallback' or t.conversation_id is null then p_terms:='[]'; p_memory:='[]'; end if;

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
      elsif p_status='FAILED' then
        -- BLOCKED is the agent's own content decision delivered through a working channel: keep the integration status.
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

-- Restore channels that were downgraded only by a BLOCKED answer that still arrived through the real channel.
update public.integration_settings s set status='VERIFIED', last_error=null
 where s.status='BLOCKED' and s.last_error='BLOCKED' and s.last_verified_at is not null
   and exists(select from public.agent_tasks t join public.agent_responses r on r.task_id=t.id
              where t.owner_id=s.owner_id and t.agent_id=s.provider and r.accepted
                and r.channel in ('github_webhook','agent_api') and r.created_at>=s.last_verified_at);
