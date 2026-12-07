import { readableThreats } from "../model/services/ThreatLabels";

// A damaged or missing date shows a clear text instead of "Invalid Date".
export function formatDate(value: string) {
  const date = new Date(value);
  return isNaN(date.getTime()) ? "Unknown date" : date.toLocaleString();
}

// The saved Google Safe Browsing result, in words for the Scan Details screen.
export function securityText(
  analysis: { safe_browsing_status: string; threat_type: string | null } | null,
) {
  switch (analysis?.safe_browsing_status) {
    case "no_known_threats":
      return "No known threats found";
    case "threat_detected":
      return `Threat detected: ${readableThreats(analysis.threat_type) || "unknown threat"}`;
    case "unavailable":
      return "Check unavailable — try again from the security report";
    default:
      return "Not checked yet";
  }
}
