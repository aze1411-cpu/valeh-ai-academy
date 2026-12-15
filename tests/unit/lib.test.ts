import { describe, expect, it } from "vitest";
import { checkAcademicHonesty } from "../../src/lib/academic";
import { parseCommand } from "../../src/lib/commands";
import { detectType, safeFileName, sha256Hex, validateFile } from "../../src/lib/files";
import { routeMessage } from "../../src/lib/router";
import { clozeSentence, nextInterval, normalizeAnswer } from "../../src/lib/srs";
import { extractUrls, normalizeUrl, parseYouTube } from "../../src/lib/youtube";
import { parseQuizText } from "../../src/pages/Exams";
import { STARTER_VOCAB } from "../../src/data/starterVocab";
import { NAV } from "../../src/data/navigation";
import { ROADMAP } from "../../src/data/roadmap";

describe("AUTO routing", () => {
  it("sends code / explanation to Claude", () => {
    expect(routeMessage("Python-da for loop necə işləyir? izah et", "AUTO").agents).toEqual(["claude"]);
    expect(routeMessage("Bu xətanı düzəlt: TypeError traceback", "AUTO").roleHints.claude).toBe("error_review");
  });
  it("sends research / notes / translation to GPT", () => {
    expect(routeMessage("CS50P üçün mənbə araşdır və konspekt hazırla", "AUTO").agents).toEqual(["gpt"]);
    expect(routeMessage("bu mətni tərcümə et", "AUTO").agents).toEqual(["gpt"]);
  });
  it("defaults to Claude tutor", () => {
    const r = routeMessage("salam", "AUTO");
    expect(r.agents).toEqual(["claude"]);
    expect(r.reason).toContain("default");
  });
  it("BOTH gives complementary, non-duplicated roles", () => {
    const r = routeMessage("dərsi öyrət", "BOTH");
    expect(r.agents).toEqual(["gpt", "claude"]);
    expect(r.roleHints.gpt).not.toBe(r.roleHints.claude);
  });
  it("manual modes are respected", () => {
    expect(routeMessage("kod yaz", "GPT").agents).toEqual(["gpt"]);
    expect(routeMessage("araşdır", "CLAUDE").agents).toEqual(["claude"]);
  });
});

describe("academic honesty", () => {
  it("flags CS50 problem set solution requests", () => {
    expect(checkAcademicHonesty("Indoor Voice problem set-in həllini yaz", "cs50p").flagged).toBe(true);
    expect(checkAcademicHonesty("solve pset 3 for me", null).flagged).toBe(true); // any problem-set solution request is redirected
    expect(checkAcademicHonesty("CS50 pset 3 solution", null).flagged).toBe(true);
    expect(checkAcademicHonesty("CS50 pset 3 solution", null).reason).toContain("cs50.ai");
  });
  it("allows concept questions", () => {
    expect(checkAcademicHonesty("for loop nədir? izah et", "cs50p").flagged).toBe(false);
  });
});

describe("commands", () => {
  it("parses Azerbaijani and English commands", () => {
    expect(parseCommand("BAŞLA")).toBe("BASLA");
    expect(parseCommand("başla")).toBe("BASLA");
    expect(parseCommand("YOXLА")).toBe("YOXLA"); // Cyrillic А
    expect(parseCommand("Günü bitir")).toBe("GUNU_BITIR");
    expect(parseCommand("compact now")).toBe("COMPACT_NOW");
    expect(parseCommand("yeni sessiya")).toBe("YENI_SESSIYA");
    expect(parseCommand("BACKUP")).toBe("BACKUP");
  });
  it("does not treat normal sentences as commands", () => {
    expect(parseCommand("başla deyəndə nə olur?")).toBeNull();
    expect(parseCommand("saxla bunu sözlüyə")).toBeNull();
  });
});

describe("YouTube + URLs", () => {
  it("parses the CS50P test video and playlist", () => {
    const r = parseYouTube("https://www.youtube.com/watch?v=OvKCESUCWII&list=PLhQjrBD2T3817j24-GogXmWqO5Q5vYy0V&index=1");
    expect(r).toEqual({ videoId: "OvKCESUCWII", playlistId: "PLhQjrBD2T3817j24-GogXmWqO5Q5vYy0V" });
    expect(parseYouTube("https://youtu.be/OvKCESUCWII").videoId).toBe("OvKCESUCWII");
    expect(parseYouTube("https://evil.com/watch?v=OvKCESUCWII").videoId).toBeNull();
  });
  it("normalizes URLs so the same source is not researched twice", () => {
    expect(normalizeUrl("https://youtu.be/OvKCESUCWII?si=abc")).toBe("youtube:OvKCESUCWII");
    expect(normalizeUrl("https://www.youtube.com/watch?v=OvKCESUCWII&list=X")).toBe("youtube:OvKCESUCWII");
    expect(normalizeUrl("https://www.Example.com/a/?utm_source=x#top")).toBe("example.com/a");
  });
  it("extracts only https URLs", () => {
    expect(extractUrls("bax https://a.com/x və http://b.com və javascript:alert(1)")).toEqual(["https://a.com/x"]);
  });
});

