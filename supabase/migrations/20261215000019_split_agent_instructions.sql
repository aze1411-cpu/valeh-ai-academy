-- Owner request (2026-12-16): separate instructions for GPT and for Claude, 1500 characters each.
-- agent_instructions (migration 18, still empty in production) becomes claude_instructions; gpt_instructions is new.
-- build_agent_context sends each agent only its own text as context.owner.instructions.
do $$ begin
  if exists (select from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'agent_instructions')
     and not exists (select from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'claude_instructions') then
    alter table public.profiles rename column agent_instructions to claude_instructions;
  end if;
end $$;
alter table public.profiles add column if not exists claude_instructions text not null default '';
alter table public.profiles add column if not exists gpt_instructions text not null default '';
do $$ begin
  if not exists (select from pg_constraint where conname = 'profiles_claude_instructions_len') then
    alter table public.profiles add constraint profiles_claude_instructions_len check (char_length(claude_instructions) <= 1500);
  end if;
  if not exists (select from pg_constraint where conname = 'profiles_gpt_instructions_len') then
    alter table public.profiles add constraint profiles_gpt_instructions_len check (char_length(gpt_instructions) <= 1500);
  end if;
end $$;
-- Whatever was written in the single field before the split applies to both agents.
update public.profiles set gpt_instructions = claude_instructions where gpt_instructions = '' and claude_instructions <> '';

