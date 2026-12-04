import { inspectLink } from "./TrackingCleaner";

// Local URL checks for the Security Report (FR4). They run on the phone without the internet.
export type LocalReport = {
  valid: boolean;
  domain: string;
  protocol: string;
  findings: string[];
  removedParams: string[];
};

const SHORT_LINK_HOSTS = ["bit.ly", "tinyurl.com", "t.co", "goo.gl", "ow.ly", "is.gd", "cutt.ly", "rb.gy"];
const RISKY_ENDINGS = [".zip", ".mov", ".xyz", ".top", ".click", ".tk"];

export function analyzeUrl(content: string): LocalReport {
  const link = inspectLink(content);
  if (!link.valid) {
    return { valid: false, domain: "", protocol: "", findings: ["This is not a valid web link."], removedParams: [] };
  }

  const url = new URL(content);
  const host = url.hostname.toLowerCase();
  const findings: string[] = [];

  if (url.protocol === "http:") findings.push("No HTTPS: the connection is not encrypted.");
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) findings.push("The link uses an IP address instead of a website name.");
  if (host.startsWith("xn--") || host.includes(".xn--")) findings.push("The website name uses look-alike characters.");
  if (SHORT_LINK_HOSTS.includes(host)) findings.push("This is a short link, so the real website is hidden.");
  if (url.username || url.password) findings.push("The link contains an @ sign that can hide the real website.");
  if (host.split(".").length > 4) findings.push("The website name has many parts (sub-domains).");
  if (RISKY_ENDINGS.some((ending) => host.endsWith(ending))) findings.push("This domain ending is often used in scams.");
  if (content.length > 200) findings.push("The link is unusually long.");
  if (link.removed.length) findings.push(`${link.removed.length} tracking parameter(s) found.`);

  return { valid: true, domain: link.domain, protocol: link.protocol, findings, removedParams: link.removed };
}
