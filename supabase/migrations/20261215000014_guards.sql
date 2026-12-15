-- A response may be an error. Reachability is not task completion.
alter table public.integration_settings add column if not exists last_reachable_at timestamptz;
alter table public.integration_settings add column if not exists last_response_at timestamptz;
create or replace function private.record_contact() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin
  if new.provider_ref is not null and old.provider_ref is distinct from new.provider_ref or
     new.status='RUNNING' and old.status='DISPATCHED' then
    update public.integration_settings set last_reachable_at=now() where owner_id=new.owner_id and provider=new.agent_id;
  end if;
  if new.status in ('COMPLETED','FAILED','BLOCKED') and old.status is distinct from new.status
    and exists(select from public.agent_responses where task_id=new.id and accepted and channel<>'manual_fallback') then
    update public.integration_settings set last_response_at=now(),last_reachable_at=now() where owner_id=new.owner_id and provider=new.agent_id;
  end if;
  return new;
end;
$$;
drop trigger if exists record_contact on public.agent_tasks;
create trigger record_contact after update of status,provider_ref on public.agent_tasks for each row execute function private.record_contact();

-- Keep old allowlist sessions from accessing personal rows after revocation.
do $$
declare t text;
begin
  foreach t in array public.backup_tables() || array['profiles','system_state','audit_logs','task_events','notifications','integration_settings','agents'] loop
    execute format('revoke truncate, references, trigger on public.%I from public,anon,authenticated',t);
    execute format('drop policy if exists academy_allowlist on public.%I',t);
    execute format('create policy academy_allowlist on public.%I as restrictive for all to authenticated
      using ((select public.require_owner()) is not null) with check ((select public.require_owner()) is not null)',t);
  end loop;
end $$;
-- Browser clients cannot rewrite archived metadata, provenance or delivery state.
revoke update on public.messages from authenticated;
-- Poll secrets must disappear with the owner data on explicit deletion.
create or replace function private.forget_poll_key() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
  delete from private.agent_poll_keys where owner_id=old.owner_id and agent=old.provider;
  return old;
end;
$$;
drop trigger if exists forget_poll_key on public.integration_settings;
create trigger forget_poll_key after delete on public.integration_settings for each row execute function private.forget_poll_key();

-- Stable source IDs and extracts. No AI calls or message mutations.
create or replace function private.checkpoint_evidence() returns trigger language plpgsql security definer
set search_path=public,pg_temp as $$
declare e record; decisions text; place text;
begin
  for e in
    select agent_id,string_agg(left(content,180),E'\n' order by created_at desc) excerpts,
      jsonb_agg(message_id order by created_at desc) ids
    from (
      select r.*,row_number() over(partition by r.agent_id order by r.created_at desc,r.id) n
      from public.agent_responses r join public.agent_tasks t on t.id=r.task_id
      where r.owner_id=new.owner_id and r.accepted and t.status='COMPLETED' and r.message_id is not null
        and (r.created_at at time zone 'Asia/Baku')::date=new.day
    ) ranked where n<=3 group by agent_id
  loop
    new.checks:=new.checks||jsonb_build_object(e.agent_id||'_message_ids',e.ids);
    if e.agent_id='gpt' then new.gpt_summary:=overlay(new.gpt_summary placing e.excerpts||E'\n' from strpos(new.gpt_summary,E'\n')+1 for 0);
    else new.claude_summary:=overlay(new.claude_summary placing e.excerpts||E'\n' from strpos(new.claude_summary,E'\n')+1 for 0); end if;
  end loop;
  select string_agg(title||' — '||left(content,100),'; ') into decisions from (
    select title,content from public.memory_entries where owner_id=new.owner_id and active
      and tier='compact' and kind in ('decision','next_step','open_task')
      order by importance desc,updated_at desc limit 4) d;
  select l.title||' · '||p.percent||'%' into place from public.lesson_progress p
    join public.lessons l on p.lesson_id=l.id where p.owner_id=new.owner_id and p.status='in_progress'
      and (l.owner_id is null or l.owner_id=new.owner_id) order by p.updated_at desc limit 1;
  new.bootstrap_context:=concat_ws(E'\n',split_part(new.bootstrap_context,E'\n',1),
    'Son dərs · '||place,'Qərarlar və açıq işlər · '||decisions,
    substr(new.bootstrap_context,strpos(new.bootstrap_context,E'\n')+1));
  return new;
end;
$$;
drop trigger if exists checkpoint_evidence on public.memory_checkpoints;
create trigger checkpoint_evidence before insert on public.memory_checkpoints for each row
when (current_setting('app.restoring',true) is distinct from 'on') execute function private.checkpoint_evidence();

-- Keep deterministic helpers and write-only RPCs on the expected role boundary.
revoke all on function private.forget_poll_key(), private.record_contact(), private.checkpoint_evidence(),
  private.learning_result(), private.queue_limit(), private.propagate_dependency(), private.ready(public.agent_tasks)
  from public,anon,authenticated;

-- Only change Academy's existing Storage policies.
alter policy "attachments owner read" on storage.objects
 using (bucket_id='attachments' and (storage.foldername(name))[1]=(select public.require_owner())::text);
alter policy "attachments owner insert" on storage.objects
 with check (bucket_id='attachments' and (storage.foldername(name))[1]=(select public.require_owner())::text
   and name ~ '^[0-9a-f-]{36}/[a-zA-Z0-9_-][a-zA-Z0-9._-]{0,199}$');
alter policy "attachments owner delete" on storage.objects
 using (bucket_id='attachments' and (storage.foldername(name))[1]=(select public.require_owner())::text);
