# Sahib üçün bir dəfəlik quraşdırma (OWNER SETUP)

Bu siyahı **yalnız bir dəfə** edilir. Hər addım kompüterdən (brauzerdə) 1–3 dəqiqədir. Telefonda Supabase təsdiq pəncərəsi açılmır, ona görə 1-ci addımı kompüterdən edin.

> Əlavə xərc: **0 AZN**. Heç bir addım ödənişli plan, kredit və ya ödənişli API tələb etmir. Supabase-də "Spend cap" açıq qalsın.

## 1. Supabase: qalan SQL və sahib emaili (kompüterdən)
1. <https://supabase.com/dashboard/project/rzuyhszgeipizwnbsfrf/sql/new> açın.
2. Depodakı **`supabase/owner/remaining.sql`** faylını (2.7 KB, yalnız “bütün məlumatı sil” funksiyası və icazə daraltma) yapışdırıb **Run** basın. Sonuncu sorğu `functions = 4` göstərməlidir. Daha asan yol: kompüterdən Claude-a “SQL-i işə sal” yazın və Supabase pəncərəsində təsdiq basın.
3. Sonra öz emailinizi icazə siyahısına əlavə edin (email depoya yazılmır):
   ```sql
   insert into private.owner_allowlist (email) values ('SIZIN-EMAILINIZ@gmail.com') on conflict do nothing;
   ```
   Alternativ: emailinizi Claude-a yazın — o, əlavə edər (bu əməliyyat təsdiq pəncərəsi tələb etmir).

## 2. Supabase Auth ünvanı
Authentication → URL Configuration:
- **Site URL:** `https://aze1411-cpu.github.io/valeh-ai-academy/`
- **Redirect URLs:** eyni ünvanı əlavə edin.

## 3. GitHub Pages (saytın açılması)
`github.com/aze1411-cpu/valeh-ai-academy` → **Settings → Pages → Build and deployment → Source: GitHub Actions**. Sonra Actions-da “Deploy to GitHub Pages” işini **Re-run** edin. Sayt: <https://aze1411-cpu.github.io/valeh-ai-academy/>

## 4. Sayta ilk giriş
Saytda **“İlk dəfə: hesab yarat”** → email + şifrə (8+ simvol) → emailə gələn təsdiq linkinə basın → daxil olun. Başqa email ilə qeydiyyat mümkün deyil (owner-only).

## 5. Claude agentini qoşmaq (Claude Pro, pulsuz əlavə)
1. <https://claude.ai/code> → **Scheduled tasks** → “Valeh AI Academy agent” tapşırığını açın (Claude yaradıb; yoxdursa `docs/AI_BRIDGE.md`-dəki mətnlə yaradın, mühit: **valeh-ai-academy**).
2. **API trigger → Generate token**. Token bir dəfə göstərilir — kopyalayın.
3. Saytda **Ayarlar → AI inteqrasiyaları**: Fire URL-i (`https://api.anthropic.com/v1/claude_code/routines/trig_…/fire`) yapışdırıb **Saxla**, sonra **Claude scheduled task API token → Daxil et**.
4. **AI agentləri → Claude → Real test** basın. Cavab gələndə status **VERIFIED** olur.
Limit: saatda 30 API çağırışı; Claude Pro istifadə limitindən sərf olunur. Limit bitəndə tapşırıq **RATE_LIMITED/BLOCKED** olur, pullu rejimə keçmir.

## 6. GPT Work agentini qoşmaq (ChatGPT Plus) — sınaq mərhələsi
1. GitHub → Settings → Developer settings → **Fine-grained token**: yalnız `valeh-ai-academy-private`, icazələr: Contents RW, Pull requests RW, Issues Read. Saytda Ayarlar → GitHub token.
2. `valeh-ai-academy-private` → Settings → Webhooks → Add: URL — saytda Ayarlarda göstərilən *GitHub webhook URL*, Content type `application/json`, Secret — özünüz yaradın (16+ simvol) və eyni dəyəri saytda “GitHub webhook secret”-ə yazın, Events: **Issue comments**.
3. ChatGPT → Tasks/Agent → **event-triggered task**: GitHub, repo `valeh-ai-academy-private`, hadisə **Pull request opened**, başlıq filtri `[ACADEMY-GPT]`. Tapşırıq mətni: `docs/AI_BRIDGE.md` → “ChatGPT task prompt”.
4. Saytda **AI agentləri → GPT Work → Real test**. GPT cavabı PR şərhi kimi yazılmasa (bu hələ təsdiqlənməyib), status **NOT VERIFIED** qalır və mesajınız itmir.

## 7. Google Drive (istəyə görə)
Sayt Drive-a avtomatik yazmır (OAuth qurulmayıb → NOT CONFIGURED). **BACKUP** düyməsi ilə JSON + Markdown faylı yükləyib Drive-dakı “Valeh AI Academy/Backups” qovluğuna qoyun.
