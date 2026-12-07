import { useEffect, useState } from "react";
import { ScanRecord } from "../model/types/ScanRecord";
import { readUrlAnalysis } from "../services/urlAnalyses";
import { securityText } from "./ScanDetailsViewModel";

// Loads the saved security result of a URL scan (the team's url_analyses).
export function useScanSecurity(scan: ScanRecord | null) {
  const [text, setText] = useState("");

  useEffect(() => {
    if (!scan || scan.kind !== "url") {
      setText("Only web links are checked");
      return;
    }
    let active = true; // ignore an old answer if the user opened another scan
    setText("Loading…");
    readUrlAnalysis(scan.id)
      .then((analysis) => active && setText(securityText(analysis)))
      .catch(() => active && setText("Could not load the security result"));
    return () => {
      active = false;
    };
  }, [scan?.id, scan?.kind]);

  return text;
}
