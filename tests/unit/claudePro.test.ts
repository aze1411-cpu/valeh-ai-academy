import { describe, expect, it } from "vitest";
import { isClaudeListening, newPollKey, pollKeyHash, POLL_HEADER, POLL_HOST } from "../../src/lib/claudePro";

describe("Claude Pro-only poll key", () => {
  it("creates a fresh 256-bit hex key each time", () => {
    const a = newPollKey();
    const b = newPollKey();
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(b).toMatch(/^[0-9a-f]{64}$/);
    expect(a).not.toBe(b);
  });
  it("hashes like the database (sha256 of the UTF-8 text, lowercase hex)", async () => {
    const key = "ab".repeat(32);
    // Same value as SELECT public.sha256_hex(repeat('ab', 32)).
    expect(await pollKeyHash(key)).toBe("271a413bd339c5709fdceaec41f14f11e9fbfb5042d72d331c65f32b284cd09a");
  });
  it("refuses anything that is not a generated key", async () => {
    await expect(pollKeyHash("short")).rejects.toThrow("invalid_poll_key");
    await expect(pollKeyHash("AB".repeat(32))).rejects.toThrow("invalid_poll_key");
  });
  it("targets only the academy Supabase host with a custom header", () => {
    expect(POLL_HOST).toBe("rzuyhszgeipizwnbsfrf.supabase.co");
    expect(POLL_HEADER).toBe("X-Academy-Poll-Key");
  });
});

describe("Claude study-session status", () => {
  const now = Date.parse("2026-12-15T19:00:00Z");
  it("is listening only shortly after the last queue check", () => {
    expect(isClaudeListening("2026-12-15T18:59:20Z", now)).toBe(true);
    expect(isClaudeListening("2026-12-15T18:56:00Z", now)).toBe(true);
    expect(isClaudeListening("2026-12-15T18:54:00Z", now)).toBe(false);
  });
  it("treats missing or broken timestamps as stopped", () => {
    expect(isClaudeListening(null, now)).toBe(false);
    expect(isClaudeListening("not a date", now)).toBe(false);
    expect(isClaudeListening("2026-12-16T19:00:00Z", now)).toBe(false);
  });
});
