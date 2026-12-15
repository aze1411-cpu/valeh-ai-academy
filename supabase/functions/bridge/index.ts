// bridge — owner-only entry point (user JWT verified in code): dispatch queued tasks, integration status, source info.
// Secrets are read server-side only (env first, then the write-only private table). Nothing is retried automatically.
import { corsHeaders, json, readJson, serviceClient, UUID_RE } from "../_shared/http.ts";
import { buildClaudeFireText, buildGptTaskMarkdown, CLAUDE_BETA_HEADER, CLAUDE_FIRE_URL_RE, GPT_PR_PREFIX } from "../_shared/protocol.ts";

const svc = serviceClient();
const PROJECT_URL = Deno.env.get("SUPABASE_URL")!;
const AGENT_API_URL = `${PROJECT_URL}/functions/v1/agent-api`;

async function secret(owner: string, name: string): Promise<string | null> {
  const env = Deno.env.get(name);
  if (env) return env;
  const { data } = await svc.rpc("get_integration_secret", { p_owner: owner, p_name: name });
  return (data as string | null) ?? null;
}

async function config(owner: string, provider: string): Promise<Record<string, string>> {
  const { data } = await svc.from("integration_settings").select("config").eq("owner_id", owner).eq("provider", provider).maybeSingle();
  return (data?.config as Record<string, string>) ?? {};
}

async function block(taskId: string, reason: string) {
  await svc.rpc("dispatch_mark", { p_task_id: taskId, p_ok: false, p_provider_ref: null, p_reason: reason });
}

