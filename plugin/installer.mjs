/**
 * BrandSkill universal installer.
 *
 * Copies `skills/brandskill/SKILL.md` and merges an MCP server entry into
 * each agent's project-local config. Non-destructive by contract:
 * - JSON configs: existing keys/servers are preserved; only the
 *   `brandskill` entry is set. Invalid JSON is never overwritten.
 * - TOML config (Codex): the server block lives between
 *   `# brandskill:start` / `# brandskill:end` markers and only that
 *   block is replaced on reinstall.
 * - `dryRun` writes zero files and creates zero directories.
 *
 * All paths are resolved inside `targetDir` (default: cwd). Global/user
 * config directories are never touched unless targetDir points there.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PLUGIN_DIR = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(PLUGIN_DIR, "..");
const SERVER_ENTRY_ABS = path.join(REPO_ROOT, "bin", "brandskill-mcp.cjs");
const SKILL_SOURCE_ABS = path.join(REPO_ROOT, "skills", "brandskill", "SKILL.md");

export const SUPPORTED_AGENTS = [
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

const NATIVE_MANIFESTS = {
  claude: ".claude-plugin/plugin.json",
  cursor: ".cursor-plugin/plugin.json",
  capy: ".claude-plugin/plugin.json",
};

export const AGENT_SPECS = {
  claude: {
    displayName: "Claude Code",
    skillPath: ".claude/skills/brandskill/SKILL.md",
    configPath: ".mcp.json",
    configFormat: "json",
    configRootKey: "mcpServers",
    nativeManifest: true,
    nativeManifestPath: ".claude-plugin/plugin.json",
    discoveryStatus: "verified",
    verifiedAutoDiscovery: true,
    limitation:
      "Verified: native Claude Code plugin manifest (.claude-plugin/plugin.json) ships with the BrandSkill repo; a project install writes .claude/skills/brandskill/SKILL.md plus the shared .mcp.json entry.",
  },
  cursor: {
    displayName: "Cursor",
    skillPath: ".cursor/skills/brandskill/SKILL.md",
    configPath: ".cursor/mcp.json",
    configFormat: "json",
    configRootKey: "mcpServers",
    nativeManifest: true,
    nativeManifestPath: ".cursor-plugin/plugin.json",
    discoveryStatus: "verified",
    verifiedAutoDiscovery: true,
    limitation:
      "Verified: native Cursor plugin manifest (.cursor-plugin/plugin.json) ships with the BrandSkill repo; a project install writes .cursor/skills/brandskill/SKILL.md plus .cursor/mcp.json.",
  },
  codex: {
    displayName: "Codex",
    skillPath: ".agents/skills/brandskill/SKILL.md",
    configPath: ".codex/config.toml",
    configFormat: "toml",
    configRootKey: "mcp_servers",
    nativeManifest: false,
    nativeManifestPath: null,
    discoveryStatus: "verified",
    verifiedAutoDiscovery: true,
    limitation:
      "Verified: integrates via the agentskills SKILL.md plus a fenced TOML block in .codex/config.toml (existing TOML content is preserved).",
  },
  windsurf: {
    displayName: "Windsurf",
    skillPath: ".windsurf/skills/brandskill/SKILL.md",
    configPath: ".windsurf/mcp_config.snippet.json",
    configFormat: "json",
    configRootKey: "mcpServers",
    nativeManifest: false,
    nativeManifestPath: null,
    discoveryStatus: "snippet-only",
    verifiedAutoDiscovery: false,
    snippetOnly: true,
    limitation:
      "[SNIPPET ONLY] Project-local MCP auto-discovery is unverified for Windsurf (its MCP config lives in global/user storage). The installer writes .windsurf/mcp_config.snippet.json as a labeled snippet reference only — copy the brandskill entry into Windsurf's global MCP config (mcp_config.json in its user settings) and restart Windsurf. The .windsurf/skills/brandskill/SKILL.md skill file is written project-locally as usual.",
  },
  droid: {
    displayName: "Droid (Factory)",
    skillPath: ".factory/skills/brandskill/SKILL.md",
    configPath: ".factory/mcp.snippet.json",
    configFormat: "json",
    configRootKey: "mcpServers",
    nativeManifest: false,
    nativeManifestPath: null,
    discoveryStatus: "snippet-only",
    verifiedAutoDiscovery: false,
    snippetOnly: true,
    skillDiscoveryStatus: "verified",
    limitation:
      "[SNIPPET ONLY for MCP config] .factory/skills/brandskill/SKILL.md is verified project-local skill discovery, but project-local MCP auto-discovery via .factory/mcp.json is not guaranteed across all Droid versions. The installer writes .factory/mcp.snippet.json as a labeled snippet reference — merge the brandskill entry into ~/.factory/mcp.json (global) or register it with `droid mcp add`.",
  },
  cline: {
    displayName: "Cline",
    skillPath: ".cline/skills/brandskill/SKILL.md",
    configPath: ".cline/mcp_settings.snippet.json",
    configFormat: "json",
    configRootKey: "mcpServers",
    nativeManifest: false,
    nativeManifestPath: null,
    discoveryStatus: "snippet-only",
    verifiedAutoDiscovery: false,
    snippetOnly: true,
    limitation:
      "[SNIPPET ONLY] Project-local MCP auto-discovery is unverified for Cline (its MCP settings live in the VS Code extension's global storage). The installer writes .cline/mcp_settings.snippet.json as a labeled snippet reference only — copy the brandskill entry into Cline's MCP settings UI / extension config (cline_mcp_settings.json). The .cline/skills/brandskill/SKILL.md skill file is written project-locally as usual.",
  },
  capy: {
    displayName: "Capy",
    skillPath: "skills/brandskill/SKILL.md",
    configPath: ".mcp.json",
    configFormat: "json",
    configRootKey: "mcpServers",
    nativeManifest: true,
    nativeManifestPath: ".claude-plugin/plugin.json",
    discoveryStatus: "verified",
    verifiedAutoDiscovery: true,
    limitation:
      "Verified via Capy docs: Capy accepts the existing .claude-plugin/plugin.json plus root .mcp.json and skills/ (skills/brandskill/SKILL.md), OR the manual STDIO form (command, args, cwd, env). The installer writes the root .mcp.json entry and skills/brandskill/SKILL.md, and also returns the exact manual STDIO form in manualStdioForms.capy / snippets.capy.",
  },
  mcp: {
    displayName: "Generic MCP",
    skillPath: ".agents/skills/brandskill/SKILL.md",
    configPath: ".mcp.json",
    configFormat: "json",
    configRootKey: "mcpServers",
    nativeManifest: false,
    nativeManifestPath: null,
    discoveryStatus: "verified",
    verifiedAutoDiscovery: true,
    limitation:
      "Standard generic MCP target: writes the shared .mcp.json server entry (plus the standard .agents SKILL.md). Pick a client target (claude, cursor, ...) for client-specific paths.",
  },
  opencode: {
    displayName: "OpenCode",
    skillPath: ".opencode/skills/brandskill/SKILL.md",
    configPath: "opencode.json",
    configFormat: "json",
    configRootKey: "mcp",
    nativeManifest: false,
    nativeManifestPath: null,
    discoveryStatus: "verified",
    verifiedAutoDiscovery: true,
    limitation:
      "Verified: integrates via OpenCode's native `mcp` schema in opencode.json plus SKILL.md.",
  },
  vscode: {
    displayName: "VS Code",
    skillPath: ".github/skills/brandskill/SKILL.md",
    configPath: ".vscode/mcp.json",
    configFormat: "json",
    configRootKey: "servers",
    nativeManifest: false,
    nativeManifestPath: null,
    discoveryStatus: "verified",
    verifiedAutoDiscovery: true,
    limitation:
      "Verified: integrates via VS Code's native `servers` MCP schema in .vscode/mcp.json plus SKILL.md.",
  },
};

function toPosix(p) {
  return String(p).split(path.sep).join("/").replace(/\\/g, "/");
}

/**
 * Path written into MCP configs for bin/brandskill-mcp.cjs:
 * "./bin/brandskill-mcp.cjs" when installing into this repo, otherwise
 * the resolved absolute path with POSIX slashes (safe in JSON/TOML on
 * Windows, macOS, and Linux).
 */
