export function parseYouTube(url: string): { videoId: string | null; playlistId: string | null } {
  let u: URL;
  try { u = new URL(url); } catch { return { videoId: null, playlistId: null }; }
  if (u.protocol!=="https:" || u.username || u.password || u.port || !/^(www\.|m\.)?(youtube\.com|youtu\.be)$/.test(u.hostname)) return { videoId: null, playlistId: null };
  let videoId: string | null = null;
  if (u.hostname.endsWith("youtu.be")) videoId = u.pathname.slice(1);
  else if (u.pathname === "/watch") videoId = u.searchParams.get("v");
  else { const m = u.pathname.match(/^\/(embed|shorts)\/([A-Za-z0-9_-]{11})$/); if (m) videoId = m[2]; }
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

export const cs50Playlist="PLhQjrBD2T3817j24-GogXmWqO5Q5vYy0V";
export function learningSource(text:string) {
  let u:URL;
  try {u=new URL(text.trim());} catch {return null;}
  if(u.protocol!=="https:" || u.username || u.password || u.port || /\s/.test(text.trim())) return null;
  const yt=parseYouTube(u.href);
  if(yt.videoId) return "https://www.youtube.com/watch?v="+yt.videoId;
  if(yt.playlistId && u.pathname==="/playlist") return "https://www.youtube.com/playlist?list="+yt.playlistId;
  if(["cs50.harvard.edu","course.fast.ai","cs336.stanford.edu","academy.openai.com","academy.claude.com","anthropic.skilljar.com"].includes(u.hostname)
     || (u.hostname==="huggingface.co" && u.pathname.startsWith("/learn/"))
     || (u.hostname==="developers.google.com" && u.pathname.startsWith("/machine-learning/"))
     || (u.hostname==="github.com" && /^\/microsoft\/(generative-ai|ai-agents)-for-beginners(\/|$)/.test(u.pathname)))
    return u.origin+u.pathname;
  return null;
}
