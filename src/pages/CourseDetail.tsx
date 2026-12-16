import { CheckCircle2, Circle, ExternalLink, PlayCircle, Plus } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Badge, Button, Card, Empty, ErrorState, Field, Input, Loading, Modal, PageHeader, Select, toast } from "../components/ui";
import { humanError, callBridge, supabase } from "../lib/supabase";
import type { Course, Lesson, LessonProgress } from "../lib/types";
import { parseYouTube } from "../lib/youtube";
import { useAuth } from "../state/auth";
import { useAsync } from "../state/useAsync";
import { credentialPages } from "../lib/study";
import { CERT_LABEL, FREE_LABEL } from "./Courses";

interface Module { id: string; position: number; title: string; official_url: string | null }

export default function CourseDetail() {
  const { id } = useParams();
  const [adding, setAdding] = useState(false);
  const { data, error, loading, reload } = useAsync(async () => {
    const [c, m, l, p] = await Promise.all([
      supabase.from("courses").select("*").eq("id", id!).single(),
      supabase.from("course_modules").select("id,position,title,official_url").eq("course_id", id!).order("position"),
      supabase.from("lessons").select("*").eq("course_id", id!).order("position"),
      supabase.from("lesson_progress").select("*"),
    ]);
    for(const response of [c, m, l, p]) if(response.error) throw response.error;
    return { course: c.data as Course, modules: (m.data ?? []) as Module[], lessons: (l.data ?? []) as Lesson[], progress: (p.data ?? []) as LessonProgress[] };
  }, [id]);
  if (loading) return <div className="p-6"><Loading /></div>;
  if (error || !data) return <div className="p-6"><ErrorState error={error ?? "Tapılmadı"} onRetry={reload} /></div>;
  const { course: c, modules, lessons, progress } = data;
  const st = (lid: string) => progress.find((p) => p.lesson_id === lid);
  const byModule = (mid: string | null) => lessons.filter((l) => l.module_id === mid);
  const rows: Array<[string, string | null]> = [
    ["Təşkilat", c.institution], ["Səviyyə", c.level], ["Ön şərtlər", c.prerequisites], ["Müddət", c.duration], ["Dil", c.language],
    ["Pulsuzdur?", FREE_LABEL[c.course_free]], ["Sertifikat", CERT_LABEL[c.certificate_type]], ["Sertifikat şərtləri", c.certificate_terms],
    ["Qeydiyyat", c.registration], ["Dərslər", c.has_lessons ? "var" : "yoxdur"], ["Praktika", c.has_practice ? "var" : "yoxdur"], ["Son yoxlama", c.verified_at],
  ];
  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-6">
      <PageHeader title={c.title} desc={c.verification_note ?? undefined}
        actions={<>
          <a href={c.official_url} target="_blank" rel="noopener noreferrer"><Button><ExternalLink className="h-4 w-4" />Rəsmi səhifə</Button></a>
          <Button variant="primary" onClick={() => setAdding(true)}><Plus className="h-4 w-4" />Video dərs əlavə et</Button>
        </>} />
      {c.slug==="cs336" && <a className="mb-3 inline-block text-sm underline" href="https://www.youtube.com/watch?list=PLoROMvodv4rMqXOcazWaTUHhq-yembLCV&v=JuoVZkPBiKk" target="_blank" rel="noopener noreferrer">Stanford · Spring 2026 video dərsləri</a>}
      {c.academic_policy_url && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          Akademik dürüstlük: rəsmi tapşırıqları AI həll etmir. <a className="underline" href={c.academic_policy_url} target="_blank" rel="noopener noreferrer">Rəsmi qayda</a> · Köməkçi: <a className="underline" href="https://cs50.ai/" target="_blank" rel="noopener noreferrer">cs50.ai</a>
        </div>
      )}
      <Card className="mb-5"><dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">{rows.map(([k, v]) => <div key={k} className="flex gap-2"><dt className="w-36 shrink-0 text-zinc-500">{k}</dt><dd className="min-w-0 break-words">{v||"UNKNOWN"}</dd></div>)}</dl></Card>
      {c.certificate_type==="free_certificate" && <div className="mb-4 flex flex-wrap gap-3 text-sm">{credentialPages(c.slug,c.official_url,c.certificate_terms).map(url=><a key={url} className="underline" href={url} target="_blank" rel="noopener noreferrer">Sertifikat şərtləri{c.slug==="kaggle-learn"?" · "+url.split("/").pop():""}</a>)}</div>}
      {lessons.length>0 && <p className="mb-3 text-sm text-zinc-600 dark:text-zinc-300">Proqram səhifəsi açılarsa, bölmədə dərsin adını seç. Rəsmi məşq və imtahanlar təminatçının saytında aparılır.</p>}
      {!lessons.length && <Empty title="Bu kursda hələ dərs yoxdur" hint="Rəsmi səhifədən kursa başlayın. Academy daxilində dərs siyahısı hələ əlavə edilməyib; kurs tamamlanması təminatçının qaydalarına əsaslanır." />}
      {[...modules.map((m) => ({ id: m.id, title: m.title, url: m.official_url })), { id: null as string | null, title: "Əlavə dərslər", url: null }].map((m) => {
        const ls = byModule(m.id);
        if (!ls.length && m.id === null) return null;
        return (
          <section key={m.id ?? "none"} className="mb-4">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold">{m.title}{m.url && <a href={m.url} target="_blank" rel="noopener noreferrer" aria-label={m.title+" · mənbə"} className="text-zinc-500 dark:text-zinc-400 hover:text-zinc-600"><ExternalLink className="h-3.5 w-3.5" /></a>}</h2>
            {!ls.length ? <div className="text-xs text-zinc-500">Dərs yoxdur</div> : (
              <ul className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900/60">
                {ls.map((l) => {
                  const s = st(l.id);
                  return (
                    <li key={l.id}>
                      <Link to={`/lesson/${l.id}`} className="flex items-center gap-3 px-3 py-2.5 text-sm hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
                        {s?.status === "completed" ? <CheckCircle2 className="h-4 w-4 text-emerald-500" /> : s?.status === "in_progress" ? <PlayCircle className="h-4 w-4 text-accent-500" /> : <Circle className="h-4 w-4 text-zinc-300" />}
                        <span className="flex-1">{l.title}</span>
                        {l.video_url && <Badge tone="QUEUED">video</Badge>}
                        {s && <span className="text-xs text-zinc-500">{s.percent}%</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
      <AddVideoLesson open={adding} onClose={() => setAdding(false)} courses={[c]} modules={modules} onSaved={reload} />
    </div>
  );
}

export function AddVideoLesson({ open, onClose, courses, modules = [], onSaved }: { open: boolean; onClose: () => void; courses: Pick<Course, "id" | "title">[]; modules?: Module[]; onSaved?: () => void }) {
  const { userId } = useAuth();
  const nav = useNavigate();
  const [url, setUrl] = useState(""); const [title, setTitle] = useState(""); const [courseId, setCourseId] = useState(""); const [moduleId, setModuleId] = useState("");
  const [busy, setBusy] = useState(false); const [info, setInfo] = useState<string | null>(null);
  const yt = parseYouTube(url);
  const fetchTitle = async () => {
    if (!yt.videoId && !yt.playlistId) return;
    try { const r = await callBridge<{ ok: boolean; title?: string; author?: string }>({ action: "source_info", url }); if (r.ok) { setTitle(r.title ?? ""); setInfo(`${r.author ?? ""} · YouTube oEmbed`); } else setInfo("Başlıq alınmadı — əl ilə yazın."); }
    catch { setInfo("Bridge əlçatan deyil — başlığı əl ilə yazın."); }
  };
  const save = async () => {
    setBusy(true);
    const cid = courseId || courses[0]?.id;
    const { data, error } = await supabase.from("lessons").insert({ owner_id: userId, course_id: cid, module_id: moduleId || null, position: 1000, title: title.trim() || "Video dərs", video_url: url.trim(), youtube_id: yt.videoId }).select("id").single();
    setBusy(false);
    if (error) return toast(humanError(error), "err");
    toast("Dərs əlavə olundu"); onSaved?.(); onClose(); nav(`/lesson/${data.id}`);
  };
  return (
    <Modal open={open} onClose={onClose} title="Video dərs əlavə et (YouTube)">
      <div className="space-y-3">
        <Field label="Video və ya playlist linki" hint={yt.videoId ? `Video ID: ${yt.videoId}${yt.playlistId ? ` · Playlist: ${yt.playlistId}` : ""}` : yt.playlistId ? `Playlist: ${yt.playlistId} (konkret video linki daha yaxşıdır)` : "https://www.youtube.com/watch?v=…"}>
          <Input type="url" value={url} onChange={(e) => setUrl(e.target.value)} onBlur={() => void fetchTitle()} placeholder="https://www.youtube.com/watch?v=OvKCESUCWII" />
        </Field>
        <Field label="Başlıq" hint={info ?? undefined}><Input value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
        {courses.length > 1 && <Field label="Kurs"><Select value={courseId} onChange={(e) => setCourseId(e.target.value)}><option value="">— seçin —</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</Select></Field>}
        {modules.length > 0 && <Field label="Bölmə (module)"><Select value={moduleId} onChange={(e) => setModuleId(e.target.value)}><option value="">—</option>{modules.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}</Select></Field>}
        <p className="text-xs text-zinc-500">Video yüklənmir (download yoxdur) — yalnız rəsmi YouTube pleyeri və rəsmi qeyd/transkript linkləri istifadə olunur.</p>
        <Button variant="primary" loading={busy} disabled={(!yt.videoId && !yt.playlistId) || (courses.length > 1 && !courseId)} onClick={() => void save()}>Əlavə et</Button>
      </div>
    </Modal>
  );
}
