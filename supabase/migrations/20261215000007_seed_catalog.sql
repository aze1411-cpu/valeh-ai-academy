-- Valeh AI Academy — verified course catalog (owner_id IS NULL). Deterministic ids keep backups portable.
-- verification_note records what was confirmed on the official page on 2026-12-15 and what was not.

create or replace function pg_temp.cid(slug text) returns uuid language sql immutable as $$ select md5('vaa:course:' || slug)::uuid $$;

insert into public.courses (id, slug, institution, title, official_url, level, prerequisites, duration, language, course_free,
  certificate_type, certificate_terms, registration, has_lessons, has_practice, roadmap_month, academic_policy_url, verified_at, verification_note)
values
 (pg_temp.cid('cs50p'), 'cs50p', 'Harvard University', 'CS50''s Introduction to Programming with Python (CS50P)', 'https://cs50.harvard.edu/python/',
  'beginner', 'Yoxdur', '10 həftə (Week 0–9)', 'English', 'yes', 'free_certificate',
  'Pulsuz "CS50 Certificate" səhifəsi mövcuddur (https://cs50.harvard.edu/python/certificate/), şərtləri bu yoxlamada açılmadı — rəsmi səhifədən təsdiqlə. edX verified/professional certificate ödənişlidir.',
  'OpenCourseWare: qeydiyyatsız; tapşırıq göndərmək üçün edX hesabı', true, true, 1, 'https://cs50.harvard.edu/python/honesty/', '2026-12-15',
  'Həftə adları, pulsuz OCW, honesty səhifəsi təsdiqləndi.'),
 (pg_temp.cid('cs50x'), 'cs50x', 'Harvard University', 'CS50x — Introduction to Computer Science', 'https://cs50.harvard.edu/x/',
  'beginner', 'Yoxdur', '11 həftə (Week 0–10)', 'English', 'yes', 'free_certificate',
  'Pulsuz CS50 Certificate səhifəsi var (şərtlər ayrıca səhifədə). edX verified certificate ödənişlidir.',
  'OpenCourseWare; edX (cs50.edx.org)', true, true, null, 'https://cs50.harvard.edu/x/honesty/', '2026-12-15',
  'Pulsuz OCW və həftə sayı təsdiqləndi. Roadmap-da əlavə kurs.'),
 (pg_temp.cid('cs50ai'), 'cs50ai', 'Harvard University', 'CS50''s Introduction to Artificial Intelligence with Python', 'https://cs50.harvard.edu/ai/',
  'intermediate', 'CS50x və ya ən azı 1 il Python təcrübəsi', '7 həftə (Search … Language)', 'English', 'yes', 'paid_verified',
  'edX verified certificate (ödənişli): cs50.edx.org/ai. Pulsuz sertifikat bu səhifədə göstərilməyib.',
  'OpenCourseWare; layihə göndərmək üçün edX hesabı', true, true, 6, 'https://cs50.harvard.edu/ai/honesty/', '2026-12-15',
  'İlkin şərtlər və mühazirə siyahısı təsdiqləndi.'),
 (pg_temp.cid('anthropic-ai-fluency'), 'anthropic-ai-fluency', 'Anthropic Academy', 'AI Fluency: Framework & Foundations', 'https://academy.claude.com/',
  'beginner', 'Yoxdur', '14 dərs, 1 quiz, ~4 saat', 'English', 'yes', 'unknown',
  'Rəsmi səhifədə sertifikat göstərilməyib; üçüncü tərəf mənbələr Skilljar sertifikatından danışır — kursu bitirəndə yoxla.',
  'Skilljar hesabı', true, false, 1, null, '2026-12-15', 'Pulsuz və həcmi academy.claude.com-da təsdiqləndi.'),
 (pg_temp.cid('anthropic-capabilities'), 'anthropic-capabilities', 'Anthropic Academy', 'AI Capabilities and Limitations', 'https://academy.claude.com/',
  'beginner', 'Yoxdur', '13 dərs, 1 quiz, ~3.5 saat', 'English', 'yes', 'unknown', 'Sertifikat rəsmi səhifədə göstərilməyib.',
  'Skilljar hesabı', true, false, 1, null, '2026-12-15', 'Pulsuz və həcmi təsdiqləndi.'),
 (pg_temp.cid('claude-code-in-action'), 'claude-code-in-action', 'Anthropic Academy', 'Claude Code in Action', 'https://anthropic.skilljar.com/claude-code-in-action',
  'beginner', 'Terminal və Git əsasları', '13 bölmə + quiz', 'English', 'unknown', 'unknown', 'Kurs səhifəsində qiymət və sertifikat göstərilməyib (yoxlama 2026-12-15).',
  'Skilljar hesabı', true, true, 2, null, '2026-12-15', 'Kurs səhifəsi və bölmələr təsdiqləndi; pulsuz/sertifikat təsdiqlənmədi.'),
 (pg_temp.cid('anthropic-mcp'), 'anthropic-mcp', 'Anthropic Academy', 'Introduction to Model Context Protocol (MCP)', 'https://anthropic.skilljar.com/introduction-to-model-context-protocol',
  'intermediate', 'Python əsasları', null, 'English', 'unknown', 'unknown', 'Təsdiqlənməyib — kurs səhifəsində yoxla.',
  'Skilljar hesabı', true, true, 3, null, null, 'Link üçüncü tərəf siyahısından; açılış yoxlanmayıb.'),
 (pg_temp.cid('claude-api'), 'claude-api', 'Anthropic Academy', 'Building with the Claude API', 'https://anthropic.skilljar.com/claude-with-the-anthropic-api',
  'intermediate', 'Python, API əsasları', null, 'English', 'unknown', 'unknown', 'Təsdiqlənməyib. Qeyd: kurs API açarı tələb edə bilər — ödənişli API aktivləşdirmə.',
  'Skilljar hesabı', true, true, 3, null, null, 'Link üçüncü tərəf siyahısından; açılış yoxlanmayıb.'),
 (pg_temp.cid('openai-academy'), 'openai-academy', 'OpenAI Academy', 'OpenAI Academy — Apply AI at Work / Build with AI (Codex)', 'https://academy.openai.com/',
  'beginner', 'Yoxdur', null, 'English', 'unknown', 'unknown',
  'Səhifədə qiymət və sertifikat göstərilməyib. "AI Foundations" və "Applied AI Foundations" adları rəsmi səhifədə tapılmadı.',
  'OpenAI hesabı', true, false, 1, null, '2026-12-15', 'Track adları təsdiqləndi.'),
 (pg_temp.cid('ms-genai'), 'ms-genai', 'Microsoft', 'Generative AI for Beginners', 'https://github.com/microsoft/generative-ai-for-beginners',
  'beginner', 'Python və ya TypeScript əsasları, GitHub hesabı', '21 dərs', 'English (tərcümələr var)', 'yes', 'none',
  'Sertifikat göstərilməyib. Kod nümunələri model xidməti tələb edir — yalnız pulsuz variantlarla işlə.',
  'GitHub fork', true, true, 3, null, '2026-12-15', 'MIT lisenziyalı açıq repo; 21 dərs təsdiqləndi.'),
 (pg_temp.cid('ms-agents'), 'ms-agents', 'Microsoft', 'AI Agents for Beginners', 'https://github.com/microsoft/ai-agents-for-beginners',
  'beginner', 'Generative AI for Beginners tövsiyə olunur', '18 dərs', 'English (tərcümələr var)', 'yes', 'none',
  'Sertifikat göstərilməyib. Kodu işlətmək üçün Azure/Foundry hesabı tələb olunur — pulsuz limitdən kənara çıxma.',
  'GitHub fork', true, true, 4, null, '2026-12-15', 'MIT lisenziyalı açıq repo; 18 dərs təsdiqləndi.'),
 (pg_temp.cid('hf-agents'), 'hf-agents', 'Hugging Face', 'AI Agents Course', 'https://huggingface.co/learn/agents-course/en/unit0/introduction',
  'intermediate', 'Əsas Python və LLM bilikləri', 'Hər fəsil ~1 həftə, 3–4 saat/həftə', 'English', 'yes', 'free_certificate',
  'Fundamentals sertifikatı: Unit 1. Completion sertifikatı: Unit 1 + bir use case tapşırığı + final challenge. Son tarix yoxdur. Pulsuz.',
  'Hugging Face hesabı', true, true, 4, null, '2026-12-15', 'Sertifikat şərtləri rəsmi səhifədə təsdiqləndi.'),
 (pg_temp.cid('hf-llm'), 'hf-llm', 'Hugging Face', 'LLM Course', 'https://huggingface.co/learn/llm-course/chapter1/1',
  'intermediate', 'Möhkəm Python; giriş deep learning kursu tövsiyə olunur', '12 fəsil', 'English', 'yes', 'none',
  'Hazırda sertifikat yoxdur (rəsmi səhifə).', 'Hugging Face hesabı (istəyə bağlı)', true, true, 6, null, '2026-12-15', 'Pulsuz və sertifikat yoxdur — təsdiqləndi.'),
 (pg_temp.cid('google-mlcc'), 'google-mlcc', 'Google', 'Machine Learning Crash Course', 'https://developers.google.com/machine-learning/crash-course',
  'beginner', 'Rəsmi "prerequisites" səhifəsinə bax', null, 'English', 'unknown', 'unknown',
  'Səhifədə qiymət və sertifikat göstərilməyib.', 'Qeydiyyatsız', true, true, 5, null, '2026-12-15', 'Modullar təsdiqləndi.'),
 (pg_temp.cid('kaggle-learn'), 'kaggle-learn', 'Kaggle', 'Kaggle Learn — Python, Pandas, Data Viz', 'https://www.kaggle.com/learn',
  'beginner', 'Yoxdur', 'Qısa mikro-kurslar', 'English', 'yes', 'unknown', 'Səhifədə sertifikat göstərilməyib.',
  'Kaggle hesabı', true, true, 5, null, '2026-12-15', '"No-cost courses" təsdiqləndi.'),
 (pg_temp.cid('fastai'), 'fastai', 'fast.ai', 'Practical Deep Learning for Coders (Part 1)', 'https://course.fast.ai/',
  'intermediate', '~1 il kod təcrübəsi (Python), orta məktəb riyaziyyatı', '9 dərs × ~90 dəq', 'English', 'yes', 'none',
  'Sertifikat göstərilməyib.', 'Qeydiyyatsız', true, true, 6, null, '2026-12-15', 'Pulsuz və dərs sayı təsdiqləndi.'),
 (pg_temp.cid('cs336'), 'cs336', 'Stanford University', 'CS336: Language Modeling from Scratch', 'https://cs336.stanford.edu/',
  'advanced', 'Python, PyTorch, calculus, xətti cəbr, ehtimal, ML əsasları', 'Stanford semestri', 'English', 'partial', 'none',
  'Sertifikat yoxdur; mühazirə videoları və tapşırıqlar açıqdır.', 'Qeydiyyatsız (materiallar)', true, true, null, null, '2026-12-15',
  'Səviyyə çox yüksəkdir — 6 aylıq plandan sonra.')
