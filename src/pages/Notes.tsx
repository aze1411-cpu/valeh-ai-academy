import { Plus, Search, Trash2 } from "lucide-react";
import { useState } from "react";
import { Markdown } from "../components/Markdown";
import { Badge, Button, Card, Empty, ErrorState, Field, Input, Loading, Modal, PageHeader, Textarea, toast } from "../components/ui";
import { humanError, supabase } from "../lib/supabase";
import { fmtDateTime } from "../lib/time";
import type { Note } from "../lib/types";
import { useAsync } from "../state/useAsync";

export default function Notes() {
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [edit, setEdit] = useState<Partial<Note> | null>(null);
  const [view, setView] = useState<Note | null>(null);
  const { data, error, loading, reload } = useAsync(async () => {
    let r = supabase.from("notes").select("*").order("updated_at", { ascending: false }).limit(200);
    if (query.trim()) r = r.textSearch("fts", query.trim(), { config: "simple", type: "websearch" });
    const { data, error } = await r;
    if (error) throw error;
    return data as Note[];
  }, [query]);
  const save = async () => {
    if (!edit) return;
    const row = { title: (edit.title ?? "").trim().slice(0, 200), content: edit.content ?? "", tags: edit.tags ?? [] };
    const { error } = edit.id ? await supabase.from("notes").update(row).eq("id", edit.id) : await supabase.from("notes").insert(row);
    if (error) return toast(humanError(error), "err");
    setEdit(null); void reload();
  };
  const remove = async (n: Note) => {
    if (!confirm(`“${n.title}” silinsin?`)) return;
    const { error } = await supabase.from("notes").delete().eq("id", n.id);
    if (error) return toast(humanError(error), "err");
    setView(null); void reload();
  };
  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-6">
      <PageHeader title="Konspektlər" en="Notes" desc="Öz qeydləriniz və AI cavablarından saxlanılan konspektlər. Markdown dəstəklənir." actions={<Button variant="primary" onClick={() => setEdit({ title: "", content: "" })}><Plus className="h-4 w-4" />Yeni konspekt</Button>} />
      <form className="mb-4 flex max-w-md gap-2" onSubmit={(e) => { e.preventDefault(); setQuery(q); }}>
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tam mətn axtarışı…" aria-label="Konspekt axtarışı" />
        <Button type="submit" aria-label="Axtar"><Search className="h-4 w-4" /></Button>
      </form>
      {loading && <Loading />}{error && <ErrorState error={error} onRetry={reload} />}
      {data && !data.length && <Empty title="Konspekt yoxdur" hint="AI Chat-da cavabın altındakı “Konspekt” düyməsi ilə də saxlaya bilərsiniz." />}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {data?.map((n) => (
          <Card key={n.id} className="cursor-pointer hover:border-accent-400" onClick={() => setView(n)} role="button" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && setView(n)}>
            <div className="mb-1 flex items-center gap-2"><Badge tone={n.author === "owner" ? "QUEUED" : "CONFIGURED"}>{n.author}</Badge><span className="text-[11px] text-zinc-500">{fmtDateTime(n.updated_at)}</span></div>
            <div className="font-medium">{n.title}</div>
            <div className="mt-1 line-clamp-3 text-sm text-zinc-500">{n.content.replace(/[#*`>]/g, "")}</div>
          </Card>
        ))}
      </div>
      <Modal open={!!view} onClose={() => setView(null)} title={view?.title ?? ""} wide>
        {view && <><Markdown text={view.content || "_(boş)_"} /><div className="mt-4 flex gap-2"><Button onClick={() => { setEdit(view); setView(null); }}>Redaktə et</Button><Button variant="ghost" onClick={() => void remove(view)}><Trash2 className="h-4 w-4" />Sil</Button></div></>}
      </Modal>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? "Konspekti redaktə et" : "Yeni konspekt"} wide>
        <div className="space-y-3">
          <Field label="Başlıq"><Input value={edit?.title ?? ""} maxLength={200} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></Field>
          <Field label="Məzmun (Markdown)"><Textarea className="min-h-[260px] font-mono text-[13px]" value={edit?.content ?? ""} onChange={(e) => setEdit({ ...edit, content: e.target.value })} /></Field>
          <Button variant="primary" disabled={!edit?.title?.trim()} onClick={() => void save()}>Saxla</Button>
        </div>
      </Modal>
    </div>
  );
}
