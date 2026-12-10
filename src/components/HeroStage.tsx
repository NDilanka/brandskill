"use client";

import { useBrand } from "@/lib/brand-store";
import { wcagContrast } from "@/lib/compiler";

export default function HeroStage() {
  const { bundle } = useBrand();
  const a = bundle.audit;
  const em = a.empirical_metrics;
  const w0 = a.wcag[0];
  const ctaBorder = wcagContrast(a.colors.cta_bg, a.colors.canvas) < 1.3 ? `1px solid ${a.colors.border}` : "1px solid transparent";

  return (
    <div
      className="hero__window hero-stage"
      role="region"
      aria-label={`BrandSkill live compiler stage showing ${a.domain}: ${em.token_coverage_extracted}/${em.token_coverage_total} token groups, ${a.typography.display_font}, ${em.json_to_skill_compression_pct}% smaller than raw JSON`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/art/hero-optics.webp"
        alt=""
        className="hero-stage__bg"
        width={1408}
        height={768}
        decoding="async"
      />
      <div className="hero-stage__grid">
        <div className="ui ui-panel ui-term hero-stage__term" data-ui="terminal-run">
          <div className="ui-term__head">
            <span className="ui-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className="ui-term__title">brandskill</span>
            <span className="ui-meta">node 18</span>
            <span className="ui-spacer" />
            <span className="ui-chip ui-chip--plain ui-term__branch">{a.mode}</span>
          </div>
          <div className="ui-term__screen" data-term-screen="">
            <div className="ui-term__track" data-term-track="">
              <div className="ui-term__ln ui-term__cmd">
                <span className="ui-term__cwd">~/</span>
                <span className="ui-term__sig">$</span>
                <span className="ui-term__typed" data-term-cmd="">
                  {`curl -fsSL brandskill.vercel.app/cli.js | node - ${a.domain}`}
                </span>
              </div>
              <div className="ui-term__ln ui-term__meter" data-term-out="" data-term-meter="">
                <span className="ui-term__bar" style={{ ["--p" as string]: 1 }}>
                  <i />
                </span>
                <span className="ui-term__count" data-term-count="">
                  {`${em.token_coverage_extracted} of ${em.token_coverage_total} token groups`}
                </span>
              </div>
              <TermStep path="Display font" n={a.typography.display_font} t={`${a.typography.emitted_font_faces} faces`} />
              <TermStep path="Ink" n={a.colors.ink} t={a.colors.ink_sanitized ? "sanitized" : "clean"} />
              <TermStep path="WCAG ink" n={`${w0?.ratio ?? 17}:1`} t={w0?.grade ?? "AAA"} />
              <TermStep path="SKILL.md" n={`${em.skill_est_tokens} tokens`} t={`-${em.json_to_skill_compression_pct}%`} />
              <div className="ui-term__ln ui-term__sum" data-term-out="">
                <span className="ui-term__key">Files</span>
                <span className="ui-term__val">6 written</span>
              </div>
              <div className="ui-term__ln ui-term__done" data-term-out="" data-term-done="">
                <span className="ui-term__ok">
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <path d="m4.5 8.3 2.4 2.4 4.6-5" />
                  </svg>
                </span>
                <b>Done</b>
                <span className="ui-term__dim">in {a.extract_latency_sec.toFixed(2)}s</span>
              </div>
              <div className="ui-term__ln ui-term__cmd" data-term-next="">
                <span className="ui-term__cwd">~/</span>
                <span className="ui-term__sig">$</span>
                <span className="ui-term__typed" />
                <i className="ui-term__caret" aria-hidden="true" />
              </div>
            </div>
          </div>
        </div>

        <div
          className="hero-specimen"
          style={{
            backgroundColor: a.colors.canvas,
            color: a.colors.ink,
            borderColor: a.colors.border,
          }}
        >
          <div className="hero-specimen__top" style={{ borderBottomColor: a.colors.border }}>
            <span className="hero-specimen__pill" style={{ borderColor: a.colors.border, color: a.colors.accent_text_safe }}>
              <i style={{ backgroundColor: a.colors.accent }} />
              {a.domain}
            </span>
            <span className="hero-specimen__delta">ΔE00 {em.baseline_mean_delta_e.toFixed(1)}</span>
          </div>

          <div className="hero-specimen__type">
            <span
              className="hero-specimen__glyph"
              style={{
                fontFamily: `"${a.typography.display_font}", ui-sans-serif, system-ui, sans-serif`,
                fontWeight: a.typography.h1.weight,
              }}
            >
              Aa
            </span>
            <div className="hero-specimen__type-meta">
              <strong style={{ fontFamily: `"${a.typography.display_font}", ui-sans-serif, system-ui, sans-serif` }}>
                {a.typography.display_font}
              </strong>
              <span>
                {a.typography.h1.size} / w{a.typography.h1.weight}
              </span>
              <span>{a.typography.emitted_font_faces} proxied faces</span>
            </div>
          </div>

          <div className="hero-specimen__swatches" aria-hidden="true">
            {[a.colors.canvas, a.colors.surface, a.colors.ink, a.colors.accent, a.colors.cta_bg].map((hex, i) => (
              <span key={`${hex}-${i}`} style={{ backgroundColor: hex, borderColor: a.colors.border }} />
            ))}
          </div>

          <div className="hero-specimen__foot">
            <span
              className="hero-specimen__btn"
              style={{
                backgroundColor: a.colors.cta_bg,
                color: a.colors.cta_ink,
                border: ctaBorder,
                borderRadius: a.geometry.button_radius,
              }}
            >
              CTA · {a.geometry.button_radius}
            </span>
            <span className="hero-specimen__grade">
              {w0?.ratio}:1 {w0?.grade}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function TermStep({ path, n, t }: { path: string; n: string; t: string }) {
  return (
    <div className="ui-term__ln ui-term__log" data-term-out="" data-term-step="">
      <svg className="ui-term__tick" viewBox="0 0 16 16" aria-hidden="true">
        <path d="m3.5 8.4 2.8 2.8 6.2-6.4" />
      </svg>
      <span className="ui-term__path">{path}</span>
      <span className="ui-term__n">{n}</span>
      <span className="ui-term__t">{t}</span>
    </div>
  );
}
