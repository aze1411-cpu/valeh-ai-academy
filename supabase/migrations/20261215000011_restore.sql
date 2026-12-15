-- Never import credentials or trust a backup to authorize external work.
create or replace function public.backup_tables()
returns text[]
language sql
immutable
set search_path = public, pg_temp
as $$
  select array['courses','course_modules','lessons','conversations','messages','source_documents','attachments','notes',
               'vocabulary','flashcards','reviews','quizzes','quiz_attempts','exercises','exercise_results','certificates',
               'portfolio_projects','lesson_progress','learning_sessions','daily_plans','daily_reviews','agent_tasks',
               'agent_responses','memory_checkpoints','memory_entries','memory_sources','compact_runs'];
$$;

create or replace function public.restore_backup(p_backup jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner uuid := public.require_owner();
  t text;
  v_rows jsonb;
  v_cols text;
  v_rcols text;
  v_in int;
  v_total int;
  v_rejected int;
  v_report jsonb := '{}'::jsonb;
begin
  if p_backup ->> 'format' <> 'valeh-ai-academy-backup' or (p_backup ->> 'version')::int <> 1 then
    raise exception 'Unsupported backup format' using errcode = '22023';
  end if;
  perform set_config('app.restoring', 'on', true);
  foreach t in array public.backup_tables() loop
    v_rows := coalesce(p_backup -> 'tables' -> t, '[]'::jsonb);
    if jsonb_typeof(v_rows) <> 'array' or exists (
      select from jsonb_array_elements(v_rows) e where e->>'owner_id' is distinct from v_owner::text
    ) then raise exception 'Invalid backup owner or table' using errcode='22023'; end if;
    if t='agent_tasks' then
      select coalesce(jsonb_agg(case when e->>'status' in ('DISPATCHED','RUNNING','QUEUED')
         then e||jsonb_build_object('status','BLOCKED','status_reason','Restored offline; explicit retry required','provider_ref',null) else e end),'[]')
      into v_rows from jsonb_array_elements(v_rows) e;
    elsif t='agent_responses' then
      if exists(select from jsonb_array_elements(v_rows) e where public.sha256_hex(e->>'content') is distinct from e->>'content_sha256')
        then raise exception 'Invalid response hash' using errcode='22023'; end if;
    end if;
    v_total := jsonb_array_length(v_rows);
    v_rejected := 0;
    if t = 'messages' then
      select coalesce(jsonb_agg(e), '[]'::jsonb) into v_rows from jsonb_array_elements(v_rows) e
       where public.sha256_hex(e ->> 'content') = e ->> 'content_sha256';
      v_rejected := v_total - jsonb_array_length(v_rows);
      if v_rejected > 0 then
        raise exception 'Backup integrity check failed: % message(s) do not match their SHA-256; nothing was restored', v_rejected
          using errcode = '22023';
      end if;
    end if;
    select string_agg(quote_ident(column_name), ', ' order by ordinal_position),
           string_agg('r.' || quote_ident(column_name), ', ' order by ordinal_position)
      into v_cols, v_rcols
      from information_schema.columns
     where table_schema = 'public' and table_name = t and is_generated = 'NEVER' and column_name <> 'owner_id';
    execute format('insert into public.%I (owner_id, %s) select $1, %s from jsonb_populate_recordset(null::public.%I, $2) r on conflict do nothing',
                   t, v_cols, v_rcols, t) using v_owner, v_rows;
    get diagnostics v_in = row_count;
    v_report := v_report || jsonb_build_object(t, jsonb_build_object('in_file', v_total, 'inserted', v_in, 'already_present', jsonb_array_length(v_rows) - v_in, 'rejected', v_rejected));
  end loop;
  perform set_config('app.restoring','off',true);
  insert into public.audit_logs (owner_id, actor, action, entity, details) values (v_owner, 'owner', 'backup.restore', 'backup', v_report);
  return jsonb_build_object('ok', true, 'report', v_report, 'archive', public.archive_integrity_check());
end;
$$;

