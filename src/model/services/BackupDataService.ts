// Reads and writes the data that goes into a Google Drive backup.
// Uses the team's Supabase client (Lab 06); Row Level Security makes every
// query return or change only the signed-in user's own rows.
import { supabase } from "../../services/supabase";
import { listScans } from "../../services/scans";
import {
  BackupAnalysis,
  BackupFile,
  BackupQr,
  BackupScan,
  missingItems,
  scanKey,
} from "./BackupFile";

// The signed-in ScanGuard account. Backups are kept per account.
export async function currentUserId() {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error("Sign in to ScanGuard before using backup.");
  return data.user.id;
}

async function savedAnalyses() {
  const { data, error } = await supabase
    .from("url_analyses")
    .select("scan_id::text, original_url, safe_browsing_status, threat_type, checked_at");
  if (error) throw error;
  const byScan = new Map<string, BackupAnalysis>();
  (data ?? []).forEach((row: any) =>
    byScan.set(row.scan_id, {
      originalUrl: row.original_url,
      status: row.safe_browsing_status,
      threatType: row.threat_type,
      checkedAt: row.checked_at,
    }),
  );
  return byScan;
}

async function savedQrs(): Promise<BackupQr[]> {
  const { data, error } = await supabase.from("generated_qrs").select("content, created_at");
  if (error) throw error;
  return (data ?? []).map((row: any) => ({ content: row.content, createdAt: row.created_at }));
}

// Everything the user has saved: scans, their security results and QR codes.
export async function collectBackup(userId: string): Promise<BackupFile> {
  try {
    const [scans, analyses, qrs] = await Promise.all([listScans(), savedAnalyses(), savedQrs()]);
    return {
      version: 2,
      ownerId: userId,
      createdAt: new Date().toISOString(),
      scans: scans.map((scan) => ({
        id: scan.id,
        kind: scan.kind,
        format: scan.format,
        content: scan.content,
        scannedAt: scan.scannedAt,
        analysis: analyses.get(scan.id) ?? null,
      })),
      qrs,
    };
  } catch {
    throw new Error("Could not read your saved data. Check your connection.");
  }
}

// Adds what is missing from the backup. If any step fails, everything added
// so far is deleted again, so the existing data stays exactly as it was.
export async function restoreBackup(file: BackupFile) {
  let currentScans: { kind: string; format: string; content: string }[];
  let currentQrs: BackupQr[];
  try {
    [currentScans, currentQrs] = await Promise.all([listScans(), savedQrs()]);
  } catch {
    throw new Error("Could not read your saved data. Check your connection.");
  }

  const scansToAdd = missingItems<BackupScan>(file.scans, currentScans as BackupScan[], scanKey);
  const qrsToAdd = missingItems(file.qrs, currentQrs, (qr) => qr.content);
  const addedScanIds: string[] = [];
  const addedQrIds: string[] = [];

  try {
    for (const scan of scansToAdd) {
      // created_at keeps the original scan date.
      const { data, error } = await supabase
        .from("scan_records")
        .insert({
          raw_value: scan.content,
          code_format: scan.format,
          payload_type: scan.kind,
          created_at: scan.scannedAt,
        })
        .select("id::text")
        .single();
      if (error) throw error;
      addedScanIds.push(data.id);

      // The security result is linked to the scan's new id.
      if (scan.analysis) {
        const { error: analysisError } = await supabase.from("url_analyses").insert({
          scan_id: data.id,
          original_url: scan.analysis.originalUrl,
          safe_browsing_status: scan.analysis.status,
          threat_type: scan.analysis.threatType,
          checked_at: scan.analysis.checkedAt,
        });
        if (analysisError) throw analysisError;
      }
    }

    // QR pictures were files on one phone, so only the QR text is restored;
    // the app draws the picture again from the text.
    for (const qr of qrsToAdd) {
      const { data, error } = await supabase
        .from("generated_qrs")
        .insert({ content: qr.content, image_uri: null, created_at: qr.createdAt })
        .select("id")
        .single();
      if (error) throw error;
      addedQrIds.push(String(data.id));
    }
  } catch {
    await undoRestore(addedScanIds, addedQrIds);
    throw new Error("Restore failed, so nothing was changed. Check your connection and retry.");
  }

  return { scans: scansToAdd.length, qrs: qrsToAdd.length };
}

async function undoRestore(scanIds: string[], qrIds: string[]) {
  if (scanIds.length) {
    await supabase.from("url_analyses").delete().in("scan_id", scanIds);
    await supabase.from("scan_records").delete().in("id", scanIds);
  }
  if (qrIds.length) await supabase.from("generated_qrs").delete().in("id", qrIds);
}
