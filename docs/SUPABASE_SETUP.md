# Supabase quraşdırması

- Layihə: `valeh-ai-academy`, ref `rzuyhszgeipizwnbsfrf`, org “crm” (Free), region eu-central-1. Biznes layihəsi `kwjgvycrwhnhzlfvutqg` **toxunulmur**.
- URL: `https://rzuyhszgeipizwnbsfrf.supabase.co`; brauzer yalnız **publishable** açardan istifadə edir (`src/lib/config.ts`). Service role açarı yalnız edge functions mühitindədir (Supabase avtomatik verir).
- Miqrasiyalar (`supabase/migrations`): 1 core (profiles, system_state, audit, owner allowlist), 2 learning, 3 chat/agents/memory, 4 RLS, 5 functions, 6 compact/backup/storage, 7 seed catalog.
- Vəziyyət (2026-12-15): bütün miqrasiyalar (1–7) uzaq layihədə tətbiq olunub — 1–5, 7 və 6-nın əsas hissəsi MCP `execute_sql` ilə, `delete_my_data` + revoke-lar sahib tərəfindən SQL Editor-da (`supabase/owner/remaining.sql`). `supabase_migrations` tarixçəsinə yazılmayıb. Yoxlama: 17 kurs, bucket 1, 3 storage policy, 4 backup funksiyası, anon EXECUTE yoxdur.
- Owner-only: `private.owner_allowlist` cədvəlində olmayan email ilə qeydiyyat `auth.users` trigger-i ilə rədd edilir. Email depoya yazılmır.
- Edge functions (2026-12-15 deploy olunub, ACTIVE, v1): hamısı verify_jwt = false. `bridge` istifadəçi JWT-sini kodda `auth.getUser` ilə yoxlayır və sahib olmayanı rədd edir; `agent-api` capability token (sha256, 3 saat, bir dəfə submit), `github-webhook` HMAC imza + dedupe ilə qorunur.
- Lokal test: `bash scripts/db-test.sh` — müvəqqəti PostgreSQL klasterində Supabase stub + bütün miqrasiyalar + `supabase/tests/*.sql` (tranzaksiya içində, rollback).
- Pulsuz limit bitəndə: Supabase Free layihəni dayandırır, ödənişə keçirmir (Spend cap). Pullu plan aktivləşdirilmir.
