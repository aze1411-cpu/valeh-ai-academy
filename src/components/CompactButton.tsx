import { dispatchTasks } from "../lib/actions";
import { Moon, Zap } from "lucide-react";
import { useState } from "react";
import { humanError, supabase } from "../lib/supabase";
import type { StepResult } from "../lib/types";
import { Badge, Button, Modal, StepList, toast } from "./ui";

interface CompactResult { duplicate: boolean; run_id: string; status: string; checkpoint_id?: string; version?: number; native_compact?: string; steps?: StepResult[] }

/** GÜNÜ BİTİR — COMPACT & SAVE. Idempotent on the server (same inputs → same run). Shows every step honestly. */
export function CompactButton({ kind = "day_end", big = false, onDone }: { kind?: "day_end" | "compact_now"; big?: boolean; onDone?: () => void }) {
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<CompactResult | null>(null);
  const summarize = async () => {
    if(!res?.checkpoint_id || busy) return;
    setBusy(true);
    try {
      const {data,error}=await supabase.rpc("request_summary",{p_checkpoint:res.checkpoint_id});
      if(error) throw error;
      const result=await dispatchTasks([data as string]);
      toast(result.note+" Nəticə uzunmüddətli yaddaşda görünəcək.",result.ok?"info":"err");
    } catch(e){toast(humanError(e),"err");} finally {setBusy(false);}
  };
  const run = async () => {
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc("compact_day", { p_run_type: kind, p_client_key: null });
      if (error) throw error;
      let r = data as CompactResult;
      if (r.duplicate && !r.steps) {
        const { data: run } = await supabase.from("compact_runs").select("steps,status,checkpoint_id").eq("id", r.run_id).single();
        r = { ...r, steps: (run?.steps as StepResult[]) ?? [], status: run?.status ?? r.status };
      }
      setRes(r);
      onDone?.();
    } catch (e) { toast(humanError(e), "err"); }
    finally { setBusy(false); }
  };
  return (
    <>
      {big ? (
        <button onClick={() => void run()} disabled={busy}
          className="group flex w-full items-center gap-4 rounded-2xl bg-gradient-to-br from-zinc-900 to-zinc-800 p-5 text-left text-white shadow-lg ring-1 ring-zinc-700 transition hover:from-zinc-800 disabled:opacity-60 dark:from-zinc-800 dark:to-zinc-900">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/10"><Moon className="h-5 w-5" /></span>
          <span className="flex-1">
            <span className="block text-base font-semibold tracking-wide">{busy ? "Yadda saxlanılır…" : "GÜNÜ BİTİR — COMPACT & SAVE"}</span>
            <span className="block text-xs text-zinc-300">15 addım: növbə, arxiv yoxlaması, xülasələr, sözlük, zəif mövzular, sabahın planı, yaddaş versiyası</span>
          </span>
        </button>
      ) : (
        <Button onClick={() => void run()} loading={busy}><Zap className="h-4 w-4" />{kind === "day_end" ? "GÜNÜ BİTİR" : "COMPACT NOW"}</Button>
      )}
      <Modal open={!!res} onClose={() => setRes(null)} title="Compact nəticəsi" wide>
        {res && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Badge>{res.status}</Badge>
              {res.version && <span>Yaddaş versiyası: <b>v{res.version}</b></span>}
              {res.duplicate && <span className="text-zinc-500">(Dəyişiklik yoxdur — eyni checkpoint qaytarıldı, təkrar yaradılmadı)</span>}
            </div>
            <div className="rounded-lg bg-zinc-50 p-3 text-xs text-zinc-600 dark:bg-zinc-950 dark:text-zinc-400">
              Native /compact: <b>{res.native_compact ?? "NOT_AVAILABLE"}</b> — ChatGPT/Claude söhbətlərində rəsmi compact API-si yoxdur; ona görə xarici yaddaş (external memory) checkpoint-i yaradılır.
            </div>
            {res.status==="VERIFIED" && res.checkpoint_id && <Button loading={busy} onClick={()=>void summarize()}>AI xülasəsi istə (abunə limitindən istifadə edir)</Button>}
            {res.steps && <StepList steps={res.steps} />}
          </div>
        )}
      </Modal>
    </>
  );
}
