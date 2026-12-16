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
  v_py record;
  v_stage int;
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
begin
  select * into v_prof from public.profiles where id = v_owner;
  v_min := coalesce(p_minutes, v_prof.daily_minutes, 180);
  if v_min < 15 or v_min > 720 then raise exception 'minutes 15..720' using errcode = '22023'; end if;

  select * into v_prev from public.daily_plans where owner_id = v_owner and plan_date < v_date order by plan_date desc limit 1;
  if v_prev.id is not null and jsonb_array_length(v_prev.items) > 0 then
    select avg(case when (i ->> 'done')::boolean then 1 else 0 end) into v_prev_rate from jsonb_array_elements(v_prev.items) i;
  end if;
  if v_prev_rate is not null and v_prev_rate < 0.5 then
    v_review_share := 0.10; -- included in AI allocation
  end if;

  v_stage := coalesce(v_prof.current_month,1);
  -- Keep unfinished Python available. Alternate SQL with Python from stage three.
  select c.slug,c.title,l.id as lesson_id,l.title as lesson_title,coalesce(l.notes_url,l.video_url,c.official_url) as lesson_url
    into v_py
    from public.courses c join public.lessons l on l.course_id=c.id and l.owner_id is null
    join public.course_modules m on m.id=l.module_id and m.course_id=c.id and m.owner_id is null and m.position<900
   where c.owner_id is null and c.course_free='yes' and c.certificate_type='free_certificate'
     and not exists(select 1 from public.lesson_progress p where p.lesson_id=l.id and p.owner_id=v_owner and p.status='completed')
     and (c.slug='cs50p' or (v_stage>=3 and c.slug='cs50sql'))
     and (c.slug<>'cs50p' or v_stage>=3 or l.position<=v_stage*4)
   order by case when c.slug='cs50sql' and mod(extract(isodow from v_date)::int,2)=0 then 0 when c.slug='cs50p' then 1 else 2 end, case when exists(select from public.lesson_progress p where p.lesson_id=l.id and p.owner_id=v_owner and p.status='in_progress') then 0 else 1 end,l.position,l.id limit 1;

  -- Within a stage take the next real lesson in prerequisite order, never a supplementary reading.
  select c.slug,c.title,l.id as lesson_id,l.title as lesson_title,coalesce(l.notes_url,l.video_url,c.official_url) as lesson_url
    into v_ai
    from public.courses c join public.lessons l on l.course_id=c.id and l.owner_id is null
    join public.course_modules m on m.id=l.module_id and m.course_id=c.id and m.owner_id is null and m.position<900
   where c.owner_id is null and c.course_free='yes' and c.certificate_type='free_certificate'
     and not exists(select 1 from public.lesson_progress p where p.lesson_id=l.id and p.owner_id=v_owner and p.status='completed')
     and (c.roadmap_month=v_stage or (v_stage=6 and c.slug='kaggle-intro-ml')) and c.slug not in ('cs50p','cs50sql','fcc-english-a2','fcc-english-b1')
     and (c.slug<>'hf-mcp' or m.position<=2)
     and (c.slug<>'hf-agents' or m.position<=2)
     and (c.slug<>'kaggle-deep-learning' or not exists (
       select 1 from public.lessons prev join public.courses pc on pc.id=prev.course_id
       where pc.owner_id is null and pc.slug='kaggle-intro-ml' and prev.owner_id is null
       and not exists(select from public.lesson_progress p where p.lesson_id=prev.id and p.owner_id=v_owner and p.status='completed')))
   order by case c.slug when 'anthropic-ai-fluency' then 0 when 'kaggle-learn' then 0 when 'kaggle-intro-ml' then 1 else 2 end, case when exists(select from public.lesson_progress p where p.lesson_id=l.id and p.owner_id=v_owner and p.status='in_progress') then 0 else 1 end,l.position,l.id limit 1;

  select c.slug,c.title,l.id as lesson_id,l.title as lesson_title,coalesce(l.notes_url,l.video_url,c.official_url) as lesson_url
    into v_english
    from public.courses c join public.lessons l on l.course_id=c.id and l.owner_id is null
    join public.course_modules m on m.id=l.module_id and m.course_id=c.id and m.owner_id is null and m.position<900
   where c.owner_id is null and c.course_free='yes' and c.certificate_type='free_certificate'
     and not exists(select 1 from public.lesson_progress p where p.lesson_id=l.id and p.owner_id=v_owner and p.status='completed')
     and not exists(select from public.certificates earned where earned.owner_id=v_owner and earned.course_id=c.id and earned.kind='certificate' and earned.status='earned')
     and c.slug=case when v_stage<=3 or not exists (
       select 1 from public.certificates ce join public.courses ca on ca.id=ce.course_id
       where ce.owner_id=v_owner and ce.status='earned' and ce.kind='certificate' and ca.slug='fcc-english-a2' and ca.owner_id is null
     ) then 'fcc-english-a2' else 'fcc-english-b1' end
   order by case when exists(select from public.lesson_progress p where p.lesson_id=l.id and p.owner_id=v_owner and p.status='in_progress') then 0 else 1 end,l.position,l.id limit 1;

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
    v_min := least(60,v_min); -- the rest day counts only its optional review minutes
    v_items := jsonb_build_array(
      jsonb_build_object('id', 'review-cards', 'category', 'english', 'minutes', least(30, v_min), 'title', 'Flashcards təkrarı (' || v_due || ' kart)', 'done', false),
      jsonb_build_object('id', 'review-weak', 'category', 'review', 'minutes', least(30, greatest(v_min - 30, 0)), 'title', 'Zəif mövzuların təkrarı: ' || coalesce(v_weak, 'həftənin mövzuları'), 'done', false));
  else
    v_items := jsonb_build_array(
      jsonb_build_object('id', 'python', 'category', 'python', 'minutes', v_theory_minutes,
        'title',coalesce(v_py.title||' · '||v_py.lesson_title,v_program_title), 'course_slug',v_py.slug,'lesson_id',v_py.lesson_id,'url',v_py.lesson_url,'done',false),
      jsonb_build_object('id', 'ai', 'category', 'ai', 'minutes', v_ai_minutes-round(v_min*v_review_share),
        'title', coalesce(v_ai.title || case when v_ai.lesson_title is not null then ': '||v_ai.lesson_title else '' end, case v_stage when 3 then 'RAG · mənbə dəqiqliyini sına' when 4 then 'Agent · alət limitlərini sına' when 6 then 'Intro ML tamamlanıbsa P6 üçün model nəticələrini müqayisə et, əks halda Intro ML-i tamamla' else 'Portfolio · AI nəticələrini yoxla' end), 'course_slug', v_ai.slug, 'lesson_id',v_ai.lesson_id,'url', v_ai.lesson_url, 'done', false),
      jsonb_build_object('id', 'practice', 'category', 'practice', 'minutes', v_program_minutes-v_theory_minutes,
        'title', coalesce('Məşq: ' || v_ex.title, 'Müstəqil kod məşqi (rəsmi tapşırıqdan fərqli)'), 'exercise_id', v_ex.id, 'done', false),
      jsonb_build_object('id', 'english', 'category', 'english', 'minutes', v_english_minutes,
        'title', coalesce(v_english.lesson_title,'Texniki ingilis dili · müstəqil danışıq')||' · '||v_due||' kart', 'course_slug', v_english.slug,'lesson_id',v_english.lesson_id,'url', v_english.lesson_url, 'done', false));
    if v_review_share > 0 then
      v_items := v_items || jsonb_build_array(jsonb_build_object('id', 'review', 'category', 'ai', 'minutes', round(v_min * v_review_share),
        'title', 'AI mövzularının hədəfli təkrarı · '||coalesce(v_weak,'son praktik səhvləri yoxla'), 'done', false));
    end if;
  end if;

  insert into public.daily_plans (owner_id, plan_date, total_minutes, is_rest_day, items, source, adjusted_from)
  values (v_owner, v_date, v_min, extract(isodow from v_date) = 7, v_items,
          coalesce(p_source, 'generator'), case when v_prev_rate is not null and v_prev_rate < 0.5 then v_prev.id end)
  on conflict (owner_id, plan_date) do update
    set total_minutes = excluded.total_minutes, is_rest_day = excluded.is_rest_day,
        items = (select coalesce(jsonb_agg(case when exists (select 1 from jsonb_array_elements(public.daily_plans.items) o
                    where o ->> 'id' = n ->> 'id' and (o->>'lesson_id') is not distinct from (n->>'lesson_id')
                    and (o->>'exercise_id') is not distinct from (n->>'exercise_id')
                    and (n->>'lesson_id' is not null or o->>'title'=n->>'title') and coalesce((o ->> 'done')::boolean, false))
                  then n || jsonb_build_object('done', true) else n end), '[]'::jsonb)
                 from jsonb_array_elements(excluded.items) n),
        source = excluded.source, adjusted_from = excluded.adjusted_from
  returning * into v_plan;

  return v_plan;
end;
$function$;
