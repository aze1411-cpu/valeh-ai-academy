import { Download, Plus } from "lucide-react";
import { useState } from "react";
import { Badge, Button, Card, Empty, ErrorState, Field, Input, Loading, Modal, PageHeader, Textarea, cx, toast } from "../components/ui";
import { STARTER_QUIZZES } from "../data/starterQuizzes";
import { humanError, supabase } from "../lib/supabase";
import { fmtDateTime } from "../lib/time";
import type { Quiz, QuizQuestion } from "../lib/types";
import { useAsync } from "../state/useAsync";

interface Attempt { id: string; quiz_id: string; score: number; max_score: number; topic: string | null; is_demo: boolean; created_at: string; answers: Array<{ i: number; ok: boolean; topic?: string }> }

/** Parses the simple authoring format: one question per block; lines starting with "-" are options, "*" marks the correct one. */
export function parseQuizText(src: string): QuizQuestion[] {
  return src.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean).map((b) => {
    const lines = b.split("\n").map((l) => l.trim());
    const q = lines[0].replace(/^\d+[.)]\s*/, "");
    const opts = lines.slice(1).filter((l) => /^[-*]/.test(l));
    const answer = opts.findIndex((l) => l.startsWith("*"));
    const expl = lines.find((l) => /^izah:/i.test(l))?.replace(/^izah:\s*/i, "");
    return { q, options: opts.map((o) => o.replace(/^[-*]\s*/, "")), answer: answer < 0 ? 0 : answer, explanation: expl };
  }).filter((x) => x.q && (x.options?.length ?? 0) >= 2);
}

export default function Exams() {
  const [taking, setTaking] = useState<Quiz | null>(null);
  const [creating, setCreating] = useState(false);
  const { data, error, loading, reload } = useAsync(async () => {
    const [q, a] = await Promise.all([supabase.from("quizzes").select("*").order("created_at", { ascending: false }), supabase.from("quiz_attempts").select("*").order("created_at", { ascending: false }).limit(200)]);
    for(const response of [q, a]) if(response.error) throw response.error;
    return { quizzes: q.data as Quiz[], attempts: (a.data ?? []) as Attempt[] };
  }, []);
  const weak = (() => {
    const m: Record<string, { ok: number; all: number }> = {};
    for (const at of (data?.attempts ?? []).filter((x) => !x.is_demo)) for (const a of at.answers ?? []) { const t = a.topic ?? at.topic ?? "ümumi"; (m[t] ??= { ok: 0, all: 0 }).all++; if (a.ok) m[t].ok++; }
    return Object.entries(m).map(([t, v]) => ({ t, pct: Math.round((v.ok / v.all) * 100), all: v.all })).sort((a, b) => a.pct - b.pct);
  })();
  const importStarter = async () => {
    const have = new Set((data?.quizzes ?? []).map((q) => q.title));
    const rows = STARTER_QUIZZES.filter((s) => !have.has(s.title)).map((s) => ({ ...s, author: "starter" }));
    if (!rows.length) return toast("Artıq əlavə olunub", "info");
    const { error } = await supabase.from("quizzes").insert(rows);
    toast(error ? humanError(error) : `${rows.length} test əlavə olundu`, error ? "err" : "ok"); void reload();
  };
  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-6">
      <PageHeader title="İmtahanlar" en="Exams" desc="Öz testləriniz və AI ilə imtahan simulyasiyası. Nəticələr zəif mövzuları müəyyən edir və gündəlik plana təsir edir."
        actions={<><Button onClick={() => void importStarter()}><Download className="h-4 w-4" />Başlanğıc testlər</Button><Button variant="primary" onClick={() => setCreating(true)}><Plus className="h-4 w-4" />Test yarat</Button></>} />
      {loading && <Loading />}{error && <ErrorState error={error} onRetry={reload} />}
      {data && (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-2 lg:col-span-2">
            {!data.quizzes.length && <Empty title="Test yoxdur" hint="“Başlanğıc testlər” və ya dərs səhifəsində “Claude: imtahan simulyasiyası”." />}
            {data.quizzes.map((q) => {
              const last = data.attempts.find((a) => a.quiz_id === q.id);
              return (
                <Card key={q.id} className="flex items-center gap-3">
                  <div className="min-w-0 flex-1"><div className="font-medium">{q.title}</div><div className="text-xs text-zinc-500">{q.questions.length} sual · {q.author}{last && ` · son nəticə ${last.score}/${last.max_score}`}</div></div>
                  <Button size="sm" variant="primary" onClick={() => setTaking(q)}>Başla</Button>
                </Card>
              );
            })}
          </div>
          <Card>
            <h2 className="mb-2 text-sm font-semibold">Zəif mövzular</h2>
            {!weak.length ? <div className="text-xs text-zinc-500">Hələ nəticə yoxdur.</div> :
              <ul className="space-y-1.5 text-sm">{weak.slice(0, 8).map((w) => <li key={w.t} className="flex justify-between"><span>{w.t}</span><Badge tone={w.pct < 60 ? "FAILED" : w.pct < 80 ? "PARTIAL" : "VERIFIED"}>{w.pct}%</Badge></li>)}</ul>}
            <h2 className="mb-2 mt-5 text-sm font-semibold">Son cəhdlər</h2>
            <ul className="space-y-1 text-xs">{data.attempts.slice(0, 8).map((a) => <li key={a.id} className="flex justify-between"><span>{fmtDateTime(a.created_at)}</span><span>{a.score}/{a.max_score}{a.is_demo && " DEMO"}</span></li>)}</ul>
          </Card>
        </div>
      )}
      <TakeQuiz quiz={taking} onClose={() => { setTaking(null); void reload(); }} />
      <CreateQuiz open={creating} onClose={() => setCreating(false)} onSaved={reload} />
    </div>
  );
}

