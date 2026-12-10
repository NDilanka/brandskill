/**
 * BrandSkill Canonical Compiler (Single Source of Truth)
 *
 * Compiles live Context.dev API responses (`brand.retrieve` + `web.extractStyleguide`) into:
 *   1. tokens.dtcg.json   — Strict W3C Design Tokens Format Module 2025.10 structured JSON
 *   2. tokens.css         — CSS custom properties + sanitized @font-face declarations
 *   3. tailwind-theme.css — Tailwind CSS v4 @theme block
 *   4. DESIGN.md          — Human + agent design spec with WCAG 2.1 SC 1.4.3 contrast audit
 *   5. SKILL.md           — agentskills.io compliant skill with negative anti-slop guardrails
 *   6. audit              — Honest empirical extraction telemetry (polarity-matched CIEDE2000
 *                           drift vs. generic Tailwind defaults, token coverage, Context.dev
 *                           JSON -> SKILL.md compression, OKLCH chroma sanitization, WCAG grades)
 */

export type WcagGrade = "AAA" | "AA" | "AA-Large" | "FAIL";

export interface WcagPair {
  pair: string;
  fg: string;
  bg: string;
  ratio: number;
  grade: WcagGrade;
  wcag_aa: boolean;
  wcag_aa_large: boolean;
  wcag_aaa: boolean;
}

export interface FontFaceSpec {
  family: string;
  url: string;
  proxy_url: string;
  format: "woff2" | "truetype" | "opentype" | "woff";
  weight: string;
  style: "normal" | "italic" | "oblique";
}

export interface CompiledAudit {
  domain: string;
  title: string;
  mode: "dark" | "light";
  requested_mode: "auto" | "dark" | "light";
  mode_enforced_by_site: boolean;
  logo_url: string | null;
  logo_mode: "light" | "dark" | "has_opaque_background" | null;
  logo_is_svg: boolean;
  slogan: string;
  description: string;
  extract_latency_sec: number;
  colors: {
    canvas: string;
    canvas_oklch: string;
    surface: string;
    surface_oklch: string;
    ink: string;
    ink_oklch: string;
    raw_ink: string;
    ink_sanitized: boolean;
    ink_sanitize_reason: string | null;
    accent: string;
    accent_oklch: string;
    accent_text_safe: string;
    border: string;
    cta_bg: string;
    cta_bg_oklch: string;
    cta_ink: string;
    cta_ink_oklch: string;
    palette: Array<{ hex: string; name?: string; oklch: string }>;
  };
  typography: {
    display_font: string;
    body_font: string;
    mono_font: string;
    display_font_loaded: boolean;
    emitted_font_faces: number;
    h1: {
      size: string;
      weight: number;
      line_height: string;
      letter_spacing: string;
    };
    body: {
      size: string;
      weight: number;
      line_height: string;
      letter_spacing: string;
    };
  };
  geometry: {
    button_radius: string;
    button_padding: string;
    button_shadow: string;
    card_radius: string;
    card_padding: string;
    card_shadow: string;
    spacing: Record<string, string>;
    shadows: Record<string, string>;
  };
  wcag: WcagPair[];
  empirical_metrics: {
    baseline_polarity: "dark" | "light";
    baseline_delta_e_2000: Record<string, number>;
    baseline_mean_delta_e: number;
    token_coverage_extracted: number;
    token_coverage_total: number;
    token_coverage_missing: string[];
    skill_bytes: number;
    skill_est_tokens: number;
    full_bundle_est_tokens: number;
    raw_context_json_bytes: number;
    raw_context_json_est_tokens: number;
    json_to_skill_compression_pct: number;
  };
  anti_slop_rules: string[];
  font_faces: FontFaceSpec[];
}

export interface CompiledBundle {
  audit: CompiledAudit;
  tokens_dtcg_json: string;
  tokens_css: string;
  tailwind_theme_css: string;
  design_md: string;
  skill_md: string;
  cache_status?: "PRESET" | "HIT" | "MISS";
}

// Polarity-matched generic Tailwind defaults (fair control — no dark-vs-light polarity inflation)
export const GENERIC_DARK_BASELINE = {
  canvas: "#0f172a",    // slate-900
  surface: "#1e293b",   // slate-800
  ink: "#f8fafc",       // slate-50
  accent: "#6366f1",    // indigo-500
  cta_bg: "#6366f1",    // indigo-500
  cta_ink: "#ffffff",
  border: "#334155",    // slate-700
  button_radius: "12px",
  card_radius: "16px",
};

export const GENERIC_LIGHT_BASELINE = {
  canvas: "#ffffff",    // white
  surface: "#f8fafc",   // slate-50
  ink: "#0f172a",       // slate-900
  accent: "#4f46e5",    // indigo-600
  cta_bg: "#4f46e5",    // indigo-600
  cta_ink: "#ffffff",
  border: "#e2e8f0",    // slate-200
  button_radius: "12px",
  card_radius: "16px",
};

const CSS_GENERIC_FONTS = new Set([
  "serif",
  "sans-serif",
  "monospace",
  "cursive",
  "fantasy",
  "system-ui",
  "ui-serif",
  "ui-sans-serif",
  "ui-monospace",
  "ui-rounded",
]);

const NAMED_COLORS: Record<string, [number, number, number, number]> = {
  transparent: [0, 0, 0, 0],
  none: [0, 0, 0, 0],
  black: [0, 0, 0, 1],
  white: [255, 255, 255, 1],
  red: [255, 0, 0, 1],
  green: [0, 128, 0, 1],
  blue: [0, 0, 255, 1],
  gray: [128, 128, 128, 1],
  grey: [128, 128, 128, 1],
  silver: [192, 192, 192, 1],
  navy: [0, 0, 128, 1],
  teal: [0, 128, 128, 1],
  purple: [128, 0, 128, 1],
  orange: [255, 165, 0, 1],
  yellow: [255, 255, 0, 1],
};

const ALLOWED_FONT_HOSTS = new Set(["media.brand.dev", "fonts.gstatic.com"]);

