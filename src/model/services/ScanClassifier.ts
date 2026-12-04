import type { ScanRecord } from "../types/ScanRecord";

type ScanDescription = Pick<ScanRecord, "kind" | "title">;

export function classifyQrContent(data: string): ScanDescription | null {
  const value = data.trim();
  if (!value) return null;

  const text: ScanDescription = { kind: "text", title: "Text scan" };
  if (!/^https?:\/\//i.test(value)) return text;

  try {
    const url = new URL(value);
    return url.hostname ? { kind: "url", title: url.hostname } : text;
  } catch {
    return text;
  }
}
