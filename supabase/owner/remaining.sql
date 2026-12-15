-- Valeh AI Academy — sonuncu kiçik SQL hissəsi (2026-12-15).
-- Qalan hər şey (kurs kataloqu, backup/restore funksiyaları, attachments bucket + 3 policy) artıq tətbiq olunub.
-- Bu hissədə: delete_my_data funksiyası + icazələrin daraldılması (revoke). Supabase MCP bunu yalnız təsdiqlə işə salır.
-- Yol 1: kompüterdən Claude-a "SQL-i işə sal" yazıb təsdiq basın. Yol 2: SQL Editor-a yapışdırıb Run basın. Təkrar işə salmaq təhlükəsizdir.

create or replace function public.delete_my_data(p_confirm text)
returns jsonb
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare
  v_owner uuid := public.require_owner();
  t text;
begin
  if p_confirm is distinct from 'HAMISINI SIL' then
    raise exception 'Confirmation text mismatch' using errcode = '22023';
  end if;
  perform set_config('app.allow_purge', 'on', true);
  foreach t in array array['agent_responses','task_events','agent_tasks','memory_sources','memory_entries','memory_checkpoints',
    'compact_runs','reviews','flashcards','vocabulary','quiz_attempts','quizzes','exercise_results','exercises','certificates',
    'portfolio_projects','lesson_progress','learning_sessions','daily_reviews','daily_plans','notes','attachments','messages',
    'conversations','source_documents','notifications','integration_settings','lessons','course_modules','courses','audit_logs'] loop
    execute format('delete from public.%I where owner_id = $1', t) using v_owner;
  end loop;
  delete from private.integration_secrets where owner_id = v_owner;
  update public.system_state set dispatch_paused = false, active_conversation_id = null, current_lesson_id = null where owner_id = v_owner;
  insert into public.audit_logs (owner_id, actor, action, entity) values (v_owner, 'owner', 'data.delete_all', 'all');
  return jsonb_build_object('ok', true, 'note', 'All personal rows deleted. Files in storage are removed by the client before this call.');
end;
$$;

revoke all on function public.compact_day(text, text) from public, anon;
revoke all on function public.backup_manifest() from public, anon;
revoke all on function public.restore_backup(jsonb) from public, anon;
revoke all on function public.delete_my_data(text) from public, anon;
revoke all on function public.agent_tasks_guard() from public, anon, authenticated;
grant execute on function public.compact_day(text, text) to authenticated;
grant execute on function public.delete_my_data(text) to authenticated;

-- Yoxlama: functions = 4 olmalıdır.
select count(*) as functions from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and proname in ('backup_manifest','restore_backup','delete_my_data','backup_tables');
