/**
 * BrandSkill stdio MCP server (JSON-RPC 2.0) — Node built-ins + plugin core only.
 *
 * Transport: reads stdin, supports BOTH newline-delimited JSON (standard MCP
 * stdio framing) and Content-Length LSP-style framing, replying in the same
 * framing it received. stdout carries ONLY valid JSON-RPC responses; all
 * diagnostics go to stderr (or stay silent on normal requests).
 */
import fs from "node:fs";
import path from "node:path";
import {
  extractBrandData,
  listOfflineFixtures,
  loadOfflineFixture,
  MissingApiKeyError,
} from "./retrieval.mjs";
import { compileBrandKit, writeBrandKit, inspectBrandKit, KIT_FILES } from "./kit.mjs";

export const SERVER_NAME = "brandskill";
export const SERVER_VERSION = "2.1.0";
export const DEFAULT_PROTOCOL_VERSION = "2024-11-05";

const MODE_SCHEMA = {
  type: "string",
  enum: ["auto", "dark", "light"],
  default: "auto",
  description: "Preferred color scheme. 'auto' lets the site decide.",
};

export const TOOLS = [
  {
    name: "brandskill_extract",
    description:
      "Extract raw brand metadata and computed styleguide via Context.dev (brand.retrieve + web.extractStyleguide), or load a bundled offline fixture (offline: true / fixture) with zero network calls. Live extraction requires CONTEXT_API_KEY (or CONTEXT_DEV_API_KEY). Returns the raw brandPayload and styleguidePayload plus domain, requestedMode and source.",
    inputSchema: {
      type: "object",
      properties: {
        domain: {
          type: "string",
          description: "Public domain to extract (e.g. 'linear.app' or 'https://linear.app/'). Required for live extraction; optional when offline/fixture is set.",
        },
        mode: MODE_SCHEMA,
        offline: {
          type: "boolean",
          default: false,
          description: "Load a bundled offline fixture instead of calling Context.dev. Zero network calls.",
        },
        fixture: {
          type: "string",
          description: "Offline fixture domain/name (e.g. 'linear.app' or 'context.dev'). Implies offline mode.",
        },
      },
      required: [],
    },
  },
  {
    name: "brandskill_generate",
    description:
      "Compile a domain (live with CONTEXT_API_KEY, or offline via offline: true / fixture) into a full BrandSkill kit: SKILL.md, BRAND.md, DESIGN.md, tokens.css, tailwind-theme.css, tokens.dtcg.json, audit.json. Optionally writes the kit to out_dir. Returns the kit summary, bundle audit, and file contents.",
    inputSchema: {
      type: "object",
      properties: {
        domain: {
          type: "string",
          description: "Public domain to compile (e.g. 'linear.app'). Required for live compilation; optional when offline/fixture is set.",
        },
        mode: MODE_SCHEMA,
        offline: {
          type: "boolean",
          default: false,
          description: "Use a bundled offline fixture instead of calling Context.dev. Zero network calls.",
        },
        fixture: {
          type: "string",
          description: "Offline fixture domain/name (e.g. 'linear.app' or 'context.dev'). Implies offline mode.",
        },
        out_dir: {
          type: "string",
          description: "Optional directory to write the 7 kit files into (created recursively).",
        },
      },
      required: [],
    },
  },
  {
    name: "brandskill_inspect",
    description:
      "Inspect a generated BrandSkill kit directory (kit_dir) or an offline fixture (fixture / domain), returning structured palette, typography, logo assets, tokens (DTCG groups + CSS/Tailwind counts), WCAG contrast audit, geometry, metrics and anti-slop guardrails.",
    inputSchema: {
      type: "object",
      properties: {
        kit_dir: {
          type: "string",
          description: "Directory containing a generated BrandSkill kit (audit.json, tokens.dtcg.json, tokens.css, tailwind-theme.css, SKILL.md, BRAND.md, DESIGN.md).",
        },
        domain: {
          type: "string",
          description: "Offline fixture domain to inspect when kit_dir is omitted (defaults to the bundled linear.app fixture).",
        },
        fixture: {
          type: "string",
          description: "Offline fixture domain/name (e.g. 'linear.app' or 'context.dev').",
        },
        offline: {
          type: "boolean",
          default: true,
          description: "When no kit_dir is given, compile the offline fixture (default true).",
        },
      },
      required: [],
    },
  },
];

