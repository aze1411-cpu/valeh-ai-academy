import { CheckCircle2, Circle, ExternalLink, Pause, Play, Plus, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Button, Card, Empty, ErrorState, Loading, PageHeader, Progress, Select, toast } from "../components/ui";
import { humanError, supabase } from "../lib/supabase";
import { bakuDate } from "../lib/time";
import type { Course, DailyPlan, PlanItem } from "../lib/types";
import { useAuth } from "../state/auth";
import { useAsync } from "../state/useAsync";
import { AddVideoLesson } from "./CourseDetail";

const CAT: Record<string, { az: string; color: string }> = {
  python: { az: "Proqramlaşdırma", color: "bg-sky-500" }, ai: { az: "AI", color: "bg-violet-500" }, practice: { az: "Praktika", color: "bg-emerald-500" },
  english: { az: "İngilis dili", color: "bg-amber-500" }, review: { az: "Təkrar", color: "bg-zinc-400" }, other: { az: "Digər", color: "bg-zinc-400" },
};

export default function Daily() {
  const { profile, refreshProfile } = useAuth();
  const today = bakuDate();
  const [minutes, setMinutes] = useState<string>("");
  const [gen, setGen] = useState(false);
  const [adding, setAdding] = useState(false);
  const { data, error, loading, reload, setData } = useAsync(async () => {
    const [p, hist, courses, cont] = await Promise.all([
      supabase.from("daily_plans").select("*").eq("plan_date", today).maybeSingle(),
      supabase.from("daily_plans").select("plan_date,items,is_rest_day").lt("plan_date", today).order("plan_date", { ascending: false }).limit(7),
      supabase.from("courses").select("id,title").order("title"),
      supabase.from("lesson_progress").select("lesson_id,percent,lessons(title)").eq("status", "in_progress").order("updated_at", { ascending: false }).limit(3),
    ]);
    for(const response of [p, hist, courses, cont]) if(response.error) throw response.error;
    return { plan: p.data as DailyPlan | null, hist: (hist.data ?? []) as Array<Pick<DailyPlan, "plan_date" | "items" | "is_rest_day">>, courses: (courses.data ?? []) as Pick<Course, "id" | "title">[],
      cont: (cont.data ?? []) as unknown as Array<{ lesson_id: string; percent: number; lessons: { title: string } | null }> };
  }, [today]);

  const generate = async () => {
    setGen(true);
    const m = minutes === "" ? null : Number(minutes);
    const { error } = await supabase.rpc("generate_daily_plan", { p_date: today, p_minutes: m, p_source: "generator" });
    setGen(false);
    if (error) return toast(humanError(error), "err");
    if (m && profile && m !== profile.daily_minutes) { await supabase.from("profiles").update({ daily_minutes: m }).eq("id", profile.id); void refreshProfile(); }
    void reload();
  };

  const toggle = async (idx: number) => {
    if (!data?.plan) return;
    const items = data.plan.items.map((it, k) => (k === idx ? { ...it, done: !it.done } : it));
    const { error } = await supabase.from("daily_plans").update({ items }).eq("id", data.plan.id);
    if (error) return toast(humanError(error), "err");
    setData({ ...data, plan: { ...data.plan, items } });
  };

  const plan = data?.plan;
  const done = plan?.items.filter((i) => i.done).length ?? 0;
  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-6">
      <PageHeader title="Gündəlik dərslər" en="Daily lessons" desc="Gündəlik plan Asia/Baku vaxtı ilə qurulur: Python 25%, AI 30%, Praktika 25%, İngilis dili 20%. Həftədə 6 aktiv gün + 1 istirahət/təkrar günü. Plan yerinə yetirilməyəndə növbəti gün avtomatik uyğunlaşır."
        actions={<Button onClick={() => setAdding(true)}><Plus className="h-4 w-4" />Video dərs əlavə et</Button>} />
      {loading && <Loading />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {data && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <h2 className="font-semibold">{today}</h2>
              {plan && !plan.is_rest_day && <span className="text-xs">AI 45% · Kod 35% · EN 20%</span>}
              {plan && <Badge tone="QUEUED">{plan.total_minutes} dəq</Badge>}
              {plan?.adjusted_from && <Badge tone="PARTIAL">uyğunlaşdırılıb</Badge>}
              <div className="ml-auto flex items-center gap-2">
                <Select aria-label="Gündəlik müddət" value={minutes} onChange={(e) => setMinutes(e.target.value)} className="h-8 w-36 py-0 text-xs">
                  <option value="">Ayarlardan ({profile?.daily_minutes ?? 180} dəq)</option><option value="60">1 saat</option><option value="120">2 saat</option><option value="180">3 saat</option><option value="240">4 saat</option>
                </Select>
                <Button size="sm" onClick={() => void generate()} loading={gen}><RefreshCw className="h-3.5 w-3.5" />{plan ? "Yenilə" : "Plan qur"}</Button>
              </div>
            </div>
            {!plan ? <Empty title="Bu gün üçün plan yoxdur" hint="“Plan qur” və ya Ana paneldə BAŞLA." /> : plan.is_rest_day ? (
              <div className="rounded-lg bg-zinc-50 p-4 text-sm dark:bg-zinc-950">İstirahət / təkrar günü. {plan.items.length > 0 && "Yüngül təkrar:"}</div>
            ) : null}
            {plan && (
              <>
                <div className="my-3 flex items-center gap-3"><Progress value={(done / Math.max(1, plan.items.length)) * 100} /><span className="text-xs text-zinc-500">{done}/{plan.items.length}</span></div>
                <ul className="space-y-2">{plan.items.map((it, k) => <PlanRow key={`${it.id}-${k}`} item={it} onToggle={() => void toggle(k)} />)}</ul>
              </>
            )}
          </Card>
          <div className="space-y-4">
            <Card>
              <h3 className="mb-2 text-sm font-semibold">Davam edən dərslər</h3>
              {!data.cont.length ? <div className="text-xs text-zinc-500">Yoxdur. Kurslar bölməsindən dərs seçin.</div> :
                <ul className="space-y-1.5 text-sm">{data.cont.map((c) => <li key={c.lesson_id}><Link className="flex justify-between hover:underline" to={`/lesson/${c.lesson_id}`}><span className="truncate">{c.lessons?.title ?? "Dərs"}</span><span className="text-xs text-zinc-500">{c.percent}%</span></Link></li>)}</ul>}
            </Card>
            <Card>
              <h3 className="mb-2 text-sm font-semibold">Son 7 gün</h3>
              {!data.hist.length ? <div className="text-xs text-zinc-500">Hələ tarixçə yoxdur.</div> :
                <ul className="space-y-1.5 text-xs">{data.hist.map((h) => { const d = h.items.filter((i) => i.done).length; return (
                  <li key={h.plan_date} className="flex items-center gap-2"><span className="w-20 text-zinc-500">{h.plan_date}</span>{h.is_rest_day ? <span>istirahət</span> : <><Progress value={(d / Math.max(1, h.items.length)) * 100} /><span className="w-10 text-right">{d}/{h.items.length}</span></>}</li>); })}</ul>}
            </Card>
          </div>
        </div>
      )}
      <AddVideoLesson open={adding} onClose={() => setAdding(false)} courses={data?.courses ?? []} />
    </div>
  );
}

