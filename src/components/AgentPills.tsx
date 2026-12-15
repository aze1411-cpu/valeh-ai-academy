import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { Badge } from "./ui";

interface Row { provider: string; status: string }
/** Agent status comes only from the backend (integration_settings + active tasks). Never shows "Working" without a real task. */
export function useAgentStatus() {
  const [rows, setRows] = useState<Row[]>([]);
  const [active, setActive] = useState<Record<string, number>>({});
  useEffect(() => {
    let alive = true;
    const load = async () => {
      const [{ data: s }, { data: t }] = await Promise.all([
        supabase.from("integration_settings").select("provider,status"),
        supabase.from("agent_tasks").select("agent_id,status").in("status", ["QUEUED", "DISPATCHED", "RUNNING"]),
      ]);
      if (!alive) return;
      setRows((s as Row[]) ?? []);
      const a: Record<string, number> = {};
      for (const x of (t as Array<{ agent_id: string; status: string }>) ?? []) if (x.status === "RUNNING") a[x.agent_id] = (a[x.agent_id] ?? 0) + 1;
      setActive(a);
    };
    void supabase.rpc("expire_tasks").then(()=>load());
    const ch = supabase.channel(`agent-pills-${crypto.randomUUID()}`).on("postgres_changes", { event: "*", schema: "public", table: "agent_tasks" }, () => void load()).subscribe();
    const iv = setInterval(load, 60_000);
    return () => { alive = false; clearInterval(iv); void supabase.removeChannel(ch); };
  }, []);
  const status = (p: string) => rows.find((r) => r.provider === p)?.status ?? "NOT_CONFIGURED";
  return { status, active };
}

export function AgentPills() {
  const { status, active } = useAgentStatus();
  return (
    <div className="hidden items-center gap-1.5 md:flex" aria-label="Agent statusları">
      {(["gpt", "claude"] as const).map((a) => (
        <span key={a} className="flex items-center gap-1 text-xs text-zinc-500">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">{a === "gpt" ? "GPT Work" : "Claude"}</span>
          {active[a] ? <Badge tone="RUNNING">işləyir · {active[a]}</Badge> : <Badge tone={status(a)}>{status(a).replace("_", " ")}</Badge>}
        </span>
      ))}
    </div>
  );
}
