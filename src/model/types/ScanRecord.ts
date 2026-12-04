export type ScanKind = "url" | "text" | "barcode";
export type ScannerCodeType = "qr" | "ean13";

export type GalleryCode = { type: ScannerCodeType; data: string };

export interface ScanRecord {
  id: string;
  kind: ScanKind;
  title: string;
  content: string;
  format: string;
  scannedAt: string;
}

export type LoadState = "ready" | "loading" | "empty" | "error";
