import { CheckCircle2, Circle, Download, ExternalLink } from "lucide-react";
import { Badge, Button, Card, Empty, ErrorState, Input, Loading, PageHeader, Select, toast } from "../components/ui";
import { LABS, ready } from "../data/practice";
import { PORTFOLIO } from "../data/portfolio";
import { humanError, supabase } from "../lib/supabase";
import { useAsync } from "../state/useAsync";

interface Project { id: string; slug: string; title: string; month: number | null; goal: string | null; skills: string[]; milestones: Array<{ title: string; done: boolean }>; repo_url: string | null; demo_url: string | null; status: string }

export default function Projects() {
  const { data, error, loading, reload, setData } = useAsync(async () => {
    const { data, error } = await supabase.from("portfolio_projects").select("*").order("month");
    if (error) throw error;
    return data as Project[];
  }, []);
  const seed = async () => {
    const have = new Set((data ?? []).map((p) => p.slug));
    const rows = PORTFOLIO.filter((p) => !have.has(p.slug)).map((p) => ({ slug: p.slug, title: p.title, month: p.month, goal: p.goal, skills: p.skills, milestones: p.milestones.map((t) => ({ title: t, done: false })) }));
    if (!rows.length) return toast("Artıq əlavə olunub", "info");
    const { error } = await supabase.from("portfolio_projects").insert(rows);
    toast(error ? humanError(error) : `${rows.length} portfolio layihəsi əlavə olundu`, error ? "err" : "ok"); void reload();
  };
  const update = async (p: Project, patch: Partial<Project>) => {
    if (patch.status === "done" && !ready(p)) return toast("Bütün mərhələləri bitir, GitHub və demo keçidlərini saxla.", "err");
    const { error } = await supabase.from("portfolio_projects").update(patch).eq("id", p.id);
    if (error) return toast(humanError(error), "err");
    setData((data ?? []).map((x) => (x.id === p.id ? { ...x, ...patch } : x)));
  };
  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-6">
      <PageHeader title="Layihələr" en="Portfolio projects" desc="6 ay ərzində 6 portfolio layihəsi. Hər layihənin mərhələləri, GitHub və demo linkləri." actions={<Button onClick={() => void seed()}><Download className="h-4 w-4" />6 layihəni əlavə et</Button>} />
      <Card className="mb-4">
        <h2 className="font-semibold">Karyera və bacarıq yoxlaması</h2>
        <p className="my-2 text-sm">GitHub-da README-yə məqsədi, quraşdırma və test əmrlərini, nümunə girişi, ölçülmüş nəticəni və məhdudiyyəti yaz. Şəxsi məlumatları sil. 2 dəqiqəlik demoda uğurlu və xətalı ssenarini göstər.</p>
        {["Applied AI Engineer","AI Automation Engineer"].map((role,i)=>{
          const track=i===0?[3,5,6]:[1,2,4,6];
          const evidence=(data??[]).filter(p=>track.includes(p.month??0)&&p.status==="done"&&ready(p));
          return <details key={role} className="border-t border-zinc-200 py-2 text-sm dark:border-zinc-700">
            <summary className="cursor-pointer font-medium">{role} · {evidence.length}/{track.length} təqdimat</summary>
            <p className="my-2">{i===0?"P3, P5, P6 · retrieval, model seçimi, evaluation və API. Müsahibədə metrik və səhv təhlilini müdafiə et.":"P1, P2, P4, P6 · input, API, agent və monitorinq. Müsahibədə timeout, dublikat və insan təsdiqini izah et."}</p>
            <p>LinkedIn Featured bölməsinə sınaqdan keçirdiyin repoları əlavə et. CV-də öz rolunu, texnologiyanı, ölçdüyün nəticəni və sübut linkini göstər. Sertifikat üçün rəsmi təsdiq tələb olunur.</p>
            <p className="my-2">Freelance məşqi üçün işin həcmini, təhvil tarixini və qəbul testini yaz. Demo və bir düzəliş nümunəsi hazırla. Simulyasiyanı müştəri işi kimi təqdim etmə.</p>
            {evidence.length===0?<p>Hələ sübut linkli təqdimat yoxdur.</p>:evidence.map(p=><p key={p.id}><a className="underline" href={p.repo_url!} target="_blank" rel="noopener noreferrer">{p.title}</a> · öz qiymətləndirmən</p>)}
          </details>;
        })}
      </Card>
      {loading && <Loading />}{error && <ErrorState error={error} onRetry={reload} />}
      {data && !data.length && <Empty title="Layihə yoxdur" hint="“6 layihəni əlavə et” — roadmap layihələri yaradılır." />}
      <div className="grid gap-3 md:grid-cols-2">
        {data?.map((p) => {
          const lab=LABS[(PORTFOLIO.find(x=>x.slug===p.slug)?.month??0)-1];
          const done = p.milestones.filter((m) => m.done).length;
          return (
            <Card key={p.id}>
              <div className="flex flex-wrap items-start justify-between gap-2"><div><div className="text-xs text-zinc-500">Ay {p.month}</div><div className="font-semibold">{p.title}</div></div>
                <Select aria-label="Status" className="h-8 w-32 py-0 text-xs" value={p.status} onChange={(e) => void update(p, { status: e.target.value })}><option value="planned">planlaşdırılıb</option><option value="in_progress">davam edir</option><option value="done" disabled={!ready(p)}>bitib</option><option value="paused">fasilə</option></Select></div>
              <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{p.goal}</p>
              <div className="mt-2 flex flex-wrap gap-1">{p.skills.map((s) => <Badge key={s} tone="QUEUED">{s}</Badge>)}</div>
              <ul className="mt-3 space-y-1">{p.milestones.map((m, k) => (
                <li key={k}><button className="flex items-center gap-2 text-sm" aria-pressed={m.done} onClick={() => void update(p, { milestones: p.milestones.map((x, j) => (j === k ? { ...x, done: !x.done } : x)) })}>
                  {m.done ? <CheckCircle2 className="h-4 w-4 text-emerald-500" /> : <Circle className="h-4 w-4 text-zinc-300" />}<span className={m.done ? "text-zinc-500 dark:text-zinc-400 line-through" : ""}>{m.title}</span></button></li>))}</ul>
              <div className="mt-2 text-xs text-zinc-500">{done}/{p.milestones.length} mərhələ</div>
              {lab && <details className="mt-3 text-sm"><summary className="cursor-pointer font-medium">Qəbul meyarları və müsahibə</summary>
                <ol className="my-2 list-decimal space-y-1 pl-5">{lab.checks.map(x=><li key={x}>{x} · 20 bal</li>)}</ol>
                <p>README və işlək demo · 20 bal. Qərarını öz sözlərinlə izah et · 20 bal. Hər meyar üçün sübutu README-də göstər. 80/100-dən aşağı nəticədə çatışmayan hissəni yenidən sına.</p>
                <p className="mt-2"><b>Müsahibə</b> · {lab.interview}</p><p><b>Freelance məşqi</b> · {lab.brief}</p>
                <p className="mt-2">{ready(p)?"Mərhələlər və keçidlər qeyd olunub. Nəticəni özün yoxla.":"Təhvil üçün mərhələləri tamamla, GitHub və demo linklərini saxla."}</p>
              </details>}
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <Input aria-label="GitHub repo linki" placeholder="https://github.com/…" defaultValue={p.repo_url ?? ""} onBlur={(e) => { const v = e.target.value.trim(); if (v !== (p.repo_url ?? "") && (!v || v.startsWith("https://"))) void update(p, { repo_url: v || null }); }} />
                <Input aria-label="Demo linki" placeholder="Demo https://…" defaultValue={p.demo_url ?? ""} onBlur={(e) => { const v = e.target.value.trim(); if (v !== (p.demo_url ?? "") && (!v || v.startsWith("https://"))) void update(p, { demo_url: v || null }); }} />
              </div>
              {p.repo_url && <a className="mt-2 inline-flex items-center gap-1 text-xs text-accent-600 hover:underline" href={p.repo_url} target="_blank" rel="noopener noreferrer">Repo <ExternalLink className="h-3 w-3" /></a>}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
