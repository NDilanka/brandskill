"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { type FontFaceSpec } from "@/lib/compiler";
import { buildThemes, baselineFor, type CompareMode, type PreviewKind } from "@/lib/brand-ui";
import { PRESETS, PRESET_ORDER, compile, setDomainInput, setMode, useBrand, type Mode } from "@/lib/brand-store";
import SharedPreviewSurface from "@/components/SharedPreviewSurface";

const KINDS: Array<[PreviewKind, string]> = [
  ["hero", "Hero"],
  ["dashboard", "Telemetry"],
  ["pricing", "Pricing"],
  ["site", "Live site"],
];

const COMPARE_MODES: Array<[CompareMode, string]> = [
  ["split", "Split"],
  ["curtain", "Curtain"],
  ["xray", "X-Ray"],
];

const MODES: Mode[] = ["auto", "dark", "light"];

function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(" ") > 40 ? cut.lastIndexOf(" ") : max).replace(/[,.;:]$/, "")}...`;
}

export function useBrandFonts(faces: FontFaceSpec[] | undefined) {
  const [loaded, setLoaded] = useState<Set<string>>(new Set());
  const keys = useRef<Set<string>>(new Set());
  useEffect(() => {
    let cancelled = false;
    const list = faces || [];
    if (typeof FontFace === "undefined" || list.length === 0) return;
    (async () => {
      const done: string[] = [];
      await Promise.all(
        list.map(async (f) => {
          const key = `${f.family}|${f.weight}|${f.style}|${f.proxy_url}`;
          if (keys.current.has(key)) {
            done.push(f.family);
            return;
          }
          try {
            const ff = new FontFace(f.family, `url("${f.proxy_url}") format("${f.format}")`, {
              weight: f.weight,
              style: f.style,
              display: "swap",
            });
            const face = await ff.load();
            document.fonts.add(face);
            keys.current.add(key);
            done.push(f.family);
          } catch {
            // upstream font file unavailable: fallback stack remains active
          }
        })
      );
      if (!cancelled && done.length) {
        setLoaded((prev) => {
          const next = new Set(prev);
          done.forEach((fam) => next.add(fam.toLowerCase()));
          return next;
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [faces]);
  return loaded;
}

export default function Arena() {
  const s = useBrand();
  const a = s.bundle.audit;
  const em = a.empirical_metrics;
  const [kind, setKind] = useState<PreviewKind>("hero");
  const [compareMode, setCompareMode] = useState<CompareMode>("split");
  const [view, setView] = useState<"baseline" | "compiled">("compiled");
  const [billing, setBilling] = useState<"monthly" | "annual">("monthly");
  const [curtainPct, setCurtainPct] = useState<number>(48);
  const curtainRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const previewFaces = useMemo(() => {
    const used = new Set([a.typography.display_font, a.typography.body_font].map((f) => f.toLowerCase()));
    return (a.font_faces || []).filter((f) => used.has(f.family.toLowerCase()));
  }, [a.font_faces, a.typography.display_font, a.typography.body_font]);
  const fonts = useBrandFonts(previewFaces);
  const fontLive = fonts.has(a.typography.display_font.toLowerCase());

  const { control, treatment } = useMemo(() => buildThemes(s.bundle), [s.bundle]);
  const base = baselineFor(s.bundle);
  const headline = a.slogan || a.title;
  const description = truncate(a.description || `${a.title}, compiled from its live site by BrandSkill.`, 132);
  const cacheStatus = s.bundle.cache_status === "PRESET" ? "Preset" : "Live";

  const rows = useMemo(() => {
    const merged = [...s.customOrder, ...PRESET_ORDER];
    if (!merged.includes(a.domain)) merged.unshift(a.domain);
    return merged;
  }, [s.customOrder, a.domain]);

  const updateCurtainFromTarget = useCallback((el: HTMLDivElement | null, clientX: number) => {
    const box = el?.getBoundingClientRect();
    if (!box || box.width <= 0) return;
    const pct = Math.max(8, Math.min(92, ((clientX - box.left) / box.width) * 100));
    setCurtainPct(Math.round(pct * 10) / 10);
  }, []);

  const onCurtainPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest(".morph-preview__billbtn")) return;
    draggingRef.current = true;
    updateCurtainFromTarget(e.currentTarget, e.clientX);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // pointer capture unavailable for synthetic/non-active pointer
    }
  };

  const onCurtainPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updateCurtainFromTarget(e.currentTarget, e.clientX);
  };

  const onCurtainPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // pointer already released
    }
  };

  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!d) return;
    setKind(KINDS[(i + d + KINDS.length) % KINDS.length][0]);
  };

  const xrayDiffs = [
    { label: "Canvas", from: base.canvas, to: a.colors.canvas, swatchFrom: base.canvas, swatchTo: a.colors.canvas, de: em.baseline_delta_e_2000.canvas },
    { label: "Surface", from: base.surface, to: a.colors.surface, swatchFrom: base.surface, swatchTo: a.colors.surface, de: em.baseline_delta_e_2000.surface },
    { label: "Ink", from: base.ink, to: a.colors.ink, swatchFrom: base.ink, swatchTo: a.colors.ink, de: em.baseline_delta_e_2000.ink },
    { label: "Accent", from: base.accent, to: a.colors.accent, swatchFrom: base.accent, swatchTo: a.colors.accent, de: em.baseline_delta_e_2000.accent },
    { label: "CTA Bg", from: base.cta_bg, to: a.colors.cta_bg, swatchFrom: base.cta_bg, swatchTo: a.colors.cta_bg, de: em.baseline_delta_e_2000.cta_bg },
  ];

  const effectiveMode: CompareMode = compareMode;

  return (
    <>
      <form
        className="arena-form"
        onSubmit={(e) => {
          e.preventDefault();
          compile(undefined, undefined, { network: true });
        }}
        noValidate
      >
        <div className="arena-form__field">
          <label htmlFor="domain-input">Target domain</label>
          <input
            id="domain-input"
            name="domain"
            type="text"
            inputMode="url"
            autoComplete="url"
            spellCheck={false}
            autoCapitalize="off"
            placeholder="anthropic.com"
            value={s.domainInput}
            onChange={(e) => setDomainInput(e.target.value)}
            aria-describedby="arena-status"
          />
        </div>
        <div className="arena-form__mode" role="group" aria-label="Colour mode">
          {MODES.map((m) => (
            <button
              key={m}
              type="button"
              className="arena-chip"
              aria-pressed={s.mode === m}
              disabled={s.loading}
              onClick={() => {
                setMode(m);
                const target = (s.domainInput || a.domain).trim();
                if (target) compile(target, m);
              }}
            >
              {m === "auto" ? "Auto" : m === "dark" ? "Dark" : "Light"}
            </button>
          ))}
        </div>
        <button className="btn btn--primary arena-form__submit" type="submit" disabled={s.loading} aria-busy={s.loading}>
          {s.loading ? (
            "Compiling..."
          ) : (
            <>
              Compile<span className="arena-form__long"> domain</span>
            </>
          )}
          <svg className="m-arrow" viewBox="0 0 12 12" aria-hidden="true">
            <path className="m-arrow__stem" d="M1 6h8" />
            <path className="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5" />
          </svg>
        </button>
        <p id="arena-status" role="status" className={`sr-status${s.error ? " is-error" : ""}`}>
          {s.status}
          {!s.error && a.mode_enforced_by_site
            ? ` Requested ${a.requested_mode}, but ${a.domain} serves ${a.mode} mode regardless of prefers-color-scheme.`
            : ""}
        </p>
      </form>

      <div className="ui app" aria-label={`Arena: ${a.domain} baseline against compiled`}>
        <div className="app__pane app__pane--list">
          <div className="ui ui-panel ui-win preset-list">
            <div className="ui-win__bar">
              <span className="ui-dots" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span className="ui-win__crumb">
                Presets <i>/</i> <b>{rows.length} domains</b>
              </span>
              <span className="ui-spacer" />
              <span className="preset-list__mean">ΔE00 avg</span>
            </div>
            <div className="ui-win__cols preset-list__cols" aria-hidden="true">
              <span>Domain</span>
              <span>ΔE00</span>
              <span>Mode</span>
            </div>
            <ul className="ui-win__rows" aria-label="Presets">
              {rows.map((dom) => {
                const p = PRESETS[dom]?.audit ?? s.customBundles[dom]?.audit ?? a;
                const active = a.domain === dom;
                return (
                  <li key={dom}>
                    <button
                      type="button"
                      className={`preset-row${active ? " is-sel" : ""}`}
                      aria-pressed={active}
                      onClick={() => compile(dom, "auto")}
                    >
                      <span className="preset-list__dna" aria-hidden="true">
                        <i style={{ backgroundColor: p.colors.canvas }} />
                        <i style={{ backgroundColor: p.colors.accent }} />
                        <i style={{ backgroundColor: p.colors.cta_bg }} />
                      </span>
                      <span className="preset-list__meta">
                        <span className="preset-list__dom">{dom}</span>
                        <span className="preset-list__font">{p.typography.display_font}</span>
                      </span>
                      <span className="preset-list__de">{p.empirical_metrics.baseline_mean_delta_e.toFixed(1)}</span>
                      <span className={`preset-list__mode${active ? " is-sel" : ""}`}>
                        <i aria-hidden="true" />
                        {p.mode}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        <div className="app__pane app__pane--open">
          <div className="arena-open">
            <div className="arena-open__bar">
              <div role="tablist" aria-label="Preview template" className="arena-tabs">
                {KINDS.map(([id, label], i) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    id={`arena-tab-${id}`}
                    aria-selected={kind === id}
                    aria-controls={`arena-panel-${id}`}
                    tabIndex={kind === id ? 0 : -1}
                    className="arena-tab"
                    onClick={() => setKind(id)}
                    onKeyDown={(e) => onTabKey(e, i)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="arena-open__tools">
                <div className="arena-lens" role="group" aria-label="Comparison view">
                  {COMPARE_MODES.map(([m, label]) => (
                    <button
                      key={m}
                      type="button"
                      className="arena-lens__btn"
                      aria-pressed={effectiveMode === m}
                      onClick={() => setCompareMode(m)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="arena-chip arena-view"
                  aria-pressed={view === "baseline"}
                  onClick={() => setView(view === "baseline" ? "compiled" : "baseline")}
                >
                  {view === "baseline" ? "Compiled" : "Baseline"}
                </button>
              </div>
            </div>

            {KINDS.map(([id]) => (
              <div
                key={id}
                id={`arena-panel-${id}`}
                role="tabpanel"
                aria-labelledby={`arena-tab-${id}`}
                hidden={kind !== id}
                className={`arena-stage arena-stage--${effectiveMode}`}
              >
                {effectiveMode === "split" && (
                  <div className="arena-compare" data-view={view}>
                    <div className="arena-pane arena-pane--baseline">
                      <p className="arena-pane__head">
                        <span>{id === "site" ? `Live capture · ${a.domain}` : `Baseline · generic Tailwind (${a.mode})`}</span>
                        <span>ΔE00 {em.baseline_mean_delta_e.toFixed(1)}</span>
                      </p>
                      <SharedPreviewSurface
                        variant="baseline"
                        kind={id}
                        theme={control}
                        audit={a}
                        baseline={base}
                        headline={headline}
                        description={description}
                        billing={billing}
                        onBillingChange={setBilling}
                        fontLive={false}
                        cacheStatus={cacheStatus}
                      />
                    </div>
                    <div className="arena-pane arena-pane--compiled">
                      <p className="arena-pane__head">
                        <span>Compiled · {a.domain} ({a.mode})</span>
                        <span>
                          {a.typography.display_font}
                          {fontLive ? " · loaded" : a.typography.display_font_loaded ? "" : " · fallback"}
                        </span>
                      </p>
                      <SharedPreviewSurface
                        variant="compiled"
                        kind={id}
                        theme={treatment}
                        audit={a}
                        baseline={base}
                        headline={headline}
                        description={description}
                        billing={billing}
                        onBillingChange={setBilling}
                        fontLive={fontLive}
                        cacheStatus={cacheStatus}
                      />
                    </div>
                  </div>
                )}

                {effectiveMode === "curtain" && (
                  <div className="arena-curtain-wrap">
                    <div className="arena-curtain__bar">
                      <span>{id === "site" ? `← Live capture · ${a.domain}` : `← Baseline · Tailwind (${a.mode})`}</span>
                      <span className="arena-curtain__hint">Drag curtain · {Math.round(curtainPct)}%</span>
                      <span>{id === "site" ? `Brand DNA · ${a.typography.display_font} →` : `Compiled · ${a.domain} (${a.typography.display_font}) →`}</span>
                    </div>
                    <div
                      ref={kind === id ? curtainRef : undefined}
                      className="arena-curtain"
                      onPointerDown={onCurtainPointerDown}
                      onPointerMove={onCurtainPointerMove}
                      onPointerUp={onCurtainPointerUp}
                      onPointerCancel={onCurtainPointerUp}
                    >
                      <div
                        className="arena-curtain__layer arena-curtain__layer--base"
                        style={{ backgroundColor: control.canvas }}
                      >
                        <SharedPreviewSurface
                          variant="baseline"
                          kind={id}
                          theme={control}
                          audit={a}
                          baseline={base}
                          headline={headline}
                          description={description}
                          billing={billing}
                          onBillingChange={setBilling}
                          fontLive={false}
                          cacheStatus={cacheStatus}
                        />
                      </div>
                      <div
                        className="arena-curtain__layer arena-curtain__layer--compiled"
                        style={{ backgroundColor: treatment.canvas, clipPath: `inset(0 0 0 ${curtainPct}%)` }}
                      >
                        <SharedPreviewSurface
                          variant="compiled"
                          kind={id}
                          theme={treatment}
                          audit={a}
                          baseline={base}
                          headline={headline}
                          description={description}
                          billing={billing}
                          onBillingChange={setBilling}
                          fontLive={fontLive}
                          cacheStatus={cacheStatus}
                        />
                      </div>
                      <div className="arena-curtain__line" style={{ left: `${curtainPct}%` }} aria-hidden="true">
                        <span className="arena-curtain__knob">
                          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                            <path d="M5 3.5 1.5 7 5 10.5M9 3.5 12.5 7 9 10.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </span>
                      </div>
                      <input
                        type="range"
                        min={8}
                        max={92}
                        step={1}
                        value={Math.round(curtainPct)}
                        aria-label={`Baseline against ${a.domain} optical curtain position`}
                        className="arena-curtain__range"
                        onChange={(e) => setCurtainPct(Number(e.target.value))}
                      />
                    </div>
                  </div>
                )}

                {effectiveMode === "xray" && (
                  <div className="arena-xray">
                    <div className="arena-pane arena-pane--compiled">
                      <p className="arena-pane__head">
                        <span>Compiled · {a.domain} ({a.mode})</span>
                        <span>{a.typography.display_font}{fontLive ? " · loaded" : ""}</span>
                      </p>
                      <SharedPreviewSurface
                        variant="compiled"
                        kind={id}
                        theme={treatment}
                        audit={a}
                        baseline={base}
                        headline={headline}
                        description={description}
                        billing={billing}
                        onBillingChange={setBilling}
                        fontLive={fontLive}
                        cacheStatus={cacheStatus}
                      />
                    </div>
                    <div className="arena-xray__panel">
                      <p className="arena-pane__head">
                        <span>X-Ray token diff · Baseline → Compiled</span>
                        <span>Mean ΔE00 {em.baseline_mean_delta_e.toFixed(1)}</span>
                      </p>
                      <div className="arena-xray__body">
                        <ul className="arena-xray__list">
                          {xrayDiffs.map((row) => (
                            <li key={row.label} className="arena-xray__row">
                              <span className="arena-xray__name">{row.label}</span>
                              <span className="arena-xray__pair">
                                <i className="arena-xray__dot" style={{ backgroundColor: row.swatchFrom }} />
                                <code>{row.from}</code>
                                <span className="arena-xray__arrow" aria-hidden="true">→</span>
                                <i className="arena-xray__dot" style={{ backgroundColor: row.swatchTo }} />
                                <code>{row.to}</code>
                              </span>
                              <span className="arena-xray__de">ΔE {row.de.toFixed(1)}</span>
                              <span className="arena-xray__bar" aria-hidden="true">
                                <i style={{ width: `${Math.max(4, Math.min(100, (row.de / 50) * 100))}%`, backgroundColor: a.colors.accent }} />
                              </span>
                            </li>
                          ))}
                        </ul>
                        <dl className="arena-xray__specs">
                          <div>
                            <dt>Display font</dt>
                            <dd>
                              <span className="arena-xray__muted">ui-sans-serif</span> → <b>{a.typography.display_font}</b>
                            </dd>
                          </div>
                          <div>
                            <dt>H1 geometry</dt>
                            <dd>
                              <span className="arena-xray__muted">28px / 700</span> → <b>{a.typography.h1.size} / {a.typography.h1.weight}</b>
                            </dd>
                          </div>
                          <div>
                            <dt>CTA radius</dt>
                            <dd>
                              <span className="arena-xray__muted">{base.button_radius}</span> → <b>{a.geometry.button_radius}</b>
                            </dd>
                          </div>
                          <div>
                            <dt>Card radius</dt>
                            <dd>
                              <span className="arena-xray__muted">{base.card_radius}</span> → <b>{a.geometry.card_radius}</b>
                            </dd>
                          </div>
                          <div>
                            <dt>Context size</dt>
                            <dd>
                              <span className="arena-xray__muted">{em.raw_context_json_est_tokens.toLocaleString("en-US")}</span> →{" "}
                              <b>{em.skill_est_tokens.toLocaleString("en-US")} tok (-{em.json_to_skill_compression_pct}%)</b>
                            </dd>
                          </div>
                        </dl>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
