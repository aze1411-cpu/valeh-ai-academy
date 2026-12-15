// AUTO routing: picks the agent by the nature of the task (cheap keyword classifier, no model call).
import {learningSource} from "./youtube";
export type Mode = "AUTO" | "GPT" | "CLAUDE" | "BOTH";
export type AgentId = "claude" | "gpt";

export interface Route {
  agents: AgentId[];
  reason: string;
  roleHints: Partial<Record<AgentId, string>>;
}

const GPT_RULES: Array<[RegExp, string]> = [
  [/(sertifikat|certificate|badge|nişan)/i, "certificates"],
  [/(arasdir|arasdr|arashdir|araşdır|research|axtar|tap\b|find sources|mənbə|source)/i, "research"],
  [/(konspekt|lecture notes|qeydlər hazırla|xülasə et|summar)/i, "notes_az"],
  [/(tercume|tercuma|tərcümə|translate|ingiliscəyə|azərbaycancaya)/i, "translation"],
  [/(pdf|sənəd|document|hesabat hazırla)/i, "documents"],
  [/(plan|roadmap|cədvəl|schedule|təhsil planı)/i, "planning"],
  [/(statistika|statistics|irəliləyiş|progress report)/i, "stats_review"],
  [/(youtube\.com|youtu\.be|video haqqında|playlist)/i, "video_sources"],
  [/(kurs (tap|seç|müqayisə)|course (search|compare)|hansı kurs)/i, "research"],
];

const CLAUDE_RULES: Array<[RegExp, string]> = [
  [/(izah ele|oyret|oyrad|izah et|explain|başa sal|niyə|why|necə işləyir|how does)/i, "tutor"],
  [/(kod|code|python|funksiya|function|loop|dövr|class|sinif|def |print\()/i, "code"],
  [/(məşq|exercise|practice|tapşırıq ver)/i, "practice"],
  [/(sual ver|quiz|test et|imtahan|exam|yoxla məni)/i, "exam_simulation"],
  [/(səhv|error|xəta|bug|traceback|debug|düzəlt)/i, "error_review"],
  [/(ingilis dilində cümlə|english sentence|grammar|cümlə qur)/i, "english_practice"],
];

function score(text: string, rules: Array<[RegExp, string]>) {
  let n = 0;
  let first: string | null = null;
  for (const [re, role] of rules) {
    if (re.test(text)) {
      n++;
      first ??= role;
    }
  }
  return { n, role: first };
}

export function routeMessage(text: string, mode: Mode): Route {
  if (mode==="AUTO" && learningSource(text)) return {agents:["gpt","claude"],reason:"video:lesson",roleHints:{gpt:"notes_az",claude:"tutor"}};
  text+=" "+text.toLocaleLowerCase("az").replace(/ə/g,"e").replace(/ı/g,"i").normalize("NFD").replace(/\p{M}/gu,"");
  if (mode === "GPT") return { agents: ["gpt"], reason: "manual:GPT", roleHints: { gpt: score(text, GPT_RULES).role ?? "general" } };
  if (mode === "CLAUDE") return { agents: ["claude"], reason: "manual:CLAUDE", roleHints: { claude: score(text, CLAUDE_RULES).role ?? "tutor" } };
  if (mode === "BOTH") {
    // Complementary roles: GPT prepares material, Claude teaches and checks — never the same job twice.
    return {
      agents: ["gpt", "claude"],
      reason: "manual:BOTH (GPT: material/research, Claude: tutoring/practice)",
      roleHints: { gpt: score(text, GPT_RULES).role ?? "notes_az", claude: score(text, CLAUDE_RULES).role ?? "tutor" },
    };
  }
  const g = score(text, GPT_RULES);
  const c = score(text, CLAUDE_RULES);
  if (g.n > c.n || (g.n===c.n && /arasdir|tercume|konspekt|sertifikat/.test(text))) return { agents: ["gpt"], reason: `auto:gpt (${g.role})`, roleHints: { gpt: g.role ?? "general" } };
  return { agents: ["claude"], reason: c.n > 0 ? `auto:claude (${c.role})` : "auto:claude (default tutor)", roleHints: { claude: c.role ?? "tutor" } };
}
