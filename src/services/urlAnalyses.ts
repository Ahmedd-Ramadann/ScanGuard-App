import { supabase } from "./supabase";

export type UrlCheckStatus =
  | "not_checked"
  | "no_known_threats"
  | "threat_detected"
  | "unavailable";

export type UrlAnalysis = {
  safe_browsing_status: UrlCheckStatus;
  threat_type: string | null;
  checked_at: string | null;
};

export async function readUrlAnalysis(scanId: string): Promise<UrlAnalysis | null> {
  const { data, error } = await supabase
    .from("url_analyses")
    .select("safe_browsing_status, threat_type, checked_at")
    .eq("scan_id", scanId)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function checkUrl(scanId: string): Promise<UrlAnalysis> {
  const { data, error } = await supabase.functions.invoke<UrlAnalysis>("check-url", {
    body: { scanId },
  });

  if (error) throw error;
  if (!data) throw new Error("The URL check returned no result");
  return data;
}