describe("file validation", () => {
  const pdf = new TextEncoder().encode("%PDF-1.7\n...");
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);
  it("checks magic bytes, not just extension", () => {
    expect(validateFile("a.pdf", 100, pdf)).toEqual({ ok: true, mime: "application/pdf" });
    expect(validateFile("a.png", 100, png).ok).toBe(true);
    expect(validateFile("evil.pdf", 100, png).ok).toBe(false);
    expect(validateFile("a.txt", 10, new TextEncoder().encode("Salam ə ğ ş")).ok).toBe(true);
  });
  it("rejects disallowed types and sizes", () => {
    expect(validateFile("a.exe", 10, pdf).ok).toBe(false);
    expect(validateFile("a.html", 10, new TextEncoder().encode("<script>")).ok).toBe(false);
    expect(validateFile("a.pdf", 11 * 1024 * 1024, pdf).ok).toBe(false);
    expect(validateFile("a.pdf", 0, pdf).ok).toBe(false);
    expect(detectType(new Uint8Array([0, 1, 2]))).toBeNull();
  });
  it("makes storage-safe file names", () => {
    expect(safeFileName("../../etc/passwd")).toBe("etc_passwd");
    expect(safeFileName("Dərs 1 (notes).pdf")).toMatch(/^[A-Za-z0-9._-]+$/);
  });
  it("hashes with SHA-256", async () => {
    expect(await sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
});

describe("spaced repetition", () => {
  it("follows SM-2", () => {
    expect(nextInterval({ ease: 2.5, interval_days: 0, repetitions: 0 }, 4).interval).toBe(1);
    expect(nextInterval({ ease: 2.5, interval_days: 1, repetitions: 1 }, 4).interval).toBe(6);
    expect(nextInterval({ ease: 2.5, interval_days: 6, repetitions: 2 }, 5).interval).toBe(16);
    expect(nextInterval({ ease: 2.5, interval_days: 6, repetitions: 2 }, 1)).toMatchObject({ interval: 1, repetitions: 0 });
    expect(nextInterval({ ease: 1.3, interval_days: 6, repetitions: 2 }, 0).ease).toBe(1.3);
  });
  it("builds cloze and normalizes answers", () => {
    expect(clozeSentence("The function returns the sum.", "function")).toBe("The _____ returns the sum.");
    expect(clozeSentence("Nothing here", "loop")).toBeNull();
    expect(normalizeAnswer("  The Loop! ")).toBe("the loop");
  });
});

describe("content data", () => {
  it("has the 17 required menu items in order", () => {
    expect(NAV.map((n) => n.az)).toEqual(["Ana panel", "AI Chat", "Kurslar", "Təhsil planı", "Gündəlik dərslər", "Konspektlər", "Praktiki tapşırıqlar", "EN–AZ sözlük", "Flashcards", "İmtahanlar", "Layihələr", "Sertifikatlar", "AI agentləri", "Ortaq yaddaş", "Statistika", "Arxiv", "Ayarlar"]);
  });
  it("has 6 roadmap months", () => { expect(ROADMAP.map((m) => m.month)).toEqual([1, 2, 3, 4, 5, 6]); });
  it("starter vocabulary rows are complete and unique", () => {
    expect(STARTER_VOCAB.length).toBeGreaterThanOrEqual(50);
    for (const v of STARTER_VOCAB) { expect(v.term && v.translation_az && v.pronunciation && v.example_en && v.example_az).toBeTruthy(); expect(/[Ѐ-ӿ]/.test(v.pronunciation)).toBe(false); }
    expect(new Set(STARTER_VOCAB.map((v) => v.term.toLowerCase())).size).toBe(STARTER_VOCAB.length);
  });
  it("parses the quiz authoring format", () => {
    const q = parseQuizText("1) len(\"ab\")?\n- 1\n* 2\n- 3\nizah: iki hərf\n\nBoş sual\n");
    expect(q).toHaveLength(1);
    expect(q[0]).toMatchObject({ q: "len(\"ab\")?", options: ["1", "2", "3"], answer: 1, explanation: "iki hərf" });
  });
});

describe("Colloquial AZ routing",()=>{
  it.each([["arasdir","research"],["tercume et","translation"],["konspekt hazirla","notes_az"],["sertifikat tap","certificates"]])("%s → GPT", (input,role)=>{
    expect(routeMessage(input,"AUTO").roleHints.gpt).toBe(role);
  });
  it.each([["izah ele","tutor"],["oyret","tutor"],["meni imtahan ele","exam_simulation"]])("%s → Claude",(input,role)=>{
    expect(routeMessage(input,"AUTO").roleHints.claude).toBe(role);
  });
  it("uses the sequential workflow for a playlist but rejects credentials and lookalikes",()=>{
    const url="https://www.youtube.com/playlist?list=PLhQjrBD2T3817j24-GogXmWqO5Q5vYy0V";
    expect(routeMessage(url,"AUTO").agents).toEqual(["gpt","claude"]);
    expect(routeMessage(url,"GPT").agents).toEqual(["gpt"]);
    expect(parseYouTube(url.replace("www.","bad@www.")).playlistId).toBeNull();
    expect(parseYouTube(url.replace(".com/",".com.invalid/")).playlistId).toBeNull();
    expect(parseCommand("GÜNÜ BİTİR")).toBe("GUNU_BITIR");
  });
});
