import { useEffect, useRef } from "react";
import type { ScanRecord } from "../model/types/ScanRecord";
import { analyzeUrl } from "../model/services/UrlAnalyzer";
import { readableThreats } from "../model/services/ThreatLabels";
import { saveLocalFindings } from "../services/localFindings";
import type { UrlAnalysis } from "../services/urlAnalyses";

// The local part of the Security Report: warnings found on the phone and
// readable threat names. The Google check itself is in UrlAnalysisViewModel.
export function useLocalReport(scan: ScanRecord | null, analysis: UrlAnalysis | null | undefined) {
  const local = analyzeUrl(scan?.kind === "url" ? scan.content : "");
  const savedFor = useRef<string | null>(null);

  // Once the check has created the report row, store the local warnings with it.
  useEffect(() => {
    if (!scan || scan.kind !== "url" || !analysis || !local.valid) return;
    const key = `${scan.id}:${analysis.checked_at ?? ""}`;
    if (savedFor.current === key) return;
    savedFor.current = key;
    saveLocalFindings(scan.id, local.findings, local.removedParams).catch(() => {
      savedFor.current = null; // try again next time the report changes
    });
  }, [scan?.id, analysis?.checked_at, analysis?.safe_browsing_status]);

  return { local, threatNames: readableThreats(analysis?.threat_type) };
}
