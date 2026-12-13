#!/usr/bin/env node
"use strict";
/**
 * BrandSkill MCP stdio launcher (CommonJS entry, ESM server).
 * Keeps stdout 100% pure JSON-RPC: Node 24's MODULE_TYPELESS_PACKAGE_JSON
 * warning for importing src/lib/compiler.ts goes to stderr and is filtered.
 */
const originalEmitWarning = process.emitWarning.bind(process);
process.emitWarning = function emitWarning(warning, ...args) {
  try {
    const type =
      (args[0] && typeof args[0] === "object" && args[0].type) ||
      (typeof args[0] === "string" ? args[0] : undefined) ||
      warning?.code ||
      "";
    const text = String(warning?.message || warning || "");
    if (
      type === "MODULE_TYPELESS_PACKAGE_JSON" ||
      text.includes("MODULE_TYPELESS_PACKAGE_JSON") ||
      text.includes("Module type of file") && text.includes("is not specified")
    ) {
      return;
    }
  } catch {
    // fall through to the real emitWarning
  }
  return originalEmitWarning(warning, ...args);
};

(async () => {
  try {
    const server = await import("../plugin/mcp-server.mjs");
    server.startStdioServer();
  } catch (err) {
    process.stderr.write(`[brandskill-mcp] Failed to start: ${err instanceof Error ? err.stack || err.message : String(err)}\n`);
    process.exit(1);
  }
})();
