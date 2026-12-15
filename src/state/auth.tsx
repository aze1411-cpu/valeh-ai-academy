import type { Session } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { supabase } from "../lib/supabase";
import type { Profile } from "../lib/types";

interface AuthCtx {
  session: Session | null; userId: string | null; email: string | null; profile: Profile | null;
  ready: boolean; refreshProfile: () => Promise<void>; signOut: () => Promise<void>;
}
const Ctx = createContext<AuthCtx>({ session: null, userId: null, email: null, profile: null, ready: false, refreshProfile: async () => {}, signOut: async () => {} });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [ready, setReady] = useState(false);
  const userId = session?.user.id ?? null;

  const refreshProfile = useCallback(async () => {
    if (!userId) { setProfile(null); return; }
    const { data } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
    setProfile((data as Profile) ?? null);
  }, [userId]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);
  useEffect(() => { void refreshProfile(); }, [refreshProfile]);

  const signOut = async () => { await supabase.auth.signOut(); setProfile(null); };
  return <Ctx.Provider value={{ session, userId, email: session?.user.email ?? null, profile, ready, refreshProfile, signOut }}>{children}</Ctx.Provider>;
}
export const useAuth = () => useContext(Ctx);
