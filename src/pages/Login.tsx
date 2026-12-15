import { ShieldCheck } from "lucide-react";
import { useState, type FormEvent } from "react";
import { SITE_URL } from "../lib/config";
import { supabase } from "../lib/supabase";
import { Button, Field, Input } from "../components/ui";

function authError(msg: string): string {
  if (/Database error saving new user|not allowed|42501/i.test(msg)) return "Bu email bu platformada icazəli deyil (owner-only). Yalnız sahibin emaili qeydiyyatdan keçə bilər.";
  if (/Invalid login credentials/i.test(msg)) return "Email və ya şifrə səhvdir.";
  if (/Email not confirmed/i.test(msg)) return "Email hələ təsdiqlənməyib — poçtunuzdakı linkə basın.";
  if (/rate limit|too many/i.test(msg)) return "Çox cəhd edildi. Bir neçə dəqiqə sonra yenidən yoxlayın.";
  if (/Password should be/i.test(msg)) return "Şifrə ən azı 8 simvol olmalıdır.";
  return msg;
}

export function Login() {
  const [mode, setMode] = useState<"signin" | "signup" | "magic" | "reset">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg(null);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else if (mode === "signup") {
        if (password.length < 8) throw new Error("Password should be at least 8");
        const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: SITE_URL } });
        if (error) throw error;
        setMsg({ ok: true, text: data.session ? "Hesab yaradıldı." : "Hesab yaradıldı. Emailinizə gələn təsdiq linkinə basın, sonra daxil olun." });
      } else if (mode === "magic") {
        const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: SITE_URL, shouldCreateUser: false } });
        if (error) throw error;
        setMsg({ ok: true, text: "Giriş linki emailinizə göndərildi." });
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: SITE_URL });
        if (error) throw error;
        setMsg({ ok: true, text: "Şifrə yeniləmə linki göndərildi." });
      }
    } catch (err) { setMsg({ ok: false, text: authError((err as Error).message) }); }
    finally { setBusy(false); }
  };

  const titles = { signin: "Daxil ol (Sign in)", signup: "Hesab yarat (Sign up)", magic: "Email linki ilə giriş (Magic link)", reset: "Şifrəni yenilə (Reset)" };
  return (
    <div className="grid min-h-full place-items-center p-4">
      <div className="animate-in w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-accent-500 to-violet-500 text-lg font-bold text-white">V</div>
          <h1 className="text-xl font-semibold">Valeh AI Academy</h1>
          <p className="mt-1 text-sm text-zinc-500">Şəxsi AI təhsil platforması · Private</p>
        </div>
        <form onSubmit={submit} className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-sm font-semibold">{titles[mode]}</h2>
          <Field label="Email"><Input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          {(mode === "signin" || mode === "signup") && (
            <Field label="Şifrə (password)" hint={mode === "signup" ? "Ən azı 8 simvol." : undefined}>
              <Input type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} required minLength={mode === "signup" ? 8 : 1} value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
          )}
          {msg && <div role={msg.ok ? "status" : "alert"} className={`rounded-lg px-3 py-2 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200" : "bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-200"}`}>{msg.text}</div>}
          <Button type="submit" variant="primary" className="w-full" loading={busy}>{titles[mode].split(" (")[0]}</Button>
          <div className="flex flex-wrap justify-between gap-2 pt-1 text-xs">
            {mode !== "signin" && <button type="button" className="text-accent-600 hover:underline" onClick={() => setMode("signin")}>Daxil ol</button>}
            {mode !== "signup" && <button type="button" className="text-accent-600 hover:underline" onClick={() => setMode("signup")}>İlk dəfə: hesab yarat</button>}
            {mode !== "magic" && <button type="button" className="text-accent-600 hover:underline" onClick={() => setMode("magic")}>Email linki</button>}
            {mode !== "reset" && <button type="button" className="text-accent-600 hover:underline" onClick={() => setMode("reset")}>Şifrəni unutmusan?</button>}
          </div>
        </form>
        <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-xs text-zinc-500"><ShieldCheck className="h-3.5 w-3.5" />Yalnız sahib (owner-only). Hər məlumat RLS ilə qorunur.</p>
      </div>
    </div>
  );
}
