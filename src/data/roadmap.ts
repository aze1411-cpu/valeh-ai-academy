// 6-month Applied AI / AI Automation Engineer roadmap. Course slugs refer to the catalog seeded in the database.
export interface RoadmapMonth {
  month: number; title: string; goal: string; courses: string[]; topics: string[]; weekly: string[];
  project: string; exam: string; assessment: string[]; certificates: string[];
}
export const ROADMAP: RoadmapMonth[] = [
  {
    "month": 1,
    "title": "Python və AI əsasları",
    "goal": "CS50P Week 0–3, AI savadlılığı, texniki ingilis A2. Tələsmədən təməl qur.",
    "courses": [
      "cs50p",
      "anthropic-ai-fluency",
      "anthropic-capabilities",
      "fcc-english-a2"
    ],
    "topics": [
      "Functions, variables, conditions, loops",
      "Exceptions",
      "AI Fluency 4D",
      "Prompting, verification",
      "Technical English A2"
    ],
    "weekly": [
      "H1: CS50P 0 + AI Fluency",
      "H2: CS50P 1 + AI Fluency assessment",
      "H3: CS50P 2 + AI Capabilities",
      "H4: CS50P 3 + təkrar; hər gün A2"
    ],
    "project": "P1: Şəxsi CLI köməkçi",
    "exam": "Python əsasları, AI cavabının yoxlanması, EN–AZ terminlər",
    "assessment": [
      "Sıfırdan funksiya və dövr yazıram",
      "AI cavabını mənbə ilə yoxlayıram",
      "Sadə texniki mətni izah edirəm"
    ],
    "certificates": [
      "anthropic-ai-fluency",
      "anthropic-capabilities"
    ]
  },
  {
    "month": 2,
    "title": "Proqramlaşdırma və AI alətləri",
    "goal": "CS50P Week 4–7, Git, HTTP API, test, debugging, Linux terminal. Claude Code 101; A2 paralel.",
    "courses": [
      "cs50p",
      "claude-code-101",
      "fcc-english-a2"
    ],
    "topics": [
      "Libraries, pytest, JSON/CSV, regex",
      "Git branch/PR",
      "Linux terminal",
      "HTTP REST API",
      "AI-assisted development"
    ],
    "weekly": [
      "H1: CS50P 4 + HTTP/JSON",
      "H2: CS50P 5 + Git",
      "H3: CS50P 6 + Claude Code 101",
      "H4: CS50P 7 + debugging, təhlükəsiz kod yoxlaması"
    ],
    "project": "P2: Pulsuz açıq API məlumat aləti, testlər və README",
    "exam": "HTTP, test, Git və debugging",
    "assessment": [
      "API cavabını emal edirəm",
      "Test yazıram və Git PR yoxlayıram",
      "AI kodunu izah edib təhlükəsizlik səhvlərini tapıram"
    ],
    "certificates": [
      "claude-code-101"
    ]
  },
  {
    "month": 3,
    "title": "SQL, backend, MCP və RAG",
    "goal": "CS50P Week 8–9 və müstəqil final, CS50 SQL və HF MCP. SQL sertifikatı üçün lazım gələrsə ayı uzat.",
    "courses": [
      "cs50p",
      "cs50sql",
      "hf-mcp",
      "fcc-english-a2"
    ],
    "topics": [
      "OOP",
      "SQL SELECT/JOIN",
      "PostgreSQL, RLS",
      "MCP",
      "REST backend",
      "RAG, chunking, retrieval, citations"
    ],
    "weekly": [
      "H1: CS50P 8 + SQL querying/relating",
      "H2: CS50P 9 + SQL designing/writing",
      "H3: HF MCP fundamentals + SQL viewing/optimizing/scaling",
      "H4: Müstəqil CS50P final + CS50SQL final planı + RAG demo; A2 exam hazır olduqda"
    ],
    "project": "P3: Mənbəli Mini RAG — lokal sənəd axtarışı və API",
    "exam": "SQL, OOP, MCP, RAG",
    "assessment": [
      "SELECT və JOIN yazıram",
      "Tool/data sərhədini izah edirəm",
      "Mənbəli axtarışa test yazıram"
    ],
    "certificates": [
      "cs50p",
      "cs50sql",
      "hf-mcp",
      "fcc-english-a2"
    ]
  },
  {
    "month": 4,
    "title": "Agentlər və avtomatlaşdırma",
    "goal": "HF Agents fundamentals, tool calling, memory, eval, təhlükəsizlik. İngilis B1 yalnız A2-dən sonra.",
    "courses": [
      "hf-agents",
      "fcc-english-b1"
    ],
    "topics": [
      "Agent loop",
      "Tool calling",
      "ReAct",
      "Multi-agent",
      "n8n/local workflows",
      "Prompt injection",
      "Human approval"
    ],
    "weekly": [
      "H1: HF Agents Unit 1",
      "H2: Tool calling və lokal test doubles",
      "H3: Memory, workflow, icazələr",
      "H4: Evaluation və HF final yalnız pulsuz limitdə; B1 paralel"
    ],
    "project": "P4: İcazəli tool calling və eval olan avtomatlaşdırma agenti",
    "exam": "Agent arxitekturası, eval, injection müdafiəsi",
    "assessment": [
      "Agentin alət seçimlərini izah edirəm",
      "İcazə sərhədləri və təhlükəsizlik testləri qururam"
    ],
    "certificates": [
      "hf-agents"
    ]
  },
  {
    "month": 5,
    "title": "Machine Learning və data",
    "goal": "Kaggle Python/Pandas/Data Viz, Intro və Intermediate ML. Statistik təməl; B1 paralel.",
    "courses": [
      "kaggle-learn",
      "kaggle-intro-ml",
      "kaggle-intermediate-ml",
      "fcc-english-b1"
    ],
    "topics": [
      "Pandas",
      "Data visualization",
      "Regression, classification",
      "Validation",
      "Cross-validation",
      "Data leakage",
      "Metrics"
    ],
    "weekly": [
      "H1: Python/Pandas/Data Viz təkrar",
      "H2: Intro to ML",
      "H3: Intermediate ML: missing values, pipelines, validation",
      "H4: Dataset, baseline, metrics və hesabat"
    ],
    "project": "P5: ML dataset analizi və reproducible model",
    "exam": "Data leakage, validation, ML metrics",
    "assessment": [
      "Train/test ayırıram",
      "Model nəticələrini müqayisə edirəm",
      "Metrikləri düzgün izah edirəm"
    ],
    "certificates": [
      "kaggle-learn",
      "kaggle-intro-ml",
      "kaggle-intermediate-ml"
    ]
  },
  {
    "month": 6,
    "title": "Deep Learning və yekun Applied AI",
    "goal": "Kaggle Intro to Deep Learning, LLM və embeddings üzrə müstəqil praktika, deployment və B1 exam. HF LLM və CS50AI yalnız əlavə, ilkin şərtlər ödənəndə.",
    "courses": [
      "kaggle-deep-learning",
      "fcc-english-b1"
    ],
    "topics": [
      "Neural networks",
      "Embeddings",
      "Transformer concepts",
      "RAG evaluation",
      "Docker/local deployment",
      "CI/CD",
      "Security and monitoring"
    ],
    "weekly": [
      "H1: Kaggle Deep Learning",
      "H2: Embeddings və LLM anlayışları",
      "H3: Lokal servis, Docker, GitHub CI, eval",
      "H4: Yekun portfolio, README, demo və B1 exam hazır olduqda"
    ],
    "project": "P6: Yekun AI platforması — data, retrieval, eval, test, deployment",
    "exam": "Deep Learning, LLM, deployment, təhlükəsizlik",
    "assessment": [
      "Model məhdudiyyətlərini izah edirəm",
      "API və eval testləri işləyir",
      "Demo və sənədləşməni müstəqil təqdim edirəm"
    ],
    "certificates": [
      "kaggle-deep-learning",
      "fcc-english-b1"
    ]
  }
];
