// What each catalog course really offers. Verified against official pages on 2026-12-15 where possible;
// "unknown" means the official page did not state it. Nothing here is an earned certificate.
export interface CertSeed { course_slug: string; name: string; institution: string; kind: "certificate" | "badge" | "paid_verified" | "course_access_only"; requirements: string }
export const CERT_CATALOG: CertSeed[] = [
  { course_slug: "cs50p", name: "CS50's Introduction to Programming with Python — CS50 Certificate", institution: "Harvard University (CS50)", kind: "certificate", requirements: "Bütün problem set-lər + final project; pulsuz CS50 sertifikatı (edX verified sertifikatı ayrıca, ödənişli)." },
  { course_slug: "cs50ai", name: "CS50's Introduction to AI with Python — CS50 Certificate", institution: "Harvard University (CS50)", kind: "certificate", requirements: "Bütün layihələr; pulsuz CS50 sertifikatı (edX verified ödənişli)." },
  { course_slug: "anthropic-ai-fluency", name: "AI Fluency: Framework & Foundations", institution: "Anthropic Academy", kind: "course_access_only", requirements: "Kurs pulsuzdur; sertifikat şərti rəsmi səhifədə təsdiqlənməyib — tamamlayanda yoxlayın." },
  { course_slug: "claude-code-in-action", name: "Claude Code in Action", institution: "Anthropic Academy", kind: "course_access_only", requirements: "Kurs pulsuzdur; sertifikat şərti təsdiqlənməyib." },
  { course_slug: "hf-agents", name: "Hugging Face Agents Course — Certificate of Completion", institution: "Hugging Face", kind: "certificate", requirements: "Unit 1 (fundamentals) + bir use case + final challenge; pulsuz, son tarix yoxdur." },
  { course_slug: "kaggle-learn", name: "Kaggle Learn course certificates", institution: "Kaggle", kind: "certificate", requirements: "Hər kursun bütün tapşırıqları; pulsuz." },
  { course_slug: "google-mlcc", name: "Machine Learning Crash Course", institution: "Google", kind: "course_access_only", requirements: "Pulsuz kurs; rəsmi sertifikat göstərilməyib." },
  { course_slug: "hf-llm", name: "Hugging Face LLM Course", institution: "Hugging Face", kind: "course_access_only", requirements: "Pulsuz; sertifikat yoxdur (2026-12-15 yoxlanılıb)." },
];
