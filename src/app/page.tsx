import Arena from "@/components/Arena";
import Artifacts from "@/components/Artifacts";
import AuditList from "@/components/AuditList";
import HeroStage from "@/components/HeroStage";
import ProofCurtain from "@/components/ProofCurtain";
import TokensPanel from "@/components/TokensPanel";
import benchmarkRaw from "@/data/benchmark.json";
import type { BenchmarkRow } from "@/lib/types";

const ARROW = (
  <svg className="m-arrow" viewBox="0 0 12 12" aria-hidden="true">
    <path className="m-arrow__stem" d="M1 6h8" />
    <path className="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5" />
  </svg>
);

const fmt = (n: number) => n.toLocaleString("en-US");

export default function HomePage() {
  const rows = benchmarkRaw as unknown as BenchmarkRow[];
  const count = rows.length;
  const meanCompression = (rows.reduce((s, r) => s + r.compression_pct, 0) / count).toFixed(1);
  const meanSkill = Math.round(rows.reduce((s, r) => s + r.skill_tokens, 0) / count);
  const meanDrift = (rows.reduce((s, r) => s + r.baseline_mean_delta_e, 0) / count).toFixed(1);
  const sanitized = rows.filter((r) => r.ink_sanitized).length;
  const maxRaw = Math.max(...rows.map((r) => r.raw_json_tokens));
  const files = 6;

  const pipeline = {
    layout: "bowtie",
    motion: { pulse: "slow" },
    alt: "A domain goes through brand.retrieve, web.extractStyleguide and the font proxy into the compiler, which writes SKILL.md, DESIGN.md, DTCG tokens and a Tailwind theme.",
    sources: [
      { label: "brand.retrieve", icon: "ui:database", sub: "Logos, colours" },
      { label: "extractStyleguide", icon: "ui:palette", sub: "Computed CSS" },
      { label: "Font proxy", icon: "ui:type", sub: "media.brand.dev" },
    ],
    core: { label: "Compiler", icon: "nodejs" },
    targets: [
      { label: "SKILL.md", icon: "claude", sub: `${meanSkill} tokens avg` },
      { label: "DESIGN.md", icon: "md", sub: "WCAG audit" },
      { label: "tokens.dtcg.json", icon: "json", sub: "DTCG 2025.10" },
      { label: "Tailwind theme", icon: "tailwindcss", sub: "@theme block" },
    ],
  };

  return (
    <>
      <header className="nav nav--centre">
        <div className="wrap nav__bar">
          <a className="skip-link" href="#top">
            Skip to content
          </a>
          <a className="nav__logo" href="#top">
            <span className="mark" data-mark="arc" aria-hidden="true" />
            BrandSkill
          </a>
          <nav className="nav__links" aria-label="Main">
            <div className="nav__item">
              <a className="nav__link" href="#arena">
                Tokens
              </a>
            </div>
            <div className="nav__item">
              <a className="nav__link" href="#proof">
                Proof
              </a>
            </div>
            <div className="nav__item">
              <a className="nav__link" href="#artifacts">
                Files
              </a>
            </div>
            <div className="nav__item">
              <a className="nav__link" href="#pipeline">
                Pipeline
              </a>
            </div>
            <div className="nav__item">
              <a className="nav__link" href="#audit">
                Domains
              </a>
            </div>
          </nav>
          <div className="nav__actions">
            <a className="nav__link" href="https://github.com/NDilanka/brandskill" rel="noreferrer">
              GitHub
            </a>
            <a className="btn btn--primary" href="#arena" data-focus-domain="">
              Try compiler
              {ARROW}
            </a>
          </div>
          <button className="nav__toggle" type="button" aria-expanded="false" aria-label="Menu">
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              <path d="M2 5h14M2 13h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </header>

      <main id="top">
        <section className="hero hero--centred" data-enter="" aria-labelledby="hero-h" style={{ ["--h" as string]: 1 }}>
          <div className="wrap">
            <div className="hero-text">
              <div className="hero__c">
                <a className="pill" href="#proof">
                  <span>+38.6 blinded fidelity</span>
                  <span className="muted">See live renders</span>
                </a>
                <h1 id="hero-h">Design system compiler for coding agents</h1>
                <p className="hero__lead">
                  BrandSkill reads any public site through Context.dev and compiles its real fonts, OKLCH colours and
                  geometry into SKILL.md, DTCG tokens and CSS. {count} presets average {meanCompression}% fewer tokens
                  and ΔE00 {meanDrift} closer to the live brand.
                </p>
                <div className="btn-row">
                  <a className="btn btn--primary" href="#arena" data-focus-domain="">
                    Compile domain
                    {ARROW}
                  </a>
                  <a className="btn btn--secondary" href="#proof">
                    Inspect blinded eval
                  </a>
                </div>
              </div>
              <HeroStage />
            </div>
          </div>
        </section>

        <section className="section g2 g2m" id="arena" aria-labelledby="arena-h">
          <div className="wrap">
            <div className="group">
              <div className="grid grid--top section-split">
                <h2 id="arena-h" className="span-5">
                  Baseline against compiled tokens
                </h2>
                <p className="span-6 start-7">
                  Compare generic Tailwind defaults against live compiled Brand DNA. Switch between Split, draggable
                  Optical Curtain, and X-Ray Token Diff across Hero, Telemetry, Pricing and the captured live site.
                </p>
              </div>
              <Arena />
            </div>
            <div className="group">
              <TokensPanel />
            </div>
          </div>
        </section>

        <section className="section" id="proof" aria-labelledby="proof-h">
          <div className="wrap">
            <div className="grid grid--top section-split">
              <h2 id="proof-h" className="span-5">
                Same prompt, real agent renders
              </h2>
              <p className="span-6 start-7">
                Four coding-agent runs built the same pricing brief twice: once ungrounded, once with BrandSkill
                SKILL.md attached. Drag the curtain to inspect how typography, colour and shape lock onto the brand.
              </p>
            </div>
            <ProofCurtain />
          </div>
        </section>

        <section className="section" id="artifacts" aria-labelledby="artifacts-h">
          <div className="wrap">
            <div className="grid grid--top section-split">
              <h2 id="artifacts-h" className="span-5">
                Five files your agent can read
              </h2>
              <p className="span-6 start-7">
                Every compile writes the same bundle. Copy a file, download it, or run the CLI to write all {files} files,
                audit.json included, to disk.
              </p>
            </div>
            <Artifacts />
          </div>
        </section>

        <section
          className="section ground-inverse"
          id="moment"
          aria-labelledby="moment-h"
          data-moment="line-carries-colour"
          data-moment-opts='{"from": "base"}'
        >
          <div className="wrap">
            <div className="grid grid--top moment-grid">
              <div className="section-head span-5">
                <h2 id="moment-h">{meanCompression}% fewer tokens for the agent to read</h2>
                <p>
                  SKILL.md keeps the closed token vocabulary, live @font-face stack and anti-slop guardrails while
                  dropping raw Context.dev JSON noise. {sanitized} of {count} inks needed automatic contrast repair.
                </p>
              </div>
              <ul className="moment-rows span-6 start-7" aria-label="Raw JSON tokens against SKILL.md tokens">
                {rows.map((r) => {
                  const rawW = Math.max(12, Math.round((r.raw_json_tokens / maxRaw) * 100));
                  const skillW = Math.max(6, Math.round((r.skill_tokens / maxRaw) * 100));
                  return (
                    <li key={r.domain}>
                      <span className="moment-rows__head">
                        <b>
                          <i className="moment-rows__dot" style={{ backgroundColor: r.accent }} aria-hidden="true" />
                          {r.domain}
                        </b>
                        <span className="moment-rows__nums">
                          {fmt(r.raw_json_tokens)} → {fmt(r.skill_tokens)}
                        </span>
                        <span className="moment-rows__pct">-{r.compression_pct}%</span>
                      </span>
                      <span className="moment-rows__bars" aria-hidden="true">
                        <span className="moment-rows__bar-raw" style={{ width: `${rawW}%` }} />
                        <span className="moment-rows__bar-skill" style={{ width: `${skillW}%`, backgroundColor: r.accent }} />
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </section>

        <section className="section" id="pipeline" aria-labelledby="pipeline-h">
          <div className="wrap">
            <div className="grid grid--top section-split">
              <h2 id="pipeline-h" className="span-5">
                The pipeline: one request, {files} files
              </h2>
              <p className="span-6 start-7">
                The compiler calls brand.retrieve and web.extractStyleguide once, proxies the font files with CORS, runs
                the OKLCH contrast sanitizer, and emits every file from one verified graph.
              </p>
            </div>
            <div className="pipeline-grid fill">
              <div className="panel pipeline-panel">
                <div className="dg" data-diagram={JSON.stringify(pipeline)} />
              </div>
              <div className="pipeline-aside">
                <div className="pipeline-photo">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/art/calibration-loupe.webp"
                    alt="Color calibration swatch fan beside an anodized aluminum loupe and frosted optical glass block"
                    width={1408}
                    height={768}
                    loading="lazy"
                    decoding="async"
                  />
                </div>
                <dl className="pipeline-specs">
                  <div>
                    <dt>Median compile</dt>
                    <dd>0.49s live</dd>
                  </div>
                  <div>
                    <dt>Token format</dt>
                    <dd>W3C DTCG 2025.10</dd>
                  </div>
                  <div>
                    <dt>Contrast gate</dt>
                    <dd>WCAG 2.1 SC 1.4.3</dd>
                  </div>
                  <div>
                    <dt>Font delivery</dt>
                    <dd>7/7 proxied faces</dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="audit" aria-labelledby="audit-h">
          <div className="wrap">
            <div className="grid grid--top section-split">
              <h2 id="audit-h" className="span-5">
                {count} domains, one compiler
              </h2>
              <p className="span-6 start-7">
                ΔE00 measures each brand against generic Tailwind defaults of the same polarity. Select any row to load
                its live tokens, fonts and guardrails in the arena above.
              </p>
            </div>
            <AuditList rows={rows} />
          </div>
        </section>
      </main>

      <footer className="footer closing" id="contact" aria-labelledby="close-h">
        <div className="wrap">
          <div className="closing__cta close--word">
            <div className="section-head--split">
              <div>
                <h2 id="close-h">Compile your first domain</h2>
                <p className="t-lead">Paste any public domain and get {files} agent-ready files back.</p>
              </div>
              <a className="btn btn--primary" href="#arena" data-focus-domain="">
                Compile domain
                {ARROW}
              </a>
            </div>
            <p className="close__word" aria-hidden="true">
              BrandSkill
            </p>
          </div>
          <div className="closing__links">
            <div className="grid">
              <div className="span-4 stack-4">
                <a className="nav__logo" href="#top">
                  <span className="mark" data-mark="arc" aria-hidden="true" />
                  BrandSkill
                </a>
                <p className="footer__lede">Compiles live sites into verified design files for coding agents.</p>
              </div>
              <div className="span-2 footer__col">
                <h3>Product</h3>
                <ul>
                  <li>
                    <a href="#arena">Token lab</a>
                  </li>
                  <li>
                    <a href="#proof">Blinded eval</a>
                  </li>
                  <li>
                    <a href="#artifacts">Artifacts</a>
                  </li>
                </ul>
              </div>
              <div className="span-2 footer__col">
                <h3>Data</h3>
                <ul>
                  <li>
                    <a href="#pipeline">Pipeline</a>
                  </li>
                  <li>
                    <a href="#audit">Audit</a>
                  </li>
                </ul>
              </div>
              <div className="span-2 footer__col">
                <h3>Source</h3>
                <ul>
                  <li>
                    <a href="https://github.com/NDilanka/brandskill" rel="noreferrer">
                      GitHub
                    </a>
                  </li>
                  <li>
                    <a href="/cli.js">cli.js</a>
                  </li>
                </ul>
              </div>
              <div className="span-2 footer__col">
                <h3>Partner</h3>
                <ul>
                  <li>
                    <a href="https://context.dev" rel="noreferrer">
                      Context.dev
                    </a>
                  </li>
                  <li>
                    <a href="/icons-credits.json">Icon credits</a>
                  </li>
                </ul>
              </div>
            </div>
            <div className="footer__legal">
              <span>© 2026 BrandSkill. Powered by Context.dev. Product names and logos are trademarks of their owners.</span>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
