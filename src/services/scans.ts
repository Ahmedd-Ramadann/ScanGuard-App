import type { ScanKind, ScanRecord } from "../model/types/ScanRecord";
import { supabase } from "./supabase";

type ScanRow = {
  id: number | string;
  raw_value: string;
  code_format: string;
  payload_type: ScanKind;
  created_at: string;
};

function scanTitle(row: ScanRow) {
  if (row.payload_type === "barcode") return "Product barcode";
  if (row.payload_type === "text") return "Text scan";

  try {
    return new URL(row.raw_value).hostname || "Website link";
  } catch {
    return "Website link";
  }
}

export async function insertScan(scan: ScanRecord) {
  const { data, error } = await supabase
    .from("scan_records")
    .insert({
      raw_value: scan.content,
      code_format: scan.format,
      payload_type: scan.kind,
    })
    .select("id::text")
    .single();

  if (error) throw error;
  return data.id;
}

export async function listScans(): Promise<ScanRecord[]> {
  const { data, error } = await supabase
    .from("scan_records")
    .select("id::text, raw_value, code_format, payload_type, created_at")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });

  if (error) throw error;

  const rows: ScanRow[] = data ?? [];
  return rows.map((row) => ({
    id: String(row.id),
    title: scanTitle(row),
    content: row.raw_value,
    format: row.code_format,
    kind: row.payload_type,
    scannedAt: row.created_at,
  }));
}

export async function removeScan(id: string) {
  const { error } = await supabase.from("scan_records").delete().eq("id", id);
  if (error) throw error;
}
