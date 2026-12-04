import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

// Writes the QR picture (a base64 PNG) to the phone and returns its local path.
// Saved codes go in the app's documents folder so they stay; shared-only codes go in the cache.
export async function writeQrImage(base64: string, keep: boolean): Promise<string> {
  const folder = new Directory(keep ? Paths.document : Paths.cache, "qr-codes");
  if (!folder.exists) folder.create({ intermediates: true, idempotent: true });
  const file = new File(folder, `qr-${Date.now()}.png`);
  await file.write(base64, { encoding: "base64" });
  return file.uri;
}

export function qrImageExists(uri: string | null): boolean {
  if (!uri) return false;
  try {
    return new File(uri).exists;
  } catch {
    return false;
  }
}

// Opens the share sheet with the QR picture, so other apps get the image itself.
export async function shareQrImage(uri: string): Promise<boolean> {
  if (!(await Sharing.isAvailableAsync())) return false;
  await Sharing.shareAsync(uri, { mimeType: "image/png", UTI: "public.png", dialogTitle: "Share QR code" });
  return true;
}