type RGBA = [number, number, number, number];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function pick<T = any>(obj: Record<string, any> | null | undefined, ...keys: string[]): T | undefined {
  if (!obj || typeof obj !== "object") return undefined;
  for (const k of keys) {
    if (obj[k] !== undefined && obj[k] !== null && obj[k] !== "") return obj[k] as T;
  }
  return undefined;
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function linearToSrgbByte(c: number): number {
  const clamped = Math.max(0, Math.min(1, c));
  const v = clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  return clampByte(v * 255);
}

function srgbToLinear(c: number): number {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function oklabToSrgb(L: number, a: number, b: number): [number, number, number] {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;
  return [
    linearToSrgbByte(+4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    linearToSrgbByte(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    linearToSrgbByte(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

function parseAlpha(tok: string | undefined): number {
  if (!tok) return 1;
  const t = tok.trim();
  if (t.endsWith("%")) return Math.max(0, Math.min(1, parseFloat(t) / 100));
  const n = parseFloat(t);
  return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 1;
}

export function parseColor(input: string | null | undefined, fallback = "#000000"): RGBA {
  const s = (input || fallback).trim().toLowerCase();
  if (s in NAMED_COLORS) return [...NAMED_COLORS[s]] as RGBA;

  // Hex (#rgb, #rgba, #rrggbb, #rrggbbaa)
  const hm = s.match(/^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/);
  if (hm) {
    const h = hm[1];
    if (h.length === 3) {
      return [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16), 1];
    }
    if (h.length === 4) {
      return [
        parseInt(h[0] + h[0], 16),
        parseInt(h[1] + h[1], 16),
        parseInt(h[2] + h[2], 16),
        parseInt(h[3] + h[3], 16) / 255,
      ];
    }
    if (h.length === 6) {
      return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), 1];
    }
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16),
      parseInt(h.slice(6, 8), 16) / 255,
    ];
  }

  // rgb() / rgba() — both comma and CSS Color 4 space/slash syntax
  const rm = s.match(/^rgba?\(([^)]+)\)$/);
  if (rm) {
    const [rgbPart, alphaPart] = rm[1].split("/");
    const parts = rgbPart.trim().split(/[\s,]+/).filter(Boolean);
    if (parts.length >= 3) {
      const ch = (v: string) => (v.endsWith("%") ? clampByte((parseFloat(v) / 100) * 255) : clampByte(parseFloat(v)));
      const a = alphaPart !== undefined ? parseAlpha(alphaPart) : parts[3] ? parseAlpha(parts[3]) : 1;
      return [ch(parts[0]), ch(parts[1]), ch(parts[2]), a];
    }
  }

  // hsl() / hsla()
  const hslm = s.match(/^hsla?\(([^)]+)\)$/);
  if (hslm) {
    const [hslPart, alphaPart] = hslm[1].split("/");
    const parts = hslPart.trim().split(/[\s,]+/).filter(Boolean);
    if (parts.length >= 3) {
      const h = ((parseFloat(parts[0]) % 360) + 360) % 360;
      const sat = parseFloat(parts[1]) / 100;
      const lit = parseFloat(parts[2]) / 100;
      const c = (1 - Math.abs(2 * lit - 1)) * sat;
      const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
      const m = lit - c / 2;
      let [r1, g1, b1] = [0, 0, 0];
      if (h < 60) [r1, g1, b1] = [c, x, 0];
      else if (h < 120) [r1, g1, b1] = [x, c, 0];
      else if (h < 180) [r1, g1, b1] = [0, c, x];
      else if (h < 240) [r1, g1, b1] = [0, x, c];
      else if (h < 300) [r1, g1, b1] = [x, 0, c];
      else [r1, g1, b1] = [c, 0, x];
      const a = alphaPart !== undefined ? parseAlpha(alphaPart) : parts[3] ? parseAlpha(parts[3]) : 1;
      return [clampByte((r1 + m) * 255), clampByte((g1 + m) * 255), clampByte((b1 + m) * 255), a];
    }
  }

  // oklch(L C H / a)
  const oklchm = s.match(/^oklch\(([^)]+)\)$/);
  if (oklchm) {
    const [mainPart, alphaPart] = oklchm[1].split("/");
    const parts = mainPart.trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 3) {
      const L = parts[0].endsWith("%") ? parseFloat(parts[0]) / 100 : parseFloat(parts[0]);
      const C = parts[1].endsWith("%") ? (parseFloat(parts[1]) / 100) * 0.4 : parseFloat(parts[1]);
      const H = (parseFloat(parts[2]) * Math.PI) / 180;
      const [r, g, b] = oklabToSrgb(L, C * Math.cos(H), C * Math.sin(H));
      return [r, g, b, parseAlpha(alphaPart)];
    }
  }

  // oklab(L a b / a)
  const oklabm = s.match(/^oklab\(([^)]+)\)$/);
  if (oklabm) {
    const [mainPart, alphaPart] = oklabm[1].split("/");
    const parts = mainPart.trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 3) {
      const L = parts[0].endsWith("%") ? parseFloat(parts[0]) / 100 : parseFloat(parts[0]);
      const [r, g, b] = oklabToSrgb(L, parseFloat(parts[1]), parseFloat(parts[2]));
      return [r, g, b, parseAlpha(alphaPart)];
    }
  }

  // color(display-p3 r g b / a) -> linear Display P3 -> linear sRGB
  const p3m = s.match(/^color\(\s*display-p3\s+([^)]+)\)$/);
  if (p3m) {
    const [mainPart, alphaPart] = p3m[1].split("/");
    const parts = mainPart.trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 3) {
      const toLin = (x: number) => (x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4));
      const rp = toLin(parseFloat(parts[0]));
      const gp = toLin(parseFloat(parts[1]));
      const bp = toLin(parseFloat(parts[2]));
      const rs = 1.2249401 * rp - 0.2249401 * gp;
      const gs = -0.0420569 * rp + 1.0420569 * gp;
      const bs = -0.0196376 * rp - 0.0786361 * gp + 1.0982737 * bp;
      return [linearToSrgbByte(rs), linearToSrgbByte(gs), linearToSrgbByte(bs), parseAlpha(alphaPart)];
    }
  }

  if (input !== fallback) return parseColor(fallback, "#000000");
  return [0, 0, 0, 1];
}

export function isTransparentColor(input: string | null | undefined): boolean {
  if (!input || !input.trim()) return true;
  const [, , , a] = parseColor(input, "transparent");
  return a <= 0.01;
}

export function rgbaToHex(rgba: RGBA): string {
  const hex = `#${rgba[0].toString(16).padStart(2, "0")}${rgba[1].toString(16).padStart(2, "0")}${rgba[2].toString(16).padStart(2, "0")}`;
  if (rgba[3] < 0.995) {
    return `${hex}${clampByte(rgba[3] * 255).toString(16).padStart(2, "0")}`;
  }
  return hex;
}

export function normalizeHex(input: string | null | undefined, fallback: string): string {
  if (!input || isTransparentColor(input)) return fallback;
  return rgbaToHex(parseColor(input, fallback));
}

function blendOver(fg: RGBA, bg: RGBA): [number, number, number] {
  const a = fg[3];
  return [
    clampByte(fg[0] * a + bg[0] * (1 - a)),
    clampByte(fg[1] * a + bg[1] * (1 - a)),
    clampByte(fg[2] * a + bg[2] * (1 - a)),
  ];
}

function relLuminance(rgb: [number, number, number]): number {
  return (
    0.2126 * srgbToLinear(rgb[0]) +
    0.7152 * srgbToLinear(rgb[1]) +
    0.0722 * srgbToLinear(rgb[2])
  );
}

export function wcagContrast(fgStr: string, bgStr: string, backdrop = "#000000"): number {
  const base = parseColor(backdrop, "#000000");
  const rawBg = parseColor(bgStr, backdrop);
  const bgRgb: [number, number, number] = rawBg[3] < 1 ? blendOver(rawBg, base) : [rawBg[0], rawBg[1], rawBg[2]];
  const fg = parseColor(fgStr, "#ffffff");
  const fgRgb: [number, number, number] =
    fg[3] < 1 ? blendOver(fg, [bgRgb[0], bgRgb[1], bgRgb[2], 1]) : [fg[0], fg[1], fg[2]];
  const l1 = relLuminance(fgRgb);
  const l2 = relLuminance(bgRgb);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
}

export function wcagGrade(ratio: number): WcagGrade {
  if (ratio >= 7.0) return "AAA";
  if (ratio >= 4.5) return "AA";
  if (ratio >= 3.0) return "AA-Large";
  return "FAIL";
}

export function rgbToOklch(rgb: [number, number, number]): [number, number, number] {
  const r = srgbToLinear(rgb[0]);
  const g = srgbToLinear(rgb[1]);
  const b = srgbToLinear(rgb[2]);
  const l_ = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m_ = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s_ = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;
  const lc = Math.cbrt(l_);
  const mc = Math.cbrt(m_);
  const sc = Math.cbrt(s_);
  const L = 0.2104542553 * lc + 0.793617785 * mc - 0.0040720468 * sc;
  const a = 1.9779984951 * lc - 2.428592205 * mc + 0.4505937099 * sc;
  const b_ = 0.0259040371 * lc + 0.7827717662 * mc - 0.808675766 * sc;
  const C = Math.hypot(a, b_);
  const H = C > 1e-6 ? ((Math.atan2(b_, a) * 180) / Math.PI + 360) % 360 : 0;
  return [
    Math.round(L * 10000) / 10000,
    Math.round(C * 10000) / 10000,
    Math.round(H * 10) / 10,
  ];
}

export function formatOklch(colorStr: string): string {
  const [r, g, b, a] = parseColor(colorStr);
  const [L, C, H] = rgbToOklch([r, g, b]);
  return a < 0.995
    ? `oklch(${L.toFixed(3)} ${C.toFixed(4)} ${H.toFixed(1)} / ${a.toFixed(2)})`
    : `oklch(${L.toFixed(3)} ${C.toFixed(4)} ${H.toFixed(1)})`;
}

