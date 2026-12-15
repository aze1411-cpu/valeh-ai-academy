import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { mockSupabase } from "./mock";

const ROUTES = ["", "chat", "courses", "roadmap", "daily", "notes", "exercises", "vocabulary", "flashcards", "exams", "projects", "certificates", "agents", "memory", "stats", "archive", "settings"];

test("login screen when signed out, with owner-only notice and no a11y violations", async ({ page }) => {
  await mockSupabase(page, { signedIn: false });
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "Valeh AI Academy" })).toBeVisible();
  await expect(page.getByText(/owner-only/i)).toBeVisible();
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(r.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")).map((v) => `${v.id} ${v.nodes.map((n) => n.target).join(",")}`)).toEqual([]);
});

test("every one of the 17 sections renders without crashing", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await mockSupabase(page);
  for (const r of ROUTES) {
    await page.goto(`./#/${r}`);
    await expect(page.locator("main h1").first(), `route /${r}`).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),r+" overflows viewport").toBeTruthy();
  }
  expect(errors).toEqual([]);
});

test("sidebar has all 17 items (desktop)", async ({ page, isMobile }) => {
  test.skip(!!isMobile, "desktop layout");
  await mockSupabase(page);
  await page.goto("./");
  await expect(page.getByRole("navigation", { name: "Əsas menyu" }).getByRole("link")).toHaveCount(17);
});

test("mobile: drawer menu opens and pages do not overflow horizontally", async ({ page, isMobile }) => {
  test.skip(!isMobile, "mobile layout");
  await mockSupabase(page);
  await page.goto("./");
  await page.getByRole("button", { name: "Menyunu aç" }).click();
  await expect(page.getByRole("navigation", { name: "Əsas menyu" }).getByRole("link")).toHaveCount(17);
  for (const r of ["", "chat", "vocabulary", "settings", "agents"]) {
    await page.goto(`./#/${r}`);
    await expect(page.locator("main h1").first()).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `horizontal overflow on /${r}`).toBeLessThanOrEqual(1);
  }
});

test("chat: message is queued honestly when the bridge is not deployed", async ({ page }) => {
  const st = await mockSupabase(page, { bridge: "down" });
  await page.goto("./#/chat");
  await page.getByLabel("Mesaj").fill("Python-da funksiya nədir? izah et");
  await expect(page.getByText(/→ Claude ·/).first()).toBeVisible();
  await page.getByRole("button", { name: /Göndər/ }).click();
  await expect(page.getByText(/QUEUED/).first()).toBeVisible();
  const call = st.rpcCalls.find((c) => c.name === "enqueue_message");
  expect(call).toBeTruthy();
  expect((call!.body as { p_agents: string[] }).p_agents).toEqual(["claude"]);
});

test("chat: CS50 problem-set solution request is redirected to cs50.ai and NOT sent", async ({ page }) => {
  const st = await mockSupabase(page);
  await page.goto("./#/chat");
  await page.getByLabel("Mesaj").fill("CS50 Indoor Voice problem set-in həllini yaz");
  await page.getByRole("button", { name: /Göndər/ }).click();
  await expect(page.getByRole("link", { name: "cs50.ai" })).toBeVisible();
  expect(st.rpcCalls.some((c) => c.name === "enqueue_message")).toBe(false);
});

test("agents page never shows a fake 'working' status without integration", async ({ page }) => {
  await mockSupabase(page);
  await page.goto("./#/agents");
  await expect(page.locator("main").getByText("NOT CONFIGURED").first()).toBeVisible();
  await expect(page.getByText(/işləyir ·/)).toHaveCount(0);
  await expect(page.getByText(/Bridge \(edge function\) əlçatan deyil/)).toBeVisible();
});

test("all 17 pages have no serious/critical accessibility violations", async ({ page }) => {
  test.setTimeout(120_000);
  await mockSupabase(page);
  for (const r of ROUTES) {
    await page.goto(`./#/${r}`);
    await expect(page.locator("main h1").first()).toBeVisible();
    const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const bad = res.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? ""));
    expect.soft(bad.map((v) => `${r}: ${v.id} ${v.nodes[0]?.target}`)).toEqual([]);
  }
});

