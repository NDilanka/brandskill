import Arena from "@/components/Arena";
import Artifacts from "@/components/Artifacts";
import AuditList from "@/components/AuditList";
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
  const sanitized = rows.filter((r) => r.ink_sanitized).length;
  const demo = rows.find((r) => r.domain === "stripe.com") ?? rows[0];
  const files = 6;

  const pipeline = {
    layout: "bowtie",
    motion: { pulse: "none" },
    alt: `A domain goes through brand.retrieve, web.extractStyleguide and the font proxy into the compiler, which writes SKILL.md, DESIGN.md, DTCG tokens and a Tailwind theme.`,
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
              Compile domain
              {ARROW}
            </a>
          </div>          <button className="nav__toggle" type="button" aria-expanded="false" aria-label="Menu">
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
                <a className="pill" href="#audit">
                  <span>{count} live presets</span>
                  <span className="muted">See the audit</span>
                </a>
                <h1 id="hero-h">Design system compiler for coding agents</h1>
                <p className="hero__lead">
                  BrandSkill reads a live site through Context.dev and compiles its colours, fonts and spacing into SKILL.md,
                  DTCG tokens and CSS. {count} presets average {meanCompression}% fewer tokens than raw JSON.
                </p>
                <div className="btn-row">
                  <a className="btn btn--primary" href="#arena" data-focus-domain="">
                    Compile domain
                    {ARROW}
                  </a>
                  <a className="btn btn--secondary" href="#audit">
                    Inspect presets
                  </a>
                </div>
              </div>
              <div
                className="hero__window"
                data-fx="grain-gradient"
                data-fx-seed="31"
                data-fx-params='{"speed":0,"grainMotion":0,"calm":0.2,"calmX":0.5,"calmY":0.4,"tint":0.6,"contrast":0.55}'
                role="img"
                aria-label={`The BrandSkill CLI compiling ${demo.domain}: ${demo.coverage} token groups, ${demo.display_font}, ${demo.compression_pct}% smaller than the raw JSON`}
              >
                <div className="ly-piece" aria-hidden="true">
                  <div className="ui ui-panel ui-term" data-ui="terminal-run">
                    <div className="ui-term__head">
                      <span className="ui-dots" aria-hidden="true">
                        <i />
                        <i />
                        <i />
                      </span>
                      <span className="ui-term__title">brandskill</span>
                      <span className="ui-meta">node 18</span>
                      <span className="ui-spacer" />
                      <span className="ui-chip ui-chip--plain ui-term__branch">{demo.mode}</span>
                    </div>
                    <div className="ui-term__screen" data-term-screen="">
                      <div className="ui-term__track" data-term-track="">
                        <div className="ui-term__ln ui-term__cmd">
                          <span className="ui-term__cwd">~/</span>
                          <span className="ui-term__sig">$</span>
                          <span className="ui-term__typed" data-term-cmd="">
                            {`curl -fsSL brandskill.vercel.app/cli.js | node - ${demo.domain}`}
                          </span>
                        </div>
                        <div className="ui-term__ln ui-term__meter" data-term-out="" data-term-meter="">
                          <span className="ui-term__bar" style={{ ["--p" as string]: 1 }}>
                            <i />
                          </span>
                          <span className="ui-term__count" data-term-count="">
                            {demo.coverage.replace("/", " of ")} token groups
                          </span>
                        </div>
                        <TermStep path="Display font" n={demo.display_font} t={`${demo.emitted_font_faces} faces`} />
                        <TermStep path="Ink" n={demo.ink} t={demo.ink_sanitized ? "sanitized" : "clean"} />
                        <TermStep path="WCAG ink" n={`${demo.wcag_ink_ratio}:1`} t={demo.wcag_ink_grade} />
                        <TermStep path="SKILL.md" n={`${demo.skill_tokens} tokens`} t={`-${demo.compression_pct}%`} />                        <div className="ui-term__ln ui-term__sum" data-term-out="">
                          <span className="ui-term__key">Files</span>
                          <span className="ui-term__val">{files} written</span>
                        </div>
                        <div className="ui-term__ln ui-term__done" data-term-out="" data-term-done="">
                          <span className="ui-term__ok">
                            <svg viewBox="0 0 16 16" aria-hidden="true">
                              <path d="m4.5 8.3 2.4 2.4 4.6-5" />
                            </svg>
                          </span>
                          <b>Done</b>
                          <span className="ui-term__dim">in {demo.latency_s.toFixed(2)}s</span>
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
                </div>
              </div>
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
                  Both panes render one component with the same copy. The left takes generic Tailwind defaults of the same
                  polarity; the right takes the compiled tokens and the site&apos;s own font files.
                </p>
              </div>
              <Arena />
            </div>
            <div className="group">
              <TokensPanel />
            </div>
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
                  SKILL.md keeps the tokens, the type scale and the guardrails, and drops the rest of the raw Context.dev
                  response. {sanitized} of {count} inks needed sanitizing for contrast.
                </p>
              </div>
              <ul className="moment-rows span-6 start-7" aria-label="Raw JSON tokens against SKILL.md tokens">
                {rows.map((r) => (
                  <li key={r.domain}>
                    <b>{r.domain}</b>
                    <span>
                      {fmt(r.raw_json_tokens)} to {r.skill_tokens}
                    </span>
                    <span className="moment-rows__pct">{r.compression_pct}%</span>
                  </li>
                ))}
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
                The compiler calls brand.retrieve and web.extractStyleguide once, proxies the font files, then writes every
                artifact from the same tokens.
              </p>
            </div>
            <div className="panel pipeline-panel fill">
              <div className="dg" data-diagram={JSON.stringify(pipeline)} />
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
                ΔE00 measures each brand against generic Tailwind defaults of the same polarity. Select a row to load it in
                the arena.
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
                <p className="t-lead">Paste a public domain and get {files} files back.</p>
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
                <p className="footer__lede">Compiles live sites into design files for coding agents.</p>
              </div>
              <div className="span-2 footer__col">
                <h3>Product</h3>
                <ul>
                  <li>
                    <a href="#arena">Arena</a>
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