function serverPathFor(targetDirAbs) {
  const rel = path.relative(targetDirAbs, SERVER_ENTRY_ABS);
  if (rel && !rel.startsWith("..") && !path.isAbsolute(rel)) {
    return "./" + toPosix(rel);
  }
  return toPosix(SERVER_ENTRY_ABS);
}

function buildServerEntry(spec, serverPath) {
  if (spec.configRootKey === "mcp") {
    // OpenCode schema
    return {
      type: "local",
      command: ["node", serverPath],
      environment: { CONTEXT_API_KEY: "{env:CONTEXT_API_KEY}" },
      enabled: true,
    };
  }
  if (spec.configRootKey === "servers") {
    // VS Code schema
    return {
      type: "stdio",
      command: "node",
      args: [serverPath],
      env: { CONTEXT_API_KEY: "${env:CONTEXT_API_KEY}" },
    };
  }
  return {
    command: "node",
    args: [serverPath],
    env: { CONTEXT_API_KEY: "${CONTEXT_API_KEY}" },
  };
}

function tomlString(value) {
  return '"' + String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"';
}

function buildTomlBlock(serverPath) {
  return [
    "# brandskill:start",
    "# Generated by `brandskill install`. Reinstalls replace only this block.",
    "[mcp_servers.brandskill]",
    `command = ${tomlString("node")}`,
    `args = [${tomlString(serverPath)}]`,
    "",
    "[mcp_servers.brandskill.env]",
    `CONTEXT_API_KEY = ${tomlString("${CONTEXT_API_KEY}")}`,
    "# brandskill:end",
    "",
  ].join("\n");
}

