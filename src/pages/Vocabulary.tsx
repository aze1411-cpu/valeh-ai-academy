import { Download, Plus, Trash2, Volume2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge, Button, Card, Empty, ErrorState, Field, Input, Loading, Modal, PageHeader, Select, Textarea, toast } from "../components/ui";
import { STARTER_VOCAB } from "../data/starterVocab";
import { humanError, supabase } from "../lib/supabase";
import { fmtDate } from "../lib/time";
import type { Flashcard, Vocab } from "../lib/types";
import { useAsync } from "../state/useAsync";

const STATUS_AZ: Record<string, string> = { new: "yeni", learning: "öyrənilir", review: "təkrar", learned: "öyrənilib" };

export function speak(text: string) {
  if (!("speechSynthesis" in window)) return toast("Brauzer səsləndirməni dəstəkləmir", "info");
  const u = new SpeechSynthesisUtterance(text); u.lang = "en-US"; u.rate = 0.9;
  window.speechSynthesis.cancel(); window.speechSynthesis.speak(u);
}

export default function Vocabulary() {
  const [tab, setTab] = useState("all");
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<Partial<Vocab> | null>(null);
  const [importing, setImporting] = useState(false);
  const { data, error, loading, reload } = useAsync(async () => {
    const [v, f] = await Promise.all([supabase.from("vocabulary").select("*").order("created_at", { ascending: false }).limit(2000), supabase.from("flashcards").select("id,vocabulary_id,due_at")]);
    for(const response of [v, f]) if(response.error) throw response.error;
    return { vocab: v.data as Vocab[], cards: (f.data ?? []) as Pick<Flashcard, "id" | "vocabulary_id" | "due_at">[] };
  }, []);
  const now = Date.now();
  const dueIds = useMemo(() => new Set((data?.cards ?? []).filter((c) => new Date(c.due_at).getTime() <= now).map((c) => c.vocabulary_id)), [data, now]);
  const list = (data?.vocab ?? []).filter((v) => {
    if (q && !`${v.term} ${v.translation_az}`.toLowerCase().includes(q.toLowerCase())) return false;
    if (tab === "learned") return v.status === "learned";
    if (tab === "forgotten") return v.times_forgotten >= 2;
    if (tab === "due") return dueIds.has(v.id);
    if (tab === "new") return v.status === "new";
    return true;
  });
  const counts = { all: data?.vocab.length ?? 0, new: data?.vocab.filter((v) => v.status === "new").length ?? 0, due: dueIds.size, learned: data?.vocab.filter((v) => v.status === "learned").length ?? 0, forgotten: data?.vocab.filter((v) => v.times_forgotten >= 2).length ?? 0 };

  const save = async () => {
    if (!edit) return;
    const row = { term: edit.term?.trim(), translation_az: edit.translation_az?.trim(), pronunciation: edit.pronunciation || null, definition: edit.definition || null, example_en: edit.example_en || null, example_az: edit.example_az || null, difficulty: edit.difficulty ?? 2 };
    if (edit.id) {
      const { error } = await supabase.from("vocabulary").update(row).eq("id", edit.id);
      if (error) return toast(humanError(error), "err");
      await supabase.from("flashcards").update({ front: row.term, back: row.translation_az }).eq("vocabulary_id", edit.id);
    } else {
      const { data: v, error } = await supabase.from("vocabulary").insert(row).select("id").single();
      if (error) return toast(humanError(error), "err");
      await supabase.from("flashcards").insert({ vocabulary_id: v.id, front: row.term, back: row.translation_az, deck: "vocabulary" });
    }
    setEdit(null); void reload();
  };
  const remove = async (v: Vocab) => {
    if (!confirm(`“${v.term}” silinsin?`)) return;
    const { error } = await supabase.from("vocabulary").delete().eq("id", v.id);
    if (error) return toast(humanError(error), "err");
    setEdit(null); void reload();
  };
  const importStarter = async () => {
    setImporting(true);
    const existing = new Set((data?.vocab ?? []).map((v) => v.term.toLowerCase()));
    const rows = STARTER_VOCAB.filter((s) => !existing.has(s.term.toLowerCase())).map((s) => ({ ...s, source: "starter" }));
    if (!rows.length) { setImporting(false); return toast("Başlanğıc terminlər artıq əlavə olunub", "info"); }
    const { data: ins, error } = await supabase.from("vocabulary").insert(rows).select("id,term,translation_az");
    if (error) { setImporting(false); return toast(humanError(error), "err"); }
    const { error: fe } = await supabase.from("flashcards").insert((ins ?? []).map((v) => ({ vocabulary_id: v.id, front: v.term, back: v.translation_az, deck: "starter" })));
    setImporting(false);
    toast(fe ? humanError(fe) : `${rows.length} termin + flashcard əlavə olundu`, fe ? "err" : "ok");
    void reload();
  };
  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-6">
      <PageHeader title="EN–AZ sözlük" en="Vocabulary" desc="Hər termin: tərcümə, tələffüz, izah, EN və AZ nümunə, çətinlik, növbəti təkrar tarixi. Hər yeni termin avtomatik flashcard olur (spaced repetition)."
        actions={<><Button onClick={() => void importStarter()} loading={importing}><Download className="h-4 w-4" />Başlanğıc {STARTER_VOCAB.length} termin</Button><Button variant="primary" onClick={() => setEdit({ difficulty: 2 })}><Plus className="h-4 w-4" />Termin</Button></>} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {([["all", "Hamısı"], ["new", "Yeni"], ["due", "Təkrar vaxtı"], ["learned", "Öyrənilmiş"], ["forgotten", "Tez-tez unudulan"]] as const).map(([k, v]) => (
          <Button key={k} size="sm" variant={tab === k ? "primary" : "ghost"} onClick={() => setTab(k)}>{v} <span className="opacity-70">{counts[k]}</span></Button>
        ))}
        <Input className="ml-auto max-w-xs" placeholder="Axtar…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Termin axtarışı" />
      </div>
      {loading && <Loading />}{error && <ErrorState error={error} onRetry={reload} />}
      {data && !list.length && <Empty title="Termin yoxdur" hint="“Başlanğıc terminlər” düyməsi ilə 60 texniki termini əlavə edin." />}
      {list.length > 0 && (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-zinc-500"><tr className="border-b border-zinc-200 dark:border-zinc-800"><th className="px-3 py-2">Termin</th><th className="px-3 py-2">AZ</th><th className="hidden px-3 py-2 md:table-cell">Tələffüz</th><th className="hidden px-3 py-2 lg:table-cell">Nümunə</th><th className="px-3 py-2">Status</th><th className="px-3 py-2"><span className="sr-only">Əməliyyat</span></th></tr></thead>
            <tbody>{list.map((v) => {
              const card = data?.cards.find((c) => c.vocabulary_id === v.id);
              return (
                <tr key={v.id} className="border-b border-zinc-100 last:border-0 hover:bg-zinc-50 dark:border-zinc-800/60 dark:hover:bg-zinc-900">
                  <td className="px-3 py-2"><button className="font-medium hover:underline" onClick={() => setEdit(v)}>{v.term}</button></td>
                  <td className="px-3 py-2">{v.translation_az}</td>
                  <td className="hidden px-3 py-2 text-zinc-500 md:table-cell">{v.pronunciation}</td>
                  <td className="hidden max-w-xs truncate px-3 py-2 text-zinc-500 lg:table-cell">{v.example_en}</td>
                  <td className="px-3 py-2"><Badge tone={v.status === "learned" ? "VERIFIED" : v.status === "new" ? "QUEUED" : "CONFIGURED"}>{STATUS_AZ[v.status]}</Badge>{card && <div className="text-[10px] text-zinc-500">təkrar: {fmtDate(card.due_at)}</div>}</td>
                  <td className="px-3 py-2"><button onClick={() => speak(v.term)} aria-label={`${v.term} səsləndir`} className="rounded p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800"><Volume2 className="h-4 w-4" /></button></td>
                </tr>);
            })}</tbody>
          </table>
        </Card>
      )}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? "Termini redaktə et" : "Yeni termin"} wide>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Termin (EN)"><Input value={edit?.term ?? ""} maxLength={120} onChange={(e) => setEdit({ ...edit, term: e.target.value })} /></Field>
          <Field label="Tərcümə (AZ)"><Input value={edit?.translation_az ?? ""} maxLength={200} onChange={(e) => setEdit({ ...edit, translation_az: e.target.value })} /></Field>
          <Field label="Tələffüz"><Input value={edit?.pronunciation ?? ""} maxLength={120} onChange={(e) => setEdit({ ...edit, pronunciation: e.target.value })} /></Field>
          <Field label="Çətinlik (1–5)"><Select value={edit?.difficulty ?? 2} onChange={(e) => setEdit({ ...edit, difficulty: Number(e.target.value) })}>{[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}</Select></Field>
          <div className="sm:col-span-2"><Field label="İzah (EN, sadə)"><Textarea value={edit?.definition ?? ""} maxLength={1000} onChange={(e) => setEdit({ ...edit, definition: e.target.value })} /></Field></div>
          <Field label="Nümunə (EN)"><Textarea value={edit?.example_en ?? ""} maxLength={500} onChange={(e) => setEdit({ ...edit, example_en: e.target.value })} /></Field>
          <Field label="Nümunə (AZ)"><Textarea value={edit?.example_az ?? ""} maxLength={500} onChange={(e) => setEdit({ ...edit, example_az: e.target.value })} /></Field>
        </div>
        <div className="mt-4 flex gap-2">
          <Button variant="primary" disabled={!edit?.term?.trim() || !edit?.translation_az?.trim()} onClick={() => void save()}>Saxla</Button>
          {edit?.term && <Button variant="ghost" onClick={() => speak(edit.term!)}><Volume2 className="h-4 w-4" />Səsləndir</Button>}
          {edit?.id && <Button variant="ghost" onClick={() => void remove(edit as Vocab)}><Trash2 className="h-4 w-4" />Sil</Button>}
        </div>
      </Modal>
    </div>
  );
}
