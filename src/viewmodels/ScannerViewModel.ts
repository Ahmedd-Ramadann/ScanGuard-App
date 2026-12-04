import { useRef, useState } from "react";
import { classifyQrContent } from "../model/services/ScanClassifier";
import type { ScanRecord } from "../model/types/ScanRecord";

export function useScannerViewModel(onResult: (scan: ScanRecord) => void) {
  const [torch, setTorch] = useState(false);
  const [emptyCode, setEmptyCode] = useState(false);
  const captured = useRef(false);

  function captureQr(data: string) {
    if (captured.current) return;

    const description = classifyQrContent(data);
    if (!description) {
      setEmptyCode(true);
      return;
    }

    // The camera may report the same code again before navigation finishes.
    captured.current = true;
    const now = new Date();
    onResult({
      ...description,
      id: `camera-${now.getTime()}`,
      content: data,
      format: "QR Code",
      scannedAt: now.toISOString(),
    });
  }

  return {
    captureQr,
    emptyCode,
    torch,
    toggleTorch: () => setTorch((previous) => !previous),
  };
}
