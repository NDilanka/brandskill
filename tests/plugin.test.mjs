/**
 * BrandSkill plugin offline verification suite.
 *
 * Runs fully offline: every subprocess gets empty CONTEXT_API_KEY /
 * CONTEXT_DEV_API_KEY, no .env file is ever read, no live API call is made,
 * and installs only target OS temp directories (cleaned up afterwards).
 */
import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CLI = path.join(REPO_ROOT, "bin", "brandskill.cjs");
const MCP_ENTRY = path.join(REPO_ROOT, "bin", "brandskill-mcp.cjs");
const KIT_FILES = [
  "SKILL.md",
  "BRAND.md",
  "DESIGN.md",
  "tokens.css",
  "tailwind-theme.css",
  "tokens.dtcg.json",
  "audit.json",
];
const ALL_TARGETS = [
  "all",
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

const tempDirs = [];
function makeTempDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "brandskill-test-"));
  tempDirs.push(dir);
  return dir;
}

after(() => {
  for (const dir of tempDirs.splice(0)) {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      // best-effort cleanup
    }
  }
});

function offlineEnv(overrides = {}) {
  return {
    ...process.env,
    CONTEXT_API_KEY: "",
    CONTEXT_DEV_API_KEY: "",
    ...overrides,
  };
}

function runCli(args, { cwd = REPO_ROOT, env = offlineEnv() } = {}) {
  const res = spawnSync(process.execPath, [CLI, ...args], {
    cwd,
    env,
    encoding: "utf-8",
    maxBuffer: 32 * 1024 * 1024,
  });
  return { status: res.status, stdout: res.stdout || "", stderr: res.stderr || "" };
}

function listFilesRecursive(root) {
  const out = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else out.push(full);
    }
  };
  if (fs.existsSync(root)) walk(root);
  return out;
}

// ---------------------------------------------------------------------------
// Subprocess MCP stdio client (newline-delimited JSON-RPC)
// ---------------------------------------------------------------------------

class McpStdioClient {
  constructor({ framing = "newline" } = {}) {
    this.framing = framing;
    this.buffer = "";
    this.pending = new Map();
    this.nextId = 1;
    this.child = spawn(process.execPath, [MCP_ENTRY], {
      cwd: REPO_ROOT,
      env: offlineEnv(),
      stdio: ["pipe", "pipe", "pipe"],
    });
    this.stderr = "";
    this.child.stderr.on("data", (d) => {
      this.stderr += d.toString("utf-8");
    });
    this.child.stdout.on("data", (d) => this.onData(d));
  }

  onData(chunk) {
    this.buffer += chunk.toString("utf-8");
    if (this.framing === "length") {
      while (true) {
        const sep = this.buffer.indexOf("\r\n\r\n");
        if (sep === -1) return;
        const header = this.buffer.slice(0, sep);
        const match = header.match(/Content-Length:\s*(\d+)/i);
        if (!match) {
          this.buffer = this.buffer.slice(sep + 4);
          continue;
        }
        const len = parseInt(match[1], 10);
        const start = sep + 4;
        if (Buffer.byteLength(this.buffer.slice(start), "utf-8") < len) return;
        // Bodies here are ASCII JSON; byte length == string length for tests.
        const body = this.buffer.slice(start, start + len);
        this.buffer = this.buffer.slice(start + len);
        this.dispatch(JSON.parse(body));
      }
    } else {
      let idx;
      while ((idx = this.buffer.indexOf("\n")) !== -1) {
        const line = this.buffer.slice(0, idx);
        this.buffer = this.buffer.slice(idx + 1);
        if (!line.trim()) continue;
        this.dispatch(JSON.parse(line));
      }
    }
  }

  dispatch(msg) {
    const waiter = this.pending.get(msg.id);
    if (waiter) {
      this.pending.delete(msg.id);
      waiter(msg);
    }
  }

