import { useEffect, useState } from "react";
import { Linking } from "react-native";
import { ScanRecord } from "../model/types/ScanRecord";
import {
  downloadBackup,
  findBackup,
  readSignInResult,
  signInUrl,
  uploadBackup,
} from "../model/services/GoogleDriveService";
import { insertScan, listScans } from "../services/scans";

// Restore only adds scans that are not already saved, so restoring twice
// never creates duplicates. Same kind + format + content = same scan.
export function missingScans(backup: ScanRecord[], saved: ScanRecord[]) {
  const key = (scan: ScanRecord) => `${scan.kind}|${scan.format}|${scan.content}`;
  const count = new Map<string, number>();
  saved.forEach((scan) => count.set(key(scan), (count.get(key(scan)) ?? 0) + 1));
  return backup.filter((scan) => {
    const left = count.get(key(scan)) ?? 0;
    if (left > 0) {
      count.set(key(scan), left - 1);
      return false;
    }
    return true;
  });
}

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
      const backup = await findBackup(token);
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

  // Reads the saved scans from Supabase with a clear message if it fails.
  async function savedScans() {
    try {
      return await listScans();
    } catch {
      throw new Error("Could not read your saved scans. Check your connection.");
    }
  }

  function backup() {
    if (!token) return;
    run(async () => {
      const scans = await savedScans();
      if (scans.length === 0) throw new Error("There are no saved scans to back up yet.");
      const saved = await uploadBackup(token, scans);
      setBackupId(saved.id);
      setLastBackup(new Date(saved.modifiedTime).toLocaleString());
      return `${scans.length} ${scans.length === 1 ? "scan" : "scans"} backed up to Google Drive.`;
    });
  }

  function restore() {
    if (!token || !backupId) return;
    run(async () => {
      const backupScans = await downloadBackup(token, backupId);
      const toAdd = missingScans(backupScans, await savedScans());
      if (toAdd.length === 0) return "All backed-up scans are already in your history.";
      try {
        for (const scan of toAdd) await insertScan(scan);
      } catch {
        throw new Error("Could not save the restored scans. Check your connection and retry.");
      } finally {
        await reloadHistory();
      }
      return `${toAdd.length} ${toAdd.length === 1 ? "scan" : "scans"} restored from Google Drive.`;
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