function toolTextResult(result) {
  return {
    content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
    structuredContent: result,
  };
}

function toolErrorResult(message) {
  return {
    isError: true,
    content: [{ type: "text", text: String(message) }],
  };
}

async function callExtract(args) {
  const { domain, mode = "auto", offline = false, fixture } = args || {};
  const extracted = await extractBrandData({ domain, mode, offline, fixture });
  return {
    domain: extracted.domain,
    requestedMode: extracted.requestedMode,
    source: extracted.source,
    brandPayload: extracted.brandPayload,
    styleguidePayload: extracted.styleguidePayload,
  };
}

async function callGenerate(args) {
  const { domain, mode = "auto", offline = false, fixture, out_dir } = args || {};
  const kit = await compileBrandKit({ domain, mode, offline, fixture });
  let written = null;
  if (out_dir) {
    written = writeBrandKit(kit, out_dir);
  }
  return {
    domain: kit.domain,
    slug: kit.slug,
    source: kit.source,
    summary: kit.summary,
    audit: kit.bundle.audit,
    files: kit.files,
    written,
    kit_files: KIT_FILES,
  };
}

async function callInspect(args) {
  const { kit_dir, domain, fixture, offline = true } = args || {};
  return inspectBrandKit({ kitDir: kit_dir, domain, fixture, offline });
}

async function dispatchTool(name, args) {
  switch (name) {
    case "brandskill_extract":
      return callExtract(args);
    case "brandskill_generate":
      return callGenerate(args);
    case "brandskill_inspect":
      return callInspect(args);
    default:
      throw Object.assign(new Error(`Unknown tool: ${name}`), { code: "UNKNOWN_TOOL" });
  }
}

/**
 * Handle one JSON-RPC message. Returns a response object, or null for
 * notifications (messages without an id). Pure/in-process testable.
 */
export async function handleJsonRpcRequest(msg, options = {}) {
  if (!msg || typeof msg !== "object") {
    return {
      jsonrpc: "2.0",
      id: null,
      error: { code: -32600, message: "Invalid Request" },
    };
  }

  const id = msg.id;
  const isNotification = id === undefined;
  const responds = (result) =>
    isNotification ? null : { jsonrpc: "2.0", id, result };
  const respondsError = (code, message) =>
    isNotification ? null : { jsonrpc: "2.0", id, error: { code, message } };

  const method = msg.method;
  const params = msg.params || {};

  try {
    switch (method) {
      case "initialize":
        return responds({
          protocolVersion: params?.protocolVersion || DEFAULT_PROTOCOL_VERSION,
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: SERVER_NAME, version: SERVER_VERSION },
        });

      case "notifications/initialized":
        return null;

      case "ping":
        return responds({});

      case "tools/list":
        return responds({ tools: TOOLS });

      case "tools/call": {
        const toolName = params?.name;
        const toolArgs = params?.arguments || {};
        if (!toolName || typeof toolName !== "string") {
          return responds(toolErrorResult("tools/call requires a tool name in params.name."));
        }
        if (!TOOLS.some((t) => t.name === toolName)) {
          return responds(toolErrorResult(`Unknown tool: ${toolName}. Available tools: ${TOOLS.map((t) => t.name).join(", ")}.`));
        }
        try {
          const result = await dispatchTool(toolName, toolArgs);
          return responds(toolTextResult(result));
        } catch (err) {
          const message =
            err instanceof MissingApiKeyError || err?.code === "MISSING_CONTEXT_API_KEY"
              ? err.message
              : err instanceof Error
                ? err.message
                : String(err);
          return responds(toolErrorResult(message));
        }
      }

      default:
        if (typeof method !== "string") {
          return respondsError(-32600, "Invalid Request: missing method");
        }
        return respondsError(-32601, `Method not found: ${method}`);
    }
  } catch (err) {
    return respondsError(-32603, err instanceof Error ? err.message : String(err));
  }
}