function buildSnippet(spec, serverPath) {
  if (spec.configFormat === "toml") return buildTomlBlock(serverPath).trimEnd();
  const entry = buildServerEntry(spec, serverPath);
  return JSON.stringify({ [spec.configRootKey]: { brandskill: entry } }, null, 2);
}

/** Capy manual STDIO form (command/args/cwd/env), per Capy docs. */
function buildManualStdioForm(targetDirAbs, serverPath) {
  return {
    command: "node",
    args: [serverPath],
    cwd: toPosix(targetDirAbs),
    env: { CONTEXT_API_KEY: "${CONTEXT_API_KEY}" },
  };
}

function statusLabel(spec) {
  return spec.discoveryStatus === "snippet-only" ? "[SNIPPET ONLY]" : "[verified]";
}

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

/** Merge the brandskill entry into existing JSON text. Throws on invalid JSON. */
function mergeJsonConfig(existingText, spec, serverPath) {
  let parsed = {};
  if (existingText !== undefined && existingText !== null && String(existingText).trim() !== "") {
    parsed = JSON.parse(existingText);
    if (!isPlainObject(parsed)) {
      throw new Error("top-level JSON value is not an object");
    }
  } else if (existingText !== undefined && existingText !== null) {
    throw new Error("file exists but is empty/not valid JSON");
  }
  const rootKey = spec.configRootKey;
  if (parsed[rootKey] !== undefined && !isPlainObject(parsed[rootKey])) {
    throw new Error(`existing "${rootKey}" value is not an object`);
  }
  parsed[rootKey] = { ...(parsed[rootKey] || {}), brandskill: buildServerEntry(spec, serverPath) };
  return JSON.stringify(parsed, null, 2) + "\n";
}

