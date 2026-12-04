import { useEffect, useRef, useState } from "react";
import { useAnalysis } from "./AnalysisProvider";
import { LoadState } from "../model/types/ScanRecord";

export function useHomeViewModel() {
  const { records, historyState, loadHistory } = useAnalysis();
  const [demoState, setDemoState] = useState<LoadState | null>(null);
  const state = demoState ?? (
    historyState === "ready" && records.length === 0 ? "empty" : historyState
  );
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  function changeState(next: LoadState) {
    if (timer.current) clearTimeout(timer.current);
    setDemoState(next);
  }

  function retry() {
    if (demoState === null) {
      void loadHistory();
      return;
    }
    changeState("loading");
    timer.current = setTimeout(() => setDemoState(null), 800);
  }

  return {
    state,
    changeState,
    retry,
    scans: state === "ready" ? records.slice(0, 3) : [],
  };
}
