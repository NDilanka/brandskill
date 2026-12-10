// Paired statistics over brands: arm means, paired lifts with bootstrap 95% CIs, fame tiers, fonts, judge, tokens.
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
const scores = JSON.parse(readFileSync('bench/out/scores.json', 'utf8'));
const ctl = JSON.parse(readFileSync('bench/out/controls.json', 'utf8'));
const judge = existsSync('bench/out/judge.json') ? JSON.parse(readFileSync('bench/out/judge.json', 'utf8')) : [];
const ARMS = ['none', 'ask', 'raw', 'v1', 'v2'];
const tier = (d) => { const r = ctl.ranks[d]; return r == null ? 'unknown' : r < 3000 ? 'famous' : r < 50000 ? 'mid' : 'obscure'; };
const by = {}; for (const s of scores) (by[s.domain] ||= {})[s.arm] = s;
const domains = Object.keys(by).filter((d) => ARMS.every((a) => by[d][a]));
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
let seed = 12345; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const boot = (vals, n = 10000) => { const m = []; for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < vals.length; j++) s += vals[Math.floor(rnd() * vals.length)]; m.push(s / vals.length); } m.sort((a, b) => a - b); return [m[Math.floor(n * 0.025)], m[Math.floor(n * 0.975)]]; };
const r1 = (v) => Math.round(v * 10) / 10;
const out = { n_brands: domains.length, arms: {}, lifts: {}, tiers: {}, judge: {}, tokens: {} };
for (const a of ARMS) { const v = domains.map((d) => by[d][a].score); const ci = boot(v); out.arms[a] = { mean: r1(mean(v)), ci95: ci.map(r1), font_match: domains.filter((d) => by[d][a].type >= 0.6).length, font_loaded: domains.filter((d) => by[d][a].font_loaded).length, slop_pages: domains.filter((d) => by[d][a].slop.length).length }; }
for (const [x, y] of [['v2', 'none'], ['v2', 'ask'], ['v2', 'raw'], ['v2', 'v1'], ['v1', 'none'], ['raw', 'none'], ['ask', 'none']]) {
  const d = domains.map((k) => by[k][x].score - by[k][y].score); const ci = boot(d);
  out.lifts[`${x}-${y}`] = { mean: r1(mean(d)), ci95: ci.map(r1), wins: d.filter((v) => v > 0).length, ties: d.filter((v) => v === 0).length, of: d.length };
}
for (const t of ['famous', 'mid', 'obscure']) { const ds = domains.filter((d) => tier(d) === t); out.tiers[t] = { brands: ds, ...Object.fromEntries(ARMS.map((a) => [a, r1(mean(ds.map((d) => by[d][a].score)))])), lift_v2_none: r1(mean(ds.map((d) => by[d].v2.score - by[d].none.score))) }; }
for (const a of ARMS) { const j = judge.filter((r) => r.arm === a); out.judge[a] = j.length ? `${j.filter((r) => r.correct).length}/${j.length}` : null; }
const metas = readdirSync('bench/out/gen').filter((f) => f.endsWith('.meta.json')).map((f) => JSON.parse(readFileSync('bench/out/gen/' + f, 'utf8')));
for (const a of ARMS) { const m = metas.filter((x) => x.arm === a); out.tokens[a] = { builds: m.length, mean_in: Math.round(mean(m.map((x) => (x.input || 0) + (x.cache_read || 0) + (x.cache_write || 0)))), mean_out: Math.round(mean(m.map((x) => x.output || 0))) }; }
out.total_tokens = metas.reduce((s, x) => s + (x.input || 0) + (x.cache_read || 0) + (x.cache_write || 0) + (x.output || 0), 0);
out.per_brand = Object.fromEntries(domains.map((d) => [d, { tier: tier(d), rank: ctl.ranks[d], ...Object.fromEntries(ARMS.map((a) => [a, by[d][a].score])) }]));
out.scorer_validation = { same_brand_mean: ctl.same_brand_mean, other_brand_mean: ctl.other_brand_mean, pairwise_auc: ctl.pairwise_auc, top1: ctl.top1 };
writeFileSync('bench/out/results.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
