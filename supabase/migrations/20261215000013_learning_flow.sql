-- One reusable material request per owner, source and workflow. Serialise simultaneous clicks.
create or replace function public.enqueue_learning(p_conversation_id uuid,p_content text,p_url text,p_lesson_id uuid,p_both boolean default true)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare o uuid:=public.require_owner(); k text; old public.messages; r jsonb; lesson uuid; hint text;
begin
  if p_url is null or length(p_url)>2000 or p_url !~ '^https://[a-zA-Z0-9.-]+(/[^[:space:]]*)?$'
    or p_url ~* '^https://cs50\.harvard\.edu/[^ ]*/(psets|project|projects)/' then
    raise exception 'Dərs mənbəyini yoxlayın. CS50 tapşırıqları üçün https://cs50.ai/';
  end if;
  select id into lesson from public.lessons where (owner_id=o or owner_id is null) and
    (id=p_lesson_id or (p_lesson_id is null and (video_url=p_url or notes_url=p_url))) order by id limit 1;
  if p_url in ('https://www.youtube.com/playlist?list=PLhQjrBD2T3817j24-GogXmWqO5Q5vYy0V','https://cs50.harvard.edu/python/weeks/0/') then
    lesson:=md5('vaa:lesson:cs50p:0')::uuid;
  end if;
  k:=public.sha256_hex(coalesce(lesson::text,p_url)||':'||p_both);
  perform pg_advisory_xact_lock(hashtextextended(o::text||k,0));
  select * into old from public.messages m where m.owner_id=o and m.metadata->>'learning_key'=k
    and exists(select from public.agent_tasks t where t.source_message_id=m.id and t.owner_id=o and t.status<>'CANCELLED') limit 1;
  if found then
    return jsonb_build_object('duplicate',true,'conversation_id',old.conversation_id,'message_id',old.id);
  end if;
  hint:='Rəsmi transcript və ya dərs qeydini yoxla. Yalnız faktiki oxuduğun mənbəyə əsaslan. Əlçatan deyilsə BLOCKED: səbəb. AZ konspekt, EN terminlər, tələffüz, tərcümə, müstəqil izahlı kod, kartlar və linklər. Uzun sitat, uydurma vaxt, CS50 tapşırığı həlli yoxdur.';
  if lesson=md5('vaa:lesson:cs50p:0')::uuid then
    hint:=hint||' Yalnız CS50P Week 0. Ehtiyat mənbə https://cs50.harvard.edu/python/weeks/0/ və https://cs50.harvard.edu/python/notes/0/';
  end if;
  r:=public.enqueue_message(p_conversation_id,p_content,case when p_both then 'BOTH' else 'GPT' end,
     case when p_both then array['gpt','claude'] else array['gpt'] end,'video:lesson',gen_random_uuid(),
     '{"gpt":"notes_az","claude":"tutor"}',jsonb_build_object('learning_key',k,'lesson_id',lesson,'url',p_url));
  update public.agent_tasks set source_id=lesson,instructions=case when agent_id='gpt' then hint else
    'Use both_mode.gpt_material. Explain in AZ with EN terms. Include one independent exercise and knowledge check, return terms[] with term, az, pron and definition. No CS50 solutions.' end
    where owner_id=o and source_message_id=(r->>'message_id')::uuid;
  return r;
end;
$$;
revoke all on function public.enqueue_learning(uuid,text,text,uuid,boolean) from public,anon;
grant execute on function public.enqueue_learning(uuid,text,text,uuid,boolean) to authenticated;
