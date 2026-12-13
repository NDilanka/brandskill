/**
 * BrandSkill kit core: compile raw Context.dev payloads into the canonical
 * 7-file kit (SKILL.md, BRAND.md, DESIGN.md, tokens.css, tailwind-theme.css,
 * tokens.dtcg.json, audit.json) via src/lib/compiler.ts, and inspect kits.
 */
import fs from "node:fs";
import path from "node:path";
import { compileBrandSkill, normalizeDomain } from "../src/lib/compiler.ts";
import { extractBrandData, loadOfflineFixture, DEFAULT_FIXTURE_DOMAIN } from "./retrieval.mjs";

export const KIT_FILES = [
  "SKILL.md",
  "BRAND.md",
  "DESIGN.md",
  "tokens.css",
  "tailwind-theme.css",
  "tokens.dtcg.json",
  "audit.json",
];

function slugify(domain) {
  return normalizeDomain(domain).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function escCell(value) {
  return String(value ?? "").replace(/\|/g, "\\|").replace(/\n+/g, " ");
}

/** Rich, well-structured BRAND.md from a CompiledBundle. */
export function buildBrandMarkdown(bundle) {
  const a = bundle.audit;
  const c = a.colors;
  const t = a.typography;
  const g = a.geometry;
  const paletteRows = (c.palette || [])
    .map((p) => `| ${escCell(p.name || "—")} | \`${p.hex}\` | \`${p.oklch}\` |`)
    .join("\n");
  const shadowRows = Object.entries(g.shadows || {})
    .map(([k, v]) => `| \`${k}\` | \`${escCell(v)}\` |`)
    .join("\n");
  const wcagRows = (a.wcag || [])
    .map(
      (p) =>
        `| ${escCell(p.pair)} | \`${p.fg}\` on \`${p.bg}\` | **${p.ratio}:1** | **${p.grade}** | ${p.wcag_aa ? "pass" : "fail"} | ${p.wcag_aa_large ? "pass" : "fail"} | ${p.wcag_aaa ? "pass" : "fail"} |`
    )
    .join("\n");
  const fontFaceRows = (a.font_faces || [])
    .map(
      (f) =>
        `| \`${escCell(f.family)}\` | \`${escCell(f.weight)}\` | \`${escCell(f.style)}\` | \`${escCell(f.format)}\` | \`${escCell(f.url)}\` |`
    )
    .join("\n");
  const spacingLine = Object.entries(g.spacing || {})
    .map(([k, v]) => `\`${k}=${v}\``)
    .join(", ");

  return `# ${a.title} — Brand Identity (\`${a.domain}\`)

> Extracted via **Context.dev** (\`brand.retrieve\` + \`web.extractStyleguide\`) and compiled by BrandSkill v2.1 into W3C DTCG 2025.10 tokens, CSS Color 4 OKLCH, and a WCAG 2.1 audit.

## 1. Brand Identity
- **Brand:** ${a.title}
- **Domain:** \`${a.domain}\`
- **Mode:** ${a.mode} (requested: ${a.requested_mode}${a.mode_enforced_by_site ? ", enforced by site" : ""})
- **Slogan:** ${a.slogan || "N/A"}
- **Description:** ${a.description || "N/A"}
- **Logo URL:** ${a.logo_url ? `\`${a.logo_url}\`` : "N/A"}

## 2. Logo Assets
- **Primary logo:** ${a.logo_url ? `\`${a.logo_url}\`` : "N/A"}
- **Logo mode:** ${a.logo_mode || "N/A"}
- **Format:** ${a.logo_is_svg ? "SVG (vector)" : "Raster"}

## 3. Color Palette
### Semantic roles
| Role | Hex | OKLCH |
|---|---|---|
| Canvas | \`${c.canvas}\` | \`${c.canvas_oklch}\` |
| Surface | \`${c.surface}\` | \`${c.surface_oklch}\` |
| Ink | \`${c.ink}\` | \`${c.ink_oklch}\` |
| Accent | \`${c.accent}\` | \`${c.accent_oklch}\` |
| Accent (text-safe) | \`${c.accent_text_safe}\` | — |
| CTA background | \`${c.cta_bg}\` | \`${c.cta_bg_oklch}\` |
| CTA ink | \`${c.cta_ink}\` | \`${c.cta_ink_oklch}\` |
| Border | \`${c.border}\` | — |

### Full brand palette
| Name | Hex | OKLCH |
|---|---|---|
${paletteRows || "| — | — | — |"}

## 4. Typography
- **Display font:** \`${t.display_font}\` (${t.display_font_loaded ? "font file extracted" : "fallback stack"}, ${t.emitted_font_faces} @font-face rule(s))
- **Body font:** \`${t.body_font}\`
- **Mono font:** \`${t.mono_font}\`
- **H1:** \`${t.h1.size}\` / weight \`${t.h1.weight}\` / line-height \`${t.h1.line_height}\` / tracking \`${t.h1.letter_spacing}\`
- **Body:** \`${t.body.size}\` / weight \`${t.body.weight}\` / line-height \`${t.body.line_height}\` / tracking \`${t.body.letter_spacing}\`

### Extracted @font-face inventory
| Family | Weight | Style | Format | URL |
|---|---|---|---|---|
${fontFaceRows || "| — | — | — | — | — |"}

## 5. Component Geometry & Elevation
- **Button:** radius \`${g.button_radius}\`, padding \`${g.button_padding}\`, shadow \`${escCell(g.button_shadow)}\`
- **Card:** radius \`${g.card_radius}\`, padding \`${g.card_padding}\`, shadow \`${escCell(g.card_shadow)}\`
- **Spacing scale:** ${spacingLine || "N/A"}

### Shadows
| Token | Value |
|---|---|
${shadowRows || "| — | — |"}

## 6. WCAG 2.1 Contrast Audit (SC 1.4.3)
| Pair | Tokens | Ratio | Grade | AA normal | AA large | AAA |
|---|---|---:|---|---|---|---|
${wcagRows}

## 7. Anti-Slop Brand Guardrails
${(a.anti_slop_rules || []).map((r) => `- ${r}`).join("\n") || "- None derived."}
`;
}

