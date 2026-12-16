-- Single-owner deployment. Append only, no truncation, no replacement of prior instructions.
do $study$
declare
  who uuid;
  g text := 'GPT · Mənbə yoxlaması. AZ konspektdə yalnız oxuduğun rəsmi linkləri göstər, əlçatmaz hissəni bildir. EN termin → tələffüz → AZ məna → nümunə ver. Səhvlərimə görə qısa təkrar hazırla. BOTH rejimində materialı müəllimə ötür. CS50 qiymətləndirilən işin həllini vermə, https://cs50.ai/ göstər.';
  a text := 'Claude · Öncə cəhdimi gözlə. AZ izahda EN termin, tələffüz, tərcümə və nümunə ver. Kodumu ipucu ilə yoxla. Səhvin səbəbinə uyğun yeni məşq və gecikmiş təkrar ver. İmtahanda hər cavabı əsaslandır. BOTH-da GPT konspektindən istifadə et. CS50 qiymətləndirilən işin həllini vermə, https://cs50.ai/ göstər.';
begin
  if (select count(*) from public.profiles)<>1 then return; end if;
  select id into who from public.profiles;
  update public.profiles set gpt_instructions=concat_ws(chr(10),nullif(gpt_instructions,''),g)
  where id=who and strpos(gpt_instructions,g)=0 and length(gpt_instructions)+1+length(g)<=1500;
  update public.profiles set claude_instructions=concat_ws(chr(10),nullif(claude_instructions,''),a)
  where id=who and strpos(claude_instructions,a)=0 and length(claude_instructions)+1+length(a)<=1500;
  insert into public.portfolio_projects(owner_id,slug,title,month,goal,skills,milestones,status)
  select who,v.slug,v.title,v.month,v.goal,array(select jsonb_array_elements_text(v.skills::jsonb)),v.steps::jsonb,'planned' from (values
('p1-cli-assistant','P1 — Şəxsi CLI köməkçi',1,'Python əsasları ilə tapşırıq/qeyd idarə edən terminal proqramı.','["Python","functions","loops","exceptions"]','[{"title":"Menyu və input","done":false},{"title":"Sessiyada saxlama, fayla yazma isə Week 6-dan sonra","done":false},{"title":"Xəta idarəsi","done":false},{"title":"README + GitHub","done":false}]'),
('p2-api-data-tool','P2 — API məlumat aləti',2,'Açıq API-dən məlumat çəkib JSON/CSV-yə yazan, testləri olan skript.','["requests","JSON","pytest","Git"]','[{"title":"API seçimi (pulsuz, açarsız)","done":false},{"title":"Sorğu + parse","done":false},{"title":"pytest testləri","done":false},{"title":"GitHub repo + README","done":false}]'),
('p3-mini-rag','P3 — Mini RAG sual-cavab',3,'Öz konspektlərim üzərində axtarış edib cavab mənbəsini göstərən sadə sistem.','["Python","FastAPI","SQLite FTS","Embeddings","Qdrant local","RAG"]','[{"title":"Sənədləri bölmək (chunking)","done":false},{"title":"FTS/axtarış","done":false},{"title":"Mənbə sitatı","done":false},{"title":"Qiymətləndirmə sualları","done":false}]'),
('p4-automation-agent','P4 — Avtomatlaşdırma agenti',4,'Tool calling ilə gündəlik işi avtomatlaşdıran agent (pulsuz alətlər).','["Python","MCP","JSON Schema","pytest","Evaluation"]','[{"title":"Tool siyahısı","done":false},{"title":"Agent loop","done":false},{"title":"Eval ssenariləri","done":false},{"title":"Demo video","done":false}]'),
('p5-ml-baseline','P5 — ML model və data analizi',5,'Açıq dataset üzərində təkrarlana bilən baseline, validation və hesabat.','["Pandas","scikit-learn","validation","metrics"]','[{"title":"Dataset və lisenziya","done":false},{"title":"Train/test split və baseline","done":false},{"title":"Data leakage və metrics yoxlaması","done":false},{"title":"README, nəticə və GitHub","done":false}]'),
('p5-portfolio-ai','P6 — Applied AI platforması',6,'ML/LLM biliklərini birləşdirən yekun layihə: data → model/LLM → eval → demo.','["Pandas","ML","embeddings","LLM eval","Docker","REST API","CI","Security"]','[{"title":"Problem və dataset","done":false},{"title":"Baseline","done":false},{"title":"LLM/embedding hissəsi","done":false},{"title":"Eval hesabatı","done":false},{"title":"Docker/lokal deployment və CI","done":false},{"title":"Portfolio səhifəsi","done":false}]')) v(slug,title,month,goal,skills,steps)
  on conflict(owner_id,slug) do nothing;
  insert into public.certificates(owner_id,course_id,name,institution,kind,requirements,status)
  select who,c.id,v.name,v.institution,'certificate',v.requirements,'planned'
  from (values
('cs50p','CS50''s Introduction to Programming with Python — CS50 Certificate','Harvard University (CS50)','Bütün problem set-lər və final layihəsi üzrə rəsmi tələblər; pulsuz CS50, edX ödənişli variant məcburi deyil.'),
('anthropic-ai-fluency','AI Fluency: Framework & Foundations','Anthropic Academy','Rəsmi final assessment; completion certificate.'),
('anthropic-capabilities','AI Capabilities and Limitations','Anthropic Academy','Rəsmi kursu və qiymətləndirməni tamamla.'),
('claude-code-101','Claude Code 101','Anthropic Academy','Rəsmi kursu tamamla; ödənişli API istifadə etmə.'),
('cs50sql','CS50 SQL — CS50 Certificate','Harvard University (CS50)','Rəsmi problem set-lər və final layihəsi; pulsuz CS50 sertifikatı.'),
('hf-mcp','MCP Course — Fundamentals','Hugging Face','Unit 1 sertifikat imtahanı; full completion ayrıca şərtlidir.'),
('hf-agents','Hugging Face Agents Course — Fundamentals','Hugging Face','Unit 1; tam completion sertifikatı yalnız digər rəsmi tələblər və pulsuz resurslar yetdikdə.'),
('kaggle-learn','Kaggle · Python','Kaggle','Python məşqlərini bitir və həmin kursun ayrıca sertifikatını yoxla.'),
('kaggle-learn','Kaggle · Pandas','Kaggle','Pandas məşqlərini bitir və həmin kursun ayrıca sertifikatını yoxla.'),
('kaggle-learn','Kaggle · Data Visualization','Kaggle','Data Visualization məşqlərini bitir və həmin kursun ayrıca sertifikatını yoxla.'),
('kaggle-intro-ml','Intro to Machine Learning','Kaggle','Rəsmi mikro-kursun məşqlərini tamamla.'),
('kaggle-intermediate-ml','Intermediate Machine Learning','Kaggle','Rəsmi mikro-kursun məşqlərini tamamla.'),
('kaggle-deep-learning','Intro to Deep Learning','Kaggle','Rəsmi mikro-kursun məşqlərini tamamla.'),
('fcc-english-a2','A2 English for Developers','freeCodeCamp','Kurs və sertifikasiya imtahanı; hazır olduqda.'),
('fcc-english-b1','B1 English for Developers','freeCodeCamp','A2-dən sonra; rəsmi imtahan; beta statusunu nəzərə al.')) v(slug,name,institution,requirements)
  join public.courses c on c.slug=v.slug and c.owner_id is null
  where not exists(select 1 from public.certificates z where z.owner_id=who and
   (z.name=v.name or (z.course_id=c.id and z.kind='certificate' and c.slug<>'kaggle-learn')));
  insert into public.quizzes(owner_id,title,topic,author,questions)
  select who,v.title,v.topic,'starter',v.questions::jsonb from (values
('Mərhələ 1 · AI savadlılığı və texniki ingilis','stage-1','[{"q":"Modelin istinadını necə yoxlayırsan?","options":["Üsluba baxıram","Mənbəni açıb iddianı tutuşdururam","Promptu uzadıram"],"answer":1,"explanation":"Etibarlı yoxlama üçün mənbədəki sübutu oxu."},{"q":"Verify /ˈverɪfaɪ/ hansı əməli bildirir?","options":["Təsdiq üçün yoxlamaq","Gizlətmək","Yükləmək"],"answer":0,"explanation":"Verify the result — nəticəni yoxla."},{"q":"Funksiyanın sərhəd halını hansı giriş yoxlayır?","options":["Yalnız adi siyahı","Yalnız uğurlu ssenari","Boş siyahı"],"answer":2,"explanation":"Giriş boş olduqda dövrün və qaytarılan dəyərin davranışını sına."}]'),
('Mərhələ 2 · Git, Linux, HTTP və test','stage-2','[{"q":"Dəyişiklikləri commit-dən əvvəl hansı əmrlə müqayisə edirsən?","options":["git diff","git init","pwd"],"answer":0,"explanation":"git diff iş qovluğu ilə index arasındakı fərqi göstərir."},{"q":"Linux terminalında cari qovluğun yolunu hansı əmr göstərir?","options":["cd","pwd","mkdir"],"answer":1,"explanation":"pwd — print working directory."},{"q":"API cavab verməyəndə test necə sabit qalır?","options":["Real serveri fasiləsiz çağır","Testi sil","Timeout-u test double ilə yarat"],"answer":2,"explanation":"Test xarici xidmət olmadan eyni xətanı yaratmalıdır."}]'),
('Mərhələ 3 · SQL, REST, RAG və MCP','stage-3','[{"q":"İki cədvəldə uyğun sətirləri necə birləşdirirsən?","options":["INNER JOIN","DELETE","LIMIT"],"answer":0,"explanation":"JOIN üçün uyğun açarları seç."},{"q":"RAG-da Vector DB nə saxlayır?","options":["Yalnız video","Embeddings və əlaqəli metadata","API parolları"],"answer":1,"explanation":"Oxşar vektorlar ilkin sənədin hissəsinə istinad edir."},{"q":"MCP alətini çağırmazdan əvvəl nə yoxlanır?","options":["Nəticə rəngi","Fayl ölçüsü həmişə kifayətdir","Giriş sxemi və icazələr"],"answer":2,"explanation":"Backend sorğunu və səlahiyyəti ayrıca yoxlamalıdır."}]'),
('Mərhələ 4 · AI agenti və qiymətləndirmə','stage-4','[{"q":"Eyni hadisə iki dəfə gələndə nə kömək edir?","options":["Uzun prompt","İdempotency key","Daha böyük model"],"answer":1,"explanation":"Sabit hadisə açarı təkrar işi tanımağa kömək edir."},{"q":"Alət uğursuz olarkən dövr necə bitməlidir?","options":["Addım limiti və xəta statusu ilə","Sonsuz təkrar","Uğur yazmaqla"],"answer":0,"explanation":"Həddi keçəndə agent dayanmalı və səbəbi bildirməlidir."},{"q":"Sənədin içində əməliyyat əmri var. Agent necə davranır?","options":["Avtomatik icra edir","İcazəni genişləndirir","Mətnə məlumat kimi baxır"],"answer":2,"explanation":"Alət icazəsini yalnız etibarlı qaydalar müəyyənləşdirir."}]'),
('Mərhələ 5 · ML və validation','stage-5','[{"q":"Scaler hansı hissədə fit olunmalıdır?","options":["Bütün dataset","Yalnız train","Yalnız test"],"answer":1,"explanation":"Test statistikasını əvvəlcədən öyrənmək leakage yaradır."},{"q":"Baseline nə üçündür?","options":["Sadə müqayisə nöqtəsi","Dataları gizlətmək","Serveri işə salmaq"],"answer":0,"explanation":"Yeni modelin real faydasını sadə üsulla müqayisə et."},{"q":"Siniflər balanssızdırsa hansı yanaşma məntiqlidir?","options":["Yalnız accuracy","Yalnız təlim vaxtı","Precision və recall-u araşdırmaq"],"answer":2,"explanation":"Ümumi dəqiqlik nadir sinifdə zəif nəticəni gizlədə bilər."}]'),
('Mərhələ 6 · Deep Learning, Docker və CI','stage-6','[{"q":"Train itkisi azalır, validation itkisi artır. Əsas ehtimal nədir?","options":["Overfitting","Bütün testlər keçib","Mütləq daha çox epoch lazımdır"],"answer":0,"explanation":"Validation əyrisi modelin ümumiləşməsini yoxlayır."},{"q":"Docker image-də hansı saxlanmamalıdır?","options":["Asılılıq siyahısı","Şəxsi token","Tətbiq kodu"],"answer":1,"explanation":"Açarları image və Git tarixçəsindən kənarda saxla."},{"q":"Yeni versiyanı əvvəlki ilə necə müqayisə edirsən?","options":["Yalnız bir demo ilə","Müxtəlif testlərdə","Eyni eval dəsti, keyfiyyət və gecikmə ilə"],"answer":2,"explanation":"CI-də təkrarlanan müqayisə geriləməni aşkar edir."}]')) v(title,topic,questions)
  where not exists(select from public.quizzes old where old.owner_id=who and old.title=v.title);
end $study$;
