#!/usr/bin/env node
/**
 * BrandSkill Zero-Dependency CLI (CommonJS — runs cleanly on Node 18/20/22/24 stdin with zero flags)
 *
 * Fast 1-second zero-install usage:
 *   curl -fsSL https://brandskill.vercel.app/cli.js | node - stripe.com
 *   curl -fsSL https://brandskill.vercel.app/cli.js | node - linear.app --mode dark --out .claude/skills
 *
 * Local repo usage:
 *   node bin/brandskill.cjs anthropic.com --mode light
 *   node bin/brandskill.cjs install --agent all --dry-run
 *   node bin/brandskill.cjs compile --offline --fixture linear.app
 */

"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { parseArgs } = require("node:util");
const { pathToFileURL } = require("node:url");

const DEFAULT_API = "https://brandskill.vercel.app";
const SUPPORTED_AGENTS = [
  "claude",
  "cursor",
  "codex",
  "windsurf",
  "droid",
  "cline",
  "capy",
  "mcp",
  "opencode",
  "vscode",
];
const KIT_FILES = [
  "SKILL.md",
  "BRAND.md",
  "DESIGN.md",
  "tokens.css",
  "tailwind-theme.css",
  "tokens.dtcg.json",
  "audit.json",
];

const HELP_TEXT = `
BrandSkill v2.1 — Context.dev -> Agent Design System Compiler (W3C DTCG 2025.10 + OKLCH + WCAG 2.1)

Usage:
  curl -fsSL https://brandskill.vercel.app/cli.js | node - <domain> [options]
  node bin/brandskill.cjs <domain> [options]
  node bin/brandskill.cjs install --agent <target> [--dry-run] [--target <dir>] [--json]
  node bin/brandskill.cjs mcp
  node bin/brandskill.cjs compile <domain> [--offline] [--fixture [<name>]] [--mode auto|dark|light] [--out <dir>] [--json]
  node bin/brandskill.cjs inspect <kitDir-or-fixture> [--json]

Subcommands:
  install --agent <all|${SUPPORTED_AGENTS.join("|")}>
      Install the BrandSkill SKILL.md + MCP server config project-locally.
      --dry-run writes nothing and prints the exact plan + snippets.
      --target <dir> defaults to the current directory. Never edits global configs.
  mcp
      Launch the BrandSkill stdio MCP server (bin/brandskill-mcp.cjs).
      Live extraction needs CONTEXT_API_KEY from Context.dev.
  compile <domain> [--offline] [--fixture [<name>]]
      Compile a BrandSkill kit locally via plugin/kit.mjs (7 files: SKILL.md,
      BRAND.md, DESIGN.md, tokens.css, tailwind-theme.css, tokens.dtcg.json,
      audit.json). --offline/--fixture makes zero network calls.
      --out <dir> is the kit directory (default: .claude/skills/<domain>-design-system).
  inspect <kitDir-or-fixture> [--json]
      Inspect a kit directory or offline fixture (palette, typography,
      logos, WCAG, tokens). Use --fixture <name> for offline fixtures.
  gate ...
      Brand CI: score a rendered page against the brand's real site.

Legacy options (<domain>):
  -m, --mode <auto|dark|light>  Preferred color scheme (default: auto)
  -o, --out <dir>               Output root directory (default: .claude/skills)
      --api <url>               Compiler API base URL (default: ${DEFAULT_API})
  -h, --help                    Show this help

Examples:
  curl -fsSL https://brandskill.vercel.app/cli.js | node - linear.app
  curl -fsSL https://brandskill.vercel.app/cli.js | node - stripe.com --mode light --out ./design
  node bin/brandskill.cjs install --agent all --dry-run
  node bin/brandskill.cjs install --agent claude --target /path/to/project
  node bin/brandskill.cjs compile --offline --fixture linear.app --out ./linear-kit
  node bin/brandskill.cjs inspect --fixture linear.app --json
`;

function printHelp() {
  console.log(HELP_TEXT);
}

function normalizeDomain(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split("/")[0]
    .split("?")[0]
    .split("#")[0];
}

