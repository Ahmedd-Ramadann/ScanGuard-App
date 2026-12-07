// Unit tests for Hatem's Phase 2 logic (Jest, as in Lab 07).
import { describe, expect, test } from "@jest/globals";
import { validateLink } from "../src/viewmodels/CleanLinkViewModel";
import {
  DRIVE_SCOPE,
  isRecordList,
  readSignInResult,
} from "../src/model/services/GoogleDriveService";
import { formatDate } from "../src/viewmodels/ScanDetailsViewModel";

// Test 1: Clean Link validation
describe("validateLink", () => {
  test("accepts a normal web link", () => {
    expect(validateLink("https://example.com/page?utm_source=x")).toBe("");
  });
  test("rejects an empty link", () => {
    expect(validateLink("   ")).toBe("No link selected. Scan or open a URL first.");
  });
  test("rejects text that is not a link", () => {
    expect(validateLink("Room B12, Monday")).toBe(
      "This is not a valid web link, so it cannot be cleaned.",
    );
  });
  test("rejects links that are not http or https", () => {
    expect(validateLink("mailto:someone@example.com")).toBe(
      "Only web links (http or https) can be cleaned.",
    );
  });
});

// Test 2: checking a Google Drive backup file before restoring it
describe("isRecordList", () => {
  const good = {
    id: "1",
    kind: "url",
    title: "Example",
    content: "https://example.com",
    format: "QR",
    scannedAt: "2026-12-02T10:00:00.000Z",
  };
  test("accepts a valid backup", () => {
    expect(isRecordList([good])).toBe(true);
    expect(isRecordList([])).toBe(true);
  });
  test("rejects data that is not a list", () => {
    expect(isRecordList({ records: [good] })).toBe(false);
    expect(isRecordList(null)).toBe(false);
  });
  test("rejects a record with a missing or wrong field", () => {
    expect(isRecordList([{ ...good, id: 5 }])).toBe(false);
    expect(isRecordList([{ ...good, kind: "video" }])).toBe(false);
  });
  test("reads the Google sign-in result from the address", () => {
    const scope = encodeURIComponent(DRIVE_SCOPE);
    expect(readSignInResult(`http://localhost:8081/#access_token=abc&scope=${scope}`)).toEqual({ token: "abc" });
    expect(readSignInResult("http://localhost:8081/")).toEqual({});
    expect(readSignInResult("http://localhost:8081/#error=access_denied").error).toBeDefined();
    expect(readSignInResult("http://localhost:8081/#access_token=abc&scope=email").error).toBe(
      "Drive access was not allowed. Connect again and tick the Google Drive box.",
    );
  });
});

// Test 3: Scan Details date display
describe("formatDate", () => {
  test("shows a readable date for a valid value", () => {
    const value = "2026-12-02T10:00:00.000Z";
    expect(formatDate(value)).toBe(new Date(value).toLocaleString());
  });
  test("shows 'Unknown date' for a damaged value", () => {
    expect(formatDate("not-a-date")).toBe("Unknown date");
    expect(formatDate("")).toBe("Unknown date");
  });
});
