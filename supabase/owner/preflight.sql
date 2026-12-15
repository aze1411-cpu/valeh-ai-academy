-- Read-only. Run only on rzuyhszgeipizwnbsfrf. No account data or function bodies.
select current_setting('server_version') as postgres_version;
select n.nspname, c.relname, c.relrowsecurity, c.relforcerowsecurity,
  md5(string_agg(a.attname||':'||format_type(a.atttypid,a.atttypmod)||':'||a.attnotnull,',' order by a.attnum)) columns_fingerprint
from pg_class c join pg_namespace n on n.oid=c.relnamespace
join pg_attribute a on c.oid=a.attrelid and a.attnum>0 and not a.attisdropped
where n.nspname in ('public','private') and c.relkind='r'
group by n.nspname,c.relname,c.relrowsecurity,c.relforcerowsecurity order by 1,2;
select p.oid::regprocedure identity,p.prosecdef, p.proconfig,md5(p.prosrc) body_hash,
 has_function_privilege('anon',p.oid,'execute') anon_execute,
 has_function_privilege('authenticated',p.oid,'execute') user_execute
from pg_proc p where pronamespace in ('public'::regnamespace,'private'::regnamespace) order by 1;
select schemaname,tablename,policyname,roles,cmd,qual,with_check from pg_policies
 where schemaname='public' or (schemaname='storage' and policyname like 'attachments%') order by 1,2,3;
select pubname,tablename from pg_publication_tables where pubname='supabase_realtime';
select id,public,file_size_limit,allowed_mime_types from storage.buckets where id='attachments';
select to_regclass('supabase_migrations.schema_migrations') as migration_history;
