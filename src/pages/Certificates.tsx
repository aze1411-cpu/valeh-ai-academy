import { Download, ExternalLink } from "lucide-react";
import { useState } from "react";
import { Badge, Button, Card, Empty, ErrorState, Field, Input, Loading, Modal, PageHeader, Select, Textarea, toast } from "../components/ui";
import {useAuth} from "../state/auth";
import {validateFile,MAX_FILE_BYTES} from "../lib/files";
import {download} from "../lib/backup";
import { CERT_CATALOG } from "../data/certificates";
import { humanError, supabase } from "../lib/supabase";
import { useAsync } from "../state/useAsync";

interface Cert { file_path:string|null; id: string; name: string; institution: string; course_id: string | null; kind: string; requirements: string | null; verification_url: string | null; credential_id: string | null; completed_on: string | null; linkedin_info: string | null; cv_info: string | null; status: string }
const KIND: Record<string, string> = { certificate: "Sertifikat", badge: "Nişan (badge)", paid_verified: "Ödənişli verified", course_access_only: "Yalnız pulsuz kurs (sertifikat yoxdur/təsdiqlənməyib)" };
const STATUS: Record<string, string> = { planned: "planlaşdırılıb", in_progress: "davam edir", earned: "qazanılıb", expired: "vaxtı bitib" };

