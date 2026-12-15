import { Pause, Play, RotateCcw, Square, Zap } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Button, Card, ErrorState, Loading, NotConfigured, PageHeader, toast } from "../components/ui";
import { dispatchTasks } from "../lib/actions";
import { callBridge, humanError, supabase } from "../lib/supabase";
import { fmtDateTime } from "../lib/time";
import type { AgentTask } from "../lib/types";
import { useAsync } from "../state/useAsync";

interface Integration { last_reachable_at?:string;last_response_at?:string; provider: string; status: string; last_verified_at: string | null; last_error: string | null; config: Record<string, unknown> }
const INFO = {
  gpt: { name: "GPT Work", provider: "OpenAI · ChatGPT Plus", how: "Hadisə ilə işləyən tapşırıq (event-triggered task): sayt private repoda draft PR açır → ChatGPT Work tapşırığı işə düşür → cavabı PR şərhi kimi yazır → GitHub webhook nəticəni sayta qaytarır.", roles: ["Kurs araşdırması", "Video mənbələri", "AZ konspekt", "EN əsas anlayışlar", "Tərcümə", "PDF/sənəd", "Plan", "Sertifikat şərtləri", "Statistika rəyi"] },
  claude: { name: "Claude", provider: "Anthropic · Claude Pro", how: "Claude Code bulud planlaşdırılmış tapşırığı (scheduled task) API trigger ilə: sayt /fire çağırır → yeni bulud sessiyası işə düşür → agent-api ilə konteksti alır və cavabı qaytarır.", roles: ["Müəllim (tutor)", "Proqramlaşdırma izahı", "Kod nümunələri", "Müstəqil məşqlər", "Suallar", "İmtahan simulyasiyası", "Səhv təhlili", "Texniki ingilis", "Fərdi metod"] },
} as const;

