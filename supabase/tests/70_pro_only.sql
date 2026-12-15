-- Claude Pro-only mode: the owner stores a poll-key hash from the browser; the key itself never reaches the database.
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
create function pg_temp.as_anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('role', 'anon', true);
end $$;

insert into private.owner_allowlist values ('pro-owner@example.invalid'), ('former-owner@example.invalid');
insert into auth.users (id, email) values ('a7000000-0000-4000-8000-000000000001', 'pro-owner@example.invalid');
insert into auth.users (id, email) values ('b7000000-0000-4000-8000-000000000002', 'former-owner@example.invalid');
-- The second account loses owner rights (sign-up of strangers is already blocked by the signup guard).
delete from private.owner_allowlist where email = 'former-owner@example.invalid';

-- The owner starts in API-trigger mode with a Fire URL (as on the live project).
select pg_temp.as_user('a7000000-0000-4000-8000-000000000001');
select public.set_integration_config('claude', '{"fire_url":"https://api.anthropic.com/v1/claude_code/routines/trig_01ABCDEFGHIJKL/fire"}');
select pg_temp.ok((public.claude_poll_status() ->> 'key_set')::boolean = false, 'no poll key before setup');

-- Browser and database agree on the hash (same vector as tests/unit/claudePro.test.ts).
select pg_temp.ok(public.sha256_hex(repeat('ab', 32)) = '271a413bd339c5709fdceaec41f14f11e9fbfb5042d72d331c65f32b284cd09a', 'browser and database hash match');

-- Browser sends only the SHA-256 of the key.
do $$ begin
  begin
    perform public.set_claude_poll_key(repeat('ef', 32) || 'x');
    raise exception 'FAIL: malformed hash accepted';
  exception when invalid_parameter_value then raise notice 'PASS: malformed hash rejected';
  end;
  begin
    perform public.set_claude_poll_key(upper(repeat('ef', 32)));
    raise exception 'FAIL: uppercase hash accepted';
  exception when invalid_parameter_value then raise notice 'PASS: non-canonical hash rejected';
  end;
end $$;
select pg_temp.ok((public.set_claude_poll_key(public.sha256_hex(repeat('ef', 32))) ->> 'mode') = 'poll', 'owner stores poll key hash');
select pg_temp.ok((select config from public.integration_settings where provider = 'claude') = '{"mode":"poll"}'::jsonb, 'Claude switched to Pro-only polling, Fire URL removed');
select pg_temp.ok((public.claude_poll_status() ->> 'key_set')::boolean, 'status shows key is set');
select pg_temp.ok(public.claude_poll_status() ->> 'last_used_at' is null, 'not used yet');
select pg_temp.ok(public.claude_poll_status()::text !~ '[0-9a-f]{64}', 'status never returns the hash');
select pg_temp.ok(exists (select 1 from public.audit_logs where action = 'integration.poll_key' and details::text !~ '[0-9a-f]{64}'), 'audit entry without the hash');

-- The scheduled Claude task (through agent-api = service_role) can poll; an empty queue is not an error.
select pg_temp.as_service();
select pg_temp.ok((public.agent_poll('claude', repeat('ef', 32)) ->> 'empty')::boolean, 'poll with the new key works (empty queue)');
select pg_temp.as_user('a7000000-0000-4000-8000-000000000001');
select pg_temp.ok(public.claude_poll_status() ->> 'last_used_at' is not null, 'owner sees when Claude last checked the queue');

-- Rotation: a new key replaces the old one.
select public.set_claude_poll_key(public.sha256_hex(repeat('12', 32)));
select pg_temp.ok(public.claude_poll_status() ->> 'last_used_at' is null, 'rotation resets last use');
select pg_temp.as_service();
select pg_temp.ok((public.agent_poll('claude', repeat('ef', 32)) ->> 'reason') = 'invalid_key', 'old key stops working after rotation');
select pg_temp.ok((public.agent_poll('claude', repeat('12', 32)) ->> 'ok')::boolean, 'new key works');

-- Agents → "Real test": an isolated smoke task goes through the Pro polling path end to end.
select pg_temp.as_user('a7000000-0000-4000-8000-000000000001');
create table pg_temp.ctx (k text primary key, v text);
grant all on pg_temp.ctx to authenticated, service_role;
do $$
declare conv uuid; t uuid;
begin
  insert into public.conversations (title, default_mode) values ('Smoke test: claude', 'CLAUDE') returning id into conv;
  t := public.enqueue_task('claude', 'smoke_test', null, 'smoke_test', 'Smoke test: one line with the task id.', 'smoke:claude:1', conv);
  perform pg_temp.ok((select status from public.agent_tasks where id = t) = 'QUEUED', 'smoke test is queued (Agents → Real test)');
  insert into pg_temp.ctx values ('smoke', t::text), ('conv', conv::text);
  begin
    perform public.enqueue_task('claude', 'smoke_test', conv, 'smoke_test', 'x', 'smoke:claude:2', conv);
    raise exception 'FAIL: smoke test with a source row accepted';
  exception when invalid_parameter_value then raise notice 'PASS: smoke test cannot point at private rows';
  end;
  begin
    perform public.enqueue_task('claude', 'chat', null, 'tutor', 'x', 'smoke:claude:3', conv);
    raise exception 'FAIL: arbitrary source type accepted';
  exception when invalid_parameter_value then raise notice 'PASS: other source types still rejected';
  end;
end $$;
select pg_temp.as_service();
do $$
declare p jsonb; c jsonb; s jsonb;
begin
  p := public.agent_poll('claude', repeat('12', 32));
  perform pg_temp.ok((p ->> 'task_id') = (select v from pg_temp.ctx where k = 'smoke'), 'poll hands out the smoke test');
  c := public.agent_claim((p ->> 'task_id')::uuid, p ->> 'token');
  perform pg_temp.ok((c -> 'context' -> 'task' ->> 'source_type') = 'smoke_test', 'smoke context is isolated');
  s := public.agent_submit((p ->> 'task_id')::uuid, p ->> 'token', 'COMPLETED', 'Smoke test alındı', '[]'::jsonb, '[]'::jsonb, '[]'::jsonb);
  perform pg_temp.ok((s ->> 'ok')::boolean and (select status from public.agent_tasks where id = (p ->> 'task_id')::uuid) = 'COMPLETED', 'smoke test completes through Pro polling');
end $$;

-- Nobody else can set or read the key state.
select pg_temp.as_user('b7000000-0000-4000-8000-000000000002');
do $$ begin
  begin
    perform public.set_claude_poll_key(public.sha256_hex(repeat('34', 32)));
    raise exception 'FAIL: non-owner set a poll key';
  exception when invalid_authorization_specification then raise notice 'PASS: non-owner cannot set a poll key';
  end;
  begin
    perform public.claude_poll_status();
    raise exception 'FAIL: non-owner read poll status';
  exception when invalid_authorization_specification then raise notice 'PASS: non-owner cannot read poll status';
  end;
end $$;
select pg_temp.as_anon();
do $$ begin
  begin
    perform public.set_claude_poll_key(public.sha256_hex(repeat('34', 32)));
    raise exception 'FAIL: anon set a poll key';
  exception when insufficient_privilege then raise notice 'PASS: anon cannot set a poll key';
  end;
  begin
    perform public.claude_poll_status();
    raise exception 'FAIL: anon read poll status';
  exception when insufficient_privilege then raise notice 'PASS: anon cannot read poll status';
  end;
end $$;

rollback;
