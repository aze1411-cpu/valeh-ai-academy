// 6-month Applied AI / AI Automation Engineer roadmap. Course slugs refer to the catalog seeded in the database.
export interface RoadmapMonth {
  month: number; title: string; goal: string; courses: string[]; topics: string[]; weekly: string[];
  project: string; exam: string; assessment: string[]; certificates: string[];
}
export const ROADMAP: RoadmapMonth[] = [
  {
    month: 1, title: "Əsaslar: Python + AI savadlılığı", goal: "Python-un ilk 4 həftəsi (Week 0–3), AI-nin imkan və məhdudiyyətləri, texniki ingilis dilinin bazası.",
    courses: ["cs50p", "anthropic-ai-fluency", "anthropic-capabilities", "openai-academy"],
    topics: ["Functions, Variables", "Conditionals", "Loops", "Exceptions", "AI Fluency (4D)", "LLM capabilities & limitations", "Prompt basics", "Technical English: 150 terms"],
    weekly: ["H1: CS50P Week 0 + AI Fluency 1–4", "H2: CS50P Week 1 + AI Fluency 5–10", "H3: CS50P Week 2 + Capabilities & Limitations", "H4: CS50P Week 3 + OpenAI Academy (Build with AI) + təkrar"],
    project: "P1: Şəxsi CLI köməkçi (Python, input/output, şərtlər, dövrlər)",
    exam: "Ay 1 imtahanı: Python əsasları (functions, conditionals, loops, exceptions) + 40 texniki termin",
    assessment: ["Funksiya yazıb izah edə bilirəm", "try/except istifadə edirəm", "AI cavabını yoxlamağı bilirəm", "150 terminin 70%-i"],
    certificates: ["anthropic-ai-fluency"],
  },
  {
    month: 2, title: "Python dərinləşmə + Claude Code + Git", goal: "CS50P Week 4–7, Claude Code ilə işləmək, Git/GitHub, JSON, API, debugging.",
    courses: ["cs50p", "claude-code-in-action", "claude-api"],
    topics: ["Libraries, APIs (requests)", "Unit tests (pytest)", "File I/O, CSV", "Regular expressions", "Git & GitHub flow", "JSON", "HTTP API", "Debugging"],
    weekly: ["H1: CS50P Week 4 (Libraries) + JSON/API", "H2: CS50P Week 5 (Unit Tests) + Git əsasları", "H3: CS50P Week 6 (File I/O) + Claude Code in Action", "H4: CS50P Week 7 (Regex) + debugging məşqləri"],
    project: "P2: API-dən məlumat çəkib CSV/JSON-a yazan skript (testlərlə)",
    exam: "Ay 2 imtahanı: libraries, tests, file I/O, regex, Git",
    assessment: ["pytest ilə test yazıram", "API sorğusu göndərib JSON emal edirəm", "Git branch/commit/PR bilirəm"],
    certificates: ["claude-code-in-action"],
  },
  {
    month: 3, title: "OOP, final layihə, MCP, SQL, Supabase, RAG", goal: "CS50P Week 8–9 və final project, Generative AI əsasları, MCP, SQL, Supabase, n8n, RAG anlayışı.",
    courses: ["cs50p", "ms-genai", "anthropic-mcp", "claude-api"],
    topics: ["OOP (classes)", "Et Cetera", "CS50P final project", "Prompt engineering", "MCP servers/clients", "SQL əsasları", "Supabase (Postgres, RLS)", "n8n workflow", "RAG: chunking, retrieval"],
    weekly: ["H1: CS50P Week 8 (OOP) + MS GenAI 1–5", "H2: CS50P Week 9 + SQL + Supabase", "H3: MCP kursu + n8n bir workflow", "H4: CS50P final project (öz işiniz) + RAG anlayışı"],
    project: "P3: Sadə RAG sual-cavab (lokal sənədlər, açar söz/FTS axtarışı)",
    exam: "Ay 3 imtahanı: OOP, SQL, MCP anlayışları, RAG",
    assessment: ["Class yazıram", "SELECT/JOIN yazıram", "MCP nədir izah edirəm", "RAG axınını çəkirəm"],
    certificates: ["cs50p"],
  },
  {
    month: 4, title: "AI agentləri və avtomatlaşdırma", goal: "Agentic AI, tool calling, multi-agent, memory, evaluation, workflow automation.",
    courses: ["hf-agents", "ms-agents", "claude-api"],
    topics: ["Agent nədir", "Tool calling", "ReAct", "Multi-agent", "Agent memory", "Evaluation", "Workflow automation"],
    weekly: ["H1: HF Agents Unit 1 + MS Agents 1–4", "H2: Tool calling məşqləri", "H3: Multi-agent + memory", "H4: Evaluation + HF Agents final challenge"],
    project: "P4: Tool calling istifadə edən avtomatlaşdırma agenti (pulsuz/lokal)",
    exam: "Ay 4 imtahanı: agent arxitekturası, tool calling, eval",
    assessment: ["Tool calling axınını qururam", "Agent üçün eval yazıram"],
    certificates: ["hf-agents"],
  },
  {
    month: 5, title: "Machine Learning əsasları", goal: "Google MLCC, NumPy, Pandas, statistika, ehtimal, xətti cəbr, model training və evaluation.",
    courses: ["google-mlcc", "kaggle-learn"],
    topics: ["Linear regression", "Logistic regression", "Classification metrics", "NumPy", "Pandas", "Statistics & probability", "Linear algebra basics", "Train/validation/test", "Overfitting"],
    weekly: ["H1: MLCC Linear/Logistic regression + NumPy", "H2: Pandas + Kaggle Learn", "H3: Statistika/ehtimal + metrics", "H4: Kiçik model train + evaluation"],
    project: "P5 (1-ci hissə): Dataset üzərində sadə model + hesabat",
    exam: "Ay 5 imtahanı: ML əsasları, metrics, Pandas",
    assessment: ["Pandas ilə məlumat təmizləyirəm", "precision/recall izah edirəm"],
    certificates: ["kaggle-learn"],
  },
  {
    month: 6, title: "Dərin öyrənmə və LLM-lər", goal: "CS50 AI, Hugging Face LLM, fast.ai: neural networks, Transformers, tokenization, embeddings, fine-tuning, LLM evaluation.",
    courses: ["cs50ai", "hf-llm", "fastai"],
    topics: ["Neural networks", "Transformers", "Tokenization", "Embeddings", "Fine-tuning", "LLM evaluation"],
    weekly: ["H1: CS50 AI (search, knowledge) + fast.ai 1", "H2: HF LLM: Transformers, tokenizers", "H3: Embeddings + fine-tuning anlayışı", "H4: LLM eval + portfolio yekunu"],
    project: "P5 (yekun): Portfolio — AI avtomatlaşdırma layihəsi + README + demo",
    exam: "Ay 6 imtahanı: NN, Transformers, embeddings, eval",
    assessment: ["Transformer-in əsas hissələrini izah edirəm", "Embedding ilə axtarışı izah edirəm"],
    certificates: ["cs50ai"],
  },
];
