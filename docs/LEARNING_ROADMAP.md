# 6 mərhələli təhsil planı — Applied AI / AI Automation Engineer

Hədəf 6 ay, məcburi son tarix deyil. 45% AI (nəzəri və praktiki), 35% proqramlaşdırma (20% əsaslar, 15% kod məşqi), 20% texniki ingilis. 180 dəq: 81/63/36. Bazar istirahət/təkrar. A2 və B1 ardıcıl, hər gün paralel. Sertifikat əldə etmə şərtləri kurs təminatçısına məxsusdur; AI CS50 qiymətləndirilən tapşırıqları həll etmir.

## Ay 1: Python və AI əsasları
CS50P Week 0–3, AI savadlılığı, texniki ingilis A2. Tələsmədən təməl qur.

Kurslar: cs50p, anthropic-ai-fluency, anthropic-capabilities, fcc-english-a2.

- H1: CS50P 0 + AI Fluency
- H2: CS50P 1 + AI Fluency assessment
- H3: CS50P 2 + AI Capabilities
- H4: CS50P 3 + təkrar; hər gün A2

Layihə: P1: Şəxsi CLI köməkçi.
İmtahan: Python əsasları, AI cavabının yoxlanması, EN–AZ terminlər.
Sertifikat hədəfləri: anthropic-ai-fluency, anthropic-capabilities.

## Ay 2: Proqramlaşdırma və AI alətləri
CS50P Week 4–7, Git, HTTP API, test, debugging, Linux terminal. Claude Code 101; A2 paralel.

Kurslar: cs50p, claude-code-101, fcc-english-a2.

- H1: CS50P 4 + HTTP/JSON
- H2: CS50P 5 + Git
- H3: CS50P 6 + Claude Code 101
- H4: CS50P 7 + debugging, təhlükəsiz kod yoxlaması

Layihə: P2: Pulsuz açıq API məlumat aləti, testlər və README.
İmtahan: HTTP, test, Git və debugging.
Sertifikat hədəfləri: claude-code-101.

## Ay 3: SQL, backend, MCP və RAG
CS50P Week 8–9 və müstəqil final, CS50 SQL və HF MCP. SQL sertifikatı üçün lazım gələrsə ayı uzat.

Kurslar: cs50p, cs50sql, hf-mcp, fcc-english-a2.

- H1: CS50P 8 + SQL querying/relating
- H2: CS50P 9 + SQL designing/writing
- H3: HF MCP fundamentals + SQL viewing/optimizing/scaling
- H4: Müstəqil CS50P final + CS50SQL final planı + RAG demo; A2 exam hazır olduqda

Layihə: P3: Mənbəli Mini RAG — lokal sənəd axtarışı və API.
İmtahan: SQL, OOP, MCP, RAG.
Sertifikat hədəfləri: cs50p, cs50sql, hf-mcp, fcc-english-a2.

## Ay 4: Agentlər və avtomatlaşdırma
HF Agents fundamentals, tool calling, memory, eval, təhlükəsizlik. İngilis B1 yalnız A2-dən sonra.

Kurslar: hf-agents, fcc-english-b1.

- H1: HF Agents Unit 1
- H2: Tool calling və lokal test doubles
- H3: Memory, workflow, icazələr
- H4: Evaluation və HF final yalnız pulsuz limitdə; B1 paralel

Layihə: P4: İcazəli tool calling və eval olan avtomatlaşdırma agenti.
İmtahan: Agent arxitekturası, eval, injection müdafiəsi.
Sertifikat hədəfləri: hf-agents.

## Ay 5: Machine Learning və data
Kaggle Python/Pandas/Data Viz, Intro və Intermediate ML. Statistik təməl; B1 paralel.

Kurslar: kaggle-learn, kaggle-intro-ml, kaggle-intermediate-ml, fcc-english-b1.

- H1: Python/Pandas/Data Viz təkrar
- H2: Intro to ML
- H3: Intermediate ML: missing values, pipelines, validation
- H4: Dataset, baseline, metrics və hesabat

Layihə: P5: ML dataset analizi və reproducible model.
İmtahan: Data leakage, validation, ML metrics.
Sertifikat hədəfləri: kaggle-learn, kaggle-intro-ml, kaggle-intermediate-ml.

## Ay 6: Deep Learning və yekun Applied AI
Kaggle Intro to Deep Learning, LLM və embeddings üzrə müstəqil praktika, deployment və B1 exam. HF LLM və CS50AI yalnız əlavə, ilkin şərtlər ödənəndə.

Kurslar: kaggle-deep-learning, fcc-english-b1.

- H1: Kaggle Deep Learning
- H2: Embeddings və LLM anlayışları
- H3: Lokal servis, Docker, GitHub CI, eval
- H4: Yekun portfolio, README, demo və B1 exam hazır olduqda

Layihə: P6: Yekun AI platforması — data, retrieval, eval, test, deployment.
İmtahan: Deep Learning, LLM, deployment, təhlükəsizlik.
Sertifikat hədəfləri: kaggle-deep-learning, fcc-english-b1.

Kataloq yeniləməsi: [catalog_refresh_20261216.sql](catalog_refresh_20261216.sql). Köhnə kurslar və irəliləyiş saxlanır; əlavə resurslar əsas kurs sertifikatı hesab olunmur. Ödənişli API, yeni plan və kredit yoxdur.

## Praktika və keçid şərtləri

### Mərhələ 1

1. Linux terminalında qovluq yarat, fayl yolunu izah et.
2. CLI menyusunda yanlış seçimi sına.
3. Dövr üçün boş siyahı və təkrar giriş nümunəsi qur.
4. Xətanı tut və bir uğursuz çağırışı izah et.

### Mərhələ 2

1. GET sorğusunu JSON sxemi ilə yoxla.
2. Git budağında uğurlu və uğursuz pytest halları yaz.
3. CSV ixracını UTF-8 ilə sına.
4. Timeout və boş cavabı test double ilə təkrarla.

### Mərhələ 3

1. SQLite cədvəlində hissələri və mənbə ID-lərini saxla.
2. Backend üçün REST API qur və giriş tipini yoxla.
3. Lokal embeddings və Vector DB ilə ilk üç nəticəni mətn axtarışı ilə müqayisə et.
4. RAG chatbot üçün sitat və cavabsız sualları sına.

### Mərhələ 4

1. Agent üçün alət siyahısı və icazə sərhədi yaz.
2. İki lokal alətin sxemini yoxla.
3. Təkrar çağırışları dayandır, insan təsdiqi tələb et.
4. Evaluation cədvəlində uğursuzluqları təsnif et.

### Mərhələ 5

1. Sütunları və çatışmayan dəyərləri təsvir et.
2. Train/test bölgüsündən sonra baseline qur.
3. Pipeline və cross-validation nəticələrini müqayisə et.
4. Xəta nümunələrini araşdır və nəticəni təkrar al.

### Mərhələ 6

1. Deep Learning modelində overfitting qrafikini şərh et.
2. Modeli və axtarışı vahid API-yə qoş.
3. Docker, CI, giriş yoxlaması və məxfi məlumatların qorunmasını sına.
4. Demo, xərclər, məhdudiyyətlər və bərpa addımlarını sənədləşdir.

[Buraxılış auditi](FINAL_AUDIT.md) · [Qəbul meyarları, resurslar və müsahibələr](../src/data/practice.ts)
