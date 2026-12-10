"use client";

import { useEffect, useState } from "react";
import { wcagContrast, type CompiledAudit } from "@/lib/compiler";
import { ctaNeedsBorder, LIVE_SITE_CAPTURES, type PreviewKind, type PreviewTheme } from "@/lib/brand-ui";

interface BaselineTokens {
  canvas: string;
  surface: string;
  ink: string;
  accent: string;
  border: string;
  cta_bg: string;
  cta_ink: string;
  button_radius: string;
  card_radius: string;
}

interface Props {
  variant: "baseline" | "compiled";
  kind: PreviewKind;
  theme: PreviewTheme;
  audit: CompiledAudit;
  baseline: BaselineTokens;
  headline: string;
  description: string;
  billing: "monthly" | "annual";
  onBillingChange: (next: "monthly" | "annual") => void;
  fontLive: boolean;
  cacheStatus: string;
  compact?: boolean;
}

const fmt = (n: number) => n.toLocaleString("en-US");

/**
 * Renders the baseline (generic Tailwind defaults of matching polarity) or the compiled brand bundle.
 * Hero and Pricing share identical structure & copy so typography, colour, radii and shadows compare
 * cleanly pixel-for-pixel; Telemetry compares real uncompiled drift against compiled verification.
 */
export default function SharedPreviewSurface({
  variant,
  kind,
  theme,
  audit,
  baseline,
  headline,
  description,
  billing,
  onBillingChange,
  fontLive,
  cacheStatus,
  compact = false,
}: Props) {
  const [logoFailed, setLogoFailed] = useState(false);
  useEffect(() => setLogoFailed(false), [theme.logoUrl]);

  const isCompiled = variant === "compiled";
  const em = audit.empirical_metrics;
  const needsLightPill = !theme.isLight && (theme.logoMode === "light" || theme.logoMode === "has_opaque_background");
  const needsDarkPill = theme.isLight && theme.logoMode === "dark";
  const ctaBorder = ctaNeedsBorder(theme) ? `1px solid ${theme.border}` : "1px solid transparent";

  const cta = {
    backgroundColor: theme.ctaBg,
    color: theme.ctaInk,
    border: ctaBorder,
    borderRadius: theme.ctaRadius,
    boxShadow: theme.ctaShadow,
    fontFamily: theme.bodyFont,
  };
  const ghost = {
    color: theme.ink,
    backgroundColor: "transparent",
    border: `1px solid ${theme.border}`,
    borderRadius: theme.ctaRadius,
    fontFamily: theme.bodyFont,
  };
  const card = {
    backgroundColor: theme.surface,
    border: `1px solid ${theme.border}`,
    borderRadius: theme.cardRadius,
    boxShadow: theme.cardShadow,
  };
  const chip = {
    borderRadius: theme.ctaRadius,
    border: `1px solid ${theme.border}`,
    color: theme.accentTextSafe,
    fontFamily: theme.monoFont,
  };

  const heroArt = theme.isLight ? "/images/art/preview-light.webp" : "/images/art/preview-dark.webp";
  const siteCapture = LIVE_SITE_CAPTURES[audit.domain] ?? null;

  const baseInkContrast = wcagContrast(baseline.ink, baseline.canvas);
  const kpis: Array<[string, string]> = isCompiled
    ? [
        [`${audit.wcag[0]?.ratio ?? baseInkContrast}:1`, `Ink (${audit.wcag[0]?.grade ?? "AAA"})`],
        [`${em.skill_est_tokens}`, "SKILL tokens"],
        [audit.geometry.button_radius, "CTA radius"],
      ]
    : [
        [`${baseInkContrast}:1`, "Ink contrast"],
        ["Default", "Token set"],
        [baseline.button_radius, "CTA radius"],
      ];

  const driftChannels: Array<{ label: string; baseHex: string; compiledHex: string; de: number }> = [
    { label: "Canvas", baseHex: baseline.canvas, compiledHex: audit.colors.canvas, de: em.baseline_delta_e_2000.canvas },
    { label: "Surface", baseHex: baseline.surface, compiledHex: audit.colors.surface, de: em.baseline_delta_e_2000.surface },
    { label: "Ink", baseHex: baseline.ink, compiledHex: audit.colors.ink, de: em.baseline_delta_e_2000.ink },
    { label: "Accent", baseHex: baseline.accent, compiledHex: audit.colors.accent, de: em.baseline_delta_e_2000.accent },
    { label: "CTA Bg", baseHex: baseline.cta_bg, compiledHex: audit.colors.cta_bg, de: em.baseline_delta_e_2000.cta_bg },
  ];

  const price = billing === "annual" ? "$39" : "$49";

  return (
    <div
      className={`morph-preview morph-preview--${kind}${compact ? " is-compact" : ""}`}
      style={{ backgroundColor: theme.canvas, color: theme.ink, fontFamily: theme.bodyFont }}
    >
      {kind === "hero" && (
        <div className="morph-preview__stack">
          <div className="morph-preview__top">
            <span className="morph-preview__badge" style={{ ...chip, backgroundColor: theme.surface }}>
              <i style={{ backgroundColor: theme.accent }} />
              <span>{theme.badgeText}</span>
            </span>
            {theme.logoUrl && !logoFailed ? (
              <span
                className="morph-preview__logo"
                style={{
                  backgroundColor: needsLightPill ? "rgba(255,255,255,0.92)" : needsDarkPill ? "rgba(12,14,18,0.9)" : "transparent",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={theme.logoUrl}
                  alt={`${audit.title} logo`}
                  width={96}
                  height={16}
                  loading="lazy"
                  decoding="async"
                  onError={() => setLogoFailed(true)}
                />
              </span>
            ) : (
              <span className="morph-preview__name" style={{ fontFamily: theme.monoFont }}>
                {audit.title}
              </span>
            )}
          </div>

          <p
            className="morph-preview__headline"
            style={{
              fontFamily: theme.displayFont,
              fontSize: `${theme.h1SizePx}px`,
              fontWeight: theme.h1Weight,
              letterSpacing: theme.h1Tracking,
            }}
          >
            {headline}
          </p>

          <p className="morph-preview__desc" style={{ fontWeight: theme.bodyWeight }}>
            {description}
          </p>

          <div className="morph-preview__actions">
            <button type="button" className="morph-preview__cta" style={cta} tabIndex={-1}>
              Get started
            </button>
            <button type="button" className="morph-preview__cta morph-preview__cta--ghost" style={ghost} tabIndex={-1}>
              Read the docs
            </button>
          </div>

          <div className="morph-preview__plate" style={card}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={heroArt} alt="" className="morph-preview__plate-img" loading="lazy" decoding="async" />
            <div className="morph-preview__plate-bar" style={{ backgroundColor: theme.surface, borderTop: `1px solid ${theme.border}` }}>
              <span className="morph-preview__plate-swatches" aria-hidden="true">
                <i style={{ backgroundColor: theme.canvas, borderColor: theme.border }} />
                <i style={{ backgroundColor: theme.accent, borderColor: theme.border }} />
                <i style={{ backgroundColor: theme.ctaBg, borderColor: theme.border }} />
              </span>
              <span className="morph-preview__plate-meta" style={{ fontFamily: theme.monoFont }}>
                {isCompiled
                  ? `${audit.typography.display_font} · ${audit.geometry.button_radius}`
                  : `system-ui · ${baseline.button_radius}`}
              </span>
            </div>
          </div>

          <div className="morph-preview__kpis">
            {kpis.map(([val, lbl]) => (
              <div key={lbl} className="morph-preview__kpi" style={card}>
                <span style={{ color: theme.accentTextSafe, fontFamily: theme.monoFont }}>{val}</span>
                <small>{lbl}</small>
              </div>
            ))}
          </div>
        </div>
      )}

      {kind === "dashboard" && (
        <div className="morph-preview__stack morph-preview__stack--tel">
          <div className="morph-preview__card morph-preview__card--tel" style={card}>
            <div className="morph-preview__top">
              <span className="morph-preview__plan" style={{ fontFamily: theme.displayFont, fontWeight: theme.h1Weight }}>
                {isCompiled ? `${audit.title} telemetry` : "Baseline drift audit"}
              </span>
              <span className="morph-preview__chip" style={{ ...chip, backgroundColor: theme.canvas }}>
                <i style={{ backgroundColor: theme.accent }} />
                {isCompiled ? cacheStatus : "Uncompiled"}
              </span>
            </div>

            <div className="morph-preview__statrow">
              {isCompiled ? (
                <>
                  <div className="morph-preview__stat" style={{ backgroundColor: theme.canvas, border: `1px solid ${theme.border}`, borderRadius: theme.cardRadius }}>
                    <b style={{ color: theme.accentTextSafe, fontFamily: theme.monoFont }}>
                      {em.token_coverage_extracted}/{em.token_coverage_total}
                    </b>
                    <small>Tokens bound</small>
                  </div>
                  <div className="morph-preview__stat" style={{ backgroundColor: theme.canvas, border: `1px solid ${theme.border}`, borderRadius: theme.cardRadius }}>
                    <b style={{ fontFamily: theme.monoFont }}>-{em.json_to_skill_compression_pct}%</b>
                    <small>Smaller SKILL</small>
                  </div>
                  <div className="morph-preview__stat" style={{ backgroundColor: theme.canvas, border: `1px solid ${theme.border}`, borderRadius: theme.cardRadius }}>
                    <b style={{ fontFamily: theme.monoFont }}>{audit.wcag[0]?.ratio}:1</b>
                    <small>WCAG {audit.wcag[0]?.grade}</small>
                  </div>
                </>
              ) : (
                <>
                  <div className="morph-preview__stat" style={{ backgroundColor: theme.canvas, border: `1px solid ${theme.border}`, borderRadius: theme.cardRadius }}>
                    <b style={{ color: theme.accentTextSafe, fontFamily: theme.monoFont }}>
                      ΔE {em.baseline_mean_delta_e.toFixed(1)}
                    </b>
                    <small>Brand drift</small>
                  </div>
                  <div className="morph-preview__stat" style={{ backgroundColor: theme.canvas, border: `1px solid ${theme.border}`, borderRadius: theme.cardRadius }}>
                    <b style={{ fontFamily: theme.monoFont }}>0/8</b>
                    <small>Tokens bound</small>
                  </div>
                  <div className="morph-preview__stat" style={{ backgroundColor: theme.canvas, border: `1px solid ${theme.border}`, borderRadius: theme.cardRadius }}>
                    <b style={{ fontFamily: theme.monoFont }}>{fmt(em.raw_context_json_est_tokens)}</b>
                    <small>Raw JSON tok</small>
                  </div>
                </>
              )}
            </div>

            {isCompiled ? (
              <div className="morph-preview__meters">
                {audit.wcag.map((pair) => (
                  <div key={pair.pair} className="morph-preview__meter">
                    <div className="morph-preview__meter-head">
                      <span className="morph-preview__meter-lbl">
                        <span
                          className="morph-preview__pairdot"
                          style={{ backgroundColor: pair.bg, color: pair.fg, borderColor: theme.border }}
                          aria-hidden="true"
                        >
                          A
                        </span>
                        {pair.pair}
                      </span>
                      <span className="morph-preview__meter-val" style={{ fontFamily: theme.monoFont }}>
                        {pair.ratio}:1 <em>{pair.grade}</em>
                      </span>
                    </div>
                    <span className="morph-preview__track" style={{ borderRadius: theme.ctaRadius, backgroundColor: theme.border }}>
                      <i
                        style={{
                          width: `${Math.max(6, Math.min(100, (pair.ratio / 21) * 100))}%`,
                          backgroundColor: theme.accent,
                          borderRadius: theme.ctaRadius,
                        }}
                      />
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="morph-preview__meters">
                {driftChannels.map((ch) => (
                  <div key={ch.label} className="morph-preview__meter">
                    <div className="morph-preview__meter-head">
                      <span className="morph-preview__meter-lbl">
                        <span
                          className="morph-preview__swatchdot"
                          style={{ backgroundColor: ch.baseHex, borderColor: theme.border }}
                          aria-hidden="true"
                        />
                        {ch.label}
                        <code style={{ fontFamily: theme.monoFont }}>{ch.baseHex}</code>
                      </span>
                      <span className="morph-preview__meter-val" style={{ fontFamily: theme.monoFont }}>
                        ΔE {ch.de.toFixed(1)}
                      </span>
                    </div>
                    <span className="morph-preview__track" style={{ borderRadius: theme.ctaRadius, backgroundColor: theme.border }}>
                      <i
                        style={{
                          width: `${Math.max(5, Math.min(100, (ch.de / 50) * 100))}%`,
                          backgroundColor: theme.accent,
                          borderRadius: theme.ctaRadius,
                        }}
                      />
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="morph-preview__specfoot" style={{ borderTop: `1px solid ${theme.border}`, fontFamily: theme.monoFont }}>
              {isCompiled ? (
                <>
                  <span>
                    {audit.typography.display_font} ({audit.typography.emitted_font_faces} faces{fontLive ? " · live" : ""})
                  </span>
                  <span>
                    {audit.colors.ink_sanitized
                      ? `ink ${audit.colors.raw_ink} → ${audit.colors.ink}`
                      : `CTA ${audit.geometry.button_radius} · Card ${audit.geometry.card_radius}`}
                  </span>
                </>
              ) : (
                <>
                  <span>ui-sans-serif (fallback 700)</span>
                  <span>
                    CTA {baseline.button_radius} · indigo shadow
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {kind === "pricing" && (
        <div className="morph-preview__card morph-preview__card--pricing" style={card}>
          <div className="morph-preview__pricing-art" style={{ borderRadius: `calc(${theme.cardRadius} - 2px)` }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={heroArt} alt="" loading="lazy" decoding="async" />
            <div className="morph-preview__billing" role="group" aria-label="Billing interval" style={{ backgroundColor: theme.canvas, borderColor: theme.border, borderRadius: theme.ctaRadius }}>
              <button
                type="button"
                className="morph-preview__billbtn"
                aria-pressed={billing === "monthly"}
                onClick={() => onBillingChange("monthly")}
                style={
                  billing === "monthly"
                    ? { backgroundColor: theme.ctaBg, color: theme.ctaInk, borderRadius: theme.ctaRadius }
                    : { color: theme.ink }
                }
              >
                Monthly
              </button>
              <button
                type="button"
                className="morph-preview__billbtn"
                aria-pressed={billing === "annual"}
                onClick={() => onBillingChange("annual")}
                style={
                  billing === "annual"
                    ? { backgroundColor: theme.ctaBg, color: theme.ctaInk, borderRadius: theme.ctaRadius }
                    : { color: theme.ink }
                }
              >
                Annual -20%
              </button>
            </div>
          </div>

          <div className="morph-preview__top">
            <span className="morph-preview__plan" style={{ fontFamily: theme.displayFont, fontWeight: theme.h1Weight }}>
              Team plan
            </span>
            <span className="morph-preview__chip" style={chip}>
              {isCompiled ? audit.domain : "Tailwind default"}
            </span>
          </div>

          <p className="morph-preview__price">
            <span style={{ fontFamily: theme.displayFont, fontWeight: theme.h1Weight, letterSpacing: theme.h1Tracking }}>{price}</span>
            <small>per seat / month</small>
          </p>

          <ul className="morph-preview__list">
            {["Unlimited compiled workspaces", "Live font proxy and DTCG export", "WCAG contrast and anti-slop lint", "CLI and GitHub Actions sync"].map((item) => (
              <li key={item}>
                <svg viewBox="0 0 16 16" aria-hidden="true" style={{ color: theme.accentTextSafe }}>
                  <path d="m3.5 8.4 2.8 2.8 6.2-6.4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <button type="button" className="morph-preview__cta morph-preview__cta--full" style={cta} tabIndex={-1}>
            Choose the team plan
          </button>
        </div>
      )}

      {kind === "site" && (
        <div className="morph-preview__stack morph-preview__stack--site">
          {!isCompiled ? (
            <div className="morph-preview__siteframe" style={{ borderColor: theme.border, borderRadius: theme.cardRadius }}>
              <div className="morph-preview__sitebar" style={{ backgroundColor: theme.surface, borderBottom: `1px solid ${theme.border}`, fontFamily: theme.monoFont }}>
                <span className="morph-preview__sitedots" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                <span>https://{audit.domain}</span>
                <span>{siteCapture ? "Live capture" : "Studio plate"}</span>
              </div>
              <div className="morph-preview__siteimg">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={siteCapture ?? heroArt}
                  alt={`Captured reference of ${audit.domain}`}
                  loading="lazy"
                  decoding="async"
                />
              </div>
            </div>
          ) : (
            <div className="morph-preview__card morph-preview__dna-card" style={card}>
              <div className="morph-preview__top">
                <span className="morph-preview__badge" style={{ ...chip, backgroundColor: theme.canvas }}>
                  <i style={{ backgroundColor: theme.accent }} />
                  <span>Extracted Brand DNA</span>
                </span>
                <span className="morph-preview__name" style={{ fontFamily: theme.monoFont }}>
                  {audit.extract_latency_sec.toFixed(2)}s
                </span>
              </div>

              <div className="morph-preview__specimen" style={{ backgroundColor: theme.canvas, border: `1px solid ${theme.border}`, borderRadius: theme.cardRadius }}>
                <span
                  className="morph-preview__glyph"
                  style={{ fontFamily: theme.displayFont, fontWeight: theme.h1Weight, letterSpacing: theme.h1Tracking }}
                >
                  Aa
                </span>
                <div className="morph-preview__specimen-meta">
                  <strong style={{ fontFamily: theme.displayFont, fontWeight: theme.h1Weight }}>{audit.typography.display_font}</strong>
                  <span style={{ fontFamily: theme.monoFont }}>
                    H1 {audit.typography.h1.size} / w{audit.typography.h1.weight} / {audit.typography.h1.letter_spacing}
                  </span>
                  <span style={{ fontFamily: theme.monoFont }}>
                    Body {audit.typography.body_font} {audit.typography.body.size} · {audit.typography.emitted_font_faces} faces
                  </span>
                </div>
              </div>

              <div className="morph-preview__palette-strip">
                {[
                  ["Canvas", audit.colors.canvas],
                  ["Surface", audit.colors.surface],
                  ["Ink", audit.colors.ink],
                  ["Accent", audit.colors.accent],
                  ["CTA", audit.colors.cta_bg],
                ].map(([lbl, hex]) => (
                  <div key={lbl} className="morph-preview__pal-item">
                    <span className="morph-preview__pal-chip" style={{ backgroundColor: hex, borderColor: theme.border, borderRadius: theme.ctaRadius }} />
                    <small>{lbl}</small>
                    <code style={{ fontFamily: theme.monoFont }}>{hex}</code>
                  </div>
                ))}
              </div>

              <div className="morph-preview__specfoot" style={{ borderTop: `1px solid ${theme.border}`, fontFamily: theme.monoFont }}>
                <span>Btn radius {audit.geometry.button_radius}</span>
                <span>Card radius {audit.geometry.card_radius}</span>
                <span>SKILL {em.skill_est_tokens} tok</span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
