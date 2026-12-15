-- Database test-suite: auth guard, RLS, queue, idempotency, memory, compact, backup/restore, SRS, plans.
-- Runs on the local stub (scripts/db-test.sh) and on the real project (inside a transaction that is rolled back).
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

-- ---------------------------------------------------------------- auth guard
insert into private.owner_allowlist values ('owner+test@example.invalid'), ('other+test@example.invalid');
insert into auth.users (id, email) values ('a0000000-0000-4000-8000-000000000001', 'owner+test@example.invalid');
insert into auth.users (id, email) values ('b0000000-0000-4000-8000-000000000002', 'other+test@example.invalid');
do $$ begin
  begin
    insert into auth.users (id, email) values ('c0000000-0000-4000-8000-000000000003', 'intruder@example.invalid');
    raise exception 'FAIL: intruder sign-up allowed';
  exception when insufficient_privilege then raise notice 'PASS: non-owner sign-up rejected';
  end;
end $$;
select pg_temp.ok((select count(*) from public.profiles where id in ('a0000000-0000-4000-8000-000000000001','b0000000-0000-4000-8000-000000000002')) = 2, 'profiles auto-created');

-- ---------------------------------------------------------------- owner: chat + idempotent enqueue
select pg_temp.as_user('a0000000-0000-4000-8000-000000000001');
with c as (insert into public.conversations (title) values ('Test söhbət') returning id) insert into pg_temp.ctx select 'conv', id::text from c;
do $$
declare r1 jsonb; r2 jsonb; conv uuid := (select v::uuid from pg_temp.ctx where k = 'conv');
begin
  r1 := public.enqueue_message(conv, 'Python funksiya nədir? Mənə izah et. ZEBRA4711 qeydi', 'CLAUDE', array['claude'], 'keyword:izah', 'd0000000-0000-4000-8000-000000000001');
  r2 := public.enqueue_message(conv, 'Python funksiya nədir? Mənə izah et. ZEBRA4711 qeydi', 'CLAUDE', array['claude'], 'keyword:izah', 'd0000000-0000-4000-8000-000000000001');
  perform pg_temp.ok((r2 ->> 'duplicate')::boolean and r1 -> 'task_ids' = r2 -> 'task_ids', 'duplicate client message returns same task (idempotency)');
  perform pg_temp.ok((select count(*) from public.agent_tasks) = 1, 'only one task created for duplicate send');
  insert into pg_temp.ctx values ('task1', r1 -> 'task_ids' ->> 0), ('msg1', r1 ->> 'message_id');
  begin
    perform public.enqueue_message(conv, 'x', 'CLAUDE', array['claude','gpt'], 'bad', gen_random_uuid());
    raise exception 'FAIL: two agents outside BOTH accepted';
  exception when invalid_parameter_value then perform pg_temp.ok(true, 'two agents rejected outside BOTH');
  end;
end $$;
select pg_temp.ok((select status from public.agent_tasks where id = (select v::uuid from pg_temp.ctx where k='task1')) = 'QUEUED', 'task starts QUEUED');
select pg_temp.ok((select content_sha256 from public.messages where id = (select v::uuid from pg_temp.ctx where k='msg1')) = public.sha256_hex('Python funksiya nədir? Mənə izah et. ZEBRA4711 qeydi'), 'message hash stored');

-- client cannot write queue tables directly
do $$ begin
  begin
    update public.agent_tasks set status = 'COMPLETED';
    raise exception 'FAIL: client updated agent_tasks';
  exception when insufficient_privilege then perform pg_temp.ok(true, 'client cannot update agent_tasks directly');
  end;
  begin
    insert into public.messages (conversation_id, role, content) values ((select v::uuid from pg_temp.ctx where k='conv'), 'assistant', 'fake agent answer');
    raise exception 'FAIL: client inserted assistant message';
  exception when insufficient_privilege then perform pg_temp.ok(true, 'client cannot forge assistant messages');
  end;
end $$;

