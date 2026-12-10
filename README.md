# BrandSkill — URL to Grounded Agent Design System Compiler

> Compile any live domain into a **W3C DTCG 2025.10** token IR, **CSS Color 4 OKLCH** palette, **WCAG 2.1 SC 1.4.3** contrast audit, real extracted `@font-face` CSS, Tailwind v4 `@theme`, and an `agentskills.io`-compliant **`SKILL.md`** with negative anti-slop guardrails — powered by **[Context.dev](https://context.dev)**.

## Quick Start (CLI — Works in Claude Code, Cursor, Antigravity, Droid)

```bash
npx github:NDilanka/brandskill stripe.com
npx github:NDilanka/brandskill linear.app --mode dark
npx github:NDilanka/brandskill anthropic.com --out .claude/skills
```

Generates 6 deterministic artifacts inside `.claude/skills/<brand>-design-system/`:
- `SKILL.md` — Closed token vocabulary + negative anti-slop guardrails (~550 tokens)
- `DESIGN.md` — Full human + agent spec with WCAG 2.1 luminance contrast ratios
- `tokens.dtcg.json` — Strict W3C Design Tokens Format Module 2025.10 IR
- `tokens.css` — CSS custom properties + real extracted `.woff2`/`.ttf` `@font-face` rules
- `tailwind-theme.css` — Drop-in Tailwind CSS v4 `@theme`
- `audit.json` — CIEDE2000 ($\Delta E_{00}$) drift metrics, OKLCH stats, and context compression ratio

## Live Empirical Benchmark (7 Production Domains · Dec 10, 2026)

| Domain | Mode | Display Font | Context.dev Latency | Perceptual Drift $\Delta E_{00}$ (AI Slop → Skill) | Raw HTML → `SKILL.md` Tokens | Context Compression |
|---|---|---|---:|---:|---:|---:|
| `linear.app` | dark | `Inter Variable` | 2.90s | `14.2 → 0.0` | `257,966 → 644` | **99.75%** |
| `stripe.com` | light | `sohne-var` | 3.10s | `54.8 → 0.0` | `167,254 → 568` | **99.66%** |
| `vercel.com` | dark | `GeistSans` | 1.42s | `23.9 → 0.0` | `154,133 → 576` | **99.63%** |
| `anthropic.com` | light | `anthropicSerif` | 3.63s | `68.7 → 0.0` | `48,839 → 619` | **98.73%** |
| `raycast.com` | dark | `Inter` | 8.92s | `21.9 → 0.0` | `157,410 → 551` | **99.65%** |
| `supabase.com` | dark | `Manrope` | 2.09s | `24.6 → 0.0` | `338,976 → 514` | **99.85%** |
| `context.dev` | dark | `rethinkSans` | 3.10s | `63.3 → 0.0` | `329,026 → 709` | **99.78%** |

*Empirical edge case caught & repaired:* On `stripe.com`, computed style extraction captured hyper-saturated link blue (`#000eff`, OKLCH chroma `C > 0.14`) as text ink; BrandSkill's **OKLCH Chroma Ink Sanitizer** automatically detected the anomaly and repaired primary body ink to `#0a2540`.

## Local Development

```bash
npm install
# Add CONTEXT_DEV_API_KEY=ctxt_secret_... to .env.local
npm run dev
```

Built by [@TheCoderBtw](https://x.com/TheCoderBtw) · Powered by [Context.dev](https://context.dev).
