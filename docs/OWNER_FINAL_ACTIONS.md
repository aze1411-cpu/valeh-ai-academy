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

## 3. GPT Work — tamamlandı, real sınaq PASS (2026-12-15)

GitHub token, webhook və ID-lər saxlanılıb. Real test: sayt PR açdı, ChatGPT cavab yazdı, sayt qəbul etdi, GPT VERIFIED.

Gündəlik iş: saytda GPT-yə sual verin → ChatGPT-də **Çalışma** söhbətinə `Run` yazın → cavab 30–60 saniyəyə sayta gəlir.

Avtomatik işə düşmə (istəyə bağlı, sahibin istəyi 2026-12-16): ChatGPT-də yeni söhbət → **Work** rejimi → [AI_BRIDGE](AI_BRIDGE.md#gpt-work)-dakı event-triggered task mətnini göndərin → Trigger/Condition/Prompt panellərini təsdiqləyin → saytda Real test. Şərh üçün ChatGPT təsdiq istəsə, onu Scheduled bölməsində təsdiqləyin.

Token 2027-03-16-da bitir: eyni yolla yenisini saxlayın. Əlavə ödənişə razılıq verməyin.

## 4. İstəyə bağlı Google Drive

Lokal ZIP üçün bu addım lazım deyil. [Google Auth Platform](https://console.cloud.google.com/auth/clients) → yalnız öz layihəniz → **Clients → Create client → Web application**. **Authorized redirect URIs** sahəsinə `https://aze1411-cpu.github.io/valeh-ai-academy/drive-callback.html` əlavə edin. [Drive API](https://console.cloud.google.com/apis/library/drive.googleapis.com) bağlıdırsa yalnız ödənişsiz **Enable** seçimi olduqda aktiv edin. Testing rejimində [Audience](https://console.cloud.google.com/auth/audience) → **Test users** siyahısında yalnız öz hesabınız olsun.

[Ayarlar](https://aze1411-cpu.github.io/valeh-ai-academy/#/settings) → **Google OAuth Client ID** sahəsinə yalnız `.apps.googleusercontent.com` ilə bitən açıq ID-ni yazın. Client secret istifadə edilmir. **İcazə ver və ZIP-i Drive-a yüklə** → şəxsi Google hesabı → **Allow**. [My Drive](https://drive.google.com/drive/my-drive) içində tarixli ZIP görünməlidir. Tətbiq qurulması bir dəfə, təsdiq isə hər ixracda. Mövcud pulsuz yaddaş çərçivəsində 0 AZN. Yer çatmasa lokal **BACKUP** seçin.
