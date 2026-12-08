import { useEffect, useState } from "react";
import { Linking, Platform } from "react-native";
import * as Clipboard from "expo-clipboard";
import {
  checkDeviceSignIn,
  DeviceSignIn,
  downloadBackup,
  findBackup,
  readSignInResult,
  refreshAccessToken,
  signInUrl,
  startDeviceSignIn,
  uploadBackup,
} from "../model/services/GoogleDriveService";
import { backupFileName, ownerError } from "../model/services/BackupFile";
import {
  collectBackup,
  currentUserId,
  restoreBackup,
} from "../model/services/BackupDataService";

// The client ID is public config, kept in .env (never committed), like Lab 03.
const CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID ?? "";
// Phone sign-in uses a second Google client of type "TVs and Limited Input
// devices". Google says the secret of an installed app cannot be kept secret;
// it still stays in .env and is never committed.
const TV_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_TV_CLIENT_ID ?? "";
const TV_SECRET = process.env.EXPO_PUBLIC_GOOGLE_TV_CLIENT_SECRET ?? "";

type Status = "idle" | "loading" | "success" | "error";

// The Google session lives outside the screen, so leaving Backup & restore
// (e.g. to open History) does not lose it. It is kept in memory only and
// is gone when the app is closed.
const session = { token: null as string | null, refresh: null as string | null };

