import { Badge, Card, ErrorState, Loading, PageHeader, Progress } from "../components/ui";
import { supabase } from "../lib/supabase";
import { bakuDate } from "../lib/time";
import { useAuth } from "../state/auth";
import { useAsync } from "../state/useAsync";

const CATS: Array<[string, string, string]> = [["python", "Proqramlaşdırma", "bg-sky-500"], ["ai", "AI", "bg-violet-500"], ["practice", "Praktika", "bg-emerald-500"], ["english", "İngilis", "bg-amber-500"], ["review", "Təkrar", "bg-zinc-400"], ["other", "Digər", "bg-zinc-300"]];

export default function Stats() {
  const { profile } = useAuth();
  const demo = !!profile?.demo_mode;
  const { data, error, loading, reload } = useAsync(async () => {
    const since = new Date(Date.now() - 14 * 86400_000).toISOString();
    const [s, lp, l, v, r, qa, t, plans] = await Promise.all([
      supabase.from("learning_sessions").select("category,minutes,started_at,is_demo").gte("started_at", since),
      supabase.from("lesson_progress").select("status"),
      supabase.from("lessons").select("id", { count: "exact", head: true }),
      supabase.from("vocabulary").select("status,times_forgotten"),
      supabase.from("reviews").select("grade,reviewed_at").gte("reviewed_at", since),
      supabase.from("quiz_attempts").select("score,max_score,is_demo,created_at"),
      supabase.from("agent_tasks").select("agent_id,status"),
      supabase.from("daily_plans").select("plan_date,items,is_rest_day").gte("plan_date", bakuDate(new Date(Date.now() - 14 * 86400_000))),
    ]);
    for(const response of [s, lp, l, v, r, qa, t, plans]) if(response.error) throw response.error;
    return { sessions: (s.data ?? []).filter((x) => x.is_demo === demo), lp: lp.data ?? [], lessons: l.count ?? 0, vocab: v.data ?? [], reviews: r.data ?? [], quiz: (qa.data ?? []).filter((x) => x.is_demo === demo), tasks: t.data ?? [], plans: plans.data ?? [] };
  }, [demo]);
  if (loading) return <div className="p-6"><Loading /></div>;
  if (error || !data) return <div className="p-6"><ErrorState error={error ?? ""} onRetry={reload} /></div>;
  const days = Array.from({ length: 14 }, (_, i) => bakuDate(new Date(Date.now() - (13 - i) * 86400_000)));
  const byDay = days.map((d) => ({ d, m: data.sessions.filter((s) => bakuDate(new Date(s.started_at)) === d).reduce((a, s) => a + s.minutes, 0) }));
  const maxDay = Math.max(60, ...byDay.map((x) => x.m));
  const total = data.sessions.reduce((a, s) => a + s.minutes, 0);
  const byCat = CATS.map(([k, l, c]) => ({ k, l, c, m: data.sessions.filter((s) => s.category === k).reduce((a, s) => a + s.minutes, 0) }));
  const minutesFor=(...keys:string[])=>byCat.filter(x=>keys.includes(x.k)).reduce((n,x)=>n+x.m,0);
  const split=[minutesFor("ai"),minutesFor("python","practice"),minutesFor("english")];
  const study=split.reduce((x,y)=>x+y,0);
  const completed = data.lp.filter((x) => x.status === "completed").length;
  const learned = data.vocab.filter((x) => x.status === "learned").length;
  const quizAvg = data.quiz.length ? Math.round((data.quiz.reduce((a, q) => a + q.score / q.max_score, 0) / data.quiz.length) * 100) : null;
  const recall = data.reviews.length ? Math.round((data.reviews.filter((r) => r.grade >= 3).length / data.reviews.length) * 100) : null;
  const planRate = data.plans.filter((p) => !p.is_rest_day && (p.items as unknown[]).length).map((p) => (p.items as Array<{ done?: boolean }>).filter((i) => i.done).length / (p.items as unknown[]).length);
  const planAvg = planRate.length ? Math.round((planRate.reduce((a, b) => a + b, 0) / planRate.length) * 100) : null;
  const tile = (label: string, value: string, sub?: string) => <Card><div className="text-xs text-zinc-500">{label}</div><div className="mt-1 text-2xl font-semibold">{value}</div>{sub && <div className="text-xs text-zinc-500">{sub}</div>}</Card>;
  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-6">
      <PageHeader title="Statistika" en="Statistics" desc={<>Dərs vaxtı son 14 günü, ümumi göstəricilər bütün dövrü əhatə edir. {demo ? <Badge tone="DEMO">DEMO məlumat göstərilir</Badge> : "Demo məlumat ayrıca saxlanılır və burada qarışdırılmır."}</>} />
      <Card className="mb-4"><h2 className="mb-2 font-semibold">Hədəf və faktiki dərs vaxtı</h2>
        {["AI","Proqramlaşdırma və praktika","Texniki ingilis"].map((name,i)=><div className="mb-2 text-sm" key={name}>
          {name} · hədəf {[45,35,20][i]}% · faktiki {study?Math.round(100*split[i]!/study)+"%":"—"} ({split[i]} dəq)
          <progress aria-label={name} className="block h-2 w-full" value={split[i]} max={study||1}/>
        </div>)}<p className="text-xs">Son 14 gün. Təkrar və digər vaxt ayrıca hesablanır.</p></Card>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {tile("Öyrənmə vaxtı", `${Math.round(total / 6) / 10} saat`, `${total} dəq / 14 gün`)}
        {tile("Tamamlanmış dərslər", `${completed}`, `${data.lessons} dərsdən`)}
        {tile("Öyrənilmiş sözlər", `${learned}`, `${data.vocab.length} termindən`)}
        {tile("Plan icrası", planAvg == null ? "—" : `${planAvg}%`, "orta gündəlik")}
        {tile("Test ortalaması", quizAvg == null ? "—" : `${quizAvg}%`, `${data.quiz.length} cəhd`)}
        {tile("Flashcard yaddaşı", recall == null ? "—" : `${recall}%`, `${data.reviews.length} təkrar`)}
        {tile("Tez-tez unudulan", `${data.vocab.filter((v) => v.times_forgotten >= 2).length}`, "termin")}
        {tile("Agent tapşırıqları", `${data.tasks.filter((t) => t.status === "COMPLETED").length}`, `${data.tasks.length} ümumi · ${data.tasks.filter((t) => ["BLOCKED", "FAILED"].includes(t.status)).length} bloklanıb`)}
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="mb-3 text-sm font-semibold">Gündəlik dəqiqələr</h2>
          {total === 0 ? <div className="py-8 text-center text-sm text-zinc-500">Hələ qeyd olunmuş öyrənmə vaxtı yoxdur. Dərs və plan səhifələrindəki taymerdən istifadə edin.</div> : (
            <div className="flex h-40 items-end gap-1" role="img" aria-label="Son 14 günün öyrənmə dəqiqələri">
              {byDay.map((x) => <div key={x.d} className="group flex flex-1 flex-col items-center gap-1"><div className="w-full rounded-t bg-accent-500/80 transition-all group-hover:bg-accent-500" style={{ height: `${(x.m / maxDay) * 100}%`, minHeight: x.m ? 2 : 0 }} title={`${x.d}: ${x.m} dəq`} /><span className="text-[9px] text-zinc-500">{x.d.slice(8)}</span></div>)}
            </div>
          )}
        </Card>
        <Card>
          <h2 className="mb-3 text-sm font-semibold">Kateqoriyalar <span className="text-xs font-normal text-zinc-500">hədəf: 25/30/25/20</span></h2>
          <ul className="space-y-2.5">{byCat.filter((c) => c.k !== "other" || c.m).map((c) => <li key={c.k}><div className="mb-1 flex justify-between text-xs"><span>{c.l}</span><span className="text-zinc-500">{c.m} dəq · {total ? Math.round((c.m / total) * 100) : 0}%</span></div><Progress value={total ? (c.m / total) * 100 : 0} label={c.l} /></li>)}</ul>
        </Card>
      </div>
    </div>
  );
}
