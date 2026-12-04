import {
  BarcodeFormat,
  BinaryBitmap,
  DecodeHintType,
  HybridBinarizer,
  MultiFormatReader,
  NotFoundException,
  RGBLuminanceSource,
} from "@zxing/library";
import { decode } from "jpeg-js";
import type { GalleryCode } from "../types/ScanRecord";

const hints = new Map<DecodeHintType, unknown>([
  [DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.QR_CODE, BarcodeFormat.EAN_13]],
  [DecodeHintType.TRY_HARDER, true],
]);

function readCode(pixels: Uint8ClampedArray, width: number, height: number): GalleryCode | null {
  const image = new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(pixels, width, height)));
  try {
    const result = new MultiFormatReader().decode(image, hints);
    return {
      type: result.getBarcodeFormat() === BarcodeFormat.EAN_13 ? "ean13" : "qr",
      data: result.getText(),
    };
  } catch (error) {
    if (error instanceof NotFoundException) return null;
    throw error;
  }
}

export function decodeGalleryJpeg(bytes: ArrayBuffer): GalleryCode | null {
  const { data, width, height } = decode(bytes, {
    useTArray: true,
    formatAsRGBA: true,
    maxResolutionInMP: 6,
    maxMemoryUsageInMB: 128,
  });
  const pixels = new Uint8ClampedArray(width * height);
  for (let index = 0; index < pixels.length; index++) {
    const offset = index * 4;
    pixels[index] = (data[offset] + 2 * data[offset + 1] + data[offset + 2]) >> 2;
  }

  const result = readCode(pixels, width, height);
  if (result) return result;

  // A product barcode may be sideways in the photo.
  const rotated = new Uint8ClampedArray(pixels.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      rotated[x * height + height - 1 - y] = pixels[y * width + x];
    }
  }
  return readCode(rotated, height, width);
}
