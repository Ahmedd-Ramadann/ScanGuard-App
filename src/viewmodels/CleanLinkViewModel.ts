import { useState } from "react";
import * as Clipboard from "expo-clipboard";
import { inspectLink } from "../model/services/TrackingCleaner";

// Checks the scanned content before cleaning and returns a clear error.
export function validateLink(content: string) {
  const text = content.trim();
  if (!text) return "No link selected. Scan or open a URL first.";
  const link = inspectLink(text);
  if (!link.valid) return "This is not a valid web link, so it cannot be cleaned.";
  if (link.protocol !== "http:" && link.protocol !== "https:")
    return "Only web links (http or https) can be cleaned.";
  return "";
}

export function useCleanLinkViewModel(content: string) {
  const error = validateLink(content);
  const link = inspectLink(content.trim());
  const [cleaned, setCleaned] = useState(false);
  const [message, setMessage] = useState("");
  const [copyFailed, setCopyFailed] = useState(false);

  async function copy() {
    try {
      const ok = await Clipboard.setStringAsync(link.cleaned);
      if (!ok) throw new Error("copy failed");
      setCopyFailed(false);
      setMessage("Cleaned link copied.");
    } catch {
      setCopyFailed(true);
      setMessage("Could not copy. Select the link manually.");
    }
  }

  return {
    error,
    removed: error ? [] : link.removed,
    cleanedLink: link.cleaned,
    cleaned,
    clean: () => setCleaned(true),
    showResult: !error && (cleaned || link.removed.length === 0),
    copy,
    message,
    copyFailed,
  };
}
