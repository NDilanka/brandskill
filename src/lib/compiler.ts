/**
 * BrandSkill Compiler (TypeScript)
 * Compiles live Context.dev outputs (brand.retrieve + web.extract_styleguide + web.scrape)
 * into W3C DTCG 2025.10 JSON, CSS vars + @font-face, Tailwind v4 @theme, DESIGN.md,
 * agentskills.io SKILL.md with negative anti-slop guardrails, and empirical audit metrics.
 */

export interface WcagPair {
  pair: string;
  fg: string;
  bg: string;
  ratio: number;
  wcag_aa: boolean;
  wcag_aa_large: boolean;
  wcag_aaa: boolean;
}

export interface CompiledAudit {
  domain: string;
  title: string;
  mode: "dark" | "light";
  logo_url: string | null;
  slogan: string;
  description: string;
  extract_latency_sec?: number;
  colors: {
    canvas: string;
    surface: string;
    ink: string;
    raw_ink?: string;
    ink_sanitized?: boolean;
    accent: string;
    border: string;
    cta_bg: string;
    cta_ink: string;
    palette: Array<{ hex: string; name?: string; oklch: string }>;
  };
  typography: {
    display_font: string;
    body_font: string;
    mono_font: string;
    h1: {
      size?: string;
      weight?: number;
      line_height?: string;
      letter_spacing?: string;
    };
    body: {
      size?: string;
      weight?: number;
      line_height?: string;
      letter_spacing?: string;
    };
    extracted_font_faces: number;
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
  empirical_fidelity: {
    ai_slop_delta_e_2000: Record<string, number>;
    ai_slop_mean_delta_e: number;
    brandskill_mean_delta_e: number;
    skill_bytes: number;
    skill_est_tokens: number;
    raw_html_bytes: number;
    raw_html_est_tokens: number | null;
    raw_md_bytes: number;
    context_compression_pct: number | null;
  };
  anti_slop_rules: string[];
  font_face_css: string;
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

export const AI_SLOP_BASELINE = {
  background: "#0f172a",
  surface: "#1e293b",
  text: "#f8fafc",
  accent: "#6366f1",
  button_bg: "#6366f1",
  button_text: "#ffffff",
  font_family: "Inter",
  button_radius: "12px",
  card_radius: "16px",
};

type RGBA = [number, number, number, number];

export function parseColor(input: string | null | undefined, fallback = "#000000"): RGBA {
  const s = (input || fallback).trim().toLowerCase();
  if (s === "transparent" || s === "none") return [0, 0, 0, 0];
  const hm = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/);
  if (hm) {
    const h = hm[1];
    if (h.length === 3) {
      return [
        parseInt(h[0] + h[0], 16),
        parseInt(h[1] + h[1], 16),
        parseInt(h[2] + h[2], 16),
        1,
      ];
    }
    if (h.length === 6) {
      return [
        parseInt(h.slice(0, 2), 16),
        parseInt(h.slice(2, 4), 16),
        parseInt(h.slice(4, 6), 16),
        1,
      ];
    }
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16),
      parseInt(h.slice(6, 8), 16) / 255,
    ];
  }
  const rm = s.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/);
  if (rm) {
    return [
      Math.round(parseFloat(rm[1])),
      Math.round(parseFloat(rm[2])),
      Math.round(parseFloat(rm[3])),
      rm[4] !== undefined ? parseFloat(rm[4]) : 1,
    ];
  }
  if (input !== fallback) return parseColor(fallback, "#000000");
  return [0, 0, 0, 1];
}

