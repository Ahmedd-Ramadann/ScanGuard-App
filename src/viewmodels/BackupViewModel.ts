import { useEffect, useState } from "react";
import { Linking } from "react-native";
import {
  downloadBackup,
  findBackup,
  readSignInResult,
  signInUrl,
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

type Status = "idle" | "loading" | "success" | "error";

// reloadHistory refreshes the saved scans (Supabase) shown across the app.
export function useBackupViewModel(reloadHistory: () => Promise<void>) {
  const [token, setToken] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  const [lastBackup, setLastBackup] = useState("");
  const [backupId, setBackupId] = useState<string | null>(null);

  // The address the app was opened with (Linking, Lab 07). After Google
  // sign-in, Google opens the app again with the token in this address.
  const [appUrl, setAppUrl] = useState("");

  useEffect(() => {
    Linking.getInitialURL()
      .then((url) => {
        setAppUrl(url ?? "");
        const result = readSignInResult(url ?? "");
        if (result.error) fail(result.error);
        if (result.token) setToken(result.token);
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
      const backup = await findBackup(token, backupFileName(await currentUserId()));
      setBackupId(backup?.id ?? null);
      setLastBackup(backup ? new Date(backup.modifiedTime).toLocaleString() : "");
      return "Connected to Google Drive.";
    });
  }, [token]);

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
      if (text.includes("session expired")) setToken(null);
      fail(text);
    }
  }

  function connect() {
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

  function disconnect() {
    setToken(null);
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
      const saved = await uploadBackup(token, backupFileName(userId), data);
      setBackupId(saved.id);
      setLastBackup(new Date(saved.modifiedTime).toLocaleString());
      return `${plural(data.scans.length, "scan")} and ${plural(data.qrs.length, "QR code")} backed up to Google Drive.`;
    });
  }

  function restore() {
    if (!token || !backupId) return;
    run(async () => {
      const file = await downloadBackup(token, backupId);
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
