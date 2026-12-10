// Pull raw Context.dev payloads once per study brand, then compile v1 and v2 skills from the same payload.
import fs from "node:fs";
import path from "node:path";
import ContextDev from "context.dev";
import { compileBrandSkill as compileV2 } from "../src/lib/compiler.ts";
import { compileBrandSkill as compileV1 } from "./compiler-v1.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
function loadApiKey(): string {
  if (process.env.CONTEXT_DEV_API_KEY) return process.env.CONTEXT_DEV_API_KEY;
  for (const raw of fs.readFileSync(path.resolve(ROOT, "..", "..", ".env"), "utf-8").split(/\r?\n/)) {
    const t = raw.trim();
    if (!t || t.startsWith("#") || !t.includes("=")) continue;
    const i = t.indexOf("=");
    if (t.slice(0, i).trim() === "CONTEXT_DEV_API_KEY") return t.slice(i + 1).trim().replace(/^["']|["']$/g, "");
  }
  throw new Error("Missing CONTEXT_DEV_API_KEY");
}
const brands: Array<{ domain: string }> = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "brands.json"), "utf-8"));
const outDir = path.join(ROOT, "bench", "out");
fs.mkdirSync(path.join(outDir, "raw"), { recursive: true });
fs.mkdirSync(path.join(outDir, "ctx"), { recursive: true });
const client = new ContextDev({ apiKey: loadApiKey() });
for (const { domain } of brands) {
  const rawFile = path.join(outDir, "raw", `${domain}.json`);
  let raw: { brand: Record<string, unknown>; sg: Record<string, unknown> };
  if (fs.existsSync(rawFile)) raw = JSON.parse(fs.readFileSync(rawFile, "utf-8"));
  else {
    const [b, s] = await Promise.allSettled([client.brand.retrieve({ domain, type: "by_domain" }), client.web.extractStyleguide({ domain })]);
    if (s.status === "rejected") { console.log("ERR", domain, String(s.reason).slice(0, 160)); continue; }
    raw = { brand: b.status === "fulfilled" ? (b.value as unknown as Record<string, unknown>) : {}, sg: s.value as unknown as Record<string, unknown> };
    fs.writeFileSync(rawFile, JSON.stringify(raw));
  }
  for (const [tag, fn] of [["v1", compileV1], ["v2", compileV2]] as const) {
    const bundle = fn(domain, raw.brand, raw.sg, { requestedMode: "auto" });
    fs.writeFileSync(path.join(outDir, "ctx", `${domain}.${tag}.json`), JSON.stringify({ skill_md: bundle.skill_md, tokens_css: bundle.tokens_css, design_md: bundle.design_md, audit: bundle.audit }, null, 1));
  }
  const v2 = JSON.parse(fs.readFileSync(path.join(outDir, "ctx", `${domain}.v2.json`), "utf-8"));
  console.log("ok", domain, "font", v2.audit.typography.display_font, "faces", v2.audit.font_faces.length, "v2 chars", v2.skill_md.length);
}
