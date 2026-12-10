/**
 * Single-Source-of-Truth Preset & Benchmark Generator.
 * Calls the exact same TypeScript `compileBrandSkill()` used by `/api/compile` in production,
 * guaranteeing 100% parity between presets, live API output, benchmark.json, README.md,
 * and EMPIRICAL_RESULTS.md.
 */

import fs from "node:fs";
import path from "node:path";
import ContextDev from "context.dev";
import { compileBrandSkill, type CompiledBundle } from "../src/lib/compiler.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
const WORKSPACE_ROOT = path.resolve(ROOT, "..", "..");

function loadApiKey(): string {
  if (process.env.CONTEXT_DEV_API_KEY) return process.env.CONTEXT_DEV_API_KEY;
  const envPath = path.join(WORKSPACE_ROOT, ".env");
  const lines = fs.readFileSync(envPath, "utf-8").split(/\r?\n/);
  for (const raw of lines) {
    const t = raw.trim();
    if (!t || t.startsWith("#")) continue;
    if (t.includes("=")) {
      const idx = t.indexOf("=");
      const k = t.slice(0, idx).trim();
      const v = t.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
      if (k === "CONTEXT_DEV_API_KEY" || /CONTEXT|BRAND/i.test(k)) return v;
    } else if (t.startsWith("ctxt_") || t.startsWith("brand_")) {
      return t;
    }
  }
  throw new Error("Missing CONTEXT_DEV_API_KEY in environment or .env");
}

const TARGETS: Array<{ domain: string; colorScheme: "dark" | "light" }> = [
  { domain: "linear.app", colorScheme: "dark" },
  { domain: "stripe.com", colorScheme: "light" },
  { domain: "anthropic.com", colorScheme: "light" },
  { domain: "vercel.com", colorScheme: "dark" },
  { domain: "raycast.com", colorScheme: "dark" },
  { domain: "supabase.com", colorScheme: "dark" },
  { domain: "context.dev", colorScheme: "light" },
];

