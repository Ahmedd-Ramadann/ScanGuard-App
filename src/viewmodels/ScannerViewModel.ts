import { useRef, useState } from "react";
import { classifyQrContent } from "../model/services/ScanClassifier";
import type { ScanRecord } from "../model/types/ScanRecord";

const barcodeConfirmationDelayMs = 300;
const barcodeConfirmationWindowMs = 2000;

function hasValidEan13CheckDigit(data: string) {
  if (!/^\d{13}$/.test(data)) return false;

  let sum = 0;
  for (let index = 0; index < data.length; index++) {
    const weight = index % 2 === 0 ? 1 : 3;
    sum += Number(data[index]) * weight;
  }

  return sum % 10 === 0;
}

export function useScannerViewModel(onResult: (scan: ScanRecord) => void) {
  const [torch, setTorch] = useState(false);
  const [emptyCode, setEmptyCode] = useState(false);
  const captured = useRef(false);
  const firstBarcodeRead = useRef<{ data: string; time: number } | null>(null);

  function confirmBarcode(data: string, time: number) {
    if (!hasValidEan13CheckDigit(data)) {
      firstBarcodeRead.current = null;
      return false;
    }

    const firstRead = firstBarcodeRead.current;
    if (!firstRead || firstRead.data !== data || time - firstRead.time > barcodeConfirmationWindowMs) {
      firstBarcodeRead.current = { data, time };
      return false;
    }

    return time - firstRead.time >= barcodeConfirmationDelayMs;
  }

  function captureCode(data: string, type: string) {
    if (captured.current) return;
    if (type !== "qr" && type !== "ean13") return;

    const isBarcode = type === "ean13";
    const now = new Date();
    if (isBarcode && !confirmBarcode(data, now.getTime())) return;

    const description = isBarcode
      ? { kind: "barcode" as const, title: "Product barcode" }
      : classifyQrContent(data);

    if (!description) {
      setEmptyCode(true);
      return;
    }

    captured.current = true;
    onResult({
      ...description,
      id: `camera-${now.getTime()}`,
      content: data,
      format: isBarcode ? "EAN-13" : "QR Code",
      scannedAt: now.toISOString(),
    });
  }

  return {
    captureCode,
    emptyCode,
    torch,
    toggleTorch: () => setTorch((previous) => !previous),
  };
}