-- archive immutability
do $$ begin
  begin
    update public.messages set content = 'changed' where id = (select v::uuid from pg_temp.ctx where k='msg1');
    raise exception 'FAIL: message content changed';
  exception when insufficient_privilege then perform pg_temp.ok(true, 'archived message content is immutable');
  end;
  begin
    delete from public.messages where id = (select v::uuid from pg_temp.ctx where k='msg1');
    if (select count(*) from public.messages where id = (select v::uuid from pg_temp.ctx where k='msg1')) = 1 then
      perform pg_temp.ok(true, 'client delete has no effect');
    else raise exception 'FAIL: message deleted';
    end if;
  exception when insufficient_privilege then perform pg_temp.ok(true, 'client cannot delete archived messages');
  end;
end $$;

-- secrets are write-only
select pg_temp.ok((public.set_integration_secret('CLAUDE_ROUTINE_TOKEN', 'fake-routine-token-for-tests-1234') ->> 'stored')::boolean, 'secret stored');
select pg_temp.ok((select count(*) from public.integration_secret_status() where name = 'CLAUDE_ROUTINE_TOKEN') = 1, 'secret status visible without value');
do $$ begin
  begin
    perform 1 from private.integration_secrets;
    raise exception 'FAIL: client read secrets table';
  exception when insufficient_privilege then perform pg_temp.ok(true, 'client cannot read secret values');
  end;
  begin
    perform public.get_integration_secret(auth.uid(), 'CLAUDE_ROUTINE_TOKEN');
    raise exception 'FAIL: client called service function';
  exception when insufficient_privilege then perform pg_temp.ok(true, 'client cannot call service functions');
  end;
end $$;

-- ---------------------------------------------------------------- other user: RLS isolation
select pg_temp.as_user('b0000000-0000-4000-8000-000000000002');
select pg_temp.ok((select count(*) from public.messages) = 0, 'other user sees no messages');
select pg_temp.ok((select count(*) from public.conversations) = 0, 'other user sees no conversations');
select pg_temp.ok((select count(*) from public.agent_tasks) = 0, 'other user sees no tasks');
select pg_temp.ok((select count(*) from public.audit_logs) = 0, 'other user sees no audit logs');
select pg_temp.ok((select count(*) from public.courses) >= 10, 'catalog visible to signed-in user');
do $$ begin
  begin
    perform public.enqueue_message((select v::uuid from pg_temp.ctx where k='conv'), 'hijack', 'CLAUDE', array['claude'], 'x', gen_random_uuid());
    raise exception 'FAIL: enqueue into foreign conversation';
  exception when insufficient_privilege then perform pg_temp.ok(true, 'cannot post into another user''s conversation');
  end;
  begin
    perform public.cancel_task((select v::uuid from pg_temp.ctx where k='task1'));
    raise exception 'FAIL: cancelled foreign task';
  exception when insufficient_privilege then perform pg_temp.ok(true, 'cannot cancel another user''s task');
  end;
end $$;
update public.courses set title = 'hacked' where slug = 'cs50p';
select pg_temp.as_service();
select pg_temp.ok((select title from public.courses where slug = 'cs50p' and owner_id is null) <> 'hacked', 'catalog rows are read-only for users');

-- ---------------------------------------------------------------- anon: nothing
select pg_temp.as_anon();
do $$ begin
  begin
    perform 1 from public.messages limit 1;
    raise exception 'FAIL: anon read messages';
  exception when insufficient_privilege then perform pg_temp.ok(true, 'anonymous visitor cannot read messages');
  end;
  begin
    perform public.search_memory('python', 5);
    raise exception 'FAIL: anon searched memory';
  exception when insufficient_privilege then perform pg_temp.ok(true, 'anonymous visitor cannot search archive');
  end;
  begin
    perform 1 from public.attachments limit 1;
    raise exception 'FAIL: anon read attachments';
  exception when insufficient_privilege then perform pg_temp.ok(true, 'anonymous visitor cannot read attachments');
  end;
end $$;

