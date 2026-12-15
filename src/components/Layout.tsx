import { Command, LogOut, Menu, Monitor, Moon, Sun, WifiOff, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { NAV } from "../data/navigation";
import { useAuth } from "../state/auth";
import { useOnline } from "../state/online";
import { useTheme } from "../state/theme";
import { AgentPills } from "./AgentPills";
import { CommandPalette } from "./CommandPalette";
import { Modal, cx } from "./ui";

export function Layout() {
  const [mobile, setMobile] = useState(false);
  const [palette, setPalette] = useState(false);
  const [result, setResult] = useState<{ title: string; data: unknown } | null>(null);
  const online = useOnline();
  const { theme, setTheme } = useTheme();
  const { signOut, email } = useAuth();
  const loc = useLocation();
  useEffect(() => setMobile(false), [loc.pathname]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette((p) => !p); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const onResult = useCallback((title: string, data: unknown) => setResult({ title, data }), []);
  const nextTheme = theme === "system" ? "light" : theme === "light" ? "dark" : "system";
  const ThemeIcon = theme === "system" ? Monitor : theme === "light" ? Sun : Moon;

  const sidebar = (
    <nav aria-label="Əsas menyu" className="flex h-full flex-col">
      <div className="flex h-14 items-center gap-2 px-4">
        <div className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-accent-500 to-violet-500 text-xs font-bold text-white">V</div>
        <div className="leading-tight"><div className="text-sm font-semibold">Valeh AI Academy</div><div className="text-[10px] text-zinc-500">Applied AI · 6 ay</div></div>
      </div>
      <ul className="flex-1 space-y-0.5 overflow-y-auto px-2 pb-3">
        {NAV.map((n) => (
          <li key={n.path}>
            <NavLink to={n.path} end={n.path === "/"}
              className={({ isActive }) => cx("group flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm transition-colors",
                isActive ? "bg-zinc-200/70 font-medium text-zinc-900 dark:bg-zinc-800 dark:text-white" : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800/60")}>
              <n.icon className="h-4 w-4 shrink-0 opacity-80" aria-hidden />
              <span className="flex-1 truncate">{n.az}</span>
              {n.az !== n.en && <span className="hidden text-[10px] text-zinc-500 dark:text-zinc-400 group-hover:inline">{n.en}</span>}
            </NavLink>
          </li>
        ))}
      </ul>
      <div className="border-t border-zinc-200 p-3 text-xs text-zinc-500 dark:border-zinc-800">
        <div className="truncate" title={email ?? ""}>{email}</div>
        <button onClick={() => void signOut()} className="mt-2 inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 hover:bg-zinc-100 dark:hover:bg-zinc-800"><LogOut className="h-3.5 w-3.5" />Çıxış (sign out)</button>
      </div>
    </nav>
  );

  return (
    <div className="flex h-full">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">Məzmuna keç</a>
      <aside className="hidden w-60 shrink-0 border-r border-zinc-200 bg-zinc-50/80 dark:border-zinc-800/80 dark:bg-[#0d1016] lg:block">{sidebar}</aside>
      {mobile && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setMobile(false)} />
          <aside className="animate-in absolute inset-y-0 left-0 w-72 bg-zinc-50 shadow-xl dark:bg-[#0d1016]">
            <button onClick={() => setMobile(false)} aria-label="Menyunu bağla" className="absolute right-2 top-3 rounded-md p-1.5 hover:bg-zinc-200 dark:hover:bg-zinc-800"><X className="h-4 w-4" /></button>
            {sidebar}
          </aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-zinc-200 bg-white/80 px-3 backdrop-blur dark:border-zinc-800/80 dark:bg-[#0b0d12]/80 sm:px-5">
          <button className="rounded-md p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800 lg:hidden" onClick={() => setMobile(true)} aria-label="Menyunu aç"><Menu className="h-5 w-5" /></button>
          <button onClick={() => setPalette(true)} className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-left text-xs text-zinc-500 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800 sm:max-w-sm">
            <Command className="h-3.5 w-3.5" /><span className="truncate">Əmrlər: BAŞLA, SAXLA, YOXLA, GÜNÜ BİTİR…</span><kbd className="ml-auto hidden rounded border border-zinc-300 px-1 text-[10px] dark:border-zinc-700 sm:inline">Ctrl K</kbd>
          </button>
          <div className="ml-auto flex items-center gap-3">
            <AgentPills />
            {!online && <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-1 text-xs text-amber-800 dark:bg-amber-500/15 dark:text-amber-300" role="status"><WifiOff className="h-3.5 w-3.5" />Offline</span>}
            <button onClick={() => setTheme(nextTheme)} aria-label={`Tema: ${theme}`} title={`Tema (theme): ${theme}`} className="rounded-md p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800"><ThemeIcon className="h-4 w-4" /></button>
          </div>
        </header>
        {!online && <div className="bg-amber-50 px-5 py-1.5 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">İnternet yoxdur: yeni mesaj göndərilmir, saxlanmış məlumat göstərilir.</div>}
        <main id="main" tabIndex={0} className="min-w-0 flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
      <CommandPalette open={palette} onClose={() => setPalette(false)} onResult={onResult} />
      <Modal open={!!result} onClose={() => setResult(null)} title={result?.title ?? ""} wide>
        <pre className="max-h-[60vh] overflow-auto rounded-lg bg-zinc-100 p-3 text-xs dark:bg-zinc-950">{JSON.stringify(result?.data, null, 2)}</pre>
      </Modal>
    </div>
  );
}
