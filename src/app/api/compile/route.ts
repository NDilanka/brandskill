import { NextRequest, NextResponse } from "next/server";
import ContextDev from "context.dev";
import { metric } from "@vercel/functions";
import presetsRaw from "@/data/presets.json";
import {
  compileBrandSkill,
  isValidPublicDomain,
  normalizeDomain,
  type CompiledBundle,
} from "@/lib/compiler";

export const runtime = "nodejs";
export const maxDuration = 60;

const PRESETS = presetsRaw as unknown as Record<string, CompiledBundle>;

// Bounded per-instance cache + sliding-window per-IP rate limit (paired with GET Edge CDN caching)
const LIVE_CACHE = new Map<string, { bundle: CompiledBundle; expiresAt: number }>();
const IP_BUCKETS = new Map<string, number[]>();
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
const RATE_LIMIT_MAX_UNCACHED = 12;
const MAX_IP_BUCKETS = 2_000;
const MAX_CACHE_ENTRIES = 250;

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  if (IP_BUCKETS.size > MAX_IP_BUCKETS) {
    for (const [k, stamps] of IP_BUCKETS.entries()) {
      const fresh = stamps.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
      if (fresh.length === 0) IP_BUCKETS.delete(k);
      else IP_BUCKETS.set(k, fresh);
      if (IP_BUCKETS.size <= MAX_IP_BUCKETS / 2) break;
    }
  }
  const prev = (IP_BUCKETS.get(ip) || []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (prev.length >= RATE_LIMIT_MAX_UNCACHED) {
    IP_BUCKETS.set(ip, prev);
    return false;
  }
  prev.push(now);
  IP_BUCKETS.set(ip, prev);
  return true;
}

async function handleCompileRequest(
  req: NextRequest,
  rawDomain: string,
  rawMode: string,
  isCacheableGet: boolean
) {
  const startedAt = performance.now();
  let cacheStatus: "PRESET" | "HIT" | "MISS" = "MISS";
  const domain = normalizeDomain(rawDomain);
  const requestedMode: "auto" | "dark" | "light" =
    rawMode === "dark" || rawMode === "light" ? rawMode : "auto";

  const cdnHeaders: Record<string, string> = isCacheableGet
    ? { "Cache-Control": "public, max-age=300, s-maxage=86400, stale-while-revalidate=604800" }
    : { "Cache-Control": "no-store" };

  try {
    if (!isValidPublicDomain(domain)) {
      metric("brandskill.compile.count", 1, {
        outcome: "invalid_domain",
        cache_status: "MISS",
        mode: requestedMode,
      });
      return NextResponse.json(
        { error: "Please enter a valid public domain such as stripe.com or linear.app." },
        { status: 400 }
      );
    }

    // 1. Instant 0-credit preset hit
    const preset = PRESETS[domain];
    if (preset && (requestedMode === "auto" || preset.audit.mode === requestedMode)) {
      cacheStatus = "PRESET";
      metric("brandskill.compile.count", 1, {
        outcome: "success",
        cache_status: cacheStatus,
        mode: preset.audit.mode,
      });
      metric("brandskill.compile.duration_ms", performance.now() - startedAt, {
        cache_status: cacheStatus,
      });
      return NextResponse.json({ ...preset, cache_status: "PRESET" }, { headers: cdnHeaders });
    }

    // 2. Warm memory cache hit
    const cacheKey = `${domain}:${requestedMode}`;
    const cached = LIVE_CACHE.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      cacheStatus = "HIT";
      metric("brandskill.compile.count", 1, {
        outcome: "success",
        cache_status: cacheStatus,
        mode: cached.bundle.audit.mode,
      });
      metric("brandskill.compile.duration_ms", performance.now() - startedAt, {
        cache_status: cacheStatus,
      });
      return NextResponse.json({ ...cached.bundle, cache_status: "HIT" }, { headers: cdnHeaders });
    }

    // 3. Per-IP rate limit for uncached live calls
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "anonymous";
    if (!checkRateLimit(ip)) {
      metric("brandskill.compile.count", 1, {
        outcome: "rate_limited",
        cache_status: "MISS",
        mode: requestedMode,
      });
      return NextResponse.json(
        {
          error:
            "Rate limit reached (12 live uncached domains/hour per IP). Try any instant preset or come back shortly.",
        },
        { status: 429 }
      );
    }

    const apiKey = process.env.CONTEXT_DEV_API_KEY;
    if (!apiKey) {
      metric("brandskill.compile.count", 1, {
        outcome: "missing_key",
        cache_status: "MISS",
        mode: requestedMode,
      });
      return NextResponse.json(
        { error: "Server is missing CONTEXT_DEV_API_KEY configuration." },
        { status: 500 }
      );
    }

    const client = new ContextDev({ apiKey });
    const colorScheme = requestedMode === "auto" ? undefined : requestedMode;

    const t0 = performance.now();
    // Run brand.retrieve + web.extractStyleguide in parallel (NO wasted web.scrape call!)
    const [brandRes, sgRes] = await Promise.allSettled([
      client.brand.retrieve({ domain, type: "by_domain" }),
      client.web.extractStyleguide({
        domain,
        ...(colorScheme ? { colorScheme } : {}),
      }),
    ]);

    // NEVER fabricate fake tokens if extractStyleguide fails
    if (sgRes.status === "rejected" || !sgRes.value?.styleguide) {
      metric("brandskill.compile.count", 1, {
        outcome: "styleguide_failed",
        cache_status: "MISS",
        mode: requestedMode,
      });
      return NextResponse.json(
        {
          error: `Context.dev could not extract a live computed styleguide for ${domain}. Confirm the domain is publicly reachable and renders HTML.`,
        },
        { status: 502 }
      );
    }

    const brandPayload =
      brandRes.status === "fulfilled"
        ? (brandRes.value as unknown as Record<string, unknown>)
        : {};
    const sgPayload = sgRes.value as unknown as Record<string, unknown>;

    const elapsedSec = Math.round(((performance.now() - t0) / 1000) * 100) / 100;
    const bundle = compileBrandSkill(domain, brandPayload, sgPayload, {
      requestedMode,
      extractLatencySec: elapsedSec,
    });

    if (LIVE_CACHE.size >= MAX_CACHE_ENTRIES) {
      const firstKey = LIVE_CACHE.keys().next().value;
      if (firstKey) LIVE_CACHE.delete(firstKey);
    }
    LIVE_CACHE.set(cacheKey, { bundle, expiresAt: Date.now() + CACHE_TTL_MS });

    metric("brandskill.compile.count", 1, {
      outcome: "success",
      cache_status: "MISS",
      mode: bundle.audit.mode,
    });
    metric("brandskill.compile.duration_ms", performance.now() - startedAt, {
      cache_status: "MISS",
    });

    return NextResponse.json({ ...bundle, cache_status: "MISS" }, { headers: cdnHeaders });
  } catch (err) {
    metric("brandskill.compile.count", 1, {
      outcome: "error",
      cache_status: cacheStatus,
      mode: requestedMode,
    });
    metric("brandskill.compile.duration_ms", performance.now() - startedAt, {
      cache_status: cacheStatus,
    });
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unexpected compilation error." },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  const domain = req.nextUrl.searchParams.get("domain") || "";
  const mode = (req.nextUrl.searchParams.get("mode") || "auto").toLowerCase();
  return handleCompileRequest(req, domain, mode, true);
}

export async function POST(req: NextRequest) {
  let body: { domain?: unknown; mode?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }
  const domain = String(body?.domain || "");
  const mode = String(body?.mode || "auto").toLowerCase();
  return handleCompileRequest(req, domain, mode, false);
}