-- ---------------------------------------------------------------- service: dispatch, claim, submit, correlation
select pg_temp.as_service();
do $$
declare p jsonb; p2 jsonb; c jsonb; s jsonb; s2 jsonb; task uuid := (select v::uuid from pg_temp.ctx where k='task1');
begin
  p := public.dispatch_prepare(task, 'a0000000-0000-4000-8000-000000000001');
  perform pg_temp.ok((p ->> 'ok')::boolean and length(p ->> 'token') = 64, 'dispatch_prepare issues capability token');
  p2 := public.dispatch_prepare(task, 'a0000000-0000-4000-8000-000000000001');
  perform pg_temp.ok(p2 ->> 'reason' = 'not_queued', 'second dispatch refused (no duplicate dispatch)');
  perform pg_temp.ok((public.dispatch_prepare(task, 'b0000000-0000-4000-8000-000000000002') ->> 'reason') = 'not_found', 'dispatch checks owner');
  c := public.agent_claim(task, repeat('0', 64));
  perform pg_temp.ok(c ->> 'reason' = 'invalid_or_expired_token', 'claim with wrong token refused');
  c := public.agent_claim(task, p ->> 'token');
  perform pg_temp.ok((c ->> 'ok')::boolean and c -> 'context' -> 'message' ->> 'content' like '%ZEBRA4711%', 'claim returns minimal context with the message');
  perform pg_temp.ok((select status from public.agent_tasks where id = task) = 'RUNNING', 'task RUNNING after claim');
  s := public.agent_submit(task, p ->> 'token', 'COMPLETED', 'Funksiya (function) — təkrar istifadə olunan kod blokudur.',
        '[{"url":"https://cs50.harvard.edu/python/notes/0/"}]',
        '[{"term":"function","az":"funksiya","pron":"fank-şın"}]',
        '[{"kind":"concept","title":"Python funksiyaları","content":"def ilə yaradılır","importance":4}]');
  perform pg_temp.ok((s ->> 'ok')::boolean and not (s ->> 'duplicate')::boolean, 'agent result stored');
  s2 := public.agent_submit(task, p ->> 'token', 'COMPLETED', 'second copy');
  perform pg_temp.ok((s2 ->> 'duplicate')::boolean, 'duplicate result ignored');
  perform pg_temp.ok((select count(*) from public.agent_responses where task_id = task) = 1, 'exactly one response per task');
  perform pg_temp.ok((select r.message_id = m.id and m.reply_to = (select v::uuid from pg_temp.ctx where k='msg1')
                        from public.agent_responses r join public.messages m on m.id = r.message_id where r.task_id = task), 'response correlated to task, message and source message');
  perform pg_temp.ok((select status from public.agent_tasks where id = task) = 'COMPLETED', 'task COMPLETED');
  perform pg_temp.ok((select status from public.messages where id = (select v::uuid from pg_temp.ctx where k='msg1')) = 'answered', 'user message marked answered');
  perform pg_temp.ok((select count(*) from public.task_events where task_id = task) = 4, 'task events: QUEUED, DISPATCHED, RUNNING, COMPLETED');
  begin
    update public.agent_tasks set status = 'RUNNING' where id = task;
    raise exception 'FAIL: COMPLETED -> RUNNING allowed';
  exception when invalid_parameter_value then perform pg_temp.ok(true, 'invalid state transition rejected');
  end;
end $$;

-- ---------------------------------------------------------------- BOTH + GitHub webhook duplicates + pause
select pg_temp.as_user('a0000000-0000-4000-8000-000000000001');
do $$
declare r jsonb; conv uuid := (select v::uuid from pg_temp.ctx where k='conv');
begin
  r := public.enqueue_message(conv, 'CS50P Lecture 0 üçün konspekt hazırla və sonra məni yoxla', 'BOTH', array['gpt','claude'],
         'both', 'd0000000-0000-4000-8000-000000000002', '{"gpt":"notes_az","claude":"tutor_quiz"}');
  perform pg_temp.ok(jsonb_array_length(r -> 'task_ids') = 2, 'BOTH creates two tasks');
  perform pg_temp.ok((select count(distinct role_hint) = 2 and count(distinct group_id) = 1 from public.agent_tasks where source_message_id = (r ->> 'message_id')::uuid), 'BOTH tasks share group with different roles');
  insert into pg_temp.ctx select 'gpt_task', id::text from public.agent_tasks where source_message_id = (r ->> 'message_id')::uuid and agent_id = 'gpt';
  insert into pg_temp.ctx select 'claude_task2', id::text from public.agent_tasks where source_message_id = (r ->> 'message_id')::uuid and agent_id = 'claude';
  insert into pg_temp.ctx values ('msg2', r ->> 'message_id');
  perform public.set_dispatch_paused(true, 'test');
