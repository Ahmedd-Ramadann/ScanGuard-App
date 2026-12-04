import { Platform } from "react-native";
import { scanFromURLAsync } from "expo-camera";
import type { BarcodeScanningResult, BarcodeType } from "expo-camera";
import { File } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import type { ImagePickerAsset } from "expo-image-picker";
import type { GalleryCode, ScannerCodeType } from "../model/types/ScanRecord";

const mlKitQrCode = 256;
const mlKitEan13 = 32;

// Expo uses numeric format IDs for gallery results on Android.
function codeType(type: unknown): ScannerCodeType | null {
  if (type === "qr" || type === mlKitQrCode || type === "256") return "qr";
  if (type === "ean13" || type === mlKitEan13 || type === "32") return "ean13";
  return null;
}

async function readWithExpo(uri: string): Promise<GalleryCode[]> {
  const formats: BarcodeType[] = Platform.OS === "ios" ? ["qr"] : ["qr", "ean13"];
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    const results = await Promise.race([
      scanFromURLAsync(uri, formats),
      new Promise<BarcodeScanningResult[]>((resolve) => {
        timeout = setTimeout(() => resolve([]), 2500);
      }),
    ]);
    const codes = new Map<string, GalleryCode>();
    for (const result of results) {
      const type = codeType(result.type);
      const data = result.raw || result.data;
      if (!type || typeof data !== "string" || !data.trim()) continue;
      codes.set(`${type}:${data}`, { type, data });
    }
    return [...codes.values()];
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

export async function readGalleryCodes(photo: ImagePickerAsset): Promise<GalleryCode[]> {
  const codes = await readWithExpo(photo.uri);
  if (codes.length > 0) return codes;

  // Normalize the local photo before retrying with a separate decoder.
  const { decodeGalleryJpeg } = await import("../model/services/GalleryJpegDecoder");
  const context = ImageManipulator.manipulate(photo.uri);
  const longestSide = Math.max(photo.width, photo.height);
  if (longestSide > 2200) {
    context.resize(photo.width >= photo.height ? { width: 2200 } : { height: 2200 });
  }
  const image = await context.renderAsync();
  const jpeg = await image.saveAsync({ format: SaveFormat.JPEG });

  if (Platform.OS === "web") {
    try {
      const response = await fetch(jpeg.uri);
      const code = decodeGalleryJpeg(await response.arrayBuffer());
      return code ? [code] : [];
    } finally {
      if (jpeg.uri !== photo.uri && jpeg.uri.startsWith("blob:")) URL.revokeObjectURL(jpeg.uri);
    }
  }

  const file = new File(jpeg.uri);
  try {
    const code = decodeGalleryJpeg(await file.arrayBuffer());
    return code ? [code] : [];
  } finally {
    try {
      if (jpeg.uri !== photo.uri && file.exists) file.delete();
    } catch {
      // A cache cleanup failure should not discard a valid scan.
    }
  }
}