/** Insert/replace the fenced brandskill block, preserving all other TOML. */
function mergeTomlConfig(existingText, serverPath) {
  const block = buildTomlBlock(serverPath);
  if (existingText === undefined || existingText === null || existingText === "") {
    return block;
  }
  const lines = String(existingText).split("\n");
  const start = lines.findIndex((l) => l.trim() === "# brandskill:start");
  const end = lines.findIndex((l) => l.trim() === "# brandskill:end");
  if (start !== -1 && end !== -1 && end > start) {
    const out = [
      ...lines.slice(0, start),
      ...block.trimEnd().split("\n"),
      ...lines.slice(end + 1),
    ];
    return out.join("\n").replace(/\n*$/, "\n");
  }
  const base = String(existingText).replace(/\n*$/, "\n");
  return base + "\n" + block;
}

function readTextIfExists(absPath) {
  try {
    return fs.readFileSync(absPath, "utf-8");
  } catch (err) {
    if (err && err.code === "ENOENT") return undefined;
    throw err;
  }
}

/**
 * Install BrandSkill for one agent (or `all`).
 *
 * @param {object} opts
 * @param {string} opts.agent - target id or "all"
 * @param {boolean} [opts.dryRun=false] - plan only; writes nothing
 * @param {string} [opts.targetDir=process.cwd()] - project-local target dir
 * @param {string} [opts.serverCommand] - accepted for API compatibility;
 *   the MCP server entry is always resolved from this repo.
 * @param {boolean} [opts.json=false] - accepted for API compatibility;
 *   output formatting is owned by the CLI caller.
 */
