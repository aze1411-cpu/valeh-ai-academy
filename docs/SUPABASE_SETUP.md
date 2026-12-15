# Supabase quraşdırması

- Layihə: `valeh-ai-academy`, ref `rzuyhszgeipizwnbsfrf`, org “crm” (Free), region eu-central-1. Biznes layihəsi `kwjgvycrwhnhzlfvutqg` **toxunulmur**.
- URL: `https://rzuyhszgeipizwnbsfrf.supabase.co`; brauzer yalnız **publishable** açardan istifadə edir (`src/lib/config.ts`). Service role açarı yalnız edge functions mühitindədir (Supabase avtomatik verir).
- Miqrasiyalar (`supabase/migrations`): 1 core (profiles, system_state, audit, owner allowlist), 2 learning, 3 chat/agents/memory, 4 RLS, 5 functions, 6 compact/backup/storage, 7 seed catalog.
- Vəziyyət (2026-12-15): 1–5 və `compact_day` tətbiq olunub (MCP `execute_sql` ilə — `supabase_migrations` tarixçəsinə yazılmayıb). 6-nın qalanı və 7 — sahibin təsdiqini gözləyir (`OWNER_SETUP.md` §1).
- Owner-only: `private.owner_allowlist` cədvəlində olmayan email ilə qeydiyyat `auth.users` trigger-i ilə rədd edilir. Email depoya yazılmır.
- Edge functions: `bridge` (verify_jwt = true), `agent-api` və `github-webhook` (verify_jwt = false; öz autentifikasiyaları var).
- Lokal test: `bash scripts/db-test.sh` — müvəqqəti PostgreSQL klasterində Supabase stub + bütün miqrasiyalar + `supabase/tests/*.sql` (tranzaksiya içində, rollback).
- Pulsuz limit bitəndə: Supabase Free layihəni dayandırır, ödənişə keçirmir (Spend cap). Pullu plan aktivləşdirilmir.
