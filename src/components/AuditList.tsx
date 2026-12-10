"use client";

import { compile, useBrand } from "@/lib/brand-store";
import type { BenchmarkRow } from "@/lib/types";

export default function AuditList({ rows }: { rows: BenchmarkRow[] }) {
  const { bundle } = useBrand();
  const current = bundle.audit.domain;

  return (
    <div className="ui ui-panel ui-win audit-win fill" aria-label="Seven-domain audit">
      <div className="ui-win__bar">
        <span className="ui-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="ui-win__crumb">
          Audit <i>/</i> <b>benchmark.json</b>
        </span>
      </div>
      <div className="audit">
        <div className="audit__head" aria-hidden="true">
          <span>Domain</span>
          <span>Mode</span>
          <span>Display font</span>
          <span>Latency</span>
          <span>ΔE00</span>
          <span>Coverage</span>
          <span>WCAG ink / CTA</span>
          <span>Ink</span>
        </div>
        <ul className="audit__rows" aria-label="Domains">
          {rows.map((row) => (
            <li key={row.domain}>
              <button
                type="button"
                className="audit__row"
                aria-pressed={current === row.domain}
                aria-label={`Load ${row.domain} in the arena`}
                onClick={() => {
                  compile(row.domain, "auto");
                  document.getElementById("arena")?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
              >
                <span className="audit__domain">
                  <span className="audit__dna" aria-hidden="true">
                    <i style={{ backgroundColor: row.canvas }} />
                    <i style={{ backgroundColor: row.accent }} />
                    <i style={{ backgroundColor: row.cta_bg }} />
                  </span>
                  {row.domain}
                </span>
                <span className="audit__mode">{row.mode}</span>
                <span className="audit__font">
                  {row.display_font} <small>({row.emitted_font_faces} faces)</small>
                </span>
                <span className="audit__cell">{row.latency_s.toFixed(2)}s</span>
                <span className="audit__cell">{row.baseline_mean_delta_e.toFixed(1)}</span>
                <span className="audit__cell">{row.coverage}</span>
                <span className="audit__cell audit__wcag">
                  {row.wcag_ink_ratio}:1 {row.wcag_ink_grade} / {row.wcag_cta_ratio}:1 {row.wcag_cta_grade}
                </span>
                <span className="audit__cell audit__ink">{row.ink_sanitized ? `${row.raw_ink} to ${row.ink}` : "Clean"}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
