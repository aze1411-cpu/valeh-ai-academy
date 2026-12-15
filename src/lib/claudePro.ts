// Claude Pro-only mode (owner decision 2026-12-15): no Anthropic API key and no API trigger token.
// The poll key is created here in the browser. Only its SHA-256 is sent to the database; the owner pastes the key
// once into the Claude cloud environment as a network secret, which adds it as a header to Supabase requests.
import { sha256Hex } from "./files";
import { SUPABASE_URL } from "./config";

export const POLL_HEADER = "X-Academy-Poll-Key";
export const POLL_HOST = new URL(SUPABASE_URL).host;
export const CLAUDE_TASK_NAME = "Valeh AI Academy · Dərs rejimi";
/** Where the owner presses "Run now" when a study session starts (Claude app / claude.ai). */
export const CLAUDE_TASKS_URL = "https://claude.ai/code/routines";
/** The study-session task polls every ~45 s and may spend a few minutes on one answer. */
export const LISTENING_WINDOW_MS = 5 * 60 * 1000;

export function newPollKey(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function pollKeyHash(key: string): Promise<string> {
  if (!/^[0-9a-f]{64}$/.test(key)) throw new Error("invalid_poll_key");
  return sha256Hex(key);
}

export type PollStatus = { key_set: boolean; created_at: string | null; last_used_at: string | null };

/** True while the study-session task is running: it touched the queue within the last few minutes. */
export function isClaudeListening(lastUsedAt: string | null | undefined, now = Date.now()): boolean {
  if (!lastUsedAt) return false;
  const t = Date.parse(lastUsedAt);
  return Number.isFinite(t) && now - t >= -60_000 && now - t < LISTENING_WINDOW_MS;
}
