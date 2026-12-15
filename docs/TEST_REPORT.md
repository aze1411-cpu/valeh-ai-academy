# Müstəqil sınaq nəticələri

Başlanğıc `4c07d1f`. Dəyişikliklərdən əvvəl CI [49537447745](https://github.com/aze1411-cpu/valeh-ai-academy/actions/runs/49537447745) və Pages [49537447767](https://github.com/aze1411-cpu/valeh-ai-academy/actions/runs/49537447767) uğurla bitmişdi. Deploy nəticəsi funksional provayder yoxlaması deyil.

| Sınaq | Əvvəl | Bu budaq |
|---|---|---|
| npm run typecheck | keçdi | keçdi |
| npm run build | keçdi | keçdi |
| npm test | 28 | 38 keçdi |
| npm run test:db | 104 | 154 keçdi |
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
