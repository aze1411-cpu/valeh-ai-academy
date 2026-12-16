-- Test only in throwaway PostgreSQL. No live user data.
begin;
insert into private.owner_allowlist(email) values ('curriculum-test@example.invalid') on conflict do nothing;
insert into auth.users(id,email) values ('00000000-0000-4000-8000-000000000081','curriculum-test@example.invalid');
insert into public.profiles(id) values ('00000000-0000-4000-8000-000000000081') on conflict (id) do nothing;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000081',true);
\ir academy_study_20261216.sql
\ir academy_study_20261216.sql
do $$
declare
  p public.daily_plans;
  stage int;
  s date;
  a int;
  prog int;
  e int;
  ai_slug text;
begin
  if (select count(*) from public.courses where owner_id is null)<>27
    or (select count(*) from public.lessons where owner_id is null)<>835
    or (select count(*) from public.courses where owner_id is null and roadmap_month is not null)<>13
    then raise exception 'FAIL: unexpected catalog size'; end if;
  if (select count(*) from public.portfolio_projects where owner_id=auth.uid() and status='planned')<>6
    or (select count(*) from public.quizzes where owner_id=auth.uid() and topic like 'stage-%' and jsonb_array_length(questions)=3)<>6
    or (select count(*) from public.certificates where owner_id=auth.uid() and status='planned')<>15
    or not exists(select from public.profiles where id=auth.uid() and length(gpt_instructions) between 100 and 400 and length(claude_instructions) between 100 and 400)
    then raise exception 'FAIL: study setup'; end if;
  for stage in 1..6 loop
    if stage=6 then
      p:=public.generate_daily_plan(date '2027-02-06',180,'generator');
      update public.profiles set current_month=6 where id=auth.uid();
      p:=public.generate_daily_plan(date '2027-02-08',180,'generator');
      if not exists(select from jsonb_array_elements(p.items) i where i->>'course_slug'='kaggle-intro-ml') then raise exception 'ML prerequisite skipped'; end if;
      insert into public.lesson_progress(owner_id,lesson_id,status,percent,completed_at)
      select auth.uid(),l.id,'completed',100,now() from public.lessons l join public.courses c on c.id=l.course_id where c.slug='kaggle-intro-ml';
    end if;
    update public.profiles set current_month=stage where id='00000000-0000-4000-8000-000000000081';
    s := date '2027-01-04' + ((stage-1)*7);
    p := public.generate_daily_plan(s,180,'generator');
    select coalesce(sum((i->>'minutes')::int) filter(where i->>'category'='ai'),0),
           coalesce(sum((i->>'minutes')::int) filter(where i->>'category' in ('python','practice')),0),
           coalesce(sum((i->>'minutes')::int) filter(where i->>'category'='english'),0)
      into a,prog,e from jsonb_array_elements(p.items) i;
    if a<>81 or prog<>63 or e<>36 then raise exception 'FAIL: stage % allocated %/%/%',stage,a,prog,e; end if;
    select i->>'course_slug' into ai_slug from jsonb_array_elements(p.items) i where i->>'id'='ai';
    if not exists(select 1 from public.courses where slug=ai_slug and owner_id is null and course_free='yes' and certificate_type='free_certificate' and roadmap_month=stage)
      then raise exception 'FAIL: stage % invalid course %',stage,ai_slug; end if;
    if not exists(select 1 from jsonb_array_elements(p.items) i where i->>'id'='english' and i->>'course_slug'='fcc-english-a2')
      then raise exception 'FAIL: A2 prerequisite not preserved'; end if;
  end loop;
  update public.profiles set current_month=3 where id=auth.uid();
  p:=public.generate_daily_plan(date '2027-02-09',60,'generator');
  if not exists(select from jsonb_array_elements(p.items) i where i->>'course_slug'='cs50sql' and i->>'lesson_id' is not null) then raise exception 'SQL missing'; end if;
  update public.daily_plans set items=jsonb_set(items,'{0,done}','true') where id=p.id;
  insert into public.lesson_progress(owner_id,lesson_id,status,percent,completed_at) values(auth.uid(),(p.items->0->>'lesson_id')::uuid,'completed',100,now());
  p:=public.generate_daily_plan(date '2027-02-09',60,'generator');
  if (p.items->0->>'done')::boolean or exists(select from public.lesson_progress lp where lp.lesson_id=(p.items->0->>'lesson_id')::uuid and lp.status='completed') then raise exception 'Stale completion'; end if;
  p:=public.generate_daily_plan(date '2027-02-14',180,'generator');
  if not p.is_rest_day or p.total_minutes<>60 then raise exception 'Rest day budget'; end if;
  update public.profiles set current_month=4 where id=auth.uid();
  update public.certificates set status='earned',completed_on=current_date where owner_id=auth.uid() and course_id=(select id from public.courses where slug='fcc-english-a2');
  p:=public.generate_daily_plan(date '2027-02-15',180,'generator');
  if not exists(select from jsonb_array_elements(p.items) i where i->>'course_slug'='fcc-english-b1' and i->>'lesson_id' is not null) then raise exception 'B1 not unlocked'; end if;
  raise notice 'PASS: 6 stages, 81/63/36, core AI eligibility, A2 prerequisite';
end $$;
rollback;
