-- Valeh AI Academy — Row Level Security. Every table in public has RLS enabled.
-- Owner-only: rows are visible/changeable only when owner_id = auth.uid().
-- Queue, responses, checkpoints and events are read-only for clients; they are
-- written by SECURITY DEFINER functions with explicit checks.

do $$
declare t text;
begin
  foreach t in array array[
    'profiles','system_state','audit_logs','courses','course_modules','lessons','lesson_progress',
    'learning_sessions','daily_plans','daily_reviews','notes','vocabulary','flashcards','reviews',
    'quizzes','quiz_attempts','exercises','exercise_results','certificates','portfolio_projects',
    'agents','conversations','messages','source_documents','attachments','agent_tasks','task_events',
    'agent_responses','integration_settings','notifications','memory_checkpoints','memory_entries',
    'memory_sources','compact_runs']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
  end loop;
end $$;

-- Anonymous visitors get nothing.
revoke all on all tables in schema public from anon;
revoke all on all functions in schema public from anon;
revoke all on all sequences in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on functions from anon;
alter default privileges in schema public revoke execute on functions from public;

-- Full CRUD on own rows
do $$
declare t text;
begin
  foreach t in array array[
    'lesson_progress','learning_sessions','daily_plans','daily_reviews','notes','vocabulary',
    'flashcards','reviews','quizzes','quiz_attempts','exercises','exercise_results','certificates',
    'portfolio_projects','conversations','source_documents','attachments','memory_entries']
  loop
    execute format('drop policy if exists owner_all on public.%I', t);
    execute format($p$create policy owner_all on public.%I for all to authenticated
      using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()))$p$, t);
  end loop;
end $$;

-- Read-only for the owner
do $$
declare t text;
begin
  foreach t in array array['agent_tasks','task_events','agent_responses','memory_checkpoints','compact_runs','integration_settings']
  loop
    execute format('drop policy if exists owner_read on public.%I', t);
    execute format($p$create policy owner_read on public.%I for select to authenticated
      using (owner_id = (select auth.uid()))$p$, t);
  end loop;
end $$;

-- Profiles
drop policy if exists own_profile_read on public.profiles;
create policy own_profile_read on public.profiles for select to authenticated using (id = (select auth.uid()));
drop policy if exists own_profile_update on public.profiles;
create policy own_profile_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- System state
drop policy if exists own_state_read on public.system_state;
create policy own_state_read on public.system_state for select to authenticated using (owner_id = (select auth.uid()));

-- Audit: read own, append own (actor owner only)
drop policy if exists own_audit_read on public.audit_logs;
create policy own_audit_read on public.audit_logs for select to authenticated using (owner_id = (select auth.uid()));
drop policy if exists own_audit_insert on public.audit_logs;
create policy own_audit_insert on public.audit_logs for insert to authenticated
  with check (owner_id = (select auth.uid()) and actor = 'owner');

-- Messages: read + insert own; metadata/status update own (content immutable via trigger); no direct delete
drop policy if exists own_messages_read on public.messages;
create policy own_messages_read on public.messages for select to authenticated using (owner_id = (select auth.uid()));
drop policy if exists own_messages_insert on public.messages;
create policy own_messages_insert on public.messages for insert to authenticated
  with check (owner_id = (select auth.uid()) and role = 'user'
              and exists (select 1 from public.conversations c where c.id = conversation_id and c.owner_id = (select auth.uid())));
drop policy if exists own_messages_update on public.messages;
create policy own_messages_update on public.messages for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- Notifications
drop policy if exists own_notifications on public.notifications;
create policy own_notifications on public.notifications for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- Memory sources: read + insert own
drop policy if exists own_memory_sources_read on public.memory_sources;
create policy own_memory_sources_read on public.memory_sources for select to authenticated using (owner_id = (select auth.uid()));
drop policy if exists own_memory_sources_insert on public.memory_sources;
create policy own_memory_sources_insert on public.memory_sources for insert to authenticated with check (owner_id = (select auth.uid()));

-- Catalog tables: catalog rows (owner_id null) readable; own rows fully editable
do $$
declare t text;
begin
  foreach t in array array['courses','course_modules','lessons']
  loop
    execute format('drop policy if exists catalog_read on public.%I', t);
    execute format($p$create policy catalog_read on public.%I for select to authenticated
      using (owner_id is null or owner_id = (select auth.uid()))$p$, t);
    execute format('drop policy if exists own_write on public.%I', t);
    execute format($p$create policy own_write on public.%I for insert to authenticated
      with check (owner_id = (select auth.uid()))$p$, t);
    execute format('drop policy if exists own_update on public.%I', t);
    execute format($p$create policy own_update on public.%I for update to authenticated
      using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()))$p$, t);
    execute format('drop policy if exists own_delete on public.%I', t);
    execute format($p$create policy own_delete on public.%I for delete to authenticated
      using (owner_id = (select auth.uid()))$p$, t);
  end loop;
end $$;

drop policy if exists agents_read on public.agents;
create policy agents_read on public.agents for select to authenticated using (true);

-- Table privileges for signed-in users (RLS still applies)
revoke insert, update, delete on public.agent_tasks, public.task_events, public.agent_responses,
  public.memory_checkpoints, public.compact_runs, public.integration_settings, public.agents, public.system_state
  from authenticated;
revoke delete on public.messages, public.audit_logs from authenticated;
revoke update on public.audit_logs from authenticated;

-- Realtime: the client listens to its own rows (RLS applies to postgres_changes)
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.messages, public.agent_tasks, public.compact_runs, public.system_state, public.notifications;
    exception when duplicate_object then null;
    end;
  end if;
end $$;
