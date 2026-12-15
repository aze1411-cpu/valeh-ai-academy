import { Archive, BookmarkPlus, ClipboardCheck, Copy, FileText, Languages, Loader2, Paperclip, Pencil, Plus, RotateCcw, Search, Send, Square, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as RKE } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ClaudeStudyStatus } from "../components/ClaudeStudyStatus";
import { Markdown } from "../components/Markdown";
import { Badge, Button, Empty, ErrorState, Field, Input, Loading, Modal, Select, Textarea, cx, toast } from "../components/ui";
import { checkAcademicHonesty } from "../lib/academic";
import { dispatchTasks, runCommand } from "../lib/actions";
import { parseCommand } from "../lib/commands";
import { download } from "../lib/backup";
import { safeFileName, sha256Hex, validateFile } from "../lib/files";
import { routeMessage, type Mode } from "../lib/router";
import { callBridge, humanError, supabase } from "../lib/supabase";
import { fmtDateTime } from "../lib/time";
import { estimateTokens, formatTokens } from "../lib/tokens";
import type { AgentTask, Conversation, Course, Lesson, Message } from "../lib/types";
import { learningSource, extractUrls, normalizeUrl, parseYouTube } from "../lib/youtube";
import { useAuth } from "../state/auth";
import { useOnline } from "../state/online";

const MODES: Array<{ id: Mode; label: string; hint: string }> = [
  { id: "AUTO", label: "AUTO", hint: "Sistem tapşırığa görə agent seçir" },
  { id: "GPT", label: "GPT Work", hint: "Araşdırma, konspekt, tərcümə, plan" },
  { id: "CLAUDE", label: "Claude", hint: "Müəllim, kod izahı, məşq, imtahan" },
  { id: "BOTH", label: "BOTH", hint: "GPT material hazırlayır, Claude öyrədir — təkrar yox" },
];

interface PendingFile { file: File; error?: string }

