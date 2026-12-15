# Yalnız sahibin təsdiqləri

**Əvvəlcə 1-ci addım kifayətdir.** Qalanları texniki yeniləmə tətbiq edildikdən sonra yalnız Ayarlarda çatışmayan hissələr üçün edin. Heç bir açarı söhbətə, GitHub şərhinə və ya repoya yazmayın.

## 1. Academy bazasına giriş

[Supabase layihəsini açın](https://supabase.com/dashboard/project/rzuyhszgeipizwnbsfrf). Sağ yuxarıdakı hesab menyusundan məhz bu layihəni görən hesabı seçin. [ChatGPT tətbiqləri](https://chatgpt.com/#settings/Connectors) → **Supabase → Manage** bölməsində əlaqəni yoxlayın. Lazımdırsa **Disconnect** və **Connect** ilə düzgün hesabı yenidən bağlayın. Başqa layihələr üçün yeni icazə verməyin. Təşkilat seçimi çıxarsa Academy olan təşkilatı seçin. Yalnız geniş giriş təklif olunursa dayanıb bunu bildirin.

Səbəb — cari bağlantı layihəyə icazə vermədi. Uğur meyarı — həmin ID ilə layihə açılır və agent onu oxuya bilir. Bir dəfə, 0 AZN. Bundan sonra texniki yoxlama və tətbiq üçün hesaba girişin açıldığını bildirmək kifayətdir. İstehsala buraxılışı ayrıca təsdiqləyin. SQL yazmağa ehtiyac yoxdur.

## 2. Claude üçün yalnız şəxsi hesabda olan icazə

[İstifadə limitləri](https://claude.ai/settings/usage) bölməsində əlavə ödənişi bağlı saxlayın. [Claude Code](https://claude.ai/code) → **Scheduled tasks** və ya **Routines** → **Valeh AI Academy agent** → **API trigger**. Mövcuddursa həmin işi açın, ikincisini yaratmayın. Təlimatın [Claude mətni](AI_BRIDGE.md#claude) ilə uyğunluğunu yoxlayın. Vaxt cədvəli əlavə etməyin.

**Generate token** yalnız açar yoxdursa lazımdır. Göstərilən **Fire URL** ünvanını [Ayarlar](https://aze1411-cpu.github.io/valeh-ai-academy/#/settings) → **Claude Fire URL → Saxla**, açarı **Gizli açarlar → Claude scheduled task API token → Daxil et → Saxla** sahəsinə qoyun. Polling görünürsə əvvəl **API trigger rejiminə keç** seçin. Anthropic Console üçün ödənişli API açarı yaratmayın.

Səbəb — yalnız bu işə başlamaq icazəsi. [AI agentləri](https://aze1411-cpu.github.io/valeh-ai-academy/#/agents) → **Claude → Real test**. Həm cavab, həm COMPLETED, həm də son uğurlu cavab tarixi görünməlidir. Birdəfəlikdir, açar ləğv ediləndə yenilənir. Pro limitindən istifadə edir. API trigger görünmürsə və ya kredit istənirsə dayanmaq lazımdır.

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