export function installBrandSkill({
  agent,
  dryRun = false,
  targetDir = process.cwd(),
  serverCommand,
  json = false,
} = {}) {
  void serverCommand;
  void json;

  const requested = String(agent || "").trim().toLowerCase();
  let targets;
  if (requested === "all") {
    targets = [...SUPPORTED_AGENTS];
  } else if (SUPPORTED_AGENTS.includes(requested)) {
    targets = [requested];
  } else {
    throw new Error(
      `Unsupported --agent "${agent || ""}". Supported agents: all, ${SUPPORTED_AGENTS.join(", ")}.`,
    );
  }

  const targetDirAbs = path.resolve(String(targetDir || process.cwd()));
  const serverPath = serverPathFor(targetDirAbs);
  const serverEntryAbs = toPosix(SERVER_ENTRY_ABS);

  let skillSourceText;
  try {
    skillSourceText = fs.readFileSync(SKILL_SOURCE_ABS, "utf-8");
  } catch {
    skillSourceText = undefined;
  }

  const operations = [];
  const snippets = {};
  const manualStdioForms = {};
  const targetsMeta = {};
  const notes = [];
  const errors = [];
  const plannedConfigs = new Map(); // abs dest -> content (dedupes shared .mcp.json)
  const plannedSkills = new Set(); // abs dest already planned

  for (const target of targets) {
    const spec = AGENT_SPECS[target];
    const label = statusLabel(spec);
    notes.push(`${spec.displayName} ${label}: ${spec.limitation}`);

    const baseSnippet = buildSnippet(spec, serverPath);
    let snippetText = baseSnippet;
    if (target === "capy") {
      const form = buildManualStdioForm(targetDirAbs, serverPath);
      manualStdioForms.capy = form;
      snippetText =
        `${baseSnippet}\n\n` +
        `# Capy setup (verified): the existing .claude-plugin/plugin.json plus the root .mcp.json entry above and skills/brandskill/SKILL.md are auto-discovered. ` +
        `Manual STDIO form (command/args/cwd/env):\n` +
        JSON.stringify(form, null, 2);
    }
    snippets[target] = snippetText;
    if (spec.snippetOnly) {
      snippets[target] = `${label} SNIPPET ONLY — copy the brandskill entry into the client's global MCP config; this file is reference only.\n${snippetText}`;
    }

    targetsMeta[target] = {
      displayName: spec.displayName,
      skillPath: spec.skillPath,
      configPath: spec.configPath,
      configFormat: spec.configFormat,
      configRootKey: spec.configRootKey,
      nativeManifest: spec.nativeManifest,
      nativeManifestPath: spec.nativeManifestPath,
      discoveryStatus: spec.discoveryStatus,
      verifiedAutoDiscovery: spec.verifiedAutoDiscovery,
      snippetOnly: Boolean(spec.snippetOnly),
      ...(spec.skillDiscoveryStatus ? { skillDiscoveryStatus: spec.skillDiscoveryStatus } : {}),
      snippet: snippets[target],
      limitation: spec.limitation,
    };

    // --- Skill file -------------------------------------------------------
    if (spec.skillPath) {
      const destAbs = path.join(targetDirAbs, ...spec.skillPath.split("/"));
      const isRepoSelf =
        targetDirAbs === REPO_ROOT && path.resolve(destAbs) === path.resolve(SKILL_SOURCE_ABS);
      const skillDiscoveryStatus = spec.skillDiscoveryStatus || spec.discoveryStatus;
      if (plannedSkills.has(destAbs)) {
        operations.push({
          agent: target,
          type: "skill",
          action: "skip",
          path: spec.skillPath,
          destination: destAbs,
          discoveryStatus: skillDiscoveryStatus,
          verifiedAutoDiscovery: skillDiscoveryStatus === "verified",
          deduplicated: true,
          note: "Destination already planned by an earlier target in this run.",
        });
      } else if (isRepoSelf) {
        plannedSkills.add(destAbs);
        operations.push({
          agent: target,
          type: "skill",
          action: dryRun ? "update (dry-run)" : "update",
          path: spec.skillPath,
          destination: destAbs,
          discoveryStatus: skillDiscoveryStatus,
          verifiedAutoDiscovery: skillDiscoveryStatus === "verified",
          source: toPosix(path.relative(REPO_ROOT, SKILL_SOURCE_ABS)),
          note: "Installing into the BrandSkill repo root: skills/brandskill/SKILL.md already lives here (matches .claude-plugin/plugin.json skills: ./skills); refreshed in place without self-clobber.",
        });
        if (!dryRun && skillSourceText !== undefined) {
          fs.writeFileSync(destAbs, skillSourceText, "utf-8");
        }
      } else if (skillSourceText === undefined) {
        const message = `Skill source not found at ${toPosix(SKILL_SOURCE_ABS)}; SKILL.md was not copied.`;
        errors.push({ agent: target, path: spec.skillPath, message });
        operations.push({
          agent: target, type: "skill", action: "error",
          path: spec.skillPath, destination: destAbs,
          discoveryStatus: skillDiscoveryStatus,
          verifiedAutoDiscovery: skillDiscoveryStatus === "verified",
          error: message,
        });
      } else {
        plannedSkills.add(destAbs);
        operations.push({
          agent: target,
          type: "skill",
          action: dryRun ? "create (dry-run)" : "create",
          path: spec.skillPath,
          destination: destAbs,
          discoveryStatus: skillDiscoveryStatus,
          verifiedAutoDiscovery: skillDiscoveryStatus === "verified",
          source: toPosix(path.relative(REPO_ROOT, SKILL_SOURCE_ABS)),
        });
        if (!dryRun) {
          fs.mkdirSync(path.dirname(destAbs), { recursive: true });
          fs.writeFileSync(destAbs, skillSourceText, "utf-8");
        }
      }
    }

    // --- MCP config -------------------------------------------------------
    const configAbs = path.join(targetDirAbs, ...spec.configPath.split("/"));
    const fromPlanned = plannedConfigs.has(configAbs);
    let existingText;
    try {
      existingText = fromPlanned ? plannedConfigs.get(configAbs) : readTextIfExists(configAbs);
    } catch (err) {
      const message = `Could not read existing config ${spec.configPath}: ${err instanceof Error ? err.message : String(err)}`;
      errors.push({ agent: target, path: spec.configPath, message });
      operations.push({
        agent: target, type: "config", action: "error",
        path: spec.configPath, destination: configAbs, format: spec.configFormat,
        rootKey: spec.configRootKey,
        discoveryStatus: spec.discoveryStatus,
        verifiedAutoDiscovery: spec.verifiedAutoDiscovery,
        snippetOnly: Boolean(spec.snippetOnly),
        error: message, snippet: snippets[target],
      });
      continue;
    }

    const existedOnDisk = fs.existsSync(configAbs);
    try {
      const content =
        spec.configFormat === "toml"
          ? mergeTomlConfig(existingText, serverPath)
          : mergeJsonConfig(existingText, spec, serverPath);
      plannedConfigs.set(configAbs, content);
      operations.push({
        agent: target,
        type: "config",
        action: dryRun
          ? existedOnDisk || fromPlanned
            ? "update (dry-run)"
            : "create (dry-run)"
          : existedOnDisk || fromPlanned
            ? "update"
            : "create",
        path: spec.configPath,
        destination: configAbs,
        format: spec.configFormat,
        rootKey: spec.configRootKey,
        discoveryStatus: spec.discoveryStatus,
        verifiedAutoDiscovery: spec.verifiedAutoDiscovery,
        snippetOnly: Boolean(spec.snippetOnly),
        deduplicated: fromPlanned,
        snippet: snippets[target],
        content,
      });
      if (!dryRun) {
        fs.mkdirSync(path.dirname(configAbs), { recursive: true });
        fs.writeFileSync(configAbs, content, "utf-8");
      }
    } catch (err) {
      const message =
        `Existing ${spec.configPath} could not be merged (${err instanceof Error ? err.message : String(err)}). ` +
        `File left untouched. Merge this snippet manually:\n${snippets[target]}`;
      errors.push({ agent: target, path: spec.configPath, message });
      operations.push({
        agent: target, type: "config", action: "error",
        path: spec.configPath, destination: configAbs, format: spec.configFormat,
        rootKey: spec.configRootKey,
        discoveryStatus: spec.discoveryStatus,
        verifiedAutoDiscovery: spec.verifiedAutoDiscovery,
        snippetOnly: Boolean(spec.snippetOnly),
        error: message, snippet: snippets[target],
      });
    }

    // --- Native plugin manifest (repo installs only) ---------------------
    if (spec.nativeManifest && NATIVE_MANIFESTS[target]) {
      const rel = NATIVE_MANIFESTS[target];
      if (targetDirAbs === REPO_ROOT) {
        const destAbs = path.join(REPO_ROOT, ...rel.split("/"));
        let content;
        try {
          content = fs.readFileSync(destAbs, "utf-8");
        } catch {
          content = undefined;
        }
        if (content !== undefined) {
          operations.push({
            agent: target, type: "manifest",
            action: dryRun ? "update (dry-run)" : "update",
            path: rel, destination: destAbs,
            discoveryStatus: spec.discoveryStatus,
            verifiedAutoDiscovery: spec.verifiedAutoDiscovery,
            note: "Native plugin manifest shipped with this repo; installing into the repo root keeps it in place.",
            content,
          });
          if (!dryRun) fs.writeFileSync(destAbs, content, "utf-8");
        }
      } else {
        notes.push(
          `${spec.displayName}: native manifest ${rel} ships with the BrandSkill repo and is not copied into external projects; the project install (SKILL.md + MCP config) is the supported integration there.`,
        );
      }
    }
  }

  return {
    ok: errors.length === 0,
    agent: requested,
    agents: targets,
    dryRun: Boolean(dryRun),
    targetDir: targetDirAbs,
    serverEntry: serverEntryAbs,
    serverPath,
    operations,
    snippets,
    manualStdioForms,
    targetsMeta,
    notes,
    errors,
  };
}
