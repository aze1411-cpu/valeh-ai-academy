import { useEffect, useState } from "react";
import { CLAUDE_TASK_NAME, CLAUDE_TASKS_URL, isClaudeListening, type PollStatus } from "../lib/claudePro";
import { supabase } from "../lib/supabase";
import { cx } from "./ui";

/** Claude works only during a study session (owner decision): shows whether it is listening and how to start it. */
export function ClaudeStudyStatus() {
  const [st, setSt] = useState<PollStatus | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    let alive = true;
    const load = async () => {
      const { data, error } = await supabase.rpc("claude_poll_status");
      if (!alive) return;
      if (!error) setSt(data as PollStatus);
      setNow(Date.now());
    };
    void load();
    const timer = window.setInterval(() => void load(), 30_000);
    return () => { alive = false; window.clearInterval(timer); };
  }, []);
  if (!st?.key_set) return null;
  const on = isClaudeListening(st.last_used_at, now);
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-zinc-200 px-3 py-1.5 text-xs dark:border-zinc-800 sm:px-5">
      <span aria-hidden className={cx("inline-block h-2 w-2 rounded-full", on ? "bg-emerald-500" : "bg-zinc-400")} />
      {on ? (
        <span>Claude dərs rejimindədir: suallar təxminən 1 dəqiqəyə götürülür.</span>
      ) : (
        <>
          <span>Claude dayanıb. Dərsə başlayanda onu işə salın:</span>
          <a href={CLAUDE_TASKS_URL} target="_blank" rel="noopener noreferrer" className="font-medium underline underline-offset-2">
            “{CLAUDE_TASK_NAME}” → Run now
          </a>
        </>
      )}
    </div>
  );
}
