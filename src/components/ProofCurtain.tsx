"use client";

import { useCallback, useRef, useState, type PointerEvent } from "react";

interface EvalCase {
  domain: string;
  label: string;
  noneImg: string;
  v2Img: string;
  noneScore: number;
  v2Score: number;
  noneFont: string;
  v2Font: string;
  slopRemoved: string;
  dims: Array<{ label: string; none: number; v2: number }>;
}

const EVAL_CASES: EvalCase[] = [
  {
    domain: "e2b.dev",
    label: "E2B",
    noneImg: "/images/bench/e2b.dev.none.r0.jpg",
    v2Img: "/images/bench/e2b.dev.v2.r0.jpg",
    noneScore: 51.7,
    v2Score: 90.3,
    noneFont: "Inter",
    v2Font: "PP Supply Sans",
    slopRemoved: "Generic Inter heading replaced",
    dims: [
      { label: "Ground", none: 34, v2: 100 },
      { label: "Colour", none: 85, v2: 93 },
      { label: "Type", none: 40, v2: 100 },
      { label: "Shape", none: 38, v2: 50 },
    ],
  },
  {
    domain: "unkey.com",
    label: "Unkey",
    noneImg: "/images/bench/unkey.com.none.r0.jpg",
    v2Img: "/images/bench/unkey.com.v2.r0.jpg",
    noneScore: 51.5,
    v2Score: 90.0,
    noneFont: "ui-sans-serif",
    v2Font: "articulat-cf",
    slopRemoved: "Purple SaaS glow stripped",
    dims: [
      { label: "Ground", none: 89, v2: 90 },
      { label: "Colour", none: 98, v2: 100 },
      { label: "Type", none: 0, v2: 100 },
      { label: "Shape", none: 0, v2: 50 },
    ],
  },
  {
    domain: "stripe.com",
    label: "Stripe",
    noneImg: "/images/bench/stripe.com.none.r0.jpg",
    v2Img: "/images/bench/stripe.com.v2.r0.jpg",
    noneScore: 29.3,
    v2Score: 69.9,
    noneFont: "-apple-system",
    v2Font: "sohne-var",
    slopRemoved: "Indigo wash & pill radius fixed",
    dims: [
      { label: "Ground", none: 95, v2: 100 },
      { label: "Colour", none: 1, v2: 68 },
      { label: "Type", none: 0, v2: 100 },
      { label: "Shape", none: 35, v2: 100 },
    ],
  },
  {
    domain: "posthog.com",
    label: "PostHog",
    noneImg: "/images/bench/posthog.com.none.r0.jpg",
    v2Img: "/images/bench/posthog.com.v2.r0.jpg",
    noneScore: 29.5,
    v2Score: 66.2,
    noneFont: "IBM Plex Sans",
    v2Font: "RoundHog",
    slopRemoved: "Brand typography & borders matched",
    dims: [
      { label: "Ground", none: 65, v2: 68 },
      { label: "Colour", none: 0, v2: 17 },
      { label: "Type", none: 0, v2: 100 },
      { label: "Shape", none: 89, v2: 94 },
    ],
  },
];

