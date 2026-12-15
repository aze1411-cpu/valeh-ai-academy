// Attachment validation: size, extension, declared type AND magic bytes (never trust the browser's MIME alone).
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const ALLOWED: Record<string, string> = {
  pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", txt: "text/plain", md: "text/markdown",
};

export function safeFileName(name: string): string {
  const base = name.normalize("NFKD").replace(/[^\w.-]+/g, "_").replace(/_+/g, "_").replace(/^[._]+/, "");
  return base.length>120?base.slice(0,100)+base.slice(-20):base||"file";
}

export function detectType(bytes: Uint8Array): string | null {
  const s = (o: number, sig: number[]) => sig.every((b, i) => bytes[o + i] === b);
  if (s(0, [0x25, 0x50, 0x44, 0x46, 0x2d])) return "application/pdf";
  if (s(0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (s(0, [0xff, 0xd8, 0xff])) return "image/jpeg";
  // text: no NUL bytes in the first 4 KB and valid UTF-8
  const head = bytes;
  if (head.includes(0)) return null;
  try { new TextDecoder("utf-8", { fatal: true }).decode(head); return "text/plain"; } catch { return null; }
}

export function validateFile(name: string, size: number, bytes: Uint8Array): { ok: true; mime: string } | { ok: false; error: string } {
  if (size <= 0) return { ok: false, error: "Fayl boşdur." };
  if (size > MAX_FILE_BYTES) return { ok: false, error: "Fayl 10 MB-dan böyükdür." };
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const expected = ALLOWED[ext];
  if (!expected) return { ok: false, error: "İcazəli növlər: PDF, PNG, JPG, TXT, MD." };
  const real = detectType(bytes);
  const textual = expected.startsWith("text/");
  if (!real || (textual ? real !== "text/plain" : real !== expected)) return { ok: false, error: "Faylın məzmunu uzantısına uyğun deyil." };
  return { ok: true, mime: expected };
}

export async function sha256Hex(data: ArrayBuffer | Uint8Array | string): Promise<string> {
  const buf = typeof data === "string" ? new TextEncoder().encode(data) : data instanceof Uint8Array ? data : new Uint8Array(data);
  const d = await crypto.subtle.digest("SHA-256", buf as BufferSource);
  return Array.from(new Uint8Array(d)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
