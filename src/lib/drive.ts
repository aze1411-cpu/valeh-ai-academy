// One user-initiated Drive upload. The implicit grant is short-lived and never persisted.
const scope = "https://www.googleapis.com/auth/drive.file";
export const driveClient = String(import.meta.env.VITE_GOOGLE_CLIENT_ID ?? "");
export const driveRedirect = new URL("drive-callback.html", location.origin + import.meta.env.BASE_URL).href;

export function authorizeDrive(client: string): Promise<string> {
  if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(client)) throw new Error("Google OAuth Client ID düzgün deyil.");
  const state = crypto.randomUUID();
  const query = new URLSearchParams({
    client_id: client,
    redirect_uri: driveRedirect,
    response_type: "token",
    scope,
    state,
  });
  const popup = window.open(
    "https://accounts.google.com/o/oauth2/v2/auth?" + query,
    "_blank",
    "popup,width=500,height=660",
  );
  if (!popup) throw new Error("Google pəncərəsi bloklandı.");
  return new Promise((resolve, reject) => {
    const finish = (token?: string) => {
      window.removeEventListener("message", receive);
      clearTimeout(timer);
      popup.close();
      if (token) resolve(token);
      else reject(new Error("Drive icazəsi alınmadı."));
    };
    const receive = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== popup || e.data?.state !== state) return;
      finish(e.data?.scope?.split(" ").includes(scope) ? e.data.access_token : undefined);
    };
    const timer = setTimeout(() => finish(), 120000);
    window.addEventListener("message", receive);
  });
}

export async function uploadDrive(token: string, zip: Blob, name: string) {
  const headers = { Authorization: "Bearer " + token };
  const session = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,webViewLink",
    {
      method: "POST",
      redirect: "error",
      headers: { ...headers, "Content-Type": "application/json", "X-Upload-Content-Type": "application/zip" },
      body: JSON.stringify({ name, mimeType: "application/zip" }),
    },
  );
  const url = session.headers.get("Location");
  if (!session.ok || !url || new URL(url).origin !== "https://www.googleapis.com") {
    throw new Error("Drive yükləməsi başlamadı.");
  }
  const response = await fetch(url, { method: "PUT", redirect: "error", headers, body: zip });
  if (!response.ok || !(await response.json()).id) {
    throw new Error("Drive yükləməsi təsdiqlənmədi. Yaddaş limitini yoxlayın.");
  }
}
