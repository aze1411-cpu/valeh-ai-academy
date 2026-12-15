import { supabase } from "./supabase";
import { sha256Hex } from "./files";

export const BACKUP_TABLES = ["courses", "course_modules", "lessons", "conversations", "messages", "source_documents", "attachments", "notes",
  "vocabulary", "flashcards", "reviews", "quizzes", "quiz_attempts", "exercises", "exercise_results", "certificates",
  "portfolio_projects", "lesson_progress", "learning_sessions", "daily_plans", "daily_reviews", "agent_tasks",
  "agent_responses", "memory_checkpoints", "memory_entries", "memory_sources", "compact_runs", "integration_settings"] as const;

const GENERATED = new Set(["fts"]);

async function fetchAll(table: string, owner: string): Promise<Record<string, unknown>[]> {
  const out: Record<string, unknown>[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from(table).select("*").eq("owner_id", owner).order("created_at", { ascending: true, nullsFirst: true }).range(from, from + 999);
    if (error) {
      // tables without created_at (e.g. lesson_progress uses updated_at) — retry without ordering
      const r = await supabase.from(table).select("*").eq("owner_id", owner).range(from, from + 999);
      if (r.error) throw new Error(`${table}: ${r.error.message}`);
      out.push(...(r.data as Record<string, unknown>[]));
      if (!r.data || r.data.length < 1000) break;
      continue;
    }
    out.push(...(data as Record<string, unknown>[]));
    if (!data || data.length < 1000) break;
  }
  return out.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !GENERATED.has(k))));
}

export interface BackupFile { format: "valeh-ai-academy-backup"; version: 1; created_at: string; manifest: unknown; tables: Record<string, unknown[]>; sha256?: string }

/** Builds a verifiable backup: server manifest (row counts + archive hash) + all owner rows + SHA-256 of the tables block. */
export async function buildBackup(owner: string): Promise<{ json: string; markdown: string; counts: Record<string, number>; sha256: string; manifestOk: boolean }> {
  const { data: manifest, error } = await supabase.rpc("backup_manifest");
  if (error) throw error;
  const tables: Record<string, unknown[]> = {};
  const counts: Record<string, number> = {};
  for (const t of BACKUP_TABLES) { tables[t] = await fetchAll(t, owner); counts[t] = tables[t].length; }
  const serverCounts = (manifest as { counts?: Record<string, number> })?.counts ?? {};
  const manifestOk = BACKUP_TABLES.every((t) => (serverCounts[t] ?? 0) === counts[t]);
  const sha256 = await sha256Hex(JSON.stringify(tables));
  const file: BackupFile = { format: "valeh-ai-academy-backup", version: 1, created_at: new Date().toISOString(), manifest, tables, sha256 };
  return { json: JSON.stringify(file, null, 1), markdown: toMarkdown(tables), counts, sha256, manifestOk };
}

function toMarkdown(t: Record<string, unknown[]>): string {
  const lines: string[] = [`# Valeh AI Academy — ixrac (export) ${new Date().toISOString()}`, ""];
  const convs = t.conversations as Array<{ id: string; title: string }>;
  const msgs = t.messages as Array<{ conversation_id: string; role: string; agent_id: string | null; content: string; created_at: string }>;
  lines.push("## Söhbətlər (conversations)", "");
  for (const c of convs) {
    lines.push(`### ${c.title}`, "");
    for (const m of msgs.filter((x) => x.conversation_id === c.id)) lines.push(`**${m.role === "user" ? "Valeh" : m.agent_id ?? m.role}** · ${m.created_at}`, "", m.content, "");
  }
  lines.push("## Konspektlər (notes)", "");
  for (const n of t.notes as Array<{ title: string; content: string }>) lines.push(`### ${n.title}`, "", n.content, "");
  lines.push("## Sözlük (vocabulary)", "", "| Term | AZ | Status |", "|---|---|---|");
  for (const v of t.vocabulary as Array<{ term: string; translation_az: string; status: string }>) lines.push(`| ${v.term} | ${v.translation_az} | ${v.status} |`);
  lines.push("", "## Yaddaş checkpoint-ləri", "");
  for (const c of t.memory_checkpoints as Array<{ version: number; status: string; bootstrap_context: string }>) lines.push(`### v${c.version} (${c.status})`, "", c.bootstrap_context, "");
  return lines.join("\n");
}

export function download(name: string, content: string, type = "application/json") {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.rel = "noopener";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function verifyBackupFile(file: BackupFile): Promise<{ ok: boolean; reason?: string }> {
  if (file?.format !== "valeh-ai-academy-backup" || file.version !== 1) return { ok: false, reason: "Format tanınmadı." };
  if (file.sha256) {
    const h = await sha256Hex(JSON.stringify(file.tables));
    if (h !== file.sha256) return { ok: false, reason: "Faylın SHA-256 cəmi uyğun deyil — fayl dəyişdirilib və ya zədələnib." };
  }
  return { ok: true };
}
