import { File } from "expo-file-system";
import type { ImagePickerAsset } from "expo-image-picker";
import { supabase } from "./supabase";

const photos = supabase.storage.from("scanguard-avatars");
const supportedTypes = ["image/jpeg", "image/png", "image/webp"];
const maxPhotoBytes = 5 * 1024 * 1024;

function photoPath(userId: string) {
  return `${userId}/avatar`;
}

function photoType(asset: ImagePickerAsset, fileType: string) {
  const types = [asset.mimeType, fileType];
  const reportedType = types.find((type) => type && type !== "application/octet-stream");
  if (reportedType) return reportedType.toLowerCase();

  const filename = asset.fileName ?? asset.uri;
  if (/\.jpe?g(?:$|[?#])/i.test(filename)) return "image/jpeg";
  if (/\.png(?:$|[?#])/i.test(filename)) return "image/png";
  if (/\.webp(?:$|[?#])/i.test(filename)) return "image/webp";
  return "";
}

export async function loadProfilePhoto(userId: string) {
  const path = photoPath(userId);
  const { data: exists } = await photos.exists(path);
  if (!exists) return null;

  const { data, error } = await photos.createSignedUrl(path, 600, {
    cacheNonce: String(Date.now()),
  });
  if (error) throw error;
  return data.signedUrl;
}

export async function saveProfilePhoto(userId: string, asset: ImagePickerAsset) {
  const file = asset.file ?? new File(asset.uri);
  const contentType = photoType(asset, file.type);
  if (!supportedTypes.includes(contentType)) {
    throw new Error("Choose a JPG, PNG, or WebP image.");
  }
  if (file.size > maxPhotoBytes) throw new Error("Choose an image that is 5 MB or smaller.");

  const bytes = await file.arrayBuffer();
  if (bytes.byteLength > maxPhotoBytes) throw new Error("Choose an image that is 5 MB or smaller.");
  if (bytes.byteLength === 0) throw new Error("This image is empty. Choose another one.");

  const { error } = await photos.upload(photoPath(userId), bytes, {
    contentType,
    upsert: true,
  });
  if (error) throw error;
}

export async function removeProfilePhoto(userId: string) {
  const { error } = await photos.remove([photoPath(userId)]);
  if (error) throw error;
}
