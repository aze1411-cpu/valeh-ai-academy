-- Local transactional regression checks. No external providers.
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
 o uuid:=auth.uid(); c uuid; g uuid; h uuid; r jsonb; p jsonb; x jsonb; token text; state text;
 pr text:='https://github.com/example/private/pull/7'; cp uuid;
begin
 perform public.set_integration_config('claude','{"mode":"poll"}');
 update public.profiles set token_saver=true where id=o;
 c:=public.new_session('lesson 1');
 perform public.enqueue_message(c,'Şəbəkə Python: port 5432','AUTO','{}','archive',gen_random_uuid());
 c:=public.new_session('lesson 2');
 perform public.enqueue_message(c,'Şəbəkə Python: TCP transport','AUTO','{}','archive',gen_random_uuid());
 perform pg_temp.ok((select count(*)=2 from public.search_memory('sebeke python')), 'AZ diacritic folding across sessions');
 c:=public.new_session('lesson 3');
 r:=public.enqueue_message(c,'sebeke python','BOTH',array['gpt','claude'],'lesson:both',gen_random_uuid());
 g:=(r#>>'{task_ids,0}')::uuid; h:=(r#>>'{task_ids,1}')::uuid;
 perform pg_temp.as_service();
 perform pg_temp.ok(public.dispatch_prepare(h,o)->>'reason'='waiting_for_gpt','BOTH cannot fire early');
 perform pg_temp.ok(public.agent_poll('claude',repeat('ab',32))->>'empty'='true','poll skips dependent work');
 p:=public.dispatch_prepare(g,o);
 perform pg_temp.ok(public.dispatch_prepare(g,o)->>'ok'='false','second dispatch refused');
 x:=public.build_agent_context(g);
 perform pg_temp.ok(x->>'related' like '%5432%' and x->>'related' like '%TCP%','two separate archived facts reach new context');
 perform public.dispatch_mark(g,true,pr,null);
 perform pg_temp.ok(public.github_result('delivery-9001','issue_comment',g,'wrong',o,pr||'1')->>'ok'='false','wrong PR cannot supply material');
 r:=public.github_result('delivery-9002','issue_comment',g,'material:TCP'||repeat('X',10000),o,pr);
 perform pg_temp.ok(r->>'next_task'=h::text,'accepted PR releases correct Claude task');
 p:=public.agent_poll('claude',repeat('ab',32)); token:=p->>'token';
 perform pg_temp.ok(public.agent_submit(h,token,'COMPLETED','no claim')->>'ok'='false','submit requires claim');
 x:=public.agent_claim(h,token)->'context';
 perform pg_temp.ok(x#>>'{both_mode,gpt_material}' like 'material:TCP%' and length(x::text)<=4000 and x->>'truncated'='true','bounded handoff with explicit truncation');
 perform pg_temp.ok(public.agent_heartbeat(h,token)->>'ok'='true','heartbeat running');
 perform public.agent_submit(h,token,'COMPLETED','exercise');
 perform pg_temp.ok(public.agent_heartbeat(h,token)->>'ok'='false','heartbeat after completion refused');
 perform pg_temp.ok(public.agent_submit(h,repeat('f',64),'COMPLETED','duplicate')->>'ok'='false','invalid capability cannot query duplicates');
 perform pg_temp.ok((select status='VERIFIED' from public.integration_settings where owner_id=o and provider='claude'),'accepted success verifies Claude');
 foreach state in array array['FAILED','BLOCKED'] loop
   perform pg_temp.as_user(o);
   r:=public.enqueue_message(c,'test error','CLAUDE',array['claude'],'test',gen_random_uuid());
   h:=(r#>>'{task_ids,0}')::uuid;
   perform pg_temp.as_service();
   p:=public.dispatch_prepare(h,o);
   perform public.agent_claim(h,p->>'token');
   perform public.agent_submit(h,p->>'token',state,'reason');
   perform pg_temp.ok((select status<>'VERIFIED' from public.integration_settings where owner_id=o and provider='claude'),state||' cannot verify');
   perform pg_temp.ok((select status=lower(state) from public.messages where id=(r->>'message_id')::uuid),state||' propagated to original request');
 end loop;
 perform pg_temp.as_user(o);
 r:=public.enqueue_message(c,'test failed parent','BOTH',array['gpt','claude'],'test',gen_random_uuid());
 g:=(r#>>'{task_ids,0}')::uuid; h:=(r#>>'{task_ids,1}')::uuid;
 perform pg_temp.as_service();
 perform public.dispatch_prepare(g,o); perform public.dispatch_mark(g,false,null,'429');
 perform pg_temp.ok((select status='BLOCKED' and dispatch_count=0 from public.agent_tasks where id=h),'limit blocks child without calls');
 perform pg_temp.as_user(o);
 cp:=(public.compact_day()->>'checkpoint_id')::uuid;
 h:=public.request_summary(cp);
 perform pg_temp.ok(h=public.request_summary(cp),'one semantic request per checkpoint');
 perform pg_temp.ok(public.compact_day()->>'status'='PARTIAL','unfinished summary keeps day partial');
 perform pg_temp.as_service();
 perform public.dispatch_prepare(h,o); perform public.dispatch_mark(h,true,pr||'2',null);
 perform public.github_result('delivery-9003','issue_comment',h,'summary here',o,pr||'2');
 perform pg_temp.ok(exists(select from public.memory_entries where checkpoint_id=cp and content='summary here'),'semantic result linked to checkpoint');
end $$;
rollback;
