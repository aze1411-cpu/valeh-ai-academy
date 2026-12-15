// Public browser configuration. The publishable key is designed to be public: every table is protected by RLS,
// and privileged work happens only in edge functions with server-side secrets. Never place secret keys here.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? "https://rzuyhszgeipizwnbsfrf.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_bBVc1hfgLYodroFy5d0qNw_wNRQTPNE";
export const SITE_URL = "https://aze1411-cpu.github.io/valeh-ai-academy/";
export const TIMEZONE = "Asia/Baku";