on conflict (slug) where owner_id is null do update set
  institution = excluded.institution, title = excluded.title, official_url = excluded.official_url, level = excluded.level,
  prerequisites = excluded.prerequisites, duration = excluded.duration, course_free = excluded.course_free,
  certificate_type = excluded.certificate_type, certificate_terms = excluded.certificate_terms, roadmap_month = excluded.roadmap_month,
  academic_policy_url = excluded.academic_policy_url, verified_at = excluded.verified_at, verification_note = excluded.verification_note;

-- CS50P: introduction + Week 0–9
insert into public.course_modules (id, course_id, position, title, official_url)
select md5('vaa:module:cs50p:' || w)::uuid, pg_temp.cid('cs50p'), w, 'Week ' || w || ' — ' || t, 'https://cs50.harvard.edu/python/weeks/' || w || '/'
from (values (0,'Functions, Variables'),(1,'Conditionals'),(2,'Loops'),(3,'Exceptions'),(4,'Libraries'),(5,'Unit Tests'),
             (6,'File I/O'),(7,'Regular Expressions'),(8,'Object-Oriented Programming'),(9,'Et Cetera')) v(w, t)
on conflict (course_id, position) do update set title = excluded.title, official_url = excluded.official_url;

insert into public.lessons (id, course_id, module_id, position, title, topic, video_url, youtube_id, notes_url, transcript_url, source_verified_at)
values (md5('vaa:lesson:cs50p:intro')::uuid, pg_temp.cid('cs50p'), null, 0, 'CS50P - Introduction', 'Kursa giriş',
        'https://www.youtube.com/watch?v=OvKCESUCWII', 'OvKCESUCWII', null, null, '2026-12-15')
on conflict (id) do update set title = excluded.title, video_url = excluded.video_url;

insert into public.lessons (id, course_id, module_id, position, title, topic, video_url, youtube_id, notes_url, transcript_url, source_verified_at)
select md5('vaa:lesson:cs50p:' || w)::uuid, pg_temp.cid('cs50p'), md5('vaa:module:cs50p:' || w)::uuid, w + 1,
       'Lecture ' || w || ' — ' || t, t,
       case when w = 0 then 'https://www.youtube.com/watch?v=JP7ITIXGpHk' end,
       case when w = 0 then 'JP7ITIXGpHk' end,
       case when w = 0 then 'https://cs50.harvard.edu/python/notes/0/' end,
       case when w = 0 then 'https://cdn.cs50.net/python/2022/x/lectures/0/lang/en/lecture0.txt' end,
       case when w = 0 then date '2026-12-15' end
from (values (0,'Functions, Variables'),(1,'Conditionals'),(2,'Loops'),(3,'Exceptions'),(4,'Libraries'),(5,'Unit Tests'),
             (6,'File I/O'),(7,'Regular Expressions'),(8,'Object-Oriented Programming'),(9,'Et Cetera')) v(w, t)
on conflict (id) do update set title = excluded.title, topic = excluded.topic;
