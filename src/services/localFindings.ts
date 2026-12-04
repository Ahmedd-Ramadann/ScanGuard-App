import { supabase } from "./supabase";

// Saves the phone's own warnings next to the Google result (url_analyses.risk_findings
// and removed_params). The row is created by the check-url function first.
export async function saveLocalFindings(scanId: string, findings: string[], removedParams: string[]) {
  const { error } = await supabase
    .from("url_analyses")
    .update({ risk_findings: findings, removed_params: removedParams })
    .eq("scan_id", scanId);
  if (error) throw error;
}
