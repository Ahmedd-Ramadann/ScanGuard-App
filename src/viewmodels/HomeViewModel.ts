import { useAnalysis } from "./AnalysisProvider";

export function useHomeViewModel() {
  const { records, historyState, loadHistory } = useAnalysis();
  const state =
    historyState === "ready" && records.length === 0 ? "empty" : historyState;

  return {
    state,
    retry: loadHistory,
    scans: state === "ready" ? records.slice(0, 3) : [],
  };
}