create or replace function public.build_agent_context(p_task_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  t public.agent_tasks;
  p public.profiles;
  cp public.memory_checkpoints;
  conv public.conversations;
  src public.messages;
  budget int;
  v_recent jsonb;
  v_compact jsonb;
  v_related jsonb;
  v_lesson jsonb;
  v_sources jsonb;
  v_group jsonb;
  q tsquery;
  result jsonb;
  material text;
  part text;
  trimmed boolean:=false;
  summary text;
  v_style text;
begin
  select * into t from public.agent_tasks where id = p_task_id;
  if not found then raise exception 'Task not found'; end if;
  select * into p from public.profiles where id = t.owner_id;
  budget := case when p.token_saver then least(p.context_budget_chars, 4000) else p.context_budget_chars end;
  v_style := case when t.agent_id = 'gpt' then p.gpt_instructions else p.claude_instructions end;
  if t.source_type='smoke_test' then
    return jsonb_build_object('task',jsonb_build_object('id',t.id,'source_type','smoke_test','instructions','Reply with one short AZ confirmation and the task ID.','role_hint','smoke_test','mode',t.mode));
  end if;
  select * into conv from public.conversations where id = t.conversation_id and owner_id=t.owner_id;
  select * into src from public.messages where id = t.source_message_id and owner_id=t.owner_id;
  select * into cp from public.memory_checkpoints
   where owner_id = t.owner_id and (t.source_type<>'compact' or id=t.source_id) and (conv.bootstrap_checkpoint_id is null or version >= (select version from public.memory_checkpoints where id = conv.bootstrap_checkpoint_id))
   order by version desc limit 1;

  select coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'title', title, 'content', left(content, 300)) order by (kind in ('decision','next_step','open_task')) desc, importance desc, updated_at desc), '[]'::jsonb)
    into v_compact
    from (select * from public.memory_entries where owner_id = t.owner_id and active and (tier = 'compact' or (tier='working' and kind in ('decision','next_step')))
          order by (kind in ('decision','next_step','open_task')) desc, importance desc, updated_at desc limit case when p.token_saver then 6 else 15 end) e;

  -- recent conversation turns, newest last, trimmed to ~35% of the budget
  select coalesce(jsonb_agg(x order by x ->> 'at'), '[]'::jsonb) into v_recent from (
    select jsonb_build_object('role', role, 'agent', agent_id, 'at', created_at, 'content', left(content, 1500)) x,
           sum(least(char_length(content), 1500)) over (order by created_at desc) running
      from public.messages
     where owner_id=t.owner_id and conversation_id = t.conversation_id and status not in ('failed','blocked') and metadata->>'accepted' is distinct from 'false' and (src.id is null or created_at <= src.created_at) and id is distinct from src.id
     order by created_at desc limit case when p.token_saver then 4 else 12 end
  ) r where running <= budget * 0.35;

  q := public.keywords_tsquery(public.fold_az(left(coalesce(src.content, t.instructions, ''), 400)));
  if q is not null then
    select coalesce(jsonb_agg(jsonb_build_object('source', s, 'title', title, 'snippet', snip)), '[]'::jsonb) into v_related from (
      select 'memory' s, title, left(content, 300) snip, ts_rank(fts, q) * 1.5 rk from public.memory_entries
       where owner_id = t.owner_id and active and tier<>'compact' and kind not in ('summary','decision','next_step') and to_tsvector('simple',public.fold_az(title||' '||content)) @@ q
      union all
      select 'note', title, left(content, 300), ts_rank(fts, q) * 1.2 from public.notes where owner_id=t.owner_id and to_tsvector('simple',public.fold_az(title||' '||content)) @@ q
      union all
      select 'message', left(content, 60), left(content, 300), ts_rank(to_tsvector('simple',public.fold_az(content)), q) from public.messages
       where owner_id = t.owner_id and to_tsvector('simple',public.fold_az(content)) @@ q and status not in ('failed','blocked') and metadata->>'accepted' is distinct from 'false' and conversation_id is distinct from t.conversation_id
      order by rk desc limit case when p.token_saver then 2 else 5 end) rel;
  end if;

  select jsonb_build_object('lesson', l.title, 'topic', l.topic, 'video_url', l.video_url, 'notes_url', l.notes_url,'transcript_url',l.transcript_url,
                            'course', c.title, 'course_slug', c.slug, 'academic_policy_url', c.academic_policy_url)
    into v_lesson
    from public.lessons l join public.courses c on c.id = l.course_id
   where (l.owner_id is null or l.owner_id=t.owner_id) and (c.owner_id is null or c.owner_id=t.owner_id) and l.id = coalesce(case when t.source_type in ('lesson','chat') then t.source_id end,conv.lesson_id);
  if v_lesson is null and conv.course_id is not null then
    select jsonb_build_object('course', c.title, 'course_slug', c.slug, 'academic_policy_url', c.academic_policy_url) into v_lesson
      from public.courses c where c.id = conv.course_id and (c.owner_id is null or c.owner_id=t.owner_id);
  end if;

  -- cached source analyses for URLs in the message (avoid researching the same URL twice)
  select coalesce(jsonb_agg(jsonb_build_object('url', d.url, 'title', d.title, 'analysis', left(d.analysis, 1500), 'analyzed_at', d.analyzed_at)), '[]'::jsonb)
    into v_sources
    from public.source_documents d
   where d.owner_id = t.owner_id and d.analysis is not null
     and d.normalized_url in (select public.normalize_url(u[1]) from regexp_matches(coalesce(src.content, t.instructions, ''), '(https://[^\s)>\]]+)', 'g') u);

  if t.group_id is not null then
    select jsonb_build_object('partner_agent', o.agent_id, 'partner_role', o.role_hint) into v_group
      from public.agent_tasks o where o.owner_id=t.owner_id and o.group_id = t.group_id and o.id <> t.id limit 1;
  end if;

  if t.mode='BOTH' and t.agent_id='claude' then
    select r.content into strict material from public.agent_tasks g join public.agent_responses r on r.task_id=g.id
    where g.owner_id=t.owner_id and r.owner_id=t.owner_id and g.group_id=t.group_id and g.agent_id='gpt'
      and g.status='COMPLETED' and r.accepted and r.channel='github_webhook';
    v_sources:='[]'; -- do not repeat the parent's material through the URL cache
    v_group:=v_group||jsonb_build_object('gpt_material',left(material,budget/3),'original_chars',length(material));
  end if;
  select content into summary from public.memory_entries where owner_id=t.owner_id and active and kind='summary'
    and checkpoint_id in (select id from public.memory_checkpoints where owner_id=t.owner_id and version<=cp.version) and author in ('gpt','claude') order by created_at desc limit 1;
  result := jsonb_build_object(
    'task', jsonb_build_object('id', t.id, 'agent', t.agent_id, 'mode', t.mode, 'role_hint', t.role_hint, 'source_type', t.source_type,
                               'instructions',left(t.instructions,budget/4), 'route_reason', t.route_reason),
    'owner', jsonb_build_object('name', p.display_name, 'level', p.level, 'roadmap_month', p.current_month, 'language', 'az (English terms in parallel)', 'timezone', p.timezone)
                || case when btrim(v_style)<>'' then jsonb_build_object('instructions', v_style) else '{}'::jsonb end,
    'message', case when src.id is null then null else jsonb_build_object('id', src.id, 'content', left(src.content, greatest(budget / 3, 2000))) end,
    'checkpoint', case when cp.id is null then null else jsonb_build_object('version', cp.version, 'day', cp.day,
       'bootstrap', left(cp.bootstrap_context, (budget * 0.25)::int),
       'agent_summary', left(coalesce(summary,case when t.agent_id = 'gpt' then cp.gpt_summary else cp.claude_summary end), (budget * 0.15)::int)) end,
    'compact_memory', v_compact,
    'recent_messages', coalesce(v_recent, '[]'::jsonb),
    'related', coalesce(v_related, '[]'::jsonb),
    'lesson', v_lesson,
    'cached_sources', v_sources,
    'both_mode', v_group,
    'budget_chars', budget);
  if t.source_type='compact' then
    select jsonb_agg(x order by x->>'at') into v_recent from (
      select jsonb_build_object('at',m.created_at,'role',m.role,'agent',m.agent_id,'content',left(m.content,450)) x
      from public.messages m where m.owner_id=t.owner_id and m.created_at<=cp.created_at
        and (m.created_at at time zone 'Asia/Baku')::date=cp.day
      order by m.created_at desc limit 12) z;
    result:=result||jsonb_build_object('recent_messages',coalesce(v_recent,'[]'),'related','[]'::jsonb);
  end if;
  -- The cap covers serialized JSON (including escaping). Preserve the current turn and handoff first.
  result:=result||jsonb_build_object('truncated',false,'excerpt_policy','Memory, history and sources are excerpts. Ask before inferring omitted details.');
  trimmed:=coalesce(length(src.content)>greatest(budget/3,2000),false) or coalesce(length(material)>budget/3,false)
     or coalesce(length(t.instructions)>budget/4,false) or coalesce(length(cp.bootstrap_context)>budget/4,false);
  foreach part in array array['recent_messages','related','cached_sources','compact_memory'] loop
    while length(result::text)>budget and jsonb_array_length(result->part)>0 loop
      result:=jsonb_set(result,array[part],(result->part) - (case when part='recent_messages' then 0 else -1 end));
      trimmed:=true;
    end loop;
  end loop;
  foreach part in array array['checkpoint','lesson','owner'] loop
    exit when length(result::text)<=budget;
    result:=result-part; trimmed:=true;
  end loop;
  while length(result::text)>budget loop
    trimmed:=true;
    if coalesce(length(result#>>'{message,content}'),0)>250 then
      result:=jsonb_set(result,'{message,content}',to_jsonb(left(result#>>'{message,content}',length(result#>>'{message,content}')*3/4)));
    elsif coalesce(length(result#>>'{both_mode,gpt_material}'),0)>200 then
      result:=jsonb_set(result,'{both_mode,gpt_material}',to_jsonb(left(result#>>'{both_mode,gpt_material}',length(result#>>'{both_mode,gpt_material}')*3/4)));
    elsif coalesce(length(result#>>'{task,instructions}'),0)>120 then
      result:=jsonb_set(result,'{task,instructions}',to_jsonb(left(result#>>'{task,instructions}',length(result#>>'{task,instructions}')/2)));
    else raise exception 'Context budget too small'; end if;
  end loop;
  result:=jsonb_set(result,'{truncated}',to_jsonb(trimmed));
  update public.agent_tasks set context_chars = char_length(result::text) where id = t.id;
  return result;
end;
$$;
