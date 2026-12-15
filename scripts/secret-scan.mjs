#!/usr/bin/env node
// Fails (exit 1) if anything that looks like a secret is in tracked/untracked source files or in the built bundle (dist/).
// The Supabase *publishable* key (sb_publishable_…) is public by design and is allowed.
import { execSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const PATTERNS = [
  ["Supabase secret key", /sb_secret_[A-Za-z0-9_-]{10,}/],
  ["JWT (possible service_role / anon legacy key)", /eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/],
  ["Anthropic API key", /sk-ant-[A-Za-z0-9_-]{10,}/],
  ["OpenAI API key", /sk-(proj-)?[A-Za-z0-9]{32,}/],
  ["GitHub token", /\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b|github_pat_[A-Za-z0-9_]{40,}/],
  ["AWS access key", /\bAKIA[0-9A-Z]{16}\b/],
  ["Private key", /-----BEGIN (RSA |EC |OPENSSH |)PRIVATE KEY-----/],
  ["Google API key", /\bAIza[0-9A-Za-z_-]{35}\b/],
  ["Slack token", /\bxox[abpr]-[A-Za-z0-9-]{10,}/],
  ["Assigned service role value", /SERVICE_ROLE_KEY\s*[=:]\s*["']?[A-Za-z0-9_.-]{20,}/],
];
const SKIP_DIRS = new Set(["node_modules", ".git", "test-results", "playwright-report"]);
const BINARY = /\.(png|jpe?g|gif|webp|ico|pdf|woff2?|ttf|mp4|zip)$/i;

function gitFiles() {
  try { return execSync("git ls-files -co --exclude-standard", { encoding: "utf8" }).split("\n").filter(Boolean); } catch { return []; }
}
function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir)) {
    if (SKIP_DIRS.has(e)) continue;
    const p = join(dir, e);
    if (statSync(p).isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}
const files = [...new Set([...gitFiles(), ...walk("dist")])].filter((f) => !BINARY.test(f) && f !== "scripts/secret-scan.mjs" && existsSync(f));
let bad = 0;
for (const f of files) {
  const text = readFileSync(f, "utf8");
  for (const [name, re] of PATTERNS) {
    const m = text.match(re);
    if (m) { bad++; console.error(`SECRET? ${name} in ${f}: ${m[0].slice(0, 12)}…`); }
  }
  if (f.startsWith("dist/") && /service_role/.test(text)) { bad++; console.error(`SECRET? "service_role" string in bundle ${f}`); }
}
console.log(`secret-scan: ${files.length} files scanned, ${bad} finding(s)`);
process.exit(bad ? 1 : 0);