function slugify(value) {
  return String(value).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function repoPath(...parts) {
  return path.join(__dirname, "..", ...parts);
}

async function importPluginModule(relPath) {
  const abs = repoPath(...relPath.split("/"));
  if (!fs.existsSync(abs)) {
    throw new Error(
      `Plugin module ${relPath} is not available in this checkout yet (expected at ${abs}).`,
    );
  }
  return import(pathToFileURL(abs).href);
}

function fail(message, code) {
  console.error(`[BrandSkill] ${message}`);
  process.exit(code || 1);
}

// ---------------------------------------------------------------------------
// install
// ---------------------------------------------------------------------------
async function runInstall(args) {
  let parsed;
  try {
    parsed = parseArgs({
      args,
      allowPositionals: true,
      options: {
        agent: { type: "string" },
        target: { type: "string" },
        "dry-run": { type: "boolean", default: false },
        json: { type: "boolean", default: false },
        help: { type: "boolean", short: "h", default: false },
      },
    });
  } catch (err) {
    fail(`Argument error: ${err instanceof Error ? err.message : String(err)}`, 1);
  }

  if (parsed.values.help) {
    printHelp();
    process.exit(0);
  }

  const agent = String(parsed.values.agent || "").trim().toLowerCase();
  if (!agent || (agent !== "all" && !SUPPORTED_AGENTS.includes(agent))) {
    console.error(
      `[BrandSkill] Missing or invalid --agent "${parsed.values.agent || ""}". ` +
        `Supported agents: all, ${SUPPORTED_AGENTS.join(", ")}.`,
    );
    console.error("Example: node bin/brandskill.cjs install --agent all --dry-run");
    process.exit(1);
  }

  const targetDir = parsed.values.target
    ? path.resolve(String(parsed.values.target))
    : process.cwd();
  const dryRun = Boolean(parsed.values["dry-run"]);
  const asJson = Boolean(parsed.values.json);

  let result;
  try {
    const installer = await importPluginModule("plugin/installer.mjs");
    result = installer.installBrandSkill({
      agent,
      dryRun,
      targetDir,
      json: asJson,
    });
  } catch (err) {
    fail(err instanceof Error ? err.message : String(err), 2);
  }

  if (asJson) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(
      `\n[BrandSkill] Install ${dryRun ? "plan (dry-run: no files written)" : "complete"} — agent(s): ${result.agents.join(", ")}`,
    );
    console.log(`  Target dir : ${result.targetDir}`);
    console.log(`  MCP server : ${result.serverEntry}`);
    console.log("\nOperations:");
    for (const op of result.operations) {
      const extra = op.deduplicated ? " (deduplicated)" : "";
      const errSuffix = op.error ? ` — ERROR: ${op.error}` : "";
      const status = op.discoveryStatus
        ? op.discoveryStatus === "snippet-only"
          ? " [SNIPPET ONLY]"
          : " [verified]"
        : "";
      console.log(`  - [${op.agent}]${status} ${op.type} ${op.action} ${op.path}${extra}${errSuffix}`);
    }
    if (result.targetsMeta && Object.keys(result.targetsMeta).length > 0) {
      console.log("\nDiscovery status:");
      for (const [name, meta] of Object.entries(result.targetsMeta)) {
        const label = meta.discoveryStatus === "snippet-only" ? "[SNIPPET ONLY]" : "[verified]";
        const extra =
          meta.skillDiscoveryStatus && meta.skillDiscoveryStatus !== meta.discoveryStatus
            ? ` (skill: ${meta.skillDiscoveryStatus})`
            : "";
        console.log(
          `  - ${name}: ${label} discoveryStatus=${meta.discoveryStatus} verifiedAutoDiscovery=${meta.verifiedAutoDiscovery}${extra} — config: ${meta.configPath}, skill: ${meta.skillPath}`,
        );
      }
    }
    if (result.manualStdioForms && result.manualStdioForms.capy) {
      console.log("\nCapy manual STDIO form (command/args/cwd/env):");
      console.log(JSON.stringify(result.manualStdioForms.capy, null, 2));
    }
    if (result.snippets && Object.keys(result.snippets).length > 0) {
      console.log("\nConfig snippets:");
      for (const [name, snippet] of Object.entries(result.snippets)) {
        const specPath = (result.operations.find((op) => op.agent === name && op.type === "config") || {}).path;
        const meta = result.targetsMeta && result.targetsMeta[name];
        const label = meta && meta.discoveryStatus === "snippet-only" ? " [SNIPPET ONLY]" : meta ? " [verified]" : "";
        console.log(`\n--- ${name}${label}${specPath ? ` (${specPath})` : ""} ---`);
        console.log(snippet);
      }
    }
    if (result.notes && result.notes.length > 0) {
      console.log("\nNotes:");
      for (const note of result.notes) console.log(`  - ${note}`);
    }
    if (result.errors && result.errors.length > 0) {
      console.log("\nErrors:");
      for (const e of result.errors) console.log(`  - [${e.agent}] ${e.path}: ${e.message}`);
    }
    console.log("");
  }
  process.exit(result.ok ? 0 : 2);
}

