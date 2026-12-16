import { ExternalLink } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Button, Card, PageHeader, cx, toast } from "../components/ui";
import { LABS } from "../data/practice";
import { ROADMAP } from "../data/roadmap";
import { humanError, supabase } from "../lib/supabase";
import type { Course } from "../lib/types";
import { useAuth } from "../state/auth";
import { useAsync } from "../state/useAsync";

export default function Roadmap() {
  const { profile, refreshProfile } = useAuth();
  const cur = profile?.current_month ?? 1;
  const [open, setOpen] = useState(cur);
  const { data } = useAsync(async () => {
    const { data } = await supabase.from("courses").select("id,slug,title,official_url").is("owner_id", null);
    return (data ?? []) as Pick<Course, "id" | "slug" | "title" | "official_url">[];
  }, []);
  const setMonth = async (m: number) => {
    if (!profile) return;
    const { error } = await supabase.from("profiles").update({ current_month: m }).eq("id", profile.id);
    if (error) return toast(humanError(error), "err");
    await refreshProfile(); toast(`Cari ay: ${m}`);
  };
  const m = ROADMAP.find((x) => x.month === open)!;
  const lab = LABS[m.month - 1]!;
  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-6">
      <PageHeader title="Təhsil planı" en="6-month roadmap" desc="Məqsəd: Applied AI / AI Automation Engineer. 6 mərhələ hədəfdir, son tarix deyil. Sertifikat şərtləri və bacarıq yoxlaması tamamlananda növbəti mərhələyə keçin." />
      <div className="mb-4 grid grid-cols-3 gap-2 sm:grid-cols-6" role="group" aria-label="Aylar">
        {ROADMAP.map((x) => (
          <button key={x.month} aria-pressed={open === x.month} onClick={() => setOpen(x.month)}
            className={cx("rounded-xl border px-3 py-2 text-left text-xs transition", open === x.month ? "border-accent-500 bg-accent-50 dark:bg-accent-500/10" : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900")}>
            <div className="flex items-center justify-between font-semibold">Ay {x.month}{x.month === cur && <Badge tone="RUNNING">indi</Badge>}</div>
            <div className="mt-0.5 line-clamp-2 text-zinc-700 dark:text-zinc-300">{x.title}</div>
          </button>
        ))}
      </div>
      <Card>
        <h2 className="text-lg font-semibold">Ay {m.month}: {m.title}</h2>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{m.goal}</p>
        <p className="mt-3 text-sm"><strong>{lab.level} · İlkin bilik</strong> — {lab.entry}</p>
        <div className="mt-2 flex flex-wrap gap-3">{lab.links.map(([label,url])=><a className="text-sm underline" key={url} href={url} target="_blank" rel="noopener noreferrer">{label}</a>)}</div>
        <div className="mt-4 grid gap-5 md:grid-cols-2">
          <section><h3 className="mb-2 text-sm font-semibold">Kurslar</h3><ul className="space-y-1 text-sm">{m.courses.map((s) => { const c = data?.find((x) => x.slug === s); return <li key={s}>{c ? <Link to={`/courses/${c.id}`} className="text-accent-600 hover:underline">{c.title}</Link> : <span className="text-zinc-500">{s} (kataloqda yoxdur)</span>}{c && <a aria-label={c.title+" — rəsmi səhifə"} href={c.official_url} target="_blank" rel="noopener noreferrer" className="ml-1 inline-block align-middle text-zinc-500 dark:text-zinc-400"><ExternalLink className="h-3 w-3" /></a>}</li>; })}</ul></section>
          <section><h3 className="mb-2 text-sm font-semibold">Mövzular</h3><div className="flex flex-wrap gap-1.5">{m.topics.map((t) => <span key={t} className="rounded-md bg-zinc-100 px-2 py-0.5 text-xs dark:bg-zinc-800">{t}</span>)}</div></section>
          <section><h3 className="mb-2 text-sm font-semibold">Həftəlik plan</h3><ol className="list-decimal space-y-1 pl-5 text-sm">{m.weekly.map((w,i) => <li key={w}>{w}<div className="mb-2 text-zinc-600 dark:text-zinc-300">{lab.weeks[i]}</div></li>)}</ol></section>
          <section><h3 className="mb-2 text-sm font-semibold">Gündəlik</h3><p className="text-sm text-zinc-600 dark:text-zinc-400">{profile?.daily_minutes ?? 180} dəq: AI 45% · Proqramlaşdırma 35% (nəzəriyyə 20%, praktika 15%) · Texniki ingilis 20%. Bazar — istirahət/təkrar.</p></section>
          <section><h3 className="mb-2 text-sm font-semibold">Layihə</h3><p className="text-sm">{m.project}</p><Link to="/projects" className="text-xs text-accent-600 hover:underline">Layihələr</Link></section>
          <section><h3 className="mb-2 text-sm font-semibold">İmtahan</h3><p className="text-sm">{m.exam}</p><Link to="/exams" className="text-xs text-accent-600 hover:underline">İmtahanlar</Link></section>
          <section className="md:col-span-2"><h3 className="mb-2 text-sm font-semibold">Bacarıq yoxlaması (ayın sonu)</h3><ul className="space-y-1 text-sm">{m.assessment.map((a) => <li key={a} className="flex gap-2"><span className="text-zinc-500 dark:text-zinc-400">□</span>{a}</li>)}</ul></section>
        </div>
        <div className="mt-5 flex flex-wrap gap-2 border-t border-zinc-200 pt-4 dark:border-zinc-800">
          {m.month !== cur && <Button variant="primary" onClick={() => void setMonth(m.month)}>Cari ay et (Ay {m.month})</Button>}
          {m.month === cur && cur < 6 && <Button onClick={() => void setMonth(cur + 1)}>Hazıram — Ay {cur + 1}-ə keç</Button>}
        </div>
      </Card>
    </div>
  );
}
