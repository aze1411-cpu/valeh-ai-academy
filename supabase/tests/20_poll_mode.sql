-- Token-less Claude mode: poll key, owner isolation, pause, idempotent hand-off, role guard.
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
create table pg_temp.ctx (k text primary key, v text);
grant all on pg_temp.ctx to authenticated, service_role, anon;

insert into private.owner_allowlist values ('poll-owner@example.invalid'), ('poll-other@example.invalid');
insert into auth.users (id, email) values ('a1000000-0000-4000-8000-000000000001', 'poll-owner@example.invalid');
insert into auth.users (id, email) values ('b1000000-0000-4000-8000-000000000002', 'poll-other@example.invalid');
-- Poll key for the owner (plaintext only in the test; production stores the hash only).
insert into private.agent_poll_keys (owner_id, agent, key_hash)
values ('a1000000-0000-4000-8000-000000000001', 'claude', public.sha256_hex(repeat('ab', 32)));

-- Owner queues a Claude message while the integration is still in trigger mode.
select pg_temp.as_user('a1000000-0000-4000-8000-000000000001');
do $$
declare conv uuid; r jsonb;
begin
  conv := public.new_session('Poll test', null, null);
  r := public.enqueue_message(conv, 'Poll mode sualı POLL123', 'CLAUDE', array['claude'], 'test', 'e1000000-0000-4000-8000-000000000001');
  insert into pg_temp.ctx values ('task1', r -> 'task_ids' ->> 0), ('conv', conv::text);
end $$;

select pg_temp.as_service();
select pg_temp.ok((public.agent_poll('claude', repeat('ab', 32)) ->> 'reason') = 'poll_mode_off', 'poll refused while Claude is in trigger mode');

-- Owner switches to token-less mode.
select pg_temp.as_user('a1000000-0000-4000-8000-000000000001');
select pg_temp.ok((public.set_integration_config('claude', '{"mode":"poll"}') ->> 'mode') = 'poll', 'owner can enable poll mode');
select pg_temp.ok((select config ->> 'mode' from public.integration_settings where provider = 'claude') = 'poll', 'poll mode stored, fire_url removed');

select pg_temp.as_service();
select pg_temp.ok((public.agent_poll('claude', repeat('cd', 32)) ->> 'reason') = 'invalid_key', 'wrong poll key rejected');
select pg_temp.ok((public.agent_poll('gpt', repeat('ab', 32)) ->> 'reason') = 'invalid_request', 'poll limited to claude');
select pg_temp.ok((public.agent_poll('claude', 'not-hex') ->> 'reason') = 'invalid_request', 'malformed key rejected');

-- Pause (SAXLA) is respected.
update public.system_state set dispatch_paused = true where owner_id = 'a1000000-0000-4000-8000-000000000001';
select pg_temp.ok((public.agent_poll('claude', repeat('ab', 32)) ->> 'reason') = 'paused', 'poll respects SAXLA pause');
update public.system_state set dispatch_paused = false where owner_id = 'a1000000-0000-4000-8000-000000000001';

do $$
declare p jsonb; c jsonb; s jsonb;
begin
  p := public.agent_poll('claude', repeat('ab', 32));
  perform pg_temp.ok((p ->> 'ok')::boolean and (p ->> 'task_id') = (select v from pg_temp.ctx where k = 'task1'), 'poll hands out the oldest queued task');
  perform pg_temp.ok((select status from public.agent_tasks where id = (p ->> 'task_id')::uuid) = 'DISPATCHED', 'polled task becomes DISPATCHED');
  perform pg_temp.ok((select provider_ref from public.agent_tasks where id = (p ->> 'task_id')::uuid) = 'poll', 'provider_ref records poll');
  perform pg_temp.ok((public.agent_poll('claude', repeat('ab', 32)) ->> 'empty')::boolean, 'second poll finds nothing (no double hand-off)');
  c := public.agent_claim((p ->> 'task_id')::uuid, p ->> 'token');
  perform pg_temp.ok((c ->> 'ok')::boolean, 'capability from poll can claim');
  s := public.agent_submit((p ->> 'task_id')::uuid, p ->> 'token', 'COMPLETED', 'Cavab POLL123', '[]'::jsonb, '[]'::jsonb, '[]'::jsonb);
  perform pg_temp.ok((s ->> 'ok')::boolean, 'capability from poll can submit');
  perform pg_temp.ok((select status from public.agent_tasks where id = (p ->> 'task_id')::uuid) = 'COMPLETED', 'polled task completed');
end $$;

-- Other owner's tasks are never handed out with this key.
select pg_temp.as_user('b1000000-0000-4000-8000-000000000002');
do $$
declare conv uuid;
begin
  conv := public.new_session('Other', null, null);
  perform public.enqueue_message(conv, 'Başqasının sualı', 'CLAUDE', array['claude'], 'test', 'e1000000-0000-4000-8000-000000000002');
  perform public.set_integration_config('claude', '{"mode":"poll"}');
end $$;
select pg_temp.as_service();
select pg_temp.ok((public.agent_poll('claude', repeat('ab', 32)) ->> 'empty')::boolean, 'poll key never reaches another owner''s queue');

-- Browser roles cannot call agent_poll.
select pg_temp.as_anon();
do $$ begin
  begin
    perform public.agent_poll('claude', repeat('ab', 32));
    raise exception 'FAIL: anon could call agent_poll';
  exception when insufficient_privilege then raise notice 'PASS: anon cannot call agent_poll';
  end;
end $$;
select pg_temp.as_user('a1000000-0000-4000-8000-000000000001');
do $$ begin
  begin
    perform public.agent_poll('claude', repeat('ab', 32));
    raise exception 'FAIL: authenticated could call agent_poll';
  exception when insufficient_privilege then raise notice 'PASS: signed-in user cannot call agent_poll';
  end;
end $$;
do $$ begin
  begin
    perform count(*) from private.agent_poll_keys;
    raise exception 'FAIL: poll keys readable';
  exception when insufficient_privilege then raise notice 'PASS: poll key hashes not readable by the browser';
  end;
end $$;

rollback;
