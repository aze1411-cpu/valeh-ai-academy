-- 2026-12-16: audited catalog metadata. No deletes, no changes to personal rows or lesson IDs.
-- Optional resources retain their courses and progress; roadmap_month NULL means outside core.
update public.courses c set course_free=v.free,certificate_type=v.cert,roadmap_month=v.month,certificate_terms=v.terms,verification_note=v.note,verified_at=date '2026-12-16'
from (values
('cs50p','yes','free_certificate',1,'https://cs50.harvard.edu/python/certificate/ — hər tapşırıq və final layihəsi ən azı 70%. edX ödənişli variant məcburi deyil.','Əsas proqram: Harvard rəsmi pulsuz sertifikatı.'),
('cs50x','yes','free_certificate',null,'https://cs50.harvard.edu/x/certificate/ — hər problem set və final layihəsi ən azı 70%.','Əlavə: CS50P ilə paralel məcburi deyil.'),
('cs50ai','yes','free_certificate',null,'https://cs50.harvard.edu/ai/certificate/ — hər layihə ən azı 70%. edX ayrıca ödənişlidir.','Əlavə/sonrakı mərhələ: CS50x və ya bir il Python təcrübəsi ilkin şərtdir.'),
('anthropic-ai-fluency','yes','free_certificate',1,'https://anthropic.skilljar.com/ai-fluency-framework-foundations ; https://anthropic.skilljar.com/certificate-only-ai-fluency-frameworks-foundations — pulsuz qeydiyyat, completion certificate.','Rəsmi indeksdə təsdiqlənib; canlı Skilljar səhifəsinə giriş məhdud idi.'),
('anthropic-capabilities','yes','free_certificate',1,'https://anthropic.skilljar.com/ai-capabilities-and-limitations — pulsuz qeydiyyat və completion certificate rəsmi indeksdə göstərilir.','Rəsmi indeksdə təsdiqlənib; canlı Skilljar səhifəsinə giriş məhdud idi.'),
('claude-code-in-action','yes','unknown',null,'https://anthropic.skilljar.com/claude-code-in-action — qeydiyyat pulsuz; sertifikat şərti təsdiqlənmədi.','Əlavə resurs; əvəzinə Claude Code 101.'),
('claude-api','yes','unknown',null,'https://anthropic.skilljar.com/claude-with-the-anthropic-api — material pulsuz; API praktikasının xərci və sertifikat təsdiqlənmədi.','Əlavə resurs; ödənişli API aktivləşdirmə.'),
('anthropic-mcp','yes','unknown',null,'https://anthropic.skilljar.com/introduction-to-model-context-protocol — qeydiyyat pulsuz; sertifikat təsdiqlənmədi.','Əlavə resurs; HF MCP ilə əvəzlənir.'),
('openai-academy','unknown','unknown',null,'https://academy.openai.com/pages/courses — mövcud birləşdirilmiş track üçün sertifikat və qiymət təsdiqlənməyib.','Əlavə resurs; ayrıca kursun badge və sertifikatı qarışdırılmır.'),
('ms-genai','yes','none',null,'https://github.com/microsoft/generative-ai-for-beginners — açıq dərslər; rəsmi sertifikat sübutu yoxdur.','Əlavə resurs, mövcud dərslər saxlanır.'),
('ms-agents','yes','none',null,'https://github.com/microsoft/ai-agents-for-beginners — açıq dərslər; rəsmi sertifikat sübutu yoxdur.','Əlavə resurs, mövcud dərslər saxlanır.'),
('hf-agents','yes','free_certificate',4,'https://huggingface.co/learn/agents-course/unit0/introduction — Unit 1 fundamentals; full completion üçün Unit 1, use case və final challenge.','Pulsuz fundamentals əsas hədəf; final yalnız pulsuz hesablama limiti yetərsə.'),
('hf-llm','yes','unknown',null,'https://huggingface.co/learn/llm-course/en/chapter3/7 — fəsil sertifikatı var, bütöv kurs sertifikatı təsdiqlənməyib.','Əlavə resurs; fəsil sertifikatını bütöv kurs kimi göstərmə.'),
('google-mlcc','yes','free_badge',null,'https://developers.google.com/machine-learning/crash-course/llm/test-your-knowledge — modul badge; kurs sertifikatı deyil.','Əlavə resurs, sertifikat tələbinə uyğun deyil.'),
('kaggle-learn','yes','free_certificate',5,'https://www.kaggle.com/learn/python ; https://www.kaggle.com/learn/pandas ; https://www.kaggle.com/learn/data-visualization — hər mikro-kursun ayrıca pulsuz sertifikatı.','Əsas proqram; vahid ümumi sertifikat deyil.'),
('fastai','yes','none',null,'https://course.fast.ai/ — sertifikat üçün rəsmi sübut yoxdur.','Əlavə resurs.'),
('cs336','partial','none',null,'https://cs336.stanford.edu/ — açıq materiallar, rəsmi sertifikat yoxdur.','İrəli səviyyə əlavə resurs.')
) as v(slug,free,cert,month,terms,note) where c.owner_id is null and c.slug=v.slug;

