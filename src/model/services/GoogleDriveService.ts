import { BackupFile, isBackupFile } from "./BackupFile";

// Google Drive REST API, called with fetch (same pattern as Lab 05):
// send headers + JSON body, check res.ok, turn bad status codes into errors.
// The "drive.file" permission lets the app see only the files it created
// itself (its backup file), never the user's other Drive files.
const DRIVE_URL = "https://www.googleapis.com/drive/v3/files";
const UPLOAD_URL = "https://www.googleapis.com/upload/drive/v3/files";

// Smallest Drive permission that Google allows on both web and phone sign-in:
// only files created by ScanGuard. (The hidden-folder permission
// "drive.appdata" is refused by Google's phone sign-in with "invalid_scope".)
export const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";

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

// ---- Phone sign-in (Google "TVs and Limited Input devices" flow) ----
// Expo Go cannot receive Google's redirect, so on the phone the app shows a
// short code; the user types it at google.com/device (on the phone or any
// computer) and the app asks Google with fetch until it is approved.
const DEVICE_CODE_URL = "https://oauth2.googleapis.com/device/code";
const TOKEN_URL = "https://oauth2.googleapis.com/token";

export interface DeviceSignIn {
  deviceCode: string;
  userCode: string;
  verificationUrl: string;
  interval: number; // seconds between checks
  expiresIn: number; // seconds until the code stops working
}

export interface TokenReply {
  token?: string;
  refreshToken?: string;
  slower?: boolean; // Google asked us to check less often
  error?: string;
}

const SETUP_ERROR =
  "Google Drive on the phone is not set up correctly. Check the TV client ID and secret in .env.";

// Checks Google's answer to the "give me a code" request.
export function readDeviceCode(body: any): DeviceSignIn {
  if (
    typeof body?.device_code !== "string" ||
    typeof body?.user_code !== "string" ||
    typeof body?.verification_url !== "string"
  )
    throw new Error("Could not start Google sign-in. Try again.");
  return {
    deviceCode: body.device_code,
    userCode: body.user_code,
    verificationUrl: body.verification_url,
    interval: Number(body.interval) || 5,
    expiresIn: Number(body.expires_in) || 1800,
  };
}

// Turns Google's answer to "is the code approved yet?" into what the app does next.
export function readTokenReply(body: any): TokenReply {
  if (typeof body?.access_token === "string") {
    if (body.scope && !String(body.scope).includes(DRIVE_SCOPE))
      return { error: "Drive access was not allowed. Connect again and allow Google Drive." };
    return { token: body.access_token, refreshToken: body.refresh_token };
  }
  switch (body?.error) {
    case "authorization_pending":
      return {}; // the user has not finished yet; keep waiting
    case "slow_down":
      return { slower: true };
    case "access_denied":
      return { error: "Google Drive access was not allowed. Connect again to retry." };
    case "expired_token":
    case "invalid_grant":
      return { error: "The sign-in code expired. Connect again." };
    case "invalid_client":
      return { error: SETUP_ERROR };
    default:
      return { error: "Google sign-in failed. Connect again." };
  }
}

// Sends a form (the format Google's sign-in server expects) with fetch.
async function postForm(url: string, fields: Record<string, string>) {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(fields).toString(),
    });
    let body: any = {};
    try {
      body = await res.json();
    } catch {}
    return { res, body };
  } catch {
    throw new Error("No internet connection. Check your network and retry.");
  }
}

export async function startDeviceSignIn(clientId: string) {
  const { res, body } = await postForm(DEVICE_CODE_URL, { client_id: clientId, scope: DRIVE_SCOPE });
  if (res.status === 401 || body?.error === "invalid_client") throw new Error(SETUP_ERROR);
  if (!res.ok) throw new Error("Could not start Google sign-in. Try again later.");
  return readDeviceCode(body);
}

export async function checkDeviceSignIn(clientId: string, secret: string, deviceCode: string) {
  const { body } = await postForm(TOKEN_URL, {
    client_id: clientId,
    client_secret: secret,
    device_code: deviceCode,
    grant_type: "urn:ietf:params:oauth:grant-type:device_code",
  });
  return readTokenReply(body);
}

// The phone sign-in also gives a refresh token, so an expired session
// (after about 1 hour) is renewed without signing in again.
export async function refreshAccessToken(clientId: string, secret: string, refreshToken: string) {
  const { res, body } = await postForm(TOKEN_URL, {
    client_id: clientId,
    client_secret: secret,
    refresh_token: refreshToken,
    grant_type: "refresh_token",
  });
  if (!res.ok || typeof body?.access_token !== "string")
    throw new Error("Your Google session expired. Connect again.");
  return body.access_token as string;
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
  const res = await request(
    // URLSearchParams encodes every value (the space in "modifiedTime desc"
    // works in a browser but the phone sends it raw and Google answers 400).
    `${DRIVE_URL}?${new URLSearchParams({
      q: `name='${name}' and trashed=false`,
      orderBy: "modifiedTime desc",
      fields: "files(id,modifiedTime)",
    }).toString()}`,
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
      body: JSON.stringify({ name, mimeType: "application/json" }),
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
