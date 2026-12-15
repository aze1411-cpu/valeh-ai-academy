// System commands typed in the chat box or chosen from the command palette.
export type Command = "BASLA" | "SAXLA" | "DAVAM" | "YOXLA" | "GUNU_BITIR" | "COMPACT_NOW" | "BACKUP" | "YENI_SESSIYA";

const MAP: Array<[RegExp, Command]> = [
  [/^\/?başla$/i, "BASLA"], [/^\/?basla$/i, "BASLA"], [/^\/?start$/i, "BASLA"],
  [/^\/?saxla$/i, "SAXLA"], [/^\/?stop$/i, "SAXLA"], [/^\/?pause$/i, "SAXLA"],
  [/^\/?davam$/i, "DAVAM"], [/^\/?resume$/i, "DAVAM"],
  [/^\/?yoxla$/i, "YOXLA"], [/^\/?check$/i, "YOXLA"], [/^\/?status$/i, "YOXLA"],
  [/^\/?(günü bitir|gunu bitir|end day)$/i, "GUNU_BITIR"],
  [/^\/?(compact now|compact)$/i, "COMPACT_NOW"],
  [/^\/?backup$/i, "BACKUP"],
  [/^\/?(yeni sessiya|new session)$/i, "YENI_SESSIYA"],
];

export function parseCommand(input: string): Command | null {
  // Normalise Cyrillic "А" in "YOXLА" and similar look-alikes users may type.
  const t = input.trim().replace(/İ/g,"i").replace(/А/g, "A").replace(/а/g, "a").replace(/\s+/g, " ");
  if (t.length > 20) return null;
  for (const [re, c] of MAP) if (re.test(t)) return c;
  return null;
}

export const COMMAND_LABELS: Record<Command, { az: string; en: string; hint: string }> = {
  BASLA: { az: "BAŞLA", en: "Start", hint: "Günün planını aç və öyrənmə sessiyasını başlat" },
  SAXLA: { az: "SAXLA", en: "Pause", hint: "Yeni agent dispatch-lərini dayandır" },
  DAVAM: { az: "DAVAM", en: "Resume", hint: "Növbədəki tapşırıqları təkrar yaratmadan davam et" },
  YOXLA: { az: "YOXLA", en: "Check", hint: "Növbə, arxiv və inteqrasiya vəziyyəti" },
  GUNU_BITIR: { az: "GÜNÜ BİTİR", en: "End day", hint: "Compact & Save — gün checkpoint-i" },
  COMPACT_NOW: { az: "COMPACT NOW", en: "Compact now", hint: "İstənilən vaxt checkpoint" },
  BACKUP: { az: "BACKUP", en: "Backup", hint: "JSON + Markdown ixrac, SHA-256 manifest" },
  YENI_SESSIYA: { az: "YENİ SESSİYA", en: "New session", hint: "Yaddaşı silmədən yeni söhbət" },
};
