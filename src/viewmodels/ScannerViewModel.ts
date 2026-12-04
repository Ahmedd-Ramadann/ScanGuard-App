import { useEffect, useRef, useState } from "react";
import { launchImageLibraryAsync } from "expo-image-picker";
import { classifyQrContent } from "../model/services/ScanClassifier";
import type { ScanRecord } from "../model/types/ScanRecord";
import { readGalleryCodes } from "../services/galleryScanner";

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
  const [galleryBusy, setGalleryBusy] = useState(false);
  const [galleryError, setGalleryError] = useState("");
  const captured = useRef(false);
  const galleryInProgress = useRef(false);
  const active = useRef(true);
  const firstBarcodeRead = useRef<{ data: string; time: number } | null>(null);

  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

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

  function captureCode(data: string, type: string, source: "camera" | "gallery" = "camera") {
    if (!active.current || captured.current) return;
    if (source === "camera" && galleryInProgress.current) return;
    if (type !== "qr" && type !== "ean13") return;

    const isBarcode = type === "ean13";
    const now = new Date();
    if (isBarcode && source === "camera" && !confirmBarcode(data, now.getTime())) return;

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
      id: `${source}-${now.getTime()}`,
      content: data,
      format: isBarcode ? "EAN-13" : "QR Code",
      scannedAt: now.toISOString(),
    });
  }

  function resetCameraRead() {
    firstBarcodeRead.current = null;
    setEmptyCode(false);
  }

  async function scanFromGallery() {
    if (galleryInProgress.current || captured.current) return;

    galleryInProgress.current = true;
    resetCameraRead();
    setGalleryError("");
    setGalleryBusy(true);

    try {
      const photo = await launchImageLibraryAsync({ mediaTypes: ["images"] });
      if (photo.canceled || !active.current) return;

      const codes = await readGalleryCodes(photo.assets[0]);
      if (!active.current) return;

      if (codes.length === 0) {
        setGalleryError("No QR code or EAN-13 barcode found. Try a photo with the whole code in view.");
        return;
      }
      if (codes.length > 1) {
        setGalleryError("Multiple codes found. Choose a photo with just one code.");
        return;
      }

      const [code] = codes;
      if (code.type === "ean13" && !hasValidEan13CheckDigit(code.data)) {
        setGalleryError("The barcode has an invalid EAN-13 check digit. Try another photo.");
        return;
      }
      captureCode(code.data, code.type, "gallery");
    } catch {
      if (active.current) setGalleryError("Couldn't scan this photo. Choose another image and try again.");
    } finally {
      galleryInProgress.current = false;
      if (active.current) setGalleryBusy(false);
    }
  }

  return {
    captureCode,
    emptyCode,
    galleryBusy,
    galleryError,
    resetCameraRead,
    scanFromGallery,
    torch,
    toggleTorch: () => setTorch((previous) => !previous),
  };
}
