#!/usr/bin/env node
/**
 * BrandSkill Zero-Dependency CLI (Node 18+)
 *
 * Fast 1-second zero-install usage:
 *   curl -fsSL https://brandskill.vercel.app/cli.mjs | node - stripe.com
 *   curl -fsSL https://brandskill.vercel.app/cli.mjs | node - linear.app --mode dark --out .claude/skills
 *
 * Local repo usage:
 *   node bin/brandskill.mjs anthropic.com --mode light
 */

import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

const DEFAULT_API = "https://brandskill.vercel.app";

let parsed;
try {
  parsed = parseArgs({
    args: process.argv.slice(2),
    allowPositionals: true,
    options: {
      mode: { type: "string", short: "m", default: "auto" },
      out: { type: "string", short: "o", default: ".claude/skills" },
      api: { type: "string", default: process.env.BRANDSKILL_API_URL || DEFAULT_API },
      help: { type: "boolean", short: "h", default: false },
    },
  });
} catch (err) {
  console.error(`[BrandSkill] Argument error: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}

const domainArg = parsed.positionals[0];

if (!domainArg || parsed.values.help) {
  console.log(`
BrandSkill v2.0 — Context.dev -> Agent Design System Compiler (W3C DTCG 2025.10 + OKLCH + WCAG 2.1)

Usage:
  curl -fsSL https://brandskill.vercel.app/cli.mjs | node - <domain> [options]
  node bin/brandskill.mjs <domain> [options]

Options:
  -m, --mode <auto|dark|light>  Preferred color scheme (default: auto)
  -o, --out <dir>               Output root directory (default: .claude/skills)
      --api <url>               Compiler API base URL (default: ${DEFAULT_API})
  -h, --help                    Show this help

Examples:
  curl -fsSL https://brandskill.vercel.app/cli.mjs | node - linear.app
  curl -fsSL https://brandskill.vercel.app/cli.mjs | node - stripe.com --mode light --out ./design
`);
  process.exit(0);
}

const mode = String(parsed.values.mode || "auto").toLowerCase();
if (!["auto", "dark", "light"].includes(mode)) {
  console.error(`[BrandSkill] Invalid --mode "${mode}". Use auto, dark, or light.`);
  process.exit(1);
}

const outBase = String(parsed.values.out || ".claude/skills");
const apiBase = String(parsed.values.api || DEFAULT_API).replace(/\/$/, "");

const domain = domainArg
  .trim()
  .toLowerCase()
  .replace(/^https?:\/\//, "")
  .replace(/^www\./, "")
  .split("/")[0]
  .split("?")[0]
  .split("#")[0];

const slug = domain.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const endpoint = `${apiBase}/api/compile?domain=${encodeURIComponent(domain)}&mode=${encodeURIComponent(mode)}`;

console.log(`\n[BrandSkill] Compiling live Brand DNA for ${domain} (mode=${mode}) via Context.dev...`);
const t0 = Date.now();

let res;
try {
  res = await fetch(endpoint, { signal: AbortSignal.timeout(35_000) });
} catch (err) {
  console.error(`[BrandSkill] Network error: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}

if (!res.ok) {
  const errText = await res.text();
  console.error(`[BrandSkill] Error (${res.status}): ${errText}`);
  process.exit(1);
}

const bundle = await res.json();
const elapsed = ((Date.now() - t0) / 1000).toFixed(2);
const outDir = path.resolve(process.cwd(), outBase, `${slug}-design-system`);
fs.mkdirSync(outDir, { recursive: true });

fs.writeFileSync(path.join(outDir, "SKILL.md"), bundle.skill_md, "utf-8");
fs.writeFileSync(path.join(outDir, "DESIGN.md"), bundle.design_md, "utf-8");
fs.writeFileSync(path.join(outDir, "tokens.dtcg.json"), bundle.tokens_dtcg_json, "utf-8");
fs.writeFileSync(path.join(outDir, "tokens.css"), bundle.tokens_css, "utf-8");
fs.writeFileSync(path.join(outDir, "tailwind-theme.css"), bundle.tailwind_theme_css, "utf-8");
fs.writeFileSync(path.join(outDir, "audit.json"), JSON.stringify(bundle.audit, null, 2), "utf-8");

const a = bundle.audit;
const em = a.empirical_metrics;
console.log(`\n[OK] Compiled ${a.title} (${a.domain} · ${a.mode}) in ${elapsed}s [${bundle.cache_status || "LIVE"}]`);
if (a.mode_enforced_by_site) {
  console.log(`     Mode note    : Requested ${a.requested_mode}, but ${a.domain} serves ${a.mode} mode.`);
}
console.log(`     Display Font : ${a.typography.display_font} (${a.typography.display_font_loaded ? `${a.typography.emitted_font_faces} font faces extracted` : "fallback stack"})`);
console.log(`     Canvas / Ink : ${a.colors.canvas} / ${a.colors.ink} (Accent: ${a.colors.accent})`);
console.log(`     WCAG 2.1     : Ink/Bg ${a.wcag[0]?.ratio}:1 (${a.wcag[0]?.grade}) | CTA ${a.wcag[2]?.ratio}:1 (${a.wcag[2]?.grade})`);
console.log(`     Baseline ΔE  : ${em.baseline_mean_delta_e} vs polarity-matched generic ${em.baseline_polarity} defaults`);
console.log(`     Coverage     : ${em.token_coverage_extracted}/${em.token_coverage_total} live DOM token groups`);
console.log(`     Compression  : ${em.raw_context_json_est_tokens} Context.dev JSON tok -> ${em.skill_est_tokens} SKILL.md tok (${em.json_to_skill_compression_pct}% smaller)`);
console.log(`     Written to   : ${outDir}\n`);
