export interface PortfolioSeed { slug: string; title: string; month: number; goal: string; skills: string[]; milestones: string[] }
export const PORTFOLIO: PortfolioSeed[] = [
  {
    "slug": "p1-cli-assistant",
    "title": "P1 — Şəxsi CLI köməkçi",
    "month": 1,
    "goal": "Python əsasları ilə tapşırıq/qeyd idarə edən terminal proqramı.",
    "skills": [
      "Python",
      "functions",
      "loops",
      "exceptions"
    ],
    "milestones": [
      "Menyu və input",
      "Sessiyada saxlama, fayla yazma isə Week 6-dan sonra",
      "Xəta idarəsi",
      "README + GitHub"
    ]
  },
  {
    "slug": "p2-api-data-tool",
    "title": "P2 — API məlumat aləti",
    "month": 2,
    "goal": "Açıq API-dən məlumat çəkib JSON/CSV-yə yazan, testləri olan skript.",
    "skills": [
      "requests",
      "JSON",
      "pytest",
      "Git"
    ],
    "milestones": [
      "API seçimi (pulsuz, açarsız)",
      "Sorğu + parse",
      "pytest testləri",
      "GitHub repo + README"
    ]
  },
  {
    "slug": "p3-mini-rag",
    "title": "P3 — Mini RAG sual-cavab",
    "month": 3,
    "goal": "Öz konspektlərim üzərində axtarış edib cavab mənbəsini göstərən sadə sistem.",
    "skills": [
      "Python",
      "FastAPI",
      "SQLite FTS",
      "Embeddings",
      "Qdrant local",
      "RAG"
    ],
    "milestones": [
      "Sənədləri bölmək (chunking)",
      "FTS/axtarış",
      "Mənbə sitatı",
      "Qiymətləndirmə sualları"
    ]
  },
  {
    "slug": "p4-automation-agent",
    "title": "P4 — Avtomatlaşdırma agenti",
    "month": 4,
    "goal": "Tool calling ilə gündəlik işi avtomatlaşdıran agent (pulsuz alətlər).",
    "skills": [
      "Python",
      "MCP",
      "JSON Schema",
      "pytest",
      "Evaluation"
    ],
    "milestones": [
      "Tool siyahısı",
      "Agent loop",
      "Eval ssenariləri",
      "Demo video"
    ]
  },
  {
    "slug": "p5-ml-baseline",
    "title": "P5 — ML model və data analizi",
    "month": 5,
    "goal": "Açıq dataset üzərində təkrarlana bilən baseline, validation və hesabat.",
    "skills": [
      "Pandas",
      "scikit-learn",
      "validation",
      "metrics"
    ],
    "milestones": [
      "Dataset və lisenziya",
      "Train/test split və baseline",
      "Data leakage və metrics yoxlaması",
      "README, nəticə və GitHub"
    ]
  },
  {
    "slug": "p5-portfolio-ai",
    "title": "P6 — Applied AI platforması",
    "month": 6,
    "goal": "ML/LLM biliklərini birləşdirən yekun layihə: data → model/LLM → eval → demo.",
    "skills": [
      "Pandas",
      "ML",
      "embeddings",
      "LLM eval",
      "Docker",
      "REST API",
      "CI",
      "Security"
    ],
    "milestones": [
      "Problem və dataset",
      "Baseline",
      "LLM/embedding hissəsi",
      "Eval hesabatı",
      "Docker/lokal deployment və CI",
      "Portfolio səhifəsi"
    ]
  }
];
