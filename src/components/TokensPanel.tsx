"use client";

import { useState } from "react";
import { useBrand } from "@/lib/brand-store";
import { useCopy } from "@/components/useCopy";

export default function TokensPanel() {
  const { bundle } = useBrand();
  const a = bundle.audit;
  const [copied, copy] = useCopy();
  const [pane, setPane] = useState<"colours" | "rules">("colours");
  const swatches: Array<[string, string, string]> = [
    ["Canvas", a.colors.canvas, a.colors.canvas_oklch],
    ["Surface", a.colors.surface, a.colors.surface_oklch],
    ["Ink", a.colors.ink, a.colors.ink_oklch],
    ["Accent", a.colors.accent, a.colors.accent_oklch],
    ["CTA background", a.colors.cta_bg, a.colors.cta_bg_oklch],
    ["CTA ink", a.colors.cta_ink, a.colors.cta_ink_oklch],
  ];

  return (
    <div className="ui ui-panel tokens-win fill" data-pane={pane} aria-label={`Tokens and guardrails for ${a.domain}`}>
      <div className="ui-win__bar">
        <span className="ui-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="ui-win__crumb">
          Tokens <i>/</i> <b>{a.domain}</b>
        </span>
        <span className="ui-spacer" />
        {a.colors.ink_sanitized ? (
          <span className="tokens-win__note">
            Ink sanitized {a.colors.raw_ink} to {a.colors.ink}
          </span>
        ) : (
          <span className="tokens-win__note">
            {a.typography.display_font} · {a.typography.emitted_font_faces} faces · {a.wcag[0]?.ratio}:1 {a.wcag[0]?.grade}
          </span>
        )}
      </div>
      <div className="tokens-win__switch" role="group" aria-label="Show">
        <button type="button" className="arena-chip" data-tokens-pane="colours" aria-pressed={pane === "colours"} onClick={() => setPane("colours")}>
          Colours
        </button>
        <button type="button" className="arena-chip" data-tokens-pane="rules" aria-pressed={pane === "rules"} onClick={() => setPane("rules")}>
          Guardrails
        </button>
      </div>
      <div className="tokens-win__body">
        <div className="tokens-win__col tokens-win__col--colours">
          <div
            className="type-specimen"
            style={{
              backgroundColor: a.colors.canvas,
              color: a.colors.ink,
              borderColor: a.colors.border,
            }}
          >
            <span
              className="type-specimen__glyph"
              style={{
                fontFamily: `"${a.typography.display_font}", ui-sans-serif, system-ui, sans-serif`,
                fontWeight: a.typography.h1.weight,
              }}
            >
              Aa
            </span>
            <div className="type-specimen__meta">
              <strong style={{ fontFamily: `"${a.typography.display_font}", ui-sans-serif, system-ui, sans-serif` }}>
                {a.typography.display_font}
              </strong>
              <span>
                H1 {a.typography.h1.size} / w{a.typography.h1.weight} / {a.typography.h1.letter_spacing}
              </span>
              <span>
                Body {a.typography.body_font} {a.typography.body.size} · Mono {a.typography.mono_font}
              </span>
            </div>
          </div>

          <p className="tokens-win__label">Colour tokens, hex and OKLCH</p>
          <ul className="swatches">
            {swatches.map(([role, hex, oklch]) => (
              <li key={role} className="swatch">
                <span className="swatch__chip" style={{ backgroundColor: hex }} aria-hidden="true" />
                <span className="swatch__role">{role}</span>
                <button type="button" className="swatch__copy" onClick={() => copy(`hex-${role}`, hex)} aria-label={`Copy ${role} hex ${hex}`}>
                  {copied === `hex-${role}` ? "Copied" : hex}
                </button>
                <button
                  type="button"
                  className="swatch__copy swatch__copy--oklch"
                  onClick={() => copy(`ok-${role}`, oklch)}
                  aria-label={`Copy ${role} OKLCH ${oklch}`}
                >
                  {copied === `ok-${role}` ? "Copied" : oklch}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="tokens-win__col tokens-win__col--rules">
          <p className="tokens-win__label">Guardrails written into SKILL.md</p>
          <ol className="rules">
            {a.anti_slop_rules.map((rule, i) => (
              <li key={i}>
                <span className="rules__n">{String(i + 1).padStart(2, "0")}</span>
                <span>{rule}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