end $$;
select pg_temp.as_service();
select pg_temp.ok((public.dispatch_prepare((select v::uuid from pg_temp.ctx where k='gpt_task'), 'a0000000-0000-4000-8000-000000000001') ->> 'reason') = 'paused', 'SAXLA blocks new dispatch');
select pg_temp.as_user('a0000000-0000-4000-8000-000000000001');
select public.set_dispatch_paused(false);
select pg_temp.as_service();
do $$
declare p jsonb; g1 jsonb; g2 jsonb; g3 jsonb; gt uuid := (select v::uuid from pg_temp.ctx where k='gpt_task');
begin
  p := public.dispatch_prepare(gt, 'a0000000-0000-4000-8000-000000000001');
  perform pg_temp.ok((p ->> 'ok')::boolean, 'DAVAM resumes dispatch of the same queued task');
  perform public.dispatch_mark(gt, true, 'https://github.com/example/private/pull/1', null);
  g1 := public.github_result('delivery-0001', 'issue_comment', gt, 'GPT konspekt: Functions, Variables …', 'a0000000-0000-4000-8000-000000000001', 'https://github.com/example/private/pull/1');
  g2 := public.github_result('delivery-0001', 'issue_comment', gt, 'GPT konspekt: Functions, Variables …', 'a0000000-0000-4000-8000-000000000001', 'https://github.com/example/private/pull/1');
  g3 := public.github_result('delivery-0002', 'issue_comment', gt, 'another copy', 'a0000000-0000-4000-8000-000000000001', 'https://github.com/example/private/pull/1');
  perform pg_temp.ok((g1 ->> 'ok')::boolean, 'webhook result stored');
  perform pg_temp.ok((g2 ->> 'duplicate_delivery')::boolean, 'replayed webhook delivery ignored');
  perform pg_temp.ok((g3 ->> 'duplicate')::boolean, 'second delivery for same task does not duplicate');
  perform pg_temp.ok((select status from public.messages where id = (select v::uuid from pg_temp.ctx where k='msg2')) = 'partial', 'BOTH message partial while Claude part open');
end $$;

-- cancel queued Claude part, then compact must be honest about open/closed work
select pg_temp.as_user('a0000000-0000-4000-8000-000000000001');
select pg_temp.ok((public.cancel_task((select v::uuid from pg_temp.ctx where k='claude_task2')) ->> 'status') = 'CANCELLED', 'queued task cancelled');

-- ---------------------------------------------------------------- course progress, SRS, plan
insert into public.lesson_progress (lesson_id, status, percent) values (md5('vaa:lesson:cs50p:0')::uuid, 'in_progress', 40);
select pg_temp.ok((select count(*) from public.lesson_progress) = 1, 'course progress saved');
with v as (insert into public.vocabulary (term, translation_az, pronunciation) values ('variable', 'dəyişən', 'veri-ebl') returning id) insert into pg_temp.ctx select 'vocab', id::text from v;
with f as (insert into public.flashcards (vocabulary_id, front, back) values ((select v::uuid from pg_temp.ctx where k='vocab'), 'variable', 'dəyişən') returning id) insert into pg_temp.ctx select 'card', id::text from f;
do $$ begin
  begin
    insert into public.vocabulary (term, translation_az) values ('Variable', 'dup');
    raise exception 'FAIL: duplicate term accepted';
  exception when unique_violation then perform pg_temp.ok(true, 'vocabulary term unique (case-insensitive)');
  end;
