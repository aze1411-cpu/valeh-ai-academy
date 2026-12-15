# Valeh AI Academy · müstəqil audit

Baza `main@4c07d1f`. İş budağı `codex/academy-audit-completion`. İlkin baxışda açıq PR yox idi. Son commit poll rejimi əlavə edirdi. GitHub-dakı AI Office idarəetmə və körpü sənədləri yalnız oxundu. Oradakı hadisə Claude üçün nəzərdə tutulub. Həmin protokol ChatGPT Work dəstəyini sübut etmir. Başqa biznes reposunda dəyişiklik edilmədi.

## A. Tapıntı, təsir, düzəliş və sübut

| Fayl | Səbəb və təsir | Düzəliş | Sınaq |
|---|---|---|---|
| supabase/functions/agent-api/index.ts | ok cavabı yalnız saxlanmanı bildirirdi. FAILED, BLOCKED və ya gec nəticə VERIFIED yarada bilərdi | 09_queue.sql daxilində qəbul edilmiş avtomatik COMPLETED ilə eyni tranzaksiyada təsdiq | 30_audit, 50_recovery (manual fallback), Deno |
| supabase/functions/github-webhook/index.ts, _shared/protocol.ts | login filtri botu rədd edirdi, PR başlığı və UUID konkret PR-a bağlanmırdı | immutable app və sender ID, private repo, raw HMAC, delivery, owner və provider_ref | protocol.test, Deno və 10/30 SQL |
| supabase/functions/bridge/index.ts | 422 ilə köhnə branch/fayl davam etdirilirdi, JWT ayrıca allowlist yoxlamırdı | 422-də dayan, cari allowlist, redirect rəddi, timeout və private repo adı | Deno draft, auth, 429 |
| supabase/migrations/20261215000005_functions.sql | submit duplicate cavabı capability yoxlamasından əvvəl idi, heartbeat terminal işi uğurlu sayırdı | 09-da claim və capability yoxlaması, terminal heartbeat rəddi, təkrar üçün yeni ID | 30, 50, 60 |
| supabase/migrations/20261215000008_claude_poll_mode.sql | polling və fire GPT-dən əvvəl Claude-u götürə bilirdi | 09–10-da eyni dependency şərti, webhook-dan sonra davam, uğursuzluğun ötürülməsi | 30, 40, 50 |
| src/components/AgentPills.tsx, src/pages/Agents.tsx | DISPATCHED işləyir kimi göstərilirdi | RUNNING ayrıldı, son əlaqə, son cavab, son uğur və konfiqurasiya ayrıdır | E2E və 30 |
| supabase/migrations/20261215000005_functions.sql | büdcə yalnız mətn hissələrinə tətbiq edilmişdi, ş/ə ilə axtarış zəif idi | 10-da yekun JSON həddi, ixtisar qeydi, qərar prioriteti, fold_az və GIN | 10, 30 |
| supabase/migrations/20261215000006_compact_backup.sql | gündəlik nəticələr natamam, yaddaş dəyişikliyi təkrar kimi görünə bilirdi | 14–15-də mənbə ID-ləri, nəticə parçaları, qərarlar, son dərs, ayrıca semantik sorğu | 30, 50 |
| src/lib/router.ts, commands.ts | arasdir, tercume və böyük İ variantları qaçırdı | AZ normallaşdırma və rol seçimi | lib.test |
| src/pages/Chat.tsx, src/lib/lessonAi.ts | oEmbed metadata-sı dərs yaratmırdı, eyni mövzu üçün təkrar model işi mümkün idi | 13_learning_flow.sql, URL/lesson kilidi, rəsmi Week 0 ehtiyatı, qeyd, məşq və irəliləyiş | 40 və playlist E2E |
| src/lib/backup.ts, src/pages/Settings.tsx | fiziki fayllar xaricdə qalırdı, hash yoxdursa bərpa mümkündü | ZIP v2, hash məcburidir, mövcud obyektin üzərinə yazılmır, konfiqurasiya import olunmur | backup.test, 10, 50 |
| src/pages/Chat.tsx, Certificates.tsx | 500-dən sonra son mesajlar sorğuda itirdi, sertifikat PDF-i əlavə edilə bilmirdi | son 500, Realtime qoşulanda yenidən oxu, private PDF yükləmə | build və komponent marşrutları, canlı PDF NOT RUN |
| src/components/Layout.tsx, src/pages/Roadmap.tsx, Notes.tsx, Memory.tsx, Archive.tsx, Flashcards.tsx, Exercises.tsx | adsız düymə/keçid, kontrast, səhv ARIA qrupları və fokus | əlçatan ad, aria-pressed, kontrast və klaviatura fokusu | əvvəlki dörd bölmədən 17-yə genişləndirilmiş axe |

