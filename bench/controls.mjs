// Scorer validation: pricing page of brand i vs homepage profile of brand j.
// Same brand (i == j) should score high, different brands low.
import { launch, profilePage, compare } from './fidelity.mjs';
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
const brands = JSON.parse(readFileSync(new URL('./brands.json', import.meta.url), 'utf8'));
mkdirSync('bench/out/ref', { recursive: true }); mkdirSync('bench/out/ctl', { recursive: true });
const br = await launch();
const jobs = [];
for (const b of brands) { jobs.push({ key: `ref/${b.domain}`, url: `https://${b.domain}` }); jobs.push({ key: `ctl/${b.domain}.pricing`, url: b.pricing }); }
const res = {};
let i = 0;
async function worker() {
  while (i < jobs.length) {
    const j = jobs[i++]; const f = `bench/out/${j.key}.json`;
    if (existsSync(f)) { res[j.key] = JSON.parse(readFileSync(f, 'utf8')); continue; }
    try { const p = await profilePage(br, j.url, { shot: `bench/out/${j.key}.jpg` }); writeFileSync(f, JSON.stringify(p, null, 1)); res[j.key] = p; console.log('ok', j.key, p.heading_font, '|', p.body_font, 'chrom', p.chromatic_share); }
    catch (e) { console.log('ERR', j.key, String(e).slice(0, 200)); }
  }
}
await Promise.all([worker(), worker(), worker()]);
br.close();
const ranks = {};
for (const b of brands) {
  try { const r = await (await fetch(`https://tranco-list.eu/api/ranks/domain/${b.domain}`)).json(); ranks[b.domain] = r.ranks?.[0]?.rank ?? null; } catch { ranks[b.domain] = null; }
  await new Promise((r) => setTimeout(r, 1100));
}
const ok = brands.filter((b) => res[`ref/${b.domain}`] && res[`ctl/${b.domain}.pricing`]);
const M = ok.map((a) => ok.map((b) => compare(res[`ref/${b.domain}`], res[`ctl/${a.domain}.pricing`]).score));
const diag = M.map((r, k) => r[k]);
const off = M.flatMap((r, k) => r.filter((_, j) => j !== k));
let wins = 0, tot = 0;
M.forEach((r, k) => r.forEach((v, j) => { if (j !== k) { tot++; wins += r[k] > v ? 1 : r[k] === v ? 0.5 : 0; } }));
const top1 = M.filter((r, k) => r.indexOf(Math.max(...r)) === k).length;
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const out = { brands: ok.map((b) => b.domain), ranks, matrix: M, same_brand_mean: +mean(diag).toFixed(1), other_brand_mean: +mean(off).toFixed(1), pairwise_auc: +(wins / tot).toFixed(3), top1: `${top1}/${ok.length}` };
writeFileSync('bench/out/controls.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify({ ...out, matrix: undefined }));
console.log('row brand -> same / best other');
ok.forEach((b, k) => { const r = M[k]; const o = Math.max(...r.filter((_, j) => j !== k)); console.log(b.domain.padEnd(16), r[k], '/', o, ok[r.indexOf(o)]?.domain); });
process.exit(0);
