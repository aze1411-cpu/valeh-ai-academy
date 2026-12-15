# Quraşdırma

Şəxsi addımlar [OWNER_FINAL_ACTIONS](OWNER_FINAL_ACTIONS.md) faylındadır. Aşağıdakı hissə buraxılışı hazırlayan mühəndis üçündür. Cari Supabase qoşması layihəni açmadı. Canlı bazaya bu addımlar tətbiq edilməyib.

## Yalnız rzuyhszgeipizwnbsfrf

1. Dashboard və ya MCP ilə ID, Free planı, icazəni, email təsdiqini və Auth allowlist mexanizmini yoxla. Heç bir əlaqəsiz layihəyə qoşulma. Mövcud Edge versiyalarını, RLS, Storage və Realtime vəziyyətini qeyd et. Məxfi dəyərləri export etmə.
2. [preflight.sql](../supabase/owner/preflight.sql) yalnız oxuyur. Nəticəni eyni sorğunun lokal 1–8 sxemindəki nəticəsi və migration history ilə müqayisə et. Sütun və funksiya hash-i fərqlənirsə tərifləri ayrıca yoxla. Köhnə execute_sql əməliyyatları tarixçədə görünməyə bilər. Tarixçə boşdursa bütün miqrasiyaları yenidən işə salma. Çatışmayan hissələri ayrıca uzlaşdır. Yalnız 8 çatışmırsa və əvvəlkilər uyğun gəlirsə 20261215000008_claude_poll_mode.sql faylını tətbiq et. Köhnə owner/remaining.sql və owner/claude_poll_mode.sql skriptlərini yenidən tətbiq etmə.
3. Sahibin buraxılış təsdiqindən sonra, sakit vaxtda yeni göndərişi SAXLA ilə dayandır. Aktiv işlərin bitməsini gözlə. Bazanın və Storage obyektlərinin ayrıca qorunan nüsxəsini yoxla. 9–15 fayllarını sıra ilə MCP apply_migration və ya artıq uzlaşdırılmış tarixçədə Supabase CLI ilə tətbiq et. Funksiya imzası dəyişdiyinə görə köhnə webhook ilə qarışıq işlətmə. Kilid və indeks müddətlərini əvvəlcə ölç. Səhvdə dayan, bazanı reset etmə.
4. Repo kökündən aşağıdakı əmrlər yalnız göstərilən layihəni hədəfləyir. Bu üç funksiyada autentifikasiya kodda müvafiq olaraq capability, HMAC və serverdə yoxlanılan user JWT ilə aparılır.

```sh
supabase functions deploy agent-api --project-ref rzuyhszgeipizwnbsfrf --no-verify-jwt
supabase functions deploy github-webhook --project-ref rzuyhszgeipizwnbsfrf --no-verify-jwt
supabase functions deploy bridge --project-ref rzuyhszgeipizwnbsfrf --no-verify-jwt
```

5. Yetkisiz sorğuların rəddini, Auth redirect URL-i `https://aze1411-cpu.github.io/valeh-ai-academy/`, Storage limitlərini, agent_tasks və messages publication üzvlüyünü, SQL rollarını və security advisor nəticələrini təkrar yoxla. Preflight nəticəsini lokal 15 ilə qarşılaşdır. Yalnız uyğun frontend buraxıldıqdan sonra DAVAM və hər agentə bir zərərsiz test. SQL testlərində sintetik istifadəçi və silmə ssenariləri var. Onları istehsalda işlətmə.
6. Uğursuz buraxılışda göndərişi bağlı saxla. Köhnə Edge paketini yalnız əvvəlki uyğun RPC imzaları bərpa ediləndə qaytar. Yeni məlumatları silən geriyə miqrasiya etmə. Əvvəlki kod və sxem fərqindən qoruyucu düzəliş hazırla.

Sıfırdan lokal yoxlama üçün `npm ci`, `npm run test:db`, `npm run test:edge`. Sonuncu Deno 2 tələb edir. Brauzerə service role yazılmır. Google OAuth ID public parametrdir. Saytda birdəfəlik daxil edilə bilər.
