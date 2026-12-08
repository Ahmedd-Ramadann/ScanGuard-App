import type { ScannerCodeType } from "../types/ScanRecord";

export function matchesCameraMode(mode: ScannerCodeType, detectedType: string) {
  return detectedType === mode;
}
