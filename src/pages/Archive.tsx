import { RotateCcw, Search, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Button, Card, Empty, ErrorState, Input, Loading, PageHeader, toast } from "../components/ui";
import { humanError, supabase } from "../lib/supabase";
import { fmtDateTime } from "../lib/time";
import type { Conversation } from "../lib/types";
import { useAsync } from "../state/useAsync";

export default function ArchivePage() {
  const [q, setQ] = useState(""); const [hits, setHits] = useState<Array<{ id: string; conversation_id: string; content: string; created_at: string; agent_id: string | null }> | null>(null);
  const [check, setCheck] = useState<{ ok: boolean; total_messages: number; mismatched: number; archive_hash: string } | null>(null);
  const { data, error, loading, reload } = useAsync(async () => {
    const { data, error } = await supabase.from("conversations").select("*").order("created_at", { ascending: false }).limit(500);
    if (error) throw error;
    return data as Conversation[];
  }, []);
  const search = async () => {
    if (q.trim().length < 2) return setHits(null);
    const { data, error } = await supabase.from("messages").select("id,conversation_id,content,created_at,agent_id").textSearch("fts", q.trim(), { config: "simple", type: "websearch" }).order("created_at", { ascending: false }).limit(50);
    if (error) return toast(humanError(error), "err");
    setHits(data);
  };
  const verify = async () => {
    const { data, error } = await supabase.rpc("archive_integrity_check");
    if (error) return toast(humanError(error), "err");
    setCheck(data as typeof check);
  };
  const unarchive = async (c: Conversation) => { const { error } = await supabase.from("conversations").update({ archived_at: null }).eq("id", c.id); toast(error ? humanError(error) : "Bərpa olundu", error ? "err" : "ok"); void reload(); };
  const archived = (data ?? []).filter((c) => c.archived_at);
  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-6">
      <PageHeader title="Arxiv" en="Archive" desc="Bu saytda aparılan bütün söhbətlər dəyişməz (immutable) saxlanılır və SHA-256 ilə yoxlanılır. ChatGPT/Claude tətbiqlərindəki xarici söhbətlər bura avtomatik düşmür və arxivləşdirilmiş kimi göstərilmir."
        actions={<Button onClick={() => void verify()}><ShieldCheck className="h-4 w-4" />Bütövlük yoxlaması</Button>} />
      {check && <Card className="mb-4 text-sm"><Badge tone={check.ok ? "VERIFIED" : "FAILED"}>{check.ok ? "VERIFIED" : "XƏTA"}</Badge> {check.total_messages} mesaj yoxlandı, uyğunsuz: {check.mismatched}. <code className="text-xs text-zinc-500">hash {check.archive_hash?.slice(0, 24)}…</code></Card>}
      <form className="mb-4 flex max-w-xl gap-2" onSubmit={(e) => { e.preventDefault(); void search(); }}>
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Bütün mesajlarda axtar…" aria-label="Arxiv axtarışı" /><Button type="submit" aria-label="Axtar"><Search className="h-4 w-4" /></Button>
      </form>
      {hits && <Card className="mb-4"><div className="mb-2 text-sm font-semibold">Nəticələr ({hits.length})</div><ul className="space-y-2 text-sm">{hits.map((h) => <li key={h.id}><Link to={`/chat/${h.conversation_id}`} className="hover:underline"><span className="text-xs text-zinc-500">{fmtDateTime(h.created_at)} · {h.agent_id ?? "Valeh"}</span><div className="line-clamp-2">{h.content}</div></Link></li>)}</ul></Card>}
      {loading && <Loading />}{error && <ErrorState error={error} onRetry={reload} />}
      <h2 className="mb-2 mt-2 text-sm font-semibold">Arxivlənmiş söhbətlər ({archived.length})</h2>
      {data && !archived.length && <Empty title="Arxivlənmiş söhbət yoxdur" hint="AI Chat-da söhbəti arxivə göndərə bilərsiniz — mesajlar silinmir." />}
      <div className="space-y-2">{archived.map((c) => (
        <Card key={c.id} className="flex items-center gap-3 p-3"><div className="min-w-0 flex-1"><Link to={`/chat/${c.id}`} className="font-medium hover:underline">{c.title}</Link><div className="text-xs text-zinc-500">{fmtDateTime(c.created_at)} → arxiv {fmtDateTime(c.archived_at)}</div></div>
          <Button size="sm" variant="ghost" onClick={() => void unarchive(c)}><RotateCcw className="h-3.5 w-3.5" />Bərpa et</Button></Card>))}</div>
      <h2 className="mb-2 mt-6 text-sm font-semibold">Bütün söhbətlər ({data?.length ?? 0})</h2>
      <ul className="grid gap-1 text-sm sm:grid-cols-2">{data?.map((c) => <li key={c.id}><Link to={`/chat/${c.id}`} className="block truncate rounded px-2 py-1 hover:bg-zinc-100 dark:hover:bg-zinc-800">{c.title} <span className="text-xs text-zinc-500">{fmtDateTime(c.created_at)}</span></Link></li>)}</ul>
    </div>
  );
}
