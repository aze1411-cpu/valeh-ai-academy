import { ExternalLink, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Button, Card, Empty, ErrorState, Field, Input, Loading, Modal, PageHeader, Progress, Select, toast } from "../components/ui";
import { humanError, supabase } from "../lib/supabase";
import type { Course } from "../lib/types";
import { useAuth } from "../state/auth";
import { useAsync } from "../state/useAsync";

export const CERT_LABEL: Record<string, string> = {
  free_certificate: "Pulsuz sertifikat", free_badge: "Pulsuz nişan (badge)", paid_verified: "Ödənişli verified", none: "Sertifikat yoxdur", unknown: "Sertifikat: təsdiqlənməyib",
};
export const FREE_LABEL: Record<string, string> = { yes: "Pulsuz", no: "Ödənişli", partial: "Qismən pulsuz", unknown: "Qiymət: təsdiqlənməyib" };

export async function loadCourseProgress(): Promise<Record<string, { total: number; done: number }>> {
  const [l, p] = await Promise.all([supabase.from("lessons").select("id,course_id"), supabase.from("lesson_progress").select("lesson_id,status")]);
    for(const response of [l, p]) if(response.error) throw response.error;
  const doneSet = new Set((p.data ?? []).filter((x) => x.status === "completed").map((x) => x.lesson_id));
  const out: Record<string, { total: number; done: number }> = {};
  for (const x of l.data ?? []) { const o = (out[x.course_id] ??= { total: 0, done: 0 }); o.total++; if (doneSet.has(x.id)) o.done++; }
  return out;
}

export default function Courses() {
  const [month, setMonth] = useState<string>("all");
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const { data, error, loading, reload } = useAsync(async () => {
    const { data, error } = await supabase.from("courses").select("*").order("roadmap_month", { nullsFirst: false }).order("title");
    if (error) throw error;
    return { courses: data as Course[], progress: await loadCourseProgress() };
  }, []);
  const list = useMemo(() => (data?.courses ?? []).filter((c) => (month === "all" || (month === "core" && !c.owner_id && c.roadmap_month !== null && c.course_free === "yes" && c.certificate_type === "free_certificate") || (month === "optional" && (c.roadmap_month === null || !!c.owner_id)) || String(c.roadmap_month) === month) && `${c.title} ${c.institution}`.toLowerCase().includes(q.toLowerCase())), [data, month, q]);

  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-6">
      <PageHeader title="Kurslar" en="Courses" desc="Əsas proqram və əlavə resurslar ayrıdır. Yalnız pulsuz təhsil və sertifikat kateqoriyasındakı kurslar əsas plana daxildir."
        actions={<Button variant="primary" onClick={() => setAdding(true)}><Plus className="h-4 w-4" />Kurs əlavə et</Button>} />
      <div className="mb-4 flex flex-wrap gap-2">
        <Input placeholder="Axtar…" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-xs" aria-label="Kurs axtarışı" />
        <Select value={month} onChange={(e) => setMonth(e.target.value)} className="w-40" aria-label="Ay filtri">
          <option value="all">Bütün kurslar</option><option value="core">Əsas proqram</option><option value="optional">Əlavə resurslar</option>{[1, 2, 3, 4, 5, 6].map((m) => <option key={m} value={m}>Ay {m}</option>)}
        </Select>
      </div>
      {loading && <Loading />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {data && !data.courses.length && <Empty title="Kurs kataloqu boşdur" hint="Kataloq miqrasiyası (seed) hələ serverə tətbiq olunmayıb. Öz kursunuzu əlavə edə bilərsiniz." />}
      <div className="grid gap-3 md:grid-cols-2">
        {list.map((c) => {
          const p = data?.progress[c.id];
          const pct = p && p.total ? (p.done / p.total) * 100 : 0;
          return (
            <Card key={c.id} className="flex flex-col">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs text-zinc-500">{c.institution}{c.roadmap_month ? ` · Ay ${c.roadmap_month}` : " · Əlavə resurs"}{c.owner_id ? " · şəxsi" : ""}</div>
                  <Link to={`/courses/${c.id}`} className="font-semibold hover:underline">{c.title}</Link>
                </div>
                <a href={c.official_url} target="_blank" rel="noopener noreferrer" aria-label="Rəsmi səhifə" className="shrink-0 rounded-md p-1 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"><ExternalLink className="h-4 w-4" /></a>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Badge tone={c.course_free === "yes" ? "VERIFIED" : c.course_free === "unknown" ? "NOT_CONFIGURED" : "PARTIAL"}>{FREE_LABEL[c.course_free] ?? c.course_free}</Badge>
                <Badge tone={c.certificate_type === "free_certificate" || c.certificate_type === "free_badge" ? "VERIFIED" : "QUEUED"}>{CERT_LABEL[c.certificate_type] ?? c.certificate_type}</Badge>
                <Badge tone="QUEUED">{c.level}</Badge>{c.duration && <Badge tone="QUEUED">{c.duration}</Badge>}
              </div>
              {c.verification_note && <p className="mt-2 line-clamp-2 text-xs text-zinc-500">{c.verification_note}</p>}
              <div className="mt-auto pt-3">
                <div className="mb-1 flex justify-between text-[11px] text-zinc-500"><span>İrəliləyiş</span><span>{p?.total ? `${p.done}/${p.total} dərs` : "dərs yoxdur"}{c.verified_at && ` · yoxlanılıb ${c.verified_at}`}</span></div>
                <Progress value={pct} label={`${c.title} irəliləyiş`} />
              </div>
            </Card>
          );
        })}
      </div>
      <AddCourse open={adding} onClose={() => setAdding(false)} onSaved={reload} />
    </div>
  );
}

