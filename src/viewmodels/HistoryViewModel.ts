import { useState } from "react";
import type { ScanKind, ScanRecord } from "../model/types/ScanRecord";
import { useAnalysis } from "./AnalysisProvider";

export type HistoryFilter = "all" | ScanKind;
export const HISTORY_FILTERS: HistoryFilter[] = ["all", "url", "text", "barcode"];

// Search and filter rules for FR6. Spaces around the search are ignored,
// and the search looks in the title, the content and the code format.
export function filterScans(records: ScanRecord[], query: string, filter: HistoryFilter) {
  const search = query.trim().toLowerCase();
  return records.filter(
    (scan) =>
      (filter === "all" || scan.kind === filter) &&
      [scan.title, scan.content, scan.format].join(" ").toLowerCase().includes(search),
  );
}

export function useHistoryViewModel() {
  const { records, historyState, loadHistory } = useAnalysis();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<HistoryFilter>("all");
  const visible = filterScans(records, query, filter);
  return { visible, query, setQuery, filter, setFilter, historyState, loadHistory };
}
