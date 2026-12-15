import { supabase } from "./supabase";
import { sha256Hex, validateFile } from "./files";

export const BACKUP_TABLES = [
  "courses",
  "course_modules",
  "lessons",
  "conversations",
  "messages",
  "source_documents",
  "attachments",
  "notes",
  "vocabulary",
  "flashcards",
  "reviews",
  "quizzes",
  "quiz_attempts",
  "exercises",
  "exercise_results",
  "certificates",
  "portfolio_projects",
  "lesson_progress",
  "learning_sessions",
  "daily_plans",
  "daily_reviews",
  "agent_tasks",
  "agent_responses",
  "memory_checkpoints",
  "memory_entries",
  "memory_sources",
  "compact_runs",
] as const;

const GENERATED = new Set(["fts"]);

async function fetchAll(table: string, owner: string): Promise<Record<string, unknown>[]> {
  const out: Record<string, unknown>[] = [];
  for (let from = 0;; from += 1000) {
    const { data, error } = await supabase.from(table).select("*").eq("owner_id", owner).order("id").range(
      from,
      from + 999,
    );
    if (error) throw new Error(table + ": " + error.message);
    out.push(...(data as Record<string, unknown>[]));
    if (!data || data.length < 1000) break;
  }
  return out.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !GENERATED.has(k))));
}

export interface BackupFile {
  format: "valeh-ai-academy-backup";
  version: 1;
  created_at: string;
  manifest: unknown;
  tables: Record<string, unknown[]>;
  sha256?: string;
}

/** Builds a verifiable backup: server manifest (row counts + archive hash) + all owner rows + SHA-256 of the tables block. */
export async function buildBackup(
  owner: string,
): Promise<{ zip: Blob; counts: Record<string, number>; sha256: string; manifestOk: boolean }> {
  const { data: manifest, error } = await supabase.rpc("backup_manifest");
  if (error) throw error;
  const tables: Record<string, unknown[]> = {};
  const counts: Record<string, number> = {};
  for (const t of BACKUP_TABLES) {
    tables[t] = await fetchAll(t, owner);
    counts[t] = tables[t].length;
  }
  const serverCounts = (manifest as { counts?: Record<string, number> })?.counts ?? {};
  const manifestOk = BACKUP_TABLES.every((t) => (serverCounts[t] ?? 0) === counts[t]);
  const sha256 = await sha256Hex(JSON.stringify(tables));
  const file: BackupFile = {
    format: "valeh-ai-academy-backup",
    version: 1,
    created_at: new Date().toISOString(),
    manifest,
    tables,
    sha256,
  };
  if (!manifestOk || !(manifest as { archive?: { ok: boolean } }).archive?.ok) {
    throw new Error("Say və ya arxiv bütövlüyü təsdiqlənmədi. Arxivi yoxlayın.");
  }
  const bucket = supabase.storage.from("attachments");
  const paths = new Set(references(file).keys());
  for (let offset = 0;; offset += 100) {
    const { data, error } = await bucket.list(owner, { limit: 100, offset, sortBy: { column: "name", order: "asc" } });
    if (error) throw error;
    for (const item of data) {
      if (!item.id) throw new Error("İç-içə qovluq aşkarlandı. Tam backup mümkün olmadı.");
      paths.add(owner + "/" + item.name);
    }
    if (data.length < 100) break;
  }
  const files: Record<string, Uint8Array> = {};
  let size = 0;
  for (const path of paths) {
    checkPath(owner, path);
    const { data, error } = await bucket.download(path);
    if (error) throw new Error("Fayl oxunmadı: " + path);
    if ((size += data.size) > LIMIT) throw new Error("Backup 100 MB həddini keçir.");
    files[path] = new Uint8Array(await data.arrayBuffer());
  }
  const zip = await pack(owner, file, files);
  return { zip, counts, sha256, manifestOk };
}

function toMarkdown(t: Record<string, unknown[]>): string {
  const lines: string[] = [`# Valeh AI Academy — ixrac (export) ${new Date().toISOString()}`, ""];
  const convs = t.conversations as Array<{ id: string; title: string }>;
  const msgs = t.messages as Array<
    { conversation_id: string; role: string; agent_id: string | null; content: string; created_at: string }
  >;
  lines.push("## Söhbətlər (conversations)", "");
  for (const c of convs) {
    lines.push(`### ${c.title}`, "");
    for (const m of msgs.filter((x) => x.conversation_id === c.id)) {
      lines.push(`**${m.role === "user" ? "Valeh" : m.agent_id ?? m.role}** · ${m.created_at}`, "", m.content, "");
    }
  }
  lines.push("## Konspektlər (notes)", "");
  for (const n of t.notes as Array<{ title: string; content: string }>) lines.push(`### ${n.title}`, "", n.content, "");
  lines.push("## Sözlük (vocabulary)", "", "| Term | AZ | Status |", "|---|---|---|");
  for (const v of t.vocabulary as Array<{ term: string; translation_az: string; status: string }>) {
    lines.push(`| ${v.term} | ${v.translation_az} | ${v.status} |`);
  }
  lines.push("", "## Yaddaş checkpoint-ləri", "");
  for (const c of t.memory_checkpoints as Array<{ version: number; status: string; bootstrap_context: string }>) {
    lines.push(`### v${c.version} (${c.status})`, "", c.bootstrap_context, "");
  }
  return lines.join("\n");
}

