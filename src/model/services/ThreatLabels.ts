// Turns Google Safe Browsing category codes into words people understand.
const LABELS: Record<string, string> = {
  MALWARE: "Malware (harmful software)",
  SOCIAL_ENGINEERING: "Phishing (tricks you into giving away information)",
  UNWANTED_SOFTWARE: "Unwanted software",
  POTENTIALLY_HARMFUL_APPLICATION: "Potentially harmful app",
  UNKNOWN_THREAT: "Unknown threat",
};

// "SOCIAL_ENGINEERING, MALWARE" -> "Phishing (...), Malware (...)"
export function readableThreats(threatType: string | null | undefined): string {
  if (!threatType) return "";
  return threatType
    .split(",")
    .map((code) => code.trim())
    .filter(Boolean)
    .map((code) => LABELS[code] ?? code.toLowerCase().replace(/_/g, " "))
    .join(", ");
}