// reloadHistory refreshes the saved scans (Supabase) shown across the app.
export function useBackupViewModel(reloadHistory: () => Promise<void>) {
  const [token, setToken] = useState<string | null>(session.token);
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  const [lastBackup, setLastBackup] = useState("");
  const [backupId, setBackupId] = useState<string | null>(null);
  // Phone sign-in: the code the user types at google.com/device.
  const [device, setDevice] = useState<DeviceSignIn | null>(null);

  function saveToken(value: string | null) {
    session.token = value;
    if (value === null) session.refresh = null;
    setToken(value);
  }

  // Runs a Drive request. If Google says the session expired and we have a
  // refresh token (phone sign-in), get a new token once and try again.
  async function withDrive<T>(action: (token: string) => Promise<T>): Promise<T> {
    try {
      return await action(session.token ?? "");
    } catch (error) {
      const expired = error instanceof Error && error.message.includes("session expired");
      if (!expired || !session.refresh) throw error;
      const fresh = await refreshAccessToken(TV_CLIENT_ID, TV_SECRET, session.refresh);
      session.token = fresh;
      return action(fresh);
    }
  }

  // The address the app was opened with (Linking, Lab 07). After Google
  // sign-in, Google opens the app again with the token in this address.
  const [appUrl, setAppUrl] = useState("");

  useEffect(() => {
    Linking.getInitialURL()
      .then((url) => {
        setAppUrl(url ?? "");
        const result = readSignInResult(url ?? "");
        if (result.error) fail(result.error);
        // Web: use the token from the address only if not already connected.
        if (result.token && !session.token) saveToken(result.token);
      })
      .catch(() => fail("Could not read the Google sign-in result."));
  }, []);

  // Load the saved scans when the screen opens so the count is correct.
  useEffect(() => {
    void reloadHistory();
  }, [reloadHistory]);

  // After connecting, look up the existing backup so the screen can show it.
  useEffect(() => {
    if (!token) return;
    run(async () => {
      const name = backupFileName(await currentUserId());
      const backup = await withDrive((t) => findBackup(t, name));
      setBackupId(backup?.id ?? null);
      setLastBackup(backup ? new Date(backup.modifiedTime).toLocaleString() : "");
      return "Connected to Google Drive.";
    });
  }, [token]);

  // Phone sign-in: ask Google every few seconds whether the code was approved.
  useEffect(() => {
    if (!device) return;
    let active = true;
    let wait = device.interval;
    let timer: ReturnType<typeof setTimeout>;
    const deadline = Date.now() + device.expiresIn * 1000;

    async function check() {
      if (Date.now() > deadline) {
        setDevice(null);
        fail("The sign-in code expired. Connect again.");
        return;
      }
      try {
        const reply = await checkDeviceSignIn(TV_CLIENT_ID, TV_SECRET, device!.deviceCode);
        if (!active) return;
        if (reply.token) {
          setDevice(null);
          saveToken(reply.token);
          session.refresh = reply.refreshToken ?? null;
          return;
        }
        if (reply.error) {
          setDevice(null);
          fail(reply.error);
          return;
        }
        if (reply.slower) wait += 5;
      } catch {
        // No internet for a moment: keep trying until the code expires.
      }
      if (active) timer = setTimeout(check, wait * 1000);
    }

    timer = setTimeout(check, wait * 1000);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [device]);

  function fail(text: string) {
    setStatus("error");
    setMessage(text);
  }

  // One place for loading / success / error, with try/catch (Lab 05).
  async function run(action: () => Promise<string>) {
    setStatus("loading");
    setMessage("");
    try {
      const done = await action();
      setStatus("success");
      setMessage(done);
    } catch (error) {
      const text = error instanceof Error ? error.message : "Something went wrong.";
      // An expired token cannot be reused, so ask the user to connect again.
      if (text.includes("session expired")) saveToken(null);
      fail(text);
    }
  }

  function connect() {
    if (Platform.OS !== "web") {
      connectOnPhone();
      return;
    }
    if (!CLIENT_ID) {
      fail("Google Drive is not set up. Add EXPO_PUBLIC_GOOGLE_CLIENT_ID to .env.");
      return;
    }
    let origin = "";
    try {
      origin = new URL(appUrl).origin; // e.g. http://localhost:8081
    } catch {}
    if (!origin.startsWith("http")) {
      fail("Google Drive backup works in the web version (npm run web).");
      return;
    }
    // Opens Google sign-in in a new tab (Linking.openURL, Lab 07).
    Linking.openURL(signInUrl(CLIENT_ID, origin))
      .then(() => {
        setStatus("success");
        setMessage("Sign in on the new Google tab. ScanGuard opens there when you finish.");
      })
      .catch(() => fail("Could not open Google sign-in."));
  }

  // On the phone: get a short code from Google and show it on the screen.
  function connectOnPhone() {
    if (!TV_CLIENT_ID || !TV_SECRET) {
      fail("Google Drive on the phone is not set up. Add the TV client ID and secret to .env.");
      return;
    }
    run(async () => {
      const code = await startDeviceSignIn(TV_CLIENT_ID);
      setDevice(code);
      // Copy the code and open Google's page right away, so the user only pastes it.
      await copyAndOpen(code.userCode, code.verificationUrl);
      return "Code copied. Paste it on the Google page, allow Drive, then come back.";
    });
  }

  // Copies the code (expo-clipboard, as in Clean Link) and opens Google's page (Linking, Lab 07).
  async function copyAndOpen(userCode: string, page: string) {
    try {
      await Clipboard.setStringAsync(userCode);
    } catch {} // if copying fails, the code is still shown on the screen
    try {
      await Linking.openURL(page);
    } catch {
      throw new Error("Could not open the Google page. Open google.com/device in a browser.");
    }
  }

  function openGooglePage() {
    if (!device) return;
    copyAndOpen(device.userCode, device.verificationUrl).catch((error) => fail(error.message));
  }

  function cancelSignIn() {
    setDevice(null);
    setStatus("idle");
    setMessage("");
  }

  function disconnect() {
    setDevice(null);
    saveToken(null);
    setBackupId(null);
    setLastBackup("");
    setStatus("idle");
    setMessage("");
  }

  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

  function backup() {
    if (!token) return;
    run(async () => {
      const userId = await currentUserId();
      const data = await collectBackup(userId);
      if (data.scans.length === 0 && data.qrs.length === 0)
        throw new Error("There is nothing saved to back up yet.");
      const saved = await withDrive((t) => uploadBackup(t, backupFileName(userId), data));
      setBackupId(saved.id);
      setLastBackup(new Date(saved.modifiedTime).toLocaleString());
      return `${plural(data.scans.length, "scan")} and ${plural(data.qrs.length, "QR code")} backed up to Google Drive.`;
    });
  }

  function restore() {
    if (!token || !backupId) return;
    run(async () => {
      const file = await withDrive((t) => downloadBackup(t, backupId));
      // Only the ScanGuard account that made the backup may restore it.
      const notOwner = ownerError(file, await currentUserId());
      if (notOwner) throw new Error(notOwner);
      try {
        const added = await restoreBackup(file);
        if (added.scans === 0 && added.qrs === 0)
          return "Everything in the backup is already in ScanGuard.";
        return `${plural(added.scans, "scan")} and ${plural(added.qrs, "QR code")} restored from Google Drive.`;
      } finally {
        await reloadHistory();
      }
    });
  }

  return {
    connected: token !== null,
    signInCode: device?.userCode ?? "",
    signInPage: device?.verificationUrl ?? "",
    openGooglePage,
    cancelSignIn,
    hasBackup: backupId !== null,
    lastBackup,
    status,
    message,
    connect,
    disconnect,
    backup,
    restore,
  };
}
