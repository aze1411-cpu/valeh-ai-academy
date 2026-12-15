// Run using npm run test:edge. Local read and env permissions only, no network permission.
import { strict as assert } from "node:assert";
import { createHmac } from "node:crypto";
const id = "f0000000-0000-4000-8000-000000000001";
const owner = "f0000000-0000-4000-8000-000000000002";
const repo = "test/academy";
const key = crypto.randomUUID();
const api = "https://example.invalid";
const fire = "https://api.anthropic.com/v1/claude_code/routines/trig_01ABCDEFGHIJKL/fire";
for (
  const [name, value] of Object.entries({
    SUPABASE_URL: api,
    SUPABASE_SERVICE_ROLE_KEY: key,
    GITHUB_WEBHOOK_SECRET: key,
    CLAUDE_ROUTINE_TOKEN: key,
    GITHUB_TOKEN: key,
  })
) Deno.env.set(name, value);

type Handler = (r: Request) => Promise<Response>;
let handler: Handler;
const realServe = Deno.serve;
Object.defineProperty(Deno, "serve", {
  value: (h: Handler) => {
    handler = h;
  },
  configurable: true,
});
async function getHandler(name: string) {
  await import("../../supabase/functions/" + name + "/index.ts");
  return handler;
}
const webhook = await getHandler("github-webhook");
const agent = await getHandler("agent-api");
const bridge = await getHandler("bridge");
Object.defineProperty(Deno, "serve", { value: realServe });
const calls: { url: string; body: Record<string, unknown> }[] = [];
let provider = "claude";
let allowed = true;
const config = { repo, app_id: "9", author_id: "10", fire_url: fire };
const original = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const req = new Request(input, init);
  const url = new URL(req.url);
  const path = url.pathname;
  const body = JSON.parse(await req.text() || "{}");
  calls.push({ url: req.url, body });
  if (req.url === fire) return new Response("must not echo raw response", { status: 429 });
  if (url.hostname === "api.github.com") {
    if (path.endsWith("/pulls")) return Response.json({ html_url: "https://github.com/" + repo + "/pull/7" });
    return Response.json({ private: true, full_name: repo, default_branch: "main", object: { sha: "commit" } });
  }
  assert.equal(url.origin, api);
  if (path === "/auth/v1/user") return Response.json({ id: owner });
  if (path.endsWith("/is_academy_owner")) return Response.json(allowed);
  if (path.endsWith("/integration_settings")) return Response.json([{ owner_id: owner, config }]);
  if (path.endsWith("/dispatch_prepare")) return Response.json({ ok: true, agent: provider, token: "a".repeat(64) });
  if (path.endsWith("/build_agent_context")) return Response.json({ task: { id, mode: "GPT", role_hint: "research" } });
  return Response.json({ ok: true, accepted: true });
};
function request(body: unknown, headers: Record<string, string> = {}) {
  return new Request(api, { method: "POST", headers, body: JSON.stringify(body) });
}
Deno.test("signed private comment reaches exactly the expected owner/PR; tampering stops at HMAC", async () => {
  const payload = {
    action: "created",
    repository: { full_name: repo, private: true },
    issue: { number: 7, pull_request: {}, title: "[ACADEMY-GPT] " + id },
    sender: { id: 10 },
    comment: {
      user: { type: "Bot", id: 10 },
      performed_via_github_app: { id: 9 },
      created_at: new Date().toISOString(),
      body: "ACADEMY-RESULT " + id + "\nBLOCKED: no source",
    },
  };
  const headers = {
    "x-github-event": "issue_comment",
    "x-github-delivery": crypto.randomUUID(),
    "x-hub-signature-256": "sha256=" + createHmac("sha256", key).update(JSON.stringify(payload)).digest("hex"),
  };
  assert.equal((await webhook(request({ ...payload, action: "edited" }, headers))).status, 401);
  assert.equal((await webhook(request(payload, headers))).status, 200);
  const results = calls.filter((c) => c.url.endsWith("/github_result"));
  assert.equal(results.length, 1);
  assert.equal(results[0].body.p_pr, "https://github.com/test/academy/pull/7");
  assert.equal(results[0].body.p_owner, owner);
  assert.equal(results[0].body.p_status, "BLOCKED");
  const close = calls.filter((c) => c.url === "https://api.github.com/repos/test/academy/pulls/7");
  assert.equal(close.length, 1);
  assert.deepEqual(close[0].body, { state: "closed" });
});
Deno.test("owner JWT gate and Claude 429 block without retry or leaked body", async () => {
  const d = { action: "dispatch", task_ids: [id] };
  const auth = { authorization: "Bearer test" };
  assert.equal((await bridge(request(d))).status, 401);
  allowed = false;
  assert.equal((await bridge(request(d, auth))).status, 403);
  allowed = true;
  const res = await (await bridge(request(d, auth))).text();
  assert.match(res, /RATE_LIMITED/);
  assert(!res.includes("must not echo"));
  const fires = calls.filter((c) => c.url === fire);
  assert.equal(fires.length, 1);
  assert.match(String(fires[0].body.text), /VALEH_AI_ACADEMY_TASK/);
});
Deno.test("GPT creates a draft only in the selected private repository", async () => {
  provider = "gpt";
  const res = await bridge(request({ action: "dispatch", task_ids: [id] }, { authorization: "Bearer test" }));
  assert.equal((await res.json()).results[0].ok, true);
  const pr = calls.find((c) => c.url.endsWith("/pulls"))!;
  assert.equal(pr.body.draft, true);
  assert.equal(pr.body.head, "academy-gpt/" + id);
  assert.equal(pr.body.base, "main");
});
Deno.test("agent-api takes the Pro-only poll key from the X-Academy-Poll-Key header", async () => {
  calls.length = 0;
  const k = "c".repeat(64);
  assert.equal((await agent(request({ action: "poll", agent: "claude" }))).status, 400);
  assert.equal((await agent(request({ action: "poll", agent: "gpt" }, { "x-academy-poll-key": k }))).status, 400);
  assert.equal(calls.length, 0);
  assert.equal((await agent(request({ action: "poll", agent: "claude" }, { "x-academy-poll-key": k }))).status, 200);
  const polls = calls.filter((c) => c.url.endsWith("/agent_poll"));
  assert.equal(polls.length, 1);
  assert.equal(polls[0].body.p_key, k);
  assert.equal((await agent(request({ action: "poll", agent: "claude" }, { "x-academy-poll-key": "Bearer " + k }))).status, 200);
  assert.equal(calls.filter((c) => c.url.endsWith("/agent_poll")).at(-1)?.body.p_key, k);
});
Deno.test("agent-api requires explicit status and leaves verification to the transaction", async () => {
  calls.length = 0;
  const b = { action: "submit", task_id: id, token: "a".repeat(64), content: "reason" };
  assert.equal((await agent(request(b))).status, 400);
  const leak = request({ ...b, status: "COMPLETED", memory: [{ content: b.token }] });
  assert.equal((await agent(leak)).status, 400);
  assert.equal(calls.length, 0);
  for (const status of ["BLOCKED", "FAILED"]) assert.equal((await agent(request({ ...b, status }))).status, 200);
  assert.equal(calls.filter((c) => c.url.endsWith("/mark_integration")).length, 0);
  globalThis.fetch = original;
});
