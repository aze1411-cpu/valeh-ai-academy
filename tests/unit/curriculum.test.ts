import { describe, expect, it } from "vitest";
import { ROADMAP } from "../../src/data/roadmap";
import { CERT_CATALOG } from "../../src/data/certificates";
import { PORTFOLIO } from "../../src/data/portfolio";

describe("verified Academy curriculum", () => {
  it("has six ordered stages and a portfolio project per stage", () => {
    expect(ROADMAP.map(m => m.month)).toEqual([1,2,3,4,5,6]);
    expect(PORTFOLIO.map(p => p.month).sort((a,b) => a-b)).toEqual([1,2,3,4,5,6]);
    expect(new Set(PORTFOLIO.map(p => p.slug)).size).toBe(6);
  });
  it("only uses core certificate targets and covers all core courses", () => {
    const core = new Set(ROADMAP.flatMap(m => m.courses));
    const targets = new Set(CERT_CATALOG.map(c => c.course_slug));
    expect(core.size).toBe(13);
    expect([...core].sort()).toEqual([...targets].sort());
    expect(CERT_CATALOG.every(c => c.kind === "certificate")).toBe(true);
    for (const m of ROADMAP) for (const c of m.certificates) expect(m.courses).toContain(c);
  });
  it("does not schedule B1 before stage 4", () => {
    expect(ROADMAP.slice(0,3).every(m => m.courses.includes("fcc-english-a2") && !m.courses.includes("fcc-english-b1"))).toBe(true);
  });
});
