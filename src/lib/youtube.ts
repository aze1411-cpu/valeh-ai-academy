export function parseYouTube(url: string): { videoId: string | null; playlistId: string | null } {
  let u: URL;
  try { u = new URL(url); } catch { return { videoId: null, playlistId: null }; }
  if (!/^(www\.|m\.)?(youtube\.com|youtu\.be)$/.test(u.hostname)) return { videoId: null, playlistId: null };
  let videoId: string | null = null;
  if (u.hostname.endsWith("youtu.be")) videoId = u.pathname.slice(1, 12);
  else if (u.pathname === "/watch") videoId = u.searchParams.get("v");
  else { const m = u.pathname.match(/^\/(embed|shorts)\/([A-Za-z0-9_-]{11})/); if (m) videoId = m[2]; }
  if (videoId && !/^[A-Za-z0-9_-]{11}$/.test(videoId)) videoId = null;
  const list = u.searchParams.get("list");
  return { videoId, playlistId: list && /^[A-Za-z0-9_-]{10,64}$/.test(list) ? list : null };
}

export function extractUrls(text: string): string[] {
  return Array.from(new Set(text.match(/https:\/\/[^\s)>\]]+/g) ?? [])).slice(0, 10);
}

/** Mirrors public.normalize_url() so the client can detect cached sources. */
export function normalizeUrl(url: string): string {
  const { videoId } = parseYouTube(url);
  if (videoId) return `youtube:${videoId}`;
  return url.trim().toLowerCase()
    .replace(/^https?:\/\/(www\.)?/, "")
    .replace(/#.*$/, "")
    .replace(/[?&](utm_[a-z]+|si|feature)=[^&]*/g, "")
    .replace(/\/+$/, "");
}
