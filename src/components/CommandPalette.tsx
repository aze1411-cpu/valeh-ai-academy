import { Command as CmdIcon, CornerDownLeft } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { runCommand } from "../lib/actions";
import { COMMAND_LABELS, type Command } from "../lib/commands";
import { humanError } from "../lib/supabase";
import { NAV } from "../data/navigation";
import { useAuth } from "../state/auth";
import { toast } from "./ui";

interface Item { id: string; label: string; hint: string; run: () => void | Promise<void> }

export function CommandPalette({ open, onClose, onResult }: { open: boolean; onClose: () => void; onResult: (title: string, data: unknown) => void }) {
  const nav = useNavigate();
  const { userId } = useAuth();
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const items = useMemo<Item[]>(() => {
    const cmds = (Object.keys(COMMAND_LABELS) as Command[]).map((c) => ({
      id: c, label: `${COMMAND_LABELS[c].az} · ${COMMAND_LABELS[c].en}`, hint: COMMAND_LABELS[c].hint,
      run: async () => {
        if (!userId) return;
        try {
          const r = await runCommand(c, userId);
          toast(r.title + (r.detail ? ` — ${r.detail}` : ""), r.ok ? "ok" : "info");
          if (r.data) onResult(r.title, r.data);
          if (r.navigate) nav(r.navigate);
        } catch (e) { toast(humanError(e), "err"); }
      },
    }));
    const pages = NAV.map((n) => ({ id: n.path, label: `${n.az} · ${n.en}`, hint: "Səhifəyə keç", run: () => nav(n.path) }));
    const all = [...cmds, ...pages];
    const t = q.trim().toLowerCase();
    return t ? all.filter((x) => x.label.toLowerCase().includes(t) || x.hint.toLowerCase().includes(t)) : all;
  }, [q, nav, userId, onResult]);

  useEffect(() => { if (open) { setQ(""); setI(0); setTimeout(() => input.current?.focus(), 0); } }, [open]);
  if (!open) return null;
  const choose = (it?: Item) => { if (!it) return; onClose(); void it.run(); };
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 pt-[12vh] backdrop-blur-[2px]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Əmrlər (command palette)" className="animate-in w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-800">
        <div className="flex items-center gap-2 border-b border-zinc-200 px-4 dark:border-zinc-800">
          <CmdIcon className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
          <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setI(0); }} placeholder="Əmr və ya səhifə axtar… (BAŞLA, YOXLA, Sözlük)"
            aria-label="Əmr axtarışı" className="h-12 flex-1 bg-transparent text-sm outline-none"
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setI((x) => Math.min(items.length - 1, x + 1)); }
              else if (e.key === "ArrowUp") { e.preventDefault(); setI((x) => Math.max(0, x - 1)); }
              else if (e.key === "Enter") { e.preventDefault(); choose(items[i]); }
              else if (e.key === "Escape") onClose();
            }} />
        </div>
        <ul role="listbox" className="max-h-[50vh] overflow-y-auto p-1.5">
          {items.map((it, k) => (
            <li key={it.id} role="option" aria-selected={k === i}>
              <button onMouseEnter={() => setI(k)} onClick={() => choose(it)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm ${k === i ? "bg-zinc-100 dark:bg-zinc-800" : ""}`}>
                <span><span className="font-medium">{it.label}</span><span className="ml-2 text-xs text-zinc-500">{it.hint}</span></span>
                {k === i && <CornerDownLeft className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />}
              </button>
            </li>
          ))}
          {!items.length && <li className="px-3 py-6 text-center text-sm text-zinc-500">Heç nə tapılmadı</li>}
        </ul>
      </div>
    </div>
  );
}
