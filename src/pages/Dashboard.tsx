import { ArrowRight, BookOpen, Flame, Layers, MessageSquare, PlayCircle } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAgentStatus } from "../components/AgentPills";
import { CompactButton } from "../components/CompactButton";
import { Badge, Button, Card, ErrorState, Loading, Progress, toast } from "../components/ui";
import { ROADMAP } from "../data/roadmap";
import { runCommand } from "../lib/actions";
import { humanError, supabase } from "../lib/supabase";
import { bakuDate, fmtDateTime } from "../lib/time";
import type { Checkpoint, DailyPlan } from "../lib/types";
import { useAuth } from "../state/auth";
import { useAsync } from "../state/useAsync";

export default function Dashboard() {
  const { profile, userId } = useAuth();
  const nav = useNavigate();
  const [starting, setStarting] = useState(false);
  const agents = useAgentStatus();
  const today = bakuDate();
  const { data, error, loading, reload } = useAsync(async () => {
    const since = new Date(Date.now() - 30 * 86400_000).toISOString();
    const [plan, due, sessions, cp, notif, queued] = await Promise.all([
      supabase.from("daily_plans").select("*").eq("plan_date", today).maybeSingle(),
      supabase.from("flashcards").select("id", { count: "exact", head: true }).lte("due_at", new Date().toISOString()),
      supabase.from("learning_sessions").select("started_at,minutes,is_demo").gte("started_at", since),
      supabase.from("memory_checkpoints").select("version,status,created_at,kind").order("version", { ascending: false }).limit(1).maybeSingle(),
      supabase.from("notifications").select("*").is("read_at", null).order("created_at", { ascending: false }).limit(5),
      supabase.from("agent_tasks").select("id", { count: "exact", head: true }).eq("status", "QUEUED"),
    ]);
    for (const r of [plan, due, sessions, cp, notif, queued]) if (r.error) throw r.error;
    const real = (sessions.data ?? []).filter((s) => !s.is_demo);
    const days = new Set(real.filter((s) => s.minutes > 0).map((s) => bakuDate(new Date(s.started_at))));
    let streak = 0;
    for (let d = new Date(); ; d = new Date(d.getTime() - 86400_000)) { if (days.has(bakuDate(d))) streak++; else if (bakuDate(d) !== today) break; if (streak > 400) break; }
    const minutesToday = real.filter((s) => bakuDate(new Date(s.started_at)) === today).reduce((a, s) => a + s.minutes, 0);
    return { plan: plan.data as DailyPlan | null, due: due.count ?? 0, streak, minutesToday, cp: cp.data as Pick<Checkpoint, "version" | "status" | "created_at" | "kind"> | null, notif: notif.data ?? [], queued: queued.count ?? 0 };
  }, [today]);

  const start = async () => {
    if (!userId) return;
    setStarting(true);
    try { const r = await runCommand("BASLA", userId); toast(r.title); nav("/daily"); }
    catch (e) { toast(humanError(e), "err"); }
    finally { setStarting(false); }
  };

  const month = ROADMAP.find((m) => m.month === (profile?.current_month ?? 1))!;
  const plan = data?.plan;
  const done = plan ? plan.items.filter((i) => i.done).length : 0;
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Baku", hour: "numeric", hour12: false }).format(new Date()));
  const greet = hour < 12 ? "Sabahınız xeyir" : hour < 18 ? "Günortanız xeyir" : "Axşamınız xeyir";

  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-zinc-500">{new Intl.DateTimeFormat("az-AZ", { timeZone: "Asia/Baku", dateStyle: "full" }).format(new Date())}</p>
          <h1 className="text-2xl font-semibold tracking-tight">{greet}, {profile?.display_name ?? "Valeh"}</h1>
        </div>
        <div className="flex gap-2">
          <Button variant="primary" size="lg" onClick={() => void start()} loading={starting}><PlayCircle className="h-5 w-5" />BAŞLA</Button>
          <Link to="/chat"><Button size="lg"><MessageSquare className="h-5 w-5" />AI Chat</Button></Link>
        </div>
      </div>
      {loading && <Loading />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {data && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold">Bugünkü plan <span className="text-xs font-normal text-zinc-500 dark:text-zinc-400">Today</span></h2>
              <Link to="/daily" className="inline-flex items-center gap-1 text-xs text-accent-600 hover:underline">Hamısı <ArrowRight className="h-3 w-3" /></Link>
            </div>
            {!plan ? (
              <div className="text-sm text-zinc-500">Plan hələ yaradılmayıb. <b>BAŞLA</b> düyməsi günün planını ({profile?.daily_minutes ?? 180} dəq: Python 25%, AI 30%, Praktika 25%, İngilis 20%) yaradır.</div>
            ) : plan.is_rest_day ? (
              <div className="text-sm">Bu gün istirahət / təkrar günüdür. Yalnız flashcards təkrarı tövsiyə olunur.</div>
            ) : (
              <>
                <div className="mb-3 flex items-center gap-3 text-sm"><Progress value={(done / Math.max(1, plan.items.length)) * 100} /><span className="shrink-0 text-xs text-zinc-500">{done}/{plan.items.length}</span></div>
                <ul className="space-y-1.5 text-sm">
                  {plan.items.slice(0, 6).map((i, k) => (
                    <li key={`${i.id}-${k}`} className="flex items-center gap-2"><span className={`h-2 w-2 rounded-full ${i.done ? "bg-emerald-500" : "bg-zinc-300 dark:bg-zinc-700"}`} /><span className={i.done ? "text-zinc-500 dark:text-zinc-400 line-through" : ""}>{i.title}</span><span className="ml-auto text-xs text-zinc-500">{i.minutes} dəq</span></li>
                  ))}
                </ul>
              </>
            )}
          </Card>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-1">
            <Card><div className="flex items-center gap-2 text-xs text-zinc-500"><Flame className="h-4 w-4 text-orange-500" />Ardıcıllıq (streak)</div><div className="mt-1 text-2xl font-semibold">{data.streak} gün</div><div className="text-xs text-zinc-500">Bu gün: {data.minutesToday} dəq</div></Card>
            <Card><div className="flex items-center gap-2 text-xs text-zinc-500"><Layers className="h-4 w-4 text-accent-500" />Təkrar gözləyən kartlar</div><div className="mt-1 text-2xl font-semibold">{data.due}</div><Link to="/flashcards" className="text-xs text-accent-600 hover:underline">Təkrara başla</Link></Card>
          </div>
          <Card className="lg:col-span-2">
            <div className="flex items-center gap-2 text-xs text-zinc-500"><BookOpen className="h-4 w-4" />Ay {month.month} / 6</div>
            <h3 className="mt-1 font-semibold">{month.title}</h3>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{month.goal}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">{month.topics.slice(0, 6).map((t) => <span key={t} className="rounded-md bg-zinc-100 px-2 py-0.5 text-xs dark:bg-zinc-800">{t}</span>)}</div>
            <Link to="/roadmap" className="mt-3 inline-flex items-center gap-1 text-xs text-accent-600 hover:underline">6 aylıq plan <ArrowRight className="h-3 w-3" /></Link>
          </Card>
          <Card>
            <h3 className="mb-2 text-sm font-semibold">Agentlər və sistem</h3>
            <ul className="space-y-1.5 text-sm">
              <li className="flex justify-between"><span>GPT Work</span>{agents.active.gpt ? <Badge tone="RUNNING">işləyir</Badge> : <Badge>{agents.status("gpt")}</Badge>}</li>
              <li className="flex justify-between"><span>Claude</span>{agents.active.claude ? <Badge tone="RUNNING">işləyir</Badge> : <Badge>{agents.status("claude")}</Badge>}</li>
              <li className="flex justify-between"><span>Növbədə (QUEUED)</span><span>{data.queued}</span></li>
              <li className="flex justify-between"><span>Son checkpoint</span><span className="text-xs">{data.cp ? <>v{data.cp.version} <Badge>{data.cp.status}</Badge></> : "—"}</span></li>
              {data.cp && <li className="text-right text-[11px] text-zinc-500">{fmtDateTime(data.cp.created_at)}</li>}
            </ul>
          </Card>
          {data.notif.length > 0 && (
            <Card className="lg:col-span-3">
              <h3 className="mb-2 text-sm font-semibold">Bildirişlər</h3>
              <ul className="space-y-1 text-sm">{data.notif.map((n: { id: string; level: string; title: string; body: string | null }) => (
                <li key={n.id} className="flex items-start gap-2"><Badge tone={n.level === "error" ? "FAILED" : n.level === "warning" ? "PARTIAL" : "CONFIGURED"}>{n.level}</Badge><span><b>{n.title}</b> {n.body}</span>
                  <button className="ml-auto text-xs text-zinc-500 hover:underline" onClick={async () => { await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", n.id); void reload(); }}>Oxundu</button></li>
              ))}</ul>
            </Card>
          )}
          <div className="lg:col-span-3"><CompactButton big onDone={reload} /></div>
        </div>
      )}
    </div>
  );
}
