import { useEffect, useRef, useState } from "react";
import type { ScanRecord } from "../model/types/ScanRecord";
import { checkUrl, readUrlAnalysis } from "../services/urlAnalyses";
import type { UrlAnalysis, UrlCheckStatus } from "../services/urlAnalyses";

export const urlCheckLabels: Record<UrlCheckStatus, string> = {
  not_checked: "Not checked",
  no_known_threats: "No known threats found",
  threat_detected: "Potential threat detected",
  unavailable: "Check unavailable",
};

type ReportState = {
  scanId: string;
  analysis: UrlAnalysis | null;
  failed: boolean;
};

export function useUrlAnalysis(scan: ScanRecord | null) {
  const scanId = scan?.kind === "url" && /^-?\d+$/.test(scan.id) ? scan.id : null;
  const [report, setReport] = useState<ReportState | null>(null);
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const pendingCheck = useRef<string | null>(null);

  useEffect(() => {
    if (!scanId) return;
    let active = true;

    void readUrlAnalysis(scanId).then(
      (analysis) => {
        if (active) setReport({ scanId, analysis, failed: false });
      },
      () => {
        if (active) setReport({ scanId, analysis: null, failed: true });
      },
    );

    return () => { active = false; };
  }, [scanId]);

  const current = report?.scanId === scanId ? report : null;
  const isLoading = scanId !== null && current === null;
  const checking = scanId !== null && checkingId === scanId;

  async function runCheck() {
    if (!scanId || isLoading || pendingCheck.current) return;
    pendingCheck.current = scanId;
    setCheckingId(scanId);
    try {
      const analysis = await checkUrl(scanId);
      setReport((previous) =>
        previous?.scanId === scanId ? { scanId, analysis, failed: false } : previous,
      );
    } catch {
      setReport((previous) =>
        previous?.scanId === scanId ? { ...previous, failed: true } : previous,
      );
    } finally {
      pendingCheck.current = null;
      setCheckingId(null);
    }
  }

  const status = current?.failed
    ? "unavailable"
    : current?.analysis?.safe_browsing_status ?? "not_checked";

  return { scanId, analysis: current?.analysis, status, isLoading, checking, runCheck };
}
