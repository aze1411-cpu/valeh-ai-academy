-- Claude only through the owner's Claude Pro subscription (owner decision 2026-12-15:
-- "Claude yalnız pro modelində inteqrasiya ilə işləsin"). No Anthropic API key, no API trigger token.
-- The browser creates a random poll key, sends only its SHA-256 here and shows the key to the owner once.
-- The owner stores the key as a network secret (header X-Academy-Poll-Key) on the Claude cloud environment,
-- so it never appears in the scheduled task prompt, in a repository or in chat.

create or replace function public.set_claude_poll_key(p_key_hash text)
returns jsonb
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare
  v_owner uuid := public.require_owner();
begin
  if coalesce(p_key_hash, '') !~ '^[0-9a-f]{64}$' then
    raise exception 'Key hash must be 64 lowercase hex characters' using errcode = '22023';
  end if;
  insert into private.agent_poll_keys (owner_id, agent, key_hash)
  values (v_owner, 'claude', p_key_hash)
  on conflict (owner_id, agent) do update
    set key_hash = excluded.key_hash, created_at = now(), last_used_at = null;
  insert into public.integration_settings (owner_id, provider, config, status)
  values (v_owner, 'claude', jsonb_build_object('mode', 'poll'), 'CONFIGURED')
  on conflict (owner_id, provider) do update
    set config = jsonb_build_object('mode', 'poll'), status = 'CONFIGURED', last_error = null, last_verified_at = null;
  insert into public.audit_logs (owner_id, actor, action, entity, details)
  values (v_owner, 'owner', 'integration.poll_key', 'claude', jsonb_build_object('mode', 'poll'));
  return jsonb_build_object('ok', true, 'mode', 'poll');
end;
$$;

-- Owner-only status: whether a key exists and when Claude last checked the queue. Never returns the hash.
create or replace function public.claude_poll_status()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, private, pg_temp
as $$
declare
  v_owner uuid := public.require_owner();
  v_row private.agent_poll_keys%rowtype;
begin
  select * into v_row from private.agent_poll_keys where owner_id = v_owner and agent = 'claude';
  return jsonb_build_object(
    'key_set', found,
    'created_at', v_row.created_at,
    'last_used_at', v_row.last_used_at
  );
end;
$$;

revoke all on function public.set_claude_poll_key(text) from public, anon;
revoke all on function public.claude_poll_status() from public, anon;
grant execute on function public.set_claude_poll_key(text) to authenticated;
grant execute on function public.claude_poll_status() to authenticated;