function summarizeBundle(bundle, source) {
  const a = bundle.audit;
  return {
    domain: a.domain,
    title: a.title,
    mode: a.mode,
    palette: a.colors,
    typography: a.typography,
    logo_assets: {
      logo_url: a.logo_url,
      logo_mode: a.logo_mode,
      logo_is_svg: a.logo_is_svg,
    },
    tokens: {
      dtcg: safeJsonParse(bundle.tokens_dtcg_json),
      css_variables: countCssVars(bundle.tokens_css),
      tailwind_tokens: countCssVars(bundle.tailwind_theme_css),
    },
    wcag: a.wcag,
    geometry: a.geometry,
    metrics: a.empirical_metrics,
    anti_slop_rules: a.anti_slop_rules,
    font_faces: a.font_faces,
    source,
  };
}

function safeJsonParse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function countCssVars(css) {
  if (!css) return 0;
  return (String(css).match(/--[a-zA-Z0-9-]+\s*:/g) || []).length;
}

/**
 * Compile a domain (live, offline fixture, or direct payloads) into a BrandKit.
 * Returns { domain, slug, source, bundle, brand_md, files, summary }.
 */
export async function compileBrandKit({
  domain,
  mode = "auto",
  offline = false,
  fixture,
  brandPayload,
  styleguidePayload,
  env,
} = {}) {
  let source;
  let resolvedDomain;
  let requestedMode = mode === "dark" || mode === "light" ? mode : "auto";
  let payloadBrand = brandPayload;
  let payloadSg = styleguidePayload;
  let extractLatencySec = 0;

  if (brandPayload && styleguidePayload) {
    source = "payload";
    resolvedDomain = domain ? normalizeDomain(domain) : DEFAULT_FIXTURE_DOMAIN;
  } else {
    const extracted = await extractBrandData({
      domain,
      mode,
      offline,
      fixture,
      env,
    });
    source = extracted.source;
    resolvedDomain = extracted.domain;
    requestedMode = extracted.requestedMode || requestedMode;
    payloadBrand = extracted.brandPayload;
    payloadSg = extracted.styleguidePayload;
    extractLatencySec = 0;
  }

  const bundle = compileBrandSkill(resolvedDomain, payloadBrand || {}, payloadSg || {}, {
    requestedMode,
    extractLatencySec,
  });

  const brand_md = buildBrandMarkdown(bundle);
  const files = {
    "SKILL.md": bundle.skill_md,
    "BRAND.md": brand_md,
    "DESIGN.md": bundle.design_md,
    "tokens.css": bundle.tokens_css,
    "tailwind-theme.css": bundle.tailwind_theme_css,
    "tokens.dtcg.json": bundle.tokens_dtcg_json,
    "audit.json": JSON.stringify(bundle.audit, null, 2),
  };

  return {
    domain: bundle.audit.domain,
    slug: slugify(bundle.audit.domain),
    source,
    bundle,
    brand_md,
    files,
    summary: summarizeBundle(bundle, source),
  };
}

/** Write all 7 kit files to outDir (created recursively), UTF-8. */
export function writeBrandKit(kit, outDir) {
  if (!kit || !kit.files) throw new Error("writeBrandKit requires a BrandKit with files.");
  if (!outDir) throw new Error("writeBrandKit requires an outDir.");
  const resolved = path.resolve(outDir);
  fs.mkdirSync(resolved, { recursive: true });
  const written = [];
  for (const name of KIT_FILES) {
    const content = kit.files[name];
    if (typeof content !== "string") continue;
    const target = path.join(resolved, name);
    fs.writeFileSync(target, content, "utf-8");
    written.push(target);
  }
  return { outDir: resolved, files: written };
}

