// The Google Drive backup file: what it contains and how it is checked.
// Plain functions only (no database), so they can be unit tested (Lab 07).
import { ScanKind } from "../types/ScanRecord";

// A saved URL security result (Google Safe Browsing), linked to its scan.
export interface BackupAnalysis {
  originalUrl: string;
  status: string;
  threatType: string | null;
  checkedAt: string | null;
}

export interface BackupScan {
  id: string; // id in the database when the backup was made
  kind: ScanKind;
  format: string;
  content: string;
  scannedAt: string;
  analysis: BackupAnalysis | null;
}

export interface BackupQr {
  content: string;
  createdAt: string;
}

export interface BackupFile {
  version: 2;
  ownerId: string; // the ScanGuard (Supabase) user who made the backup
  createdAt: string;
  scans: BackupScan[];
  qrs: BackupQr[];
}

// One file per ScanGuard account, so two accounts sharing one Google
// account never overwrite or restore each other's backup.
export function backupFileName(userId: string) {
  return `scanguard-backup-${userId}.json`;
}

const isText = (value: unknown) => typeof value === "string";

function isScan(item: any) {
  return (
    isText(item?.id) &&
    ["url", "text", "barcode"].includes(item?.kind) &&
    isText(item?.format) &&
    isText(item?.content) &&
    isText(item?.scannedAt) &&
    (item?.analysis === null ||
      (isText(item?.analysis?.originalUrl) && isText(item?.analysis?.status)))
  );
}

// Checks a downloaded file before anything is restored from it.
export function isBackupFile(data: any): data is BackupFile {
  return (
    data?.version === 2 &&
    isText(data?.ownerId) &&
    Array.isArray(data?.scans) &&
    data.scans.every(isScan) &&
    Array.isArray(data?.qrs) &&
    data.qrs.every((qr: any) => isText(qr?.content) && isText(qr?.createdAt))
  );
}

// Returns an error message, or "" when this account may restore the file.
export function ownerError(file: BackupFile, userId: string) {
  return file.ownerId === userId
    ? ""
    : "This backup belongs to a different ScanGuard account, so it cannot be restored here.";
}

// Restore only adds what is missing, so restoring twice never creates
// duplicates. Items with the same key count as the same item.
export function missingItems<T>(
  backup: T[],
  saved: T[],
  key: (item: T) => string,
): T[] {
  const count = new Map<string, number>();
  saved.forEach((item) => count.set(key(item), (count.get(key(item)) ?? 0) + 1));
  return backup.filter((item) => {
    const left = count.get(key(item)) ?? 0;
    if (left > 0) {
      count.set(key(item), left - 1);
      return false;
    }
    return true;
  });
}

export const scanKey = (scan: { kind: string; format: string; content: string }) =>
  `${scan.kind}|${scan.format}|${scan.content}`;
