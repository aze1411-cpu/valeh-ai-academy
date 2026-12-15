import { ArrowUpCircle, Search } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { CompactButton } from "../components/CompactButton";
import { Markdown } from "../components/Markdown";
import { Badge, Button, Card, Empty, ErrorState, Input, Loading, Modal, PageHeader, StepList, toast } from "../components/ui";
import { humanError, supabase } from "../lib/supabase";
import { fmtDateTime } from "../lib/time";
import type { Checkpoint, MemoryEntry, StepResult } from "../lib/types";
import { useAsync } from "../state/useAsync";

interface Hit { source: string; id: string; title: string; snippet: string; rank: number; created_at: string }
interface Run { id: string; run_type: string; day: string; status: string; steps: StepResult[]; native_compact: string; started_at: string; checkpoint_id: string | null }

export default function Memory() {
  const [tier, setTier] = useState<"compact" | "long_term" | "working">("compact");
  const [q, setQ] = useState(""); const [hits, setHits] = useState<Hit[] | null>(null); const [searching, setSearching] = useState(false);
  const [cp, setCp] = useState<Checkpoint | null>(null); const [run, setRun] = useState<Run | null>(null);
  const { data, error, loading, reload } = useAsync(async () => {
    const [e, c, r] = await Promise.all([
      supabase.from("memory_entries").select("*").eq("tier", tier).eq("active", true).order("importance", { ascending: false }).order("updated_at", { ascending: false }).limit(200),
      supabase.from("memory_checkpoints").select("*").order("version", { ascending: false }).limit(20),
      supabase.from("compact_runs").select("*").order("started_at", { ascending: false }).limit(10),
    ]);
    for(const response of [e, c, r]) if(response.error) throw response.error;
    return { entries: e.data as MemoryEntry[], cps: (c.data ?? []) as Checkpoint[], runs: (r.data ?? []) as Run[] };
  }, [tier]);
  const search = async () => {
    if (q.trim().length < 2) return setHits(null);
    setSearching(true);
    const { data, error } = await supabase.rpc("search_memory", { p_query: q.trim(), p_limit: 30 });
    setSearching(false);
    if (error) return toast(humanError(error), "err");
    setHits(data as Hit[]);
  };
  const promote = async (e: MemoryEntry) => {
    const { error } = await supabase.from("memory_entries").update({ tier: e.tier === "working" ? "compact" : "long_term", version: e.version + 1 }).eq("id", e.id);
    toast(error ? humanError(error) : "Yaddaş səviyyəsi qaldırıldı", error ? "err" : "ok"); void reload();
  };
  const deactivate = async (e: MemoryEntry) => {
    const { error } = await supabase.from("memory_entries").update({ active: false }).eq("id", e.id);
    toast(error ? humanError(error) : "Deaktiv edildi (orijinal mesajlar dəyişmir)", error ? "err" : "info"); void reload();
  };
  const hitLink = (h: Hit) => h.source === "message" ? null : h.source === "note" ? "/notes" : h.source === "vocabulary" ? "/vocabulary" : null;
  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-6">
      <PageHeader title="Ortaq yaddaş" en="Shared memory" desc="Üç səviyyə: Working (son işlər), Compact (sıxılmış əsas faktlar), Long-term (uzunmüddətli). Orijinal mesajlar heç vaxt silinmir və dəyişmir; xülasələr ayrıca saxlanılır və hansı mesajlardan yarandığı qeyd olunur. Mükəmməl yaddaş vəd edilmir."
        actions={<><CompactButton kind="compact_now" onDone={reload} /><CompactButton kind="day_end" onDone={reload} /></>} />
      <form className="mb-4 flex max-w-xl gap-2" onSubmit={(e) => { e.preventDefault(); void search(); }}>
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Yaddaşda axtar (mesajlar, konspekt, sözlük, yaddaş)…" aria-label="Yaddaş axtarışı" />
        <Button type="submit" aria-label="Axtar" loading={searching}><Search className="h-4 w-4" /></Button>
      </form>
      {hits && (
        <Card className="mb-4">
          <div className="mb-2 text-sm font-semibold">Nəticələr ({hits.length}) <span className="text-xs font-normal text-zinc-500">PostgreSQL full-text search — ödənişli embedding yoxdur</span></div>
          {!hits.length ? <div className="text-sm text-zinc-500">Tapılmadı.</div> : <ul className="space-y-2">{hits.map((h) => (
            <li key={`${h.source}-${h.id}`} className="text-sm"><Badge tone="QUEUED">{h.source}</Badge> <b>{h.title}</b> <span className="text-zinc-500">— {h.snippet}</span> {hitLink(h) && <Link className="text-xs text-accent-600" to={hitLink(h)!}>aç</Link>}</li>))}</ul>}
        </Card>
      )}
      {loading && <Loading />}{error && <ErrorState error={error} onRetry={reload} />}
      {data && (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <div className="mb-3 flex gap-1" role="group" aria-label="Yaddaş səviyyəsi">{([["compact", "Compact"], ["long_term", "Long-term"], ["working", "Working"]] as const).map(([k, v]) => <Button key={k} aria-pressed={tier===k} size="sm" variant={tier === k ? "primary" : "ghost"} onClick={() => setTier(k)}>{v}</Button>)}</div>
            {!data.entries.length && <Empty title="Bu səviyyədə yaddaş yoxdur" hint="GÜNÜ BİTİR və ya COMPACT NOW working yaddaşı compact səviyyəyə köçürür." />}
            <div className="space-y-2">{data.entries.map((e) => (
              <Card key={e.id} className="p-3">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-1.5"><Badge tone="QUEUED">{e.kind}</Badge><span className="text-sm font-medium">{e.title}</span><span className="text-[11px] text-zinc-500">v{e.version} · {e.author} · {fmtDateTime(e.updated_at)}</span></div>
                    {e.content && <p className="mt-1 line-clamp-3 text-sm text-zinc-600 dark:text-zinc-400">{e.content}</p>}</div>
                  {e.tier !== "long_term" && <button title="Səviyyəni qaldır" aria-label="Səviyyəni qaldır" onClick={() => void promote(e)} className="rounded p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800"><ArrowUpCircle className="h-4 w-4" /></button>}
                  <button onClick={() => void deactivate(e)} className="text-[11px] text-zinc-500 hover:underline">deaktiv</button>
                </div>
              </Card>))}</div>
          </div>
          <div className="space-y-4">
            <Card>
              <h2 className="mb-2 text-sm font-semibold">Checkpoint versiyaları</h2>
              {!data.cps.length ? <div className="text-xs text-zinc-500">Hələ checkpoint yoxdur.</div> :
                <ul className="space-y-1.5 text-sm">{data.cps.map((c) => <li key={c.id}><button className="flex w-full items-center justify-between rounded px-1 py-0.5 text-left hover:bg-zinc-50 dark:hover:bg-zinc-900" onClick={() => setCp(c)}><span>v{c.version} · {c.kind}</span><Badge>{c.status}</Badge></button><div className="px-1 text-[11px] text-zinc-500">{fmtDateTime(c.created_at)} · {c.message_count} mesaj</div></li>)}</ul>}
            </Card>
            <Card>
              <h2 className="mb-2 text-sm font-semibold">Compact əməliyyatları</h2>
              {!data.runs.length ? <div className="text-xs text-zinc-500">Yoxdur.</div> :
                <ul className="space-y-1 text-sm">{data.runs.map((r) => <li key={r.id}><button className="flex w-full justify-between rounded px-1 py-0.5 hover:bg-zinc-50 dark:hover:bg-zinc-900" onClick={() => setRun(r)}><span>{r.run_type} · {r.day}</span><Badge>{r.status}</Badge></button></li>)}</ul>}
            </Card>
          </div>
        </div>
      )}
      <Modal open={!!cp} onClose={() => setCp(null)} title={`Checkpoint v${cp?.version ?? ""}`} wide>
        {cp && <div className="space-y-4 text-sm">
          <div className="flex flex-wrap gap-2"><Badge>{cp.status}</Badge><span>{fmtDateTime(cp.created_at)}</span>{cp.archive_hash && <code className="text-[11px] text-zinc-500">archive {cp.archive_hash.slice(0, 16)}…</code>}</div>
          <section><h3 className="mb-1 font-semibold">Bootstrap konteksti (yeni sessiya bununla başlayır)</h3><div className="rounded-lg bg-zinc-50 p-3 dark:bg-zinc-950"><Markdown text={cp.bootstrap_context} /></div></section>
          <section><h3 className="mb-1 font-semibold">GPT xülasəsi</h3><Markdown text={cp.gpt_summary} /></section>
          <section><h3 className="mb-1 font-semibold">Claude xülasəsi</h3><Markdown text={cp.claude_summary} /></section>
          <details><summary className="cursor-pointer text-xs text-zinc-500">Statistika və yoxlamalar (JSON)</summary><pre className="mt-2 overflow-auto rounded bg-zinc-100 p-2 text-[11px] dark:bg-zinc-950">{JSON.stringify({ stats: cp.stats, checks: cp.checks }, null, 2)}</pre></details>
        </div>}
      </Modal>
      <Modal open={!!run} onClose={() => setRun(null)} title="Compact addımları" wide>{run && <><div className="mb-3 text-xs text-zinc-500">Native compact: {run.native_compact}</div><StepList steps={run.steps} /></>}</Modal>
    </div>
  );
}
