# Resume checkpoint — qurulumun vəziyyəti

Son yeniləmə: 2026-12-15. Bu fayl növbəti Claude/GPT sessiyasının işi təkrarlamadan davam etməsi üçündür.

| Mərhələ | Vəziyyət | Sübut |
|---|---|---|
| Supabase layihəsi `rzuyhszgeipizwnbsfrf` (Free, eu-central-1) | VERIFIED | MCP `create_project` |
| Miqrasiyalar 1–5 + compact_day | Tətbiq olunub (execute_sql ilə, migration tarixçəsi yazılmayıb) | `list_tables` |
| Miqrasiya 6-nın qalanı (backup/restore/delete, storage bucket, grant-lar), 7 (kurs kataloqu), owner allowlist | **GÖZLƏYİR** — Supabase MCP təsdiq pəncərəsi telefonda basılmır (2 cəhd, 60 s timeout). Sahib `supabase/owner/remaining.sql`-i SQL Editor-da işə salmalı və ya kompüterdən təsdiqləməlidir | `docs/OWNER_SETUP.md` §1 |
| Lokal SQL testləri | 86 PASS / 0 FAIL | `bash scripts/db-test.sh` |
| Frontend (17 bölmə) | Build PASS | `npm run build` |
| Unit / E2E (mock) | 28 PASS / 16 PASS (2 skip: desktop-only/mobile-only) | `npm test`, `npx playwright test` |
| Secret scan | 0 tapıntı | `npm run scan:secrets` |
| GitHub Pages | Workflow hazırdır; Pages-in aktivləşdirilməsi sahibdən | `.github/workflows/pages.yml` |
| Edge functions deploy | VERIFIED — agent-api, github-webhook, bridge ACTIVE v1 (verify_jwt=false, bridge JWT-ni kodda yoxlayır) | MCP `list_edge_functions` 2026-12-15 |
| Claude real round-trip (Test B) | NOT RUN | qalan SQL + scheduled task API token lazımdır |
| GPT real round-trip (Test A) | NOT RUN | ChatGPT event task + webhook lazımdır |

Növbəti addımlar ardıcıllığı: OWNER_SETUP §1 → §2–4 → Claude scheduled task + token → Test B → GPT → Test A → TEST_REPORT yenilə.
