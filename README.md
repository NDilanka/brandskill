# BrandSkill — URL to Grounded Agent Design System Compiler

> Live Web Arena: **https://brandskill.vercel.app**
> Powered by **[Context.dev](https://context.dev)** (`brand.retrieve` + `web.extractStyleguide`)

BrandSkill extracts live computed design systems from any public domain—including real `.woff2`/`.ttf` font faces, computed button/card geometry, spacing scales, and shadows—and compiles them from a single canonical TypeScript compiler into:

- `SKILL.md` — `agentskills.io`-compliant skill (~1531 est. tokens) with a closed token vocabulary and auto-derived negative anti-slop guardrails
- `DESIGN.md` — Human + agent specification with exact **WCAG 2.1 SC 1.4.3** contrast ratios & grades
- `tokens.dtcg.json` — **W3C Design Tokens Format Module 2025.10** structured JSON IR
- `tokens.css` — CSS custom properties + sanitized `@font-face` declarations
- `tailwind-theme.css` — Drop-in Tailwind CSS v4 `@theme` block
- `audit.json` — Polarity-matched CIEDE2000 drift, token coverage, OKLCH audit, and compression telemetry

## Zero-Dependency 1-Second CLI (Node 18+)

No `npm install` needed—stream directly from the deployed edge script:

```bash
curl -fsSL https://brandskill.vercel.app/cli.js | node - stripe.com
curl -fsSL https://brandskill.vercel.app/cli.js | node - linear.app --mode dark --out .claude/skills
```

Or run locally from this repo:

```bash
node bin/brandskill.cjs anthropic.com --out .claude/skills
```

## Live 7-Domain Extraction Audit (Dec 10, 2026)

| Domain | Mode | Display Font | Latency | Baseline ΔE₀₀ (Polarity-Matched) | Token Coverage | Raw JSON → `SKILL.md` Tokens | Ink/Bg WCAG | OKLCH Sanitizer |
|---|---|---|---:|---:|---:|---:|---:|---|
| `linear.app` | dark | `Inter Variable` (8 faces) | 1.95s | `14.2` (dark) | 8/8 | `5,347 → 1770` (**66.9%**) | 18.73:1 (AAA) | Clean |
| `stripe.com` | light | `sohne-var` (2 faces) | 0.48s | `2.5` (light) | 8/8 | `2,193 → 1261` (**42.5%**) | 17.37:1 (AAA) | Repaired `#000eff` → `#061b31` |
| `anthropic.com` | light | `anthropicSerif` (6 faces) | 0.49s | `21.0` (light) | 8/8 | `2,280 → 1601` (**29.8%**) | 17.5:1 (AAA) | Clean |
| `vercel.com` | dark | `GeistSans` (6 faces) | 0.54s | `23.9` (dark) | 8/8 | `3,369 → 1499` (**55.5%**) | 17.94:1 (AAA) | Clean |
| `raycast.com` | dark | `Inter` (5 faces) | 0.53s | `21.9` (dark) | 8/8 | `3,703 → 1446` (**61%**) | 20.04:1 (AAA) | Clean |
| `supabase.com` | dark | `Manrope` (12 faces) | 0.57s | `24.6` (dark) | 8/8 | `6,096 → 1837` (**69.9%**) | 15.99:1 (AAA) | Clean |
| `context.dev` | light | `rethinkSans` (2 faces) | 0.47s | `15.7` (light) | 8/8 | `2,283 → 1306` (**42.8%**) | 21:1 (AAA) | Clean |

## Local Development

```bash
npm install
# Add CONTEXT_DEV_API_KEY=ctxt_secret_... to .env.local
npm run dev
```

Built by [@TheCoderBtw](https://x.com/TheCoderBtw) · Powered by [Context.dev](https://context.dev).
