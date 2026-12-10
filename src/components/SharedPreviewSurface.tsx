"use client";

import { useEffect, useState } from "react";
import { ctaNeedsBorder, type PreviewKind, type PreviewTheme } from "@/lib/brand-ui";

export interface TelemetryRow {
  label: string;
  value: string;
  pct: number;
}

interface Props {
  kind: PreviewKind;
  theme: PreviewTheme;
  title: string;
  headline: string;
  description: string;
  kpis: Array<[string, string]>;
  telemetry: TelemetryRow[];
  telemetryStatus: string;
}

/**
 * Rendered identically for the baseline (generic Tailwind defaults of the same polarity) and the
 * compiled bundle: only the theme differs, never the markup or the copy.
 */
export default function SharedPreviewSurface({
  kind,
  theme,
  title,
  headline,
  description,
  kpis,
  telemetry,
  telemetryStatus,
}: Props) {
  const [logoFailed, setLogoFailed] = useState(false);
  useEffect(() => setLogoFailed(false), [theme.logoUrl]);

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

  return (
    <div
      className={`morph-preview morph-preview--${kind}`}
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
                  alt={`${title} logo`}
                  width={96}
                  height={16}
                  loading="lazy"
                  decoding="async"
                  onError={() => setLogoFailed(true)}
                />
              </span>
            ) : (
              <span className="morph-preview__name" style={{ fontFamily: theme.monoFont }}>
                {title}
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
            <span className="morph-preview__cta" role="presentation" style={cta}>
              Get started
            </span>
            <span className="morph-preview__cta morph-preview__cta--ghost" role="presentation" style={ghost}>
              Read the docs
            </span>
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

      {kind === "pricing" && (
        <div className="morph-preview__card" style={card}>
          <div className="morph-preview__top">
            <span className="morph-preview__plan" style={{ fontFamily: theme.displayFont, fontWeight: theme.h1Weight }}>
              Team plan
            </span>
            <span className="morph-preview__chip" style={chip}>
              Sample
            </span>
          </div>
          <p className="morph-preview__price">
            <span style={{ fontFamily: theme.displayFont, fontWeight: theme.h1Weight, letterSpacing: theme.h1Tracking }}>$49</span>
            <small>per month</small>
          </p>
          <ul className="morph-preview__list">
            {["Unlimited projects", "Webhooks and API access", "Roles and audit log"].map((item) => (
              <li key={item}>
                <svg viewBox="0 0 16 16" aria-hidden="true" style={{ color: theme.accentTextSafe }}>
                  <path d="m3.5 8.4 2.8 2.8 6.2-6.4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <span className="morph-preview__cta morph-preview__cta--full" role="presentation" style={cta}>
            Choose the team plan
          </span>
        </div>
      )}

      {kind === "dashboard" && (
        <div className="morph-preview__card" style={card}>
          <div className="morph-preview__top">
            <span className="morph-preview__plan" style={{ fontFamily: theme.displayFont }}>
              Compile telemetry
            </span>
            <span className="morph-preview__chip" style={chip}>
              <i style={{ backgroundColor: theme.accent }} />
              {telemetryStatus}
            </span>
          </div>
          <div className="morph-preview__meters">
            {telemetry.map((row) => (
              <div key={row.label} className="morph-preview__meter">
                <div>
                  <span>{row.label}</span>
                  <span style={{ fontFamily: theme.monoFont }}>{row.value}</span>
                </div>
                <span className="morph-preview__track" style={{ borderRadius: theme.ctaRadius, backgroundColor: theme.border }}>
                  <i style={{ width: `${Math.max(2, Math.min(100, row.pct))}%`, backgroundColor: theme.accent, borderRadius: theme.ctaRadius }} />
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
