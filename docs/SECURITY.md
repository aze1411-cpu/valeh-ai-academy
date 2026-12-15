# Təhlükəsizlik yoxlaması

Bu budaqda müvəqqəti PostgreSQL, Deno və Chromium yoxlamaları aparılıb. Canlı RLS, secret, Storage və deploy vəziyyətinə zəmanət verilmir.

- Auth qeydiyyatı private allowlist ilə məhduddur. `require_owner` cari auth.users və allowlist uyğunluğunu yenidən yoxlayır. Academy cədvəllərində məcburi RLS və əlavə məhdudlaşdırıcı siyasət var. Bridge istifadəçi JWT-sini Auth-da yoxlayır. Tətbiqə məxsus olmayan DB-yə bu miqrasiyaları tətbiq etməyin.
- Service role yalnız Edge-dədir. Şəxsi sxem frontend-ə verilmir. DB-dəki inteqrasiya açarları brauzerə qaytarılmır. DB administratoruna qarşı ayrıca şifrələnmirlər. Mümkün olduqda Supabase Edge secrets istifadə edin. Env dəyəri Settings-dən üstün tutulur. Yalnız publishable key və OAuth Client ID public ola bilər.
- Claude capability bir tapşırığa bağlıdır, hash saxlanılır, claim tələb olunur, üç saata bitir. İstifadə edilmiş token digər cəhdə keçmir. Ləğv provayderin artıq işləyən sessiyasını dayandırmır. Nəticə statusu və integration yeniləməsi eyni tranzaksiyadadır.
- GPT üçün private repo, imza, app və müəllif ID-ləri, PR URL, task ID, delivery və vaxt birlikdə yoxlanır. İmza təkbaşına AI müəllifliyini sübut etmir. Owner şərhi və manual fallback avtomatik təsdiq almır. GitHub-a ötürülmüş mətn private repo tarixçəsində qala bilər. Sirləri dərs mesajına yazmayın.
- Saatda 60 yeni iş, agent başına 25 göndəriş, maksimum 100 aktiv iş. Bu rəqəmlər lokal müdafiə limitləridir. Real abunə kvotası məlum deyil. 429 avtomatik yenidən göndərilmir. İctimai endpoint-lərdə ayrıca IP səviyyəli DDoS müdafiəsi yoxlanmayıb.
- HTML icrası söndürülüb, Markdown-da xarici şəkil yüklənmir. React mətni escape edir. Mənbə keçidləri HTTPS ilə məhdudlaşdırılır. CSP tətbiq olunur. Saxlanılan faylın MIME və başlıq yoxlamaları antivirus deyil. Storage yalnız sahibin qovluğunu açır.
- Məzmun, arxiv, PR və mənbə agent üçün etibarsız məlumatdır. CS50 sorğuları üçün filtr və agent təlimatı var. Dil modeli üçün bütün prompt injection risklərini aradan qaldırdığı iddia edilmir.
- GitHub Pages eyni hesabın digər layihələri ilə origin paylaşır. Başqa səhifədə etibarsız JS yerləşdirmək sessiyaya risk yaradır. İxrac şifrələnmir. Digər risklər [BACKUP_RESTORE](BACKUP_RESTORE.md) və [INDEPENDENT_AUDIT](INDEPENDENT_AUDIT.md) sənədlərindədir.

Canlı tətbiqdən əvvəl [preflight](../supabase/owner/preflight.sql) və Supabase Security Advisor nəticələrini ayrıca müqayisə edin. Əvvəlki sənədlərdəki PASS və VERIFIED qeydləri bu auditin canlı sübutu sayılmır.