export default function Agents() {
  const [bridge, setBridge] = useState<Record<string, unknown> | null | "down">(null);
  const { data, error, loading, reload } = useAsync(async () => {
    const [s, t, st] = await Promise.all([
      supabase.from("integration_settings").select("*"),
      supabase.from("agent_tasks").select("*").order("created_at", { ascending: false }).limit(60),
      supabase.from("system_state").select("dispatch_paused,paused_at,paused_reason").maybeSingle(),
    ]);
    for(const response of [s, t, st]) if(response.error) throw response.error;
    return { integ: (s.data ?? []) as Integration[], tasks: t.data as AgentTask[], state: st.data as { dispatch_paused: boolean; paused_at: string | null } | null };
  }, []);
  useEffect(() => { callBridge<Record<string, unknown>>({ action: "status" }).then(setBridge).catch(() => setBridge("down")); }, []);
  useEffect(() => {
    const ch = supabase.channel(`agents-page-${crypto.randomUUID()}`).on("postgres_changes", { event: "*", schema: "public", table: "agent_tasks" }, () => void reload()).subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [reload]);

  const setPaused = async (p: boolean) => {
    const { error } = await supabase.rpc("set_dispatch_paused", { p_paused: p, p_reason: p ? "SAXLA" : null });
    if (error) return toast(humanError(error), "err");
    if (!p) { const q = (data?.tasks ?? []).filter((t) => t.status === "QUEUED").map((t) => t.id); const d = await dispatchTasks(q.slice(0, 4)); toast(`DAVAM — ${d.note}`, "info"); }
    else toast("SAXLA — yeni dispatch dayandırıldı. İşləyən tapşırıq provayderdə dayandırıla bilməyə bilər.", "info");
    void reload();
  };
  const smoke = async (agent: "claude" | "gpt") => {
    const { data: conv, error: ce } = await supabase.from("conversations").insert({ title: `Smoke test: ${agent}`, default_mode: agent === "gpt" ? "GPT" : "CLAUDE" }).select("id").single();
    if (ce) return toast(humanError(ce), "err");
    const { data: id, error } = await supabase.rpc("enqueue_task", { p_agent: agent, p_source_type: "smoke_test", p_source_id: null, p_role_hint: "smoke_test",
      p_instructions: "Smoke test: reply with exactly one short line in Azerbaijani confirming you received this task, include the task id. Do nothing else.", p_idempotency_key: `smoke:${agent}:${Date.now()}`, p_conversation_id: conv.id });
    if (error) return toast(humanError(error), "err");
    const d = await dispatchTasks([id as string]);
    toast(d.note, d.ok ? "ok" : "info"); void reload();
  };
  const cancel = async (t: AgentTask) => { const { data: r, error } = await supabase.rpc("cancel_task", { p_task_id: t.id }); toast(error ? humanError(error) : (r as { note?: string }).note ?? "CANCELLED", error ? "err" : "info"); void reload(); };
  const retry = async (t: AgentTask) => { const { data: attempt, error } = await supabase.rpc("retry_task", { p_task_id: t.id }); if (error) return toast(humanError(error), "err"); const d = await dispatchTasks([attempt.task_id]); toast(d.note, "info"); void reload(); };

  if (loading) return <div className="p-6"><Loading /></div>;
  if (error || !data) return <div className="p-6"><ErrorState error={error ?? ""} onRetry={reload} /></div>;
  const st = (p: string) => data.integ.find((i) => i.provider === p);
  const count = (a: string, s: string) => data.tasks.filter((t) => t.agent_id === a && t.status === s).length;
  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-6">
      <PageHeader title="AI agentləri" en="AI agents" desc="Status yalnız real backend məlumatından gəlir. İnteqrasiya qurulmayıbsa NOT CONFIGURED göstərilir — saxta “işləyir” yoxdur."
        actions={data.state?.dispatch_paused ? <Button variant="primary" onClick={() => void setPaused(false)}><Play className="h-4 w-4" />DAVAM</Button> : <Button onClick={() => void setPaused(true)}><Pause className="h-4 w-4" />SAXLA</Button>} />
      {data.state?.dispatch_paused && <div className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">Dispatch dayandırılıb (SAXLA) — {fmtDateTime(data.state.paused_at)}. Yeni tapşırıqlar növbədə gözləyir.</div>}
      {bridge === "down" && <div className="mb-4"><NotConfigured title="Bridge (edge function) əlçatan deyil">Supabase edge function “bridge” hələ deploy olunmayıb və ya cavab vermir. Mesajlar saxlanılır və növbədə (QUEUED) qalır; heç nə itmir.</NotConfigured></div>}
      <div className="grid gap-4 md:grid-cols-2">
        {(["gpt", "claude"] as const).map((a) => {
          const i = st(a); const info = INFO[a];
          const running = count(a, "RUNNING");
          return (
            <Card key={a}>
              <div className="flex items-start justify-between"><div><div className="text-lg font-semibold">{info.name}</div><div className="text-xs text-zinc-500">{info.provider}</div></div>
                <div className="flex flex-col items-end gap-1"><Badge>{i?.status ?? "NOT_CONFIGURED"}</Badge>{running > 0 && <Badge tone="RUNNING">işləyir · {running}</Badge>}</div></div>
              <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">{info.how}</p>
              <div className="mt-3 flex flex-wrap gap-1">{info.roles.map((r) => <span key={r} className="rounded bg-zinc-100 px-1.5 py-0.5 text-[11px] dark:bg-zinc-800">{r}</span>)}</div>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-center text-xs sm:grid-cols-3">{["QUEUED", "DISPATCHED", "RUNNING", "COMPLETED", "BLOCKED","FAILED"].map((s) => <div key={s} className="rounded-lg bg-zinc-50 p-2 dark:bg-zinc-950"><dt className="text-zinc-500">{s}</dt><dd className="text-base font-semibold">{count(a, s)}</dd></div>)}</dl>
              <p className="mt-2 text-xs">Son 60 iş üzrə saylar. DISPATCHED — göndəriş başlanıb. RUNNING — agent işi qəbul edib. COMPLETED — uğurlu cavab.</p>
              <p className="mt-2 text-xs">Açarlar və ünvan · {bridge && bridge!=="down" ? (bridge[a] as {ready?:boolean})?.ready?"CONFIGURED":"NOT CONFIGURED" : "UNKNOWN"}</p>
              <p className="text-xs">Son əlaqə · {i?.last_reachable_at?fmtDateTime(i.last_reachable_at):"UNKNOWN"} · {a==="gpt"?"GitHub":"Claude"}</p>
              <p className="text-xs">Son cavab (xəta daxil) · {i?.last_response_at?fmtDateTime(i.last_response_at):"UNKNOWN"}</p>
              {i?.last_verified_at && <div className="mt-2 text-xs text-emerald-600">Son uğurlu cavab · {fmtDateTime(i.last_verified_at)}</div>}
              {i?.last_error && <div className="mt-2 text-xs text-red-600">Son xəta: {i.last_error}</div>}
              <div className="mt-4 flex flex-wrap gap-2">
                <Button size="sm" onClick={() => void smoke(a)}><Zap className="h-3.5 w-3.5" />Real test (smoke test)</Button>
                <Link to="/settings#integrations"><Button size="sm" variant="ghost">Qoşulma ayarları</Button></Link>
              </div>
            </Card>
          );
        })}
      </div>
      <Card className="mt-4">
        <h2 className="mb-2 text-sm font-semibold">Bağlantı növləri (honest status)</h2>
        <ul className="grid gap-2 text-sm sm:grid-cols-2">
          <li><Badge tone="BLOCKED">yoxdur</Badge> Native session continuation — rəsmi API ilə eyni ChatGPT/Claude söhbətinə davam etmək mümkün deyil.</li>
          <li><Badge tone="VERIFIED">aktiv</Badge> External memory continuation — hər tapşırıq checkpoint + compact yaddaş + əlaqəli mesajlarla başlayır.</li>
          <li><Badge tone={st("claude")?.status === "VERIFIED" && st("claude")?.config.mode!=="poll" || st("gpt")?.status === "VERIFIED" ? "VERIFIED" : "NOT_CONFIGURED"}>{st("claude")?.status === "VERIFIED" && st("claude")?.config.mode!=="poll" || st("gpt")?.status === "VERIFIED" ? "aktiv" : "qurulmayıb"}</Badge> New event-triggered run — Claude API trigger / GPT PR hadisəsi.</li>
          <li><Badge tone="CONFIGURED">hazır</Badge> Manual fallback — agent işləməyəndə sual/cavab saytda saxlanılır, siz özünüz köçürə bilərsiniz.</li>
        </ul>
        <p className="mt-3 text-xs text-zinc-500">Model seçimi (Sonnet / Opus) Claude planlaşdırılmış tapşırığın öz ayarındadır; sayt saxta model seçicisi və ya saxta limit göstəricisi göstərmir.</p>
      </Card>
      <Card className="mt-4 overflow-x-auto p-0">
        <div className="px-4 pt-3 text-sm font-semibold">Növbə (queue)</div>
        {!data.tasks.length ? <div className="p-4 text-sm text-zinc-500">Tapşırıq yoxdur.</div> : (
          <table className="mt-2 w-full text-sm">
            <thead className="text-left text-xs text-zinc-500"><tr className="border-b border-zinc-200 dark:border-zinc-800"><th className="px-3 py-2">Agent</th><th className="px-3 py-2">Rol</th><th className="px-3 py-2">Status</th><th className="hidden px-3 py-2 md:table-cell">Səbəb</th><th className="px-3 py-2">Vaxt</th><th className="px-3 py-2"><span className="sr-only">Əməliyyat</span></th></tr></thead>
            <tbody>{data.tasks.map((t) => (
              <tr key={t.id} className="border-b border-zinc-100 last:border-0 dark:border-zinc-800/60">
                <td className="px-3 py-2">{t.agent_id === "gpt" ? "GPT" : "Claude"}</td><td className="px-3 py-2 text-xs">{t.role_hint}</td><td className="px-3 py-2"><Badge>{t.status}</Badge></td>
                <td className="hidden max-w-xs truncate px-3 py-2 text-xs text-zinc-500 md:table-cell" title={t.status_reason ?? ""}>{t.status_reason ?? t.route_reason}</td>
                <td className="px-3 py-2 text-xs text-zinc-500">{fmtDateTime(t.created_at)}</td>
                <td className="px-3 py-2">
                  {["QUEUED", "DISPATCHED", "RUNNING"].includes(t.status) && <button className="rounded p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800" aria-label="Ləğv et" onClick={() => void cancel(t)}><Square className="h-3.5 w-3.5" /></button>}
                  {["BLOCKED", "FAILED"].includes(t.status) && <button className="rounded p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800" aria-label="Yenidən cəhd" onClick={() => void retry(t)}><RotateCcw className="h-3.5 w-3.5" /></button>}
                  {t.conversation_id && <Link className="ml-1 text-xs text-accent-600 hover:underline" to={`/chat/${t.conversation_id}`}>chat</Link>}
                </td>
              </tr>))}</tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
