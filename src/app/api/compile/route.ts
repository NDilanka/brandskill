import { NextRequest, NextResponse } from "next/server";
import ContextDev from "context.dev";
import { metric } from "@vercel/functions";
import presetsRaw from "@/data/presets.json";
import {
  compileBrandSkill,
  normalizeDomain,
  type CompiledBundle,
} from "@/lib/compiler";

export const runtime = "nodejs";
export const maxDuration = 60;

const PRESETS = presetsRaw as unknown as Record<string, CompiledBundle>;

// In-memory LRU-like cache (per warm lambda) + sliding-window per-IP rate limit
const LIVE_CACHE = new Map<string, { bundle: CompiledBundle; expiresAt: number }>();
const IP_BUCKETS = new Map<string, number[]>();
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
const RATE_LIMIT_MAX_UNCACHED = 12;

function isValidDomain(domain: string): boolean {
  return (
    domain.length >= 3 &&
    domain.length <= 120 &&
    /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(domain) &&
    !domain.endsWith(".local") &&
    !domain.startsWith("localhost")
  );
}

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const prev = (IP_BUCKETS.get(ip) || []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (prev.length >= RATE_LIMIT_MAX_UNCACHED) {
    IP_BUCKETS.set(ip, prev);
    return false;
  }
  prev.push(now);
  IP_BUCKETS.set(ip, prev);
  return true;
}

export async function POST(req: NextRequest) {
  const startedAt = performance.now();
  let cacheStatus: "PRESET" | "HIT" | "MISS" = "MISS";
  let modeTag = "auto";

  try {
    const body = await req.json();
    const domain = normalizeDomain(String(body?.domain || ""));
    const rawMode = String(body?.mode || "auto").toLowerCase();
    const requestedMode: "auto" | "dark" | "light" =
      rawMode === "dark" || rawMode === "light" ? rawMode : "auto";
    modeTag = requestedMode;

    if (!isValidDomain(domain)) {
      metric("brandskill.compile.count", 1, { outcome: "invalid_domain", cache_status: "MISS", mode: modeTag });
      return NextResponse.json(
        { error: "Please enter a valid public domain like stripe.com or linear.app." },
        { status: 400 }
      );
    }

    // 1. Instant 0-credit preset hit
    const preset = PRESETS[domain];
    if (preset && (requestedMode === "auto" || preset.audit.mode === requestedMode)) {
      cacheStatus = "PRESET";
      metric("brandskill.compile.count", 1, { outcome: "success", cache_status: cacheStatus, mode: preset.audit.mode });
      metric("brandskill.compile.duration_ms", performance.now() - startedAt, { cache_status: cacheStatus });
      return NextResponse.json(
        { ...preset, cache_status: "PRESET" },
        { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } }
      );
    }

    // 2. Warm cache hit
    const cacheKey = `${domain}:${requestedMode}`;
    const cached = LIVE_CACHE.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      cacheStatus = "HIT";
      metric("brandskill.compile.count", 1, { outcome: "success", cache_status: cacheStatus, mode: cached.bundle.audit.mode });
      metric("brandskill.compile.duration_ms", performance.now() - startedAt, { cache_status: cacheStatus });
      return NextResponse.json(
        { ...cached.bundle, cache_status: "HIT" },
        { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } }
      );
    }

    // 3. Protect ambassador credits on uncached live calls
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "anonymous";
    if (!checkRateLimit(ip)) {
      metric("brandskill.compile.count", 1, { outcome: "rate_limited", cache_status: "MISS", mode: modeTag });
      return NextResponse.json(
        { error: "Rate limit reached (12 live uncached domains/hour per IP). Try any instant preset or come back shortly." },
        { status: 429 }
      );
    }

    const apiKey = process.env.CONTEXT_DEV_API_KEY;
    if (!apiKey) {
      metric("brandskill.compile.count", 1, { outcome: "missing_key", cache_status: "MISS", mode: modeTag });
      return NextResponse.json(
        { error: "Server is missing CONTEXT_DEV_API_KEY configuration." },
        { status: 500 }
      );
    }

    const client = new ContextDev({ apiKey });
    const colorScheme = requestedMode === "auto" ? undefined : requestedMode;

    const t0 = performance.now();
    const [brandRes, sgRes, scrapeRes] = await Promise.allSettled([
      client.brand.retrieve({ domain, type: "by_domain" }),
      client.web.extractStyleguide({
        domain,
        ...(colorScheme ? { color_scheme: colorScheme } : {}),
      }),
      client.web.scrape({
        url: `https://${domain}`,
        formats: { html: true, markdown: true },
      }),
    ]);

    if (sgRes.status === "rejected" && brandRes.status === "rejected") {
      metric("brandskill.compile.count", 1, { outcome: "upstream_error", cache_status: "MISS", mode: modeTag });
      return NextResponse.json(
        { error: `Context.dev could not extract ${domain}. Confirm the domain is publicly reachable.` },
        { status: 502 }
      );
    }

    const brandPayload =
      brandRes.status === "fulfilled"
        ? (brandRes.value as unknown as Record<string, unknown>)
        : {};
    const sgPayload =
      sgRes.status === "fulfilled"
        ? (sgRes.value as unknown as Record<string, unknown>)
        : {};
    const scrapePayload =
      scrapeRes.status === "fulfilled"
        ? (scrapeRes.value as unknown as Record<string, unknown>)
        : null;

    const elapsedSec = Math.round(((performance.now() - t0) / 1000) * 100) / 100;
    const bundle = compileBrandSkill(domain, brandPayload, sgPayload, scrapePayload, elapsedSec);

    // Bounded cache eviction
    if (LIVE_CACHE.size > 250) {
      const firstKey = LIVE_CACHE.keys().next().value;
      if (firstKey) LIVE_CACHE.delete(firstKey);
    }
    LIVE_CACHE.set(cacheKey, { bundle, expiresAt: Date.now() + CACHE_TTL_MS });

    metric("brandskill.compile.count", 1, { outcome: "success", cache_status: "MISS", mode: bundle.audit.mode });
    metric("brandskill.compile.duration_ms", performance.now() - startedAt, { cache_status: "MISS" });

    return NextResponse.json(
      { ...bundle, cache_status: "MISS" },
      { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } }
    );
  } catch (err) {
    metric("brandskill.compile.count", 1, { outcome: "error", cache_status: cacheStatus, mode: modeTag });
    metric("brandskill.compile.duration_ms", performance.now() - startedAt, { cache_status: cacheStatus });
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unexpected compilation error." },
      { status: 500 }
    );
  }
}
