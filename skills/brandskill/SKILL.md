---
name: brandskill
description: Compile a real website's brand into grounded design tokens and guardrails. Use before writing any UI for a known brand — extract via MCP tools or the local CLI, then anchor colors, fonts, radii, and spacing to the generated kit instead of guessing.
---

# BrandSkill

Turn a live domain (or an offline fixture) into a grounded agent design
system: exact colors, fonts, radii, spacing, shadows, and WCAG contrast —
never guessed.

## When to use

Invoke BrandSkill **before writing UI** for any known brand, product, or
domain. Also use it when a user asks to match, restyle to, or audit against
a site's real visual identity.

## Tools

### MCP tools

When the `brandskill` MCP server is configured (see `.mcp.json`), use:

- `brandskill_extract` — extract a domain's live brand/styleguide data.
  Requires `CONTEXT_API_KEY` (from [Context.dev](https://context.dev)) for
  live extraction. Offline fixture mode needs zero network calls.
- `brandskill_generate` — compile extracted data (or a fixture) into a
  BrandSkill kit on disk.
- `brandskill_inspect` — read an existing kit directory or fixture and
  report palette, typography, logo assets, WCAG ratios, and tokens.

### CLI equivalents

```bash
# Live compile (requires CONTEXT_API_KEY from Context.dev)
node bin/brandskill.cjs compile stripe.com --mode light

# Offline — zero network calls, deterministic fixture snapshot
node bin/brandskill.cjs compile --offline --fixture linear.app

# Inspect a kit or fixture
node bin/brandskill.cjs inspect --fixture linear.app
node bin/brandskill.cjs inspect ./path/to/kit --json
```

`install`, `mcp`, `compile`, and `inspect` are subcommands of
`bin/brandskill.cjs`. The legacy `<domain>` and `gate` commands still work.

## Generated kit artifacts

A generated BrandSkill kit produces seven files:

- `SKILL.md` — this skill, compiled for the specific brand
- `BRAND.md` — brand summary (palette, typography, voice of the visuals)
- `DESIGN.md` — human + agent specification with exact WCAG 2.1 ratios
- `tokens.css` — CSS custom properties and `@font-face` declarations
- `tailwind-theme.css` — drop-in Tailwind CSS v4 `@theme` block
- `tokens.dtcg.json` — W3C Design Tokens Format Module 2025.10 JSON
- `audit.json` — drift/coverage/WCAG/OKLCH audit telemetry

## Mandatory workflow

1. **Load and inspect the brand kit before writing any UI.** Run
   `brandskill_inspect` or `node bin/brandskill.cjs inspect <kitDir>`
   (or `--fixture <name>` offline) and read the palette, typography,
   and WCAG results first.
2. **Anchor colors to exact tokens** from `tokens.css` /
   `tokens.dtcg.json`. Never guess brand colors or fonts, and never
   substitute a "close enough" hex.
3. **Use extracted fonts, radii, and spacing** from the kit. Prefer the
   emitted `@font-face` rules and the Tailwind theme over ad-hoc values.
4. **Enforce WCAG contrast.** Check text/background pairs against the
   ratios in `DESIGN.md` / `audit.json` (target AA minimum, AAA where
   the kit provides it) before shipping UI.
5. **Respect the anti-slop guardrails** encoded in the kit's `SKILL.md`:
   polarity-matched defaults, no generic purple gradients or stock
   shadow/radius values where the brand specifies its own.

## Environment and limitations

- Live domain extraction requires `CONTEXT_API_KEY` from
  [Context.dev](https://context.dev) (`CONTEXT_DEV_API_KEY` is also
  accepted). Without it, live extraction returns an actionable error.
- Offline fixture mode works with zero network calls and no key.
  Fixtures are deterministic snapshots for testing and demos, not live
  site fetches.
- Font URLs in extracted CSS depend on the source domain's font host (or
  the font proxy) when rendered in browsers.