İlkin miqrasiya faylları saxlanılıb. Düzəlişlər sonrakı miqrasiyalarla tətbiq edilir.

## B. Təhsil və kataloq

Lokal 17 kurs, 138 modul, 307 dərs və əlavə oxu sətri. İlkin 11 CS50P dərsi saxlanılıb. Microsoft GenAI / Agents repolarında 22 və 19 bölmə, Hugging Face LLM / Agents məzmun indekslərində 100 və 74 dərs, fast.ai-də 11 notebook, Stanford CS336-da 17 material tapıldı. CS50x, CS50 AI və MLCC üçün 28 mövzu yolu əlavə edildi. Son 25 keçid Anthropic, MCP və OpenAI-nin əlavə materiallarıdır. Bunlar Academy proqramının təsdiqlənmiş dərs siyahısı deyil. Rəsmi repo mənbələri

- [Microsoft GenAI](https://github.com/microsoft/generative-ai-for-beginners), [AI Agents](https://github.com/microsoft/ai-agents-for-beginners)
- [HF LLM](https://github.com/huggingface/course/blob/main/chapters/en/_toctree.yml), [HF Agents](https://github.com/huggingface/agents-course/blob/main/units/en/_toctree.yml)
- [fast.ai](https://github.com/fastai/course22), [CS336](https://github.com/stanford-cs336/lectures)
- [Anthropic](https://github.com/anthropics/courses), [Claude Code](https://github.com/anthropics/claude-code), [MCP](https://github.com/modelcontextprotocol/modelcontextprotocol), [OpenAI](https://github.com/openai/openai-cookbook)

Yol xəritəsi altı ay olaraq qorunub. Əlavə materiallar yalnız oxu üçündür. Xarici nümunələrdə ödənişli API tələb edilərsə işə salmayın. Mətn indeksinin mövcudluğu bütün xarici səhifələrin, kurs şərtlərinin və sertifikatların yoxlanması demək deyil. Köhnə kurs verified_at tarixləri əvvəlki seed-ə aiddir.

## C. Qalan məhdudiyyətlər

Supabase ACL rəddi səbəbindən canlı schema drift, auth, RLS, real vaxt, secret, backup və Storage qeyri-müəyyəndir. İstehsal dəyişdirilməyib. URL cache yalnız bu dərs axınındakı uğurlu materiallara tətbiq edilir. Tək link rejimi tanınan domenlərlə məhdudlaşır. Tam avtomatik transcript axtarışı və video analizi yoxdur. Tam 17 bölmədə real məlumatla bütün düymələr, giriş sonrası davamlılıq, böyük ZIP hissələri, tam kurs proqramları, real semantic compact və poll worker təsdiqlənməyib. Semantik xülasə və provayder tələbləri üçün ayrıca hesab imkanları lazımdır.

## D–E. Provayderlər

GitHub private repo və main təsdiq edildi. Webhook siyahısı 403 qaytardı. Bu sessiyadakı Tasks create interfeysində GitHub hadisə parametri yoxdur. PR şərhinin ChatGPT hesabından rəsmi olaraq gəlib-gəlməyəcəyi, müəllif və App ID məlum deyil. Claude routine vəziyyəti, token, hazırkı Fire API versiyası və xarici çağırış icazəsi yoxlanmayıb. Pages, Harvard, YouTube, Supabase changelog və provayder sənədlərinə mühitin HTTP proksisi CONNECT 403 qaytardı. Bu, həmin saytların işləmədiyi demək deyil. Başqa hesab və ya cookie istifadə edilmədi.

## F–J. Nəticə və davam

[Test sübutları](TEST_REPORT.md) · [Təhlükəsizlik](SECURITY.md) · [İstehsal üzrə texniki ardıcıllıq](OWNER_SETUP.md) · [Yalnız sahibin təsdiqləri](OWNER_FINAL_ACTIONS.md). Əlavə ödənişli API, kredit, overage, hosting və dövri agent çağırışı aktiv edilməyib. Provayderlərin real qalıq limitləri UNKNOWN. [İş budağının commitləri](https://github.com/aze1411-cpu/valeh-ai-academy/commits/codex/academy-audit-completion).
