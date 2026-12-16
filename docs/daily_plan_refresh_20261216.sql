-- Replaces existing owner-guarded function; no grant/RLS change, no user data update.
CREATE OR REPLACE FUNCTION public.generate_daily_plan(p_date date DEFAULT NULL::date, p_minutes integer DEFAULT NULL::integer, p_source text DEFAULT 'generator'::text)
 RETURNS daily_plans
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_owner uuid := public.require_owner();
  v_date date := coalesce(p_date, public.baku_today());
  v_prof public.profiles;
  v_min int;
  v_prev public.daily_plans;
  v_prev_rate numeric := null;
  v_items jsonb := '[]'::jsonb;
  v_py public.lessons;
  v_ai record;
  v_english record;
  v_program_title text;
  v_ai_minutes integer;
  v_program_minutes integer;
  v_english_minutes integer;
  v_theory_minutes integer;
  v_ex public.exercises;
  v_due int;
  v_weak text;
  v_review_share numeric := 0.0;
  v_plan public.daily_plans;
  v_carry jsonb := '[]'::jsonb;
begin
  select * into v_prof from public.profiles where id = v_owner;
  v_min := coalesce(p_minutes, v_prof.daily_minutes, 180);
  if v_min < 15 or v_min > 720 then raise exception 'minutes 15..720' using errcode = '22023'; end if;

  select * into v_prev from public.daily_plans where owner_id = v_owner and plan_date < v_date order by plan_date desc limit 1;
  if v_prev.id is not null and jsonb_array_length(v_prev.items) > 0 then
    select avg(case when (i ->> 'done')::boolean then 1 else 0 end) into v_prev_rate from jsonb_array_elements(v_prev.items) i;
    select coalesce(jsonb_agg(i || jsonb_build_object('carried', true, 'done', false)), '[]'::jsonb) into v_carry
      from jsonb_array_elements(v_prev.items) i
     where not coalesce((i ->> 'done')::boolean, false) and coalesce(i ->> 'category', '') in ('python', 'ai', 'practice');
  end if;
  if v_prev_rate is not null and v_prev_rate < 0.5 then
    v_review_share := 0.10;
  end if;

  select * into v_py from public.lessons l
   where l.course_id = (select id from public.courses where slug = 'cs50p' and owner_id is null)
     and (l.owner_id is null or l.owner_id=v_owner)
     and not exists (select 1 from public.lesson_progress p where p.lesson_id = l.id and p.owner_id = v_owner and p.status = 'completed')
   order by l.position limit 1;

  -- Pick only a verified, free core AI course, not an English/SQL course.
  -- Rotate through the stage's courses by study day; prefer next unfinished lesson.
  select c.slug, c.title, c.official_url, l.id as lesson_id, l.title as lesson_title, coalesce(l.notes_url,l.video_url,c.official_url) as lesson_url
    into v_ai
    from public.courses c
    left join lateral (
      select ll.id,ll.title,ll.notes_url,ll.video_url from public.lessons ll
      where ll.course_id=c.id and (ll.owner_id is null or ll.owner_id=v_owner)
        and not exists (select 1 from public.lesson_progress p where p.lesson_id=ll.id and p.owner_id=v_owner and p.status='completed')
      order by ll.position,ll.id limit 1
    ) l on true
   where c.owner_id is null and c.roadmap_month = coalesce(v_prof.current_month,1)
     and c.course_free='yes' and c.certificate_type='free_certificate'
     and c.slug not in ('cs50p','cs50sql','fcc-english-a2','fcc-english-b1')
   order by case when c.slug='kaggle-intro-ml' then 0 when c.slug='kaggle-intermediate-ml' then 2 else 1 end,c.slug
   limit 1 offset mod(extract(isodow from v_date)::int-1, greatest(1,(select count(*)::int from public.courses cc
    where cc.owner_id is null and cc.roadmap_month=coalesce(v_prof.current_month,1)
      and cc.course_free='yes' and cc.certificate_type='free_certificate'
      and cc.slug not in ('cs50p','cs50sql','fcc-english-a2','fcc-english-b1'))));

  select c.slug,c.official_url into v_english from public.courses c
   where c.owner_id is null and c.course_free='yes' and c.certificate_type='free_certificate'
     and c.slug=case when coalesce(v_prof.current_month,1)<=3 or not exists (
       select 1 from public.certificates ce join public.courses ca on ca.id=ce.course_id
       where ce.owner_id=v_owner and ce.status='earned' and ca.slug='fcc-english-a2' and ca.owner_id is null
     ) then 'fcc-english-a2' else 'fcc-english-b1' end;

  v_program_title := case coalesce(v_prof.current_month,1)
    when 1 then 'Python əsasları və müstəqil məşq'
    when 2 then 'Git, HTTP, test və debugging'
    when 3 then 'SQL, REST backend və OOP'
    when 4 then 'Agent API, tool calling və təhlükəsizlik'
    when 5 then 'Pandas, data emalı və ML kodu'
    else 'Backend, Docker, CI/CD və eval testləri' end;
  v_ai_minutes := round(v_min * 0.45);
  v_program_minutes := round(v_min * 0.35);
  v_english_minutes := v_min-v_ai_minutes-v_program_minutes;
  v_theory_minutes := round(v_min * 0.20);

  select * into v_ex from public.exercises e where e.owner_id = v_owner and e.status in ('open', 'in_progress') order by e.created_at limit 1;
  select count(*) into v_due from public.flashcards f where f.owner_id = v_owner and f.due_at <= (v_date + 1)::timestamptz;
  select string_agg(title, ', ') into v_weak from (select title from public.memory_entries
    where owner_id = v_owner and active and kind = 'weak_topic' order by importance desc, updated_at desc limit 3) w;

  if extract(isodow from v_date) = 7 then
    v_items := jsonb_build_array(
      jsonb_build_object('id', 'review-cards', 'category', 'english', 'minutes', least(30, v_min), 'title', 'Flashcards təkrarı (' || v_due || ' kart)', 'done', false),
      jsonb_build_object('id', 'review-weak', 'category', 'review', 'minutes', least(30, greatest(v_min - 30, 0)), 'title', 'Zəif mövzuların təkrarı: ' || coalesce(v_weak, 'həftənin mövzuları'), 'done', false));
  else
    v_items := jsonb_build_array(
      jsonb_build_object('id', 'python', 'category', 'python', 'minutes', v_theory_minutes,
        'title', case when coalesce(v_prof.current_month,1)<=3 and v_py.id is not null then 'CS50P: ' || v_py.title else v_program_title end, 'lesson_id', case when coalesce(v_prof.current_month,1)<=3 then v_py.id else null end, 'url', case when coalesce(v_prof.current_month,1)<=3 then coalesce(v_py.notes_url,v_py.video_url) else null end, 'done', false),
      jsonb_build_object('id', 'ai', 'category', 'ai', 'minutes', v_ai_minutes-round(v_min*v_review_share),
        'title', coalesce(v_ai.title || case when v_ai.lesson_title is not null then ': '||v_ai.lesson_title else '' end, 'AI mövzusunu təkrar et'), 'course_slug', v_ai.slug, 'lesson_id',v_ai.lesson_id,'url', v_ai.lesson_url, 'done', false),
      jsonb_build_object('id', 'practice', 'category', 'practice', 'minutes', v_program_minutes-v_theory_minutes,
        'title', coalesce('Məşq: ' || v_ex.title, 'Müstəqil kod məşqi (rəsmi tapşırıqdan fərqli)'), 'exercise_id', v_ex.id, 'done', false),
      jsonb_build_object('id', 'english', 'category', 'english', 'minutes', v_english_minutes,
        'title', 'Texniki ingilis dili: ' || v_due || ' kart + 5 yeni termin; A2 tamamlanmadan B1-ə keçmə', 'course_slug', v_english.slug, 'url', v_english.official_url, 'done', false));
    if v_review_share > 0 then
      v_items := v_items || jsonb_build_array(jsonb_build_object('id', 'review', 'category', 'ai', 'minutes', round(v_min * v_review_share),
        'title', 'AI mövzularının hədəfli təkrarı', 'done', false));
    end if;
  end if;

  insert into public.daily_plans (owner_id, plan_date, total_minutes, is_rest_day, items, source, adjusted_from)
  values (v_owner, v_date, v_min, extract(isodow from v_date) = 7, v_items,
          coalesce(p_source, 'generator'), case when v_prev_rate is not null and v_prev_rate < 0.5 then v_prev.id end)
  on conflict (owner_id, plan_date) do update
    set total_minutes = excluded.total_minutes, is_rest_day = excluded.is_rest_day,
        items = (select coalesce(jsonb_agg(case when exists (select 1 from jsonb_array_elements(public.daily_plans.items) o
                    where o ->> 'id' = n ->> 'id' and coalesce((o ->> 'done')::boolean, false))
                  then n || jsonb_build_object('done', true) else n end), '[]'::jsonb)
                 from jsonb_array_elements(excluded.items) n),
        source = excluded.source, adjusted_from = excluded.adjusted_from
  returning * into v_plan;

  if jsonb_array_length(v_carry) > 0 then
    update public.daily_plans set items = items || jsonb_build_array(jsonb_build_object('id', 'carry', 'category', 'review', 'minutes', 0,
      'title', 'Dünəndən qalan: ' || (select string_agg(c ->> 'title', '; ') from jsonb_array_elements(v_carry) c), 'done', false))
     where id = v_plan.id and not exists (select 1 from jsonb_array_elements(items) x where x ->> 'id' = 'carry');
    select * into v_plan from public.daily_plans where id = v_plan.id;
  end if;
  return v_plan;
end;
$function$;
