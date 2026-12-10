"use client";

import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useBrand } from "@/lib/brand-store";
import { cliCommand, downloadText, exportBrandCardPng } from "@/lib/brand-ui";
import { useCopy } from "@/components/useCopy";

type FileKey = "skill" | "design" | "dtcg" | "css" | "tailwind";

const FILES: Array<{ key: FileKey; name: string; icon: string; field: "skill_md" | "design_md" | "tokens_dtcg_json" | "tokens_css" | "tailwind_theme_css" }> = [
  { key: "skill", name: "SKILL.md", icon: "/assets/icons/claude.svg", field: "skill_md" },
  { key: "design", name: "DESIGN.md", icon: "/assets/icons/md.svg", field: "design_md" },
  { key: "dtcg", name: "tokens.dtcg.json", icon: "/assets/icons/json.svg", field: "tokens_dtcg_json" },
  { key: "css", name: "tokens.css", icon: "/assets/icons/css.svg", field: "tokens_css" },
  { key: "tailwind", name: "tailwind-theme.css", icon: "/assets/icons/tailwindcss.svg", field: "tailwind_theme_css" },
];

function useFitLines(content: string) {
  const preRef = useRef<HTMLPreElement>(null);
  const lines = useMemo(() => content.split("\n"), [content]);
  const [shown, setShown] = useState(lines.length);

  useLayoutEffect(() => {
    const pre = preRef.current;
    if (!pre) return;
    let frame = 0;
    const fit = () => {
      const room = pre.clientHeight;
      if (!room || !pre.parentElement) return;
      const probe = pre.cloneNode(false) as HTMLPreElement;
      probe.removeAttribute("id");
      probe.setAttribute("aria-hidden", "true");
      Object.assign(probe.style, {
        position: "absolute",
        visibility: "hidden",
        pointerEvents: "none",
        left: "0",
        top: "0",
        width: `${pre.offsetWidth}px`,
        height: "auto",
        maxHeight: "none",
        flex: "none",
        overflow: "visible",
      });
      const code = document.createElement("code");
      probe.appendChild(code);
      pre.parentElement.appendChild(probe);
      const fits = (n: number) => {
        code.textContent = lines.slice(0, n).join("\n");
        return probe.scrollHeight <= room - 4;
      };
      let n = lines.length;
      if (!fits(n)) {
        let lo = 1;
        let hi = lines.length - 1;
        n = 1;
        while (lo <= hi) {
          const mid = (lo + hi) >> 1;
          if (fits(mid)) {
            n = mid;
            lo = mid + 1;
          } else hi = mid - 1;
        }
      }
      probe.remove();
      setShown(n);
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    };
    fit();
    const ro = new ResizeObserver(schedule);
    ro.observe(pre);
    document.fonts?.ready.then(schedule).catch(() => {});
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
    };
  }, [lines]);

  return { preRef, shown: Math.min(shown, lines.length), total: lines.length, lines: lines.slice(0, shown) };
}

export default function Artifacts() {
  const { bundle, mode } = useBrand();
  const [tab, setTab] = useState<FileKey>("skill");
  const [copied, copy] = useCopy();
  const [exporting, setExporting] = useState(false);
  const active = FILES.find((f) => f.key === tab) ?? FILES[0];
  const content = bundle[active.field];
  const cli = cliCommand(bundle, mode);
  const fit = useFitLines(content);
  const estTokens = Math.max(1, Math.round(content.length / 4));

  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!d) return;
    setTab(FILES[(i + d + FILES.length) % FILES.length].key);
  };

  return (
    <div className="ui ui-panel artifacts fill" aria-label={`Artifacts for ${bundle.audit.domain}`}>
      <div className="artifacts__bar">
        <div role="tablist" aria-label="Files" className="artifacts__tabs">
          {FILES.map((f, i) => (
            <button
              key={f.key}
              type="button"
              role="tab"
              id={`file-tab-${f.key}`}
              aria-selected={tab === f.key}
              aria-controls={`file-panel-${f.key}`}
              tabIndex={tab === f.key ? 0 : -1}
              className="artifacts__tab"
              onClick={() => setTab(f.key)}
              onKeyDown={(e) => onKey(e, i)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="ic" src={f.icon} alt="" width="16" height="16" loading="lazy" decoding="async" />
              {f.name}
            </button>
          ))}
        </div>
      </div>
      <div className="artifacts__meta">
        <span>
          {bundle.audit.domain} / <b>{active.name}</b> · ~{estTokens.toLocaleString("en-US")} tokens ·{" "}
          {fit.shown < fit.total ? `${fit.shown} of ${fit.total} lines` : `${fit.total} lines`}
        </span>
        <span className="artifacts__actions">
          <button type="button" className="btn btn--secondary" onClick={() => copy("file", content)}>
            {copied === "file" ? "Copied" : `Copy ${active.name}`}
          </button>
          <button type="button" className="btn btn--secondary" onClick={() => downloadText(active.name, content)}>
            Download file
          </button>
        </span>
      </div>
      {FILES.map((f) => (
        <div
          key={f.key}
          id={`file-panel-${f.key}`}
          role="tabpanel"
          aria-labelledby={`file-tab-${f.key}`}
          hidden={tab !== f.key}
          className="artifacts__panel"
        >
          {tab === f.key ? (
            <pre className="artifacts__code" ref={fit.preRef}>
              <code>
                {fit.lines.map((line, idx) => (
                  <span key={idx} className="artifacts__ln">
                    <i className="artifacts__ln-no" aria-hidden="true">
                      {String(idx + 1).padStart(2, "0")}
                    </i>
                    <span>{line || " "}</span>
                  </span>
                ))}
              </code>
            </pre>
          ) : null}
        </div>
      ))}
      <div className="artifacts__cli">
        <span className="artifacts__cli-label">CLI, Node 18 or later</span>
        <code className="artifacts__cmd">{cli}</code>
        <span className="artifacts__actions">
          <button type="button" className="btn btn--secondary" onClick={() => copy("cli", cli)}>
            {copied === "cli" ? "Copied" : "Copy CLI"}
          </button>
          <button
            type="button"
            className="btn btn--secondary"
            disabled={exporting}
            onClick={async () => {
              setExporting(true);
              try {
                await exportBrandCardPng(bundle);
              } finally {
                setExporting(false);
              }
            }}
          >
            {exporting ? "Exporting..." : "Export DNA card"}
          </button>
        </span>
      </div>
    </div>
  );
}