function rgbToLab(rgb: [number, number, number]): [number, number, number] {
  const r = srgbToLinear(rgb[0]);
  const g = srgbToLinear(rgb[1]);
  const b = srgbToLinear(rgb[2]);
  const x = (r * 0.4124564 + g * 0.3575761 + b * 0.1804375) / 0.95047;
  const y = (r * 0.2126729 + g * 0.7151522 + b * 0.072175) / 1.0;
  const z = (r * 0.0193339 + g * 0.119192 + b * 0.9503041) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

export function ciede2000(hex1: string, hex2: string, backdrop = "#000000"): number {
  const base = parseColor(backdrop, "#000000");
  const p1 = parseColor(hex1);
  const p2 = parseColor(hex2);
  const rgb1: [number, number, number] = p1[3] < 1 ? blendOver(p1, base) : [p1[0], p1[1], p1[2]];
  const rgb2: [number, number, number] = p2[3] < 1 ? blendOver(p2, base) : [p2[0], p2[1], p2[2]];
  const [L1, a1, b1] = rgbToLab(rgb1);
  const [L2, a2, b2] = rgbToLab(rgb2);

  const C1 = Math.hypot(a1, b1);
  const C2 = Math.hypot(a2, b2);
  const Cbar = 0.5 * (C1 + C2);
  const G = 0.5 * (1 - Math.sqrt(Math.pow(Cbar, 7) / (Math.pow(Cbar, 7) + Math.pow(25, 7))));
  const a1p = (1 + G) * a1;
  const a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1);
  const C2p = Math.hypot(a2p, b2);

  const deg = (rad: number) => (rad * 180) / Math.PI;
  const rad = (d: number) => (d * Math.PI) / 180;
  const h1p = C1p === 0 ? 0 : (deg(Math.atan2(b1, a1p)) + 360) % 360;
  const h2p = C2p === 0 ? 0 : (deg(Math.atan2(b2, a2p)) + 360) % 360;

  const dLp = L2 - L1;
  const dCp = C2p - C1p;
  let dhp = 0;
  if (C1p * C2p !== 0) {
    if (Math.abs(h2p - h1p) <= 180) dhp = h2p - h1p;
    else if (h2p - h1p > 180) dhp = h2p - h1p - 360;
    else dhp = h2p - h1p + 360;
  }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin(rad(dhp / 2));

  const Lbarp = 0.5 * (L1 + L2);
  const Cbarp = 0.5 * (C1p + C2p);
  let hbarp = h1p + h2p;
  if (C1p * C2p !== 0) {
    if (Math.abs(h1p - h2p) <= 180) hbarp = 0.5 * (h1p + h2p);
    else if (h1p + h2p < 360) hbarp = 0.5 * (h1p + h2p + 360);
    else hbarp = 0.5 * (h1p + h2p - 360);
  }

  const T =
    1 -
    0.17 * Math.cos(rad(hbarp - 30)) +
    0.24 * Math.cos(rad(2 * hbarp)) +
    0.32 * Math.cos(rad(3 * hbarp + 6)) -
    0.2 * Math.cos(rad(4 * hbarp - 63));
  const dTheta = 30 * Math.exp(-Math.pow((hbarp - 275) / 25, 2));
  const RC = 2 * Math.sqrt(Math.pow(Cbarp, 7) / (Math.pow(Cbarp, 7) + Math.pow(25, 7)));
  const SL = 1 + (0.015 * Math.pow(Lbarp - 50, 2)) / Math.sqrt(20 + Math.pow(Lbarp - 50, 2));
  const SC = 1 + 0.045 * Cbarp;
  const SH = 1 + 0.015 * Cbarp * T;
  const RT = -Math.sin(rad(2 * dTheta)) * RC;

  const v =
    Math.pow(dLp / SL, 2) +
    Math.pow(dCp / SC, 2) +
    Math.pow(dHp / SH, 2) +
    RT * (dCp / SC) * (dHp / SH);
  return Math.round(Math.sqrt(Math.max(0, v)) * 100) / 100;
}

export function normalizeDomain(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split("/")[0]
    .split("?")[0]
    .split("#")[0]
    .replace(/[^a-z0-9.-]/g, "");
}

export function isValidPublicDomain(domain: string): boolean {
  if (domain.length < 3 || domain.length > 120) return false;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(domain)) return false; // reject IPv4 literals
  if (domain === "localhost" || domain.endsWith(".local") || domain.endsWith(".internal")) return false;
  return /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$/.test(domain);
}

function slugify(domain: string): string {
  return normalizeDomain(domain).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function roundCssDimension(raw: string | undefined, fallback: string): string {
  if (!raw || typeof raw !== "string") return fallback;
  return raw.replace(/-?\d+\.\d+/g, (m) => {
    const n = parseFloat(m);
    if (!Number.isFinite(n)) return m;
    const r = Math.round(n * 100) / 100;
    return Number.isInteger(r) ? String(r) : String(r);
  });
}

function parseDimensionObj(
  raw: string | undefined,
  fallbackPx = 0,
  emBasePx = 16
): { value: number; unit: "px" | "rem" } {
  if (!raw) return { value: fallbackPx, unit: "px" };
  const m = String(raw).trim().match(/^(-?\d+(?:\.\d+)?)\s*(px|rem|em)?/i);
  if (!m) return { value: fallbackPx, unit: "px" };
  const rawVal = parseFloat(m[1]);
  const rawUnit = m[2]?.toLowerCase();
  if (rawUnit === "em") {
    return { value: Math.round(rawVal * emBasePx * 100) / 100, unit: "px" };
  }
  const val = Math.round(rawVal * 100) / 100;
  const unit = rawUnit === "rem" ? "rem" : "px";
  return { value: val, unit };
}

function toDtcgColor(colorStr: string) {
  const rgba = parseColor(colorStr);
  const obj: {
    colorSpace: "srgb";
    components: [number, number, number];
    alpha?: number;
    hex: string;
  } = {
    colorSpace: "srgb",
    components: [
      Math.round((rgba[0] / 255) * 10000) / 10000,
      Math.round((rgba[1] / 255) * 10000) / 10000,
      Math.round((rgba[2] / 255) * 10000) / 10000,
    ],
    hex: `#${rgba[0].toString(16).padStart(2, "0")}${rgba[1].toString(16).padStart(2, "0")}${rgba[2].toString(16).padStart(2, "0")}`,
  };
  if (rgba[3] < 0.995) {
    obj.alpha = Math.round(rgba[3] * 1000) / 1000;
  }
  return obj;
}

function parseDtcgShadow(raw: string | undefined) {
  if (!raw || raw.trim().toLowerCase() === "none") return null;
  const layers = raw
    .split(/,(?![^(]*\))/)
    .map((s) => s.trim())
    .filter((s) => s && s.toLowerCase() !== "none");
  const parsed = layers
    .map((layer) => {
      const inset = /\binset\b/i.test(layer);
      const withoutInset = layer.replace(/\binset\b/gi, "").trim();
      const colorMatch = withoutInset.match(
        /(rgba?\([^)]+\)|oklch\([^)]+\)|oklab\([^)]+\)|color\([^)]+\)|#[0-9a-f]{3,8})/i
      );
      const colorStr = colorMatch ? colorMatch[1] : "rgba(0,0,0,0.2)";
      const nums = withoutInset
        .replace(colorStr, "")
        .trim()
        .split(/\s+/)
        .filter((t) => /^-?\d/.test(t));
      if (nums.length < 2) return null;
      return {
        color: toDtcgColor(colorStr),
        offsetX: parseDimensionObj(nums[0], 0),
        offsetY: parseDimensionObj(nums[1], 0),
        blur: parseDimensionObj(nums[2] || "0px", 0),
        spread: parseDimensionObj(nums[3] || "0px", 0),
        ...(inset ? { inset: true } : {}),
      };
    })
    .filter(Boolean);
  if (parsed.length === 0) return null;
  return parsed.length === 1 ? parsed[0] : parsed;
}

