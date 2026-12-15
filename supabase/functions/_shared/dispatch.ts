import { serviceClient } from "./http.ts";
import { buildClaudeFireText, CLAUDE_BETA_HEADER, CLAUDE_FIRE_URL_RE } from "./protocol.ts";
const svc = serviceClient();
const AGENT_API_URL = Deno.env.get("SUPABASE_URL") + "/functions/v1/agent-api";
export async function secret(owner: string, name: string): Promise<string | null> {
  const env = Deno.env.get(name);
  if (env) return env;
  const { data } = await svc.rpc("get_integration_secret", { p_owner: owner, p_name: name });
  return (data as string | null) ?? null;
}

export async function config(owner: string, provider: string): Promise<Record<string, string>> {
  const { data } = await svc.from("integration_settings").select("config").eq("owner_id", owner).eq(
    "provider",
    provider,
  ).maybeSingle();
  return (data?.config as Record<string, string>) ?? {};
}

export async function block(taskId: string, reason: string) {
  await svc.rpc("dispatch_mark", { p_task_id: taskId, p_ok: false, p_provider_ref: null, p_reason: reason });
}

export async function dispatchClaude(owner: string, taskId: string, token: string) {
  const fireUrl = (await config(owner, "claude")).fire_url;
  const routineToken = await secret(owner, "CLAUDE_ROUTINE_TOKEN");
  if (!fireUrl || !CLAUDE_FIRE_URL_RE.test(fireUrl) || !routineToken) {
    await block(
      taskId,
      "NOT_CONFIGURED: Claude scheduled task Fire URL və/və ya API token daxil edilməyib (Ayarlar → İnteqrasiyalar).",
    );
    await svc.rpc("mark_integration", {
      p_owner: owner,
      p_provider: "claude",
      p_status: "NOT_CONFIGURED",
      p_error: "missing fire url or token",
    });
    return { task_id: taskId, ok: false, reason: "NOT_CONFIGURED" };
  }
  const res = await fetch(fireUrl, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(15000),
    headers: {
      "Authorization": `Bearer ${routineToken}`,
      "anthropic-beta": CLAUDE_BETA_HEADER,
      "anthropic-version": "2023-06-01",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ text: buildClaudeFireText(taskId, token, AGENT_API_URL) }),
  });
  const body = await res.text();
  if (!res.ok) {
    const reason = res.status === 429
      ? "RATE_LIMITED: Claude scheduled task hourly limit (no automatic retry)"
      : `Claude fire HTTP ${res.status}`;
    await block(taskId, reason);
    await svc.rpc("mark_integration", {
      p_owner: owner,
      p_provider: "claude",
      p_status: res.status === 401 ? "BLOCKED" : "CONFIGURED",
      p_error: reason,
    });
    return { task_id: taskId, ok: false, reason };
  }
  let sessionUrl = "";
  try {
    const url = new URL(JSON.parse(body).claude_code_session_url);
    if (url.origin === "https://claude.ai") sessionUrl = url.origin + url.pathname;
  } catch { /* keep empty */ }
  const { error: markError } = await svc.rpc("dispatch_mark", {
    p_task_id: taskId,
    p_ok: true,
    p_provider_ref: sessionUrl || "claude-fire-accepted",
    p_reason: null,
  });
  if (markError) throw new Error("Could not save dispatch");
  return { task_id: taskId, ok: true, provider_ref: sessionUrl };
}

// Called only after github_result commits the accepted parent. A concurrent owner dispatch
// or poll can win the row lock. Never retry an ambiguous external POST.
export async function continueLesson(owner: string, id: string) {
  if ((await config(owner, "claude")).mode === "poll") return { queued: true };
  const { data, error } = await svc.rpc("dispatch_prepare", { p_task_id: id, p_owner: owner });
  if (error || !data?.ok) return { queued: true, reason: data?.reason ?? "prepare_error" };
  if (data.agent !== "claude") return { ok: false };
  try {
    return await dispatchClaude(owner, id, data.token);
  } catch {
    await block(id, "Claude dispatch interrupted");
    return { ok: false };
  }
}
