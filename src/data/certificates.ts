// Core certificate targets only; planned goals are not earned credentials.
export interface CertSeed { course_slug: string; name: string; institution: string; kind: "certificate" | "badge" | "paid_verified" | "course_access_only"; requirements: string }
export const CERT_CATALOG: CertSeed[] = [
  {
    "course_slug": "cs50p",
    "name": "CS50's Introduction to Programming with Python — CS50 Certificate",
    "institution": "Harvard University (CS50)",
    "kind": "certificate",
    "requirements": "Bütün problem set-lər və final layihəsi üzrə rəsmi tələblər; pulsuz CS50, edX ödənişli variant məcburi deyil."
  },
  {
    "course_slug": "anthropic-ai-fluency",
    "name": "AI Fluency: Framework & Foundations",
    "institution": "Anthropic Academy",
    "kind": "certificate",
    "requirements": "Rəsmi final assessment; completion certificate."
  },
  {
    "course_slug": "anthropic-capabilities",
    "name": "AI Capabilities and Limitations",
    "institution": "Anthropic Academy",
    "kind": "certificate",
    "requirements": "Rəsmi kursu və qiymətləndirməni tamamla."
  },
  {
    "course_slug": "claude-code-101",
    "name": "Claude Code 101",
    "institution": "Anthropic Academy",
    "kind": "certificate",
    "requirements": "Rəsmi kursu tamamla; ödənişli API istifadə etmə."
  },
  {
    "course_slug": "cs50sql",
    "name": "CS50 SQL — CS50 Certificate",
    "institution": "Harvard University (CS50)",
    "kind": "certificate",
    "requirements": "Rəsmi problem set-lər və final layihəsi; pulsuz CS50 sertifikatı."
  },
  {
    "course_slug": "hf-mcp",
    "name": "MCP Course — Fundamentals",
    "institution": "Hugging Face",
    "kind": "certificate",
    "requirements": "Unit 1 sertifikat imtahanı; full completion ayrıca şərtlidir."
  },
  {
    "course_slug": "hf-agents",
    "name": "Hugging Face Agents Course — Fundamentals",
    "institution": "Hugging Face",
    "kind": "certificate",
    "requirements": "Unit 1; tam completion sertifikatı yalnız digər rəsmi tələblər və pulsuz resurslar yetdikdə."
  },
  {
    "course_slug": "kaggle-learn",
    "name": "Kaggle · Python",
    "institution": "Kaggle",
    "kind": "certificate",
    "requirements": "Python məşqlərini bitir və həmin kursun ayrıca sertifikatını yoxla."
  },
  {
    "course_slug": "kaggle-learn",
    "name": "Kaggle · Pandas",
    "institution": "Kaggle",
    "kind": "certificate",
    "requirements": "Pandas məşqlərini bitir və həmin kursun ayrıca sertifikatını yoxla."
  },
  {
    "course_slug": "kaggle-learn",
    "name": "Kaggle · Data Visualization",
    "institution": "Kaggle",
    "kind": "certificate",
    "requirements": "Data Visualization məşqlərini bitir və həmin kursun ayrıca sertifikatını yoxla."
  },
  {
    "course_slug": "kaggle-intro-ml",
    "name": "Intro to Machine Learning",
    "institution": "Kaggle",
    "kind": "certificate",
    "requirements": "Rəsmi mikro-kursun məşqlərini tamamla."
  },
  {
    "course_slug": "kaggle-intermediate-ml",
    "name": "Intermediate Machine Learning",
    "institution": "Kaggle",
    "kind": "certificate",
    "requirements": "Rəsmi mikro-kursun məşqlərini tamamla."
  },
  {
    "course_slug": "kaggle-deep-learning",
    "name": "Intro to Deep Learning",
    "institution": "Kaggle",
    "kind": "certificate",
    "requirements": "Rəsmi mikro-kursun məşqlərini tamamla."
  },
  {
    "course_slug": "fcc-english-a2",
    "name": "A2 English for Developers",
    "institution": "freeCodeCamp",
    "kind": "certificate",
    "requirements": "Kurs və sertifikasiya imtahanı; hazır olduqda."
  },
  {
    "course_slug": "fcc-english-b1",
    "name": "B1 English for Developers",
    "institution": "freeCodeCamp",
    "kind": "certificate",
    "requirements": "A2-dən sonra; rəsmi imtahan; beta statusunu nəzərə al."
  }
];