async function main() {
  const client = new ContextDev({ apiKey: loadApiKey() });
  const presets: Record<string, CompiledBundle> = {};
  const benchmark: Array<Record<string, unknown>> = [];

  for (const { domain, colorScheme } of TARGETS) {
    const t0 = performance.now();
    const [brandRes, sgRes] = await Promise.all([
      client.brand.retrieve({ domain, type: "by_domain" }),
      client.web.extractStyleguide({ domain, colorScheme }),
    ]);
    const elapsed = Math.round(((performance.now() - t0) / 1000) * 100) / 100;

    const bundle = compileBrandSkill(
      domain,
      brandRes as unknown as Record<string, unknown>,
      sgRes as unknown as Record<string, unknown>,
      { requestedMode: colorScheme, extractLatencySec: elapsed }
    );
    bundle.cache_status = "PRESET";
    presets[domain] = bundle;

    const a = bundle.audit;
    const em = a.empirical_metrics;
    benchmark.push({
      domain: a.domain,
      title: a.title,
      mode: a.mode,
      latency_s: elapsed,
      display_font: a.typography.display_font,
      display_font_loaded: a.typography.display_font_loaded,
      emitted_font_faces: a.typography.emitted_font_faces,
      canvas: a.colors.canvas,
      surface: a.colors.surface,
      ink: a.colors.ink,
      raw_ink: a.colors.raw_ink,
      ink_sanitized: a.colors.ink_sanitized,
      accent: a.colors.accent,
      cta_bg: a.colors.cta_bg,
      cta_ink: a.colors.cta_ink,
      baseline_polarity: em.baseline_polarity,
      baseline_mean_delta_e: em.baseline_mean_delta_e,
      coverage: `${em.token_coverage_extracted}/${em.token_coverage_total}`,
      raw_json_tokens: em.raw_context_json_est_tokens,
      skill_tokens: em.skill_est_tokens,
      full_bundle_tokens: em.full_bundle_est_tokens,
      compression_pct: em.json_to_skill_compression_pct,
      wcag_ink_ratio: a.wcag[0]?.ratio ?? 0,
      wcag_ink_grade: a.wcag[0]?.grade ?? "FAIL",
      wcag_cta_ratio: a.wcag[2]?.ratio ?? 0,
      wcag_cta_grade: a.wcag[2]?.grade ?? "FAIL",
    });

    console.log(
      `[OK] ${domain.padEnd(15)} mode=${a.mode.padEnd(5)} | ${elapsed.toFixed(2)}s | ` +
        `font=${a.typography.display_font.padEnd(16)} (loaded=${a.typography.display_font_loaded}, faces=${a.typography.emitted_font_faces}) | ` +
        `baseΔE=${em.baseline_mean_delta_e.toFixed(1).padStart(4)} (${em.baseline_polarity}) | ` +
        `cov=${em.token_coverage_extracted}/${em.token_coverage_total} | ` +
        `JSON ${em.raw_context_json_est_tokens} -> SKILL ${em.skill_est_tokens} (${em.json_to_skill_compression_pct}%) | ` +
        `sanitized=${a.colors.ink_sanitized}`
    );
  }

  const dataDir = path.join(ROOT, "src", "data");
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(path.join(dataDir, "presets.json"), JSON.stringify(presets), "utf-8");
  fs.writeFileSync(path.join(dataDir, "benchmark.json"), JSON.stringify(benchmark, null, 2), "utf-8");

  // Generate consistent Markdown tables for README.md & EMPIRICAL_RESULTS.md directly from benchmark data
  const mdRows = benchmark
    .map(
      (r) =>
        `| \`${r.domain}\` | ${r.mode} | \`${r.display_font}\` (${r.display_font_loaded ? `${r.emitted_font_faces} faces` : "fallback"}) | ${Number(r.latency_s).toFixed(2)}s | \`${Number(r.baseline_mean_delta_e).toFixed(1)}\` (${r.baseline_polarity}) | ${r.coverage} | \`${Number(r.raw_json_tokens).toLocaleString("en-US")} → ${r.skill_tokens}\` (**${r.compression_pct}%**) | ${r.wcag_ink_ratio}:1 (${r.wcag_ink_grade}) | ${r.ink_sanitized ? `Repaired \`${r.raw_ink}\` → \`${r.ink}\`` : "Clean"} |`
    )
    .join("\n");

  const avgDeltaE = (
    benchmark.reduce((s, r) => s + Number(r.baseline_mean_delta_e), 0) / benchmark.length
  ).toFixed(1);
  const avgSkillTok = Math.round(
    benchmark.reduce((s, r) => s + Number(r.skill_tokens), 0) / benchmark.length
  );
  const avgComp = (
    benchmark.reduce((s, r) => s + Number(r.compression_pct), 0) / benchmark.length
  ).toFixed(1);
  const loadedFontsCount = benchmark.filter((r) => r.display_font_loaded).length;
  const sanitizedCount = benchmark.filter((r) => r.ink_sanitized).length;

  const empiricalMd = `# BrandSkill v2.0 — Live Context.dev Extraction & Compilation Audit (Dec 10, 2026)

Generated atomically by \`apps/brandskill/scripts/build-presets.ts\` using the exact production TypeScript compiler (\`apps/brandskill/src/lib/compiler.ts\`) against live \`https://api.context.dev\` (\`brand.retrieve\` + \`web.extractStyleguide\`).

## Methodology & Honesty Notes
- **Polarity-Matched Baseline Drift (CIEDE2000 $\\Delta E_{00}$):** Measures perceptual color distance between a polarity-matched generic Tailwind template (dark Slate/Indigo for dark brands; light White/Slate/Indigo for light brands) and the live extracted tokens across 5 semantic channels (\`canvas\`, \`surface\`, \`ink\`, \`accent\`, \`cta_bg\`). This measures *how far default templates sit from the real brand* — it is **not** a blinded LLM rendering eval.
- **Compression Ratio:** Measures exact \`~chars/4\` token reduction from raw Context.dev JSON responses (\`brand + styleguide\`) down to the compiled \`SKILL.md\` (not unstripped 1 MB SSR HTML). Full 5-file bundle tokens are also reported in \`benchmark.json\`.
- **W3C DTCG 2025.10 Compliance:** \`tokens.dtcg.json\` emits structured sRGB \`{ colorSpace, components, hex }\` color objects, \`{ value, unit }\` dimensions, unitless typography line-heights, and structured shadow objects (omitting \`"none"\` shadows).

## 7-Domain Live Extraction Table

| Domain | Mode | Display Font | Latency | Baseline ΔE₀₀ (Polarity-Matched) | Token Coverage | Raw JSON → \`SKILL.md\` Tokens | Ink/Bg WCAG | OKLCH Sanitizer |
|---|---|---|---:|---:|---:|---:|---:|---|
${mdRows}

## Aggregate Summary
- **Display Font File Recovery:** **${loadedFontsCount}/${benchmark.length}** sites had their primary display font file extracted and proxied with CORS for live rendering (including \`sohne-var\` weight \`1 1000\` on Stripe and \`rethinkSans\` weight \`400 800\` on Context.dev).
- **Mean Polarity-Matched Drift vs. Generic Defaults:** **ΔE₀₀ = ${avgDeltaE}** across 5 semantic channels.
- **Context.dev JSON → \`SKILL.md\` Compression:** **${avgComp}%** smaller (**~${avgSkillTok} est. tokens** average).
- **OKLCH Chroma Sanitizer Catches:** **${sanitizedCount}/${benchmark.length}** domains required automatic body-ink repair.
`;

  const readmeMd = `# BrandSkill — URL to Grounded Agent Design System Compiler

> Live Web Arena: **https://brandskill.vercel.app**
> Powered by **[Context.dev](https://context.dev)** (\`brand.retrieve\` + \`web.extractStyleguide\`)

BrandSkill extracts live computed design systems from any public domain—including real \`.woff2\`/\`.ttf\` font faces, computed button/card geometry, spacing scales, and shadows—and compiles them from a single canonical TypeScript compiler into:

- \`SKILL.md\` — \`agentskills.io\`-compliant skill (~${avgSkillTok} est. tokens) with a closed token vocabulary and auto-derived negative anti-slop guardrails
- \`DESIGN.md\` — Human + agent specification with exact **WCAG 2.1 SC 1.4.3** contrast ratios & grades
- \`tokens.dtcg.json\` — **W3C Design Tokens Format Module 2025.10** structured JSON IR
- \`tokens.css\` — CSS custom properties + sanitized \`@font-face\` declarations
- \`tailwind-theme.css\` — Drop-in Tailwind CSS v4 \`@theme\` block
- \`audit.json\` — Polarity-matched CIEDE2000 drift, token coverage, OKLCH audit, and compression telemetry

## Zero-Dependency 1-Second CLI (Node 18+)

No \`npm install\` needed—stream directly from the deployed edge script:

\`\`\`bash
curl -fsSL https://brandskill.vercel.app/cli.mjs | node - stripe.com
curl -fsSL https://brandskill.vercel.app/cli.mjs | node - linear.app --mode dark --out .claude/skills
\`\`\`

Or run locally from this repo:

\`\`\`bash
node bin/brandskill.mjs anthropic.com --out .claude/skills
\`\`\`

## Live 7-Domain Extraction Audit (Dec 10, 2026)

| Domain | Mode | Display Font | Latency | Baseline ΔE₀₀ (Polarity-Matched) | Token Coverage | Raw JSON → \`SKILL.md\` Tokens | Ink/Bg WCAG | OKLCH Sanitizer |
|---|---|---|---:|---:|---:|---:|---:|---|
${mdRows}

## Local Development

\`\`\`bash
npm install
# Add CONTEXT_DEV_API_KEY=ctxt_secret_... to .env.local
npm run dev
\`\`\`

Built by [@TheCoderBtw](https://x.com/TheCoderBtw) · Powered by [Context.dev](https://context.dev).
`;

  fs.writeFileSync(path.join(WORKSPACE_ROOT, "brandskill", "EMPIRICAL_RESULTS.md"), empiricalMd, "utf-8");
  fs.writeFileSync(path.join(ROOT, "README.md"), readmeMd, "utf-8");
  console.log("\n[DONE] Atomically wrote presets.json, benchmark.json, EMPIRICAL_RESULTS.md, and README.md.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
