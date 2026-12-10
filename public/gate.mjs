// Brand Fidelity: measure a rendered page's brand profile (pixels + computed styles) and compare two profiles.
// usage:
//   node bench/fidelity.mjs profile <url> <out.json> [--shot out.png]
//   node bench/fidelity.mjs compare <ref.json> <page.json>
import { spawn } from 'node:child_process';
import { writeFileSync, readFileSync, mkdirSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const W = 1440, MAXH = 2700;

export async function launch(port = 9400 + Math.floor(Math.random() * 400)) {
  const profileDir = resolve(tmpdir(), `bf-chrome-${port}`);
  const proc = spawn(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--remote-debugging-port=${port}`, `--user-data-dir=${profileDir}`, '--no-first-run', '--no-default-browser-check', '--mute-audio', 'about:blank'], { stdio: 'ignore' });
  let ver;
  for (let i = 0; i < 150; i++) { try { ver = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); break; } catch { await sleep(200); } }
  if (!ver) throw new Error('chrome did not start');
  const ws = new WebSocket(ver.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let id = 0; const pend = new Map();
  ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); } });
  const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
  return { send, close: () => { try { ws.close(); } catch {} proc.kill(); } };
}

async function tab(b) {
  const { targetId } = await b.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await b.send('Target.attachToTarget', { targetId, flatten: true });
  const S = (m, p) => b.send(m, p, sessionId);
  const ev = async (expr) => { const r = await S('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  return { S, ev, close: () => b.send('Target.closeTarget', { targetId }) };
}

// Runs inside the page: computed-style facts.
const STYLE_PROBE = `(() => {
  const MAXH = ${MAXH};
  const fam = (s) => (s || '').split(',').map((x) => x.trim().replace(/^["']|["']$/g, '')).find((x) => x && !/emoji|symbol/i.test(x)) || '';
  const px = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : 0; };
  const heading = {}, body = {};
  let h1max = 0, h1fam = '';
  const owners = new Map();
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (tw.nextNode()) { const n = tw.currentNode; const s = n.textContent.trim(); if (!s || !n.parentElement) continue; const p = n.parentElement; owners.set(p, (owners.get(p) || '') + s); }
  for (const [el, t] of owners) {
    if (el.closest('script, style, noscript, template')) continue;
    const r = el.getBoundingClientRect(); const top = r.top + scrollY;
    if (!r.width || !r.height || top > MAXH) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || +cs.opacity === 0) continue;
    const fs = px(cs.fontSize), f = fam(cs.fontFamily);
    if (fs >= 28) heading[f] = (heading[f] || 0) + t.length * fs;
    else if (fs >= 12 && fs <= 20) body[f] = (body[f] || 0) + t.length;
    if (fs > h1max) { h1max = fs; h1fam = f; }
  }
  const top = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k]) => k)[0] || '';
  const transparent = (c) => !c || c === 'transparent' || /rgba\\(.*,\\s*0\\)$/.test(c);
  const btn = [], card = [];
  for (const el of document.querySelectorAll('button, a, [role=button], input[type=submit], div, section, article, li')) {
    const r = el.getBoundingClientRect(); const topY = r.top + scrollY;
    if (!r.width || !r.height || topY > MAXH) continue;
    const cs = getComputedStyle(el); const rad = Math.min(px(cs.borderTopLeftRadius), 999);
    const filled = !transparent(cs.backgroundColor) || px(cs.borderTopWidth) > 0;
    if (!filled) continue;
    const isBtn = el.matches('button, [role=button], input[type=submit]') || (el.tagName === 'A' && !transparent(cs.backgroundColor));
    if (isBtn && r.height >= 24 && r.height <= 72 && r.width <= 420) btn.push(rad);
    else if (!isBtn && r.width >= 160 && r.width <= 760 && r.height >= 80 && r.height <= 700) card.push(rad);
  }
  const med = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
  const hf = top(heading) || h1fam;
  const faces = [...document.fonts].filter((f) => f.family.replace(/^["']|["']$/g, '').toLowerCase() === hf.toLowerCase());
  return { heading_font: hf, heading_face_declared: faces.length > 0, heading_face_loaded: faces.some((f) => f.status === 'loaded'), body_font: top(body), h1_px: h1max, button_radius: med(btn), card_radius: med(card), n_buttons: btn.length, n_cards: card.length,
    height: Math.min(document.documentElement.scrollHeight, MAXH), title: document.title };
})()`;

// Runs in a blank tab: OKLab histogram of a downscaled screenshot.
const PIXEL_PROBE = (dataUrl) => `(async () => {
  const img = new Image(); img.src = ${JSON.stringify(dataUrl)}; await img.decode();
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const bins = new Map(); let n = 0;
  for (let i = 0; i < d.length; i += 4) {
    const r = lin(d[i]), gg = lin(d[i + 1]), b = lin(d[i + 2]);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * gg + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * gg + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * gg + 0.6299787005 * b);
    const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
    const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    const k = Math.round(L / 0.04) + ',' + Math.round(A / 0.02) + ',' + Math.round(B / 0.02);
    const e = bins.get(k); if (e) { e[0]++; e[1] += L; e[2] += A; e[3] += B; } else bins.set(k, [1, L, A, B]);
    n++;
  }
  return [...bins.values()].map(([c, L, A, B]) => [c / n, L / c, A / c, B / c]).filter((x) => x[0] >= 0.0005).sort((a, b) => b[0] - a[0]);
})()`;

export async function profilePage(b, url, { shot, settle = 4500, mask } = {}) {
  const t = await tab(b);
  try {
    await t.S('Emulation.setDeviceMetricsOverride', { width: W, height: 900, deviceScaleFactor: 1, mobile: false });
    await t.S('Page.enable');
    await t.S('Page.navigate', { url });
    await sleep(settle);
    // nudge lazy content and scroll-reveal animations, then return to top
    await t.ev(`(async () => { for (let y = 0; y <= ${MAXH}; y += 450) { scrollTo(0, y); await new Promise(r => setTimeout(r, 120)); } scrollTo(0, 0); })()`);
    await sleep(700);
    if (mask) await t.ev(`(() => {
      const re = new RegExp(${JSON.stringify(mask)}, 'gi');
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) { const n = w.currentNode; if (re.test(n.textContent)) n.textContent = n.textContent.replace(re, 'Acme'); }
      for (const el of document.querySelectorAll('img, svg, picture, video, canvas')) { const r = el.getBoundingClientRect(); if (r.width < 400 && r.height < 160) el.style.visibility = 'hidden'; }
      document.title = 'Acme';
    })()`);
    const style = await t.ev(STYLE_PROBE);
    const h = Math.max(900, style.height || 900);
    const small = await t.S('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: W, height: h, scale: 0.25 } });
    if (shot) {
      const full = await t.S('Page.captureScreenshot', { format: 'jpeg', quality: 80, captureBeyondViewport: true, clip: { x: 0, y: 0, width: W, height: Math.min(h, 1800), scale: 1 } });
      mkdirSync(dirname(shot), { recursive: true }); writeFileSync(shot, Buffer.from(full.data, 'base64'));
    }
    const p = await tab(b);
    let hist;
    try { hist = await p.ev(PIXEL_PROBE('data:image/png;base64,' + small.data)); } finally { await p.close(); }
    return { url, ...style, ...summarise(hist) };
  } finally { await t.close(); }
}

const dE = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const chroma = (c) => Math.hypot(c[1], c[2]);

function cluster(bins, radius) {
  const out = [];
  for (const [w, L, A, B] of bins) {
    const hit = out.find((c) => dE(c.lab, [L, A, B]) < radius);
    if (hit) { const t = hit.w + w; hit.lab = hit.lab.map((v, i) => (v * hit.w + [L, A, B][i] * w) / t); hit.w = t; }
    else out.push({ w, lab: [L, A, B] });
  }
  return out.sort((a, b) => b.w - a.w);
}

function summarise(bins) {
  const all = cluster(bins, 0.05);
  const ground = all[0]?.lab || [1, 0, 0];
  const chromBins = bins.filter((x) => chroma([x[1], x[2], x[3]]) >= 0.05 && x[1] > 0.12);
  const chromatic = cluster(chromBins, 0.08).filter((c) => c.w >= 0.002).slice(0, 8);
  const chromatic_share = chromBins.reduce((s, x) => s + x[0], 0);
  const r3 = (v) => Math.round(v * 1000) / 1000;
  return { ground: ground.map(r3), ground_share: r3(all[0]?.w || 0), chromatic_share: r3(chromatic_share), chromatic: chromatic.map((c) => ({ w: r3(c.w), lab: c.lab.map(r3), hex: labToHex(c.lab) })) };
}

export function labToHex([L, A, B]) {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3, s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  return '#' + rgb.map((v) => { v = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(Math.max(v, 0), 1 / 2.4) - 0.055; return Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0'); }).join('');
}

export function normFont(f) {
  return (f || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/^_+/, '').replace(/_[0-9a-f]{4,}$/, '').replace(/fallback/g, '')
    .replace(/\b(variable|var|vf|webfont|display|text|pro)\b/g, '').replace(/[^a-z0-9]/g, '');
}
const GENERIC = new Set(['', 'sansserif', 'serif', 'systemui', 'uisansserif', 'applesystem', 'blinkmacsystemfont', 'segoeui', 'arial', 'helvetica', 'helveticaneue', 'roboto', 'monospace']);
export function fontMatch(a, b) {
  const x = normFont(a), y = normFont(b);
  if (GENERIC.has(x) && GENERIC.has(y)) return 1;
  if (!x || !y) return 0;
  return x === y || (Math.min(x.length, y.length) >= 4 && (x.startsWith(y) || y.startsWith(x))) ? 1 : 0;
}
const clamp = (v) => Math.max(0, Math.min(1, v));

// ref = profile of the brand's real site; page = profile of the page under test.
export function compare(ref, page) {
  const parts = {};
  parts.ground = clamp(1 - dE(ref.ground, page.ground) / 0.25);
  const refC = ref.chromatic.filter((c) => c.w >= 0.004).slice(0, 4);
  const pageC = page.chromatic.filter((c) => c.w >= 0.002);
  if (!refC.length) {
    parts.colour = clamp(1 - page.chromatic_share / 0.08);
  } else {
    const tw = refC.reduce((s, c) => s + c.w, 0);
    let hit = 0;
    for (const c of refC) { const m = Math.min(...pageC.map((p) => dE(p.lab, c.lab)), 9); hit += (c.w / tw) * clamp(1 - m / 0.15); }
    const pw = pageC.reduce((s, c) => s + c.w, 0);
    const off = pw ? pageC.filter((p) => Math.min(...refC.map((c) => dE(p.lab, c.lab))) > 0.15).reduce((s, c) => s + c.w, 0) / pw : 0;
    parts.colour = clamp(hit * (1 - 0.5 * off));
  }
  parts.type = 0.6 * fontMatch(ref.heading_font, page.heading_font) + 0.4 * fontMatch(ref.body_font, page.body_font);
  const rs = [];
  const rsim = (a, b) => clamp(1 - Math.abs(Math.log2((a + 1) / (b + 1))) / 3);
  if (ref.button_radius != null && page.button_radius != null) rs.push(rsim(ref.button_radius, page.button_radius));
  if (ref.card_radius != null && page.card_radius != null) rs.push(rsim(ref.card_radius, page.card_radius));
  parts.shape = rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : 0.5;
  const score = 100 * (0.25 * parts.ground + 0.3 * parts.colour + 0.3 * parts.type + 0.15 * parts.shape);
  return { score: Math.round(score * 10) / 10, parts: Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, Math.round(v * 100) / 100])) };
}

// Generic-AI tells, independent of the brand.
export function slop(page, ref) {
  const tells = [];
  const indigo = page.chromatic.filter((c) => { const h = (Math.atan2(c.lab[2], c.lab[1]) * 180 / Math.PI + 360) % 360; return h >= 255 && h <= 310 && chroma(c.lab) >= 0.1; }).reduce((s, c) => s + c.w, 0);
  const refIndigo = ref ? ref.chromatic.some((c) => { const h = (Math.atan2(c.lab[2], c.lab[1]) * 180 / Math.PI + 360) % 360; return h >= 255 && h <= 310 && chroma(c.lab) >= 0.1 && c.w >= 0.004; }) : false;
  if (indigo >= 0.01 && !refIndigo) tells.push(`indigo/violet ${Math.round(indigo * 100)}% of pixels`);
  if (['inter', ''].includes(normFont(page.heading_font)) && !(ref && normFont(ref.heading_font).startsWith('inter'))) tells.push(`heading font ${page.heading_font || 'default'}`);
  return tells;
}

const hex = (lab) => labToHex(lab);
export function explain(ref, page, res) {
  const lines = [];
  if (!fontMatch(ref.heading_font, page.heading_font)) lines.push(`type    heading font is "${page.heading_font || 'default'}"; brand uses "${ref.heading_font}"`);
  else if (page.heading_face_declared && !page.heading_face_loaded) lines.push(`type    "${page.heading_font}" is declared but the font file did not load (check @font-face URLs and CORS)`);
  if (!fontMatch(ref.body_font, page.body_font)) lines.push(`type    body font is "${page.body_font || 'default'}"; brand uses "${ref.body_font}"`);
  if (res.parts.ground < 0.8) lines.push(`ground  page background ${hex(page.ground)}; brand background ${hex(ref.ground)}`);
  const refC = ref.chromatic.filter((c) => c.w >= 0.004).slice(0, 4);
  const pageC = page.chromatic.filter((c) => c.w >= 0.002);
  for (const c of refC) { const m = Math.min(...pageC.map((p) => dE(p.lab, c.lab)), 9); if (m > 0.1) lines.push(`colour  brand colour ${c.hex} (${Math.round(c.w * 100)}% of the real site) is missing`); }
  for (const p of pageC) { const m = refC.length ? Math.min(...refC.map((c) => dE(p.lab, c.lab))) : 9; if (m > 0.15 && p.w >= 0.01) lines.push(`colour  ${p.hex} covers ${Math.round(p.w * 100)}% of the page and is not a brand colour`); }
  if (ref.button_radius != null && page.button_radius != null && Math.abs(Math.log2((ref.button_radius + 1) / (page.button_radius + 1))) > 0.6) lines.push(`shape   button radius ${page.button_radius}px; brand ${ref.button_radius}px`);
  if (ref.card_radius != null && page.card_radius != null && Math.abs(Math.log2((ref.card_radius + 1) / (page.card_radius + 1))) > 0.6) lines.push(`shape   card radius ${page.card_radius}px; brand ${ref.card_radius}px`);
  for (const t of slop(page, ref)) lines.push(`slop    ${t}`);
  return lines;
}

// Compare real paths: on Windows argv[1] can be an 8.3 short path (C:\Users\ASUS~1\...) while
// import.meta.url is the long form, and a plain string compare silently skips the CLI.
const isMain = (() => {
  if (process.env.BRANDSKILL_GATE_MAIN === '1') return true;
  try {
    const a = realpathSync.native(process.argv[1]); const b = realpathSync.native(fileURLToPath(import.meta.url));
    return process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b;
  } catch { return false; }
})();
if (isMain) {
  const [cmd, a, b2, ...rest] = process.argv.slice(2);
  if (cmd === 'gate' || (cmd && /^https?:|^file:/.test(cmd))) {
    // node gate.mjs <url> --brand <domain> [--min 70]
    const args = cmd === 'gate' ? process.argv.slice(3) : process.argv.slice(2);
    const url = args[0]; const brand = args[args.indexOf('--brand') + 1]; const min = args.includes('--min') ? +args[args.indexOf('--min') + 1] : 70;
    if (!url || !args.includes('--brand') || !brand) { console.log('usage: node gate.mjs <page-url> --brand <domain> [--min 70]'); process.exit(2); }
    const cacheF = resolve(tmpdir(), `brandskill-ref-${brand}.json`);
    const br = await launch();
    try {
      let ref; try { const c = JSON.parse(readFileSync(cacheF, 'utf8')); if (Date.now() - c.at < 864e5) ref = c.ref; } catch {}
      if (!ref) { ref = await profilePage(br, `https://${brand}`); writeFileSync(cacheF, JSON.stringify({ at: Date.now(), ref })); }
      const page = await profilePage(br, url, { settle: 2500 });
      const res = compare(ref, page); const why = explain(ref, page, res);
      const pass = res.score >= min;
      console.log(`BRAND FIDELITY ${res.score}/100  ${pass ? 'PASS' : 'FAIL'}  (${brand}, min ${min})`);
      console.log(`  parts   ground ${res.parts.ground}  colour ${res.parts.colour}  type ${res.parts.type}  shape ${res.parts.shape}`);
      for (const l of why) console.log('  ' + l);
      br.close(); process.exit(pass ? 0 : 1);
    } catch (e) { br.close(); console.error(String(e)); process.exit(2); }
  } else if (cmd === 'profile') {
    const shot = rest.includes('--shot') ? rest[rest.indexOf('--shot') + 1] : undefined;
    const br = await launch();
    try { const p = await profilePage(br, a, { shot }); mkdirSync(dirname(b2), { recursive: true }); writeFileSync(b2, JSON.stringify(p, null, 1)); console.log(JSON.stringify(p)); }
    finally { br.close(); }
    process.exit(0);
  } else if (cmd === 'compare') {
    const ref = JSON.parse(readFileSync(a, 'utf8')), page = JSON.parse(readFileSync(b2, 'utf8'));
    console.log(JSON.stringify({ ...compare(ref, page), slop: slop(page, ref) }));
  }
}
