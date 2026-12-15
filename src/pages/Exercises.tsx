import { Plus, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Markdown } from "../components/Markdown";
import { Badge, Button, Card, Empty, ErrorState, Field, Input, Loading, Modal, PageHeader, Select, Textarea, toast } from "../components/ui";
import { dispatchTasks } from "../lib/actions";
import { routeMessage } from "../lib/router";
import { humanError, supabase } from "../lib/supabase";
import { useAsync } from "../state/useAsync";

interface Exercise { id: string; title: string; description: string; topic: string | null; difficulty: number; is_official_assignment: boolean; status: string; created_at: string }
interface Result { id: string; exercise_id: string; submission: string | null; feedback: string | null; score: number | null; created_at: string }

export default function Exercises() {
  const nav = useNavigate();
  const [filter, setFilter] = useState("open");
  const [edit, setEdit] = useState<Partial<Exercise> | null>(null);
  const [open, setOpen] = useState<Exercise | null>(null);
  const [sub, setSub] = useState("");
  const { data, error, loading, reload } = useAsync(async () => {
    const [e, r] = await Promise.all([supabase.from("exercises").select("*").order("created_at", { ascending: false }), supabase.from("exercise_results").select("*").order("created_at", { ascending: false })]);
    for(const response of [e, r]) if(response.error) throw response.error;
    return { ex: e.data as Exercise[], res: (r.data ?? []) as Result[] };
  }, []);
  const list = (data?.ex ?? []).filter((x) => filter === "all" || x.status === filter || (filter === "open" && x.status === "in_progress"));
  const save = async () => {
    if (!edit) return;
    const row = { title: edit.title?.trim(), description: edit.description ?? "", topic: edit.topic || null, difficulty: edit.difficulty ?? 1, is_official_assignment: !!edit.is_official_assignment };
    const { error } = edit.id ? await supabase.from("exercises").update(row).eq("id", edit.id) : await supabase.from("exercises").insert(row);
    if (error) return toast(humanError(error), "err");
    setEdit(null); void reload();
  };
  const setStatus = async (x: Exercise, status: string) => { await supabase.from("exercises").update({ status }).eq("id", x.id); void reload(); setOpen({ ...x, status }); };
  const submit = async (x: Exercise, review: boolean) => {
    const { error } = await supabase.from("exercise_results").insert({ exercise_id: x.id, submission: sub });
    if (error) return toast(humanError(error), "err");
    if (review) {
      if (x.is_official_assignment) return toast("Rəsmi tapşırıq: AI yoxlaması deaktivdir. cs50.ai istifadə edin.", "info");
      const { data: conv, error: ce } = await supabase.from("conversations").insert({ title: `Yoxlama: ${x.title}`.slice(0, 200), default_mode: "CLAUDE" }).select("id").single();
      if (ce) return toast(humanError(ce), "err");
      const text = `Məşq: ${x.title}\n\n${x.description}\n\nMənim həllim:\n\`\`\`\n${sub}\n\`\`\`\n\nSəhvlərimi izah et, düzgün yanaşmanı göstər, 0–100 bal ver. Tam düzəldilmiş kodu birbaşa yazma — əvvəl ipucu ver.`;
      const r = routeMessage(text, "CLAUDE");
      const { data: q, error: qe } = await supabase.rpc("enqueue_message", { p_conversation_id: conv.id, p_content: text, p_mode: "CLAUDE", p_agents: r.agents, p_route_reason: "exercise_review", p_client_msg_id: crypto.randomUUID(), p_role_hints: { claude: "error_review" }, p_metadata: { exercise_id: x.id } });
      if (qe) return toast(humanError(qe), "err");
      const d = await dispatchTasks((q as { task_ids: string[] }).task_ids);
      toast(d.note, "info"); nav(`/chat/${conv.id}`);
    } else { toast("Həll saxlanıldı"); setSub(""); void reload(); }
  };
  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-6">
      <PageHeader title="Praktiki tapşırıqlar" en="Exercises" desc="Müstəqil məşqlər. Rəsmi kurs tapşırıqları (məs. CS50 problem set) işarələnir və AI onları həll etmir/yoxlamır."
        actions={<Button variant="primary" onClick={() => setEdit({ title: "", description: "", difficulty: 1 })}><Plus className="h-4 w-4" />Yeni tapşırıq</Button>} />
      <div className="mb-4 flex gap-1" role="group" aria-label="Məşqləri süzgəcdən keçir">{[["open", "Açıq"], ["done", "Bitmiş"], ["all", "Hamısı"]].map(([k, v]) => <Button key={k} aria-pressed={filter===k} size="sm" variant={filter === k ? "primary" : "ghost"} onClick={() => setFilter(k)}>{v}</Button>)}</div>
      {loading && <Loading />}{error && <ErrorState error={error} onRetry={reload} />}
      {data && !list.length && <Empty title="Tapşırıq yoxdur" hint="AI Chat-da Claude-dan “məşq ver” istəyin və cavabı “Tapşırıq” kimi saxlayın." />}
      <div className="space-y-2">{list.map((x) => (
        <Card key={x.id} className="flex cursor-pointer items-center gap-3 hover:border-accent-400" onClick={() => { setOpen(x); setSub(""); }}>
          <div className="min-w-0 flex-1"><div className="font-medium">{x.title}</div><div className="text-xs text-zinc-500">{x.topic ?? "—"} · çətinlik {x.difficulty}/5 · {data?.res.filter((r) => r.exercise_id === x.id).length ?? 0} cəhd</div></div>
          {x.is_official_assignment && <Badge tone="BLOCKED">rəsmi</Badge>}<Badge tone={x.status === "done" ? "COMPLETED" : "QUEUED"}>{x.status}</Badge>
        </Card>))}</div>
      <Modal open={!!open} onClose={() => setOpen(null)} title={open?.title ?? ""} wide>
        {open && (
          <div className="space-y-3">
            {open.is_official_assignment && <div className="flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200"><ShieldAlert className="h-4 w-4 shrink-0" />Rəsmi tapşırıqdır: AI həll yazmır və yoxlamır. Kömək üçün <a className="underline" href="https://cs50.ai/" target="_blank" rel="noopener noreferrer">cs50.ai</a>.</div>}
            <Markdown text={open.description || "_(təsvir yoxdur)_"} />
            <Field label="Həlliniz"><Textarea className="min-h-[160px] font-mono text-[13px]" value={sub} onChange={(e) => setSub(e.target.value)} /></Field>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => void submit(open, false)} disabled={!sub.trim()}>Saxla</Button>
              {!open.is_official_assignment && <Button variant="primary" onClick={() => void submit(open, true)} disabled={!sub.trim()}>Claude yoxlasın</Button>}
              <Button variant="ghost" onClick={() => void setStatus(open, open.status === "done" ? "open" : "done")}>{open.status === "done" ? "Yenidən aç" : "Bitdi"}</Button>
            </div>
            {data?.res.filter((r) => r.exercise_id === open.id).map((r) => <div key={r.id} className="rounded-lg bg-zinc-50 p-2 text-xs dark:bg-zinc-950"><pre className="whitespace-pre-wrap">{r.submission}</pre>{r.score != null && <div>Bal: {r.score}</div>}</div>)}
          </div>
        )}
      </Modal>
      <Modal open={!!edit} onClose={() => setEdit(null)} title="Tapşırıq">
        <div className="space-y-3">
          <Field label="Başlıq"><Input value={edit?.title ?? ""} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></Field>
          <Field label="Təsvir"><Textarea value={edit?.description ?? ""} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Mövzu"><Input value={edit?.topic ?? ""} onChange={(e) => setEdit({ ...edit, topic: e.target.value })} /></Field>
            <Field label="Çətinlik"><Select value={edit?.difficulty ?? 1} onChange={(e) => setEdit({ ...edit, difficulty: Number(e.target.value) })}>{[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}</Select></Field>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!edit?.is_official_assignment} onChange={(e) => setEdit({ ...edit, is_official_assignment: e.target.checked })} />Rəsmi kurs tapşırığıdır (AI həll etmir)</label>
          <Button variant="primary" disabled={!edit?.title?.trim()} onClick={() => void save()}>Saxla</Button>
        </div>
      </Modal>
    </div>
  );
}
