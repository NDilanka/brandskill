#!/usr/bin/env node
/**
 * BrandSkill CLI — Compile any live domain into an Agent SKILL.md + DESIGN.md + W3C DTCG 2025.10 tokens.
 *
 * Usage:
 *   npx github:NDilanka/brandskill stripe.com
 *   npx github:NDilanka/brandskill linear.app --mode dark --out .claude/skills
 */

import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const domainArg = args.find((a) => !a.startsWith("-"));

if (!domainArg || args.includes("--help") || args.includes("-h")) {
  console.log(`
BrandSkill — Context.dev -> Agent Design System Compiler (W3C DTCG 2025.10 + OKLCH + WCAG 2.1)

Usage:
  brandskill <domain> [--mode dark|light] [--out .claude/skills] [--api https://brandskill-ndilanka.vercel.app]

Examples:
  npx github:NDilanka/brandskill linear.app
  npx github:NDilanka/brandskill stripe.com --mode light
  npx github:NDilanka/brandskill anthropic.com --out ./design-system
`);
  process.exit(0);
}

function getFlag(name, fallback) {
  const idx = args.indexOf(name);
  if (idx !== -1 && args[idx + 1]) return args[idx + 1];
  return fallback;
}

const mode = getFlag("--mode", "auto");
const outBase = getFlag("--out", ".claude/skills");
const apiBase = getFlag("--api", process.env.BRANDSKILL_API_URL || "https://brandskill.vercel.app");

const domain = domainArg
  .trim()
  .toLowerCase()
  .replace(/^https?:\/\//, "")
  .replace(/^www\./, "")
  .split("/")[0];

const slug = domain.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

console.log(`\n[BrandSkill] Extracting live Brand DNA for ${domain} via Context.dev...`);
const t0 = Date.now();

const res = await fetch(`${apiBase.replace(/\/$/, "")}/api/compile`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ domain, mode }),
});

if (!res.ok) {
  const err = await res.text();
  console.error(`[BrandSkill] Error (${res.status}): ${err}`);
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
const ef = a.empirical_fidelity;
console.log(`\n[OK] Compiled ${a.title} (${a.domain} · ${a.mode}) in ${elapsed}s [${bundle.cache_status || "LIVE"}]`);
console.log(`     Display Font : ${a.typography.display_font}`);
console.log(`     Canvas / Ink : ${a.colors.canvas} / ${a.colors.ink} (Accent: ${a.colors.accent})`);
console.log(`     CIEDE2000    : ${ef.ai_slop_mean_delta_e} (AI Slop) -> 0.0 (BrandSkill)`);
if (ef.context_compression_pct != null) {
  console.log(`     Compression  : ${ef.raw_html_est_tokens} -> ${ef.skill_est_tokens} tokens (${ef.context_compression_pct}% smaller)`);
}
console.log(`     Written to   : ${outDir}`);
console.log(`     Files        : SKILL.md, DESIGN.md, tokens.dtcg.json, tokens.css, tailwind-theme.css, audit.json\n`);