// ---------------------------------------------------------------------------
// mcp
// ---------------------------------------------------------------------------
function runMcp(args) {
  if (args.includes("--help") || args.includes("-h")) {
    printHelp();
    process.exit(0);
  }
  const entry = repoPath("bin", "brandskill-mcp.cjs");
  if (!fs.existsSync(entry)) {
    console.error(
      `[BrandSkill] MCP server entrypoint not found at ${entry}. ` +
        "It ships as bin/brandskill-mcp.cjs in this repo.",
    );
    process.exit(2);
  }
  const { spawnSync } = require("node:child_process");
  const extra = args.filter((a) => a !== "mcp");
  const run = spawnSync(process.execPath, [entry, ...extra], { stdio: "inherit" });
  if (run.error) {
    console.error(`[BrandSkill] Failed to launch MCP server: ${run.error.message}`);
    process.exit(2);
  }
  process.exit(run.status ?? 2);
}

// ---------------------------------------------------------------------------
// compile / inspect (shared manual arg parsing; --fixture value is optional)
// ---------------------------------------------------------------------------
function scanModeArgs(args, { allowTarget = false } = {}) {
  const out = {
    positional: [],
    offline: false,
    hasFixtureFlag: false,
    fixture: undefined,
    mode: "auto",
    outDir: undefined,
    target: undefined,
    domain: undefined,
    json: false,
    help: false,
  };
  for (let i = 0; i < args.length; i++) {
    const tok = args[i];
    const takeValue = (flag) => {
      if (tok.includes("=")) return tok.slice(tok.indexOf("=") + 1);
      const next = args[i + 1];
      if (next === undefined) fail(`Missing value for ${flag}.`, 1);
      i += 1;
      return next;
    };
    if (tok === "--offline") out.offline = true;
    else if (tok === "--fixture" || tok.startsWith("--fixture=")) {
      out.hasFixtureFlag = true;
      if (tok.includes("=")) {
        out.fixture = tok.slice(tok.indexOf("=") + 1) || undefined;
      } else if (args[i + 1] !== undefined && !String(args[i + 1]).startsWith("-")) {
        i += 1;
        out.fixture = args[i];
      }
    } else if (tok === "--mode" || tok.startsWith("--mode=")) out.mode = takeValue("--mode");
    else if (tok === "--out" || tok.startsWith("--out=")) out.outDir = takeValue("--out");
    else if (tok === "--target" || tok.startsWith("--target=")) out.target = takeValue("--target");
    else if (tok === "--domain" || tok.startsWith("--domain=")) out.domain = takeValue("--domain");
    else if (tok === "--json") out.json = true;
    else if (tok === "--help" || tok === "-h") out.help = true;
    else if (tok.startsWith("-")) fail(`Unknown option "${tok}".`, 1);
    else out.positional.push(tok);
  }
  void allowTarget;
  return out;
}

function validateMode(mode) {
  const m = String(mode || "auto").toLowerCase();
  if (!["auto", "dark", "light"].includes(m)) {
    fail(`Invalid --mode "${mode}". Use auto, dark, or light.`, 1);
  }
  return m;
}

async function defaultFixtureDomain() {
  try {
    const mod = await importPluginModule("plugin/retrieval.mjs");
    if (typeof mod.DEFAULT_FIXTURE_DOMAIN === "string" && mod.DEFAULT_FIXTURE_DOMAIN) {
      return mod.DEFAULT_FIXTURE_DOMAIN;
    }
  } catch {
    // fall through to the documented default
  }
  return "linear.app";
}

