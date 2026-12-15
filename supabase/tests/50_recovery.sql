-- Local recovery, retry and authorization regressions.
begin;

create function pg_temp.ok(cond boolean, name text) returns void language plpgsql as $$
begin
  if cond is not true then raise exception 'FAIL: %', name; end if;
  raise notice 'PASS: %', name;
end $$;
create function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', uid::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
create function pg_temp.as_service() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('role', 'service_role', true);
end $$;
create function pg_temp.as_anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('role', 'anon', true);
end $$;
create table pg_temp.ctx (k text primary key, v text);
grant all on pg_temp.ctx to authenticated, service_role, anon;

insert into private.owner_allowlist values ('poll-owner@example.invalid'), ('poll-other@example.invalid');
insert into auth.users (id, email) values ('a1000000-0000-4000-8000-000000000001', 'poll-owner@example.invalid');
insert into auth.users (id, email) values ('b1000000-0000-4000-8000-000000000002', 'poll-other@example.invalid');
-- Poll key for the owner (plaintext only in the test; production stores the hash only).
insert into private.agent_poll_keys (owner_id, agent, key_hash)
values ('a1000000-0000-4000-8000-000000000001', 'claude', public.sha256_hex(repeat('ab', 32)));
select pg_temp.as_user('a1000000-0000-4000-8000-000000000001');
do $$
declare o uuid:=auth.uid(); c uuid; h uuid; attempt uuid; r jsonb; p jsonb; c1 jsonb; c2 jsonb;
begin
 c:=public.new_session('retry');
 perform public.set_integration_config('claude','{"mode":"poll"}');
 r:=public.enqueue_message(c,'original','CLAUDE',array['claude'],'test',gen_random_uuid());
 h:=(r#>>'{task_ids,0}')::uuid;
 perform pg_temp.as_service();
 p:=public.dispatch_prepare(h,o);
 perform public.agent_claim(h,p->>'token');
 perform public.agent_submit(h,p->>'token','FAILED','old error');
 perform pg_temp.as_user(o);
 attempt:=(public.retry_task(h)->>'task_id')::uuid;
 perform pg_temp.ok(attempt<>h,'retry uses a fresh attempt');
 begin
   perform public.retry_task(h);
   raise exception 'FAIL: second retry';
 exception when raise_exception then
   if sqlerrm='FAIL: second retry' then raise; end if;
   perform pg_temp.ok(true,'double retry refused');
 end;
 perform pg_temp.as_service();
 perform pg_temp.ok(public.agent_claim(attempt,p->>'token')->>'ok'='false','old token cannot claim retry');
 p:=public.dispatch_prepare(attempt,o);
 perform public.agent_claim(attempt,p->>'token');
 perform public.agent_submit(attempt,p->>'token','COMPLETED','second attempt result');
 perform pg_temp.as_user(o);
 perform pg_temp.ok((select status='answered' from public.messages where id=(r->>'message_id')::uuid),'retry recovers original question');
 perform pg_temp.ok((select count(*)=2 from public.agent_responses where task_id in(h,attempt)),'old and new responses archived');
 insert into public.memory_entries(tier,kind,title,content,importance) values ('working','decision','Qayda','AZ + EN',5);
 c1:=public.compact_day();
 perform pg_temp.ok((select bootstrap_context like '%AZ + EN%' and claude_summary like '%second attempt result%' and checks?'claude_message_ids'
   from public.memory_checkpoints where id=(c1->>'checkpoint_id')::uuid),'checkpoint decisions, accepted output and source IDs');
 perform pg_temp.ok(public.compact_day()->>'duplicate'='true','promoting a decision does not duplicate compact');
 insert into public.memory_entries(tier,kind,title,content,importance) values ('working','decision','Yeni mövzu','TCP',4);
 c2:=public.compact_day();
 perform pg_temp.ok(c2->>'checkpoint_id'<>c1->>'checkpoint_id','memory-only change creates snapshot');
 perform pg_temp.ok(exists(select from public.memory_sources where checkpoint_id=(c2->>'checkpoint_id')::uuid),'memory-only checkpoint has source');
 begin
   perform public.restore_backup('{"format":"valeh-ai-academy-backup","version":1,"tables":{"messages":[{"owner_id":"foreign"}]}}');
   raise exception 'FAIL: foreign archive imported';
 exception when invalid_parameter_value then perform pg_temp.ok(true,'foreign archive rejected'); end;
 r:=public.enqueue_message(c,'timeout','BOTH',array['gpt','claude'],'test',gen_random_uuid());
 h:=(r#>>'{task_ids,0}')::uuid;
 perform pg_temp.as_service();
 perform public.dispatch_prepare(h,o);
 update public.agent_tasks set dispatched_at=now()-interval '4 hours' where id=h;
 perform pg_temp.as_user(o);
 perform public.expire_tasks();
 perform pg_temp.ok((select count(*)=2 from public.agent_tasks where source_message_id=(r->>'message_id')::uuid and status='BLOCKED'),'timeout holds entire workflow');
end $$;
-- Exercise the internal fallback without granting a browser access to this function.
select public.set_integration_config('claude','{"fire_url":"https://api.anthropic.com/v1/claude_code/routines/trig_01ABCDEFGHIJKL/fire"}');
insert into pg_temp.ctx values('manual',public.enqueue_task('claude','command',null,'practice','offline','manual:fixture')::text);
reset role;
do $$ declare h uuid:=(select v::uuid from pg_temp.ctx where k='manual'); o uuid:='a1000000-0000-4000-8000-000000000001';
begin
  perform public.dispatch_prepare(h,o);
  perform private.store_agent_result(h,'COMPLETED','manual fixture','[]','[]','[]','manual_fallback');
  perform pg_temp.ok((select status='CONFIGURED' and last_verified_at is null from public.integration_settings
    where owner_id=o and provider='claude'),'manual result cannot verify integration');
end $$;
delete from private.owner_allowlist where email='poll-owner@example.invalid';
select pg_temp.as_user('a1000000-0000-4000-8000-000000000001');
do $$ begin
 perform 1 from public.messages;
 raise exception 'FAIL: revoked owner can still read messages';
exception when invalid_authorization_specification then perform pg_temp.ok(true,'revoked owner JWT no longer reads archive'); end $$;
rollback;
