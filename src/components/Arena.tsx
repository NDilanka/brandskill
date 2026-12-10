"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { wcagContrast, type FontFaceSpec } from "@/lib/compiler";
import { buildThemes, baselineFor, type PreviewKind } from "@/lib/brand-ui";
import { PRESETS, PRESET_ORDER, compile, setDomainInput, setMode, useBrand, type Mode } from "@/lib/brand-store";
import SharedPreviewSurface, { type TelemetryRow } from "@/components/SharedPreviewSurface";

const KINDS: Array<[PreviewKind, string]> = [
  ["hero", "Hero"],
  ["pricing", "Pricing"],
  ["dashboard", "Telemetry"],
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
            // the upstream font file is unavailable: the preview keeps its fallback stack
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
  const [view, setView] = useState<"baseline" | "compiled">("compiled");
  const previewFaces = useMemo(() => {
    const used = new Set([a.typography.display_font, a.typography.body_font].map((f) => f.toLowerCase()));
    return (a.font_faces || []).filter((f) => used.has(f.family.toLowerCase()));
  }, [a.font_faces, a.typography.display_font, a.typography.body_font]);
  const fonts = useBrandFonts(previewFaces);
  const fontLive = fonts.has(a.typography.display_font.toLowerCase());

  const { control, treatment } = useMemo(() => buildThemes(s.bundle), [s.bundle]);
  const base = baselineFor(s.bundle);
  const headline = a.slogan || a.title;
  const description = truncate(a.description || `${a.title}, compiled from its live site by BrandSkill.`, 150);

  const controlKpis: Array<[string, string]> = [
    [`${wcagContrast(base.ink, base.canvas)}:1`, "Ink on canvas"],
    ["Default", "Token set"],
    [base.button_radius, "CTA radius"],
  ];
  const treatmentKpis: Array<[string, string]> = [
    [`${a.wcag[0]?.ratio}:1`, `Ink on canvas (${a.wcag[0]?.grade})`],
    [`${em.skill_est_tokens}`, "SKILL.md tokens"],
    [a.geometry.button_radius, "CTA radius"],
  ];
  const telemetry: TelemetryRow[] = [
    {
      label: "Token coverage",
      value: `${em.token_coverage_extracted}/${em.token_coverage_total}`,
      pct: (em.token_coverage_extracted / Math.max(1, em.token_coverage_total)) * 100,
    },
    { label: "JSON to SKILL.md", value: `${em.json_to_skill_compression_pct}% smaller`, pct: em.json_to_skill_compression_pct },
    { label: "Ink contrast", value: `${a.wcag[0]?.ratio}:1`, pct: ((a.wcag[0]?.ratio || 1) / 21) * 100 },
  ];
  const telemetryStatus = s.bundle.cache_status === "PRESET" ? "Preset" : "Live";

  const rows = PRESET_ORDER.includes(a.domain) ? PRESET_ORDER : [a.domain, ...PRESET_ORDER];

  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!d) return;
    setKind(KINDS[(i + d + KINDS.length) % KINDS.length][0]);
  };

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
            placeholder="stripe.com"
            value={s.domainInput}
            onChange={(e) => setDomainInput(e.target.value)}
            aria-describedby="arena-status"
          />
        </div>
        <div className="arena-form__mode" role="group" aria-label="Colour mode">
          {MODES.map((m) => (
            <button key={m} type="button" className="arena-chip" aria-pressed={s.mode === m} onClick={() => setMode(m)}>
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

      <div className="ui app fill" aria-label={`Arena: ${a.domain} baseline against compiled`}>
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
            </div>
            <div className="ui-win__cols preset-list__cols" aria-hidden="true">
              <span>Domain</span>
              <span>Display font</span>
              <span>Mode</span>
            </div>
            <ul className="ui-win__rows" aria-label="Presets">
              {rows.map((dom) => {
                const p = PRESETS[dom]?.audit ?? a;
                const active = a.domain === dom;
                return (
                  <li key={dom}>
                    <button
                      type="button"
                      className={`ui-win__row${active ? " is-sel" : ""}`}
                      aria-pressed={active}
                      onClick={() => compile(dom, "auto")}
                    >
                      <span className="preset-list__dot" style={{ backgroundColor: p.colors.accent }} aria-hidden="true" />
                      <span className="ui-win__who">{dom}</span>
                      <span className="ui-win__sub">{p.typography.display_font}</span>
                      <span className={`ui-win__st${active ? " is-work" : ""}`}>{p.mode}</span>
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
              <button
                type="button"
                className="arena-chip arena-view"
                aria-pressed={view === "baseline"}
                onClick={() => setView(view === "baseline" ? "compiled" : "baseline")}
              >
                Baseline
              </button>
            </div>
            {KINDS.map(([id]) => (
              <div
                key={id}
                id={`arena-panel-${id}`}
                role="tabpanel"
                aria-labelledby={`arena-tab-${id}`}
                hidden={kind !== id}
                className="arena-compare"
                data-view={view}
              >
                <div className="arena-pane arena-pane--baseline">
                  <p className="arena-pane__head">
                    <span>Baseline · generic Tailwind ({a.mode})</span>
                    <span>ΔE00 {em.baseline_mean_delta_e.toFixed(1)}</span>
                  </p>
                  <SharedPreviewSurface
                    kind={id}
                    theme={control}
                    title={a.title}
                    headline={headline}
                    description={description}
                    kpis={controlKpis}
                    telemetry={telemetry}
                    telemetryStatus={telemetryStatus}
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
                    kind={id}
                    theme={treatment}
                    title={a.title}
                    headline={headline}
                    description={description}
                    kpis={treatmentKpis}
                    telemetry={telemetry}
                    telemetryStatus={telemetryStatus}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