function AddCourse({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: () => void }) {
  const { userId } = useAuth();
  const [f, setF] = useState({ title: "", institution: "", official_url: "", level: "beginner", duration: "", course_free: "unknown", certificate_type: "unknown", roadmap_month: "" });
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    const slug = f.title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || `course-${Date.now()}`;
    const { error } = await supabase.from("courses").insert({ ...f, owner_id: userId, slug, roadmap_month: f.roadmap_month ? Number(f.roadmap_month) : null, duration: f.duration || null });
    setBusy(false);
    if (error) return toast(humanError(error), "err");
    toast("Kurs əlavə olundu"); onSaved(); onClose();
  };
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <Modal open={open} onClose={onClose} title="Kurs əlavə et">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Ad"><Input value={f.title} onChange={set("title")} /></Field>
        <Field label="Təşkilat"><Input value={f.institution} onChange={set("institution")} /></Field>
        <div className="sm:col-span-2"><Field label="Rəsmi link (https://)"><Input type="url" value={f.official_url} onChange={set("official_url")} /></Field></div>
        <Field label="Səviyyə"><Select value={f.level} onChange={set("level")}><option>beginner</option><option>intermediate</option><option>advanced</option></Select></Field>
        <Field label="Müddət"><Input value={f.duration} onChange={set("duration")} placeholder="məs. 10 həftə" /></Field>
        <Field label="Pulsuz?"><Select value={f.course_free} onChange={set("course_free")}>{Object.entries(FREE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
        <Field label="Sertifikat"><Select value={f.certificate_type} onChange={set("certificate_type")}>{Object.entries(CERT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
        <Field label="Ay (1–6)"><Select value={f.roadmap_month} onChange={set("roadmap_month")}><option value="">—</option>{[1, 2, 3, 4, 5, 6].map((m) => <option key={m}>{m}</option>)}</Select></Field>
      </div>
      <Button className="mt-4" variant="primary" loading={busy} disabled={!f.title || !f.institution || !/^https:\/\//.test(f.official_url)} onClick={() => void save()}>Saxla</Button>
    </Modal>
  );
}
