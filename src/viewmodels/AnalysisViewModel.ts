import { useCallback, useRef, useState } from "react";
import type { ScanRecord } from "../model/types/ScanRecord";
import { insertScan, listScans, removeScan } from "../services/scans";

type HistoryState = "loading" | "ready" | "error";
type SaveStatus = {
  scanId: string;
  state: "saving" | "saved" | "error";
};

export function useAnalysisViewModel() {
  const [currentScan, setCurrentScan] = useState<ScanRecord | null>(null);
  const [records, setRecords] = useState<ScanRecord[]>([]);
  const [historyState, setHistoryState] = useState<HistoryState>("ready");
  const [saveStatus, setSaveStatus] = useState<SaveStatus | null>(null);
  const historyRequest = useRef(0);
  const [backup, setBackup] = useState<ScanRecord[] | null>(null);
  const [backupDate, setBackupDate] = useState("");

  const loadHistory = useCallback(async () => {
    // A newer refresh takes priority over any earlier request.
    const request = ++historyRequest.current;
    setHistoryState("loading");
    try {
      const savedScans = await listScans();
      if (request !== historyRequest.current) return;
      setRecords(savedScans);
      setHistoryState("ready");
    } catch {
      if (request === historyRequest.current) setHistoryState("error");
    }
  }, []);

  async function saveScan(scan: ScanRecord) {
    setCurrentScan(scan);
    setSaveStatus({ scanId: scan.id, state: "saving" });

    try {
      const savedId = await insertScan(scan);
      setCurrentScan((previous) =>
        previous?.id === scan.id ? { ...previous, id: savedId } : previous,
      );
      setSaveStatus((previous) =>
        previous?.scanId === scan.id ? { scanId: savedId, state: "saved" } : previous,
      );
      void loadHistory();
    } catch {
      setSaveStatus((previous) =>
        previous?.scanId === scan.id ? { scanId: scan.id, state: "error" } : previous,
      );
    }
  }

  async function deleteScan(id: string) {
    await removeScan(id);
    setRecords((previous) => previous.filter((item) => item.id !== id));
    void loadHistory();
  }

  return {
    currentScan,
    setCurrentScan,
    records,
    historyState,
    loadHistory,
    saveStatus,
    saveScan,
    deleteScan,
    backup,
    setBackup,
    backupDate,
    setBackupDate,
  };
}
