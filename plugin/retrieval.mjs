/**
 * BrandSkill retrieval layer: live Context.dev extraction + offline fixtures.
 *
 * Zero network in offline mode. Live mode mirrors src/app/api/compile/route.ts:
 * brand.retrieve + web.extractStyleguide in parallel via the context.dev SDK.
 * Never reads .env files; the key comes from the passed env object only.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ContextDev from "context.dev";
import { normalizeDomain, isValidPublicDomain } from "../src/lib/compiler.ts";

const PLUGIN_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(PLUGIN_DIR, "..");
const FIXTURE_PATH = path.join(REPO_ROOT, "fixtures", "brandskill-offline-fixture.json");
const PRESETS_PATH = path.join(REPO_ROOT, "src", "data", "presets.json");

export const DEFAULT_FIXTURE_DOMAIN = "linear.app";

export class MissingApiKeyError extends Error {
  constructor(
    message = "Missing CONTEXT_API_KEY environment variable. Set CONTEXT_API_KEY (or CONTEXT_DEV_API_KEY) to run live Context.dev extraction, or pass offline: true / fixture to use bundled offline fixtures."
  ) {
    super(message);
    this.name = "MissingApiKeyError";
    this.code = "MISSING_CONTEXT_API_KEY";
  }
}

/** Trimmed non-empty CONTEXT_API_KEY, else CONTEXT_DEV_API_KEY alias, else null. */
export function getContextApiKey(env = process.env) {
  const primary = typeof env?.CONTEXT_API_KEY === "string" ? env.CONTEXT_API_KEY.trim() : "";
  if (primary) return primary;
  const alias = typeof env?.CONTEXT_DEV_API_KEY === "string" ? env.CONTEXT_DEV_API_KEY.trim() : "";
  if (alias) return alias;
  return null;
}

function readFixtureFile() {
  return JSON.parse(fs.readFileSync(FIXTURE_PATH, "utf-8"));
}

function presetDomains() {
  try {
    return Object.keys(JSON.parse(fs.readFileSync(PRESETS_PATH, "utf-8")));
  } catch {
    return [];
  }
}

/**
 * Available fixture domains (bundled offline fixtures) plus the preset domains
 * shipped in src/data/presets.json.
 */
export function listOfflineFixtures() {
  const data = readFixtureFile();
  const fixtures = Object.keys(data.fixtures || {});
  return {
    default_domain: DEFAULT_FIXTURE_DOMAIN,
    fixtures,
    presets: presetDomains(),
    domains: fixtures,
    // Back-compat convenience: plain list of fixture domain strings.
    list: fixtures,
  };
}

/**
 * Load a bundled raw Context.dev fixture by domain/name/URL.
 * Returns { domain, requestedMode, brandPayload, styleguidePayload, source }.
 * Throws a clear error listing available fixtures when unknown.
 */
export function loadOfflineFixture(domainOrName = DEFAULT_FIXTURE_DOMAIN) {
  const data = readFixtureFile();
  const fixtures = data.fixtures || {};
  const raw = String(domainOrName ?? DEFAULT_FIXTURE_DOMAIN).trim() || DEFAULT_FIXTURE_DOMAIN;
  const normalized = normalizeDomain(raw);
  const key =
    fixtures[raw]!==undefined && raw!==undefined && Object.prototype.hasOwnProperty.call(fixtures, raw)
      ? raw
      : Object.prototype.hasOwnProperty.call(fixtures, normalized)
        ? normalized
        : Object.keys(fixtures).find((k) => k.toLowerCase() === raw.toLowerCase()) ||
          Object.keys(fixtures).find((k) => k.toLowerCase() === normalized.toLowerCase());

  if (!key) {
    const available = Object.keys(fixtures).join(", ") || "linear.app, context.dev";
    throw new Error(
      `No offline fixture for "${raw}". Available offline fixtures: ${available}. Pass fixture: "linear.app" or "context.dev", or run live extraction with CONTEXT_API_KEY set.`
    );
  }

  const entry = fixtures[key];
  return {
    domain: entry.domain || key,
    requestedMode: entry.requestedMode || "auto",
    brandPayload: entry.brandPayload,
    styleguidePayload: entry.styleguidePayload,
    source: "offline-fixture",
  };
}

/**
 * Extract raw brand + styleguide payloads for a domain.
 *
 * Offline (offline: true or fixture given): bundled fixture, zero network.
 * Live: validates the domain, requires CONTEXT_API_KEY / CONTEXT_DEV_API_KEY,
 * then runs brand.retrieve + web.extractStyleguide in parallel. Never
 * fabricates tokens when extractStyleguide fails.
 */
export async function extractBrandData({
  domain,
  mode = "auto",
  offline = false,
  fixture,
  env = process.env,
} = {}) {
  if (offline || fixture) {
    return loadOfflineFixture(fixture || domain || DEFAULT_FIXTURE_DOMAIN);
  }

  if (!domain || typeof domain !== "string" || !domain.trim()) {
    throw new Error(
      'Missing domain. Provide a public domain (e.g. "linear.app") for live extraction, or pass offline: true / fixture to use bundled offline fixtures.'
    );
  }

  const normalized = normalizeDomain(domain);
  if (!isValidPublicDomain(normalized)) {
    throw new Error(
      `Invalid domain "${domain}". Please enter a valid public domain such as stripe.com or linear.app.`
    );
  }

  const apiKey = getContextApiKey(env);
  if (!apiKey) {
    throw new MissingApiKeyError();
  }

  const requestedMode = mode === "dark" || mode === "light" ? mode : "auto";
  const colorScheme = requestedMode === "auto" ? undefined : requestedMode;

  const client = new ContextDev({ apiKey });
  const [brandRes, sgRes] = await Promise.allSettled([
    client.brand.retrieve({ domain: normalized, type: "by_domain" }),
    client.web.extractStyleguide({
      domain: normalized,
      ...(colorScheme ? { colorScheme } : {}),
    }),
  ]);

  if (sgRes.status === "rejected" || !sgRes.value?.styleguide) {
    const reason =
      sgRes.status === "rejected"
        ? sgRes.reason instanceof Error
          ? sgRes.reason.message
          : String(sgRes.reason)
        : "empty styleguide in response";
    throw new Error(
      `Context.dev could not extract a live computed styleguide for ${normalized} (${reason}). Confirm the domain is publicly reachable and renders HTML.`
    );
  }

  const brandPayload =
    brandRes.status === "fulfilled" ? brandRes.value : { status: "ok", brand: {} };
  const styleguidePayload = sgRes.value;

  return {
    domain: normalized,
    requestedMode,
    brandPayload,
    styleguidePayload,
    source: "live",
  };
}
