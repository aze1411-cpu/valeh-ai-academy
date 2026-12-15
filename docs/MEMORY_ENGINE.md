# Ortaq yaddaş

Arxivdə ilkin mətn, cavab, müəllif, sessiya və məzmunun SHA-256 izi saxlanılır. İstifadəçi brauzerdən mesajı yenidən yaza və ya silə bilmir. Nəticə yalnız bir dəfə qəbul olunur. Gecikmiş və ləğv edilmiş cavab qəbul edilmiş bilik kimi istifadə edilmir.

`build_agent_context` üçün büdcə standart 12 000, qənaət rejimində ən çox 4 000 simvoldur. 10-cu miqrasiya JSON-un yekun ölçüsünü yoxlayır. İlk növbədə cari sual, GPT materialı, qərarlar və növbəti addım qorunur. Köhnə yazışma, axtarış nəticələri və cache büdcəyə görə ixtisar edilə bilər. `truncated` əlavə ixtisarı, `excerpt_policy` tarixçənin fraqmentlər olduğunu bildirir. Bu, dəqiq token sayı deyil. Smoke test yaddaş daşımır.

`public.fold_az` mətnləri sadələşdirir. `search_memory` mesaj, konspekt, termin və yaddaş üzrə GIN indeksli PostgreSQL simple FTS istifadə edir. Agent konteksti üçün mövzu sözləri avtomatik seçilir. Əlavə sərbəst arxiv oxuma icazəsi verilmir. Tərcümə və semantik oxşarlıq axtarışı zəmanətli deyil. Chat və Arxivdə sadə original FTS də qalır.

`memory_sources` yeni mesajların aralığını, qəbul edilmiş nəticənin mesajını və checkpoint əlaqəsini saxlayır. Gündəlik çıxarışlar üçün `checks.gpt_message_ids` və `checks.claude_message_ids` var. Sessiya dəyişdikdə ən yeni checkpoint, son dərs, qərarlar və uyğun keçmiş faktlar yüklənir. Orijinal imtahanlar quiz_attempts cədvəlində qalır. Yeni sessiya xarici ChatGPT və Claude söhbətlərinin daxili vəziyyətini dəyişmir.

Sınaq — `supabase/tests/30_audit.sql` iki ayrı sessiyada “Şəbəkə Python” faktları saxlayır. Üçüncü sessiyada “sebeke python” həm TCP, həm də 5432-ni tapır. 10 000 simvolluq nəticə 4 000 simvolluq kontekstə ixtisar qeydi ilə daxil olur.
