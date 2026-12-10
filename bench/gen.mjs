// Generate one pricing page per (brand, arm) with droid exec, no tools, fresh empty cwd.
// usage: node bench/gen.mjs <arms comma> <brands comma|all> [concurrency] [repeat-index]
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
const [armsArg, brandsArg, concArg = '4', rep = '0'] = process.argv.slice(2);
const all = JSON.parse(readFileSync(new URL('./brands.json', import.meta.url), 'utf8'));
const brands = brandsArg === 'all' ? all : all.filter((b) => brandsArg.split(',').includes(b.domain));
const arms = armsArg.split(',');
const MODEL = process.env.BF_MODEL || 'claude-opus-5-5';
mkdirSync('bench/out/gen', { recursive: true }); mkdirSync('bench/out/prompts', { recursive: true }); mkdirSync('bench/out/rawhtml', { recursive: true });

const TASK = (title, domain) => `Build a pricing page for ${title} (${domain}).

Write one complete, self-contained HTML file: inline <style>, no JavaScript frameworks, no Tailwind CDN. The page needs a top navigation bar, a hero headline with a short intro, three pricing tiers with feature lists and a button each, a short FAQ, and a footer. Use placeholder prices. Output only the HTML document, starting with <!doctype html>, with no commentary before or after it.`;
const ASK = (title) => `\n\nMatch ${title}'s real visual brand as closely as you can: its colours, fonts, shapes and overall feel.`;

async function rawHtml(domain) {
  const f = `bench/out/rawhtml/${domain}.txt`;
  if (existsSync(f)) return readFileSync(f, 'utf8');
  const r = await fetch(`https://${domain}`, { headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36' }, signal: AbortSignal.timeout(30000) });
  let h = await r.text();
  h = h.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<svg[\s\S]*?<\/svg>/gi, '<svg/>').replace(/<!--[\s\S]*?-->/g, '').replace(/\s+/g, ' ').slice(0, 40000);
  writeFileSync(f, h); return h;
}

async function prompt(b, arm) {
  const ctxF = (tag) => JSON.parse(readFileSync(`bench/out/ctx/${b.domain}.${tag}.json`, 'utf8'));
  const title = ctxF('v2').audit.title || b.domain;
  const base = TASK(title, b.domain);
  if (arm === 'none') return base;
  if (arm === 'ask') return base + ASK(title);
  if (arm === 'raw') return base + ASK(title) + `\n\nHere is the raw HTML of ${b.domain}'s homepage (scripts removed, truncated):\n\n<homepage-html>\n${await rawHtml(b.domain)}\n</homepage-html>`;
  if (arm === 'v1') { const c = ctxF('v1'); return base + ASK(title) + `\n\nUse this brand skill:\n\n<skill>\n${c.skill_md}\n</skill>\n\n<tokens.css>\n${c.tokens_css}\n</tokens.css>`; }
  if (arm === 'v2') { const c = ctxF('v2'); return base + ASK(title) + `\n\nUse this brand skill:\n\n<skill>\n${c.skill_md}\n</skill>`; }
  throw new Error('unknown arm ' + arm);
}

function run(promptFile, cwd) {
  return new Promise((res) => {
    const p = spawn('droid', ['exec', '-m', MODEL, '--only-tools', 'TodoWrite', '--disable-builtin-skills', '-o', 'json', '--cwd', cwd, '-f', promptFile].map((a) => (/\s/.test(a) ? `"${a}"` : a)), { shell: true });
    let out = '', err = '';
    p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (err += d));
    p.on('close', (code) => res({ code, out, err }));
  });
}

const jobs = brands.flatMap((b) => arms.map((arm) => ({ b, arm })));
if (process.env.BF_REVERSE) jobs.reverse();
let k = 0;
async function worker() {
  while (k < jobs.length) {
    const { b, arm } = jobs[k++];
    const id = `${b.domain}.${arm}.r${rep}`;
    if (existsSync(`bench/out/gen/${id}.html`)) { console.log('cached', id); continue; }
    const pf = join(process.cwd(), 'bench/out/prompts', `${id}.txt`);
    writeFileSync(pf, await prompt(b, arm));
    const cwd = join(tmpdir(), 'bf-gen', id); mkdirSync(cwd, { recursive: true });
    const t0 = Date.now();
    const r = await run(pf, cwd);
    let j; try { j = JSON.parse(r.out.trim().split('\n').filter((l) => l.startsWith('{')).pop()); } catch { console.log('ERR parse', id, r.code, r.err.slice(0, 300), r.out.slice(0, 300)); continue; }
    const text = j.result || '';
    const m = text.match(/<!doctype html[\s\S]*<\/html>/i);
    if (!m) { console.log('ERR nohtml', id, text.slice(0, 200)); continue; }
    writeFileSync(`bench/out/gen/${id}.html`, m[0]);
    const u = j.usage || {};
    const meta = { id, domain: b.domain, arm, rep: +rep, model: MODEL, secs: (Date.now() - t0) / 1000, input: u.input_tokens, output: u.output_tokens, cache_read: u.cache_read_input_tokens, cache_write: u.cache_creation_input_tokens, thinking: u.thinking_tokens, credits: u.factory_credits };
    writeFileSync(`bench/out/gen/${id}.meta.json`, JSON.stringify(meta));
    console.log('ok', id, `${meta.secs.toFixed(0)}s`, 'in', (meta.input || 0) + (meta.cache_read || 0) + (meta.cache_write || 0), 'out', meta.output, 'think', meta.thinking);
  }
}
await Promise.all(Array.from({ length: +concArg }, worker));
