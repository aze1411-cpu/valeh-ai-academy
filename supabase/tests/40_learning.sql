-- Local fixtures only. GPT/Claude output below is synthetic.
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
declare
 o uuid:=auth.uid(); c uuid; g uuid; h uuid; r jsonb; p jsonb; x jsonb; token text;
 pr text:='https://github.com/example/private/pull/11';
 link text:='https://www.youtube.com/playlist?list=PLhQjrBD2T3817j24-GogXmWqO5Q5vYy0V';
 l uuid:=md5('vaa:lesson:cs50p:0')::uuid;
begin
 perform pg_temp.ok((select count(*) from public.courses where owner_id is null)=17,'17 official catalog courses');
 perform pg_temp.ok((select count(*) from public.lessons where owner_id is null)=307,'307 lesson and supplementary links');
 perform pg_temp.ok((select count(*) from public.course_modules where owner_id is null)=138,'138 catalog modules including supplemental reading');
 perform pg_temp.ok((select count(*) from public.lessons where course_id=md5('vaa:course:cs50p')::uuid)=11,'11 CS50P lessons');
 c:=public.new_session('playlist');
 r:=public.enqueue_learning(c,link,link,null);
 g:=(r#>>'{task_ids,0}')::uuid; h:=(r#>>'{task_ids,1}')::uuid;
 perform pg_temp.ok(public.enqueue_learning(c,link,link,null)->>'duplicate'='true','playlist double click suppressed');
 perform pg_temp.as_service();
 perform public.dispatch_prepare(g,o);
 x:=public.build_agent_context(g);
 perform pg_temp.ok(x#>>'{lesson,notes_url}' like '%/python/notes/0/' and x#>>'{task,instructions}' like '%python/weeks/0/%','official fallback available');
 perform public.dispatch_mark(g,true,pr,null);
 perform public.github_result('delivery-9010','issue_comment',g,'fixture only: input and print',o,pr);
 perform pg_temp.ok(exists(select from public.notes where lesson_id=l and author='gpt'),'automatic linked note');
 perform pg_temp.ok(exists(select from public.source_documents where lesson_id=l and analysis like 'fixture%'),'video analysis cached');
 p:=public.dispatch_prepare(h,o); token:=p->>'token';
 x:=public.agent_claim(h,token)->'context';
 perform pg_temp.ok(x#>>'{both_mode,gpt_material}' like 'fixture%','tutor sees exact prior result');
 perform public.agent_submit(h,token,'COMPLETED','fixture exercise','[]','[{"term":"input","az":"giriş","pron":"input"}]');
 perform pg_temp.ok(exists(select from public.exercises where lesson_id=l and not is_official_assignment),'independent exercise saved');
 perform pg_temp.ok(exists(select from public.lesson_progress where lesson_id=l and status='in_progress'),'no automatic completion');
 perform pg_temp.as_user(o);
 perform public.compact_day();
 perform pg_temp.ok(exists(select from public.vocabulary v join public.flashcards f on f.vocabulary_id=v.id where v.term='input'),'vocabulary and flashcard linked');
 perform pg_temp.ok((select content=link from public.messages where role='user'),'playlist request intact after compact');
end $$;
rollback;
