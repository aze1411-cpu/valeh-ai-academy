import { callBridge, supabase } from "./supabase";
import { buildBackup, download } from "./backup";
import { bakuDate } from "./time";
import type { Command } from "./commands";

export interface CommandResult { ok: boolean; title: string; detail?: string; data?: unknown; navigate?: string }

/** Sends queued tasks to the bridge. If the bridge is not deployed/configured the tasks honestly stay QUEUED/BLOCKED. */
export async function dispatchTasks(taskIds: string[]): Promise<{ ok: boolean; note: string; results?: unknown[] }> {
  if (!taskIds.length) return { ok: true, note: "Göndəriləcək tapşırıq yoxdur." };
  try {
    const r = await callBridge<{ results: Array<{ task_id: string; ok: boolean; reason?: string; status?: string; queued?: boolean }> }>({ action: "dispatch", task_ids: taskIds.slice(0, 4) });
    if(r.results.length!==Math.min(taskIds.length,4)) return {ok:false,note:"Göndəriş təsdiqlənmədi. Agentlər bölməsində növbəni yoxlayın."};
    const bad = r.results.filter((x) => !x.ok);
    const polled = r.results.some((x) => x.ok && x.reason === "POLL_MODE");
    const okNote = polled
      ? "Növbədədir (QUEUED): Claude Pro tapşırığı növbəni növbəti yoxlamada götürəcək. Dərhal lazımdırsa Claude tətbiqində “Valeh AI Academy · Claude Pro” → Run now."
      : r.results.some(x=>x.reason==="waiting_for_gpt") ? "Claude GPT materialını gözləyir." : "Göndərildi (DISPATCHED).";
    return { ok: bad.length === 0, note: bad.length ? bad.map((b) => `${b.reason ?? b.status}`).join(", ") : okNote, results: r.results };
  } catch (e) {
    return { ok: false, note: `Bridge cavab vermədi. Mesaj saxlanıldı. Agentlərdə QUEUED və göndəriş statusunu yoxlayın. ${(e as Error).message}` };
  }
}

export async function runCommand(cmd: Command, owner: string): Promise<CommandResult> {
  switch (cmd) {
    case "BASLA": {
      const { data, error } = await supabase.rpc("generate_daily_plan", { p_date: bakuDate() });
      if (error) throw error;
      await supabase.from("learning_sessions").insert({ category: "other", note: "BAŞLA" });
      return { ok: true, title: "Günün planı hazırdır", data, navigate: "/daily" };
    }
    case "SAXLA": {
      const { data, error } = await supabase.rpc("set_dispatch_paused", { p_paused: true, p_reason: "SAXLA" });
      if (error) throw error;
      return { ok: true, title: "Yeni dispatch dayandırıldı (SAXLA)", detail: (data as { note?: string })?.note ?? "İşləyən tapşırıqlar provayderdə dayandırıla bilməz — nəticəsi gəlsə saxlanacaq.", data };
    }
    case "DAVAM": {
      const { data, error } = await supabase.rpc("set_dispatch_paused", { p_paused: false, p_reason: null });
      if (error) throw error;
      const { data: q } = await supabase.from("agent_tasks").select("id").eq("status", "QUEUED").order("created_at").limit(4);
      const d = await dispatchTasks((q ?? []).map((x) => x.id));
      return { ok: true, title: "Davam edir (DAVAM)", detail: `Növbədə: ${(q ?? []).length}. ${d.note}`, data };
    }
    case "YOXLA": {
      const { data, error } = await supabase.rpc("system_check");
      if (error) throw error;
      return { ok: true, title: "Sistem yoxlaması (YOXLA)", data };
    }
    case "GUNU_BITIR":
    case "COMPACT_NOW": {
      const { data, error } = await supabase.rpc("compact_day", { p_run_type: cmd === "GUNU_BITIR" ? "day_end" : "compact_now", p_client_key: null });
      if (error) throw error;
      const st = (data as { status?: string }).status;
      return { ok: st === "VERIFIED", title: `Compact: ${st}`, data, navigate: "/memory" };
    }
    case "BACKUP": {
      const b = await buildBackup(owner);
      const day = bakuDate();
      download(`valeh-ai-academy-backup-${day}.zip`, b.zip);
      return { ok: b.manifestOk, title: b.manifestOk ? "Backup yükləndi — sayılar server manifesti ilə uyğundur" : "Backup yükləndi, amma sayılar manifestlə uyğun deyil", detail: `SHA-256: ${b.sha256.slice(0, 16)}…`, data: b.counts };
    }
    case "YENI_SESSIYA": {
      const { data, error } = await supabase.rpc("new_session", { p_title: null, p_course_id: null, p_lesson_id: null });
      if (error) throw error;
      return { ok: true, title: "Yeni sessiya — yaddaş qorunub", navigate: `/chat/${data as string}` };
    }
  }
}
