// Unit tests for Hatem's Phase 2 logic (Jest, as in Lab 07).
import { describe, expect, test } from "@jest/globals";
import { validateLink } from "../src/viewmodels/CleanLinkViewModel";
import {
  DRIVE_SCOPE,
  readDeviceCode,
  readSignInResult,
  readTokenReply,
} from "../src/model/services/GoogleDriveService";
import {
  backupFileName,
  isBackupFile,
  missingItems,
  ownerError,
  scanKey,
} from "../src/model/services/BackupFile";
import { formatDate, securityText } from "../src/viewmodels/ScanDetailsViewModel";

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

// Test 2: Google Drive backup file — checks before restoring
describe("Google Drive backup", () => {
  const scan = {
    id: "1",
    kind: "url",
    format: "QR Code",
    content: "https://example.com",
    scannedAt: "2026-12-02T10:00:00.000Z",
    analysis: { originalUrl: "https://example.com", status: "no_known_threats", threatType: null, checkedAt: null },
  };
  const file = { version: 2, ownerId: "user-a", createdAt: "2026-12-07T00:00:00.000Z", scans: [scan], qrs: [{ content: "hi", createdAt: "2026-12-01T00:00:00.000Z" }] };

  test("accepts a valid backup file and rejects broken ones", () => {
    expect(isBackupFile(file)).toBe(true);
    expect(isBackupFile([scan])).toBe(false); // old format / not a backup
    expect(isBackupFile({ ...file, ownerId: undefined })).toBe(false);
    expect(isBackupFile({ ...file, scans: [{ ...scan, kind: "video" }] })).toBe(false);
  });
  test("keeps one backup per ScanGuard account", () => {
    expect(backupFileName("user-a")).not.toBe(backupFileName("user-b"));
    expect(ownerError(file as any, "user-a")).toBe("");
    expect(ownerError(file as any, "user-b")).toBe(
      "This backup belongs to a different ScanGuard account, so it cannot be restored here.",
    );
  });
  test("restores only what is missing (no duplicates)", () => {
    const other = { ...scan, id: "2", content: "https://other.com" };
    expect(missingItems([scan, other], [{ ...scan, id: "99" }], scanKey)).toEqual([other]);
    expect(missingItems([scan, scan], [scan], scanKey)).toEqual([scan]);
    expect(missingItems([scan], [scan], scanKey)).toEqual([]);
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

// Test 3: Scan Details date and security result
describe("Scan Details", () => {
  test("shows a readable date for a valid value", () => {
    const value = "2026-12-02T10:00:00.000Z";
    expect(formatDate(value)).toBe(new Date(value).toLocaleString());
  });
  test("shows 'Unknown date' for a damaged value", () => {
    expect(formatDate("not-a-date")).toBe("Unknown date");
    expect(formatDate("")).toBe("Unknown date");
  });
  test("shows the saved security result", () => {
    expect(securityText(null)).toBe("Not checked yet");
    expect(securityText({ safe_browsing_status: "no_known_threats", threat_type: null })).toBe("No known threats found");
    expect(securityText({ safe_browsing_status: "threat_detected", threat_type: "MALWARE" })).toBe(
      "Threat detected: Malware (harmful software)",
    );
  });
});

// Test 4: Google sign-in on the phone (code typed at google.com/device)
describe("Phone sign-in", () => {
  test("reads the sign-in code from Google", () => {
    expect(
      readDeviceCode({
        device_code: "dev-1",
        user_code: "GQVQ-JKEC",
        verification_url: "https://www.google.com/device",
        expires_in: 1800,
        interval: 5,
      }),
    ).toEqual({
      deviceCode: "dev-1",
      userCode: "GQVQ-JKEC",
      verificationUrl: "https://www.google.com/device",
      interval: 5,
      expiresIn: 1800,
    });
    expect(() => readDeviceCode({ error: "invalid_client" })).toThrow();
  });
  test("knows when to wait, slow down, stop or connect", () => {
    expect(readTokenReply({ error: "authorization_pending" })).toEqual({});
    expect(readTokenReply({ error: "slow_down" })).toEqual({ slower: true });
    expect(readTokenReply({ error: "access_denied" }).error).toBeDefined();
    expect(readTokenReply({ error: "expired_token" }).error).toBe("The sign-in code expired. Connect again.");
    expect(readTokenReply({ access_token: "abc", refresh_token: "r1", scope: DRIVE_SCOPE })).toEqual({
      token: "abc",
      refreshToken: "r1",
    });
    expect(readTokenReply({ access_token: "abc", scope: "email" }).error).toBeDefined();
  });
});