function countLeafTokens(node, prefix = "") {
  if (!node || typeof node !== "object") return 0;
  let n = 0;
  for (const [k, v] of Object.entries(node)) {
    if (k === "$value" || k === "$type" || k === "$extensions") continue;
    if (v && typeof v === "object" && ("$value" in v || "$type" in v)) n += 1;
    else if (v && typeof v === "object") n += countLeafTokens(v, `${prefix}${k}.`);
  }
  return n;
}

function dtcgGroups(dtcg) {
  const groups = {};
  if (!dtcg || typeof dtcg !== "object") return groups;
  for (const [k, v] of Object.entries(dtcg)) {
    if (k.startsWith("$")) continue;
    if (v && typeof v === "object") groups[k] = countLeafTokens(v);
  }
  return groups;
}

function inspectFromFiles(kitDir, fileContents) {
  const audit = safeJsonParse(fileContents["audit.json"]);
  const dtcg = safeJsonParse(fileContents["tokens.dtcg.json"]);
  const tokensCss = fileContents["tokens.css"] || "";
  const tailwindCss = fileContents["tailwind-theme.css"] || "";

  const files = {};
  for (const name of KIT_FILES) {
    const content = fileContents[name];
    const present = typeof content === "string";
    files[name] = {
      present,
      bytes: present ? Buffer.byteLength(content, "utf-8") : 0,
    };
  }

  return {
    source: "kit-dir",
    kit_dir: path.resolve(kitDir),
    domain: audit?.domain || null,
    title: audit?.title || null,
    mode: audit?.mode || null,
    valid: Object.values(files).every((f) => f.present) && audit !== null && dtcg !== null,
    missing_files: KIT_FILES.filter((n) => !files[n].present),
    palette: audit?.colors || null,
    typography: audit?.typography || null,
    logo_assets: audit
      ? { logo_url: audit.logo_url, logo_mode: audit.logo_mode, logo_is_svg: audit.logo_is_svg }
      : null,
    tokens: {
      dtcg,
      dtcg_groups: dtcgGroups(dtcg),
      css_variable_count: countCssVars(tokensCss),
      tailwind_token_count: countCssVars(tailwindCss),
      tailwind_theme_tokens: countCssVars(tailwindCss),
    },
    wcag: audit?.wcag || [],
    geometry: audit?.geometry || null,
    metrics: audit?.empirical_metrics || null,
    anti_slop_rules: audit?.anti_slop_rules || [],
    font_faces: audit?.font_faces || [],
    files,
  };
}

/**
 * Inspect a generated kit directory, or compile an offline fixture and return
 * the exact same structured inspection object (source: "offline-fixture").
 */
export async function inspectBrandKit({ kitDir, domain, fixture, offline = true } = {}) {
  if (kitDir) {
    const resolved = path.resolve(kitDir);
    let stat;
    try {
      stat = fs.statSync(resolved);
    } catch {
      throw new Error(`Kit directory not found: ${resolved}. Generate a kit first with brandskill_generate, then inspect it.`);
    }
    if (!stat.isDirectory()) {
      throw new Error(`Kit path is not a directory: ${resolved}`);
    }
    const fileContents = {};
    for (const name of KIT_FILES) {
      const p = path.join(resolved, name);
      try {
        fileContents[name] = fs.readFileSync(p, "utf-8");
      } catch {
        fileContents[name] = undefined;
      }
    }
    const inspection = inspectFromFiles(resolved, fileContents);
    if (fileContents["audit.json"] !== undefined && safeJsonParse(fileContents["audit.json"]) === null) {
      throw new Error(`Invalid JSON in audit.json under ${resolved}.`);
    }
    if (
      fileContents["tokens.dtcg.json"] !== undefined &&
      safeJsonParse(fileContents["tokens.dtcg.json"]) === null
    ) {
      throw new Error(`Invalid JSON in tokens.dtcg.json under ${resolved}.`);
    }
    return inspection;
  }

  // Offline fixture path: compile, then shape exactly like a dir inspection.
  const fixtureDomain = fixture || domain || DEFAULT_FIXTURE_DOMAIN;
  const loaded = loadOfflineFixture(fixtureDomain);
  const kit = await compileBrandKit({
    domain: loaded.domain,
    mode: loaded.requestedMode,
    brandPayload: loaded.brandPayload,
    styleguidePayload: loaded.styleguidePayload,
  });
  const inspection = inspectFromFiles(kit.domain, kit.files);
  inspection.source = "offline-fixture";
  inspection.fixture = loaded.domain;
  delete inspection.kit_dir;
  return inspection;
}
