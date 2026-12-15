-- No actual network, billing or cloud credentials.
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
insert into storage.objects(bucket_id,name) values('attachments',auth.uid()::text||'/fixture.pdf');
do $$
declare o uuid:=auth.uid(); c uuid; t uuid; r jsonb; token text;
begin
  begin
    insert into storage.objects(bucket_id,name) values('attachments',o::text||'/../test.pdf');
    raise exception 'FAIL: unsafe storage path';
  exception when insufficient_privilege then perform pg_temp.ok(true,'nested storage path rejected'); end;
  c:=public.new_session('limits');
  for i in 1..26 loop
    r:=public.enqueue_message(c,'fixture','CLAUDE',array['claude'],'test',gen_random_uuid());
    t:=(r#>>'{task_ids,0}')::uuid;
    perform pg_temp.as_service();
    r:=public.dispatch_prepare(t,o);
    if i=1 then
      token:=r->>'token';
      insert into pg_temp.ctx values('token',token),('id',t::text);
    end if;
    perform pg_temp.as_user(o);
  end loop;
  perform pg_temp.ok(r->>'reason'='rate_limited' and exists(select from public.agent_tasks where id=t and status='QUEUED' and dispatch_count=0),'26th hourly dispatch held without external attempt');
end $$;
reset role;
update private.task_capabilities set expires_at=now()-interval '1 second' where task_id=(select v::uuid from pg_temp.ctx where k='id');
select pg_temp.as_service();
select pg_temp.ok(public.agent_claim((select v::uuid from pg_temp.ctx where k='id'),(select v from pg_temp.ctx where k='token'))->>'ok'='false','expired capability rejected');
select pg_temp.as_user('b1000000-0000-4000-8000-000000000002');
select pg_temp.ok(not exists(select from storage.objects),'foreign storage hidden');
rollback;
