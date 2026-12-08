import { describe, expect, test } from "@jest/globals";
import { matchesCameraMode } from "../src/model/services/CameraScanMode";

describe("Camera scan modes", () => {
  test("QR mode accepts QR codes and ignores EAN-13 barcodes", () => {
    expect(matchesCameraMode("qr", "qr")).toBe(true);
    expect(matchesCameraMode("qr", "ean13")).toBe(false);
  });

  test("Product Barcode mode accepts EAN-13 barcodes and ignores QR codes", () => {
    expect(matchesCameraMode("ean13", "ean13")).toBe(true);
    expect(matchesCameraMode("ean13", "qr")).toBe(false);
  });
});