export function download(name: string, content: string | Blob, type = "application/json") {
  const url = URL.createObjectURL(typeof content === "string" ? new Blob([content], { type }) : content);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function verifyBackupFile(file: BackupFile): Promise<{ ok: boolean; reason?: string }> {
  if (file?.format !== "valeh-ai-academy-backup" || file.version !== 1) {
    return { ok: false, reason: "Format tanınmadı." };
  }
  if (!file.sha256) return { ok: false, reason: "SHA-256 yoxdur." };
  {
    const h = await sha256Hex(JSON.stringify(file.tables));
    if (h !== file.sha256) {
      return { ok: false, reason: "Faylın SHA-256 cəmi uyğun deyil — fayl dəyişdirilib və ya zədələnib." };
    }
  }
  return { ok: true };
}

const LIMIT = 100 * 1024 * 1024;
type Files = Record<string, Uint8Array>;
function checkPath(owner: string, path: string) {
  const [folder, name, ...extra] = path.split("/");
  if (folder !== owner || extra.length || !name || !/^[A-Za-z0-9_-][A-Za-z0-9._-]{0,199}$/.test(name)) {
    throw new Error("Fayl yolu sahibə uyğun deyil.");
  }
}
function references(file: BackupFile) {
  const paths = new Map<string, string | null>();
  for (const a of file.tables.attachments as { storage_path: string; sha256: string | null }[]) {
    paths.set(a.storage_path, a.sha256);
  }
  for (const c of file.tables.certificates as { file_path?: string }[]) {
    if (c.file_path && !paths.has(c.file_path)) paths.set(c.file_path, null);
  }
  return paths;
}

async function inspect(owner: string, file: BackupFile, files: Files) {
  const valid = await verifyBackupFile(file);
  if (!valid.ok) throw new Error(valid.reason);
  for (const key of BACKUP_TABLES) {
    const rows = file.tables[key] as { owner_id: string }[];
    if (!Array.isArray(rows) || rows.some((r) => r.owner_id !== owner)) {
      throw new Error("Cədvəl və ya sahib uyğun deyil: " + key);
    }
  }
  const hashes: Record<string, string> = {};
  for (const [path, bytes] of Object.entries(files)) {
    checkPath(owner, path);
    const checked = validateFile(path, bytes.length, bytes);
    if (!checked.ok) throw new Error(checked.error);
    hashes[path] = await sha256Hex(bytes);
  }
  for (const [path, expected] of references(file)) {
    if (!hashes[path] || (expected && hashes[path] !== expected)) {
      throw new Error("Fayl yoxdur və ya zədələnib: " + path);
    }
  }
  return hashes;
}

// Store-only ZIP. Bound both compressed and decoded sizes before allocating entries.
export async function pack(owner: string, file: BackupFile, files: Files) {
  const { strToU8, zipSync } = await import("fflate");
  const hashes = await inspect(owner, file, files);
  const entries: Files = {
    "database.json": strToU8(JSON.stringify(file)),
    "export.md": strToU8(toMarkdown(file.tables)),
  };
  const manifest = {
    version: 2,
    owner,
    hashes,
    database: await sha256Hex(entries["database.json"]),
    markdown: await sha256Hex(entries["export.md"]),
  };
  entries["manifest.json"] = strToU8(JSON.stringify(manifest));
  for (const [path, bytes] of Object.entries(files)) entries["files/" + path] = bytes;
  const zip = zipSync(entries, { level: 0 });
  if (zip.length > LIMIT) throw new Error("Backup 100 MB həddini keçir.");
  return new Blob([zip as BlobPart], { type: "application/zip" });
}

export async function unpack(owner: string, bytes: Uint8Array) {
  const { strFromU8, unzipSync } = await import("fflate");
  if (bytes.length > LIMIT) throw new Error("100 MB həddi aşıldı.");
  let size = 0;
  const names = new Set<string>();
  const entries = unzipSync(bytes, {
    filter: (e) => {
      if (
        e.compression !== 0 || e.originalSize !== e.size || (size += e.originalSize) > LIMIT || names.has(e.name) ||
        !["database.json", "manifest.json", "export.md"].includes(e.name) && !e.name.startsWith("files/")
      ) {
        throw new Error("Təhlükəli ZIP strukturu.");
      }
      names.add(e.name);
      return true;
    },
  });
  const m = JSON.parse(strFromU8(entries["manifest.json"]));
  if (
    m.version !== 2 || m.owner !== owner || m.database !== await sha256Hex(entries["database.json"]) ||
    m.markdown !== await sha256Hex(entries["export.md"])
  ) throw new Error("Manifest uyğun deyil.");
  const file = JSON.parse(strFromU8(entries["database.json"])) as BackupFile;
  const files = Object.fromEntries(
    Object.entries(entries).filter(([k]) => k.startsWith("files/")).map(([k, v]) => [k.slice(6), v]),
  );
  const hashes = await inspect(owner, file, files);
  if (JSON.stringify(hashes) !== JSON.stringify(m.hashes)) throw new Error("Faylların SHA-256 yoxlaması uğursuzdur.");
  return { file, files, hashes };
}

export async function restoreZip(owner: string, bytes: Uint8Array) {
  const { file, files, hashes } = await unpack(owner, bytes);
  const bucket = supabase.storage.from("attachments");
  for (const [path, body] of Object.entries(files)) {
    const v = validateFile(path, body.length, body);
    if (!v.ok) throw new Error(v.error);
    const { error } = await bucket.upload(path, body, { upsert: false, contentType: v.mime });
    if (error) {
      const existing = await bucket.download(path);
      if (!existing.data || await sha256Hex(await existing.data.arrayBuffer()) !== hashes[path]) {
        throw new Error("Fayl bərpa edilmədi, mövcud fayl dəyişdirilmədi: " + path);
      }
    }
  }
  const { data, error } = await supabase.rpc("restore_backup", { p_backup: file });
  if (error) throw error;
  return data;
}