export default function ProofCurtain() {
  const [idx, setIdx] = useState(0);
  const [pos, setPos] = useState(50);
  const boxRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef(false);
  const active = EVAL_CASES[idx];
  const gain = (active.v2Score - active.noneScore).toFixed(1);

  const setFromX = useCallback((clientX: number) => {
    const r = boxRef.current?.getBoundingClientRect();
    if (!r || r.width <= 0) return;
    const next = Math.max(6, Math.min(94, ((clientX - r.left) / r.width) * 100));
    setPos(Math.round(next * 10) / 10);
  }, []);

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    dragRef.current = true;
    setFromX(e.clientX);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // pointer capture unavailable
    }
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (dragRef.current) setFromX(e.clientX);
  };
  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    dragRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // released
    }
  };

  return (
    <div className="ui ui-panel proof-shell fill" aria-label="Blinded agent benchmark renders">
      <div className="proof-shell__bar">
        <div role="tablist" aria-label="Benchmarked domains" className="arena-tabs">
          {EVAL_CASES.map((c, i) => (
            <button
              key={c.domain}
              type="button"
              role="tab"
              aria-selected={idx === i}
              className="arena-tab"
              onClick={() => {
                setIdx(i);
                setPos(50);
              }}
            >
              <span>{c.domain}</span>
              <span className="proof-tab__gain">+{(c.v2Score - c.noneScore).toFixed(1)}</span>
            </button>
          ))}
        </div>

        <div className="proof-snaps" role="group" aria-label="Curtain presets">
          <button type="button" className="arena-lens__btn" aria-pressed={pos > 85} onClick={() => setPos(92)}>
            No skill
          </button>
          <button type="button" className="arena-lens__btn" aria-pressed={pos >= 45 && pos <= 55} onClick={() => setPos(50)}>
            50 / 50
          </button>
          <button type="button" className="arena-lens__btn" aria-pressed={pos < 15} onClick={() => setPos(8)}>
            BrandSkill
          </button>
        </div>
      </div>

      <div className="proof-shell__body">
        <div className="proof-stage">
          <div className="proof-stage__meta">
            <span>← Without BrandSkill ({active.noneScore})</span>
            <span>Drag across real agent renders</span>
            <span>With BrandSkill SKILL.md ({active.v2Score}) →</span>
          </div>
          <div
            ref={boxRef}
            className="proof-curtain"
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={active.noneImg}
              alt={`${active.label} page generated without BrandSkill`}
              className="proof-curtain__img"
              draggable={false}
            />
            <div className="proof-curtain__after" style={{ clipPath: `inset(0 0 0 ${pos}%)` }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={active.v2Img}
                alt={`${active.label} page generated with BrandSkill SKILL.md`}
                className="proof-curtain__img"
                draggable={false}
              />
            </div>
            <div className="arena-curtain__line" style={{ left: `${pos}%` }} aria-hidden="true">
              <span className="arena-curtain__knob">
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <path d="M5 3.5 1.5 7 5 10.5M9 3.5 12.5 7 9 10.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </div>
            <input
              type="range"
              min={6}
              max={94}
              step={1}
              value={Math.round(pos)}
              aria-label={`Before and after BrandSkill slider for ${active.domain}`}
              className="arena-curtain__range"
              onChange={(e) => setPos(Number(e.target.value))}
            />
          </div>
        </div>

        <aside className="proof-scorecard" aria-label={`Fidelity scorecard for ${active.domain}`}>
          <div className="proof-scorecard__head">
            <span className="proof-scorecard__kicker">Blinded eval score</span>
            <div className="proof-scorecard__big">
              <span className="proof-scorecard__from">{active.noneScore}</span>
              <span className="proof-scorecard__arrow" aria-hidden="true">→</span>
              <strong className="proof-scorecard__to">{active.v2Score}</strong>
              <span className="proof-scorecard__gain">+{gain}</span>
            </div>
          </div>

          <dl className="proof-scorecard__fonts">
            <div>
              <dt>No skill font</dt>
              <dd>{active.noneFont}</dd>
            </div>
            <div>
              <dt>BrandSkill font</dt>
              <dd className="is-good">{active.v2Font}</dd>
            </div>
            <div>
              <dt>Guardrail result</dt>
              <dd>{active.slopRemoved}</dd>
            </div>
          </dl>

          <div className="proof-dims">
            {active.dims.map((d) => (
              <div key={d.label} className="proof-dim">
                <div className="proof-dim__head">
                  <span>{d.label}</span>
                  <span>
                    {d.none}% → <b>{d.v2}%</b>
                  </span>
                </div>
                <div className="proof-dim__bars" aria-hidden="true">
                  <span className="proof-dim__track">
                    <i className="proof-dim__base" style={{ width: `${Math.max(3, d.none)}%` }} />
                  </span>
                  <span className="proof-dim__track">
                    <i className="proof-dim__v2" style={{ width: `${Math.max(3, d.v2)}%` }} />
                  </span>
                </div>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
