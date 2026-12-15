import {authorizeDrive,driveClient,driveRedirect,uploadDrive} from "../lib/drive";
import { Download, KeyRound, ShieldAlert, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { Badge, Button, Card, Field, Input, Loading, Modal, NotConfigured, PageHeader, Select, Textarea, toast } from "../components/ui";
import { buildBackup, download, restoreZip, verifyBackupFile, type BackupFile } from "../lib/backup";
import { CLAUDE_TASK_NAME, isClaudeListening, newPollKey, pollKeyHash, POLL_HEADER, POLL_HOST, type PollStatus } from "../lib/claudePro";
import { callBridge, humanError, supabase } from "../lib/supabase";
import { bakuDate, fmtDateTime } from "../lib/time";
import { useAuth } from "../state/auth";
import { useTheme } from "../state/theme";
import { useAsync } from "../state/useAsync";

const SECRETS = [
  { name: "CLAUDE_ROUTINE_TOKEN", label: "Claude scheduled task API token", hint: "claude.ai/code → Scheduled tasks → tapşırıq → API trigger → Generate token. Bir dəfə göstərilir." },
  { name: "GITHUB_TOKEN", label: "GitHub fine-grained token (yalnız private repo)", hint: "Yalnız valeh-ai-academy-private: Contents RW, Pull requests RW. Başqa repo yox." },
  { name: "GITHUB_WEBHOOK_SECRET", label: "GitHub webhook secret", hint: "“Təsadüfi yarat” basın, kopyalayın və private repo → Settings → Webhooks → Secret sahəsinə yapışdırın." },
] as const;

export default function SettingsPage() {
  const { profile, refreshProfile, userId } = useAuth();
  const { theme, setTheme } = useTheme();
  const [p, setP] = useState(profile);
  useEffect(() => setP(profile), [profile]);
  const [instr, setInstr] = useState({ gpt: profile?.gpt_instructions ?? "", claude: profile?.claude_instructions ?? "" });
  useEffect(() => setInstr({ gpt: profile?.gpt_instructions ?? "", claude: profile?.claude_instructions ?? "" }), [profile?.gpt_instructions, profile?.claude_instructions]);
  const instrChanged = instr.gpt.trim() !== (profile?.gpt_instructions ?? "").trim() || instr.claude.trim() !== (profile?.claude_instructions ?? "").trim();
  const [instrBusy, setInstrBusy] = useState(false);
  const [secretEdit, setSecretEdit] = useState<{ name: string; value: string; generated?: boolean } | null>(null);
  const [fireUrl, setFireUrl] = useState(""); const [repo, setRepo] = useState("aze1411-cpu/valeh-ai-academy-private");
  const [appId,setAppId]=useState("");
  const [authorId,setAuthorId]=useState("");
  const [claudeTrigger, setClaudeTrigger] = useState(false);
  const [newKey, setNewKey] = useState<string | null>(null); const [keyBusy, setKeyBusy] = useState(false);
  const [bridge, setBridge] = useState<{ agent_api_url?: string; webhook_url?: string;claude?:{token_set:boolean};gpt?:{token_set:boolean;webhook_secret_set:boolean} } | "down" | null>(null);
  const [client,setClient]=useState(driveClient);
  const [backupBusy, setBackupBusy] = useState(false); const [restoreRes, setRestoreRes] = useState<unknown>(null); const [delOpen, setDelOpen] = useState(false); const [delText, setDelText] = useState("");
  const { data: integ, error:setupError, reload } = useAsync(async () => {
    const [s, i] = await Promise.all([supabase.rpc("integration_secret_status"), supabase.from("integration_settings").select("*")]);
    for(const response of [s, i]) if(response.error) throw response.error;
    // Optional until migration 16 is live: an error here only hides the Pro-only status line.
    const poll = await supabase.rpc("claude_poll_status");
    return { poll: poll.error ? null : (poll.data as PollStatus), secrets: (s.data ?? []) as Array<{ name: string; updated_at: string }>, settings: (i.data ?? []) as Array<{ provider: string; status: string; config: Record<string, string>; last_error: string | null; last_verified_at: string | null }> };
  }, []);
  useEffect(() => {
    const c = integ?.settings.find((x) => x.provider === "claude")?.config.fire_url; if (c) {setFireUrl(c);setClaudeTrigger(false);}
    const g = integ?.settings.find((x) => x.provider === "gpt")?.config.repo; if (g) setRepo(g);
    const ids=integ?.settings.find(x=>x.provider==="gpt")?.config;
    setAuthorId(ids?.author_id??"");setAppId(ids?.app_id??"");
  }, [integ]);
  useEffect(() => { callBridge<{ agent_api_url: string; webhook_url: string }>({ action: "status" }).then(setBridge).catch(() => setBridge("down")); }, [integ]);

  if (!p) return <div className="p-6"><Loading /></div>;
  const saveProfile = async () => {
    const { error } = await supabase.from("profiles").update({ display_name: p.display_name, daily_minutes: p.daily_minutes, token_saver: p.token_saver, context_budget_chars: p.context_budget_chars, level: p.level, demo_mode: p.demo_mode, theme }).eq("id", p.id);
    if (error) return toast(humanError(error), "err");
    await refreshProfile(); toast("Saxlanıldı");
  };
  const saveInstructions = async () => {
    if (!p) return;
    setInstrBusy(true);
    try {
      const { error } = await supabase.from("profiles").update({ gpt_instructions: instr.gpt.trim(), claude_instructions: instr.claude.trim() }).eq("id", p.id);
      if (error) return toast(humanError(error), "err");
      await refreshProfile(); toast("Təlimatlar saxlanıldı: növbəti tapşırıqlarda GPT öz, Claude öz təlimatını alacaq");
    } finally { setInstrBusy(false); }
  };
  const saveSecret = async () => {
    if (!secretEdit) return;
    const { error } = await supabase.rpc("set_integration_secret", { p_name: secretEdit.name, p_value: secretEdit.value });
    setSecretEdit(null);
    if (error) return toast(humanError(error), "err");
    toast("Gizli açar serverdə saxlanıldı (yalnız yazmaq olar, oxumaq olmaz)"); void reload();
  };
  const createPollKey = async () => {
    setKeyBusy(true);
    try {
      const key = newPollKey();
      const { error } = await supabase.rpc("set_claude_poll_key", { p_key_hash: await pollKeyHash(key) });
      if (error) return toast(humanError(error), "err");
      setNewKey(key); void reload();
    } finally { setKeyBusy(false); }
  };
  const copyKey = async () => {
    if (!newKey) return;
    try { await navigator.clipboard.writeText(newKey); toast("Açar kopyalandı"); }
    catch { toast("Kopyalamaq alınmadı: açarı sahədən əl ilə seçin", "err"); }
  };
  const saveConfig = async (provider: "claude" | "gpt", config: Record<string, string>) => {
    const { error } = await supabase.rpc("set_integration_config", { p_provider: provider, p_config: config });
    if (error) return toast(humanError(error), "err");
    toast("Konfiqurasiya saxlanıldı (CONFIGURED). VERIFIED yalnız real test uğurlu olanda olur."); void reload();
  };
  const doBackup = async (drive=false) => {
    if (!userId) return;
    setBackupBusy(true);
    try {
      const token=drive?await authorizeDrive(client):null;
      const b = await buildBackup(userId);
      if(token){
        await uploadDrive(token,b.zip,`valeh-ai-academy-${bakuDate()}.zip`);
        toast("Backup Google Drive-a yükləndi.");return;
      }
      download(`valeh-ai-academy-backup-${bakuDate()}.zip`, b.zip);
      toast(b.manifestOk ? `Backup hazırdır. Bütün cədvəllər server sayları ilə uyğundur. SHA-256 ${b.sha256.slice(0, 12)}…` : "Backup yükləndi, lakin bəzi sayılar uyğun deyil — yenidən cəhd edin.", b.manifestOk ? "ok" : "err");
    } catch (e) { toast(humanError(e), "err"); }
    finally { setBackupBusy(false); }
  };
  const doRestore = async (file: File) => {
    try {
      if(!userId) return;
      if(file.name.toLowerCase().endsWith(".zip")){
        if(file.size>100*1024*1024) throw new Error("100 MB həddi aşıldı.");
        setRestoreRes(await restoreZip(userId,new Uint8Array(await file.arrayBuffer())));
        return;
      }
      if (file.size > 50 * 1024 * 1024) throw new Error("Fayl çox böyükdür (50 MB limit).");
      const parsed = JSON.parse(await file.text()) as BackupFile;
      const v = await verifyBackupFile(parsed);
      if (!v.ok) throw new Error(v.reason);
      const { data, error } = await supabase.rpc("restore_backup", { p_backup: parsed });
      if (error) throw error;
      setRestoreRes(data);
    } catch (e) { toast(humanError(e), "err"); }
  };
  const deleteAll = async () => {
    if (!userId || delText!=="HAMISINI SIL") return;
    const bucket=supabase.storage.from("attachments");
    const paths:string[]=[];
    for(let offset=0;;offset+=100){
      const {data,error}=await bucket.list(userId,{offset,limit:100});
      if(error) return toast(humanError(error),"err");
      paths.push(...data.map(f=>userId+"/"+f.name));
      if(data.length<100) break;
    }
    const { error } = await supabase.rpc("delete_my_data", { p_confirm: delText });
    if (error) return toast(humanError(error), "err");
    for(let i=0;i<paths.length;i+=100){
      const {error}=await bucket.remove(paths.slice(i,i+100));
      if(error) return toast("Baza silindi, faylların silinməsi tamamlanmadı.","err");
    }
    setDelOpen(false); toast("Bütün şəxsi məlumatlar silindi"); window.location.reload();
  };
  const secretSet = (n:string) => {
    const saved=integ?.secrets.find(s=>s.name===n);
    if(saved||!bridge||bridge==="down") return saved;
    const flag=n==="CLAUDE_ROUTINE_TOKEN"?bridge.claude?.token_set:n==="GITHUB_TOKEN"?bridge.gpt?.token_set:bridge.gpt?.webhook_secret_set;
    return flag?{name:n,updated_at:""}:undefined;
  };
  const status = (pr: string) => integ?.settings.find((s) => s.provider === pr);
  const claudePoll = status("claude")?.config.mode === "poll";

  const missing = [
    bridge==="down" && "Bridge bağlantısını yoxlayın. Serverə çatmaq olmadı.",
    !integ?.poll?.key_set ? "Claude Pro üçün açar yaradın və onu Claude mühitinə network secret kimi əlavə edin." :
      !integ.poll.last_used_at && "Claude hələ növbəni yoxlamayıb: network secret-i yoxlayın, sonra Claude tətbiqində Run now edin.",
    !status("gpt")?.config.repo && "GPT üçün private repo seçin.",
    (!status("gpt")?.config.app_id || !status("gpt")?.config.author_id) && "GitHub App və müəllif ID-lərini imzalı sınaq hadisəsi ilə təsdiqləyin.",
    ...SECRETS.filter(x=>!secretSet(x.name)&&x.name!=="CLAUDE_ROUTINE_TOKEN").map(x=>x.label+" daxil edin."),
  ].filter(Boolean);
  return (
    <div className="mx-auto max-w-4xl space-y-5 p-4 sm:p-6">
      <PageHeader title="Ayarlar" en="Settings" />
      {setupError && <p role="alert">{setupError} <Button onClick={()=>void reload()}>Yenidən yoxla</Button></p>}
      {integ && missing.length>0 && <Card><h2 className="font-semibold">Quraşdırma · çatışmayan addımlar</h2>
        <ul className="ml-5 list-disc text-sm">{missing.map(x=><li key={String(x)}>{x}</li>)}</ul></Card>}
      <Card>
        <h2 className="mb-3 font-semibold">Profil və öyrənmə</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Ad"><Input value={p.display_name} maxLength={80} onChange={(e) => setP({ ...p, display_name: e.target.value })} /></Field>
          <Field label="Gündəlik müddət (dəqiqə)"><Select value={p.daily_minutes} onChange={(e) => setP({ ...p, daily_minutes: Number(e.target.value) })}>{[60, 90, 120, 180, 240, 300].map((m) => <option key={m} value={m}>{m / 60} saat</option>)}</Select></Field>
          <Field label="Səviyyə"><Select value={p.level} onChange={(e) => setP({ ...p, level: e.target.value })}><option value="beginner">beginner</option><option value="elementary">elementary</option><option value="intermediate">intermediate</option><option value="advanced">advanced</option></Select></Field>
          <Field label="Tema (theme)"><Select value={theme} onChange={(e) => setTheme(e.target.value as "system" | "light" | "dark")}><option value="system">Sistem</option><option value="light">Açıq</option><option value="dark">Tünd</option></Select></Field>
          <Field label="Kontekst büdcəsi (simvol)" hint="Agentə göndərilən maksimum kontekst. Az = daha az token."><Input type="number" min={2000} max={60000} step={1000} value={p.context_budget_chars} onChange={(e) => setP({ ...p, context_budget_chars: Math.max(2000, Math.min(60000, Number(e.target.value))) })} /></Field>
          <div className="space-y-2 pt-5">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={p.token_saver} onChange={(e) => setP({ ...p, token_saver: e.target.checked })} />Token qənaəti rejimi (manual token optimization: 4000 simvol)</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={p.demo_mode} onChange={(e) => setP({ ...p, demo_mode: e.target.checked })} />Demo statistikanı göstər (real məlumatdan ayrı)</label>
          </div>
        </div>
        <Button className="mt-4" variant="primary" onClick={() => void saveProfile()}>Saxla</Button>
      </Card>

      <Card id="agent-instructions">
        <h2 className="mb-1 font-semibold">AI müəllim təlimatları</h2>
        <p className="mb-3 text-sm text-zinc-500">Hər agentin öz təlimatı: hər yeni tapşırıqda GPT yalnız GPT təlimatını, Claude yalnız Claude təlimatını alır. Ton, format, dil və öyrətmə üslubu üçündür. Təhlükəsizlik qaydaları (CS50 həlli yoxdur, açar və fayl dəyişikliyi yoxdur) yenə üstündür.</p>
        <div className="grid gap-3 lg:grid-cols-2">
          <Field label="GPT üçün təlimat" hint={`${instr.gpt.length}/1500 simvol · material, konspekt, terminlər`}>
            <Textarea rows={8} maxLength={1500} value={instr.gpt} onChange={(e) => setInstr({ ...instr, gpt: e.target.value })}
              placeholder="Məs.: Konspekti qısa bəndlərlə yaz, hər termini ingiliscə + tələffüz + bir nümunə ilə ver, sonda 5 flashcard." />
          </Field>
          <Field label="Claude üçün təlimat" hint={`${instr.claude.length}/1500 simvol · müəllim, sual-cavab, imtahan`}>
            <Textarea rows={8} maxLength={1500} value={instr.claude} onChange={(e) => setInstr({ ...instr, claude: e.target.value })}
              placeholder="Məs.: Bir-bir sual ver, əvvəl ipucu, sonra cavab. Səhv etsəm səbəbini sadə dillə izah et. Uzun giriş yazma." />
          </Field>
        </div>
        <Button className="mt-3" variant="primary" loading={instrBusy} disabled={!instrChanged} onClick={() => void saveInstructions()}>Təlimatları saxla</Button>
      </Card>

      <Card id="integrations">
        <h2 className="mb-1 font-semibold">AI inteqrasiyaları</h2>
        <p className="mb-4 text-sm text-zinc-500">Gizli açarlar yalnız serverdə saxlanılır: brauzer onları geri oxuya bilməz. Ödənişli API istifadə olunmur.</p>
        {bridge === "down" && <div className="mb-4"><NotConfigured title="Bridge əlçatan deyil">Ayarları saxlaya bilərsiniz, amma real göndərmə bridge deploy olunandan sonra işləyəcək.</NotConfigured></div>}
        {bridge && bridge !== "down" && <div className="mb-4 break-all rounded-lg bg-zinc-50 p-3 text-xs dark:bg-zinc-950"><div>Agent API URL: <code>{bridge.agent_api_url}</code></div><div>GitHub webhook URL: <code>{bridge.webhook_url}</code></div></div>}
        <section className="mb-5">
          <div className="mb-2 flex items-center gap-2"><h3 className="text-sm font-semibold">Claude · yalnız Claude Pro abunəliyi</h3><Badge>{status("claude")?.status ?? "NOT_CONFIGURED"}</Badge>{claudePoll && <Badge tone="CONFIGURED">Pro polling</Badge>}</div>
          <div className="rounded-lg bg-zinc-50 p-3 text-sm dark:bg-zinc-950">
            <p>Claude yalnız sizin <b>Claude Pro</b> abunəliyiniz daxilində və yalnız siz dərs oxuyanda işləyir: ödənişli Anthropic API açarı yoxdur. Dərsə başlayanda Claude tətbiqində “{CLAUDE_TASK_NAME}” → <b>Run now</b>. Claude növbəni təxminən hər 45 saniyədə yoxlayır, cavabı bura yazır, 15–18 dəqiqə sual gəlməsə (ən çoxu 90 dəqiqə) özü dayanır.</p>
            <ul className="mt-2 space-y-0.5 text-xs">
              <li>Açar (poll key): {integ?.poll?.key_set ? <>saxlanılıb · {integ.poll.created_at ? fmtDateTime(integ.poll.created_at) : ""}</> : "yoxdur"}</li>
              <li>Claude son yoxlama: {integ?.poll?.last_used_at ? fmtDateTime(integ.poll.last_used_at) : "hələ yoxdur"}{isClaudeListening(integ?.poll?.last_used_at) && " · indi dərs rejimindədir"}</li>
            </ul>
            <div className="mt-2 flex flex-wrap gap-2"><Button size="sm" variant="primary" loading={keyBusy} onClick={() => void createPollKey()}><KeyRound className="h-4 w-4" />{integ?.poll?.key_set ? "Açarı yenilə" : "Claude açarı yarat"}</Button></div>
            <p className="mt-2 text-xs text-zinc-500">Avtomatik vaxt cədvəli yoxdur. Pro limiti dolanda Claude növbəti limit pəncərəsinə qədər cavab vermir; claude.ai/settings/usage-də “usage credits” (extra usage) söndürülü qalsın, belə olduqda heç bir əlavə ödəniş olmur.</p>
          </div>
          {status("claude")?.last_error && <div className="mt-1 text-xs text-red-600">{status("claude")?.last_error}</div>}
          <details className="mt-2 text-xs" open={claudeTrigger} onToggle={(e) => setClaudeTrigger((e.target as HTMLDetailsElement).open)}>
            <summary className="cursor-pointer text-zinc-500">API trigger rejimi (istifadə olunmur)</summary>
            <p className="my-2 text-zinc-500">Bu rejim Claude tapşırığını Fire URL və token ilə dərhal başladır. Sahibin qərarı ilə Claude yalnız Pro polling ilə işləyir.</p>
            <div className="flex flex-wrap gap-2"><Input className="flex-1" placeholder="https://api.anthropic.com/v1/claude_code/routines/trig_…/fire" value={fireUrl} onChange={(e) => setFireUrl(e.target.value.trim())} aria-label="Claude Fire URL" /><Button onClick={() => void saveConfig("claude", { fire_url: fireUrl })}>Saxla</Button></div>
          </details>
        </section>
        <section className="mb-5">
          <div className="mb-2 flex items-center gap-2"><h3 className="text-sm font-semibold">GPT Work (private repo PR hadisəsi)</h3><Badge>{status("gpt")?.status ?? "NOT_CONFIGURED"}</Badge></div>
          <div className="grid gap-2 mb-2 sm:grid-cols-2">
            <Field label="GitHub App ID"><Input inputMode="numeric" value={appId} onChange={e=>setAppId(e.target.value.trim())}/></Field>
            <Field label="Nəticə müəllifinin GitHub ID-si"><Input inputMode="numeric" value={authorId} onChange={e=>setAuthorId(e.target.value.trim())}/></Field>
          </div>
          <div className="flex flex-wrap gap-2"><Input className="flex-1" value={repo} onChange={(e) => setRepo(e.target.value.trim())} aria-label="Private repo" /><Button onClick={() => void saveConfig("gpt", { repo,app_id:appId,author_id:authorId })}>Saxla</Button></div>
          <p className="mt-1 text-xs text-zinc-500">{status("gpt")?.status === "VERIFIED" ? "Real testlə təsdiqlənib. Cavab üçün ChatGPT tapşırığı işə düşməlidir (hadisə ilə və ya Çalışma söhbətində “Run”)." : "GPT cavabının sayta qayıtması hələ real testlə təsdiqlənməyib — ilk uğurlu nəticəyə qədər VERIFIED olmayacaq."}</p>
        </section>
        <section>
          <h3 className="mb-2 text-sm font-semibold">Gizli açarlar (write-only)</h3>
          <ul className="space-y-2">{SECRETS.filter((s) => s.name !== "CLAUDE_ROUTINE_TOKEN" || claudeTrigger).map((s) => (
            <li key={s.name} className="flex flex-wrap items-center gap-2 rounded-lg border border-zinc-200 p-2.5 dark:border-zinc-800">
              <KeyRound className="h-4 w-4 text-zinc-500 dark:text-zinc-400" /><div className="min-w-0 flex-1"><div className="text-sm">{s.label}</div><div className="text-[11px] text-zinc-500">{s.hint}</div></div>
              {secretSet(s.name) ? <Badge tone="CONFIGURED">saxlanılıb · {secretSet(s.name)!.updated_at?fmtDateTime(secretSet(s.name)!.updated_at):"server"}</Badge> : <Badge tone="NOT_CONFIGURED">yoxdur</Badge>}
              <Button size="sm" onClick={() => setSecretEdit({ name: s.name, value: "" })}>{secretSet(s.name) ? "Dəyiş" : "Daxil et"}</Button>
            </li>))}</ul>
        </section>
        <section className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="space-y-2 text-sm">
            <strong>Google Drive · {client?"OAuth təsdiqi lazımdır":"NOT CONFIGURED"}</strong>
            <Field label="Google OAuth Client ID (public)"><Input value={client} onChange={e=>setClient(e.target.value.trim())}/></Field>
            <p className="break-all">Redirect URI — {driveRedirect}</p>
            <Button disabled={!client} loading={backupBusy} onClick={()=>void doBackup(true)}>İcazə ver və ZIP-i Drive-a yüklə</Button>
            <p>Yalnız bu ixrac üçün. Şifrələnməmiş şəxsi faylı paylaşmayın.</p>
          </div>
          <div className="rounded-xl border border-zinc-200 p-4 text-sm dark:border-zinc-800"><div className="font-semibold">GitHub Pages</div><div className="mt-1 text-zinc-500">Sayt GitHub Actions ilə yerləşdirilir. Yalnız təhlükəsiz frontend kodu public repodadır.</div></div>
        </section>
      </Card>

      <Card>
        <h2 className="mb-1 font-semibold">Backup və bərpa</h2>
        <p className="mb-3 text-sm text-zinc-500">BACKUP: ZIP (100 MB) — şəxsi cədvəllər, əlavələr, JSON və Markdown. Köhnə JSON-da fiziki əlavələr yoxdur. Server manifesti ilə sayılar yoxlanılır, faylın SHA-256 cəmi yazılır. Bərpa zamanı mesaj hash-ləri yoxlanılır; dəyişdirilmiş fayl rədd edilir; mövcud qeydlər təkrarlanmır.</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => void doBackup()} loading={backupBusy}><Download className="h-4 w-4" />BACKUP</Button>
          <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-white px-3.5 text-sm font-medium ring-1 ring-zinc-200 hover:bg-zinc-50 dark:bg-zinc-900 dark:ring-zinc-800"><Upload className="h-4 w-4" />Bərpa et (restore)<input type="file" accept=".zip,.json,application/zip,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void doRestore(f); e.target.value = ""; }} /></label>
        </div>
      </Card>

      <Card className="border-red-200 dark:border-red-900/50">
        <h2 className="mb-1 flex items-center gap-2 font-semibold text-red-700 dark:text-red-400"><ShieldAlert className="h-4 w-4" />Məlumatlarımı sil</h2>
        <p className="mb-3 text-sm text-zinc-500">Bütün şəxsi məlumatlar (söhbətlər, qeydlər, sözlük, yaddaş, fayllar) silinir. Bu geri qaytarılmır — əvvəl BACKUP edin.</p>
        <Button variant="danger" onClick={() => setDelOpen(true)}>Hamısını sil…</Button>
      </Card>

      <Modal open={!!secretEdit} onClose={() => setSecretEdit(null)} title="Gizli açar">
        <Field label={secretEdit?.name ?? ""} hint="Dəyər serverə göndərilir və bir daha göstərilmir. Brauzerdə saxlanılmır.">
          <Input type={secretEdit?.generated ? "text" : "password"} readOnly={secretEdit?.generated} className={secretEdit?.generated ? "font-mono text-xs" : undefined} autoComplete="off" spellCheck={false} value={secretEdit?.value ?? ""} onChange={(e) => setSecretEdit(secretEdit && { ...secretEdit, value: e.target.value })} />
        </Field>
        {secretEdit?.name === "GITHUB_WEBHOOK_SECRET" && (
          <div className="mt-2 space-y-2 text-sm">
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => setSecretEdit({ name: "GITHUB_WEBHOOK_SECRET", value: newPollKey(), generated: true })}>Təsadüfi yarat</Button>
              {secretEdit.generated && <Button size="sm" onClick={() => void navigator.clipboard.writeText(secretEdit.value).then(() => toast("Kopyalandı"), () => toast("Kopyalamaq alınmadı, əl ilə seçin", "err"))}>Kopyala</Button>}
            </div>
            {secretEdit.generated && <ol className="list-decimal space-y-1 pl-5 text-xs text-zinc-500">
              <li>Kopyala basın, sonra burada Saxla basın.</li>
              <li>GitHub → valeh-ai-academy-private → Settings → Webhooks → Add webhook.</li>
              <li>Payload URL: {bridge && bridge !== "down" ? <code className="break-all">{bridge.webhook_url}</code> : "Ayarlarda göstərilən GitHub webhook URL"}; Content type: application/json; Secret: kopyaladığınız dəyər.</li>
              <li>“Let me select individual events” → yalnız <b>Issue comments</b>. Add webhook.</li>
            </ol>}
          </div>
        )}
        <Button className="mt-3" variant="primary" disabled={(secretEdit?.value.length ?? 0) < 16} onClick={() => void saveSecret()}>Saxla</Button>
      </Modal>
      <Modal open={!!newKey} onClose={() => setNewKey(null)} title="Claude açarı (bir dəfə göstərilir)" wide>
        <div className="space-y-3 text-sm">
          <p>Bu açar yalnız Claude-un növbədəki növbəti sualı götürməsinə icazə verir. Saytda yalnız onun SHA-256 izi saxlanılıb; açarı bir daha göstərmək mümkün deyil.</p>
          <div className="flex flex-wrap gap-2"><Input readOnly value={newKey ?? ""} aria-label="Claude poll key" className="flex-1 font-mono text-xs" onFocus={(e) => e.currentTarget.select()} /><Button variant="primary" onClick={() => void copyKey()}>Kopyala</Button></div>
          <ol className="ml-5 list-decimal space-y-1">
            <li>claude.ai/code → Claude mühiti (cloud environment) <b>Default</b> → ⚙ (edit) → <b>Network secrets</b> → <b>Add secret</b>.</li>
            <li>Allowed websites: <code>{POLL_HOST}</code></li>
            <li>Header name: <code>{POLL_HEADER}</code> · Prefix: boş (Bearer sözünü silin) · Value: kopyaladığınız açar.</li>
            <li><b>Add</b> düyməsini basın. Sonra Claude tətbiqində “{CLAUDE_TASK_NAME}” → Run now.</li>
          </ol>
          <p className="text-xs text-zinc-500">Açarı söhbətə, repoya və ya tapşırıq mətninə yapışdırmayın. Yeni açar köhnəsini dərhal etibarsız edir.</p>
          <div className="flex justify-end"><Button onClick={() => setNewKey(null)}>Bağla</Button></div>
        </div>
      </Modal>
      <Modal open={!!restoreRes} onClose={() => setRestoreRes(null)} title="Bərpa nəticəsi" wide><pre className="max-h-[60vh] overflow-auto rounded bg-zinc-100 p-3 text-xs dark:bg-zinc-950">{JSON.stringify(restoreRes, null, 2)}</pre></Modal>
      <Modal open={delOpen} onClose={() => setDelOpen(false)} title="Bütün məlumatları sil">
        <p className="mb-3 text-sm">Təsdiq üçün <b>HAMISINI SIL</b> yazın.</p>
        <Input value={delText} onChange={(e) => setDelText(e.target.value)} aria-label="Təsdiq mətni" />
        <Button className="mt-3" variant="danger" disabled={delText !== "HAMISINI SIL"} onClick={() => void deleteAll()}>Sil</Button>
      </Modal>
    </div>
  );
}