function formatCssFontStack(primary: string, fallbacks: string[]): string {
  const quoteIfNeeded = (f: string) => {
    const clean = f.replace(/["'\\<>{};]/g, "").trim();
    if (!clean) return "";
    if (CSS_GENERIC_FONTS.has(clean.toLowerCase())) return clean.toLowerCase();
    return `"${clean}"`;
  };
  const seen = new Set<string>();
  const out: string[] = [];
  for (const f of [primary, ...fallbacks]) {
    const q = quoteIfNeeded(f);
    if (q && !seen.has(q.toLowerCase())) {
      seen.add(q.toLowerCase());
      out.push(q);
    }
  }
  return out.join(", ");
}

export function truncateWords(text: string, maxChars: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxChars) return clean;
  const cut = clean.slice(0, maxChars);
  const lastSpace = cut.lastIndexOf(" ");
  const safe = lastSpace > maxChars * 0.5 ? cut.slice(0, lastSpace) : cut;
  return `${safe.replace(/[,;:.\s]+$/, "")}...`;
}

function sanitizeFontFamilyName(name: string): string {
  return name.replace(/[^a-zA-Z0-9 _.-]/g, "").trim();
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extractSafeFontFaces(fontLinks: Record<string, any> | undefined, activeFams: string[]): FontFaceSpec[] {
  if (!fontLinks || typeof fontLinks !== "object") return [];
  const activeSet = new Set(activeFams.map((f) => f.toLowerCase()));
  const entries = Object.entries(fontLinks);

  // ALWAYS prioritize active display/body/mono fonts first so inactive fonts never starve them
  entries.sort(([a], [b]) => {
    const aActive = activeSet.has(a.toLowerCase()) ? 0 : 1;
    const bActive = activeSet.has(b.toLowerCase()) ? 0 : 1;
    return aActive - bActive;
  });

  const out: FontFaceSpec[] = [];
  const seen = new Set<string>();

  for (const [rawFam, meta] of entries) {
    if (!meta || typeof meta !== "object") continue;
    const fam = sanitizeFontFamilyName(rawFam);
    if (!fam) continue;
    const isActive = activeSet.has(fam.toLowerCase());
    if (!isActive && out.length >= 4) continue;

    const faces = Array.isArray(meta.faces) ? meta.faces : [];
    let facesAddedForFamily = 0;

    for (const face of faces) {
      const rawUrl = face?.url;
      if (!rawUrl || typeof rawUrl !== "string") continue;

      let parsedUrl: URL;
      try {
        parsedUrl = new URL(rawUrl);
      } catch {
        continue;
      }
      if (parsedUrl.protocol !== "https:" || !ALLOWED_FONT_HOSTS.has(parsedUrl.hostname)) {
        continue;
      }

      const rawWeight = String(face?.weight ?? "400").trim().toLowerCase();
      let weight: string;
      if (rawWeight === "normal") weight = "400";
      else if (rawWeight === "bold") weight = "700";
      else if (/^\d{1,4}(\s+\d{1,4})?$/.test(rawWeight)) weight = rawWeight;
      else continue;

      const rawStyle = String(face?.style ?? "normal").trim().toLowerCase();
      const style: "normal" | "italic" | "oblique" =
        rawStyle === "italic" ? "italic" : rawStyle === "oblique" ? "oblique" : "normal";

      // Keep variable ranges + key static weights; cap static faces per family
      const isRange = weight.includes(" ");
      if (!isRange && !["300", "400", "500", "600", "700"].includes(weight)) continue;
      if (!isRange && style === "italic" && facesAddedForFamily >= 2) continue;

      const dedupKey = `${fam.toLowerCase()}|${weight}|${style}`;
      if (seen.has(dedupKey)) continue;
      seen.add(dedupKey);

      const pathname = parsedUrl.pathname.toLowerCase();
      const format: FontFaceSpec["format"] = pathname.endsWith(".woff2")
        ? "woff2"
        : pathname.endsWith(".ttf")
          ? "truetype"
          : pathname.endsWith(".otf")
            ? "opentype"
            : "woff";

      const proxyUrl =
        parsedUrl.hostname === "media.brand.dev"
          ? `/api/font-proxy?url=${encodeURIComponent(parsedUrl.toString())}`
          : parsedUrl.toString();

      out.push({
        family: fam,
        url: parsedUrl.toString(),
        proxy_url: proxyUrl,
        format,
        weight,
        style,
      });
      facesAddedForFamily++;
      if (facesAddedForFamily >= 5 || out.length >= 12) break;
    }
    if (out.length >= 12) break;
  }

  return out;
}

// media.brand.dev serves fonts without CORS headers, so cross-origin @font-face rules
// must point at the public font proxy instead of the raw URL.
const PUBLIC_ORIGIN = (process.env.BRANDSKILL_PUBLIC_ORIGIN || "https://brandskill.vercel.app").replace(/\/$/, "");
const BROWSER_DEFAULT_FONTS = /^(times new roman|times|serif|arial|helvetica)$/i;

function publicFontUrl(f: FontFaceSpec): string {
  return f.proxy_url.startsWith("/") ? `${PUBLIC_ORIGIN}${f.proxy_url}` : f.url;
}

function renderFontFaceCss(faces: FontFaceSpec[]): string {
  return faces
    .map(
      (f) =>
        `@font-face {\n  font-family: "${f.family}";\n  src: url("${publicFontUrl(f)}") format("${f.format}");\n  font-weight: ${f.weight};\n  font-style: ${f.style};\n  font-display: swap;\n}`
    )
    .join("\n\n");
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function pickBestLogo(logos: any[] | undefined, mode: "dark" | "light") {
  if (!Array.isArray(logos) || logos.length === 0) {
    return { url: null, mode: null, isSvg: false };
  }
  // Prefer SVG wordmark (`type === "logo"`) matching target background mode
  const scored = logos
    .filter((l) => l && typeof l.url === "string" && l.url.startsWith("https://"))
    .map((l) => {
      let score = 0;
      const isSvg = l.url.toLowerCase().includes(".svg");
      const lMode = l.mode as "light" | "dark" | "has_opaque_background" | undefined;
      if (l.type === "logo") score += 40;
      if (isSvg) score += 15;
      // Context.dev logo.mode === "dark" means designed FOR dark mode (light ink); "light" means designed FOR light mode (dark ink)
      if (lMode === mode) score += 30;
      else if (lMode === "has_opaque_background") score += 10;
      return { url: l.url as string, mode: lMode || null, isSvg, score };
    })
    .sort((a, b) => b.score - a.score);

  return scored[0] || { url: null, mode: null, isSvg: false };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function compileBrandSkill(
  rawDomain: string,
  brandPayload: Record<string, any>,
  styleguidePayload: Record<string, any>,
  opts: {
    requestedMode?: "auto" | "dark" | "light";
    extractLatencySec?: number;
  } = {}
): CompiledBundle {
  const domain = normalizeDomain(rawDomain);
  const slug = slugify(domain);
  const requestedMode = opts.requestedMode || "auto";
  const extractLatencySec = Math.round((opts.extractLatencySec ?? 0) * 100) / 100;

  const brand = brandPayload?.brand || {};
  const sg = styleguidePayload?.styleguide || {};
  const returnedMode: "dark" | "light" = sg.mode === "light" ? "light" : "dark";
  const modeEnforcedBySite = requestedMode !== "auto" && requestedMode !== returnedMode;
  const title: string = brand.title || slug.charAt(0).toUpperCase() + slug.slice(1);

  const sgColors = sg.colors || {};
  const bgHex = normalizeHex(sgColors.background, returnedMode === "dark" ? "#08090a" : "#ffffff");
  const rawTextHex = normalizeHex(sgColors.text, returnedMode === "dark" ? "#f7f8f8" : "#111111");
  const brandColors: Array<{ hex?: string; name?: string; source?: string }> = Array.isArray(brand.colors)
    ? brand.colors
    : [];
  const accentHex = normalizeHex(
    sgColors.accent || brandColors[0]?.hex,
    returnedMode === "dark" ? "#7170ff" : "#2563eb"
  );

  const comps = sg.components || {};
  const btnP = comps.button?.primary || {};
  const btnS = comps.button?.secondary || {};
  const card = comps.card || {};
  const rawSpacing: Record<string, string> = pick(sg, "elementSpacing", "element_spacing") || {};
  const spacing: Record<string, string> = {
    xs: roundCssDimension(rawSpacing.xs, "8px"),
    sm: roundCssDimension(rawSpacing.sm, "16px"),
    md: roundCssDimension(rawSpacing.md, "24px"),
    lg: roundCssDimension(rawSpacing.lg, "48px"),
    xl: roundCssDimension(rawSpacing.xl, "72px"),
  };
  const shadows: Record<string, string> = sg.shadows || {};
  const typo = sg.typography || {};
  const h1 = typo.headings?.h1 || {};
  const h2 = typo.headings?.h2 || {};
  const h3 = typo.headings?.h3 || {};
  const bodyP = typo.p || {};

  // OKLCH Chroma & Contrast Ink Sanitizer
  let textHex = rawTextHex;
  let inkSanitized = false;
  let inkSanitizeReason: string | null = null;
  const rawInkRgb = parseColor(rawTextHex);
  const bgRgb = parseColor(bgHex);
  const [, rawInkC] = rgbToOklch([rawInkRgb[0], rawInkRgb[1], rawInkRgb[2]]);
  const [bgL, bgC] = rgbToOklch([bgRgb[0], bgRgb[1], bgRgb[2]]);
  const rawInkContrast = wcagContrast(rawTextHex, bgHex);

  if (rawInkC > 0.14 || rawInkContrast < 4.5) {
    inkSanitizeReason =
      rawInkC > 0.14
        ? `High-chroma link ink (OKLCH C=${rawInkC.toFixed(2)} > 0.14)`
        : `Low contrast (${rawInkContrast}:1 < 4.5:1)`;
    const cardInk = pick<string>(card, "textColor", "text_color");
    if (
      cardInk &&
      !isTransparentColor(cardInk) &&
      rgbToOklch(parseColor(cardInk).slice(0, 3) as [number, number, number])[1] <= 0.1 &&
      wcagContrast(cardInk, bgHex) >= 7.0
    ) {
      textHex = normalizeHex(cardInk, textHex);
      inkSanitized = true;
    } else {
      const neutralBrand = brandColors.find((c) => {
        if (!c.hex) return false;
        const p = parseColor(c.hex);
        return rgbToOklch([p[0], p[1], p[2]])[1] <= 0.08 && wcagContrast(c.hex, bgHex) >= 7.0;
      });
      textHex = neutralBrand?.hex ? normalizeHex(neutralBrand.hex, "#0a2540") : bgL > 0.5 ? "#0a2540" : "#f5f5f7";
      inkSanitized = true;
    }
  }

  const rawCardBg = pick<string>(card, "backgroundColor", "background_color");
  const surfaceHex = !isTransparentColor(rawCardBg) ? normalizeHex(rawCardBg, bgHex) : bgHex;

  const rawBorder = pick<string>(card, "borderColor", "border_color");
  const borderHex = !isTransparentColor(rawBorder)
    ? rawBorder!
    : returnedMode === "dark"
      ? "rgba(255, 255, 255, 0.14)"
      : "rgba(0, 0, 0, 0.12)";

  const rawBtnBg = pick<string>(btnP, "backgroundColor", "background_color");
  const btnBg = !isTransparentColor(rawBtnBg) ? normalizeHex(rawBtnBg, accentHex) : accentHex;

  const rawBtnFg = pick<string>(btnP, "color");
  const fallbackBtnFg =
    wcagContrast("#ffffff", btnBg) >= wcagContrast("#08090a", btnBg) ? "#ffffff" : "#08090a";
  const candidateBtnFg = !isTransparentColor(rawBtnFg) ? normalizeHex(rawBtnFg, fallbackBtnFg) : fallbackBtnFg;
  const btnFg = wcagContrast(candidateBtnFg, btnBg) >= 4.5 ? candidateBtnFg : fallbackBtnFg;

  // Contrast-safe accent for small text pills/labels on canvas/surface
  const accentTextSafe =
    wcagContrast(accentHex, surfaceHex, bgHex) >= 4.5 && wcagContrast(accentHex, bgHex) >= 4.5
      ? accentHex
      : textHex;

  // Typography (handles both camelCase JS SDK and snake_case Python SDK)
  const displayFont = sanitizeFontFamilyName(
    pick<string>(h1, "fontFamily", "font_family") ||
      pick<string>(bodyP, "fontFamily", "font_family") ||
      "Inter"
  );
  const bodyFont = sanitizeFontFamilyName(
    pick<string>(bodyP, "fontFamily", "font_family") || displayFont
  );
  const fontLinks = pick<Record<string, unknown>>(sg, "fontLinks", "font_links") || {};
  const monoCandidate = Object.keys(fontLinks).find((f) => /mono|code/i.test(f));
  const monoFont = monoCandidate ? sanitizeFontFamilyName(monoCandidate) : "ui-monospace";

  const fontFaces = extractSafeFontFaces(fontLinks, [displayFont, bodyFont, monoFont]);
  const fontFaceCss = renderFontFaceCss(fontFaces);
  const displayFontLoaded = fontFaces.some((f) => f.family.toLowerCase() === displayFont.toLowerCase());

  const h1Spec = {
    size: roundCssDimension(pick<string>(h1, "fontSize", "font_size"), "48px"),
    weight: Math.round(Number(pick(h1, "fontWeight", "font_weight") ?? 500)),
    line_height: roundCssDimension(pick<string>(h1, "lineHeight", "line_height"), "56px"),
    letter_spacing: roundCssDimension(pick<string>(h1, "letterSpacing", "letter_spacing"), "-0.02em"),
  };
  const bodySpec = {
    size: roundCssDimension(pick<string>(bodyP, "fontSize", "font_size"), "16px"),
    weight: Math.round(Number(pick(bodyP, "fontWeight", "font_weight") ?? 400)),
    line_height: roundCssDimension(pick<string>(bodyP, "lineHeight", "line_height"), "24px"),
    letter_spacing: roundCssDimension(pick<string>(bodyP, "letterSpacing", "letter_spacing"), "0px"),
  };

  const btnRadius = roundCssDimension(pick<string>(btnP, "borderRadius", "border_radius"), "8px");
  const btnPadding = roundCssDimension(pick<string>(btnP, "padding"), "10px 18px");
  const btnShadow = pick<string>(btnP, "boxShadow", "box_shadow") || "none";
  const cardRadius = roundCssDimension(pick<string>(card, "borderRadius", "border_radius"), "8px");
  const cardPadding = roundCssDimension(pick<string>(card, "padding"), "16px");
  const cardShadow = pick<string>(card, "boxShadow", "box_shadow") || "none";

  // Token coverage audit (honest count of what Context.dev actually extracted vs fallback)
  const coverageChecks: Array<[string, boolean]> = [
    ["colors", Boolean(sgColors.background && sgColors.text)],
    ["accent", Boolean(sgColors.accent || brandColors[0]?.hex)],
    ["typography_h1", Boolean(pick(h1, "fontFamily", "font_family") && pick(h1, "fontSize", "font_size"))],
    ["typography_body", Boolean(pick(bodyP, "fontFamily", "font_family") && pick(bodyP, "fontSize", "font_size"))],
    ["button_primary", Boolean(pick(btnP, "borderRadius", "border_radius") && pick(btnP, "backgroundColor", "background_color"))],
    ["card", Boolean(pick(card, "borderRadius", "border_radius"))],
    ["spacing", Object.keys(rawSpacing).length >= 3],
    ["display_font_file", displayFontLoaded],
  ];
  const extractedCount = coverageChecks.filter(([, ok]) => ok).length;
  const missingCoverage = coverageChecks.filter(([, ok]) => !ok).map(([k]) => k);

  // Derive concise, accurate negative anti-slop guardrails
  const antiSlop: string[] = [];
  if (bgL < 0.25) {
    antiSlop.push(
      `NEVER switch to a light canvas or generic Tailwind slate-900 (#0f172a); anchor strictly to ${bgHex} (OKLCH L=${bgL.toFixed(2)}, C=${bgC.toFixed(4)}).`
    );
  } else if (bgL > 0.85) {
    antiSlop.push(
      `NEVER force an unsolicited dark-mode neon theme; preserve the native light canvas ${bgHex} (OKLCH L=${bgL.toFixed(2)}).`
    );
  }

  const noneShadows = ["md", "lg", "xl"].filter(
    (k) => !shadows[k] || String(shadows[k]).toLowerCase() === "none"
  );
  if (noneShadows.length >= 2) {
    const innerNote =
      shadows.inner && shadows.inner.toLowerCase() !== "none" && shadows.inner.length <= 80
        ? ` and subtle inner hairline (${shadows.inner})`
        : "";
    antiSlop.push(
      `NEVER apply blurry drop shadows (shadow-lg / shadow-xl); ${noneShadows.join(", ")} are explicitly none — separate layers with 1px ${borderHex} borders${innerNote}.`
    );
  }

  const btnRadNum = parseFloat(btnRadius);
  if (btnRadNum >= 999) {
    antiSlop.push("NEVER use boxy 6px/8px default buttons for primary CTAs — primary buttons are full pills (9999px).");
  } else if (Number.isFinite(btnRadNum) && btnRadNum <= 6) {
    antiSlop.push(`NEVER use bubbly rounded-full or rounded-2xl AI-slop buttons — primary CTAs use crisp ${btnRadius} geometry.`);
  }

  if (ciede2000(btnBg, accentHex, bgHex) > 15) {
    antiSlop.push(
      `NEVER flood primary CTA buttons with brand accent (${accentHex}) — primary CTAs use ${btnBg} with ${btnFg} ink; reserve ${accentHex} strictly for focused highlights.`
    );
  }

  if (h1Spec.letter_spacing.startsWith("-") && h1Spec.letter_spacing !== "-0px") {
    antiSlop.push(
      `NEVER render display headings at default 0px tracking or generic bold 700 — H1 uses weight ${h1Spec.weight} and tight tracking (${h1Spec.letter_spacing}).`
    );
  }

  // Accurate OKLCH purple/violet vs blue classification (blue is ~240-270 deg; violet/purple is 275-325 deg with chroma >= 0.06)
  const accRgb = parseColor(accentHex);
  const [, accC, accH] = rgbToOklch([accRgb[0], accRgb[1], accRgb[2]]);
  if (accC >= 0.06 && accH >= 275 && accH <= 325) {
    antiSlop.push(
      `Keep the violet/purple brand accent pinned strictly to exact ${accentHex} — never substitute generic Tailwind indigo-500 (#6366f1) or neon gradients.`
    );
  } else {
    antiSlop.push(
      `NEVER introduce generic purple/indigo gradients (from-indigo-500 to-purple-600) or glowing orbs — anchor accents to ${accentHex}.`
    );
  }

  // WCAG 2.1 SC 1.4.3 Contrast Verification
  const wcagPairs: WcagPair[] = [
    { pair: "Ink on Canvas", fg: textHex, bg: bgHex },
    { pair: "Ink on Card Surface", fg: textHex, bg: surfaceHex },
    { pair: "CTA Ink on CTA Bg", fg: btnFg, bg: btnBg },
    { pair: "Accent on Canvas", fg: accentHex, bg: bgHex },
  ].map((p) => {
    const ratio = wcagContrast(p.fg, p.bg, bgHex);
    return {
      ...p,
      ratio,
      grade: wcagGrade(ratio),
      wcag_aa: ratio >= 4.5,
      wcag_aa_large: ratio >= 3.0,
      wcag_aaa: ratio >= 7.0,
    };
  });

  // Polarity-matched CIEDE2000 drift against generic Tailwind baseline (fair, honest, zero polarity inflation)
  const baseline = returnedMode === "light" ? GENERIC_LIGHT_BASELINE : GENERIC_DARK_BASELINE;
  const baselineDeltaE: Record<string, number> = {
    canvas: ciede2000(baseline.canvas, bgHex, bgHex),
    surface: ciede2000(baseline.surface, surfaceHex, bgHex),
    ink: ciede2000(baseline.ink, textHex, bgHex),
    accent: ciede2000(baseline.accent, accentHex, bgHex),
    cta_bg: ciede2000(baseline.cta_bg, btnBg, bgHex),
  };
  const baselineMeanDeltaE =
    Math.round(
      (Object.values(baselineDeltaE).reduce((a, b) => a + b, 0) / Object.values(baselineDeltaE).length) * 100
    ) / 100;

  const logoChoice = pickBestLogo(brand.logos, returnedMode);
  const cleanDescription = truncateWords(String(brand.description || ""), 220);

  // 1. Strict W3C Design Tokens Format Module 2025.10 IR
  const dtcgShadows: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(shadows)) {
    const parsed = parseDtcgShadow(v);
    if (parsed) dtcgShadows[k] = { $type: "shadow", $value: parsed };
  }

  const h1Fallbacks = pick<string[]>(h1, "fontFallbacks", "font_fallbacks") || [displayFont, "sans-serif"];
  const bodyFallbacks = pick<string[]>(bodyP, "fontFallbacks", "font_fallbacks") || [bodyFont, "sans-serif"];

  const makeDtcgTypo = (node: Record<string, unknown>, fallbackSize: string, fallbackWeight: number) => {
    const fs = parseDimensionObj(pick<string>(node, "fontSize", "font_size"), parseFloat(fallbackSize));
    const lhRaw = pick<string>(node, "lineHeight", "line_height");
    let lhRatio = 1.4;
    if (lhRaw) {
      const m = String(lhRaw).match(/^([\d.]+)(px)?/i);
      if (m) {
        lhRatio = m[2] ? Math.round((parseFloat(m[1]) / Math.max(1, fs.value)) * 100) / 100 : parseFloat(m[1]);
      }
    }
    return {
      $type: "typography",
      $value: {
        fontFamily: [sanitizeFontFamilyName(pick<string>(node, "fontFamily", "font_family") || displayFont)],
        fontSize: fs,
        fontWeight: Math.round(Number(pick(node, "fontWeight", "font_weight") ?? fallbackWeight)),
        lineHeight: lhRatio,
        letterSpacing: parseDimensionObj(
          pick<string>(node, "letterSpacing", "letter_spacing"),
          0,
          fs.unit === "rem" ? fs.value * 16 : fs.value
        ),
      },
    };
  };

  const dtcg = {
    $extensions: {
      "dev.context.brandskill": {
        spec: "W3C Design Tokens Format Module 2025.10",
        brand: title,
        domain,
        mode: returnedMode,
        extractor: "context.dev (brand.retrieve + web.extractStyleguide)",
        compiler: "BrandSkill v2.0",
      },
    },
    color: {
      primitive: Object.fromEntries(
        brandColors
          .slice(0, 6)
          .filter((c) => c.hex && !isTransparentColor(c.hex))
          .map((c, i) => [
            `brand-${i + 1}`,
            {
              $type: "color",
              $value: toDtcgColor(c.hex!),
              $extensions: {
                "dev.context.brandskill": {
                  oklch: formatOklch(c.hex!),
                  name: c.name || null,
                  source: c.source || null,
                },
              },
            },
          ])
      ),
      semantic: {
        canvas: { $type: "color", $value: toDtcgColor(bgHex), $extensions: { "dev.context.brandskill": { oklch: formatOklch(bgHex) } } },
        surface: { $type: "color", $value: toDtcgColor(surfaceHex), $extensions: { "dev.context.brandskill": { oklch: formatOklch(surfaceHex) } } },
        ink: { $type: "color", $value: toDtcgColor(textHex), $extensions: { "dev.context.brandskill": { oklch: formatOklch(textHex) } } },
        accent: { $type: "color", $value: toDtcgColor(accentHex), $extensions: { "dev.context.brandskill": { oklch: formatOklch(accentHex) } } },
        border: { $type: "color", $value: toDtcgColor(borderHex) },
        "cta-bg": { $type: "color", $value: toDtcgColor(btnBg), $extensions: { "dev.context.brandskill": { oklch: formatOklch(btnBg) } } },
        "cta-ink": { $type: "color", $value: toDtcgColor(btnFg), $extensions: { "dev.context.brandskill": { oklch: formatOklch(btnFg) } } },
      },
    },
    typography: {
      family: {
        display: { $type: "fontFamily", $value: h1Fallbacks },
        body: { $type: "fontFamily", $value: bodyFallbacks },
        mono: { $type: "fontFamily", $value: monoFont === "ui-monospace" ? ["ui-monospace", "monospace"] : [monoFont, "ui-monospace", "monospace"] },
      },
      scale: {
        h1: makeDtcgTypo(h1, "48px", 500),
        ...(Object.keys(h2).length ? { h2: makeDtcgTypo(h2, "36px", 500) } : {}),
        ...(Object.keys(h3).length ? { h3: makeDtcgTypo(h3, "24px", 500) } : {}),
        body: makeDtcgTypo(bodyP, "16px", 400),
      },
    },
    spacing: Object.fromEntries(
      Object.entries(spacing).map(([k, v]) => [k, { $type: "dimension", $value: parseDimensionObj(v, 16) }])
    ),
    radius: {
      card: { $type: "dimension", $value: parseDimensionObj(cardRadius, 8) },
      button: { $type: "dimension", $value: parseDimensionObj(btnRadius, 8) },
    },
    ...(Object.keys(dtcgShadows).length ? { shadow: dtcgShadows } : {}),
  };

  // 2. tokens.css
  const displayStack = formatCssFontStack(displayFont, ["system-ui", "sans-serif"]);
  const bodyStack = formatCssFontStack(bodyFont, ["system-ui", "sans-serif"]);
  const monoStack = formatCssFontStack(monoFont, ["ui-monospace", "monospace"]);

  const tokensCss = `/* Compiled by BrandSkill v2.0 from Context.dev (${domain} · ${returnedMode} mode) */
${fontFaceCss ? `${fontFaceCss}\n\n` : ""}:root {
  --brand-canvas: ${bgHex};
  --brand-surface: ${surfaceHex};
  --brand-ink: ${textHex};
  --brand-accent: ${accentHex};
  --brand-border: ${borderHex};
  --brand-cta-bg: ${btnBg};
  --brand-cta-ink: ${btnFg};

  /* CSS Color 4 OKLCH equivalents */
  --brand-canvas-oklch: ${formatOklch(bgHex)};
  --brand-surface-oklch: ${formatOklch(surfaceHex)};
  --brand-ink-oklch: ${formatOklch(textHex)};
  --brand-accent-oklch: ${formatOklch(accentHex)};

  /* Typography */
  --font-display: ${displayStack};
  --font-body: ${bodyStack};
  --font-mono: ${monoStack};

  /* Radii & Spacing */
  --radius-card: ${cardRadius};
  --radius-button: ${btnRadius};
  --space-xs: ${spacing.xs};
  --space-sm: ${spacing.sm};
  --space-md: ${spacing.md};
  --space-lg: ${spacing.lg};
  --space-xl: ${spacing.xl};

  /* Elevation */
  --shadow-inner: ${shadows.inner || "none"};
  --shadow-sm: ${shadows.sm || "none"};
  --shadow-md: ${shadows.md || "none"};
  --shadow-card: ${cardShadow};
  --shadow-cta: ${btnShadow};
}
`;

  // 3. Tailwind CSS v4 @theme
  const tailwindCss = `@import "tailwindcss";

@theme {
  --color-canvas: ${bgHex};
  --color-surface: ${surfaceHex};
  --color-ink: ${textHex};
  --color-accent: ${accentHex};
  --color-cta: ${btnBg};
  --color-cta-ink: ${btnFg};

  --font-display: ${displayStack};
  --font-sans: ${bodyStack};
  --font-mono: ${monoStack};

  --radius-card: ${cardRadius};
  --radius-button: ${btnRadius};
}
`;

  // 4. DESIGN.md
  const wcagTable = wcagPairs
    .map((p) => `| ${p.pair} | \`${p.fg}\` on \`${p.bg}\` | **${p.ratio}:1** | **${p.grade}** |`)
    .join("\n");

  const designMd = `# ${title} — Computed Design System Specification (\`${domain}\`)

> Extracted live via **Context.dev** (\`brand.retrieve\` + \`web.extractStyleguide\`, mode: \`${returnedMode}\`) and compiled to W3C DTCG 2025.10 + CSS Color 4 OKLCH.

## 1. Brand Identity
- **Brand:** ${title} (\`${domain}\`)
- **Summary:** ${cleanDescription || "N/A"}
- **Primary Logo:** ${logoChoice.url || "N/A"}

## 2. Semantic Color Tokens (Hex + CSS Color 4 OKLCH)
| Role | Hex / Value | OKLCH |
|---|---|---|
| Canvas (\`--brand-canvas\`) | \`${bgHex}\` | \`${formatOklch(bgHex)}\` |
| Surface (\`--brand-surface\`) | \`${surfaceHex}\` | \`${formatOklch(surfaceHex)}\` |
| Primary Ink (\`--brand-ink\`) | \`${textHex}\` | \`${formatOklch(textHex)}\` |
| Brand Accent (\`--brand-accent\`) | \`${accentHex}\` | \`${formatOklch(accentHex)}\` |
| Primary CTA (\`--brand-cta-bg\`) | \`${btnBg}\` | \`${formatOklch(btnBg)}\` |
| Primary CTA Ink (\`--brand-cta-ink\`) | \`${btnFg}\` | \`${formatOklch(btnFg)}\` |
| Hairline Border (\`--brand-border\`) | \`${borderHex}\` | — |

## 3. WCAG 2.1 Contrast Verification (SC 1.4.3)
| Pair | Tokens | Ratio | Grade |
|---|---|---:|---|
${wcagTable}

## 4. Computed Typography & Component Geometry
- **Display Font:** \`${displayFont}\` (${displayFontLoaded ? "font file extracted" : "fallback stack"})
- **Body Font:** \`${bodyFont}\` | **Mono Font:** \`${monoFont}\`
- **H1:** \`${h1Spec.size}\` / weight \`${h1Spec.weight}\` / line-height \`${h1Spec.line_height}\` / tracking \`${h1Spec.letter_spacing}\`
- **Body:** \`${bodySpec.size}\` / weight \`${bodySpec.weight}\` / line-height \`${bodySpec.line_height}\`
- **Primary CTA:** radius \`${btnRadius}\`, padding \`${btnPadding}\`, shadow \`${btnShadow}\`
- **Secondary CTA:** bg \`${pick<string>(btnS, "backgroundColor", "background_color") || "transparent"}\`, radius \`${roundCssDimension(pick<string>(btnS, "borderRadius", "border_radius"), btnRadius)}\`
- **Card:** radius \`${cardRadius}\`, padding \`${cardPadding}\`, border \`1px solid ${borderHex}\`, shadow \`${cardShadow}\`
- **Spacing Scale:** \`xs=${spacing.xs}\`, \`sm=${spacing.sm}\`, \`md=${spacing.md}\`, \`lg=${spacing.lg}\`, \`xl=${spacing.xl}\`
`;

  // 5. SKILL.md (agentskills.io)
  const fontUnverified = BROWSER_DEFAULT_FONTS.test(displayFont);
  const h1LineRatio = (() => {
    const r = parseFloat(h1Spec.line_height) / parseFloat(h1Spec.size);
    return Number.isFinite(r) && r > 0.8 && r < 2 ? Math.round(r * 100) / 100 : 1.1;
  })();
  const allowedColours = Array.from(
    new Set(
      [bgHex, surfaceHex, textHex, accentHex, btnBg, btnFg, ...brandColors.map((c) => (c.hex ? normalizeHex(c.hex, "") : ""))]
        .filter((h) => /^#[0-9a-f]{6,8}$/i.test(h))
        .map((h) => h.toLowerCase())
    )
  ).slice(0, 10);
  const accentIsCta = btnBg.toLowerCase() === accentHex.toLowerCase();
  const pasteCss = `${fontFaceCss ? `${fontFaceCss}\n\n` : ""}:root {
  --brand-canvas: ${bgHex};
  --brand-surface: ${surfaceHex};
  --brand-ink: ${textHex};
  --brand-accent: ${accentHex};
  --brand-accent-text: ${accentTextSafe};
  --brand-border: ${borderHex};
  --brand-cta-bg: ${btnBg};
  --brand-cta-ink: ${btnFg};
  --font-display: ${fontUnverified ? 'system-ui, -apple-system, "Segoe UI", sans-serif' : displayStack};
  --font-body: ${BROWSER_DEFAULT_FONTS.test(bodyFont) ? 'system-ui, -apple-system, "Segoe UI", sans-serif' : bodyStack};
  --font-mono: ${monoStack};
  --radius-button: ${btnRadius};
  --radius-card: ${cardRadius};
  --space-xs: ${spacing.xs}; --space-sm: ${spacing.sm}; --space-md: ${spacing.md}; --space-lg: ${spacing.lg}; --space-xl: ${spacing.xl};
}
html, body { background: var(--brand-canvas); color: var(--brand-ink); }
body { font-family: var(--font-body); font-size: ${bodySpec.size}; font-weight: ${bodySpec.weight}; line-height: ${bodySpec.line_height}; letter-spacing: ${bodySpec.letter_spacing}; }
h1, h2, h3 { font-family: var(--font-display); font-weight: ${h1Spec.weight}; letter-spacing: ${h1Spec.letter_spacing}; }
h1 { font-size: clamp(32px, 5vw, ${h1Spec.size}); line-height: ${h1LineRatio}; }
a { color: var(--brand-accent-text); }
.btn-primary { background: var(--brand-cta-bg); color: var(--brand-cta-ink); border: 0; border-radius: var(--radius-button); padding: ${btnPadding}; box-shadow: ${btnShadow}; font: inherit; font-weight: 500; }
.btn-secondary { background: transparent; color: var(--brand-ink); border: 1px solid var(--brand-border); border-radius: var(--radius-button); padding: ${btnPadding}; font: inherit; }
.card { background: var(--brand-surface); border: 1px solid var(--brand-border); border-radius: var(--radius-card); padding: ${cardPadding}; box-shadow: ${cardShadow}; }`;

  const skillMd = `---
name: ${slug}-design-system
description: Build UI that looks like ${title} (${domain}). Use for any page, component or mockup in the ${title} brand. Ships paste-ready CSS with working brand fonts, colour roles, component recipes and a finish checklist, measured live via Context.dev.
---

# ${title} brand skill (\`${domain}\` · ${returnedMode} mode)

Work in this order: paste section 1 into the page, build with the roles in sections 2 and 3, then run the checklist in section 5 before you finish.

## 1. Paste this first
Put this CSS at the top of the page's stylesheet. The font URLs are CORS-enabled, so the real brand fonts load on any site. Use the \`.btn-primary\`, \`.btn-secondary\` and \`.card\` classes instead of inventing new component styles.

\`\`\`css
${pasteCss}
\`\`\`

## 2. Colour roles
- **Canvas** \`${bgHex}\` fills the page. This is a ${returnedMode} brand: do not switch to ${returnedMode === "dark" ? "a light" : "a dark"} theme.
- **Surface** \`${surfaceHex}\` is for cards and panels, separated by \`1px solid ${borderHex}\` borders.
- **Ink** \`${textHex}\` is for all text. For secondary text, lower the opacity of ink; do not introduce a new grey.
- **Accent** \`${accentHex}\` is a highlight, not a fill: links, focus rings, small labels${accentIsCta ? ", and the primary button" : ""}. Never use it for section backgrounds, large panels or gradients.
- **Primary button** \`${btnBg}\` with \`${btnFg}\` text. Use one primary button per screen; everything else is \`.btn-secondary\`.
- **Allowed colours:** ${allowedColours.map((h) => `\`${h}\``).join(", ")}. Any other hue is off-brand.

## 3. Type, shape and space
- **Display:** ${fontUnverified ? `not verified (the site reported the browser default \`${displayFont}\`, so extraction failed). Use the neutral stack in section 1 and never use Times or another serif unless the brand clearly does.` : `\`${displayFont}\`, H1 up to \`${h1Spec.size}\`, weight \`${h1Spec.weight}\`, tracking \`${h1Spec.letter_spacing}\`.`}
- **Body:** \`${bodyFont}\` at \`${bodySpec.size}\` / \`${bodySpec.line_height}\`, weight \`${bodySpec.weight}\`.
- **Radius:** buttons \`${btnRadius}\`, cards \`${cardRadius}\`. Do not use other radii.
- **Spacing scale:** ${spacing.xs}, ${spacing.sm}, ${spacing.md}, ${spacing.lg}, ${spacing.xl}. Section padding uses the two largest steps.
- **Elevation:** card shadow \`${cardShadow}\`. ${shadows.lg && shadows.lg !== "none" ? "" : "No large blurred shadows."}

## 4. Never
${antiSlop.map((r) => `- ${r}`).join("\n")}
- Never use emoji as icons, stock gradient meshes, or glassmorphism unless the brand already does.

## 5. Check before you finish
- [ ] The section 1 CSS is in the page, and the H1's computed font-family starts with the display font.
- [ ] The page background is \`${bgHex}\` and the text is \`${textHex}\`.
- [ ] Every colour in your CSS is in the allowed list in section 2.
- [ ] Buttons are \`${btnRadius}\` and cards are \`${cardRadius}\`.
- [ ] The accent appears only in the roles listed in section 2.
`;

  const skillMdV1 = `---
name: ${slug}-design-system
description: Build ${title} (${domain}) UI components grounded in live computed tokens, typography, and negative anti-slop guardrails extracted via Context.dev.
---

# ${title} UI Design System Skill (\`${domain}\` · \`${returnedMode}\` mode)

Constrain every visual decision to the verified tokens below.

## 1. Closed Token Vocabulary
- **Canvas:** \`${bgHex}\` (\`${formatOklch(bgHex)}\`)
- **Surface / Card:** \`${surfaceHex}\` (\`${formatOklch(surfaceHex)}\`) with border \`1px solid ${borderHex}\`
- **Primary Ink:** \`${textHex}\` (WCAG **${wcagPairs[0].ratio}:1 ${wcagPairs[0].grade}** on canvas)
- **Brand Accent:** \`${accentHex}\` (\`${formatOklch(accentHex)}\`)
- **Primary CTA:** bg \`${btnBg}\`, ink \`${btnFg}\` (WCAG **${wcagPairs[2].ratio}:1 ${wcagPairs[2].grade}**), radius \`${btnRadius}\`, padding \`${btnPadding}\`
- **Card Geometry:** radius \`${cardRadius}\`, padding \`${cardPadding}\`, shadow \`${cardShadow}\`

## 2. Typography Lock
- **Display:** \`${displayStack}\` — H1 \`${h1Spec.size}\` / weight \`${h1Spec.weight}\` / line-height \`${h1Spec.line_height}\` / tracking \`${h1Spec.letter_spacing}\`
- **Body:** \`${bodyStack}\` — \`${bodySpec.size}\` / weight \`${bodySpec.weight}\` / line-height \`${bodySpec.line_height}\`
- **Spacing Rhythm:** \`xs=${spacing.xs}\`, \`sm=${spacing.sm}\`, \`md=${spacing.md}\`, \`lg=${spacing.lg}\`, \`xl=${spacing.xl}\`

## 3. Hard Negative Constraints (Anti-Slop Guardrails)
${antiSlop.map((r) => `- ${r}`).join("\n")}

## 4. Bundled Machine-Readable Assets
- Load \`tokens.css\` (${fontFaces.length > 0 ? `${fontFaces.length} extracted @font-face rule(s)` : "CSS custom properties"}) or \`tailwind-theme.css\` (\`@theme\`) first.
- Use \`tokens.dtcg.json\` (W3C DTCG 2025.10) for programmatic tooling and \`DESIGN.md\` for full contrast specs.
`;
  void skillMdV1;

  // Honest size & compression metrics against raw Context.dev JSON payload
  const enc = new TextEncoder();
  const dtcgStr = JSON.stringify(dtcg, null, 2);
  const rawContextJsonBytes =
    enc.encode(JSON.stringify(brandPayload || {})).length +
    enc.encode(JSON.stringify(styleguidePayload || {})).length;
  const skillBytes = enc.encode(skillMd).length;
  const fullBundleBytes =
    skillBytes +
    enc.encode(designMd).length +
    enc.encode(dtcgStr).length +
    enc.encode(tokensCss).length +
    enc.encode(tailwindCss).length;

  const rawContextJsonTokens = Math.max(1, Math.round(rawContextJsonBytes / 4));
  const skillTokens = Math.max(1, Math.round(skillBytes / 4));
  const fullBundleTokens = Math.max(1, Math.round(fullBundleBytes / 4));
  const jsonToSkillComp =
    rawContextJsonBytes > skillBytes
      ? Math.round((1 - skillBytes / rawContextJsonBytes) * 1000) / 10
      : 0;

  return {
    audit: {
      domain,
      title,
      mode: returnedMode,
      requested_mode: requestedMode,
      mode_enforced_by_site: modeEnforcedBySite,
      logo_url: logoChoice.url,
      logo_mode: logoChoice.mode,
      logo_is_svg: logoChoice.isSvg,
      slogan: String(brand.slogan || ""),
      description: cleanDescription,
      extract_latency_sec: extractLatencySec,
      colors: {
        canvas: bgHex,
        canvas_oklch: formatOklch(bgHex),
        surface: surfaceHex,
        surface_oklch: formatOklch(surfaceHex),
        ink: textHex,
        ink_oklch: formatOklch(textHex),
        raw_ink: rawTextHex,
        ink_sanitized: inkSanitized,
        ink_sanitize_reason: inkSanitizeReason,
        accent: accentHex,
        accent_oklch: formatOklch(accentHex),
        accent_text_safe: accentTextSafe,
        border: borderHex,
        cta_bg: btnBg,
        cta_bg_oklch: formatOklch(btnBg),
        cta_ink: btnFg,
        cta_ink_oklch: formatOklch(btnFg),
        palette: brandColors
          .slice(0, 6)
          .filter((c) => c.hex && !isTransparentColor(c.hex))
          .map((c) => ({ hex: normalizeHex(c.hex!, "#000000"), name: c.name, oklch: formatOklch(c.hex!) })),
      },
      typography: {
        display_font: displayFont,
        body_font: bodyFont,
        mono_font: monoFont,
        display_font_loaded: displayFontLoaded,
        emitted_font_faces: fontFaces.length,
        h1: h1Spec,
        body: bodySpec,
      },
      geometry: {
        button_radius: btnRadius,
        button_padding: btnPadding,
        button_shadow: btnShadow,
        card_radius: cardRadius,
        card_padding: cardPadding,
        card_shadow: cardShadow,
        spacing,
        shadows,
      },
      wcag: wcagPairs,
      empirical_metrics: {
        baseline_polarity: returnedMode,
        baseline_delta_e_2000: baselineDeltaE,
        baseline_mean_delta_e: baselineMeanDeltaE,
        token_coverage_extracted: extractedCount,
        token_coverage_total: coverageChecks.length,
        token_coverage_missing: missingCoverage,
        skill_bytes: skillBytes,
        skill_est_tokens: skillTokens,
        full_bundle_est_tokens: fullBundleTokens,
        raw_context_json_bytes: rawContextJsonBytes,
        raw_context_json_est_tokens: rawContextJsonTokens,
        json_to_skill_compression_pct: jsonToSkillComp,
      },
      anti_slop_rules: antiSlop,
      font_faces: fontFaces,
    },
    tokens_dtcg_json: dtcgStr,
    tokens_css: tokensCss,
    tailwind_theme_css: tailwindCss,
    design_md: designMd,
    skill_md: skillMd,
  };
}