async function runCompile(args) {
  const parsed = scanModeArgs(args);
  if (parsed.help) {
    printHelp();
    process.exit(0);
  }
  if (parsed.positional.length > 1) {
    fail(`Unexpected extra argument "${parsed.positional[1]}". Usage: compile <domain> [--offline] [--fixture [<name>]]`, 1);
  }
  const mode = validateMode(parsed.mode);

  let fixture = parsed.fixture;
  if (parsed.hasFixtureFlag && fixture === undefined) {
    fixture = parsed.positional[0] || parsed.domain || (await defaultFixtureDomain());
  }
  let domainRaw = parsed.positional[0] || parsed.domain || fixture;
  if (!domainRaw) {
    fail("compile requires a <domain> or --fixture [<name>]. Example: node bin/brandskill.cjs compile --offline --fixture linear.app", 1);
  }
  const domain = normalizeDomain(domainRaw);
  if (!domain) fail(`Invalid domain "${domainRaw}".`, 1);

  const hasFixture = parsed.hasFixtureFlag || parsed.offline;
  const effectiveFixture = parsed.hasFixtureFlag
    ? normalizeDomain(fixture)
    : parsed.offline
      ? domain
      : undefined;
  const offline = Boolean(parsed.offline || parsed.hasFixtureFlag);

  const slug = slugify(domain);
  const outDir = parsed.outDir
    ? path.resolve(String(parsed.outDir))
    : path.resolve(process.cwd(), ".claude/skills", `${slug}-design-system`);

  let kit;
  try {
    const kitMod = await importPluginModule("plugin/kit.mjs");
    if (typeof kitMod.compileBrandKit !== "function" || typeof kitMod.writeBrandKit !== "function") {
      fail("plugin/kit.mjs does not export compileBrandKit/writeBrandKit in this checkout.", 2);
    }
    kit = await kitMod.compileBrandKit({
      domain,
      mode,
      offline,
      fixture: effectiveFixture,
    });
    await kitMod.writeBrandKit(kit, outDir);
  } catch (err) {
    if (err && err.__brandskillExit) throw err;
    fail(err instanceof Error ? err.message : String(err), 2);
  }

  // Verify the expected artifacts landed (kit writer owns contents).
  const written = KIT_FILES.filter((f) => fs.existsSync(path.join(outDir, f)));

  const summary = (kit && kit.summary) || null;
  if (parsed.json) {
    console.log(
      JSON.stringify(
        {
          ok: true,
          domain,
          mode,
          offline,
          fixture: effectiveFixture || null,
          source: (kit && kit.source) || null,
          outDir,
          files: written,
          ...(summary ? { summary } : {}),
        },
        null,
        2,
      ),
    );
  } else {
    const title =
      (summary && summary.title) ||
      (kit && kit.bundle && kit.bundle.audit && kit.bundle.audit.title) ||
      domain;
    console.log(`\n[OK] Compiled BrandSkill kit for ${title} (${domain} · mode=${mode}${offline ? " · offline fixture" : ""})`);
    console.log(`     Written to: ${outDir}`);
    console.log(`     Files     : ${written.join(", ") || "(see out dir)"}\n`);
  }
  process.exit(0);
}

function summarizeInspect(result) {
  if (!result || typeof result !== "object") {
    console.log(String(result ?? ""));
    return;
  }
  // Worker-1 inspectBrandKit() shape: { source, kit_dir?, domain, title,
  // mode, valid, missing_files, palette, typography, logo_assets, tokens,
  // wcag, geometry, metrics, anti_slop_rules, font_faces, files }.
  const palette = result.palette !== undefined ? result.palette : result.colors;
  const logoAssets = result.logo_assets;
  const hasRecognized =
    palette !== undefined ||
    result.typography !== undefined ||
    logoAssets !== undefined ||
    result.wcag !== undefined ||
    result.tokens !== undefined;
  if (!hasRecognized) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }
  const title = result.title || result.domain;
  if (title) console.log(`Brand: ${title}`);
  if (result.mode) console.log(`Mode: ${result.mode}`);
  if (result.source) console.log(`Source: ${result.source}`);
  if (result.kit_dir) console.log(`Kit dir: ${result.kit_dir}`);
  if (result.valid !== undefined) console.log(`Valid: ${result.valid}`);
  if (Array.isArray(result.missing_files) && result.missing_files.length > 0) {
    console.log(`Missing files: ${result.missing_files.join(", ")}`);
  }
  if (palette !== undefined && palette !== null) {
    console.log("\nPalette:");
    console.log(typeof palette === "string" ? `  ${palette}` : JSON.stringify(palette, null, 2));
  }
  if (result.typography !== undefined && result.typography !== null) {
    console.log("\nTypography:");
    console.log(typeof result.typography === "string" ? `  ${result.typography}` : JSON.stringify(result.typography, null, 2));
  }
  if (logoAssets !== undefined && logoAssets !== null) {
    console.log("\nLogo assets:");
    console.log(typeof logoAssets === "string" ? `  ${logoAssets}` : JSON.stringify(logoAssets, null, 2));
  }
  if (result.wcag !== undefined && result.wcag !== null) {
    console.log("\nWCAG:");
    console.log(typeof result.wcag === "string" ? `  ${result.wcag}` : JSON.stringify(result.wcag, null, 2));
  }
  if (result.tokens !== undefined && result.tokens !== null) {
    console.log("\nTokens:");
    if (typeof result.tokens === "object") {
      const t = result.tokens;
      const groups = t.dtcg_groups;
      console.log(`  CSS variables: ${t.css_variable_count ?? "n/a"}`);
      console.log(`  Tailwind tokens: ${t.tailwind_token_count ?? t.tailwind_theme_tokens ?? "n/a"}`);
      if (groups && typeof groups === "object") {
        console.log(`  DTCG groups: ${JSON.stringify(groups)}`);
      }
    } else {
      console.log(`  ${result.tokens}`);
    }
  }
  if (result.font_faces !== undefined && Array.isArray(result.font_faces) && result.font_faces.length > 0) {
    console.log(`\nFont faces: ${result.font_faces.length}`);
  }
  if (result.files && typeof result.files === "object") {
    const names = Object.entries(result.files)
      .filter(([, v]) => v && v.present)
      .map(([k]) => k);
    if (names.length > 0) console.log(`\nFiles present: ${names.join(", ")}`);
  }
}