function TakeQuiz({ quiz, onClose }: { quiz: Quiz | null; onClose: () => void }) {
  const [i, setI] = useState(0); const [ans, setAns] = useState<Array<{ i: number; ok: boolean; topic?: string; chosen: number }>>([]); const [saved, setSaved] = useState(false);
  const [saving,setSaving]=useState(false);
  const [memoryFailed,setMemoryFailed]=useState(false);
  if (!quiz) return null;
  const q = quiz.questions[i];
  const chosen = ans.find((a) => a.i === i);
  const finished = ans.length === quiz.questions.length;
  const score = ans.filter((a) => a.ok).length;
  const finish = async () => {
    if(saved||saving) return;
    setSaving(true);
    const { error } = await supabase.from("quiz_attempts").insert({ quiz_id: quiz.id, answers: ans, score, max_score: quiz.questions.length, topic: quiz.topic });
    if (error) {setSaving(false);return toast(humanError(error), "err");}
    let failed=false;
    for (const a of ans.filter((x) => !x.ok)) {
      const t = a.topic ?? quiz.topic ?? quiz.title;
      const write=await supabase.from("memory_entries").insert({ tier: "working", kind: "weak_topic", title: `Zəif mövzu: ${t}`.slice(0, 200), content: `Testdə səhv: ${quiz.questions[a.i].q}`.slice(0, 2000), author: "system", importance: 3 });
      if(write.error) failed=true;
    }
    setMemoryFailed(failed);setSaved(true);setSaving(false);
  };
  const close = () => { if(saving) return;setMemoryFailed(false);setI(0); setAns([]); setSaved(false); onClose(); };
  return (
    <Modal open onClose={close} title={quiz.title} wide>
      {!finished ? (
        <div>
          <div className="mb-2 text-xs text-zinc-500">Sual {i + 1} / {quiz.questions.length}</div>
          <div className="mb-4 font-medium">{q.q}</div>
          <div className="space-y-2">{q.options?.map((o, k) => (
            <button key={k} disabled={!!chosen} onClick={() => setAns([...ans, { i, ok: k === Number(q.answer), topic: q.topic, chosen: k }])}
              className={cx("w-full rounded-lg border px-3 py-2 text-left text-sm", chosen && k === Number(q.answer) ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-500/10" : chosen?.chosen === k ? "border-red-500 bg-red-50 dark:bg-red-500/10" : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900")}>{o}</button>
          ))}</div>
          {chosen && q.explanation && <div className="mt-3 rounded-lg bg-zinc-50 p-3 text-sm dark:bg-zinc-950">{q.explanation}</div>}
          {chosen && i + 1 < quiz.questions.length && <Button className="mt-4" variant="primary" onClick={() => setI(i + 1)}>Növbəti</Button>}
        </div>
      ) : (
        <div className="space-y-3 text-center">
          <div className="text-3xl font-semibold">{score} / {quiz.questions.length}</div>
          {ans.filter(a=>!a.ok).map(a=><p key={a.i} className="my-2 text-sm">{quiz.questions[a.i].q} · {quiz.questions[a.i].explanation || "Bu mövzunu öz sözlərinlə izah et və oxşar nümunəni yenidən sına."}</p>)}
          <div className="text-sm text-zinc-500">{Math.round((score / quiz.questions.length) * 100)}%</div>
          {!saved ? <Button variant="primary" loading={saving} onClick={() => void finish()}>Nəticəni saxla</Button> : <div className="text-sm text-emerald-600">Saxlanıldı. {memoryFailed?"Bəzi zəif mövzuları yaddaşa yazmaq olmadı.":score===ans.length?"Səhv yoxdur.":"Səhvlər zəif mövzu kimi yaddaşa yazıldı."}</div>}
          <div><Button variant="ghost" onClick={close}>Bağla</Button></div>
        </div>
      )}
    </Modal>
  );
}

function CreateQuiz({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState(""); const [topic, setTopic] = useState(""); const [src, setSrc] = useState("");
  const parsed = parseQuizText(src);
  const save = async () => {
    const { error } = await supabase.from("quizzes").insert({ title, topic: topic || null, questions: parsed });
    if (error) return toast(humanError(error), "err");
    setTitle(""); setSrc(""); onSaved(); onClose();
  };
  return (
    <Modal open={open} onClose={onClose} title="Test yarat" wide>
      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2"><Field label="Ad"><Input value={title} onChange={(e) => setTitle(e.target.value)} /></Field><Field label="Mövzu"><Input value={topic} onChange={(e) => setTopic(e.target.value)} /></Field></div>
        <Field label="Suallar" hint={<>Hər sual ayrı blok. “-” variant, “*” düzgün variant, “izah:” izah. Tanındı: {parsed.length} sual.</>}>
          <Textarea className="min-h-[220px] font-mono text-[13px]" value={src} onChange={(e) => setSrc(e.target.value)} placeholder={"len(\"salam\") nəyə bərabərdir?\n- 4\n* 5\n- 6\nizah: 5 hərf var.\n\nNövbəti sual…"} />
        </Field>
        <Button variant="primary" disabled={!title.trim() || !parsed.length} onClick={() => void save()}>Saxla</Button>
      </div>
    </Modal>
  );
}
