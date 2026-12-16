import { Bot, ExternalLink, FileText, GraduationCap, Pause, Play, Sparkles, Users } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Badge, Button, Card, ErrorState, Field, Loading, PageHeader, Select, Textarea, toast } from "../components/ui";
import { studyCategory, practiceLink } from "../lib/study";
import { sendLessonAction, type LessonAction } from "../lib/lessonAi";
import { humanError, supabase } from "../lib/supabase";
import type { Course, Lesson, LessonProgress, Note, Vocab } from "../lib/types";
import { useAsync } from "../state/useAsync";

export default function LessonView() {
  const { id } = useParams();
  const nav = useNavigate();
  const [busy, setBusy] = useState<LessonAction | null>(null);
  const [note, setNote] = useState("");
  const { data, error, loading, reload, setData } = useAsync(async () => {
    const l = await supabase.from("lessons").select("*").eq("id", id!).single();
    if (l.error) throw l.error;
    const lesson = l.data as Lesson;
    const [c, p, n, v] = await Promise.all([
      supabase.from("courses").select("id,title,slug,institution,academic_policy_url,official_url").eq("id", lesson.course_id).single(),
      supabase.from("lesson_progress").select("*").eq("lesson_id", lesson.id).maybeSingle(),
      supabase.from("notes").select("*").eq("lesson_id", lesson.id).order("created_at", { ascending: false }),
      supabase.from("vocabulary").select("*").eq("lesson_id", lesson.id).order("term"),
    ]);
    for(const response of [c, p, n, v]) if(response.error) throw response.error;
    return { lesson, course: c.data as Course, progress: p.data as LessonProgress | null, notes: (n.data ?? []) as Note[], vocab: (v.data ?? []) as Vocab[] };
  }, [id]);

  // Study timer → learning_sessions (real minutes only).
  const [running, setRunning] = useState<{ sessionId: string; start: number } | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const tick = useRef<ReturnType<typeof setInterval>>(undefined);
  useEffect(() => () => clearInterval(tick.current), []);
  const startTimer = async () => {
    if (!data) return;
    const cat = studyCategory(data.course.slug);
    const { data: s, error } = await supabase.from("learning_sessions").insert({ category: cat, lesson_id: data.lesson.id, course_id: data.course.id }).select("id").single();
    if (error) return toast(humanError(error), "err");
    setRunning({ sessionId: s.id, start: Date.now() }); setElapsed(0);
    tick.current = setInterval(() => setElapsed((e) => e + 1), 1000);
    if (!data.progress || data.progress.status === "not_started") void saveProgress({ status: "in_progress", percent: Math.max(5, data.progress?.percent ?? 0) });
  };
  const stopTimer = async () => {
    if (!running) return;
    clearInterval(tick.current);
    const minutes = Math.min(720, Math.round((Date.now() - running.start) / 60000));
    const { error } = await supabase.from("learning_sessions").update({ ended_at: new Date().toISOString(), minutes }).eq("id", running.sessionId);
    setRunning(null);
    toast(error ? humanError(error) : `${minutes} dəqiqə qeyd olundu`, error ? "err" : "ok");
  };

  const saveProgress = async (patch: Partial<LessonProgress>) => {
    if (!data) return;
    const row = { lesson_id: data.lesson.id, status: data.progress?.status ?? "not_started", percent: data.progress?.percent ?? 0, understanding: data.progress?.understanding ?? null, ...patch,
      ...(patch.status === "completed" ? { completed_at: new Date().toISOString(), percent: 100 } : {}), ...(patch.status === "in_progress" && !data.progress?.status ? { started_at: new Date().toISOString() } : {}) };
    const { data: saved, error } = await supabase.from("lesson_progress").upsert(row, { onConflict: "owner_id,lesson_id" }).select().single();
    if (error) return toast(humanError(error), "err");
    setData({ ...data, progress: saved as LessonProgress });
  };

  const ai = async (a: LessonAction) => {
    if (!data) return;
    if (data.course.slug.startsWith("cs50") && /\/(psets|projects?)\//i.test(data.lesson.notes_url??"")) return toast("Qiymətləndirilən tapşırıq üçün yalnız https://cs50.ai/ istifadə et.","info");
    setBusy(a);
    try { const r = await sendLessonAction(a, data.lesson, data.course); toast(r.note, "info"); nav(`/chat/${r.conversationId}`); }
    catch (e) { toast(humanError(e), "err"); }
    finally { setBusy(null); }
  };

  const addNote = async () => {
    if (!data || !note.trim()) return;
    const { data: n, error } = await supabase.from("notes").insert({ title: `${data.lesson.title} — qeyd`.slice(0, 200), content: note.trim(), lesson_id: data.lesson.id, course_id: data.course.id }).select().single();
    if (error) return toast(humanError(error), "err");
    setData({ ...data, notes: [n as Note, ...data.notes] }); setNote("");
  };

  if (loading) return <div className="p-6"><Loading /></div>;
  if (error || !data) return <div className="p-6"><ErrorState error={error ?? "Tapılmadı"} onRetry={reload} /></div>;
  const { lesson, course, progress } = data;
  const practice=lesson.owner_id==null?practiceLink(course.slug,lesson.position):undefined;
  const mm = String(Math.floor(elapsed / 60)).padStart(2, "0"), ss = String(elapsed % 60).padStart(2, "0");
  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-6">
      <PageHeader title={lesson.title} desc={<Link to={`/courses/${course.id}`} className="hover:underline">{course.institution} · {course.title}</Link>}
        actions={running ? <Button onClick={() => void stopTimer()}><Pause className="h-4 w-4" />Dayandır {mm}:{ss}</Button> : <Button variant="primary" onClick={() => void startTimer()}><Play className="h-4 w-4" />Dərsə başla (taymer)</Button>} />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {lesson.youtube_id ? (
            <div className="aspect-video overflow-hidden rounded-xl bg-black">
              <iframe className="h-full w-full" src={`https://www.youtube-nocookie.com/embed/${lesson.youtube_id}`} title={lesson.title} loading="lazy"
                allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-presentation allow-popups" />
            </div>
          ) : lesson.video_url ? <Card><a className="text-accent-600 underline" href={lesson.video_url} target="_blank" rel="noopener noreferrer">Videonu rəsmi səhifədə aç</a></Card> : null}
          {lesson.topic && <p className="mb-2 break-words text-sm">{lesson.topic}</p>}
          <div className="flex flex-wrap gap-2">
            {practice && <a href={practice} target="_blank" rel="noopener noreferrer" className="self-center text-sm underline">Rəsmi praktika</a>}
            {course.official_url && course.official_url!==lesson.notes_url && <a href={course.official_url} target="_blank" rel="noopener noreferrer" className="self-center text-sm underline">Kurs proqramı</a>}
            {!lesson.source_verified_at && <span className="text-xs">Mənbənin son yoxlaması · UNKNOWN</span>}
            {lesson.notes_url && <a href={lesson.notes_url} target="_blank" rel="noopener noreferrer"><Button size="sm"><FileText className="h-3.5 w-3.5" />Dərs materialı (notes)<ExternalLink className="h-3 w-3" /></Button></a>}
            {lesson.transcript_url && <a href={lesson.transcript_url} target="_blank" rel="noopener noreferrer"><Button size="sm"><FileText className="h-3.5 w-3.5" />Rəsmi transkript<ExternalLink className="h-3 w-3" /></Button></a>}
            {lesson.video_url && lesson.youtube_id && <a href={lesson.video_url} target="_blank" rel="noopener noreferrer"><Button size="sm">{lesson.video_url.includes("youtube.com")?"YouTube":"Rəsmi video"}<ExternalLink className="h-3 w-3" /></Button></a>}
          </div>
          <Card>
            <h2 className="mb-3 text-sm font-semibold">AI ilə öyrən <span className="text-xs font-normal text-zinc-500 dark:text-zinc-400">Video Learning Engine</span></h2>
            <div className="grid gap-2 sm:grid-cols-2">
              <Button onClick={() => void ai("gpt_material")} loading={busy === "gpt_material"}><Sparkles className="h-4 w-4" />GPT: konspekt + terminlər + flashcards</Button>
              <Button onClick={() => void ai("claude_tutor")} loading={busy === "claude_tutor"}><GraduationCap className="h-4 w-4" />Claude: məni öyrət (bir-bir sual)</Button>
              <Button onClick={() => void ai("both")} loading={busy === "both"}><Users className="h-4 w-4" />BOTH: material + müəllim</Button>
              <Button onClick={() => void ai("claude_exam")} loading={busy === "claude_exam"}><Bot className="h-4 w-4" />Claude: imtahan simulyasiyası</Button>
            </div>
            <p className="mt-2 text-xs text-zinc-500">Vaxt kodları və sitatlar yalnız mənbədə varsa göstərilir. Video yüklənmir. Rəsmi CS50 tapşırıqlarının həlli yazılmır.</p>
          </Card>
          <Card>
            <h2 className="mb-2 text-sm font-semibold">Qeydlərim <span className="text-xs font-normal text-zinc-500 dark:text-zinc-400">{data.notes.length}</span></h2>
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Bu dərs haqqında öz qeydiniz…" aria-label="Qeyd" />
            <Button size="sm" className="mt-2" onClick={() => void addNote()} disabled={!note.trim()}>Qeydi saxla</Button>
            <ul className="mt-3 space-y-2">{data.notes.map((n) => <li key={n.id} className="rounded-lg bg-zinc-50 p-2.5 text-sm dark:bg-zinc-950"><div className="mb-1 text-[11px] text-zinc-500">{n.author}</div><div className="line-clamp-4 whitespace-pre-wrap">{n.content}</div></li>)}</ul>
          </Card>
        </div>
        <div className="space-y-4">
          <Card>
            <h2 className="mb-3 text-sm font-semibold">İrəliləyiş</h2>
            <Field label="Status"><Select value={progress?.status ?? "not_started"} onChange={(e) => void saveProgress({ status: e.target.value })}>
              <option value="not_started">Başlanmayıb</option><option value="in_progress">Davam edir</option><option value="review">Təkrar lazımdır</option><option value="completed">Tamamlandı</option></Select></Field>
            <div className="mt-3"><Field label={`Faiz: ${progress?.percent ?? 0}%`}><input type="range" min={0} max={100} step={5} value={progress?.percent ?? 0} onChange={(e) => void saveProgress({ percent: Number(e.target.value) })} className="w-full accent-[var(--color-accent-500)]" aria-label="Faiz" /></Field></div>
            <div className="mt-3"><Field label="Anlama səviyyəsi (1–5)"><div className="flex gap-1">{[1, 2, 3, 4, 5].map((n) => <button key={n} onClick={() => void saveProgress({ understanding: n })} aria-pressed={progress?.understanding === n} className={`h-8 w-8 rounded-md text-sm ${progress?.understanding === n ? "bg-accent-600 text-white" : "bg-zinc-100 dark:bg-zinc-800"}`}>{n}</button>)}</div></Field></div>
            {progress?.status === "completed" && <div className="mt-3"><Badge tone="VERIFIED">tamamlandı</Badge></div>}
          </Card>
          <Card>
            <h2 className="mb-2 text-sm font-semibold">Bu dərsin terminləri</h2>
            {!data.vocab.length ? <div className="text-xs text-zinc-500">Hələ termin yoxdur. GPT materialından və ya Sözlük bölməsindən əlavə edin.</div> :
              <ul className="space-y-1 text-sm">{data.vocab.map((v) => <li key={v.id} className="flex justify-between gap-2"><span className="font-medium">{v.term}</span><span className="text-zinc-500">{v.translation_az}</span></li>)}</ul>}
          </Card>
        </div>
      </div>
    </div>
  );
}
