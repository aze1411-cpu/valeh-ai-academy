import { AlertTriangle, CheckCircle2, CircleDashed, Inbox, Loader2, Lock, X } from "lucide-react";
import { useEffect, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

export function cx(...c: Array<string | false | null | undefined>) { return c.filter(Boolean).join(" "); }

type Variant = "primary" | "secondary" | "ghost" | "danger";
export function Button({ variant = "secondary", size = "md", loading, className, children, ...p }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" | "lg"; loading?: boolean }) {
  const v: Record<Variant, string> = {
    primary: "bg-accent-600 text-white hover:bg-accent-700 shadow-sm",
    secondary: "bg-white text-zinc-800 ring-1 ring-zinc-200 hover:bg-zinc-50 dark:bg-zinc-900 dark:text-zinc-100 dark:ring-zinc-800 dark:hover:bg-zinc-800",
    ghost: "text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800/70",
    danger: "bg-red-600 text-white hover:bg-red-700",
  };
  const s = { sm: "h-8 px-2.5 text-xs gap-1.5", md: "h-9 px-3.5 text-sm gap-2", lg: "h-11 px-5 text-base gap-2" }[size];
  return (
    <button {...p} disabled={p.disabled || loading}
      className={cx("inline-flex select-none items-center justify-center rounded-lg font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50", v[variant], s, className)}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function Card({ className, children, ...p }: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return <div {...p} className={cx("rounded-xl border border-zinc-200 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] dark:border-zinc-800/80 dark:bg-zinc-900/60", className)}>{children}</div>;
}

export function PageHeader({ title, en, desc, actions }: { title: string; en?: string; desc?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{title}{en && <span className="ml-2 text-sm font-normal text-zinc-500 dark:text-zinc-400">{en}</span>}</h1>
        {desc && <p className="mt-1 max-w-3xl text-sm text-zinc-500 dark:text-zinc-400">{desc}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

const STATUS_STYLE: Record<string, string> = {
  VERIFIED: "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-300",
  COMPLETED: "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-300",
  CONFIGURED: "bg-sky-50 text-sky-700 ring-sky-600/20 dark:bg-sky-500/10 dark:text-sky-300",
  RUNNING: "bg-sky-50 text-sky-700 ring-sky-600/20 dark:bg-sky-500/10 dark:text-sky-300",
  DISPATCHED: "bg-indigo-50 text-indigo-700 ring-indigo-600/20 dark:bg-indigo-500/10 dark:text-indigo-300",
  QUEUED: "bg-zinc-100 text-zinc-700 ring-zinc-500/20 dark:bg-zinc-800 dark:text-zinc-300",
  PARTIAL: "bg-amber-50 text-amber-800 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-300",
  NOT_CONFIGURED: "bg-amber-50 text-amber-800 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-300",
  BLOCKED: "bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-500/10 dark:text-red-300",
  FAILED: "bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-500/10 dark:text-red-300",
  CANCELLED: "bg-zinc-100 text-zinc-500 ring-zinc-500/20 dark:bg-zinc-800 dark:text-zinc-400",
  DEMO: "bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-600/20 dark:bg-fuchsia-500/10 dark:text-fuchsia-300",
};
export function Badge({ children, tone, className, title }: { children: ReactNode; tone?: string; className?: string; title?: string }) {
  const key = tone ?? (typeof children === "string" ? children : "");
  return <span title={title} className={cx("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ring-1 ring-inset", STATUS_STYLE[key] ?? STATUS_STYLE.QUEUED, className)}>{children}</span>;
}

export function Loading({ label = "Yüklənir…" }: { label?: string }) {
  return <div role="status" className="flex items-center gap-2 py-10 text-sm text-zinc-500"><Loader2 className="h-4 w-4 animate-spin" />{label}</div>;
}
export function ErrorState({ error, onRetry }: { error: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="flex-1"><div className="font-medium">Xəta (error)</div><div className="mt-0.5 break-words">{error}</div></div>
      {onRetry && <Button size="sm" onClick={onRetry}>Yenidən</Button>}
    </div>
  );
}
export function Empty({ title, hint, action, icon }: { title: string; hint?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-300 px-6 py-10 text-center dark:border-zinc-700">
      <div className="mb-2 text-zinc-500 dark:text-zinc-400">{icon ?? <Inbox className="h-6 w-6" />}</div>
      <div className="text-sm font-medium">{title}</div>
      {hint && <div className="mt-1 max-w-md text-xs text-zinc-500">{hint}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
export function NotConfigured({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
      <Lock className="mt-0.5 h-4 w-4 shrink-0" />
      <div><div className="font-semibold">{title}</div><div className="mt-1 text-amber-800/90 dark:text-amber-200/80">{children}</div></div>
    </div>
  );
}

const fieldCls = "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm placeholder:text-zinc-400 focus:border-accent-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950";
export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-zinc-500">{hint}</span>}
    </label>
  );
}
export const Input = (p: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={cx(fieldCls, p.className)} />;
export const Textarea = (p: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={cx(fieldCls, "min-h-[90px]", p.className)} />;
export const Select = ({ children, ...p }: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={cx(fieldCls, "pr-8", p.className)}>{children}</select>;

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("input,textarea,select,button")?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); prev?.focus(); };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title}
        className={cx("animate-in max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl dark:bg-zinc-900 sm:rounded-2xl", wide ? "sm:max-w-3xl" : "sm:max-w-lg")}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold">{title}</h2>
          <button onClick={onClose} aria-label="Bağla (close)" className="rounded-md p-1 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"><X className="h-4 w-4" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Progress({ value, label }: { value: number; label?: string }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="w-full" role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} aria-label={label ?? "progress"}>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800"><div className="h-full rounded-full bg-accent-500 transition-all" style={{ width: `${v}%` }} /></div>
    </div>
  );
}

export function StepList({ steps }: { steps: Array<{ step: number; name: string; status: string; detail?: unknown }> }) {
  return (
    <ol className="space-y-1.5 text-sm">
      {steps.map((s) => (
        <li key={s.step} className="flex items-start gap-2">
          {s.status === "ok" || s.status === "VERIFIED" ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
            : s.status === "skipped" ? <CircleDashed className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500 dark:text-zinc-400" />
            : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />}
          <span className="flex-1"><span className="text-zinc-500 dark:text-zinc-400">{s.step}.</span> {s.name}
            {s.detail != null && <span className="ml-1 text-xs text-zinc-500">— {typeof s.detail === "string" ? s.detail : JSON.stringify(s.detail)}</span>}
          </span>
          <span className="text-[11px] uppercase text-zinc-500">{s.status}</span>
        </li>
      ))}
    </ol>
  );
}

let toastFn: ((t: { kind: "ok" | "err" | "info"; text: string }) => void) | null = null;
export function toast(text: string, kind: "ok" | "err" | "info" = "ok") { toastFn?.({ kind, text }); }
export function Toaster() {
  const [items, setItems] = useStateList();
  useEffect(() => { toastFn = (t) => setItems((l) => [...l.slice(-3), { ...t, id: Math.random() }]); return () => { toastFn = null; }; }, [setItems]);
  useEffect(() => {
    if (!items.length) return;
    const t = setTimeout(() => setItems((l) => l.slice(1)), 4500);
    return () => clearTimeout(t);
  }, [items, setItems]);
  return (
    <div aria-live="polite" className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[min(92vw,380px)] flex-col gap-2">
      {items.map((t) => (
        <div key={t.id} className={cx("animate-in pointer-events-auto rounded-lg px-3.5 py-2.5 text-sm shadow-lg ring-1",
          t.kind === "err" ? "bg-red-600 text-white ring-red-700" : t.kind === "info" ? "bg-zinc-900 text-white ring-zinc-800 dark:bg-zinc-100 dark:text-zinc-900" : "bg-emerald-600 text-white ring-emerald-700")}>{t.text}</div>
      ))}
    </div>
  );
}
import { useState } from "react";
function useStateList() { return useState<Array<{ id: number; kind: "ok" | "err" | "info"; text: string }>>([]); }
