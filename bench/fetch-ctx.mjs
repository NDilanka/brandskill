// Fetch the compiled BrandSkill bundle (v1, from production) for each study brand.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
const brands = JSON.parse(readFileSync(new URL('./brands.json', import.meta.url), 'utf8'));
const base = process.argv[2] || 'https://brandskill.vercel.app';
const tag = process.argv[3] || 'v1';
mkdirSync('bench/out/ctx', { recursive: true });
for (const b of brands) {
  const f = `bench/out/ctx/${b.domain}.${tag}.json`;
  if (existsSync(f)) { console.log('cached', b.domain); continue; }
  const t0 = Date.now();
  try {
    const r = await fetch(`${base}/api/compile?domain=${b.domain}`, { signal: AbortSignal.timeout(120000) });
    const j = await r.json();
    if (!r.ok) { console.log('ERR', b.domain, r.status, j.error); continue; }
    writeFileSync(f, JSON.stringify({ skill_md: j.skill_md, tokens_css: j.tokens_css, design_md: j.design_md, audit: j.audit, cache_status: j.cache_status }, null, 1));
    console.log('ok', b.domain, r.status, j.cache_status, ((Date.now() - t0) / 1000).toFixed(1) + 's', 'skill', j.skill_md.length, 'font', j.audit.typography.display_font);
  } catch (e) { console.log('ERR', b.domain, String(e).slice(0, 160)); }
}
