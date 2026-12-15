import { createClient } from "@supabase/supabase-js";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./config";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" },
  realtime: { params: { eventsPerSecond: 5 } },
});

export async function callBridge<T = unknown>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("bridge", { body });
  if (error) throw new Error(error.message);
  return data as T;
}

/** Turns PostgREST/Postgres errors into short Azerbaijani messages. */
export function humanError(e: unknown): string {
  const msg = e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String((e as { message: unknown }).message) : String(e);
  if (/Failed to fetch|NetworkError|network/i.test(msg)) return "Şəbəkə xətası (network error). İnternet bağlantısını yoxlayın.";
  if (/JWT|not authenticated|28000/i.test(msg)) return "Sessiya bitib — yenidən daxil olun (sign in).";
  if (/Rate limit/i.test(msg)) return "Limit aşıldı (rate limit). Bir az sonra yenidən cəhd edin.";
  if (/immutable/i.test(msg)) return "Arxiv mesajları dəyişdirilə bilməz (immutable).";
  if (/duplicate key|unique/i.test(msg)) return "Bu qeyd artıq mövcuddur (duplicate).";
  if (/could not find the function|schema cache/i.test(msg)) return "Bu funksiya serverdə hələ quraşdırılmayıb (NOT CONFIGURED).";
  return msg.slice(0, 300);
}
