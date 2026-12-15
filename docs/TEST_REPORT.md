# Müstəqil sınaq nəticələri

Başlanğıc `4c07d1f`. Dəyişikliklərdən əvvəl CI [49537447745](https://github.com/aze1411-cpu/valeh-ai-academy/actions/runs/49537447745) və Pages [49537447767](https://github.com/aze1411-cpu/valeh-ai-academy/actions/runs/49537447767) uğurla bitmişdi. Deploy nəticəsi funksional provayder yoxlaması deyil.

| Sınaq | Əvvəl | Bu budaq |
|---|---|---|
| npm run typecheck | keçdi | keçdi |
| npm run build | keçdi | keçdi |
| npm test | 28 | 38 keçdi |
| npm run test:db | 104 | 155 keçdi |
| npm run test:edge | yox idi | Deno check, 4 HTTP müqaviləsi keçdi |
| npm run test:e2e | 16 keçdi, 2 skip | 20 keçdi, 2 skip |
| npm run scan:secrets | 0 tapıntı | 0 tapıntı |

SQL lokal müvəqqəti PostgreSQL-də real tranzaksiyalarla işləyir. Auth, storage və Realtime üçün Supabase platforma obyektlərinin lokal əvəzi var. Başlanğıcda PostgreSQL 19 paketi, yekunda PostgreSQL 17.12 paketi istifadə edildi. Mühitdə psql olmadığından yerli runner SQL fayllarını node-postgres vasitəsilə ötürdü. CI repo skriptini psql ilə icra edir. `scripts/db-test.sh` 1–15-i tətbiq edir, preflight oxuyur, 9–15-i təkrar tətbiq edir. Ümumi yoxlama sayı SQL-də PASS bildirişlərinin sayıdır.

Playwright Chromium yükləməsi mühitdə alınmadı. Sistem Chromium ilə production bundle test edildi. Hər platformada digərinə məxsus bir sınaq buraxılır. Hər 17 bölmə, login, mobil daşma, menyu, CS50 sorğusu, playlist, Settings, CSP və axe WCAG 2 A/AA ciddi/kritik tapıntıları yoxlandı. Test məlumatları sintetikdir. Bu, bütün düymələrin, ekran oxuyucusunun və real hesabda yenidən girişin tam sertifikatlaşdırılması deyil.

| İstək | Sübut | Canlı nəticə |
|---|---|---|
| A · GPT | Deno saxta GitHub cavabları, real HMAC hesablanması və lokal SQL PR korrelyasiyası | NOT RUN |
| B · Claude | Fire, 429, claim, heartbeat, submit və poll fixture | NOT RUN |
| C · BOTH | 30_audit və 40_learning, erkən dispatch rəddi, accepted nəticə, uğursuz asılılıq | NOT RUN |
| D · sessiya | 10_security_and_engine və 30_audit, iki sessiyadan TCP və 5432, AZ diakritikası | lokal keçdi |
| E · Compact | 10, 30, 50, PARTIAL, checkpoint, deterministik təkrar, sintetik xülasə, mənbə və hash | real AI NOT RUN |
| F · CS50P | 40_learning və brauzer, playlist → Week 0 → konspekt → məşq → sözlük və kart | media və provayder NOT RUN |
| G · giriş | lokal RLS, saxta JWT qapısı, allowlist ləğvi, imza, başqa sahib, storage yolu | canlı NOT RUN |
| H · limit | 26-cı dispatch QUEUED, simulyasiya edilmiş HTTP 429 yalnız bir cəhd | faktiki hesab kvotası UNKNOWN |
| I · bərpa | SQL export / silmə / bərpa yalnız müvəqqəti bazada, PDF baytları ilə ZIP və mock Storage, pozulma və konflikt rəddi | Supabase Storage və Drive NOT RUN |

Yekun canlı təsdiq üçün agent başına bir zərərsiz test, bir BOTH dərsi, dönən mesajın eyni PR və ya task ilə əlaqəsi, Realtime, yeni sessiya və şəxsi faylla bərpa ayrıca ölçülməlidir. İstehsalda silmə sınağı aparılmır.

## Canlı yoxlama · 2026-12-15 axşam (Bakı vaxtı)

Lokal: typecheck keçdi · vitest 42/42 · SQL 180 PASS, 0 FAIL (1–17 + 9–17 təkrar tətbiq) · Deno check + edge 5/5 · build keçdi · e2e 22 keçdi, 2 skip · secret scan 0.

| Yoxlama | Nəticə |
|---|---|
| Miqrasiya 9–15 canlı | PASS — sahib SQL Editor-da işlətdi; learning/summary/expire funksiyaları və poll kilidi true, kurs 17, modul 138, dərs 307 |
| Miqrasiya 16 (Claude Pro-only) canlı | PASS — `set_claude_poll_key`, `claude_poll_status`: anon icra edə bilmir, authenticated edə bilir (sahib yoxlaması funksiyanın içində) |
| Edge deploy (main versiyası) | agent-api v4, github-webhook v2, bridge v2, hamısında verify_jwt=false və kodda yoxlama |
| agent-api saxta capability | 403 invalid_or_expired_token |
| agent-api poll açarsız / saxta başlıq açarı | 400 invalid_poll_request / 403 invalid_key |
| bridge JWT-siz, saxta JWT, publishable açar JWT kimi | 401 / 401 / 401 |
| github-webhook imzasız / səhv imza | 401 / 401 |
| CORS yad origin | yalnız `https://aze1411-cpu.github.io` qaytarılır |
| Security Advisor | anon üçün SECURITY DEFINER funksiya yoxdur. 0029 (authenticated) 20 funksiya: hamısı `require_owner` və ya `auth.uid()` ilə qorunur, bilərəkdəndir. Leaked password protection yalnız Supabase Pro planında var — 0 AZN qaydasına görə açılmır |
| Agents → Real test (smoke test) düyməsi | FAIL tapıldı və düzəldildi: `enqueue_task` smoke_test növünü rədd edirdi (“Invalid task”). Miqrasiya 17 canlıdır, SQL testi 70_pro_only smoke axınını əhatə edir |
| Claude Pro polling real sınağı | **PASS** — 2026-12-15 22:52 (Bakı). Smoke tapşırığı `a4cf3bb7…` QUEUED → “Valeh AI Academy · Claude Pro” Run now → poll (açar Default mühitinin network secret-i ilə, promptda yox) → claim → submit → COMPLETED; söhbətdə cavab yazıldı; Claude inteqrasiyası VERIFIED. İlk cəhd FAIL idi: sirr başqa mühitə (valeh-ai-academy) əlavə olunmuşdu, Default-a köçürüləndən sonra keçdi |
| Dərs rejimi (bir Run now, ardıcıl suallar) | **PASS** — 2026-12-15 22:58–23:02 (Bakı). Bir işə düşmə: 1-ci sual 30 s, 2-ci sual (1,5 dəq sonra) 46 s ərzində COMPLETED, aralarda poll davam etdi. Sahibin real sualı 23:08-də verildi, 42 s-də cavablandı. Son cavabdan ~18 dəqiqə sonra (23:27) Claude öz-özünə dayandı: PASS |
| GPT Work | PASS (2026-12-15). Əl ilə `Run`: PR #3 20:47 UTC. **Avtomatik (event-triggered task "Academy draft PR replies")**: Real test 20:51:25 PR #4 → ChatGPT Codex Connector şərhi 20:52:11 (46 s, heç nə yazmadan) → webhook HMAC 20:52:16 → COMPLETED, accepted; PR webhook v3 ilə avtomatik bağlandı |
| Google Drive | NOT CONFIGURED — sahibin OAuth Client ID-si lazımdır |
| BOTH · CS50P Lecture 0 (1-ci cəhd) | **FAIL tapıldı, düzəldildi** — 2026-12-16 01:18 (Bakı). GPT (PR #6) `BLOCKED` cavab verdi: dərsin mövzusu, rəsmi linklər və sorğu GPT faylının “Data” bölməsində idi, ChatGPT tapşırığı isə yalnız “Tapşırıq” bölməsini icra edir. Claude tapşırığı `dependency:BLOCKED` oldu (dizayn üzrə). Əlavə tapıntı: GPT-nin məzmun səbəbli BLOCKED cavabı GPT inteqrasiyasını da səhvən BLOCKED etmişdi. Düzəliş: bridge v4 sorğunu, dərsi, mövzunu və rəsmi linkləri “Tapşırıq” bölməsinə yazır (unit test); miqrasiya 20: yalnız FAILED kanalı endirir, BLOCKED nə təsdiq edir, nə endirir (SQL test 90); GPT statusu VERIFIED-ə qaytarıldı |
| “Salam” cavabı accepted:false | Xəta deyil: tapşırıq 20:57:59-da saytda ləğv edilib (audit `task.cancel`), Claude cavabı 2 s sonra gəlib və qaydaya uyğun qəbul edilməyib. Növbəti sual 20:59 accepted |
| BOTH · CS50P Lecture 0 (təkrar, bridge v4) | **PASS** — 2026-12-16 01:29–01:32 (Bakı). Sahib GPT ↻ basdı: GPT (notes_az) PR #7 21:29:16 UTC → konspekt 4889 simvol, webhook 21:31:22 COMPLETED, accepted, PR avtomatik bağlandı (merge yox). Claude (tutor) yalnız bundan sonra buraxıldı: poll 21:31:47 → 21:32:11 COMPLETED, cavab GPT konspektinin üzərindən sual-cavab və məşq. Hər iki inteqrasiya VERIFIED |
| Compact + AI xülasəsi | **PASS** — 2026-12-16 01:36–01:38 (Bakı). “GÜNÜ BİTİR — COMPACT & SAVE”: checkpoint v1 (compact_now, gün 2026-12-16, 22 mesaj) VERIFIED. “AI xülasəsi istə”: GPT semantic_summary PR #8 21:36:47 UTC → webhook 21:38:00 COMPLETED, accepted (73 s), 1049 simvol `memory_entries` kind=summary, author gpt, checkpoint-ə bağlı; PR avtomatik bağlandı. Sorğu və sahibin GPT təlimatı faylın “Tapşırıq” bölməsində idi |
