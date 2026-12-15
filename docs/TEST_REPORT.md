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
| B — Claude real round trip | NOT RUN | edge functions deploy olunub (2026-12-15); qalan SQL + scheduled task API token (yalnız veb UI) lazımdır |
| C — BOTH | NOT RUN | A və B-dən asılıdır |
| D — Memory (yeni sessiyada fakt yadda qalır) | PASS (lokal SQL) / real Supabase-də NOT RUN | |
| E — Compact (VERIFIED, idempotent, PARTIAL) | PASS (lokal SQL) / real-da NOT RUN | |
| F — CS50P təhsil axını | QISMƏN: UI + kataloq hazır; kataloq seed real DB-də gözləyir | |
| G — Təhlükəsizlik | PASS (lokal SQL + e2e + secret scan); real Supabase advisor yoxlaması gözləyir | |
| H — Xərc/limit | PASS: heç bir ödənişli xidmət aktiv deyil; limit dolanda QUEUED/BLOCKED (SQL test) | |
| Canlı sayt (GitHub Pages) | BLOCKED | Pages sahib tərəfindən aktivləşdirilməlidir (deploy run 49529327447: configure-pages) |