async function dispatchClaude(owner: string, taskId: string, token: string) {
  const fireUrl = (await config(owner, "claude")).fire_url;
  const routineToken = await secret(owner, "CLAUDE_ROUTINE_TOKEN");
  if (!fireUrl || !CLAUDE_FIRE_URL_RE.test(fireUrl) || !routineToken) {
    await block(taskId, "NOT_CONFIGURED: Claude scheduled task Fire URL və/və ya API token daxil edilməyib (Ayarlar → İnteqrasiyalar).");
    await svc.rpc("mark_integration", { p_owner: owner, p_provider: "claude", p_status: "NOT_CONFIGURED", p_error: "missing fire url or token" });
    return { task_id: taskId, ok: false, reason: "NOT_CONFIGURED" };
  }
  const res = await fetch(fireUrl, {
    method: "POST",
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
    const reason = res.status === 429 ? "RATE_LIMITED: Claude scheduled task hourly limit (no automatic retry)" : `Claude fire HTTP ${res.status}: ${body.slice(0, 300)}`;
    await block(taskId, reason);
    await svc.rpc("mark_integration", { p_owner: owner, p_provider: "claude", p_status: res.status === 401 ? "BLOCKED" : "CONFIGURED", p_error: reason });
    return { task_id: taskId, ok: false, reason };
  }
  let sessionUrl = "";
  try { sessionUrl = JSON.parse(body).claude_code_session_url ?? ""; } catch { /* keep empty */ }
  await svc.rpc("dispatch_mark", { p_task_id: taskId, p_ok: true, p_provider_ref: sessionUrl || "claude-fire-accepted", p_reason: null });
  return { task_id: taskId, ok: true, provider_ref: sessionUrl };
}

async function gh(token: string, path: string, init: RequestInit = {}) {
  const res = await fetch(`https://api.github.com${path}`, {
    ...init,
    headers: { "Authorization": `Bearer ${token}`, "Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "valeh-ai-academy-bridge", ...(init.headers ?? {}) },
  });
  const text = await res.text();
  return { ok: res.ok, status: res.status, data: text ? JSON.parse(text) : null };
}

async function dispatchGpt(owner: string, taskId: string) {
  const repo = (await config(owner, "gpt")).repo;
  const ghToken = await secret(owner, "GITHUB_TOKEN");
  if (!repo || !ghToken) {
    await block(taskId, "NOT_CONFIGURED: GPT Work üçün private repo və GitHub token daxil edilməyib (Ayarlar → İnteqrasiyalar).");
    await svc.rpc("mark_integration", { p_owner: owner, p_provider: "gpt", p_status: "NOT_CONFIGURED", p_error: "missing repo or token" });
    return { task_id: taskId, ok: false, reason: "NOT_CONFIGURED" };
  }
  const { data: ctx, error } = await svc.rpc("build_agent_context", { p_task_id: taskId });
  if (error) { await block(taskId, `context error: ${error.message}`); return { task_id: taskId, ok: false, reason: "context_error" }; }
  const repoInfo = await gh(ghToken, `/repos/${repo}`);
  if (!repoInfo.ok) { await block(taskId, `GitHub repo access failed (HTTP ${repoInfo.status})`); return { task_id: taskId, ok: false, reason: "github_repo" }; }
  if (!repoInfo.data.private) { await block(taskId, "Refused: GPT task repository must be private"); return { task_id: taskId, ok: false, reason: "repo_not_private" }; }
  const base = repoInfo.data.default_branch;
  const ref = await gh(ghToken, `/repos/${repo}/git/ref/heads/${base}`);
  if (!ref.ok) { await block(taskId, `GitHub base ref failed (HTTP ${ref.status})`); return { task_id: taskId, ok: false, reason: "github_ref" }; }
  const branch = `academy-gpt/${taskId}`;
  const br = await gh(ghToken, `/repos/${repo}/git/refs`, { method: "POST", body: JSON.stringify({ ref: `refs/heads/${branch}`, sha: ref.data.object.sha }) });
  if (!br.ok && br.status !== 422) { await block(taskId, `GitHub branch failed (HTTP ${br.status})`); return { task_id: taskId, ok: false, reason: "github_branch" }; }
  const md = buildGptTaskMarkdown(ctx);
  const file = await gh(ghToken, `/repos/${repo}/contents/queue/gpt/${taskId}.md`, {
    method: "PUT",
    body: JSON.stringify({ message: `${GPT_PR_PREFIX} ${taskId}`, content: btoa(unescape(encodeURIComponent(md))), branch }),
  });
  if (!file.ok && file.status !== 422) { await block(taskId, `GitHub file failed (HTTP ${file.status})`); return { task_id: taskId, ok: false, reason: "github_file" }; }
  const pr = await gh(ghToken, `/repos/${repo}/pulls`, {
    method: "POST",
    body: JSON.stringify({ title: `${GPT_PR_PREFIX} ${taskId}`, head: branch, base, draft: true,
      body: "Valeh AI Academy → GPT Work task. Read `queue/gpt/" + taskId + ".md` and answer with ONE comment starting with `ACADEMY-RESULT " + taskId + "`. Do not merge." }),
  });
  if (!pr.ok) { await block(taskId, `GitHub PR failed (HTTP ${pr.status})`); return { task_id: taskId, ok: false, reason: "github_pr" }; }
  await svc.rpc("dispatch_mark", { p_task_id: taskId, p_ok: true, p_provider_ref: pr.data.html_url, p_reason: null });
  return { task_id: taskId, ok: true, provider_ref: pr.data.html_url };
}

async function status(owner: string) {
  const [claudeCfg, gptCfg, claudeTok, ghTok, hook] = await Promise.all([
    config(owner, "claude"), config(owner, "gpt"), secret(owner, "CLAUDE_ROUTINE_TOKEN"), secret(owner, "GITHUB_TOKEN"), secret(owner, "GITHUB_WEBHOOK_SECRET"),
  ]);
  const { data: rows } = await svc.from("integration_settings").select("provider,status,last_verified_at,last_error").eq("owner_id", owner);
  const st = (p: string) => rows?.find((r) => r.provider === p);
  return {
    claude: { mode: claudeCfg.mode === "poll" ? "poll" : "trigger", fire_url_set: !!claudeCfg.fire_url, token_set: !!claudeTok,
      ready: claudeCfg.mode === "poll" || (!!claudeCfg.fire_url && !!claudeTok), ...st("claude") },
    gpt: { repo: gptCfg.repo ?? null, token_set: !!ghTok, webhook_secret_set: !!hook, ready: !!gptCfg.repo && !!ghTok && !!hook, ...st("gpt") },
    gdrive: { status: "NOT_CONFIGURED", note: "Google OAuth client is not set up; use local export / private storage." },
    agent_api_url: AGENT_API_URL,
    webhook_url: `${PROJECT_URL}/functions/v1/github-webhook`,
  };
}

async function sourceInfo(url: string) {
  if (!/^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//.test(url)) return { ok: false, reason: "only_youtube_supported" };
  const res = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`);
  if (!res.ok) return { ok: false, reason: `oembed_http_${res.status}` };
  const d = await res.json();
  return { ok: true, title: String(d.title ?? "").slice(0, 300), author: String(d.author_name ?? "").slice(0, 200), provider: "YouTube oEmbed" };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "method_not_allowed" }, 405);
  // Own JWT check (works with both legacy and new Supabase signing keys): the Auth server validates the user token.
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!jwt) return json(req, { error: "unauthorized" }, 401);
  const { data: u, error: ue } = await svc.auth.getUser(jwt);
  if (ue || !u?.user) return json(req, { error: "unauthorized" }, 401);
  const owner = u.user.id;
  let body: Record<string, unknown>;
  try { body = await readJson(req, 16 * 1024); } catch (e) { return json(req, { error: String((e as Error).message) }, 400); }

  switch (body.action) {
    case "status":
      return json(req, await status(owner));
    case "source_info":
      return json(req, await sourceInfo(String(body.url ?? "").slice(0, 2000)));
    case "dispatch": {
      const ids = Array.isArray(body.task_ids) ? body.task_ids.map(String).filter((x) => UUID_RE.test(x)).slice(0, 4) : [];
      if (!ids.length) return json(req, { error: "task_ids required" }, 400);
      const results = [];
      const claudeMode = (await config(owner, "claude")).mode;
      for (const id of ids) {
        if (claudeMode === "poll") {
          // Token-less mode: Claude tasks stay QUEUED until the scheduled Claude task polls them.
          const { data: tk } = await svc.from("agent_tasks").select("agent_id,status").eq("id", id).eq("owner_id", owner).maybeSingle();
          if (tk?.agent_id === "claude") { results.push({ task_id: id, ok: true, queued: true, reason: "POLL_MODE", status: tk.status }); continue; }
        }
        const { data: prep, error } = await svc.rpc("dispatch_prepare", { p_task_id: id, p_owner: owner });
        if (error) { results.push({ task_id: id, ok: false, reason: error.message }); continue; }
        if (!prep?.ok) { results.push({ task_id: id, ok: false, reason: prep?.reason, status: prep?.status }); continue; }
        try {
          results.push(prep.agent === "claude" ? await dispatchClaude(owner, id, prep.token) : await dispatchGpt(owner, id));
        } catch (e) {
          await block(id, `dispatch error: ${(e as Error).message.slice(0, 300)}`);
          results.push({ task_id: id, ok: false, reason: "dispatch_error" });
        }
      }
      return json(req, { results });
    }
    default:
      return json(req, { error: "unknown_action" }, 400);
  }
});
