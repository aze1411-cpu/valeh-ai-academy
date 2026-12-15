import { useCallback, useEffect, useRef, useState } from "react";
import { humanError } from "../lib/supabase";

/** Minimal data hook: loading / error / data / reload. Errors are shown, never swallowed. */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const seq = useRef(0);
  const run = useCallback(async () => {
    const my = ++seq.current;
    setLoading(true); setError(null);
    try { const r = await fn(); if (my === seq.current) setData(r); }
    catch (e) { if (my === seq.current) setError(humanError(e)); }
    finally { if (my === seq.current) setLoading(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { void run(); }, [run]);
  return { data, error, loading, reload: run, setData };
}

/** Throws on Supabase { error } so callers can use try/catch. */
export function must<T>(r: { data: T | null; error: unknown }): T {
  if (r.error) throw r.error;
  return r.data as T;
}
