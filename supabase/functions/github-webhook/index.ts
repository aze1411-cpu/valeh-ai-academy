// github-webhook — GPT Work results arrive as a PR comment in the private repository.
// HMAC signature (X-Hub-Signature-256) + delivery-id replay protection + strict filters. No JWT.
import { hmacSha256Hex, json, serviceClient } from "../_shared/http.ts";
import { extractGptResult, verifySignatureHeader } from "../_shared/protocol.ts";

const svc = serviceClient();

Deno.serve(async (req) => {
  if (req.method !== "POST") return json(req, { error: "method_not_allowed" }, 405);
  const raw = await req.text();
  if (raw.length > 512 * 1024) return json(req, { error: "payload_too_large" }, 413);
  const event = req.headers.get("x-github-event") ?? "";
  const delivery = req.headers.get("x-github-delivery") ?? "";
  const sig = req.headers.get("x-hub-signature-256");

  // Candidate secrets: env (single owner) or the owner's stored secret. The payload is not trusted before this check.
  const candidates: Array<{ owner: string | null; secret: string }> = [];
  const envSecret = Deno.env.get("GITHUB_WEBHOOK_SECRET");
  if (envSecret) candidates.push({ owner: null, secret: envSecret });
  const { data: owners } = await svc.from("integration_settings").select("owner_id,config").eq("provider", "gpt");
  for (const o of owners ?? []) {
    const { data: s } = await svc.rpc("get_integration_secret", { p_owner: o.owner_id, p_name: "GITHUB_WEBHOOK_SECRET" });
    if (s) candidates.push({ owner: o.owner_id, secret: s as string });
  }
  let matched: { owner: string | null } | null = null;
  for (const c of candidates) {
    if (verifySignatureHeader(sig, await hmacSha256Hex(c.secret, raw))) { matched = c; break; }
  }
  if (!matched) return json(req, { error: "invalid_signature" }, 401);
  if (event === "ping") return json(req, { ok: true, pong: true });
  if (!/^[0-9a-f-]{8,100}$/i.test(delivery)) return json(req, { error: "missing_delivery_id" }, 400);

  let payload: Record<string, any>;
  try { payload = JSON.parse(raw); } catch { return json(req, { error: "invalid_json" }, 400); }
  const ownerRow = (owners ?? []).find((o) => (matched!.owner ? o.owner_id === matched!.owner : true));
  const repo = String((ownerRow?.config as Record<string, string> | undefined)?.repo ?? "");
  if (!repo) return json(req, { ok: false, reason: "gpt_repo_not_configured" }, 200);
  const check = extractGptResult(event, payload, repo, repo.split("/")[0]);
  if (!check.ok) {
    await svc.rpc("webhook_seen", { p_delivery_id: delivery, p_event: event, p_outcome: check.reason });
    return json(req, { ok: false, ignored: check.reason }, 200);
  }
  const { data, error } = await svc.rpc("github_result", {
    p_delivery_id: delivery, p_event: event, p_task_id: check.taskId, p_content: check.content, p_status: "COMPLETED",
  });
  if (error) return json(req, { error: "store_failed" }, 500);
  if (data?.ok && !data?.duplicate && !data?.duplicate_delivery) {
    const { data: t } = await svc.from("agent_tasks").select("owner_id").eq("id", check.taskId).single();
    if (t) await svc.rpc("mark_integration", { p_owner: t.owner_id, p_provider: "gpt", p_status: "VERIFIED", p_error: null });
  }
  return json(req, data ?? { ok: false });
});