export default function Chat() {
  const { id } = useParams();
  const nav = useNavigate();
  const { userId } = useAuth();
  const online = useOnline();
  const [convs, setConvs] = useState<Conversation[] | null>(null);
  const [convErr, setConvErr] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [msgSearch, setMsgSearch] = useState<Array<{ id: string; conversation_id: string; content: string }> | null>(null);
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [tasks, setTasks] = useState<AgentTask[]>([]);
  const [msgErr, setMsgErr] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [mode, setMode] = useState<Mode>("AUTO");
  const [files, setFiles] = useState<PendingFile[]>([]);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<{ kind: "warn" | "info"; text: string; link?: string } | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const [courses, setCourses] = useState<Course[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [saveVocab, setSaveVocab] = useState<Message | null>(null);
  const [showList, setShowList] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  const current = convs?.find((c) => c.id === id) ?? null;

  const loadConvs = useCallback(async () => {
    const { data, error } = await supabase.from("conversations").select("*").is("archived_at", null).order("last_message_at", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false }).limit(200);
    if (error) setConvErr(humanError(error)); else { setConvErr(null); setConvs(data as Conversation[]); }
  }, []);
  useEffect(() => { void loadConvs(); }, [loadConvs]);
  useEffect(() => {
    void supabase.from("courses").select("id,title,slug,institution").order("title").then(({ data }) => setCourses((data as Course[]) ?? []));
  }, []);
  useEffect(() => {
    if (!current?.course_id) { setLessons([]); return; }
    void supabase.from("lessons").select("id,title,position,course_id").eq("course_id", current.course_id).order("position").then(({ data }) => setLessons((data as Lesson[]) ?? []));
  }, [current?.course_id]);
  useEffect(() => { if (current) setMode((current.default_mode as Mode) ?? "AUTO"); }, [current?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Messages + tasks for the open conversation, kept live with Realtime (RLS applies to Realtime too).
  useEffect(() => {
    if (!id) { setMessages(null); setTasks([]); return; }
    let alive = true;
    setMessages(null); setMsgErr(null);
    const load = async () => {
      const [m, t] = await Promise.all([
        supabase.from("messages").select("*").eq("conversation_id", id).order("created_at",{ascending:false}).limit(500),
        supabase.from("agent_tasks").select("*").eq("conversation_id", id).order("created_at",{ascending:false}).limit(500),
      ]);
      if (!alive) return;
      if (m.error) setMsgErr(humanError(m.error)); else {setMsgErr(null);setMessages((m.data as Message[]).reverse());}
      if (!t.error) setTasks((t.data as AgentTask[]).reverse());
    };
    void load();
    const ch = supabase.channel(`chat-${id}-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${id}` }, (p) => {
        setMessages((l) => (l && !l.some((x) => x.id === (p.new as Message).id) ? [...l, p.new as Message] : l));
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages", filter: `conversation_id=eq.${id}` }, (p) => {
        setMessages((l) => l?.map((x) => (x.id === (p.new as Message).id ? (p.new as Message) : x)) ?? l);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "agent_tasks", filter: `conversation_id=eq.${id}` }, (p) => {
        const n = p.new as AgentTask;
        if (!n?.id) return;
        setTasks((l) => (l.some((x) => x.id === n.id) ? l.map((x) => (x.id === n.id ? n : x)) : [...l, n]));
      })
      .subscribe(state=>{if(alive && state==="SUBSCRIBED") void load();});
    // Safety net when Realtime is unavailable: light polling while something is in flight.
    const iv = setInterval(() => { if (document.visibilityState === "visible") void load(); }, 20_000);
    return () => { alive = false; clearInterval(iv); void supabase.removeChannel(ch); };
  }, [id]);

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages?.length]);

  const newChat = async () => {
    const { data, error } = await supabase.from("conversations").insert({ title: "Yeni söhbət", default_mode: mode }).select().single();
    if (error) return toast(humanError(error), "err");
    setConvs((l) => [data as Conversation, ...(l ?? [])]);
    nav(`/chat/${(data as Conversation).id}`);
    setTimeout(() => textRef.current?.focus(), 50);
  };

  const updateConv = async (patch: Partial<Conversation>) => {
    if (!current) return;
    const { data, error } = await supabase.from("conversations").update(patch).eq("id", current.id).select().single();
    if (error) return toast(humanError(error), "err");
    setConvs((l) => l?.map((c) => (c.id === current.id ? (data as Conversation) : c)) ?? l);
  };

  const searchMessages = async () => {
    const q = filter.trim();
    if (q.length < 2) { setMsgSearch(null); return; }
    const { data, error } = await supabase.from("messages").select("id,conversation_id,content").textSearch("fts", q, { config: "simple", type: "websearch" }).limit(30);
    if (error) return toast(humanError(error), "err");
    setMsgSearch(data as Array<{ id: string; conversation_id: string; content: string }>);
  };

  const route = useMemo(() => routeMessage(text, mode), [text, mode]);
  const tokenEstimate = estimateTokens(text.length);

  const onPickFiles = async (list: FileList | null) => {
    if (!list) return;
    const out: PendingFile[] = [];
    for (const f of Array.from(list).slice(0, 5)) {
      const head = new Uint8Array(await f.slice(0, 4096).arrayBuffer());
      const v = validateFile(f.name, f.size, head);
      out.push({ file: f, error: v.ok ? undefined : v.error });
    }
    setFiles((l) => [...l, ...out].slice(0, 5));
  };

  const send = async (override?: string, extraMeta: Record<string, unknown> = {}) => {
    const content = override ?? text;
    if (!content.trim() || !userId || sending) return;
    if (!online) return toast("Offline — mesaj göndərilmədi.", "err");
    setNotice(null);

    const cmd = parseCommand(content);
    if (cmd && !override) {
      setSending(true);
      try {
        const r = await runCommand(cmd, userId);
        toast(r.title + (r.detail ? ` — ${r.detail}` : ""), r.ok ? "ok" : "info");
        setText("");
        if (r.navigate) nav(r.navigate);
      } catch (e) { toast(humanError(e), "err"); }
      finally { setSending(false); }
      return;
    }

    const course = courses.find((c) => c.id === current?.course_id);
    const honesty = checkAcademicHonesty(content, course?.slug);
    if (honesty.flagged && !override) {
      setNotice({ kind: "warn", text: honesty.reason!, link: "https://cs50.ai/" });
      return;
    }
    if (files.some((f) => f.error)) return toast("Uyğun olmayan faylları silin.", "err");

    setSending(true);
    try {
      let convId = id;
      if (!convId) {
        const { data, error } = await supabase.from("conversations").insert({ title: content.slice(0, 60), default_mode: mode }).select().single();
        if (error) throw error;
        convId = (data as Conversation).id;
        setConvs((l) => [data as Conversation, ...(l ?? [])]);
      }

      // Upload attachments first (private bucket, owner folder). Failure stops the send — nothing is faked.
      const uploaded: Array<{ path: string; name: string; mime: string; size: number; sha256: string }> = [];
      for (const pf of files) {
        const bytes = new Uint8Array(await pf.file.arrayBuffer());
        const v = validateFile(pf.file.name, pf.file.size, bytes);
        if (!v.ok) throw new Error(v.error);
        const path = `${userId}/${crypto.randomUUID()}-${safeFileName(pf.file.name)}`.slice(0, 237);
        const up = await supabase.storage.from("attachments").upload(path, bytes, { contentType: v.mime, upsert: false });
        if (up.error) throw new Error(`Fayl yüklənmədi (storage): ${up.error.message}`);
        uploaded.push({ path, name: pf.file.name.slice(0, 200), mime: v.mime, size: pf.file.size, sha256: await sha256Hex(bytes) });
      }

      // Sources: normalise, reuse cached analyses instead of researching the same URL twice.
      const urls = extractUrls(content);
      const sources: Array<Record<string, unknown>> = [];
      for (const u of urls) {
        const norm = normalizeUrl(u);
        const yt = parseYouTube(u);
        const { data: existing } = await supabase.from("source_documents").select("id,title,analysis,analyzed_at").eq("normalized_url", norm).maybeSingle();
        let title = existing?.title ?? null;
        if (!existing && (yt.videoId || yt.playlistId)) {
          try { const info = await callBridge<{ ok: boolean; title?: string; author?: string }>({ action: "source_info", url: u }); if (info.ok) title = info.title ?? null; } catch { /* bridge not deployed: keep URL only */ }
        }
        if (!existing) {
          await supabase.from("source_documents").insert({ url: u.slice(0, 2000), normalized_url: norm, kind: yt.videoId ? "youtube" : yt.playlistId ? "playlist" : /github\.com/.test(u) ? "github" : /\.pdf($|\?)/i.test(u) ? "pdf" : "web", title, lesson_id: current?.lesson_id ?? null });
        }
        sources.push({ url: u, normalized: norm, title, cached_analysis: !!existing?.analysis });
      }
      if (sources.some((s) => s.cached_analysis)) setNotice({ kind: "info", text: "Bu mənbə artıq analiz olunub — agent əvvəlki analizi istifadə edəcək, eyni URL yenidən araşdırılmayacaq." });

      const meta = { ...extraMeta, sources, attachments: uploaded.map(({ path, name, mime, size }) => ({ path, name, mime, size })), est_tokens: tokenEstimate };
      const r = routeMessage(content,mode);
      const source=mode==="AUTO"||mode==="BOTH"?learningSource(content):null;
      const { data, error } = source && !uploaded.length ? await supabase.rpc("enqueue_learning",{
        p_conversation_id:convId,p_content:content,p_url:source,p_lesson_id:current?.lesson_id??null,
      }) : await supabase.rpc("enqueue_message", {
        p_conversation_id: convId, p_content: content, p_mode: r.agents.length===2?"BOTH":mode, p_agents: r.agents, p_route_reason: r.reason,
        p_client_msg_id: crypto.randomUUID(), p_role_hints: r.roleHints, p_metadata: meta,
      });
      if (error) throw error;
      const res = data as { message_id: string; duplicate: boolean; task_ids: string[] };
      if(source && res.duplicate){
        nav("/chat/"+data.conversation_id);
        toast("Mövcud dərs açıldı. Təkrar AI sorğusu göndərilmədi.","info");setText("");return;
      }
      for (const u of uploaded) {
        const linked=await supabase.from("attachments").insert({ conversation_id: convId, message_id: res.message_id, storage_path: u.path, file_name: u.name, mime_type: u.mime, size_bytes: u.size, sha256: u.sha256 });
        if(linked.error) toast("Fayl saxlanıb, mesajla əlaqələndirilmədi.","err");
      }
      setText(""); setFiles([]);
      if (current && current.title === "Yeni söhbət") void updateConv({ title: content.slice(0, 60) });
      if (convId !== id) nav(`/chat/${convId}`);
      const d = await dispatchTasks(res.task_ids ?? []);
      if (!d.ok) setNotice({ kind: "info", text: d.note });
    } catch (e) {
      toast(humanError(e), "err");
    } finally { setSending(false); }
  };

  const onKey = (e: RKE<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); }
  };

  const cancelTask = async (t: AgentTask) => {
    const { data, error } = await supabase.rpc("cancel_task", { p_task_id: t.id });
    if (error) return toast(humanError(error), "err");
    const r = data as { note?: string; provider_run_may_continue?: boolean };
    toast(r.provider_run_may_continue ? `Ləğv edildi. ${r.note ?? "Provayderdəki iş dayandırıla bilməyə bilər."}` : "Ləğv edildi (CANCELLED).", "info");
  };
  const fetchAttachment = async (path:string,name:string) => {
    if(!userId||!path?.startsWith(userId+"/")) return;
    const {data,error}=await supabase.storage.from("attachments").download(path);
    if(error) return toast(humanError(error),"err");
    download(safeFileName(name),data);
  };
  const retryTask = async (t: AgentTask) => {
    const { data: attempt, error } = await supabase.rpc("retry_task", { p_task_id: t.id });
    if (error) return toast(humanError(error), "err");
    const d = await dispatchTasks([attempt.task_id]);
    toast(d.note, d.ok ? "ok" : "info");
  };

  const saveNote = async (m: Message) => {
    const { error } = await supabase.from("notes").insert({ title: m.content.split("\n")[0].replace(/^#+\s*/, "").slice(0, 120) || "AI cavabı", content: m.content, author: m.agent_id ?? "owner", source_message_id: m.id, course_id: current?.course_id ?? null, lesson_id: current?.lesson_id ?? null });
    toast(error ? humanError(error) : "Konspektə saxlanıldı", error ? "err" : "ok");
  };
  const saveExercise = async (m: Message) => {
    const { error } = await supabase.from("exercises").insert({ title: m.content.split("\n")[0].replace(/^#+\s*/, "").slice(0, 120) || "Məşq", description: m.content.slice(0, 20000), source_message_id: m.id, course_id: current?.course_id ?? null, lesson_id: current?.lesson_id ?? null });
    toast(error ? humanError(error) : "Tapşırıq kimi saxlanıldı", error ? "err" : "ok");
  };

  const filtered = (convs ?? []).filter((c) => c.title.toLowerCase().includes(filter.trim().toLowerCase()));
  const tasksFor = (msgId: string) => tasks.filter((t) => t.source_message_id === msgId);

  const list = (
    <div className="flex h-full flex-col">
      <div className="space-y-2 p-3">
        <Button variant="primary" className="w-full" onClick={() => void newChat()}><Plus className="h-4 w-4" />Yeni söhbət</Button>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-zinc-500 dark:text-zinc-400" />
          <Input value={filter} onChange={(e) => { setFilter(e.target.value); if (!e.target.value) setMsgSearch(null); }} onKeyDown={(e) => e.key === "Enter" && void searchMessages()}
            placeholder="Axtar (Enter: mesajlarda)" aria-label="Söhbət axtarışı" className="pl-8" />
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-2 pb-3">
        {convErr && <ErrorState error={convErr} onRetry={() => void loadConvs()} />}
        {!convs && !convErr && <Loading />}
        {msgSearch && (
          <div className="mb-3">
            <div className="px-2 pb-1 text-[11px] font-semibold uppercase text-zinc-500">Mesajlarda ({msgSearch.length})</div>
            {msgSearch.map((m) => (
              <Link key={m.id} to={`/chat/${m.conversation_id}`} className="block rounded-lg px-2 py-1.5 text-xs text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800">{m.content.slice(0, 90)}</Link>
            ))}
          </div>
        )}
        {convs && !filtered.length && <div className="px-2 py-6 text-center text-xs text-zinc-500">Söhbət yoxdur</div>}
        <ul className="space-y-0.5">
          {filtered.map((c) => (
            <li key={c.id}>
              <Link to={`/chat/${c.id}`} onClick={() => setShowList(false)} className={cx("block rounded-lg px-2.5 py-2 text-sm", c.id === id ? "bg-zinc-200/70 dark:bg-zinc-800" : "hover:bg-zinc-100 dark:hover:bg-zinc-800/60")}>
                <div className="truncate">{c.title}</div>
                <div className="text-[11px] text-zinc-500">{fmtDateTime(c.last_message_at ?? c.created_at)}</div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );

  return (
    <div className="flex h-[calc(100dvh-3.5rem)]">
      <aside className="hidden w-64 shrink-0 border-r border-zinc-200 dark:border-zinc-800 md:block">{list}</aside>
      {showList && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setShowList(false)} />
          <div className="absolute inset-y-0 left-0 w-72 bg-white dark:bg-zinc-950">{list}</div>
        </div>
      )}
      <section className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-2 border-b border-zinc-200 px-3 py-2 dark:border-zinc-800 sm:px-5">
          <Button size="sm" variant="ghost" className="md:hidden" onClick={() => setShowList(true)}>Söhbətlər</Button>
          {current ? (
            renaming ? (
              <form className="flex flex-1 gap-2" onSubmit={(e) => { e.preventDefault(); void updateConv({ title: titleDraft.trim().slice(0, 200) || current.title }); setRenaming(false); }}>
                <Input value={titleDraft} onChange={(e) => setTitleDraft(e.target.value)} aria-label="Söhbətin adı" autoFocus />
                <Button size="sm" type="submit">Saxla</Button>
              </form>
            ) : (
              <>
                <h1 className="min-w-0 flex-1 truncate text-sm font-semibold">{current.title}</h1>
                <Button size="sm" variant="ghost" aria-label="Adını dəyiş (rename)" onClick={() => { setTitleDraft(current.title); setRenaming(true); }}><Pencil className="h-3.5 w-3.5" /></Button>
                <Select aria-label="Kursa bağla" className="h-8 w-40 py-0 text-xs" value={current.course_id ?? ""} onChange={(e) => void updateConv({ course_id: e.target.value || null, lesson_id: null })}>
                  <option value="">Kurs: —</option>
                  {courses.map((c) => <option key={c.id} value={c.id}>{c.title.slice(0, 40)}</option>)}
                </Select>
                {current.course_id && (
                  <Select aria-label="Dərsə bağla" className="h-8 w-40 py-0 text-xs" value={current.lesson_id ?? ""} onChange={(e) => void updateConv({ lesson_id: e.target.value || null })}>
                    <option value="">Dərs: —</option>
                    {lessons.map((l) => <option key={l.id} value={l.id}>{l.title.slice(0, 40)}</option>)}
                  </Select>
                )}
                <Button size="sm" variant="ghost" aria-label="Arxivə göndər" title="Arxivə göndər (mesajlar silinmir)" onClick={async () => { await updateConv({ archived_at: new Date().toISOString() }); nav("/chat"); void loadConvs(); }}><Archive className="h-3.5 w-3.5" /></Button>
              </>
            )
          ) : <h1 className="flex-1 text-sm font-semibold">AI Chat</h1>}
        </div>
        <ClaudeStudyStatus />

        <div className="flex-1 overflow-y-auto px-3 py-4 sm:px-6" aria-live="polite">
          <div className="mx-auto max-w-3xl space-y-4">
            {msgErr && <ErrorState error={msgErr} />}
            {id && !messages && !msgErr && <Loading />}
            {(!id || messages?.length === 0) && (
              <Empty title="Sualınızı yazın" hint={<>AUTO rejimi tapşırığa görə agent seçir: kod, izah, məşq → Claude; araşdırma, konspekt, tərcümə, plan → GPT Work. YouTube linki, PDF və ya şəkil əlavə edə bilərsiniz. Əmrlər: <b>BAŞLA</b>, <b>YOXLA</b>, <b>GÜNÜ BİTİR</b>…</>} />
            )}
            {messages?.map((m) => (
              <article key={m.id} className={cx("animate-in group", m.role === "user" ? "flex flex-col items-end" : "")}>
                <div className="mb-1 flex items-center gap-2 text-[11px] text-zinc-500">
                  <span className="font-semibold text-zinc-700 dark:text-zinc-300">{m.role === "user" ? "Valeh" : m.agent_id === "gpt" ? "GPT Work" : m.agent_id === "claude" ? "Claude" : "Sistem"}</span>
                  {m.mode && m.role === "user" && <Badge tone="QUEUED">{m.mode}</Badge>}
                  {m.role==="assistant" && m.metadata?.accepted===false && <Badge tone="BLOCKED">Gecikmiş cavab · qəbul edilmədi</Badge>}
                  {["blocked","failed"].includes(m.status) && <Badge tone="BLOCKED">{m.status.toUpperCase()}</Badge>}
                  {m.status === "partial" && <Badge tone="PARTIAL">qismən</Badge>}
                  <time>{fmtDateTime(m.created_at)}</time>
                </div>
                <div className={cx("max-w-full rounded-2xl px-4 py-2.5", m.role === "user" ? "bg-accent-600 text-white sm:max-w-[85%] [&_.prose-chat_a]:text-white" : "border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/60")}>
                  {m.role === "user" ? <div className="whitespace-pre-wrap text-[14.5px]">{m.content}</div> : <Markdown text={m.content} />}
                  {Array.isArray((m.metadata as { attachments?: unknown[] }).attachments) && ((m.metadata as { attachments: Array<{ name: string }> }).attachments).length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1 text-[11px] opacity-90">{(m.metadata as { attachments: Array<{ name: string;path:string }> }).attachments.map((a) => <button onClick={()=>void fetchAttachment(a.path,a.name)} key={a.path} className="rounded bg-black/10 px-1.5 py-0.5">📎 {a.name}</button>)}</div>
                  )}
                  {Array.isArray((m.metadata as { sources?: unknown[] }).sources) && ((m.metadata as { sources: Array<{ url: string; title?: string }> }).sources).length > 0 && m.role === "assistant" && (
                    <div className="mt-2 border-t border-zinc-200 pt-1.5 text-xs dark:border-zinc-800">Mənbələr: {(m.metadata as { sources: Array<{ url: string; title?: string }> }).sources.filter(s=>typeof s?.url==="string" && /^https:\/\//.test(s.url)).map((s) => <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer" className="mr-2 text-accent-600 underline">{typeof s.title==="string" ? s.title : s.url}</a>)}</div>
                  )}
                </div>
                {m.role === "user" && tasksFor(m.id).length > 0 && (
                  <div className="mt-1.5 flex flex-wrap justify-end gap-1.5">
                    {tasksFor(m.id).map((t) => (
                      <span key={t.id} className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2 py-1 text-[11px] dark:border-zinc-800 dark:bg-zinc-900" title={t.status_reason ?? t.route_reason ?? ""}>
                        {["DISPATCHED", "RUNNING"].includes(t.status) && <Loader2 className="h-3 w-3 animate-spin" />}
                        <b>{t.agent_id === "gpt" ? "GPT" : "Claude"}</b><span className="text-zinc-500">{t.role_hint}</span><Badge>{t.status}</Badge>
                        {["QUEUED", "DISPATCHED", "RUNNING"].includes(t.status) && <button onClick={() => void cancelTask(t)} aria-label="Ləğv et" title="Ləğv et (cancel)" className="rounded p-0.5 hover:bg-zinc-100 dark:hover:bg-zinc-800"><Square className="h-3 w-3" /></button>}
                        {["BLOCKED", "FAILED"].includes(t.status) && <button onClick={() => void retryTask(t)} aria-label="Yenidən cəhd" title="Yenidən cəhd (yalnız sizin icazənizlə)" className="rounded p-0.5 hover:bg-zinc-100 dark:hover:bg-zinc-800"><RotateCcw className="h-3 w-3" /></button>}
                      </span>
                    ))}
                  </div>
                )}
                {m.role === "user" && tasksFor(m.id).some((t) => t.status_reason && ["BLOCKED", "FAILED"].includes(t.status)) && (
                  <div className="mt-1 max-w-[85%] text-right text-[11px] text-red-600 dark:text-red-400">{tasksFor(m.id).filter((t) => t.status_reason).map((t) => t.status_reason).join(" · ")}</div>
                )}
                {m.role === "assistant" && (
                  <div className="mt-1 flex flex-wrap gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                    <Button size="sm" variant="ghost" onClick={() => { void navigator.clipboard?.writeText(m.content); toast("Kopyalandı", "info"); }}><Copy className="h-3.5 w-3.5" />Kopyala</Button>
                    <Button size="sm" variant="ghost" onClick={() => void saveNote(m)}><FileText className="h-3.5 w-3.5" />Konspekt</Button>
                    <Button size="sm" variant="ghost" onClick={() => setSaveVocab(m)}><Languages className="h-3.5 w-3.5" />Sözlüyə</Button>
                    <Button size="sm" variant="ghost" onClick={() => void saveExercise(m)}><ClipboardCheck className="h-3.5 w-3.5" />Tapşırıq</Button>
                  </div>
                )}
              </article>
            ))}
            <div ref={bottom} />
          </div>
        </div>

        <div className="border-t border-zinc-200 bg-white/70 px-3 py-3 dark:border-zinc-800 dark:bg-zinc-950/40 sm:px-6">
          <div className="mx-auto max-w-3xl">
            {notice && (
              <div role="status" className={cx("mb-2 flex items-start gap-2 rounded-lg px-3 py-2 text-xs", notice.kind === "warn" ? "bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200" : "bg-zinc-100 text-zinc-700 dark:bg-zinc-900 dark:text-zinc-300")}>
                <div className="flex-1">{notice.text}{notice.link && <> <a className="font-semibold underline" href={notice.link} target="_blank" rel="noopener noreferrer">cs50.ai</a></>}
                  {notice.kind === "warn" && <div className="mt-1.5"><Button size="sm" onClick={() => void send(`Bu mövzunun ANLAYIŞINI izah et və fərqli, müstəqil bir məşq ver. Rəsmi tapşırığın həllini yazma.\n\nMövzu: ${text}`, { honesty_redirect: true })}>Yalnız anlayışı izah etsin</Button></div>}
                </div>
                <button onClick={() => setNotice(null)} aria-label="Bağla"><X className="h-3.5 w-3.5" /></button>
              </div>
            )}
            <div role="radiogroup" aria-label="Agent rejimi" className="mb-2 flex flex-wrap items-center gap-1">
              {MODES.map((m) => (
                <button key={m.id} role="radio" aria-checked={mode === m.id} title={m.hint} onClick={() => setMode(m.id)}
                  className={cx("rounded-md px-2.5 py-1 text-xs font-medium", mode === m.id ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900" : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800")}>{m.label}</button>
              ))}
              {text.trim() && <span className="ml-auto text-[11px] text-zinc-500">→ {route.agents.map((a) => (a === "gpt" ? "GPT" : "Claude")).join(" + ")} · {route.reason.replace(/^auto:|^manual:/, "")} · ~{formatTokens(tokenEstimate)} token</span>}
            </div>
            {files.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-1.5">
                {files.map((f, i) => (
                  <span key={i} className={cx("inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs", f.error ? "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300" : "bg-zinc-100 dark:bg-zinc-800")}>
                    📎 {f.file.name}{f.error && ` — ${f.error}`}
                    <button aria-label="Faylı sil" onClick={() => setFiles((l) => l.filter((_, k) => k !== i))}><X className="h-3 w-3" /></button>
                  </span>
                ))}
              </div>
            )}
            <div className="flex items-end gap-2 rounded-2xl border border-zinc-300 bg-white p-2 focus-within:border-accent-500 dark:border-zinc-700 dark:bg-zinc-900">
              <input ref={fileInput} type="file" hidden multiple accept=".pdf,.png,.jpg,.jpeg,.txt,.md" onChange={(e) => { void onPickFiles(e.target.files); e.target.value = ""; }} />
              <button onClick={() => fileInput.current?.click()} className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800" aria-label="Fayl əlavə et (PDF, şəkil, mətn)" title="Fayl əlavə et: PDF, PNG, JPG, TXT, MD (≤10 MB)"><Paperclip className="h-4 w-4" /></button>
              <textarea ref={textRef} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKey} rows={1} maxLength={100000}
                placeholder="Sual yazın, YouTube linki yapışdırın və ya əmr: BAŞLA, YOXLA…" aria-label="Mesaj"
                className="max-h-48 min-h-[40px] flex-1 resize-none bg-transparent px-1 py-2 text-[14.5px] outline-none" style={{ height: Math.min(192, 40 + (text.split("\n").length - 1) * 22) }} />
              <Button variant="primary" onClick={() => void send()} loading={sending} disabled={!text.trim() || !online} aria-label="Göndər (Enter)"><Send className="h-4 w-4" /></Button>
            </div>
            <div className="mt-1.5 text-[11px] text-zinc-500">Enter — göndər · Shift+Enter — yeni sətir · Agentlər xarici mətni əmr kimi qəbul etmir.</div>
          </div>
        </div>
      </section>
      <VocabFromMessage msg={saveVocab} onClose={() => setSaveVocab(null)} courseId={current?.course_id ?? null} lessonId={current?.lesson_id ?? null} />
    </div>
  );
}

function VocabFromMessage({ msg, onClose, courseId, lessonId }: { msg: Message | null; onClose: () => void; courseId: string | null; lessonId: string | null }) {
  const [term, setTerm] = useState(""); const [az, setAz] = useState(""); const [ex, setEx] = useState(""); const [busy, setBusy] = useState(false);
  useEffect(() => { if (msg) { setTerm(""); setAz(""); setEx(""); } }, [msg]);
  const save = async () => {
    setBusy(true);
    const { data, error } = await supabase.from("vocabulary").insert({ term: term.trim(), translation_az: az.trim(), example_en: ex.trim() || null, course_id: courseId, lesson_id: lessonId, source: msg?.agent_id ?? "owner" }).select("id").single();
    if (!error) await supabase.from("flashcards").insert({ vocabulary_id: data.id, front: term.trim(), back: az.trim(), deck: "vocabulary" });
    setBusy(false);
    toast(error ? humanError(error) : "Sözlüyə əlavə olundu + flashcard", error ? "err" : "ok");
    if (!error) onClose();
  };
  return (
    <Modal open={!!msg} onClose={onClose} title="Sözlüyə əlavə et (Save to vocabulary)">
      <div className="space-y-3">
        <Field label="Termin (EN)"><Input value={term} onChange={(e) => setTerm(e.target.value)} maxLength={120} /></Field>
        <Field label="Tərcümə (AZ)"><Input value={az} onChange={(e) => setAz(e.target.value)} maxLength={200} /></Field>
        <Field label="Nümunə cümlə (EN)"><Textarea value={ex} onChange={(e) => setEx(e.target.value)} maxLength={500} /></Field>
        <Button variant="primary" onClick={() => void save()} loading={busy} disabled={!term.trim() || !az.trim()}><BookmarkPlus className="h-4 w-4" />Saxla</Button>
      </div>
    </Modal>
  );
}
