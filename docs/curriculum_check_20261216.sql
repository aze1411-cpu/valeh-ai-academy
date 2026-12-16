-- Test only in throwaway PostgreSQL. No live user data.
begin;
insert into private.owner_allowlist(email) values ('curriculum-test@example.invalid') on conflict do nothing;
insert into auth.users(id,email) values ('00000000-0000-4000-8000-000000000081','curriculum-test@example.invalid');
insert into public.profiles(id) values ('00000000-0000-4000-8000-000000000081') on conflict (id) do nothing;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000081',true);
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
  for stage in 1..6 loop
    update public.profiles set current_month=stage where id='00000000-0000-4000-8000-000000000081';
    s := date '2027-01-04' + ((stage-1)*7);
    p := public.generate_daily_plan(s,180,'curriculum-test');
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
  raise notice 'PASS: 6 stages, 81/63/36, core AI eligibility, A2 prerequisite';
end $$;
rollback;