  request(method, params = {}) {
    const id = this.nextId++;
    const payload = JSON.stringify({ jsonrpc: "2.0", id, method, params });
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Timeout waiting for ${method} (id=${id}). stderr: ${this.stderr}`));
      }, 30000);
      this.pending.set(id, (msg) => {
        clearTimeout(timer);
        resolve(msg);
      });
      this.write(payload);
    });
  }

  notify(method, params = {}) {
    this.write(JSON.stringify({ jsonrpc: "2.0", method, params }));
  }

  write(payload) {
    if (this.framing === "length") {
      this.child.stdin.write(`Content-Length: ${Buffer.byteLength(payload, "utf-8")}\r\n\r\n${payload}`);
    } else {
      this.child.stdin.write(`${payload}\n`);
    }
  }

  async close() {
    try {
      this.child.stdin.end();
    } catch {
      // already closed
    }
    await new Promise((resolve) => {
      const done = () => resolve();
      this.child.once("exit", done);
      setTimeout(() => {
        try {
          this.child.kill("SIGKILL");
        } catch {
          // ignore
        }
        done();
      }, 5000);
    });
  }
}

async function withMcpClient(fn, opts) {
  const client = new McpStdioClient(opts);
  try {
    return await fn(client);
  } finally {
    await client.close();
  }
}

function parseToolResult(msg) {
  assert.equal(msg.error, undefined, `expected no JSON-RPC error, got: ${JSON.stringify(msg.error)}`);
  const result = msg.result;
  assert.ok(result && typeof result === "object", "tools/call result must be an object");
  const text = result.content?.[0]?.text;
  assert.equal(typeof text, "string", "tool result must carry text content");
  // Tool errors carry a plain-text message; successes carry JSON text.
  let json = null;
  if (result.isError !== true) {
    json = JSON.parse(text);
  }
  return { result, json };
}

function assertLinearKit(inspection, label) {
  assert.equal(inspection.domain, "linear.app", `${label}: domain`);
  assert.equal(inspection.mode, "dark", `${label}: mode`);
  assert.equal(inspection.valid, true, `${label}: valid`);

  // Palette (exact values verified against `inspect --fixture linear.app --json`)
  const p = inspection.palette;
  assert.equal(p.canvas, "#08090a", `${label}: canvas`);
  assert.equal(p.surface, "#0f1011", `${label}: surface`);
  assert.equal(p.ink, "#f7f8f8", `${label}: ink`);
  assert.equal(p.accent, "#7170ff", `${label}: accent`);
  assert.equal(p.cta_bg, "#e5e5e6", `${label}: cta_bg`);
  assert.equal(p.canvas_oklch, "oklch(0.139 0.0029 246.3)", `${label}: canvas oklch`);
  assert.equal(p.surface_oklch, "oklch(0.172 0.0026 248.0)", `${label}: surface oklch`);
  assert.equal(p.ink_oklch, "oklch(0.978 0.0011 197.1)", `${label}: ink oklch`);
  assert.equal(p.accent_oklch, "oklch(0.623 0.2069 278.8)", `${label}: accent oklch`);
  assert.ok(Array.isArray(p.palette) && p.palette.length >= 4, `${label}: primitive palette swatches`);
  for (const swatch of p.palette) {
    assert.match(swatch.hex, /^#[0-9a-f]{6}$/i, `${label}: swatch hex ${swatch.hex}`);
    assert.match(swatch.oklch, /^oklch\(/, `${label}: swatch oklch ${swatch.oklch}`);
  }
  assert.ok(
    p.palette.some((s) => s.hex.toLowerCase() === "#7170ff" && s.name === "Stargate Shimmer"),
    `${label}: primitive accent swatch present`,
  );

  // Typography
  const t = inspection.typography;
  assert.equal(t.display_font, "Inter Variable", `${label}: display font`);
  assert.equal(t.body_font, "Inter Variable", `${label}: body font`);
  assert.equal(t.mono_font, "Berkeley Mono", `${label}: mono font`);
  assert.ok(t.emitted_font_faces >= 1, `${label}: emitted_font_faces >= 1`);
  assert.equal(t.emitted_font_faces, 8, `${label}: emitted_font_faces === 8`);
  assert.equal(t.h1.size, "72px", `${label}: h1 size`);
  assert.equal(t.h1.weight, 510, `${label}: h1 weight`);
  assert.equal(t.h1.letter_spacing, "-1.41px", `${label}: h1 tracking`);
  assert.equal(t.body.size, "15px", `${label}: body size`);
  assert.ok(Array.isArray(inspection.font_faces), `${label}: font_faces array`);
  assert.equal(inspection.font_faces.length, t.emitted_font_faces, `${label}: font_faces length matches emitted count`);

  // Logo assets
  assert.ok(inspection.logo_assets.logo_url, `${label}: logo_url present`);
  assert.match(inspection.logo_assets.logo_url, /\.svg($|\?)/i, `${label}: logo_url is SVG`);
  assert.equal(inspection.logo_assets.logo_is_svg, true, `${label}: logo_is_svg`);
  assert.equal(inspection.logo_assets.logo_mode, "light", `${label}: logo_mode`);

  // Tokens: W3C DTCG groups present with leaf tokens
  const groups = inspection.tokens.dtcg_groups;
  for (const g of ["color", "typography", "spacing", "radius", "shadow"]) {
    assert.ok(groups[g] > 0, `${label}: dtcg group ${g} has tokens`);
  }
  assert.ok(inspection.tokens.css_variable_count > 0, `${label}: css vars counted`);
  assert.ok(inspection.tokens.tailwind_token_count > 0, `${label}: tailwind tokens counted`);

  // WCAG ratios (exact verified values)
  const byPair = Object.fromEntries(inspection.wcag.map((w) => [w.pair, w]));
  assert.equal(byPair["Ink on Canvas"].ratio, 18.73, `${label}: Ink/Canvas ratio`);
  assert.equal(byPair["Ink on Canvas"].grade, "AAA", `${label}: Ink/Canvas grade`);
  assert.equal(byPair["CTA Ink on CTA Bg"].ratio, 15.83, `${label}: CTA ratio`);
  assert.equal(byPair["CTA Ink on CTA Bg"].grade, "AAA", `${label}: CTA grade`);
  assert.equal(byPair["Accent on Canvas"].ratio, 5.18, `${label}: Accent ratio`);
  assert.equal(byPair["Accent on Canvas"].grade, "AA", `${label}: Accent grade`);

  // Metrics: honest compression numbers (verified against fixture compile)
  assert.equal(inspection.metrics.token_coverage_extracted, 8, `${label}: coverage extracted`);
  assert.equal(inspection.metrics.token_coverage_total, 8, `${label}: coverage total`);
  assert.equal(inspection.metrics.raw_context_json_est_tokens, 1919, `${label}: raw json tokens`);
  assert.equal(inspection.metrics.skill_est_tokens, 1770, `${label}: skill tokens`);
  assert.equal(inspection.metrics.full_bundle_est_tokens, 5722, `${label}: full bundle tokens`);
  assert.equal(inspection.metrics.json_to_skill_compression_pct, 7.7, `${label}: raw-to-skill compression pct`);
}

function assertKitFiles(dir, label) {
  for (const name of KIT_FILES) {
    assert.ok(fs.existsSync(path.join(dir, name)), `${label}: ${name} exists`);
  }
  const tokensCss = fs.readFileSync(path.join(dir, "tokens.css"), "utf-8");
  assert.match(tokensCss, /--brand-canvas:\s*#08090a/, `${label}: tokens.css --brand-canvas`);
  assert.match(tokensCss, /--brand-accent:\s*#7170ff/, `${label}: tokens.css --brand-accent`);
  assert.match(tokensCss, /@font-face/, `${label}: tokens.css @font-face`);

  const tailwind = fs.readFileSync(path.join(dir, "tailwind-theme.css"), "utf-8");
  assert.match(tailwind, /@theme/, `${label}: tailwind @theme`);
  assert.match(tailwind, /--color-canvas:\s*#08090a/, `${label}: tailwind --color-canvas`);
  assert.match(tailwind, /--color-accent:\s*#7170ff/, `${label}: tailwind --color-accent`);

  const dtcg = JSON.parse(fs.readFileSync(path.join(dir, "tokens.dtcg.json"), "utf-8"));
  for (const g of ["color", "typography", "spacing", "radius", "shadow"]) {
    assert.ok(dtcg[g] && typeof dtcg[g] === "object", `${label}: dtcg.${g} present`);
  }
  const ext = dtcg["$extensions"];
  assert.ok(ext, `${label}: dtcg $extensions present`);
  assert.match(JSON.stringify(ext), /2025\.10/, `${label}: dtcg declares 2025.10 spec`);

  const skill = fs.readFileSync(path.join(dir, "SKILL.md"), "utf-8");
  assert.match(skill, /linear\.app/i, `${label}: SKILL.md names the brand`);
  const brand = fs.readFileSync(path.join(dir, "BRAND.md"), "utf-8");
  assert.match(brand, /#08090a/, `${label}: BRAND.md carries canvas hex`);
  assert.match(brand, /Inter Variable/, `${label}: BRAND.md carries display font`);
}

// ---------------------------------------------------------------------------
// 1. Subprocess MCP JSON-RPC (newline framing)
// ---------------------------------------------------------------------------

test("MCP initialize returns brandskill serverInfo, tools capability, protocolVersion", async () => {
  await withMcpClient(async (client) => {
    const msg = await client.request("initialize", { protocolVersion: "2024-11-05" });
    assert.equal(msg.result.serverInfo.name, "brandskill");
    assert.ok(msg.result.capabilities.tools, "capabilities.tools present");
    assert.equal(msg.result.protocolVersion, "2024-11-05");
  });
});

test("MCP notifications/initialized + ping returns {}", async () => {
  await withMcpClient(async (client) => {
    client.notify("notifications/initialized", {});
    const msg = await client.request("ping", {});
    assert.deepEqual(msg.result, {});
  });
});

test("MCP tools/list exposes the 3 brandskill tools with object inputSchemas", async () => {
  await withMcpClient(async (client) => {
    const msg = await client.request("tools/list", {});
    const names = msg.result.tools.map((t) => t.name);
    for (const expected of ["brandskill_extract", "brandskill_generate", "brandskill_inspect"]) {
      assert.ok(names.includes(expected), `tools/list includes ${expected}`);
    }
    for (const tool of msg.result.tools) {
      assert.ok(tool.description && tool.description.length > 0, `${tool.name} description non-empty`);
      assert.equal(tool.inputSchema.type, "object", `${tool.name} inputSchema.type`);
      assert.ok(
        tool.inputSchema.properties && typeof tool.inputSchema.properties === "object",
        `${tool.name} inputSchema.properties present`,
      );
    }
  });
});

test("MCP extract live stripe.com without key errors (domain from task spec)", async () => {
  await withMcpClient(async (client) => {
    const msg = await client.request("tools/call", {
      name: "brandskill_extract",
      arguments: { domain: "stripe.com" },
    });
    const { result } = parseToolResult(msg);
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /CONTEXT_API_KEY/);
  });
});

test("MCP extract live without key errors and mentions CONTEXT_API_KEY", async () => {
  await withMcpClient(async (client) => {
    const msg = await client.request("tools/call", {
      name: "brandskill_extract",
      arguments: { domain: "linear.app" },
    });
    const { result } = parseToolResult(msg);
    assert.equal(result.isError, true, "live extract without key must be isError");
    const text = result.content[0].text;
    assert.match(text, /CONTEXT_API_KEY/, "error message mentions CONTEXT_API_KEY");
    assert.match(text, /Missing/i, "error message explains the key is missing");
  });
});

test("MCP extract offline fixtures (linear.app + context.dev) return raw payloads", async () => {
  await withMcpClient(async (client) => {
    for (const fixture of ["linear.app", "context.dev"]) {
      const msg = await client.request("tools/call", {
        name: "brandskill_extract",
        arguments: { offline: true, fixture },
      });
      const { result, json } = parseToolResult(msg);
      assert.notEqual(result.isError, true, `${fixture}: not an error`);
      assert.equal(json.source, "offline-fixture", `${fixture}: source`);
      assert.equal(json.domain, fixture, `${fixture}: domain`);
      assert.ok(json.brandPayload, `${fixture}: brandPayload present`);
      assert.ok(json.styleguidePayload, `${fixture}: styleguidePayload present`);
    }
  });
});

test("MCP generate offline writes all 7 kit files to out_dir", async () => {
  const outDir = makeTempDir();
  await withMcpClient(async (client) => {
    const msg = await client.request("tools/call", {
      name: "brandskill_generate",
      arguments: { offline: true, fixture: "linear.app", out_dir: outDir },
    });
    const { result, json } = parseToolResult(msg);
    assert.notEqual(result.isError, true, "generate must not error");
    assert.equal(json.domain, "linear.app");
    assert.deepEqual([...json.kit_files].sort(), [...KIT_FILES].sort(), "kit_files lists the 7 files");
    assert.ok(json.written, "written summary present");
    assert.equal(json.written.files.length, 7, "7 files written");
  });
  assertKitFiles(outDir, "mcp-generate");
});

test("MCP inspect covers kit palette, typography, logo, tokens (dir + fixture)", async () => {
  const kitDir = makeTempDir();
  await withMcpClient(async (client) => {
    // Generate a kit first, then inspect it from disk.
    const genMsg = await client.request("tools/call", {
      name: "brandskill_generate",
      arguments: { offline: true, fixture: "linear.app", out_dir: kitDir },
    });
    parseToolResult(genMsg);

    const dirMsg = await client.request("tools/call", {
      name: "brandskill_inspect",
      arguments: { kit_dir: kitDir },
    });
    const { result: dirResult, json: dirJson } = parseToolResult(dirMsg);
    assert.notEqual(dirResult.isError, true, "inspect dir must not error");
    assert.equal(dirJson.source, "kit-dir");
    assertLinearKit(dirJson, "mcp-inspect-dir");

    const fixtureMsg = await client.request("tools/call", {
      name: "brandskill_inspect",
      arguments: { offline: true, fixture: "linear.app" },
    });
    const { result: fixtureResult, json: fixtureJson } = parseToolResult(fixtureMsg);
    assert.notEqual(fixtureResult.isError, true, "inspect fixture must not error");
    assert.equal(fixtureJson.source, "offline-fixture");
    assertLinearKit(fixtureJson, "mcp-inspect-fixture");
  });
});

test("MCP unknown method returns -32601", async () => {
  await withMcpClient(async (client) => {
    const msg = await client.request("brandskill/nope", {});
    assert.equal(msg.error.code, -32601, "unknown method code");
    assert.match(msg.error.message, /Method not found/, "unknown method message");
  });
});

test("MCP Content-Length framing over stdio works end to end", async () => {
  await withMcpClient(
    async (client) => {
      const init = await client.request("initialize", { protocolVersion: "2024-11-05" });
      assert.equal(init.result.serverInfo.name, "brandskill");
      client.notify("notifications/initialized", {});
      const listed = await client.request("tools/list", {});
      assert.equal(listed.result.tools.length, 3);
      const ping = await client.request("ping", {});
      assert.deepEqual(ping.result, {});
    },
    { framing: "length" },
  );
});

// ---------------------------------------------------------------------------
// 2. CLI install: dry-run + temp-target for every agent target
// ---------------------------------------------------------------------------

const TARGET_EXPECTATIONS = {
  claude: { skill: ".claude/skills/brandskill/SKILL.md", config: ".mcp.json", rootKey: "mcpServers" },
  cursor: { skill: ".cursor/skills/brandskill/SKILL.md", config: ".cursor/mcp.json", rootKey: "mcpServers" },
  codex: { skill: ".agents/skills/brandskill/SKILL.md", config: ".codex/config.toml", rootKey: "mcp_servers" },
  windsurf: { skill: ".windsurf/skills/brandskill/SKILL.md", config: ".windsurf/mcp_config.snippet.json", rootKey: "mcpServers" },
  droid: { skill: ".factory/skills/brandskill/SKILL.md", config: ".factory/mcp.snippet.json", rootKey: "mcpServers" },
  cline: { skill: ".cline/skills/brandskill/SKILL.md", config: ".cline/mcp_settings.snippet.json", rootKey: "mcpServers" },
  capy: { skill: "skills/brandskill/SKILL.md", config: ".mcp.json", rootKey: "mcpServers" },
  mcp: { skill: ".agents/skills/brandskill/SKILL.md", config: ".mcp.json", rootKey: "mcpServers" },
  opencode: { skill: ".opencode/skills/brandskill/SKILL.md", config: "opencode.json", rootKey: "mcp" },
  vscode: { skill: ".github/skills/brandskill/SKILL.md", config: ".vscode/mcp.json", rootKey: "servers" },
};

test("CLI --dry-run exits 0, writes zero files, prints safe snippets (all targets)", () => {
  for (const target of ALL_TARGETS) {
    const dir = makeTempDir();
    const run = runCli(["install", "--agent", target, "--dry-run", "--target", dir]);
    assert.equal(run.status, 0, `--agent ${target} --dry-run exit 0. stderr: ${run.stderr}`);
    assert.match(run.stdout, /dry-run/, `--agent ${target} output mentions dry-run`);
    assert.match(run.stdout, /brandskill/, `--agent ${target} output shows brandskill snippet`);
    const files = listFilesRecursive(dir);
    assert.equal(files.length, 0, `--agent ${target} --dry-run created zero files, found: ${files.join(", ")}`);
  }
});

test("CLI temp-target install writes SKILL.md + valid config (every single target)", () => {
  const sourceSkill = fs.readFileSync(path.join(REPO_ROOT, "skills", "brandskill", "SKILL.md"), "utf-8");
  for (const [target, exp] of Object.entries(TARGET_EXPECTATIONS)) {
    const dir = makeTempDir();
    const run = runCli(["install", "--agent", target, "--target", dir]);
    assert.equal(run.status, 0, `--agent ${target} exit 0. stderr: ${run.stderr}\nstdout tail: ${run.stdout.slice(-800)}`);

    const skillAbs = path.join(dir, ...exp.skill.split("/"));
    assert.ok(fs.existsSync(skillAbs), `${target}: SKILL.md at ${exp.skill}`);
    assert.equal(fs.readFileSync(skillAbs, "utf-8"), sourceSkill, `${target}: SKILL.md matches skills/brandskill/SKILL.md`);

    const configAbs = path.join(dir, ...exp.config.split("/"));
    assert.ok(fs.existsSync(configAbs), `${target}: config at ${exp.config}`);
    const configText = fs.readFileSync(configAbs, "utf-8");
    if (target === "codex") {
      assert.match(configText, /\[mcp_servers\.brandskill\]/, "codex: TOML server section");
      assert.match(configText, /# brandskill:start/, "codex: start marker");
      assert.match(configText, /# brandskill:end/, "codex: end marker");
    } else {
      const parsed = JSON.parse(configText);
      assert.ok(parsed[exp.rootKey]?.brandskill, `${target}: config contains ${exp.rootKey}.brandskill`);
    }
  }
});

test("CLI --agent all temp install writes every target surface", () => {
  const dir = makeTempDir();
  const run = runCli(["install", "--agent", "all", "--target", dir]);
  assert.equal(run.status, 0, `all exit 0. stderr: ${run.stderr}`);
  for (const [target, exp] of Object.entries(TARGET_EXPECTATIONS)) {
    assert.ok(fs.existsSync(path.join(dir, ...exp.skill.split("/"))), `all: ${target} skill ${exp.skill}`);
    assert.ok(fs.existsSync(path.join(dir, ...exp.config.split("/"))), `all: ${target} config ${exp.config}`);
  }
});

test("CLI install is non-destructive: unrelated JSON servers/keys and TOML [model] survive; reinstall idempotent", () => {
  // JSON target (claude -> .mcp.json)
  const jsonDir = makeTempDir();
  fs.writeFileSync(
    path.join(jsonDir, ".mcp.json"),
    JSON.stringify(
      {
        mcpServers: { unrelated: { command: "echo", args: ["hi"] } },
        otherKey: { keep: true },
      },
      null,
      2,
    ),
  );
  let run = runCli(["install", "--agent", "claude", "--target", jsonDir]);
  assert.equal(run.status, 0, `json merge exit 0: ${run.stderr}`);
  let parsed = JSON.parse(fs.readFileSync(path.join(jsonDir, ".mcp.json"), "utf-8"));
  assert.ok(parsed.mcpServers.unrelated, "unrelated server preserved");
  assert.equal(parsed.otherKey.keep, true, "unrelated top-level key preserved");
  assert.ok(parsed.mcpServers.brandskill, "brandskill entry added");
  const firstText = fs.readFileSync(path.join(jsonDir, ".mcp.json"), "utf-8");
  run = runCli(["install", "--agent", "claude", "--target", jsonDir]);
  assert.equal(run.status, 0, `json reinstall exit 0: ${run.stderr}`);
  assert.equal(
    fs.readFileSync(path.join(jsonDir, ".mcp.json"), "utf-8"),
    firstText,
    "JSON reinstall is idempotent (byte-identical)",
  );

  // TOML target (codex -> .codex/config.toml)
  const tomlDir = makeTempDir();
  fs.mkdirSync(path.join(tomlDir, ".codex"), { recursive: true });
  const originalToml = '[model]\nname = "gpt-example"\n\n[other]\nkeep = true\n';
  fs.writeFileSync(path.join(tomlDir, ".codex", "config.toml"), originalToml);
  run = runCli(["install", "--agent", "codex", "--target", tomlDir]);
  assert.equal(run.status, 0, `toml merge exit 0: ${run.stderr}`);
  const merged = fs.readFileSync(path.join(tomlDir, ".codex", "config.toml"), "utf-8");
  assert.match(merged, /\[model\]/, "TOML [model] preserved");
  assert.match(merged, /gpt-example/, "TOML [model] value preserved");
  assert.match(merged, /\[mcp_servers\.brandskill\]/, "TOML brandskill section added");
  run = runCli(["install", "--agent", "codex", "--target", tomlDir]);
  assert.equal(run.status, 0, `toml reinstall exit 0: ${run.stderr}`);
  const remerged = fs.readFileSync(path.join(tomlDir, ".codex", "config.toml"), "utf-8");
  assert.equal(remerged, merged, "TOML reinstall is idempotent (byte-identical)");
  assert.equal((remerged.match(/\[mcp_servers\.brandskill\]/g) || []).length, 1, "single brandskill TOML block");
});

test("CLI install leaves invalid JSON untouched, exits non-zero, prints safe snippet", () => {
  const dir = makeTempDir();
  const configAbs = path.join(dir, ".mcp.json");
  const broken = "{ not valid json !!!";
  fs.writeFileSync(configAbs, broken);
  const run = runCli(["install", "--agent", "claude", "--target", dir]);
  assert.notEqual(run.status, 0, "invalid JSON install must exit non-zero");
  assert.equal(fs.readFileSync(configAbs, "utf-8"), broken, "invalid JSON file NOT overwritten");
  assert.match(run.stdout + run.stderr, /brandskill/, "safe snippet guidance printed");
  assert.match(run.stdout + run.stderr, /untouched|manually|snippet/i, "manual-merge guidance printed");
});

test("MCP inspect on context.dev fixture returns structured kit fields", async () => {
  await withMcpClient(async (client) => {
    const msg = await client.request("tools/call", {
      name: "brandskill_inspect",
      arguments: { fixture: "context.dev" },
    });
    const { result, json } = parseToolResult(msg);
    assert.notEqual(result.isError, true, "context.dev inspect must not error");
    assert.equal(json.source, "offline-fixture");
    assert.equal(json.domain, "context.dev");
    assert.ok(json.palette.canvas && json.palette.ink && json.palette.accent, "palette hexes present");
    assert.equal(typeof json.palette.canvas_oklch, "string");
    assert.ok(json.typography.display_font, "display_font present");
    assert.ok(Array.isArray(json.font_faces), "font_faces array");
    assert.ok(json.logo_assets && "logo_url" in json.logo_assets, "logo_assets present");
    assert.ok(json.tokens.dtcg, "dtcg tokens present");
    assert.ok(Array.isArray(json.wcag) && json.wcag.length > 0, "wcag pairs present");
    assert.ok(Array.isArray(json.anti_slop_rules), "anti-slop rules present");
  });
});

test("CLI --dry-run --json and temp install --json validate ok/dryRun + QA targetsMeta (capy/windsurf/cline/droid)", () => {
  for (const target of ALL_TARGETS) {
    const dir = makeTempDir();
    const dry = runCli(["install", "--agent", target, "--dry-run", "--target", dir, "--json"]);
    assert.equal(dry.status, 0, `--agent ${target} --dry-run --json exit 0. stderr: ${dry.stderr}`);
    const dryJson = JSON.parse(dry.stdout);
    assert.equal(dryJson.ok, true, `${target} dry-run ok:true`);
    assert.equal(dryJson.dryRun, true, `${target} dryRun:true`);
    assert.equal(listFilesRecursive(dir).length, 0, `${target} --json dry-run wrote zero files`);
    assert.ok(Array.isArray(dryJson.operations) && dryJson.operations.length > 0, `${target} operations present`);
  }

  for (const [target] of Object.entries(TARGET_EXPECTATIONS)) {
    const dir = makeTempDir();
    const run = runCli(["install", "--agent", target, "--target", dir, "--json"]);
    assert.equal(run.status, 0, `--agent ${target} --json exit 0. stderr: ${run.stderr}`);
    const parsed = JSON.parse(run.stdout);
    assert.equal(parsed.ok, true, `${target} install ok:true`);
    assert.equal(parsed.dryRun, false, `${target} dryRun:false`);
    assert.ok(parsed.targetsMeta?.[target], `${target} targetsMeta present`);

    if (target === "capy") {
      assert.equal(parsed.targetsMeta.capy.discoveryStatus, "verified", "capy discoveryStatus verified");
      const form = parsed.manualStdioForms?.capy;
      assert.ok(form?.command, "capy manualStdioForms command");
      assert.ok(Array.isArray(form?.args), "capy manualStdioForms args");
      assert.ok(form?.cwd, "capy manualStdioForms cwd");
      assert.ok(fs.existsSync(path.join(dir, "skills", "brandskill", "SKILL.md")), "capy skills/brandskill/SKILL.md");
      assert.ok(fs.existsSync(path.join(dir, ".mcp.json")), "capy root .mcp.json");
      assert.ok(!fs.existsSync(path.join(dir, ".capy")), "capy never creates .capy dir");
      assert.ok(!fs.existsSync(path.join(dir, ".capy", "mcp.json")), "capy never creates .capy/mcp.json");
      // No .capy directory path is ever planned (field names like manualStdioForms.capy are fine).
      assert.ok(!run.stdout.includes('".capy/') && !run.stdout.includes('".capy\\'), "capy output never mentions a .capy path");
      assert.ok(!run.stdout.includes(".capy/mcp.json"), "capy output never mentions .capy/mcp.json");
    }
    if (["windsurf", "cline", "droid"].includes(target)) {
      const meta = parsed.targetsMeta[target];
      assert.equal(meta.discoveryStatus, "snippet-only", `${target} snippet-only`);
      assert.equal(meta.verifiedAutoDiscovery, false, `${target} verifiedAutoDiscovery false`);
      const configOp = parsed.operations.find((op) => op.agent === target && op.type === "config");
      assert.equal(configOp.discoveryStatus, "snippet-only", `${target} config op snippet-only`);
      assert.equal(configOp.verifiedAutoDiscovery, false, `${target} config op verifiedAutoDiscovery false`);
    }
    if (target === "droid") {
      assert.ok(fs.existsSync(path.join(dir, ".factory", "skills", "brandskill", "SKILL.md")), "droid skill verified path");
      assert.ok(fs.existsSync(path.join(dir, ".factory", "mcp.snippet.json")), "droid snippet path");
    }
  }
});

test("CLI non-destructive merge: exact task pre-populations (claude .mcp.json keys, codex toml twice, cursor broken JSON)", () => {
  // Claude: other server + customKey preserved
  const claudeDir = makeTempDir();
  fs.writeFileSync(
    path.join(claudeDir, ".mcp.json"),
    JSON.stringify({ mcpServers: { other: { command: "echo" } }, customKey: true }, null, 2),
  );
  let run = runCli(["install", "--agent", "claude", "--target", claudeDir, "--json"]);
  assert.equal(run.status, 0, `claude merge exit 0: ${run.stderr}`);
  let parsed = JSON.parse(fs.readFileSync(path.join(claudeDir, ".mcp.json"), "utf-8"));
  assert.equal(parsed.mcpServers.other.command, "echo", "other server preserved");
  assert.equal(parsed.customKey, true, "customKey preserved");
  assert.ok(parsed.mcpServers.brandskill, "brandskill added alongside");

  // Codex: existing server + model preserved, double install keeps single fenced block
  const codexDir = makeTempDir();
  fs.mkdirSync(path.join(codexDir, ".codex"), { recursive: true });
  fs.writeFileSync(
    path.join(codexDir, ".codex", "config.toml"),
    'model = "o3"\n[mcp_servers.existing]\ncommand = "foo"\n',
  );
  for (let i = 0; i < 2; i++) {
    run = runCli(["install", "--agent", "codex", "--target", codexDir, "--json"]);
    assert.equal(run.status, 0, `codex install #${i + 1} exit 0: ${run.stderr}`);
  }
  const toml = fs.readFileSync(path.join(codexDir, ".codex", "config.toml"), "utf-8");
  assert.match(toml, /model = "o3"/, "codex model preserved");
  assert.match(toml, /\[mcp_servers\.existing\]/, "codex existing server preserved");
  assert.match(toml, /command = "foo"/, "codex existing command preserved");
  assert.equal((toml.match(/# brandskill:start/g) || []).length, 1, "exactly one brandskill:start fence");
  assert.equal((toml.match(/# brandskill:end/g) || []).length, 1, "exactly one brandskill:end fence");

  // Cursor: invalid JSON untouched
  const cursorDir = makeTempDir();
  fs.mkdirSync(path.join(cursorDir, ".cursor"), { recursive: true });
  fs.writeFileSync(path.join(cursorDir, ".cursor", "mcp.json"), "{broken");
  run = runCli(["install", "--agent", "cursor", "--target", cursorDir, "--json"]);
  assert.notEqual(run.status, 0, "cursor broken JSON exits non-zero");
  assert.equal(fs.readFileSync(path.join(cursorDir, ".cursor", "mcp.json"), "utf-8"), "{broken", "broken file untouched");
  assert.match(run.stdout + run.stderr, /brandskill/, "non-destructive error carries safe snippet");
});

// ---------------------------------------------------------------------------
// 3. CLI compile / inspect subprocess + `mcp` smoke test
// ---------------------------------------------------------------------------

test("CLI compile --offline --fixture writes kit; inspect <kitDir> --json matches fixture inspect", () => {
  const kitDir = makeTempDir();
  const compile = runCli(["compile", "--offline", "--fixture", "linear.app", "--out", kitDir]);
  assert.equal(compile.status, 0, `compile exit 0. stderr: ${compile.stderr}`);
  assertKitFiles(kitDir, "cli-compile");

  const inspectRun = runCli(["inspect", kitDir, "--json"]);
  assert.equal(inspectRun.status, 0, `inspect exit 0. stderr: ${inspectRun.stderr}`);
  const inspected = JSON.parse(inspectRun.stdout);
  assertLinearKit(inspected, "cli-inspect-dir");

  const fixtureRun = runCli(["inspect", "--fixture", "linear.app", "--json"]);
  assert.equal(fixtureRun.status, 0, `inspect fixture exit 0. stderr: ${fixtureRun.stderr}`);
  const fixtureInspected = JSON.parse(fixtureRun.stdout);
  assertLinearKit(fixtureInspected, "cli-inspect-fixture");
});

test("CLI `mcp` subcommand smoke test answers initialize over stdio", async () => {
  const child = spawn(process.execPath, [CLI, "mcp"], {
    cwd: REPO_ROOT,
    env: offlineEnv(),
    stdio: ["pipe", "pipe", "pipe"],
  });
  try {
    const msg = await new Promise((resolve, reject) => {
      let buf = "";
      const timer = setTimeout(() => reject(new Error("timeout waiting for mcp subcommand")), 30000);
      child.stdout.on("data", (d) => {
        buf += d.toString("utf-8");
        const idx = buf.indexOf("\n");
        if (idx !== -1) {
          clearTimeout(timer);
          resolve(JSON.parse(buf.slice(0, idx)));
        }
      });
      child.on("error", (err) => {
        clearTimeout(timer);
        reject(err);
      });
      child.stdin.write(
        `${JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05" } })}\n`,
      );
    });
    assert.equal(msg.result.serverInfo.name, "brandskill");
  } finally {
    try {
      child.stdin.end();
    } catch {
      // ignore
    }
    child.kill("SIGKILL");
  }
});

// ---------------------------------------------------------------------------
// 4. Manifest & package validation
// ---------------------------------------------------------------------------

test("manifests and package.json are valid and declare zero new dependencies", () => {
  const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(REPO_ROOT, ...rel.split("/")), "utf-8"));

  const mcp = readJson(".mcp.json");
  assert.ok(mcp.mcpServers?.brandskill, ".mcp.json declares brandskill server");
  assert.match(JSON.stringify(mcp.mcpServers.brandskill.args || []), /brandskill-mcp\.cjs/, ".mcp.json points at brandskill-mcp.cjs");

  const claudeManifest = readJson(".claude-plugin/plugin.json");
  assert.equal(claudeManifest.name, "brandskill", "claude manifest name");
  assert.equal(claudeManifest.mcpServers, "./.mcp.json", "claude manifest mcpServers path");
  assert.equal(claudeManifest.skills, "./skills", "claude manifest skills path");

  const cursorManifest = readJson(".cursor-plugin/plugin.json");
  assert.equal(cursorManifest.name, "brandskill", "cursor manifest name");
  assert.equal(cursorManifest.mcpServers, "./.mcp.json", "cursor manifest mcpServers path");
  assert.equal(cursorManifest.skills, "./skills", "cursor manifest skills path");

  const skill = fs.readFileSync(path.join(REPO_ROOT, "skills", "brandskill", "SKILL.md"), "utf-8");
  assert.match(skill, /^---\s*\nname:\s*brandskill/m, "skills/brandskill/SKILL.md frontmatter name");
  assert.match(skill, /^description:/m, "SKILL.md frontmatter description present");
  assert.match(skill, /brandskill_extract/, "SKILL.md documents MCP tools");

  const pkg = readJson("package.json");
  assert.equal(pkg.bin?.brandskill, "./bin/brandskill.cjs", "brandskill bin declared");
  assert.equal(pkg.scripts?.["test:plugin"], "node --test tests/plugin.test.mjs", "test:plugin script wired");
  assert.deepEqual(
    Object.keys(pkg.dependencies || {}).sort(),
    ["@vercel/functions", "context.dev", "next", "react", "react-dom"],
    "runtime dependencies unchanged (zero new deps)",
  );
  assert.deepEqual(
    Object.keys(pkg.devDependencies || {}).sort(),
    ["@types/node", "@types/react", "@types/react-dom", "typescript"],
    "devDependencies unchanged (zero new deps)",
  );
  assert.equal(pkg.bin?.["brandskill-mcp"], "./bin/brandskill-mcp.cjs", "brandskill-mcp bin declared");
});
