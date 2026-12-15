// agent-api — called by the Claude cloud session (no JWT). Authorised by the per-task capability token,
// or (action "poll", Claude Pro-only mode) by the owner's narrow poll key, which only hands out the next QUEUED Claude task.
import { json, readJson, serviceClient, TOKEN_RE, UUID_RE } from "../_shared/http.ts";

const svc = serviceClient();

Deno.serve(async (req) => {
  if (req.method !== "POST") return json(req, { error: "method_not_allowed" }, 405);
  let b: Record<string, unknown>;
  try {
    b = await readJson(req, 256 * 1024);
  } catch (e) {
    return json(req, { error: String((e as Error).message) }, 400);
  }
  if (b.action === "poll") {
    // Claude Pro-only mode: a scheduled Claude task asks for the oldest QUEUED task with its narrow poll key.
    // The key normally arrives as the X-Academy-Poll-Key header, added by the Claude cloud environment's
    // network secret, so it is never part of the task prompt. A key in the body is still accepted.
    // The secret form pre-fills a "Bearer" prefix; accept the key with or without it.
    const key = String(b.key ?? req.headers.get("x-academy-poll-key") ?? "").trim().replace(/^Bearer\s+/i, "");
    if (b.agent !== "claude" || !TOKEN_RE.test(key)) return json(req, { error: "invalid_poll_request" }, 400);
    const { data, error } = await svc.rpc("agent_poll", { p_agent: "claude", p_key: key });
    if (error) return json(req, { error: "poll_failed" }, 500);
    return json(req, data, data?.ok ? 200 : 403);
  }
  const taskId = String(b.task_id ?? "");
  const token = String(b.token ?? "");
  if (!UUID_RE.test(taskId) || !TOKEN_RE.test(token)) return json(req, { error: "invalid_task_or_token" }, 400);

  if (b.action === "claim") {
    const { data, error } = await svc.rpc("agent_claim", { p_task_id: taskId, p_token: token });
    if (error) return json(req, { error: "claim_failed" }, 500);
    return json(req, data, data?.ok ? 200 : 403);
  }
  if (b.action === "heartbeat") {
    const { data } = await svc.rpc("agent_heartbeat", { p_task_id: taskId, p_token: token });
    return json(req, data, data?.ok ? 200 : 403);
  }
  if (b.action === "submit") {
    const status = String(b.status ?? "");
    const content = typeof b.content === "string" ? b.content : "";
    if (!["COMPLETED", "FAILED", "BLOCKED"].includes(status) || !content.trim() || content.length > 100000) {
      return json(req, { error: "invalid_result" }, 400);
    }
    // A compromised prompt must not turn the callback capability into archived text.
    if (JSON.stringify([content, b.sources, b.terms, b.memory]).toLowerCase().includes(token)) {
      return json(req, { error: "credential_in_result" }, 400);
    }
    const arr = (v: unknown, max: number) => (Array.isArray(v) ? v.slice(0, max) : []);
    const { data, error } = await svc.rpc("agent_submit", {
      p_task_id: taskId,
      p_token: token,
      p_status: status,
      p_content: content,
      p_sources: arr(b.sources, 30).filter((x) => typeof x?.url === "string" && /^https:\/\/[^\s]+$/.test(x.url)).map(
        (x) => ({ url: x.url.slice(0, 2000), title: String(x.title ?? "").slice(0, 200) }),
      ),
      p_terms: arr(b.terms, 30),
      p_memory: arr(b.memory, 20),
    });
    if (error) return json(req, { error: "submit_failed" }, 500);
    return json(req, data, data?.ok ? 200 : 403);
  }
  return json(req, { error: "unknown_action" }, 400);
});
