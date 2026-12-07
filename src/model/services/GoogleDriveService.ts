import { BackupFile, isBackupFile } from "./BackupFile";

// Google Drive REST API, called with fetch (same pattern as Lab 05):
// send headers + JSON body, check res.ok, turn bad status codes into errors.
// The backup lives in the hidden "appDataFolder", so the app can only see
// its own files, never the user's other Drive files.
const DRIVE_URL = "https://www.googleapis.com/drive/v3/files";
const UPLOAD_URL = "https://www.googleapis.com/upload/drive/v3/files";

// Smallest Drive permission: only the app's own hidden backup folder.
export const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.appdata";

// Google sign-in link. Google sends the user back to `redirectUri`
// with the access token after "#" (e.g. #access_token=...&scope=...).
export function signInUrl(clientId: string, redirectUri: string) {
  const query = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "token",
    scope: DRIVE_SCOPE,
    prompt: "consent",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${query.toString()}`;
}

// Reads Google's answer from the address Google sent the user back to.
export function readSignInResult(url: string) {
  const answer = new URLSearchParams(url.split("#")[1] ?? "");
  const token = answer.get("access_token");
  if (answer.get("error")) return { error: "Google sign-in was cancelled or failed. Try again." };
  if (!token) return {};
  if (!(answer.get("scope") ?? "").includes(DRIVE_SCOPE))
    return { error: "Drive access was not allowed. Connect again and tick the Google Drive box." };
  return { token };
}

export interface DriveBackupInfo {
  id: string;
  modifiedTime: string;
}

// Friendly messages for the status codes taught in Lab 05.
function errorFor(status: number) {
  if (status === 401) return "Your Google session expired. Connect again.";
  if (status === 403)
    return "Google Drive permission was denied. Disconnect, connect again and tick the Google Drive box.";
  if (status === 404) return "The backup file was not found on Google Drive.";
  if (status >= 500) return "Google Drive is not responding. Try again later.";
  return `Google Drive request failed (${status}).`;
}

async function request(url: string, token: string, options: RequestInit = {}) {
  let res: Response;
  try {
    res = await fetch(url, {
      ...options,
      headers: { Authorization: `Bearer ${token}`, ...options.headers },
    });
  } catch {
    throw new Error("No internet connection. Check your network and retry.");
  }
  if (!res.ok) {
    // Google explains the exact cause in the error body; show it to help fix it.
    let reason = "";
    try {
      const body = await res.json();
      reason = body?.error?.errors?.[0]?.reason || body?.error?.message || "";
    } catch {}
    if (reason === "storageQuotaExceeded")
      throw new Error("Your Google Drive storage is full. Free up space or use another Google account.");
    throw new Error(errorFor(res.status) + (reason ? ` (Google: ${reason})` : ""));
  }
  return res;
}

// GET: find the newest backup file with this name, or null if there is none.
export async function findBackup(token: string, name: string): Promise<DriveBackupInfo | null> {
  const query = encodeURIComponent(`name='${name}'`);
  const res = await request(
    `${DRIVE_URL}?spaces=appDataFolder&q=${query}&orderBy=modifiedTime desc&fields=files(id,modifiedTime)`,
    token,
  );
  const data = await res.json();
  return data.files?.length ? data.files[0] : null;
}

// POST creates the file (first backup); PATCH replaces its content.
export async function uploadBackup(token: string, name: string, data: BackupFile) {
  let backup = await findBackup(token, name);
  if (!backup) {
    const res = await request(DRIVE_URL, token, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, parents: ["appDataFolder"] }),
    });
    backup = await res.json();
  }
  const res = await request(
    `${UPLOAD_URL}/${backup!.id}?uploadType=media&fields=id,modifiedTime`,
    token,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    },
  );
  return (await res.json()) as DriveBackupInfo;
}

// GET ?alt=media downloads the file content, then we check it is valid.
export async function downloadBackup(token: string, id: string) {
  const res = await request(`${DRIVE_URL}/${id}?alt=media`, token);
  let data: unknown;
  try {
    data = await res.json();
  } catch {
    throw new Error("The backup file is damaged and cannot be read.");
  }
  if (!isBackupFile(data))
    throw new Error("The backup file is not a ScanGuard backup.");
  return data;
}