test("CSP is set and the bundle has no secrets", async ({ page, request }) => {
  await mockSupabase(page);
  await page.goto("./");
  const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content");
  expect(csp).toContain("default-src 'self'");
  expect(csp).toContain("object-src 'none'");
  const html = await (await request.get("./")).text();
  const js = html.match(/assets\/index-[^"]+\.js/)![0];
  const bundle = await (await request.get(`./${js}`)).text();
  expect(bundle.match(/service_role|sb_secret_[A-Za-z0-9_-]{10,}|sk-ant-[A-Za-z0-9_-]{10,}|ghp_[A-Za-z0-9]{30}|eyJ[A-Za-z0-9_-]{10,}\.eyJ/)?.[0] ?? null).toBeNull();
  expect(bundle).toContain("sb_publishable_");
});

test("CS50P playlist enters the learning queue unchanged",async({page})=>{
  const st=await mockSupabase(page);
  await page.goto("./#/chat");
  const link="https://www.youtube.com/playlist?list=PLhQjrBD2T3817j24-GogXmWqO5Q5vYy0V";
  await page.getByLabel("Mesaj").fill(link);
  await expect(page.getByText(/GPT \+ Claude ·/).first()).toBeVisible();
  await page.getByRole("button",{name:/Göndər/}).click();
  await expect.poll(()=>st.rpcCalls.find(c=>c.name==="enqueue_learning")?.body).toMatchObject({p_content:link,p_url:link});
});

test("Settings shows missing setup, hides credentials and offers local ZIP",async({page})=>{
  await mockSupabase(page);
  await page.goto("./#/settings");
  await expect(page.getByText(/Quraşdırma · çatışmayan/)).toBeVisible();
  await expect(page.getByLabel("GitHub App ID")).toBeVisible();
  await expect(page.locator('input[accept*=".zip"]')).toHaveCount(1);
  await page.getByRole("button",{name:"Daxil et",exact:true}).first().click();
  await expect(page.locator('input[type=password]')).toHaveAttribute("autocomplete","off");
});

test("Claude Pro key is created in the browser, only its hash leaves, shown once with network-secret steps", async ({ page }) => {
  const state = await mockSupabase(page);
  await page.goto("./#/settings");
  await expect(page.getByText(/yalnız Claude Pro abunəliyi/).first()).toBeVisible();
  await expect(page.getByLabel("Claude Fire URL")).toBeHidden();
  await page.getByRole("button", { name: "Claude açarı yarat" }).click();
  const key = await page.getByLabel("Claude poll key").inputValue();
  expect(key).toMatch(/^[0-9a-f]{64}$/);
  const call = state.rpcCalls.find((c) => c.name === "set_claude_poll_key");
  const hash = (call?.body as { p_key_hash?: string } | undefined)?.p_key_hash ?? "";
  expect(hash).toMatch(/^[0-9a-f]{64}$/);
  expect(hash).not.toBe(key);
  expect(JSON.stringify(state.rpcCalls)).not.toContain(key);
  await expect(page.getByText("X-Academy-Poll-Key").first()).toBeVisible();
  await expect(page.getByText("rzuyhszgeipizwnbsfrf.supabase.co").first()).toBeVisible();
});

test("GitHub webhook secret can be generated in the browser, copied and saved write-only", async ({ page }) => {
  const state = await mockSupabase(page);
  await page.goto("./#/settings");
  await page.getByRole("listitem").filter({ hasText: "GitHub webhook secret" }).getByRole("button", { name: "Daxil et" }).click();
  await page.getByRole("button", { name: "Təsadüfi yarat" }).click();
  const secret = await page.getByLabel("GITHUB_WEBHOOK_SECRET").inputValue();
  expect(secret).toMatch(/^[0-9a-f]{64}$/);
  await expect(page.getByRole("button", { name: "Kopyala" })).toBeVisible();
  await expect(page.getByText("Issue comments")).toBeVisible();
  await page.getByRole("button", { name: "Saxla" }).last().click();
  await expect.poll(() => state.rpcCalls.find((c) => c.name === "set_integration_secret")?.body)
    .toEqual({ p_name: "GITHUB_WEBHOOK_SECRET", p_value: secret });
});

test("owner writes separate GPT and Claude instructions, each capped at 1500 characters", async ({ page }) => {
  const state = await mockSupabase(page);
  await page.goto("./#/settings");
  const gpt = page.getByLabel("GPT üçün təlimat");
  const claude = page.getByLabel("Claude üçün təlimat");
  await expect(gpt).toHaveAttribute("maxlength", "1500");
  await expect(claude).toHaveAttribute("maxlength", "1500");
  await gpt.fill("  Konspekt cədvəl şəklində olsun.  ");
  await claude.fill("Bir-bir sual ver.");
  await expect(page.getByText("17/1500 simvol", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Təlimatları saxla" }).click();
  await expect.poll(() => state.inserts.find((i) => i.table === "profiles")?.body)
    .toEqual({ gpt_instructions: "Konspekt cədvəl şəklində olsun.", claude_instructions: "Bir-bir sual ver." });
});

test("Chat shows whether Claude is in study mode and how to start it", async ({ page }) => {
  await mockSupabase(page, { claudeLastPoll: null });
  await page.goto("./#/chat");
  const bar = page.getByRole("status").filter({ hasText: "Claude" });
  await expect(bar).toContainText("Claude dayanıb");
  await expect(bar.getByRole("link")).toHaveAttribute("href", "https://claude.ai/code/routines");
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await mockSupabase(page, { claudeLastPoll: new Date().toISOString() });
  await page.reload();
  await expect(page.getByRole("status").filter({ hasText: "Claude" })).toContainText("dərs rejimindədir");
});