function parseErrorResponse(rawId = null) {
  return {
    jsonrpc: "2.0",
    id: rawId,
    error: { code: -32700, message: "Parse error" },
  };
}

// ---------------------------------------------------------------------------
// Stdio transport: dual framing (newline-delimited JSON + Content-Length).
// ---------------------------------------------------------------------------

export function startStdioServer() {
  let buffer = Buffer.alloc(0);
  let framing = null; // "length" | "newline" once detected from first message

  const writeResponse = (obj, style) => {
    const body = JSON.stringify(obj);
    if (style === "length") {
      process.stdout.write(`Content-Length: ${Buffer.byteLength(body, "utf-8")}\r\n\r\n${body}`);
    } else {
      process.stdout.write(`${body}\n`);
    }
  };

  const handlePayload = async (payloadText, style) => {
    let msg;
    try {
      msg = JSON.parse(payloadText);
    } catch {
      writeResponse(parseErrorResponse(null), style);
      return;
    }
    try {
      const response = await handleJsonRpcRequest(msg);
      if (response !== null && response !== undefined) {
        writeResponse(response, style);
      }
    } catch (err) {
      process.stderr.write(`[brandskill-mcp] handler error: ${err instanceof Error ? err.message : String(err)}\n`);
      const id = msg && typeof msg === "object" ? msg.id ?? null : null;
      writeResponse(
        { jsonrpc: "2.0", id, error: { code: -32603, message: "Internal error" } },
        style
      );
    }
  };

  const drain = async () => {
    // Peek framing on first data: "Content-Length:" prefix => LSP-style.
    if (framing === null) {
      const head = buffer.toString("utf-8", 0, Math.min(buffer.length, 64)).toLowerCase();
      if (head.startsWith("content-length:")) {
        framing = "length";
      } else if (buffer.length > 0) {
        framing = "newline";
      }
    }

    if (framing === "length") {
      while (true) {
        const headerEnd = buffer.indexOf("\r\n\r\n");
        const headerEndLf = buffer.indexOf("\n\n");
        const sepIdx = headerEnd !== -1 ? headerEnd : headerEndLf;
        const sepLen = headerEnd !== -1 ? 4 : headerEndLf !== -1 ? 2 : 0;
        if (sepIdx === -1) return;
        const headerText = buffer.toString("utf-8", 0, sepIdx);
        const match = headerText.match(/content-length:\s*(\d+)/i);
        if (!match) {
          // Malformed header: drop it and resync.
          buffer = buffer.subarray(sepIdx + sepLen);
          continue;
        }
        const len = parseInt(match[1], 10);
        const bodyStart = sepIdx + sepLen;
        if (buffer.length < bodyStart + len) return; // wait for full body
        const payload = buffer.toString("utf-8", bodyStart, bodyStart + len);
        buffer = buffer.subarray(bodyStart + len);
        await handlePayload(payload, "length");
      }
    } else if (framing === "newline") {
      while (true) {
        const idx = buffer.indexOf(0x0a);
        if (idx === -1) return;
        const line = buffer.toString("utf-8", 0, idx).replace(/\r$/, "");
        buffer = buffer.subarray(idx + 1);
        if (!line.trim()) continue;
        await handlePayload(line, "newline");
      }
    }
  };

  let chain = Promise.resolve();
  process.stdin.on("data", (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    chain = chain.then(drain).catch((err) => {
      process.stderr.write(
        `[brandskill-mcp] transport error: ${err instanceof Error ? err.message : String(err)}\n`
      );
    });
  });

  process.stdin.on("end", async () => {
    await chain;
    // Flush any trailing newline-delimited message without a final newline.
    if (framing === "newline" && buffer.length) {
      const line = buffer.toString("utf-8").trim();
      buffer = Buffer.alloc(0);
      if (line) await handlePayload(line, "newline");
    } else if (framing === null && buffer.length) {
      const text = buffer.toString("utf-8").trim();
      buffer = Buffer.alloc(0);
      if (text) {
        await handlePayload(text, text.toLowerCase().startsWith("content-length:") ? "length" : "newline");
      }
    }
  });
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, "/")}` || process.argv[1]?.endsWith("mcp-server.mjs")) {
  startStdioServer();
}
