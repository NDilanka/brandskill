// Score every generated page against its brand's real-site profile; write a CSV-like JSON table.
import { launch, profilePage, compare, slop } from './fidelity.mjs';
import { readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
mkdirSync('bench/out/prof', { recursive: true });
const files = readdirSync('bench/out/gen').filter((f) => f.endsWith('.html'));
const br = await launch();
const rows = [];
let i = 0;
async function worker() {
  while (i < files.length) {
    const f = files[i++]; const id = f.replace(/\.html$/, ''); const [domain] = id.split(/\.(none|ask|raw|v1|v2)\./);
    const pf = `bench/out/prof/${id}.json`;
    let p;
    if (existsSync(pf)) p = JSON.parse(readFileSync(pf, 'utf8'));
    else { try { p = await profilePage(br, pathToFileURL(resolve('bench/out/gen', f)).href, { shot: `bench/out/prof/${id}.jpg`, settle: 2500 }); writeFileSync(pf, JSON.stringify(p, null, 1)); } catch (e) { console.log('ERR', id, String(e).slice(0, 160)); continue; } }
    const ref = JSON.parse(readFileSync(`bench/out/ref/${domain}.json`, 'utf8'));
    const meta = existsSync(`bench/out/gen/${id}.meta.json`) ? JSON.parse(readFileSync(`bench/out/gen/${id}.meta.json`, 'utf8')) : {};
    const c = compare(ref, p);
    rows.push({ id, domain, arm: meta.arm, rep: meta.rep, score: c.score, ...c.parts, slop: slop(p, ref), heading_font: p.heading_font, font_declared: p.heading_face_declared, font_loaded: p.heading_face_loaded, out_tokens: meta.output, secs: meta.secs });
  }
}
await Promise.all([worker(), worker(), worker()]);
br.close();
rows.sort((a, b) => a.id.localeCompare(b.id));
writeFileSync('bench/out/scores.json', JSON.stringify(rows, null, 1));
for (const r of rows) console.log(r.id.padEnd(30), String(r.score).padStart(5), `g${r.ground} c${r.colour} t${r.type} s${r.shape}`, r.heading_font, r.slop.join('; '));
process.exit(0);
