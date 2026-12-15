# Resume checkpoint — qurulumun vəziyyəti

Son yeniləmə: 2026-12-15. Bu fayl növbəti Claude/GPT sessiyasının işi təkrarlamadan davam etməsi üçündür.

| Mərhələ | Vəziyyət | Sübut |
|---|---|---|
| Supabase layihəsi `rzuyhszgeipizwnbsfrf` (Free, eu-central-1) | VERIFIED | MCP `create_project` |
| Miqrasiyalar 1–5 + compact_day | Tətbiq olunub (execute_sql ilə, migration tarixçəsi yazılmayıb) | `list_tables` |
| Miqrasiya 7 (17 kurs, 10 modul, 11 dərs), 6-dan backup_tables/backup_manifest/restore_backup, `attachments` bucket + 3 policy | VERIFIED (2026-12-15, execute_sql; yoxlama sorğusu: 17/10/11, bucket 1, policies 3) | MCP `execute_sql` |
| `delete_my_data` + revoke-lar (compact_day, backup_*, agent_tasks_guard) | VERIFIED — sahib 2026-12-15 SQL Editor-da işə saldı; yoxlama: functions 4, anon EXECUTE yoxdur, advisor 0028 təmiz | `execute_sql` yoxlaması + `get_advisors` |
| Owner allowlist (email) | VERIFIED — 1 sətir (sahib özü əlavə etdi); allowlist-də olmayan qeydiyyat canlı testdə rədd olundu | `execute_sql` sayı + `/auth/v1/signup` testi |
| Claude scheduled task “Valeh AI Academy agent” | Yaradılıb: `trig_019QZbGHyxs5d5BwcqUAPsTm` (cron yoxdur, yalnız API fire). Layihə tapşırığıdır: hər fire Claude layihəsində yeni thread açır, layihənin mühitində (Default) işləyir; Default mühitinə yalnız `rzuyhszgeipizwnbsfrf.supabase.co` əlavə olunub. API token: sahib (veb UI) | `list_triggers` |
| Lokal SQL testləri | 86 PASS / 0 FAIL | `bash scripts/db-test.sh` |
| Frontend (17 bölmə) | Build PASS | `npm run build` |
| Unit / E2E (mock) | 28 PASS / 16 PASS (2 skip: desktop-only/mobile-only) | `npm test`, `npx playwright test` |
| Secret scan | 0 tapıntı | `npm run scan:secrets` |
| GitHub Pages | VERIFIED — Source: GitHub Actions (sahib seçdi), canlı sayt açılır (desktop + mobil) | deploy run 49534580056 |
| Edge functions deploy | VERIFIED — agent-api, github-webhook, bridge ACTIVE v1 (verify_jwt=false, bridge JWT-ni kodda yoxlayır) | MCP `list_edge_functions` 2026-12-15 |
| Claude real round-trip (Test B) | NOT RUN | scheduled task API token lazımdır |
| GPT real round-trip (Test A) | NOT RUN | ChatGPT event task + webhook lazımdır |

Növbəti addımlar ardıcıllığı: OWNER_SETUP §1 → §2–4 → Claude scheduled task + token → Test B → GPT → Test A → TEST_REPORT yenilə.