end $$;
select pg_temp.ok((public.review_flashcard((select v::uuid from pg_temp.ctx where k='card'), 5)).interval_days = 1, 'SM-2 first review interval 1');
select pg_temp.ok((public.review_flashcard((select v::uuid from pg_temp.ctx where k='card'), 5)).interval_days = 6, 'SM-2 second review interval 6');
select pg_temp.ok((public.review_flashcard((select v::uuid from pg_temp.ctx where k='card'), 4)).interval_days >= 15, 'SM-2 third review grows interval');
select pg_temp.ok((select (public.review_flashcard((select v::uuid from pg_temp.ctx where k='card'), 1)).interval_days = 1), 'SM-2 lapse resets interval');
select pg_temp.ok((select times_forgotten from public.vocabulary where id = (select v::uuid from pg_temp.ctx where k='vocab')) = 1, 'forgotten counter increments');
select pg_temp.ok((select sum((i ->> 'minutes')::int) from jsonb_array_elements((public.generate_daily_plan('2026-12-16', 180)).items) i) = 180, 'weekday plan splits 180 minutes');
select pg_temp.ok((select (i ->> 'minutes')::int from jsonb_array_elements((public.generate_daily_plan('2026-12-16', 180)).items) i where i ->> 'id' = 'python') = 45, 'Python share 25%');
select pg_temp.ok((public.generate_daily_plan('2026-12-20', 180)).is_rest_day, 'Sunday is rest/review day');
select pg_temp.ok((select count(*) from public.daily_plans where plan_date = '2026-12-16') = 1, 'plan regeneration is idempotent');

-- ---------------------------------------------------------------- compact + memory continuation (Test D/E)
do $$
declare c1 jsonb; c2 jsonb; c3 jsonb; r jsonb; conv2 uuid; p jsonb; cl jsonb; ex jsonb; t text; rows jsonb; rs jsonb;
        before_counts jsonb; before_hash text;
begin
  c1 := public.compact_day('day_end');
  perform pg_temp.ok(c1 ->> 'status' = 'VERIFIED' and (c1 ->> 'version')::int = 1, 'GÜNÜ BİTİR: checkpoint v1 VERIFIED when no agent work is open');
  perform pg_temp.ok(c1 ->> 'native_compact' = 'NOT_AVAILABLE', 'native compact honestly reported as not available');
  c2 := public.compact_day('day_end');
  perform pg_temp.ok((c2 ->> 'duplicate')::boolean and c2 ->> 'checkpoint_id' = c1 ->> 'checkpoint_id', 'second click is idempotent');
  perform pg_temp.ok((select count(*) from public.memory_checkpoints) = 1, 'no duplicate checkpoint');
  perform pg_temp.ok((select count(*) from public.vocabulary where lower(term) = 'function' and source = 'compact') = 1, 'agent term moved to vocabulary');
  perform pg_temp.ok((select count(*) from public.flashcards f join public.vocabulary v on v.id = f.vocabulary_id where lower(v.term) = 'function') = 1, 'flashcard created for new term');
  perform pg_temp.ok((select count(*) from public.memory_entries where tier = 'compact' and kind = 'concept' and title = 'Python funksiyaları') = 1, 'agent concept promoted to compact memory');
  perform pg_temp.ok((select count(*) from public.memory_sources where checkpoint_id = (c1 ->> 'checkpoint_id')::uuid and message_count > 0) = 1, 'checkpoint records which messages it summarises');
  perform pg_temp.ok((select gpt_summary like '# GPT Work%' and claude_summary like '# Claude%' and bootstrap_context like '# Bootstrap v1%'
                        from public.memory_checkpoints where id = (c1 ->> 'checkpoint_id')::uuid), 'checkpoint links GPT + Claude summaries + bootstrap');
  perform pg_temp.ok((select count(*) from public.daily_plans where plan_date = public.baku_today() + 1) = 1, 'tomorrow plan prepared');

  -- YENİ SESSİYA keeps memory and continues from checkpoint
  conv2 := public.new_session('Yeni sessiya testi');
  perform pg_temp.ok((select bootstrap_checkpoint_id from public.conversations where id = conv2) = (c1 ->> 'checkpoint_id')::uuid, 'new session starts from latest checkpoint');
  perform pg_temp.ok((select count(*) from public.messages) >= 3, 'new session deleted nothing');
  r := public.enqueue_message(conv2, 'ZEBRA4711 haqqında əvvəl nə yazmışdım?', 'CLAUDE', array['claude'], 'memory', 'd0000000-0000-4000-8000-000000000003');
  insert into pg_temp.ctx values ('task3', r -> 'task_ids' ->> 0);

  c3 := public.compact_day('compact_now');
  perform pg_temp.ok(c3 ->> 'status' = 'PARTIAL', 'compact is PARTIAL while an agent task is open (day not shown as closed)');
