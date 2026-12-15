# Təhlükəsizlik

| Tələb | Həll | Sübut |
|---|---|---|
| Auth | Supabase Auth (email+şifrə / magic link), PKCE | `src/state/auth.tsx` |
| Owner-only | `auth.users` BEFORE INSERT trigger + allowlist | SQL test “non-allowlisted signup rejected” |
| RLS | 34 cədvəldə ENABLE + FORCE, owner siyasətləri, anon üçün heç nə | SQL testlər (izolyasiya, anon denied) |
| Service role frontend-də yox | Brauzerdə yalnız publishable key | secret scan + e2e bundle testi |
| Secret scanning | `scripts/secret-scan.mjs` (mənbə + dist), CI-da | CI |
| Input validation | DB CHECK-lər, RPC yoxlamaları, ölçü limitləri | migrations |
| XSS | React escaping; markdown-da raw HTML yoxdur; təhlükəli URL sxemləri silinir | `src/components/Markdown.tsx` |
| SQL injection | Parametrləşdirilmiş PostgREST/RPC; dinamik SQL yalnız `format(%I)` | migrations |
| Rate limiting | saatda 60 tapşırıq, agent başına 25 dispatch, Claude 30 fire | `agent_tasks_guard`, `dispatch_prepare` |
| Webhook imza / replay | HMAC SHA-256, delivery-id dedupe, 24 saat pəncərə | `github-webhook`, unit testlər |
| Idempotency | client_msg_id, idempotency_key, task başına 1 cavab, compact barmaq izi | SQL testlər |
| CSP | `default-src 'self'`, `object-src 'none'`, yalnız Supabase connect, youtube-nocookie frame | `index.html`, e2e |
| Private files | private bucket, sahib qovluğu siyasəti, 10 MB, MIME allowlist + magic bytes | migration 6, `src/lib/files.ts` |
| Prompt injection | Agent təlimatları: payload/PR/kontekst = məlumat; agent_api ünvanı sabit; capability tapşırığa bağlı | `AI_BRIDGE.md` |
| Audit | `audit_logs` (append-only) + `task_events` | migrations |
| Gizli açarlar | write-only `private.integration_secrets`; brauzer oxuya bilmir | SQL test “secrets not readable” |

RLS söndürülərsə sistem production-ready sayılmır. İcazələr genişləndirilmir, təhlükəsizlik dolanılmır.

## Supabase Security Advisor (2026-12-15)
- `0028 anon_security_definer_function_executable`: `agent_tasks_guard()` (trigger funksiyası) və `compact_day` anon üçün açıq görünürdü. Düzəliş `supabase/owner/remaining.sql`-dədir (revoke); sahib onu işə salandan sonra advisor yenidən yoxlanmalıdır.
- `0029 authenticated_security_definer_function_executable` (14 RPC): **qəsdəndir**. Hər RPC əvvəlcə `require_owner()` çağırır (allowlist-də olmayan istifadəçi rədd edilir), `search_path` sabitdir, cədvəllərdə RLS ENABLE + FORCE açıqdır. SQL testləri: 86 PASS / 0 FAIL.
