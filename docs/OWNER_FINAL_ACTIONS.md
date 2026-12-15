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

## 3. GPT Work — ChatGPT tərəfi işləyir (2026-12-15), sayt bağlantısı üçün 2 addım qalıb

Yoxlanılıb: ChatGPT event task (GitHub → Pull request opened, private repo) sınaq PR-ına ([#1](https://github.com/aze1411-cpu/valeh-ai-academy-private/pull/1)) 95 saniyədə bir `ACADEMY-RESULT` şərhi yazdı. Şərhi **ChatGPT Codex Connector** (OpenAI, App ID `1144995`) sizin hesabınız adından (`359044420`) yazıb. Bu iki rəqəm və repo saytda artıq saxlanılıb. Həmin sınaq şərhi saytda qəbul edilmədi, çünki webhook hələ yox idi.

Qalan addımlar (iPhone-da Safari ilə olur):

- **GitHub token.** [Fine-grained token](https://github.com/settings/personal-access-tokens/new) → ad `valeh-academy-bridge`, müddət 90 gün → **Only select repositories** → yalnız **valeh-ai-academy-private** → **Permissions**: **Contents** və **Pull requests** üçün **Read and write** → **Generate token** → kopyalayın. [Ayarlar](https://aze1411-cpu.github.io/valeh-ai-academy/#/settings) → **GitHub fine-grained token** → **Daxil et** → yapışdırın → **Saxla**. Başqa repo və icazə verməyin.
- **Webhook.** Ayarlar → **GitHub webhook secret** → **Daxil et** → **Təsadüfi yarat** → **Kopyala** → **Saxla**. Sonra [Webhooks](https://github.com/aze1411-cpu/valeh-ai-academy-private/settings/hooks) → **Add webhook**: **Payload URL** `https://rzuyhszgeipizwnbsfrf.supabase.co/functions/v1/github-webhook`, **Content type** `application/json`, **Secret** kopyaladığınız dəyər, SSL aktiv, **Let me select individual events** → yalnız **Issue comments** → **Add webhook**. Recent deliveries-də ping 200 olmalıdır.
- Sonra **AI agentləri → GPT Work → Real test**. Uğur: yeni PR-da bir nəticə, saytda COMPLETED və GPT VERIFIED.

Token bitəndə (90 gün) yenisini eyni yolla saxlayın. Əlavə ödənişə razılıq verməyin.

## 4. İstəyə bağlı Google Drive

Lokal ZIP üçün bu addım lazım deyil. [Google Auth Platform](https://console.cloud.google.com/auth/clients) → yalnız öz layihəniz → **Clients → Create client → Web application**. **Authorized redirect URIs** sahəsinə `https://aze1411-cpu.github.io/valeh-ai-academy/drive-callback.html` əlavə edin. [Drive API](https://console.cloud.google.com/apis/library/drive.googleapis.com) bağlıdırsa yalnız ödənişsiz **Enable** seçimi olduqda aktiv edin. Testing rejimində [Audience](https://console.cloud.google.com/auth/audience) → **Test users** siyahısında yalnız öz hesabınız olsun.

[Ayarlar](https://aze1411-cpu.github.io/valeh-ai-academy/#/settings) → **Google OAuth Client ID** sahəsinə yalnız `.apps.googleusercontent.com` ilə bitən açıq ID-ni yazın. Client secret istifadə edilmir. **İcazə ver və ZIP-i Drive-a yüklə** → şəxsi Google hesabı → **Allow**. [My Drive](https://drive.google.com/drive/my-drive) içində tarixli ZIP görünməlidir. Tətbiq qurulması bir dəfə, təsdiq isə hər ixracda. Mövcud pulsuz yaddaş çərçivəsində 0 AZN. Yer çatmasa lokal **BACKUP** seçin.
