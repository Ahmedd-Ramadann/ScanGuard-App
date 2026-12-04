import { withSupabase } from "npm:@supabase/server@1.10.0";
import protobuf from "npm:protobufjs@8.8.1";

// Safe Browsing v5 sends a binary protobuf response.
const urlSearchReply = protobuf.parse(`
  syntax = "proto3";
  message SearchUrlsResponse {
    repeated ThreatUrl threats = 1;
    Duration cache_duration = 2;
  }
  message ThreatUrl {
    string url = 1;
    repeated int32 threat_types = 2;
  }
  message Duration {
    int64 seconds = 1;
    int32 nanos = 2;
  }
`).root.lookupType("SearchUrlsResponse");

const threatNames: Record<number, string> = {
  1: "MALWARE",
  2: "SOCIAL_ENGINEERING",
  3: "UNWANTED_SOFTWARE",
  4: "POTENTIALLY_HARMFUL_APPLICATION",
};

const resultFields = "safe_browsing_status, threat_type, checked_at";
const unavailable = {
  safe_browsing_status: "unavailable",
  threat_type: null,
  checked_at: null,
  cache_expires_at: null,
};

function getWebsiteUrl(rawValue: string) {
  try {
    const url = new URL(rawValue);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
      return null;
    }
    url.hash = "";
    return url;
  } catch {
    return null;
  }
}

async function checkWithGoogle(url: URL) {
  const apiKey = Deno.env.get("GOOGLE_SAFE_BROWSING_KEY")?.trim();
  if (!apiKey) {
    console.warn("Google Safe Browsing key is missing");
    return unavailable;
  }

  const endpoint = new URL("https://safebrowsing.googleapis.com/v5/urls:search");
  // Safe Browsing URL expressions use the hostname, path, and query.
  endpoint.searchParams.set("urls", `${url.hostname}${url.pathname}${url.search}`);
  const response = await fetch(endpoint, {
    headers: { "x-goog-api-key": apiKey },
    signal: AbortSignal.timeout(8000),
    redirect: "error",
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const details = body?.error?.details;
    const info = Array.isArray(details)
      ? details.find((detail) => detail?.["@type"] === "type.googleapis.com/google.rpc.ErrorInfo")
      : undefined;
    const reason = info?.reason ?? body?.error?.status;
    const code = typeof reason === "string" && /^[A-Z][A-Z0-9_]{1,79}$/.test(reason)
      ? reason
      : "UNKNOWN_ERROR";
    console.warn("Google Safe Browsing returned HTTP", response.status, code);
    return unavailable;
  }

  const bytes = new Uint8Array(await response.arrayBuffer());
  const reply = urlSearchReply.toObject(urlSearchReply.decode(bytes), {
    arrays: true,
    longs: Number,
  }) as {
    threats: Array<{ url?: string; threatTypes: number[] }>;
    cacheDuration?: { seconds?: number; nanos?: number };
  };
  const seconds = reply.cacheDuration?.seconds ?? 0;
  const nanos = reply.cacheDuration?.nanos ?? 0;
  if (
    !reply.cacheDuration ||
    !Number.isSafeInteger(seconds) || seconds < 0 || seconds > 315_576_000_000 ||
    nanos < 0 || nanos >= 1_000_000_000 ||
    reply.threats.some((threat) => !threat.url)
  ) {
    console.warn("Google Safe Browsing returned an unexpected response");
    return unavailable;
  }

  const matches = reply.threats;
  const types = new Set(matches.flatMap((match) =>
    match.threatTypes.map((type) => threatNames[type] ?? "UNKNOWN_THREAT")
  ));
  const checkedAt = Date.now();
  const cacheMilliseconds = seconds * 1000 + nanos / 1_000_000;
  return {
    safe_browsing_status: matches.length ? "threat_detected" : "no_known_threats",
    threat_type: types.size ? [...types].join(", ") : null,
    checked_at: new Date(checkedAt).toISOString(),
    cache_expires_at: new Date(checkedAt + cacheMilliseconds).toISOString(),
  };
}

export default {
  fetch: withSupabase({ auth: "user" }, async (request, { supabase }) => {
    if (request.method !== "POST") {
      return Response.json({ error: "Use POST" }, { status: 405 });
    }

    const body = await request.json().catch(() => null);
    const scanId = body?.scanId;
    if (typeof scanId !== "string" || !/^-?\d{1,19}$/.test(scanId)) {
      return Response.json({ error: "A saved scan ID is required" }, { status: 400 });
    }

    // This database client can only read rows the signed-in user can access.
    const { data: scan, error: scanError } = await supabase
      .from("scan_records")
      .select("raw_value")
      .eq("id", scanId)
      .eq("payload_type", "url")
      .maybeSingle();
    if (scanError) return Response.json({ error: "Could not read the scan" }, { status: 500 });
    if (!scan) return Response.json({ error: "URL scan not found" }, { status: 404 });

    const originalUrl = scan.raw_value;
    const url = getWebsiteUrl(originalUrl);
    if (!url) {
      return Response.json({ error: "Use an HTTP or HTTPS URL without credentials" }, { status: 422 });
    }

    const { data: cached, error: cacheError } = await supabase
      .from("url_analyses")
      .select(`${resultFields}, cache_expires_at`)
      .eq("original_url", originalUrl)
      .in("safe_browsing_status", ["no_known_threats", "threat_detected"])
      .gt("cache_expires_at", new Date().toISOString())
      .order("cache_expires_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (cacheError) return Response.json({ error: "Could not read the check cache" }, { status: 500 });

    const result = cached ?? await checkWithGoogle(url).catch(() => {
      console.warn("Google Safe Browsing request failed or timed out");
      return unavailable;
    });
    const { data, error } = await supabase
      .from("url_analyses")
      .upsert({ scan_id: scanId, original_url: originalUrl, ...result }, { onConflict: "scan_id" })
      .select(resultFields)
      .single();
    if (error) return Response.json({ error: "Could not save the check result" }, { status: 500 });

    return Response.json(data);
  }),
};