export default function Certificates() {
  const {userId}=useAuth();
  const [pdf,setPdf]=useState<File|null>(null);
  const [saving,setSaving]=useState(false);
  const getPdf=async(path:string)=>{
    if(!userId||!path.startsWith(userId+"/")) return;
    const {data,error}=await supabase.storage.from("attachments").download(path);
    if(error) return toast(humanError(error),"err");
    download("certificate.pdf",data);
  };
  const [edit, setEdit] = useState<Cert | null>(null);
  const { data, error, loading, reload } = useAsync(async () => {
    const { data, error } = await supabase.from("certificates").select("*").order("status").order("name");
    if (error) throw error;
    return data as Cert[];
  }, []);
  const seed = async () => {
    const { data: courses, error: courseError } = await supabase.from("courses").select("id,slug").is("owner_id", null);
    if(courseError || !courses) return toast("Kurslar yüklənmədi.","err");
    const have = new Set((data ?? []).map((c) => c.name));
    const rows = CERT_CATALOG.filter((c) => {
      const id=courses.find(x=>x.slug===c.course_slug)?.id;
      return id && !have.has(c.name) && (c.course_slug==="kaggle-learn" || !data?.some(x=>x.course_id===id && x.kind==="certificate"));
    }).map((c) => ({ name: c.name, institution: c.institution, kind: c.kind, requirements: c.requirements, course_id: courses?.find((x) => x.slug === c.course_slug)?.id ?? null }));
    if (!rows.length) return toast("Artıq əlavə olunub", "info");
    const { error } = await supabase.from("certificates").insert(rows);
    toast(error ? humanError(error) : `${rows.length} hədəf əlavə olundu (planlaşdırılıb)`, error ? "err" : "ok"); void reload();
  };
  const save = async () => {
    if (!edit) return;
    const { id, ...row } = edit;
    if(row.status==="earned" && (row.kind==="course_access_only" || (!pdf && !row.file_path && !row.verification_url?.trim() && !row.credential_id?.trim()))) return toast("Rəsmi sübut əlavə et (PDF, link və ya ID). Kursa giriş nailiyyət sayılmır.","err");
    if (row.status === "earned" && !row.completed_on) return toast("“Qazanılıb” üçün bitirmə tarixi lazımdır.", "err");
    if(saving || !userId) return;
    if(row.verification_url && !/^https:\/\//.test(row.verification_url)) return toast("HTTPS linki tələb olunur","err");
    setSaving(true);
    try{
    if(pdf){
      if(pdf.size>MAX_FILE_BYTES) throw new Error("PDF 10 MB həddini keçir.");
      const bytes=new Uint8Array(await pdf.arrayBuffer());
      const v=validateFile(pdf.name,pdf.size,bytes);
      if(!v.ok||v.mime!=="application/pdf") throw new Error("PDF düzgün deyil.");
      row.file_path=userId+"/"+crypto.randomUUID()+".pdf";
      const up=await supabase.storage.from("attachments").upload(row.file_path,bytes,{contentType:v.mime,upsert:false});
      if(up.error) throw up.error;
    }
    const { error } = await supabase.from("certificates").update({ ...row, verification_url: row.verification_url || null }).eq("id", id);
    if (error) return toast(humanError(error), "err");
    setEdit(null); void reload();
    }catch(e){toast(humanError(e),"err");} finally {setSaving(false);}
  };
  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-6">
      <PageHeader title="Sertifikatlar" en="Certificates" desc="Yalnız real qazanılmış sertifikat “qazanılıb” olur və bitirmə tarixi tələb edir. Sertifikat, nişan, ödənişli verified və “yalnız pulsuz kurs” ayrıca göstərilir — saxta sertifikat yoxdur."
        actions={<Button onClick={() => void seed()}><Download className="h-4 w-4" />Kurs sertifikat hədəfləri</Button>} />
      <Card className="mb-4"><h2 className="font-semibold">CV və LinkedIn üçün sertifikatlar</h2>
        <p className="text-sm">Yalnız bitirmə tarixi və sübutu olan sertifikatlar. Nişanlar ayrıca göstərilir. Hər üç Kaggle kursunun öz sənədi var.</p>
        {(data??[]).filter(c=>c.status==="earned" && ["certificate","paid_verified"].includes(c.kind) && c.completed_on && (c.verification_url||c.credential_id||c.file_path)).map(c=><p className="mt-2 text-sm" key={c.id}>{c.name} · {c.institution} · {c.completed_on}</p>)}
      </Card>
      {loading && <Loading />}{error && <ErrorState error={error} onRetry={reload} />}
      {data && !data.length && <Empty title="Hələ hədəf yoxdur" hint="Kataloqdan sertifikat hədəflərini əlavə edin." />}
      <div className="grid gap-3 md:grid-cols-2">{data?.map((c) => (
        <Card key={c.id} className="cursor-pointer hover:border-accent-400" onClick={() => {setPdf(null);setEdit(c);}}>
          <div className="flex items-start justify-between gap-2"><div className="font-medium">{c.name}</div><Badge tone={c.status === "earned" && !!c.completed_on && !!(c.verification_url||c.file_path||c.credential_id) ? "VERIFIED" : c.status === "in_progress" ? "RUNNING" : "QUEUED"}>{c.status==="earned" && !(c.verification_url||c.file_path||c.credential_id)?"sübut gözlənilir":STATUS[c.status]}</Badge></div>
          <div className="text-xs text-zinc-500">{c.institution} · {KIND[c.kind]}</div>
          {c.requirements && <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">{c.requirements}</p>}
          {c.verification_url && <a onClick={(e) => e.stopPropagation()} className="mt-2 inline-flex items-center gap-1 text-xs text-accent-600" href={c.verification_url} target="_blank" rel="noopener noreferrer">Yoxlama linki <ExternalLink className="h-3 w-3" /></a>}
        </Card>))}</div>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.name ?? ""} wide>
        {edit && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Sertifikat PDF (10 MB)"><Input type="file" accept=".pdf" onChange={e=>setPdf(e.target.files?.[0]??null)}/></Field>
            {edit.file_path && <Button onClick={()=>void getPdf(edit.file_path!)}>PDF-i yüklə</Button>}
            <Field label="Status"><Select value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
            <Field label="Növ"><Select value={edit.kind} onChange={(e) => setEdit({ ...edit, kind: e.target.value })}>{Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
            <Field label="Bitirmə tarixi"><Input type="date" value={edit.completed_on ?? ""} onChange={(e) => setEdit({ ...edit, completed_on: e.target.value || null })} /></Field>
            <Field label="Credential ID"><Input value={edit.credential_id ?? ""} onChange={(e) => setEdit({ ...edit, credential_id: e.target.value || null })} /></Field>
            <div className="sm:col-span-2"><Field label="Yoxlama linki (https://)"><Input type="url" value={edit.verification_url ?? ""} onChange={(e) => setEdit({ ...edit, verification_url: e.target.value })} /></Field></div>
            <Field label="LinkedIn üçün"><Textarea value={edit.linkedin_info ?? ""} onChange={(e) => setEdit({ ...edit, linkedin_info: e.target.value })} /></Field>
            <Field label="CV üçün"><Textarea value={edit.cv_info ?? ""} onChange={(e) => setEdit({ ...edit, cv_info: e.target.value })} /></Field>
            <div className="sm:col-span-2"><Button variant="primary" loading={saving} onClick={() => void save()}>Saxla</Button></div>
          </div>
        )}
      </Modal>
    </div>
  );
}