function srgbToLinear(c: number): number {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function blendOver(fg: RGBA, bg: RGBA): [number, number, number] {
  const a = fg[3];
  return [
    Math.round(fg[0] * a + bg[0] * (1 - a)),
    Math.round(fg[1] * a + bg[1] * (1 - a)),
    Math.round(fg[2] * a + bg[2] * (1 - a)),
  ];
}

function relLuminance(rgb: [number, number, number]): number {
  return (
    0.2126 * srgbToLinear(rgb[0]) +
    0.7152 * srgbToLinear(rgb[1]) +
    0.0722 * srgbToLinear(rgb[2])
  );
}

export function wcagContrast(fgHex: string, bgHex: string): number {
  const bg = parseColor(bgHex, "#000000");
  const fg = parseColor(fgHex, "#ffffff");
  const fgRgb: [number, number, number] = fg[3] < 1 ? blendOver(fg, bg) : [fg[0], fg[1], fg[2]];
  const l1 = relLuminance(fgRgb);
  const l2 = relLuminance([bg[0], bg[1], bg[2]]);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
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

export function formatOklch(hex: string): string {
  const [r, g, b, a] = parseColor(hex);
  const [L, C, H] = rgbToOklch([r, g, b]);
  return a < 0.999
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

export function ciede2000(hex1: string, hex2: string): number {
  const p1 = parseColor(hex1);
  const p2 = parseColor(hex2);
  const [L1, a1, b1] = rgbToLab([p1[0], p1[1], p1[2]]);
  const [L2, a2, b2] = rgbToLab([p2[0], p2[1], p2[2]]);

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
    .replace(/[^a-z0-9.-]/g, "");
}

function slugify(domain: string): string {
  return normalizeDomain(domain).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function buildFontFaces(fontLinks: Record<string, any> | undefined, activeFams: Set<string>): string {
  if (!fontLinks) return "";
  const rules: string[] = [];
  const seen = new Set<string>();
  for (const [fam, meta] of Object.entries(fontLinks)) {
    if (!meta || typeof meta !== "object") continue;
    if (activeFams.size > 0 && !activeFams.has(fam) && rules.length >= 2) continue;
    const faces = Array.isArray(meta.faces) ? meta.faces : [];
    for (const face of faces) {
      const url = face?.url;
      if (!url || typeof url !== "string") continue;
      const weight = String(face?.weight || "400");
      const style = String(face?.style || "normal");
      if (!["100 900", "300", "400", "500", "600", "700"].includes(weight)) continue;
      const key = `${fam}|${weight}|${style}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const fmt = url.endsWith(".woff2")
        ? "woff2"
        : url.endsWith(".ttf")
          ? "truetype"
          : "woff";
      rules.push(
        `@font-face {\n  font-family: "${fam}";\n  src: url("${url}") format("${fmt}");\n  font-weight: ${weight};\n  font-style: ${style};\n  font-display: swap;\n}`
      );
      if (rules.length >= 8) return rules.join("\n\n");
    }
  }
  return rules.join("\n\n");
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function compileBrandSkill(
  rawDomain: string,
  brandPayload: Record<string, any>,
  styleguidePayload: Record<string, any>,
  scrapePayload?: Record<string, any> | null,
  extractLatencySec?: number
): CompiledBundle {
  const domain = normalizeDomain(rawDomain);
  const slug = slugify(domain);
  const brand = brandPayload?.brand || {};
  const sg = styleguidePayload?.styleguide || {};
  const mode: "dark" | "light" = sg.mode === "light" ? "light" : "dark";
  const title: string = brand.title || slug.charAt(0).toUpperCase() + slug.slice(1);

  const sgColors = sg.colors || {};
  const bgHex: string = sgColors.background || (mode === "dark" ? "#08090a" : "#ffffff");
  const rawTextHex: string = sgColors.text || (mode === "dark" ? "#f7f8f8" : "#111111");
  const brandColors: Array<{ hex?: string; name?: string; source?: string }> = Array.isArray(brand.colors)
    ? brand.colors
    : [];
  const accentHex: string = sgColors.accent || brandColors[0]?.hex || "#7170ff";

  const comps = sg.components || {};
  const btnP = comps.button?.primary || {};
  const btnS = comps.button?.secondary || {};
  const card = comps.card || {};
  const spacing: Record<string, string> = sg.element_spacing || {
    xs: "8px",
    sm: "16px",
    md: "24px",
    lg: "48px",
    xl: "72px",
  };
  const shadows: Record<string, string> = sg.shadows || {};
  const typo = sg.typography || {};
  const h1 = typo.headings?.h1 || {};
  const h2 = typo.headings?.h2 || {};
  const h3 = typo.headings?.h3 || {};
  const bodyP = typo.p || {};

  // OKLCH Chroma Ink Sanitizer
  let textHex = rawTextHex;
  let inkSanitized = false;
  const rawInkRgb = parseColor(rawTextHex);
  const bgRgb = parseColor(bgHex);
  const [, rawInkC] = rgbToOklch([rawInkRgb[0], rawInkRgb[1], rawInkRgb[2]]);
  const [bgL, bgC] = rgbToOklch([bgRgb[0], bgRgb[1], bgRgb[2]]);

  if (rawInkC > 0.14) {
    const cardInk = card.text_color;
    const cardRgb = cardInk ? parseColor(cardInk) : null;
    if (
      cardInk &&
      cardInk !== "transparent" &&
      cardInk !== "none" &&
      cardRgb &&
      rgbToOklch([cardRgb[0], cardRgb[1], cardRgb[2]])[1] <= 0.1 &&
      wcagContrast(cardInk, bgHex) >= 7.0
    ) {
      textHex = cardInk;
      inkSanitized = true;
    } else {
      const neutralBrand = brandColors.find((c) => {
        if (!c.hex) return false;
        const p = parseColor(c.hex);
        return rgbToOklch([p[0], p[1], p[2]])[1] <= 0.08 && wcagContrast(c.hex, bgHex) >= 7.0;
      });
      textHex = neutralBrand?.hex || (bgL > 0.5 ? "#0a2540" : "#f5f5f7");
      inkSanitized = true;
    }
  }

  let surfaceHex: string = card.background_color || bgHex;
  if (surfaceHex === "transparent" || surfaceHex === "none") surfaceHex = bgHex;
  const borderHex: string =
    card.border_color || (mode === "dark" ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.10)");
  let btnBg: string = btnP.background_color || accentHex;
  if (btnBg === "transparent" || btnBg === "none") btnBg = accentHex;
  const btnFg: string =
    btnP.color || (wcagContrast("#08090a", btnBg) >= 4.5 ? "#08090a" : "#ffffff");

  const displayFont: string = h1.font_family || bodyP.font_family || "Inter";
  const bodyFont: string = bodyP.font_family || displayFont;
  const fontLinks = sg.font_links || {};
  const monoFont: string =
    Object.keys(fontLinks).find((f) => /mono|code/i.test(f)) || "ui-monospace";
  const fontFaceCss = buildFontFaces(fontLinks, new Set([displayFont, bodyFont, monoFont]));

  // Derive negative anti-slop guardrails
  const antiSlop: string[] = [];
  if (bgL < 0.25) {
    antiSlop.push(
      `NEVER switch to a light canvas or generic Tailwind bg-slate-950 (#0f172a); anchor strictly to ${bgHex} (OKLCH L=${bgL.toFixed(2)}, C=${bgC.toFixed(4)}).`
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
    antiSlop.push(
      `NEVER apply blurry drop shadows (shadow-lg / shadow-xl); ${noneShadows.join(", ")} are explicitly none — separate layers with ${borderHex} hairline borders.`
    );
  }
  const btnRad = btnP.border_radius || "8px";
  if (btnRad === "9999px" || btnRad === "999px") {
    antiSlop.push("NEVER use boxy 6px/8px default buttons for primary CTAs — use full pill geometry (9999px).");
  } else if (["0px", "2px", "4px", "6px"].includes(btnRad)) {
    antiSlop.push(`NEVER use bubbly rounded-full or rounded-2xl AI-slop buttons — primary CTAs use crisp ${btnRad} geometry.`);
  }
  if (ciede2000(btnBg, accentHex) > 15) {
    antiSlop.push(
      `NEVER flood primary CTA buttons with brand accent (${accentHex}) — primary CTAs use ${btnBg} with ${btnFg} ink; reserve ${accentHex} for focused highlights.`
    );
  }
  if (String(h1.letter_spacing || "").startsWith("-") && h1.letter_spacing !== "-0px") {
    antiSlop.push(
      `NEVER render display headings at default 0px tracking or generic bold 700 — H1 uses weight ${Math.round(h1.font_weight || 500)} and tight tracking (${h1.letter_spacing}).`
    );
  }
  const accRgb = parseColor(accentHex);
  const [, , accH] = rgbToOklch([accRgb[0], accRgb[1], accRgb[2]]);
  if (!(accH >= 250 && accH <= 310)) {
    antiSlop.push("NEVER introduce generic purple/indigo-to-cyan gradients or glowing orbs.");
  } else {
    antiSlop.push(`Keep violet/purple accent pinned to exact ${accentHex} — never substitute generic Tailwind indigo-500 (#6366f1).`);
  }

  // WCAG pairs
  const wcagPairs: WcagPair[] = [
    { pair: "Ink on Canvas", fg: textHex, bg: bgHex },
    { pair: "Ink on Card Surface", fg: textHex, bg: surfaceHex },
    { pair: "CTA Ink on CTA Bg", fg: btnFg, bg: btnBg },
    { pair: "Accent on Canvas", fg: accentHex, bg: bgHex },
  ].map((p) => {
    const ratio = wcagContrast(p.fg, p.bg);
    return {
      ...p,
      ratio,
      wcag_aa: ratio >= 4.5,
      wcag_aa_large: ratio >= 3.0,
      wcag_aaa: ratio >= 7.0,
    };
  });

  // CIEDE2000 drift vs AI slop
  const deltaE: Record<string, number> = {
    canvas: ciede2000(AI_SLOP_BASELINE.background, bgHex),
    surface: ciede2000(AI_SLOP_BASELINE.surface, surfaceHex),
    ink: ciede2000(AI_SLOP_BASELINE.text, textHex),
    accent: ciede2000(AI_SLOP_BASELINE.accent, accentHex),
    cta_bg: ciede2000(AI_SLOP_BASELINE.button_bg, btnBg),
  };
  const meanDeltaE =
    Math.round(
      (Object.values(deltaE).reduce((a, b) => a + b, 0) / Object.values(deltaE).length) * 100
    ) / 100;

  const logos: Array<{ type?: string; url?: string }> = Array.isArray(brand.logos) ? brand.logos : [];
  const logoUrl =
    logos.find((l) => l.type === "logo" && l.url?.endsWith(".svg"))?.url ||
    logos.find((l) => l.type === "logo")?.url ||
    logos[0]?.url ||
    null;

  const dtcg = {
    $schema: "https://tr.designtokens.org/format/",
    $metadata: {
      brand: title,
      domain,
      mode,
      extractor: "context.dev (brand.retrieve + web.extract_styleguide)",
      compiler: "BrandSkill v1.0",
    },
    color: {
      primitive: Object.fromEntries(
        brandColors
          .slice(0, 6)
          .filter((c) => c.hex)
          .map((c, i) => [
            `brand-${i + 1}`,
            {
              $type: "color",
              $value: c.hex,
              $extensions: { oklch: formatOklch(c.hex!), name: c.name, source: c.source },
            },
          ])
      ),
      semantic: {
        canvas: { $type: "color", $value: bgHex, $extensions: { oklch: formatOklch(bgHex) } },
        surface: { $type: "color", $value: surfaceHex, $extensions: { oklch: formatOklch(surfaceHex) } },
        ink: { $type: "color", $value: textHex, $extensions: { oklch: formatOklch(textHex) } },
        accent: { $type: "color", $value: accentHex, $extensions: { oklch: formatOklch(accentHex) } },
        border: { $type: "color", $value: borderHex },
        "cta-bg": { $type: "color", $value: btnBg, $extensions: { oklch: formatOklch(btnBg) } },
        "cta-ink": { $type: "color", $value: btnFg, $extensions: { oklch: formatOklch(btnFg) } },
      },
    },
    typography: {
      family: {
        display: { $type: "fontFamily", $value: h1.font_fallbacks || [displayFont, "sans-serif"] },
        body: { $type: "fontFamily", $value: bodyP.font_fallbacks || [bodyFont, "sans-serif"] },
        mono: { $type: "fontFamily", $value: [monoFont, "ui-monospace", "monospace"] },
      },
      scale: Object.fromEntries(
        [
          ["h1", h1],
          ["h2", h2],
          ["h3", h3],
          ["body", bodyP],
        ]
          .filter(([, n]) => n && Object.keys(n).length > 0)
          .map(([k, n]) => [
            k,
            {
              $type: "typography",
              $value: {
                fontFamily: n.font_family || displayFont,
                fontSize: n.font_size || "16px",
                fontWeight: Math.round(n.font_weight || 400),
                lineHeight: n.line_height || "1.5",
                letterSpacing: n.letter_spacing || "0px",
              },
            },
          ])
      ),
    },
    spacing: Object.fromEntries(
      Object.entries(spacing).map(([k, v]) => [k, { $type: "dimension", $value: v }])
    ),
    radius: {
      card: { $type: "dimension", $value: card.border_radius || "8px" },
      button: { $type: "dimension", $value: btnRad },
    },
    shadow: Object.fromEntries(
      Object.entries(shadows).map(([k, v]) => [k, { $type: "shadow", $value: v }])
    ),
  };

  const tokensCss = `/* Compiled by BrandSkill from Context.dev live extraction (${domain} · ${mode} mode) */
${fontFaceCss}

:root {
  --brand-canvas: ${bgHex};
  --brand-surface: ${surfaceHex};
  --brand-ink: ${textHex};
  --brand-accent: ${accentHex};
  --brand-border: ${borderHex};
  --brand-cta-bg: ${btnBg};
  --brand-cta-ink: ${btnFg};

  --brand-canvas-oklch: ${formatOklch(bgHex)};
  --brand-surface-oklch: ${formatOklch(surfaceHex)};
  --brand-ink-oklch: ${formatOklch(textHex)};
  --brand-accent-oklch: ${formatOklch(accentHex)};

  --font-display: "${displayFont}", system-ui, sans-serif;
  --font-body: "${bodyFont}", system-ui, sans-serif;
  --font-mono: "${monoFont}", ui-monospace, monospace;

  --radius-card: ${card.border_radius || "8px"};
  --radius-button: ${btnRad};
  --space-xs: ${spacing.xs || "8px"};
  --space-sm: ${spacing.sm || "16px"};
  --space-md: ${spacing.md || "24px"};
  --space-lg: ${spacing.lg || "48px"};
  --space-xl: ${spacing.xl || "72px"};

  --shadow-inner: ${shadows.inner || "none"};
  --shadow-sm: ${shadows.sm || "none"};
  --shadow-card: ${card.box_shadow || "none"};
  --shadow-cta: ${btnP.box_shadow || "none"};
}
`;

  const tailwindCss = `@import "tailwindcss";

@theme {
  --color-canvas: ${bgHex};
  --color-surface: ${surfaceHex};
  --color-ink: ${textHex};
  --color-accent: ${accentHex};
  --color-cta: ${btnBg};
  --color-cta-ink: ${btnFg};

  --font-display: "${displayFont}", system-ui, sans-serif;
  --font-sans: "${bodyFont}", system-ui, sans-serif;
  --font-mono: "${monoFont}", ui-monospace, monospace;

  --radius-card: ${card.border_radius || "8px"};
  --radius-button: ${btnRad};
}
`;

  const wcagTable = wcagPairs
    .map(
      (p) =>
        `| ${p.pair} | \`${p.fg}\` on \`${p.bg}\` | **${p.ratio}:1** | ${
          p.wcag_aaa ? "AAA" : p.wcag_aa ? "AA" : p.wcag_aa_large ? "AA-Large" : "FAIL"
        } |`
    )
    .join("\n");

  const designMd = `# ${title} — Computed Design System Specification (\`${domain}\`)

> Extracted live via **Context.dev** (\`brand.retrieve\` + \`web.extract_styleguide\`, mode: \`${mode}\`) and compiled to W3C DTCG 2025.10 + OKLCH.

## 1. Semantic Color Tokens (Hex + CSS Color 4 OKLCH)
| Role | Hex | OKLCH |
|---|---|---|
| Canvas (\`--brand-canvas\`) | \`${bgHex}\` | \`${formatOklch(bgHex)}\` |
| Surface (\`--brand-surface\`) | \`${surfaceHex}\` | \`${formatOklch(surfaceHex)}\` |
| Primary Ink (\`--brand-ink\`) | \`${textHex}\` | \`${formatOklch(textHex)}\` |
| Brand Accent (\`--brand-accent\`) | \`${accentHex}\` | \`${formatOklch(accentHex)}\` |
| Primary CTA (\`--brand-cta-bg\`) | \`${btnBg}\` | \`${formatOklch(btnBg)}\` |
| Primary CTA Ink (\`--brand-cta-ink\`) | \`${btnFg}\` | \`${formatOklch(btnFg)}\` |

## 2. WCAG 2.1 Contrast Verification (SC 1.4.3)
| Pair | Tokens | Ratio | Grade |
|---|---|---:|---|
${wcagTable}

## 3. Computed Typography & Component Geometry
- **Display:** \`${displayFont}\` (H1: \`${h1.font_size || "-"}\` / weight \`${Math.round(h1.font_weight || 500)}\` / tracking \`${h1.letter_spacing || "0px"}\`)
- **Body:** \`${bodyFont}\` (\`${bodyP.font_size || "16px"}\` / line-height \`${bodyP.line_height || "1.5"}\`)
- **Primary CTA:** radius \`${btnRad}\`, padding \`${btnP.padding || "10px 16px"}\`, shadow \`${btnP.box_shadow || "none"}\`
- **Card:** radius \`${card.border_radius || "8px"}\`, padding \`${card.padding || "16px"}\`, border \`1px solid ${borderHex}\`
- **Secondary CTA:** bg \`${btnS.background_color || "transparent"}\`, radius \`${btnS.border_radius || btnRad}\`
`;

  const skillMd = `---
name: ${slug}-design-system
description: Build pixel-faithful ${title} (${domain}) UI components using live computed tokens, typography, and negative anti-slop constraints extracted via Context.dev.
---

# ${title} UI Design System Skill (\`${domain}\` · \`${mode}\` mode)

Constrain every visual decision to the verified tokens below.

## 1. Closed Token Vocabulary
- **Canvas:** \`${bgHex}\` (\`${formatOklch(bgHex)}\`)
- **Surface / Card:** \`${surfaceHex}\` with border \`1px solid ${borderHex}\`
- **Primary Ink:** \`${textHex}\` (WCAG **${wcagPairs[0].ratio}:1** on canvas)
- **Brand Accent:** \`${accentHex}\` (\`${formatOklch(accentHex)}\`)
- **Primary CTA:** bg \`${btnBg}\`, ink \`${btnFg}\` (WCAG **${wcagPairs[2].ratio}:1**), radius \`${btnRad}\`, padding \`${btnP.padding || "10px 16px"}\`
- **Card Geometry:** radius \`${card.border_radius || "8px"}\`, padding \`${card.padding || "16px"}\`, shadow \`${card.box_shadow || "none"}\`

## 2. Typography Lock
- **Display:** \`"${displayFont}"\` — H1 \`${h1.font_size || "48px"}\` / weight \`${Math.round(h1.font_weight || 500)}\` / line-height \`${h1.line_height || "1.1"}\` / letter-spacing \`${h1.letter_spacing || "0px"}\`
- **Body:** \`"${bodyFont}"\` — \`${bodyP.font_size || "16px"}\` / weight \`${Math.round(bodyP.font_weight || 400)}\` / line-height \`${bodyP.line_height || "1.5"}\`
- **Spacing Rhythm:** \`xs=${spacing.xs || "8px"}\`, \`sm=${spacing.sm || "16px"}\`, \`md=${spacing.md || "24px"}\`, \`lg=${spacing.lg || "48px"}\`, \`xl=${spacing.xl || "72px"}\`

## 3. Hard Negative Constraints (Anti-Slop Guardrails)
${antiSlop.map((r) => `- ${r}`).join("\n")}

## 4. Bundled Machine-Readable Assets
- Load \`tokens.css\` (real extracted \`@font-face\` rules) or \`tailwind-theme.css\` (\`@theme\`) first.
- Use \`tokens.dtcg.json\` (W3C DTCG 2025.10) for tooling and \`DESIGN.md\` for full contrast specs.
`;

  const rawHtmlStr =
    typeof scrapePayload?.html === "string"
      ? scrapePayload.html
      : scrapePayload?.html?.data || "";
  const rawMdStr =
    typeof scrapePayload?.markdown === "string"
      ? scrapePayload.markdown
      : scrapePayload?.markdown?.data || "";
  const rawHtmlBytes = new TextEncoder().encode(rawHtmlStr).length;
  const rawMdBytes = new TextEncoder().encode(rawMdStr).length;
  const skillBytes = new TextEncoder().encode(skillMd).length;
  const skillTokens = Math.max(1, Math.round(skillBytes / 4));
  const rawHtmlTokens = rawHtmlBytes > 0 ? Math.max(1, Math.round(rawHtmlBytes / 4)) : null;
  const compressionPct =
    rawHtmlBytes > skillBytes
      ? Math.round((1 - skillBytes / rawHtmlBytes) * 10000) / 100
      : null;

  return {
    audit: {
      domain,
      title,
      mode,
      logo_url: logoUrl,
      slogan: brand.slogan || "",
      description: String(brand.description || "").trim().slice(0, 280),
      extract_latency_sec: extractLatencySec,
      colors: {
        canvas: bgHex,
        surface: surfaceHex,
        ink: textHex,
        raw_ink: rawTextHex,
        ink_sanitized: inkSanitized,
        accent: accentHex,
        border: borderHex,
        cta_bg: btnBg,
        cta_ink: btnFg,
        palette: brandColors
          .slice(0, 6)
          .filter((c) => c.hex)
          .map((c) => ({ hex: c.hex!, name: c.name, oklch: formatOklch(c.hex!) })),
      },
      typography: {
        display_font: displayFont,
        body_font: bodyFont,
        mono_font: monoFont,
        h1: {
          size: h1.font_size,
          weight: h1.font_weight,
          line_height: h1.line_height,
          letter_spacing: h1.letter_spacing,
        },
        body: {
          size: bodyP.font_size,
          weight: bodyP.font_weight,
          line_height: bodyP.line_height,
          letter_spacing: bodyP.letter_spacing,
        },
        extracted_font_faces: Object.keys(fontLinks).length,
      },
      geometry: {
        button_radius: btnRad,
        button_padding: btnP.padding || "10px 16px",
        button_shadow: btnP.box_shadow || "none",
        card_radius: card.border_radius || "8px",
        card_padding: card.padding || "16px",
        card_shadow: card.box_shadow || "none",
        spacing,
        shadows,
      },
      wcag: wcagPairs,
      empirical_fidelity: {
        ai_slop_delta_e_2000: deltaE,
        ai_slop_mean_delta_e: meanDeltaE,
        brandskill_mean_delta_e: 0.0,
        skill_bytes: skillBytes,
        skill_est_tokens: skillTokens,
        raw_html_bytes: rawHtmlBytes,
        raw_html_est_tokens: rawHtmlTokens,
        raw_md_bytes: rawMdBytes,
        context_compression_pct: compressionPct,
      },
      anti_slop_rules: antiSlop,
      font_face_css: fontFaceCss,
    },
    tokens_dtcg_json: JSON.stringify(dtcg, null, 2),
    tokens_css: tokensCss,
    tailwind_theme_css: tailwindCss,
    design_md: designMd,
    skill_md: skillMd,
  };
}
