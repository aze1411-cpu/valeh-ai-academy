# Test hesabatı — 2026-12-15

Mock testlər real testlərdən ayrıdır. Real test keçməyibsə PASS yazılmır.

## Avtomatik testlər (lokal + GitHub Actions CI run 49529327296: success)
| Test | Nəticə | Növ |
|---|---|---|
| Typecheck (`tsc --noEmit`) | PASS | statik |
| Build (`vite build`) | PASS | statik |
| Unit (vitest) — routing, akademik dürüstlük, əmrlər, YouTube/URL, fayl təhlükəsizliyi, SM-2, məlumat, quiz parser, webhook/fire protokolu | 28/28 PASS | unit |
| SQL (`scripts/db-test.sh`) — auth guard, RLS izolyasiyası, anon, unauthorized, növbə keçidləri, dublikat hadisələr, cavab korrelyasiyası, SAXLA/DAVAM, webhook replay, cancel, kurs irəliləyişi, SM-2, plan, compact idempotent/PARTIAL, sessiya davamı, checkpoint, arxiv bütövlüyü, backup/restore, dəyişdirilmiş backup rəddi | 86/86 PASS | inteqrasiya (lokal PostgreSQL, Supabase stub) |
| E2E (Playwright, mock backend) — 17 bölmə, sidebar, mobil drawer + overflow, chat QUEUED vəziyyəti, CS50 yönləndirməsi, saxta “işləyir” yoxdur, axe a11y (serious/critical = 0), CSP, bundle-da sirr yoxdur | 16 PASS, 2 skip (desktop-only/mobile-only) | e2e mock |
| Secret scan (mənbə + dist) | 0 tapıntı | təhlükəsizlik |

## Kritik real testlər
| Test | Vəziyyət | Səbəb |
|---|---|---|
| A — GPT real round trip | NOT RUN | ChatGPT event task + webhook sahib tərəfindən qurulmalıdır; GPT-nin PR-a yazması təsdiqlənməyib |
| B — Claude real round trip | NOT RUN | Scheduled task yaradılıb (`trig_019QZbGHyxs5d5BwcqUAPsTm`); API token yalnız claude.ai veb UI-da yaradılır — sahib edəcək |
| C — BOTH | NOT RUN | A və B-dən asılıdır |
| D — Memory (yeni sessiyada fakt yadda qalır) | PASS (lokal SQL) / real Supabase-də NOT RUN | |
| E — Compact (VERIFIED, idempotent, PARTIAL) | PASS (lokal SQL) / real-da NOT RUN | |
| F — CS50P təhsil axını | QISMƏN: UI hazır; real DB-də 17 kurs, CS50P 10 modul, 11 dərs (yoxlandı); sahib girişindən sonra UI axını yoxlanacaq | |
| G — Təhlükəsizlik | PASS — lokal SQL + e2e + secret scan; **real** (2026-12-15): advisor 0028 təmiz, aşağıdakı canlı testlər | |
| H — Xərc/limit | PASS: heç bir ödənişli xidmət aktiv deyil; limit dolanda QUEUED/BLOCKED (SQL test) | |
| Canlı sayt (GitHub Pages) | PASS (2026-12-15) — <https://aze1411-cpu.github.io/valeh-ai-academy/> build olunmuş bundle verir; Chromium desktop + Pixel 7: giriş səhifəsi açılır, JS xətası 0, CSP pozuntusu 0, səhv şifrə → “Email və ya şifrə səhvdir.” (Supabase Auth-a real sorğu, gözlənilən 400) | deploy run 49534580056 |

## Canlı təhlükəsizlik testləri (real Supabase, 2026-12-15)
| Yoxlama | Gözlənilən | Nəticə |
|---|---|---|
| `agent-api` saxta capability token ilə claim | rədd | PASS — 403 `invalid_or_expired_token` |
| `bridge` JWT olmadan / saxta JWT ilə | rədd | PASS — 401 / 401 |
| `github-webhook` imzasız sorğu | rədd | PASS — 401 `invalid_signature` |
| anon `rpc/compact_day` | rədd | PASS — 42501 permission denied |
| anon `courses` və `messages` oxuma | rədd | PASS — 42501 permission denied |
| Allowlist-də olmayan email ilə qeydiyyat | rədd | PASS — “Database error saving new user” (owner-only trigger) |
| CORS `bridge` (origin aze1411-cpu.github.io) | yalnız sayt | PASS — `access-control-allow-origin: https://aze1411-cpu.github.io` |
