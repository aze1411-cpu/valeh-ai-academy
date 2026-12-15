# Yalnız sahibin təsdiqləri

**Əvvəlcə 2-ci addım (Claude) kifayətdir.** GPT və Drive istəyə bağlıdır. Heç bir açarı söhbətə, GitHub şərhinə və ya repoya yazmayın.

## 1. Academy bazası — tamamlandı

Miqrasiyalar 1–16 canlı bazada tətbiq olunub (9–15 sahib tərəfindən SQL Editor-da, 2026-12-15; yoxlama: 17 kurs, 138 modul, 307 dərs). Əlavə addım lazım deyil.

## 2. Claude — yalnız Claude Pro abunəliyi (API yoxdur) — tamamlandı, real sınaq PASS (2026-12-15)

1. [claude.ai/settings/usage](https://claude.ai/settings/usage) → **usage credits / extra usage** söndürülü olsun. Belə olduqda Pro limiti dolanda heç bir ödəniş olmur, Claude sadəcə limit yenilənənə qədər gözləyir.
2. [Ayarlar](https://aze1411-cpu.github.io/valeh-ai-academy/#/settings) → **Claude · yalnız Claude Pro abunəliyi → Claude açarı yarat → Kopyala**. Açar bir dəfə göstərilir.
3. [claude.ai/code](https://claude.ai/code) → bulud mühiti **Default** (başqa mühit yox: tapşırıq Default-da işləyir) → ⚙ → **Network secrets → Add secret**:
   - Allowed websites: `rzuyhszgeipizwnbsfrf.supabase.co`
   - Header name: `X-Academy-Poll-Key`, Prefix: boş (Bearer sözünü silin)
   - Value: kopyaladığınız açar → **Add**
4. Hər dərsin əvvəlində: Claude tətbiqi → Scheduled tasks → **Valeh AI Academy · Dərs rejimi → Run now**. Söhbət səhifəsində yaşıl “Claude dərs rejimindədir” görünür. Sual gəlməsə Claude ~18 dəqiqəyə özü dayanır.

Açarı söhbətə, repoya, tapşırıq mətninə yazmayın. Anthropic Console API açarı yaratmayın. Bir dəfə, 0 AZN.

## 3. GPT Work üçün hadisə və GitHub icazələri

Əvvəl [ChatGPT Tasks](https://chatgpt.com/tasks) → **Create task** bölməsində **GitHub → Pull request opened** hadisəsinin, private repo seçiminin və şərh yazmaq imkanının hesabınızda olub-olmadığını yoxlayın. Bunlar yoxdursa digər GPT addımlarını etməyin. Saatlıq sorğu və Codex tapşırığı seçməyin.

- [Private repo](https://github.com/aze1411-cpu/valeh-ai-academy-private) üçün [fine-grained token](https://github.com/settings/personal-access-tokens/new) → **Only select repositories** → yalnız **valeh-ai-academy-private** → **Contents** və **Pull requests** üçün **Read and write** → **Generate token**. Digər repolara və idarəetməyə icazə verməyin. [Ayarlar](https://aze1411-cpu.github.io/valeh-ai-academy/#/settings) → **GitHub fine-grained token** sahəsində saxlayın. Repo sahəsində `aze1411-cpu/valeh-ai-academy-private` yazın.
- [Webhooks](https://github.com/aze1411-cpu/valeh-ai-academy-private/settings/hooks) → mövcud webhook-u açın və ya **Add webhook**. **Payload URL** üçün `https://rzuyhszgeipizwnbsfrf.supabase.co/functions/v1/github-webhook`, **Content type** üçün `application/json`, **Secret** üçün parol menecerində yaradılan təsadüfi 64 simvolluq dəyər seçin. Eyni dəyəri saytda **GitHub webhook secret** sahəsində saxlayın. Yalnız **Issue comments**, SSL yoxlaması aktiv. **Add webhook** və ya **Update webhook**. Ping üçün 200 cavabı gözlənir.
- Tasks pəncərəsində [hazır filtr və təlimatı](AI_BRIDGE.md#gpt-work) seçib saxlayın. **AI agentləri → GPT Work → Real test** yalnız sınaq PR-ı yaradır. İlk dəfə müəllif təsdiqlənməyibsə nəticə bilərəkdən qəbul edilməyəcək.
- Webhook → **Recent deliveries** → həmin PR-ın **issue_comment** hadisəsini açın. Yalnız rəsmi qoşmanın yazdığına əminsinizsə `comment.performed_via_github_app.id` və `comment.user.id` rəqəmlərini **Ayarlar → GitHub App ID** və **Nəticə müəllifinin GitHub ID-si** sahələrində saxlayın. `sender.id` müəlliflə uyğun olmalıdır. App ID yoxdursa, yalnız şəxsi adınız görünürsə və ya mənbə məlum deyilsə heç bir rəqəm təxmin etməyin. Əvvəlki sınağı ləğv edib **Real test** seçin.

Səbəb — private tapşırığı yalnız etibarlı tətbiq cavablandıra bilsin. Uğur — həmin PR-da bir nəticə, saytda bir cavab və COMPLETED. Bir dəfə, token bitdikdə və ya tətbiq dəyişəndə yenilənir. Əlavə ödənişə razılıq verməyin. Plus hesabında dəstək təsdiqlənməyib.

## 4. İstəyə bağlı Google Drive

Lokal ZIP üçün bu addım lazım deyil. [Google Auth Platform](https://console.cloud.google.com/auth/clients) → yalnız öz layihəniz → **Clients → Create client → Web application**. **Authorized redirect URIs** sahəsinə `https://aze1411-cpu.github.io/valeh-ai-academy/drive-callback.html` əlavə edin. [Drive API](https://console.cloud.google.com/apis/library/drive.googleapis.com) bağlıdırsa yalnız ödənişsiz **Enable** seçimi olduqda aktiv edin. Testing rejimində [Audience](https://console.cloud.google.com/auth/audience) → **Test users** siyahısında yalnız öz hesabınız olsun.

[Ayarlar](https://aze1411-cpu.github.io/valeh-ai-academy/#/settings) → **Google OAuth Client ID** sahəsinə yalnız `.apps.googleusercontent.com` ilə bitən açıq ID-ni yazın. Client secret istifadə edilmir. **İcazə ver və ZIP-i Drive-a yüklə** → şəxsi Google hesabı → **Allow**. [My Drive](https://drive.google.com/drive/my-drive) içində tarixli ZIP görünməlidir. Tətbiq qurulması bir dəfə, təsdiq isə hər ixracda. Mövcud pulsuz yaddaş çərçivəsində 0 AZN. Yer çatmasa lokal **BACKUP** seçin.