insert into public.courses (id,slug,institution,title,official_url,level,prerequisites,language,course_free,certificate_type,certificate_terms,registration,has_lessons,has_practice,roadmap_month,academic_policy_url,verified_at,verification_note)
select md5('vaa:course:'||v.slug)::uuid,v.slug,v.institution,v.title,v.url,v.level,v.prereq,'English','yes','free_certificate',v.terms,v.registration,true,true,v.month,v.honesty,date '2026-12-16',v.note
from (values
('claude-code-101','Anthropic Academy','Claude Code 101','https://anthropic.skilljar.com/claude-code-101','beginner','Terminal, Git əsasları','Rəsmi indeks: free registration və completion certificate.','Skilljar hesabı',2,null,'Mövcud Claude Pro daxilində praktika; ödənişli API yoxdur.'),
('hf-mcp','Hugging Face / Anthropic','Model Context Protocol (MCP) Course','https://huggingface.co/learn/mcp-course/unit0/introduction','intermediate','Python və API əsasları','https://huggingface.co/learn/mcp-course/unit1/certificate — Unit 1 fundamentals; full completion Units 2 və 3.','HF hesabı',3,null,'Rəsmi səhifədə sertifikat prosesi pulsuzdur. Full completion yalnız pulsuz resurslar yetərsə.'),
('cs50sql','Harvard University','CS50’s Introduction to Databases with SQL','https://cs50.harvard.edu/sql/','beginner','Python əsasları tövsiyə','https://cs50.harvard.edu/sql/certificate/ — hər tapşırıq və final layihəsi ən azı 70%.','CS50 hesabı',3,'https://cs50.harvard.edu/sql/honesty/','Rəsmi pulsuz CS50 sertifikatı.'),
('cs50web','Harvard University','CS50’s Web Programming with Python and JavaScript','https://cs50.harvard.edu/web/','intermediate','CS50x və ya ekvivalent təcrübə','https://cs50.harvard.edu/web/certificate/ — hər layihə ən azı 70%.','CS50 hesabı',null,'https://cs50.harvard.edu/web/honesty/','Əlavə/sonrakı mərhələ: Git, Django, test, CI/CD, security.'),
('kaggle-intro-ml','Kaggle','Intro to Machine Learning','https://www.kaggle.com/learn/intro-to-machine-learning','beginner','Python','Rəsmi kurs səhifəsində pulsuz və sertifikat göstərilir. Məşqləri tamamla.','Kaggle hesabı',5,null,'Pulsuz mikro-kurs.'),
('kaggle-deep-learning','Kaggle','Intro to Deep Learning','https://www.kaggle.com/learn/intro-to-deep-learning','intermediate','Python, ML əsasları','Rəsmi kurs səhifəsində pulsuz və sertifikat göstərilir. Məşqləri tamamla.','Kaggle hesabı',6,null,'Pulsuz mikro-kurs.'),
('kaggle-intermediate-ml','Kaggle','Intermediate Machine Learning','https://www.kaggle.com/learn/intermediate-machine-learning','intermediate','Intro to ML','Rəsmi kurs səhifəsində pulsuz və sertifikat göstərilir. Məşqləri tamamla.','Kaggle hesabı',5,null,'Pulsuz mikro-kurs.'),
('fcc-english-a2','freeCodeCamp','A2 English for Developers','https://www.freecodecamp.org/learn/a2-english-for-developers','beginner','A2 başlanğıc','https://www.freecodecamp.org/news/freecodecamps-a2-english-for-developers-certification-is-now-live/ — kurs və sertifikasiya imtahanı.','freeCodeCamp hesabı',1,null,'Texniki ingilis dili; bütün ilk aylar paralel.'),
('fcc-english-b1','freeCodeCamp','B1 English for Developers','https://www.freecodecamp.org/learn/b1-english-for-developers','intermediate','A2 səviyyəsi','https://www.freecodecamp.org/news/freecodecamps-b1-english-for-developers-certification-is-now-live/ — kurs və sertifikasiya imtahanı.','freeCodeCamp hesabı',4,null,'A2 bitdikdən sonra.'),
('fcc-relational-db','freeCodeCamp','Relational Database Certification','https://www.freecodecamp.org/learn/relational-database','beginner','Terminal əsasları','https://www.freecodecamp.org/news/freecodecamps-new-relational-databases-certification-is-now-live/ — pulsuz sertifikasiya; rəsmi tələbləri tamamla.','freeCodeCamp hesabı',null,null,'Əlavə: Linux, Bash, PostgreSQL, Git. CS50SQL ilə təkrar olduğundan məcburi deyil.')
) as v(slug,institution,title,url,level,prereq,terms,registration,month,honesty,note)
on conflict (slug) where owner_id is null do nothing;

-- Do not fabricate course units. Existing course modules and user progress remain unchanged.
-- Ensure core eligibility in the maintained global catalog.
do $$ begin
 if exists(select 1 from public.courses where owner_id is null and roadmap_month is not null and (course_free <> 'yes' or certificate_type <> 'free_certificate')) then
 raise exception 'Core catalog contains unverified course';
 end if;
end $$;
