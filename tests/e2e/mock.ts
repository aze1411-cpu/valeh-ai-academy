import type { Page, Route } from "@playwright/test";

export const UID = "11111111-2222-4333-8444-555555555555";
const REF = "rzuyhszgeipizwnbsfrf";
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
const FAKE_JWT = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: UID, role: "authenticated", exp: 4102444800, email: "owner@example.test" })}.sig`;

export interface MockState { rpcCalls: Array<{ name: string; body: unknown }>; inserts: Array<{ table: string; body: unknown }>; bridge: "down" | "up" }

const TABLES: Record<string, unknown[]> = {
  profiles: [{ id: UID, display_name: "Valeh", locale: "az", timezone: "Asia/Baku", daily_minutes: 180, theme: "system", token_saver: false, context_budget_chars: 12000, current_month: 1, level: "beginner", demo_mode: false }],
  courses: [{ id: "c0000000-0000-4000-8000-000000000001", owner_id: null, slug: "cs50p", institution: "Harvard University (CS50)", title: "CS50's Introduction to Programming with Python", official_url: "https://cs50.harvard.edu/python/", level: "beginner", prerequisites: null, duration: "10 weeks", language: "English", course_free: "yes", certificate_type: "free_certificate", certificate_terms: null, registration: null, has_lessons: true, has_practice: true, roadmap_month: 1, academic_policy_url: "https://cs50.harvard.edu/python/honesty/", verified_at: "2026-12-15", verification_note: "Rəsmi səhifə yoxlanılıb." }],
};

/** Signs in with a fake session and answers every Supabase call locally. Nothing leaves the browser. */
export async function mockSupabase(page: Page, opts: { tables?:Record<string,unknown[]>; signedIn?: boolean; bridge?: "down" | "up"; claudeLastPoll?: string | null } = {}): Promise<MockState> {
  const state: MockState = { rpcCalls: [], inserts: [], bridge: opts.bridge ?? "down" };
  if (opts.signedIn !== false) {
    await page.addInitScript(([key, token, uid]) => {
      localStorage.setItem(key, JSON.stringify({ access_token: token, refresh_token: "r", token_type: "bearer", expires_in: 3600, expires_at: 4102444800,
        user: { id: uid, aud: "authenticated", role: "authenticated", email: "owner@example.test", app_metadata: {}, user_metadata: {}, created_at: "2026-12-15T00:00:00Z" } }));
    }, [`sb-${REF}-auth-token`, FAKE_JWT, UID]);
  }
  await page.route(`https://${REF}.supabase.co/**`, async (route: Route) => {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname;
    const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => route.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*", ...headers }, body: JSON.stringify(body) });
    if (req.method() === "OPTIONS") return route.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
    if (p.startsWith("/functions/v1/bridge")) return state.bridge === "down" ? json({ error: "not deployed" }, 503) : json({ results: [] });
    if (p.startsWith("/auth/v1/")) return json({ id: UID, email: "owner@example.test" });
    if (p.startsWith("/rest/v1/rpc/")) {
      const name = p.split("/").pop()!;
      const body = req.postDataJSON?.() ?? null;
      state.rpcCalls.push({ name, body });
      if (name === "enqueue_message" || name === "enqueue_learning") return json({ message_id: "m0000000-0000-4000-8000-000000000001", duplicate: false, task_ids: ["t0000000-0000-4000-8000-000000000001"] });
      if (name === "archive_integrity_check") return json({ok:true,total_messages:2,mismatched:0,archive_hash:"test"});
      if (name === "system_check") return json({ dispatch_paused: false, tasks: {}, archive: { ok: true } });
      if (name === "integration_secret_status" || name === "search_memory") return json([]);
      if (name === "claude_poll_status" && opts.claudeLastPoll !== undefined) return json({ key_set: true, created_at: "2026-12-15T18:49:00Z", last_used_at: opts.claudeLastPoll });
      return json({});
    }
    if (p.startsWith("/rest/v1/")) {
      const table = p.split("/").pop()!;
      if (req.method() === "HEAD") return route.fulfill({ status: 200, headers: { "content-range": "*/0", "access-control-allow-origin": "*", "access-control-expose-headers": "content-range" } });
      if (["POST", "PATCH"].includes(req.method())) {
        const body = req.postDataJSON?.() ?? null;
        state.inserts.push({ table, body });
        const row = { id: crypto.randomUUID(), created_at: new Date().toISOString(), ...(Array.isArray(body) ? body[0] : body) };
        const single = (req.headers()["accept"] ?? "").includes("vnd.pgrst.object");
        return json(single ? row : [row], 201);
      }
      const rows = opts.tables?.[table] ?? TABLES[table] ?? [];
      const single = (req.headers()["accept"] ?? "").includes("vnd.pgrst.object");
      if (single) return rows[0] ? json(rows[0]) : json({ code: "PGRST116", message: "no rows" }, 406);
      return json(rows, 200, { "content-range": `0-${Math.max(0, rows.length - 1)}/${rows.length}` });
    }
    return json({});
  });
  return state;
}
