-- An agent's own BLOCKED answer arrives through a working channel: it must not flip a VERIFIED integration (live finding 2026-12-16).
-- FAILED still downgrades, and BLOCKED never verifies a channel that was not verified.
\set ON_ERROR_STOP 1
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
create temp table ctx (k text primary key, v text);
grant all on ctx to public;

insert into private.owner_allowlist values ('blocked-owner@example.invalid');
insert into auth.users (id, email) values ('a9000000-0000-4000-8000-000000000001', 'blocked-owner@example.invalid');

select pg_temp.as_user('a9000000-0000-4000-8000-000000000001');
do $$
declare conv uuid;
begin
  insert into public.conversations (title, default_mode) values ('Blocked', 'CLAUDE') returning id into conv;
  insert into ctx values
    ('b1', public.enqueue_task('claude', 'command', null, 'tutor', 'Mövzu yoxdur', 'blocked:task:1', conv)::text),
    ('f1', public.enqueue_task('claude', 'command', null, 'tutor', 'Xəta', 'blocked:task:2', conv)::text),
    ('b2', public.enqueue_task('claude', 'command', null, 'tutor', 'Yenə mövzu yoxdur', 'blocked:task:3', conv)::text);
end $$;

select pg_temp.as_service();
create function pg_temp.answer(k text, st text) returns void language plpgsql as $$
declare h uuid := (select v::uuid from pg_temp.ctx where ctx.k = answer.k); p jsonb;
begin
  p := public.dispatch_prepare(h, 'a9000000-0000-4000-8000-000000000001');
  perform pg_temp.ok((p ->> 'ok')::boolean, k || ' dispatched');
  perform public.agent_claim(h, p ->> 'token');
  perform pg_temp.ok((public.agent_submit(h, p ->> 'token', st, st || ': səbəb') ->> 'ok')::boolean, k || ' answer stored');
end $$;
create function pg_temp.claude_status() returns text language sql as $$
  select status from public.integration_settings where owner_id = 'a9000000-0000-4000-8000-000000000001' and provider = 'claude';
$$;

do $$
begin
  perform public.mark_integration('a9000000-0000-4000-8000-000000000001', 'claude', 'VERIFIED', null);
  perform pg_temp.answer('b1', 'BLOCKED');
  perform pg_temp.ok(pg_temp.claude_status() = 'VERIFIED', 'agent BLOCKED answer keeps a verified channel VERIFIED');
  perform pg_temp.ok((select status from public.agent_tasks where id = (select v::uuid from pg_temp.ctx where k = 'b1')) = 'BLOCKED', 'the task itself is still BLOCKED');
  perform pg_temp.answer('f1', 'FAILED');
  perform pg_temp.ok(pg_temp.claude_status() = 'BLOCKED', 'agent FAILED answer still downgrades the channel');
  perform pg_temp.answer('b2', 'BLOCKED');
  perform pg_temp.ok(pg_temp.claude_status() = 'BLOCKED', 'BLOCKED answer never verifies a downgraded channel');
end $$;

rollback;
