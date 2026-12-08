import { describe, expect, jest, test } from "@jest/globals";
import type { ScanRecord } from "../src/model/types/ScanRecord";
import { filterScans } from "../src/viewmodels/HistoryViewModel";

// filterScans needs no database, so a stand-in Supabase client keeps the test offline.
jest.mock("../src/services/supabase", () => ({ supabase: {} }));

const scans: ScanRecord[] = [
  { id: "1", kind: "url", title: "www.google.com", content: "https://www.google.com", format: "QR", scannedAt: "2026-12-04T10:00:00Z" },
  { id: "2", kind: "text", title: "Text scan", content: "Room B12, Monday", format: "QR", scannedAt: "2026-12-04T11:00:00Z" },
  { id: "3", kind: "barcode", title: "Product", content: "6221031491119", format: "EAN-13", scannedAt: "2026-12-04T12:00:00Z" },
];

// Test: History search and filters (FR6)
describe("History search and filters", () => {
  test("the Links filter shows only links", () => {
    expect(filterScans(scans, "", "url").map((s) => s.id)).toEqual(["1"]);
  });
  test("search ignores capital letters and extra spaces", () => {
    expect(filterScans(scans, "  GOOGLE ", "all").map((s) => s.id)).toEqual(["1"]);
  });
  test("search also looks in the code format", () => {
    expect(filterScans(scans, "ean-13", "all").map((s) => s.id)).toEqual(["3"]);
  });
  test("a search with no match returns nothing", () => {
    expect(filterScans(scans, "facebook", "all")).toEqual([]);
  });
});