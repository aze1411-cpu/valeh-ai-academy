# Günün yadda saxlanması

1. **GÜNÜ BİTİR** və **COMPACT NOW** əmri `compact_day` funksiyasını çağırır. Model çağırışı yoxdur. Arxiv yoxlanır, agentlərin son üç qəbul edilmiş nəticəsindən parçalar, mənbə ID-ləri, son dərs/faiz, qərarlar, güclü və zəif mövzular, imtahan nəticələri, terminlər, açıq işlər, sabahın planı və başlanğıc konteksti ayrıca saxlanılır. Formatı səhv olan termin sonradan baxılması üçün aktiv qalır.
2. Ortaq yaddaşda əmrin nəticə pəncərəsindən **AI xülasəsi istə** seçilə bilər. Bu əlavə addım abunə limitindən istifadə edir. Son VERIFIED checkpoint, mesaj və təsdiqlənmiş agent tələb olunur. Bir iş hər iki tərəfin mövcud materialını ümumiləşdirir. Trigger rejimli Claude üstün tutulur, GPT ikinci seçimdir. Eyni checkpoint üçün ikinci iş yaradılmır. Nəticə `agent_responses` və uzunmüddətli yaddaşda saxlanır. Tarixçə kəsilmiş ola bilər. İnteqrasiya olmayanda deterministik checkpoint kifayətdir.
3. **Native compact — NOT_AVAILABLE**. Bu adapterlər mövcud provayder sessiyasına daxili compact əmri göndərmir. Davamlılıq Supabase məlumatı ilə qurulur.

Aktiv QUEUED, DISPATCHED və ya RUNNING işi varsa status PARTIAL, arxiv uyğunsuzdursa BLOCKED olur. VERIFIED yalnız həmin snapshot üçün yoxlamadır. Bu nəticədən sonra istənilən əlavə xülasə ayrıca işdir. Açıq olduğu müddətdə növbəti bağlama PARTIAL olur. Eyni gün, əməliyyat və giriş barmaq izi təkrar checkpoint yaratmır. İki müxtəlif əməliyyat ayrıca qeyddir. Mətnlər silinmir.

Məhdudiyyət — qərarlar və səhvlər mövcud qeydlərdən götürülür. Hər sərbəst mətndəki faktın avtomatik tanınması təmin edilmir.
