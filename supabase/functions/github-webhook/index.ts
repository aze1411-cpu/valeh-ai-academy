// github-webhook — GPT Work results arrive as a PR comment in the private repository.
// HMAC signature (X-Hub-Signature-256) + delivery-id replay protection + strict filters. No JWT.
import { hmacSha256Hex, json, readText, serviceClient } from "../_shared/http.ts";
import { extractGptResult, verifySignatureHeader } from "../_shared/protocol.ts";

import { continueLesson, secret } from "../_shared/dispatch.ts";
const svc = serviceClient();

// Best effort: an answered task PR is closed (not merged) so open drafts stay limited to unanswered work.
async function closeTaskPr(owner: string, repo: string, number: number) {
  try {
    const token = await secret(owner, "GITHUB_TOKEN");
    if (!token) return;
    await fetch(`https://api.github.com/repos/${repo}/pulls/${number}`, {
      method: "PATCH",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
      headers: {
        "Authorization": `Bearer ${token}`,
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "valeh-ai-academy-webhook",
      },
      body: JSON.stringify({ state: "closed" }),
    }).then((r) => r.body?.cancel());
  } catch {
    // The result is already stored; a PR left open is harmless.
  }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json(req, { error: "method_not_allowed" }, 405);
  let raw: string;
  try {
    raw = await readText(req, 512 * 1024);
  } catch {
    return json(req, { error: "invalid_payload" }, 413);
  }
  const event = req.headers.get("x-github-event") ?? "";
  const delivery = req.headers.get("x-github-delivery") ?? "";
  const sig = req.headers.get("x-hub-signature-256");

  // Candidate secrets: env (single owner) or the owner's stored secret. The payload is not trusted before this check.
  const candidates: Array<{ owner: string; secret: string }> = [];
  const envSecret = Deno.env.get("GITHUB_WEBHOOK_SECRET");

  const { data: owners } = await svc.from("integration_settings").select("owner_id,config").eq("provider", "gpt");
  for (const o of owners ?? []) {
    if (envSecret && owners?.length === 1) {
      candidates.push({ owner: o.owner_id, secret: envSecret });
      continue;
    }
    const { data: s } = await svc.rpc("get_integration_secret", {
      p_owner: o.owner_id,
      p_name: "GITHUB_WEBHOOK_SECRET",
    });
    if (s) candidates.push({ owner: o.owner_id, secret: s as string });
  }
  let matched: { owner: string } | null = null;
  for (const c of candidates) {
    if (verifySignatureHeader(sig, await hmacSha256Hex(c.secret, raw))) {
      matched = c;
      break;
    }
  }
  if (!matched) return json(req, { error: "invalid_signature" }, 401);
  if (event === "ping") return json(req, { ok: true, pong: true });
  if (!/^[0-9a-f-]{8,100}$/i.test(delivery)) return json(req, { error: "missing_delivery_id" }, 400);

  let payload: Record<string, any>;
  try {
    payload = JSON.parse(raw);
  } catch {
    return json(req, { error: "invalid_json" }, 400);
  }
  const ownerRow = (owners ?? []).find((o) => o.owner_id === matched!.owner);
  const repo = String((ownerRow?.config as Record<string, string> | undefined)?.repo ?? "");
  if (!ownerRow || !repo) return json(req, { ok: false, reason: "gpt_repo_not_configured" }, 200);
  const check = extractGptResult(event, payload, repo, {
    author_id: ownerRow.config.author_id,
    app_id: ownerRow.config.app_id,
  });
  if (!check.ok) {
    await svc.rpc("webhook_seen", { p_delivery_id: delivery, p_event: event, p_outcome: check.reason });
    return json(req, { ok: false, ignored: check.reason }, 200);
  }
  const status = check.content?.match(/^\s*(BLOCKED|FAILED)(?=[:\s]|$)/i)?.[1]?.toUpperCase() ?? "COMPLETED";
  const { data, error } = await svc.rpc("github_result", {
    p_owner: ownerRow.owner_id,
    p_pr: `https://github.com/${repo}/pull/${payload.issue.number}`,
    p_delivery_id: delivery,
    p_event: event,
    p_task_id: check.taskId,
    p_content: check.content,
    p_status: status,
  });
  if (error) return json(req, { error: "store_failed" }, 500);
  if (data?.accepted) await closeTaskPr(ownerRow.owner_id, repo, payload.issue.number);
  if (data?.accepted && data.next_task) await continueLesson(ownerRow.owner_id, data.next_task);
  return json(req, data ?? { ok: false });
});