async function runInspect(args) {
  const parsed = scanModeArgs(args);
  if (parsed.help) {
    printHelp();
    process.exit(0);
  }
  if (parsed.positional.length > 1) {
    fail(`Unexpected extra argument "${parsed.positional[1]}". Usage: inspect <kitDir-or-fixture> [--json]`, 1);
  }

  let fixture = parsed.fixture;
  if (parsed.hasFixtureFlag && fixture === undefined) {
    fixture = parsed.positional[0] || parsed.domain || (await defaultFixtureDomain());
  }

  const positional = parsed.positional[0];
  let kitDir;
  let effectiveFixture = fixture ? normalizeDomain(fixture) : undefined;
  let domain = parsed.domain ? normalizeDomain(parsed.domain) : undefined;

  if (!fixture && positional) {
    const asDir = path.resolve(String(positional));
    if (fs.existsSync(asDir) && fs.statSync(asDir).isDirectory()) {
      kitDir = asDir;
    } else {
      // Bare name (e.g. `inspect linear.app`): treat as an offline fixture.
      effectiveFixture = normalizeDomain(positional);
      domain = domain || effectiveFixture;
    }
  }
  if (effectiveFixture && !domain) domain = effectiveFixture;
  if (!kitDir && !effectiveFixture && !domain) {
    fail("inspect requires a <kitDir>, a fixture name, or --fixture [<name>]. Example: node bin/brandskill.cjs inspect --fixture linear.app", 1);
  }

  let result;
  try {
    const kitMod = await importPluginModule("plugin/kit.mjs");
    if (typeof kitMod.inspectBrandKit !== "function") {
      fail("plugin/kit.mjs does not export inspectBrandKit in this checkout.", 2);
    }
    result = await kitMod.inspectBrandKit({
      kitDir,
      domain,
      fixture: effectiveFixture,
      offline: Boolean(parsed.offline || effectiveFixture),
    });
  } catch (err) {
    fail(err instanceof Error ? err.message : String(err), 2);
  }

  if (parsed.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log("\n[BrandSkill] Inspection\n");
    summarizeInspect(result);
    console.log("");
  }
  process.exit(0);
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
(async () => {
  const first = process.argv[2];

  if (first === "install") return runInstall(process.argv.slice(3));
  if (first === "mcp") return runMcp(process.argv.slice(3));
  if (first === "compile") return runCompile(process.argv.slice(3));
  if (first === "inspect") return runInspect(process.argv.slice(3));

  if (first === "gate") {
    // Brand CI: score a rendered page against the brand's real site (needs Chrome; set CHROME_PATH if not default).
    const os = require("node:os");
    const { spawnSync } = require("node:child_process");
    let gatePath = path.join(__dirname, "..", "public", "gate.mjs");
    if (!fs.existsSync(gatePath)) {
      const api = process.env.BRANDSKILL_API_URL || DEFAULT_API;
      const res = await fetch(`${api}/gate.mjs`);
      if (!res.ok) {
        console.error(`[BrandSkill] Could not download gate.mjs (HTTP ${res.status}).`);
        process.exit(2);
      }
      gatePath = path.join(os.tmpdir(), "brandskill-gate.mjs");
      fs.writeFileSync(gatePath, await res.text());
    }
    const run = spawnSync(process.execPath, [gatePath, ...process.argv.slice(3)], {
      stdio: "inherit",
      env: { ...process.env, BRANDSKILL_GATE_MAIN: "1" },
    });
    process.exit(run.status ?? 2);
  }

  let parsed;
  try {
    parsed = parseArgs({
      args: process.argv.slice(2),
      allowPositionals: true,
      options: {
        mode: { type: "string", short: "m", default: "auto" },
        out: { type: "string", short: "o", default: ".claude/skills" },
        api: { type: "string", default: process.env.BRANDSKILL_API_URL || DEFAULT_API },
        help: { type: "boolean", short: "h", default: false },
      },
    });
  } catch (err) {
    console.error(`[BrandSkill] Argument error: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }

  const domainArg = parsed.positionals[0];

  if (!domainArg || parsed.values.help) {
    console.log(HELP_TEXT);
    process.exit(0);
  }

  const mode = String(parsed.values.mode || "auto").toLowerCase();
  if (!["auto", "dark", "light"].includes(mode)) {
    console.error(`[BrandSkill] Invalid --mode "${mode}". Use auto, dark, or light.`);
    process.exit(1);
  }

  const outBase = String(parsed.values.out || ".claude/skills");
  const apiBase = String(parsed.values.api || DEFAULT_API).replace(/\/$/, "");

  const domain = normalizeDomain(domainArg);

  const slug = slugify(domain);
  const endpoint = `${apiBase}/api/compile?domain=${encodeURIComponent(domain)}&mode=${encodeURIComponent(mode)}`;

  console.log(`\n[BrandSkill] Compiling live Brand DNA for ${domain} (mode=${mode}) via Context.dev...`);
  const t0 = Date.now();

  let res;
  try {
    res = await fetch(endpoint, { signal: AbortSignal.timeout(35_000) });
  } catch (err) {
    console.error(`[BrandSkill] Network error: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }

  if (!res.ok) {
    const errText = await res.text();
    console.error(`[BrandSkill] Error (${res.status}): ${errText}`);
    process.exit(1);
  }

  const bundle = await res.json();
  const elapsed = ((Date.now() - t0) / 1000).toFixed(2);
  const outDir = path.resolve(process.cwd(), outBase, `${slug}-design-system`);
  fs.mkdirSync(outDir, { recursive: true });

  fs.writeFileSync(path.join(outDir, "SKILL.md"), bundle.skill_md, "utf-8");
  fs.writeFileSync(path.join(outDir, "DESIGN.md"), bundle.design_md, "utf-8");
  fs.writeFileSync(path.join(outDir, "tokens.dtcg.json"), bundle.tokens_dtcg_json, "utf-8");
  fs.writeFileSync(path.join(outDir, "tokens.css"), bundle.tokens_css, "utf-8");
  fs.writeFileSync(path.join(outDir, "tailwind-theme.css"), bundle.tailwind_theme_css, "utf-8");
  fs.writeFileSync(path.join(outDir, "audit.json"), JSON.stringify(bundle.audit, null, 2), "utf-8");

  const a = bundle.audit;
  const em = a.empirical_metrics;
  console.log(`\n[OK] Compiled ${a.title} (${a.domain} · ${a.mode}) in ${elapsed}s [${bundle.cache_status || "LIVE"}]`);
  if (a.mode_enforced_by_site) {
    console.log(`     Mode note    : Requested ${a.requested_mode}, but ${a.domain} serves ${a.mode} mode.`);
  }
  console.log(`     Display Font : ${a.typography.display_font} (${a.typography.display_font_loaded ? `${a.typography.emitted_font_faces} font faces extracted` : "fallback stack"})`);
  console.log(`     Canvas / Ink : ${a.colors.canvas} / ${a.colors.ink} (Accent: ${a.colors.accent})`);
  console.log(`     WCAG 2.1     : Ink/Bg ${a.wcag[0]?.ratio}:1 (${a.wcag[0]?.grade}) | CTA ${a.wcag[2]?.ratio}:1 (${a.wcag[2]?.grade})`);
  console.log(`     Baseline ΔE  : ${em.baseline_mean_delta_e} vs polarity-matched generic ${em.baseline_polarity} defaults`);
  console.log(`     Coverage     : ${em.token_coverage_extracted}/${em.token_coverage_total} live DOM token groups`);
  console.log(`     Compression  : ${em.raw_context_json_est_tokens} Context.dev JSON tok -> ${em.skill_est_tokens} SKILL.md tok (${em.json_to_skill_compression_pct}% smaller)`);
  console.log(`     Written to   : ${outDir}\n`);
})();