function PlanRow({ item, onToggle }: { item: PlanItem; onToggle: () => void }) {
  const [run, setRun] = useState<{ id: string; start: number } | null>(null);
  const [sec, setSec] = useState(0);
  const iv = useRef<ReturnType<typeof setInterval>>(undefined);
  useEffect(() => () => clearInterval(iv.current), []);
  const cat = (["python", "ai", "practice", "english", "review"].includes(item.category) ? item.category : "other");
  const start = async () => {
    const { data, error } = await supabase.from("learning_sessions").insert({ category: cat, lesson_id: item.lesson_id ?? null, note: item.title.slice(0, 200) }).select("id").single();
    if (error) return toast(humanError(error), "err");
    setRun({ id: data.id, start: Date.now() }); setSec(0); iv.current = setInterval(() => setSec((s) => s + 1), 1000);
  };
  const stop = async () => {
    if (!run) return;
    clearInterval(iv.current);
    const minutes = Math.min(720, Math.round((Date.now() - run.start) / 60000));
    const {error}=await supabase.from("learning_sessions").update({ ended_at: new Date().toISOString(), minutes }).eq("id", run.id);
    if (error) return toast(humanError(error),"err");
    setRun(null); toast(`${minutes} dəq qeyd olundu`);
  };
  const c = CAT[item.category] ?? CAT.other;
  return (
    <li className="flex items-center gap-3 rounded-lg border border-zinc-200 px-3 py-2 dark:border-zinc-800">
      <button onClick={onToggle} aria-label={item.done ? "Tamamlanmayıb kimi işarələ" : "Tamamlandı kimi işarələ"} aria-pressed={!!item.done}>
        {item.done ? <CheckCircle2 className="h-5 w-5 text-emerald-500" /> : <Circle className="h-5 w-5 text-zinc-300" />}
      </button>
      <span className={`h-2 w-2 shrink-0 rounded-full ${c.color}`} aria-hidden />
      <div className="min-w-0 flex-1">
        <div className={`break-words text-sm ${item.done ? "text-zinc-500 dark:text-zinc-400 line-through" : ""}`}>{item.title}{item.carried && <Badge tone="PARTIAL" className="ml-2">dünəndən</Badge>}</div>
        <div className="text-[11px] text-zinc-500">{c.az} · {item.minutes} dəq</div>
      </div>
      {item.lesson_id && <Link to={`/lesson/${item.lesson_id}`} className="text-xs text-accent-600 hover:underline">Dərs</Link>}
      {item.url && !item.lesson_id && <a href={item.url} target="_blank" rel="noopener noreferrer" aria-label="Link"><ExternalLink className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" /></a>}
      {run ? <Button size="sm" onClick={() => void stop()}><Pause className="h-3.5 w-3.5" />{Math.floor(sec / 60)}:{String(sec % 60).padStart(2, "0")}</Button>
        : <Button size="sm" variant="ghost" onClick={() => void start()} aria-label="Taymeri başlat"><Play className="h-3.5 w-3.5" /></Button>}
    </li>
  );
}