end $$;

select pg_temp.as_service();
do $$
declare p jsonb; cl jsonb; task uuid := (select v::uuid from pg_temp.ctx where k='task3');
begin
  p := public.dispatch_prepare(task, 'a0000000-0000-4000-8000-000000000001');
  cl := public.agent_claim(task, p ->> 'token');
  perform pg_temp.ok(cl -> 'context' -> 'checkpoint' ->> 'bootstrap' like '# Bootstrap v%', 'new session context carries checkpoint bootstrap');
  perform pg_temp.ok((cl -> 'context' -> 'related')::text like '%ZEBRA4711%', 'unique fact from previous session recalled via full-text memory');
  perform pg_temp.ok(jsonb_array_length(cl -> 'context' -> 'recent_messages') = 0, 'previous conversation is not loaded wholesale');
  perform pg_temp.ok((cl -> 'context' ->> 'budget_chars')::int = 12000, 'context budget applied');
end $$;

select pg_temp.as_user('a0000000-0000-4000-8000-000000000001');
select pg_temp.ok((select content from public.messages where id = (select v::uuid from pg_temp.ctx where k='msg1')) = 'Python funksiya nədir? Mənə izah et. ZEBRA4711 qeydi', 'original message unchanged in archive');
select pg_temp.ok((public.archive_integrity_check() ->> 'ok')::boolean, 'archive integrity check passes');
select pg_temp.ok((select count(*) from public.search_memory('ZEBRA4711', 10)) >= 1, 'archive search finds the fact');

-- ---------------------------------------------------------------- backup -> delete -> restore
do $$
declare ex jsonb := '{}'::jsonb; t text; rows jsonb; m jsonb; m2 jsonb; rs jsonb;
begin
  foreach t in array public.backup_tables() loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from public.%I x where owner_id = auth.uid()', t) into rows;
    ex := ex || jsonb_build_object(t, rows);
  end loop;
  m := public.backup_manifest();
  ex := jsonb_build_object('format', 'valeh-ai-academy-backup', 'version', 1, 'tables', ex);
  rs := public.restore_backup(ex);
  perform pg_temp.ok((rs -> 'report' -> 'messages' ->> 'inserted')::int = 0, 'restore over existing data inserts nothing (idempotent)');
  begin
    perform public.delete_my_data('yes');
    raise exception 'FAIL: delete without confirmation';
  exception when invalid_parameter_value then perform pg_temp.ok(true, 'delete requires exact confirmation');
  end;
  perform public.delete_my_data('HAMISINI SIL');
  perform pg_temp.ok((select count(*) from public.messages) = 0 and (select count(*) from public.vocabulary) = 0, 'owner can delete all personal data');
  rs := public.restore_backup(ex);
  m2 := public.backup_manifest();
  perform pg_temp.ok(m2 -> 'counts' -> 'messages' = m -> 'counts' -> 'messages' and m2 -> 'counts' -> 'agent_tasks' = m -> 'counts' -> 'agent_tasks'
                     and m2 -> 'counts' -> 'memory_checkpoints' = m -> 'counts' -> 'memory_checkpoints', 'restore brings back the same row counts');
  perform pg_temp.ok(m2 -> 'archive' ->> 'archive_hash' = m -> 'archive' ->> 'archive_hash', 'restored archive hash identical');
  -- tampered message is rejected
  delete from public.notes;
  ex := jsonb_set(ex, '{tables,messages}', jsonb_build_array(jsonb_set(ex -> 'tables' -> 'messages' -> 0, '{content}', '"tampered"')));
  perform public.delete_my_data('HAMISINI SIL');
  begin
    rs := public.restore_backup(ex);
    raise exception 'FAIL: tampered backup restored';
  exception when invalid_parameter_value then
    perform pg_temp.ok((select count(*) from public.messages) = 0, 'tampered backup rejected as a whole (hash check)');
  end;
end $$;

rollback;
