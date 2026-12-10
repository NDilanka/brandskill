// Blind judge: masked screenshot (name -> "Acme", small logos hidden), 12-way brand ID by a vision model.
import { launch, profilePage } from './fidelity.mjs';
import { spawn } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
const MODEL = process.env.BF_JUDGE || 'claude-opus-5-5';
const brands = JSON.parse(readFileSync(new URL('./brands.json', import.meta.url), 'utf8'));
mkdirSync('bench/out/judge', { recursive: true });
const files = readdirSync('bench/out/gen').filter((f) => f.endsWith('.html'));
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// 1. masked screenshots
const br = await launch();
let i = 0;
async function shoot() {
  while (i < files.length) {
    const f = files[i++]; const id = f.replace(/\.html$/, ''); const domain = id.split(/\.(none|ask|raw|v1|v2)\./)[0];
    const shot = resolve(`bench/out/judge/${id}.jpg`);
    if (existsSync(shot)) continue;
    const title = JSON.parse(readFileSync(`bench/out/ctx/${domain}.v2.json`, 'utf8')).audit.title || domain;
    const stem = domain.split('.')[0];
    const mask = [title, stem, domain].filter(Boolean).map(esc).join('|');
    try { await profilePage(br, pathToFileURL(resolve('bench/out/gen', f)).href, { shot, settle: 2500, mask }); } catch (e) { console.log('ERR shot', id, String(e).slice(0, 120)); }
  }
}
await Promise.all([shoot(), shoot(), shoot()]);
br.close();
// 2. judge calls
const cand = brands.map((b) => b.domain).sort();
const run = (args) => new Promise((res) => { const p = spawn('droid', args.map((a) => (/\s/.test(a) ? `"${a}"` : a)), { shell: true }); let o = ''; p.stdout.on('data', (d) => (o += d)); p.on('close', () => res(o)); });
const ids = files.map((f) => f.replace(/\.html$/, ''));
let k = 0;
const rows = existsSync('bench/out/judge.json') ? JSON.parse(readFileSync('bench/out/judge.json', 'utf8')) : [];
const done = new Set(rows.map((r) => r.id));
async function judge() {
  while (k < ids.length) {
    const id = ids[k++]; if (done.has(id)) continue;
    const domain = id.split(/\.(none|ask|raw|v1|v2)\./)[0];
    const shot = resolve(`bench/out/judge/${id}.jpg`); if (!existsSync(shot)) continue;
    const pf = join(tmpdir(), `bf-judge-${id}.txt`);
    writeFileSync(pf, `Read the image file at ${shot}. It is a screenshot of a pricing page. The company name was replaced with "Acme" and small logos were hidden.\n\nJudge only the visual design (colours, typography, shapes, layout style). Which one of these companies' real website does it look most like?\n\n${cand.join('\n')}\n\nAnswer with exactly one domain from the list and nothing else.`);
    const out = await run(['exec', '-m', MODEL, '--only-tools', 'Read', '--disable-builtin-skills', '-o', 'json', '--cwd', tmpdir(), '-f', pf]);
    let j; try { j = JSON.parse(out.trim().split('\n').filter((l) => l.startsWith('{')).pop()); } catch { console.log('ERR judge', id); continue; }
    const guess = cand.find((c) => (j.result || '').toLowerCase().includes(c)) || null;
    rows.push({ id, domain, arm: id.match(/\.(none|ask|raw|v1|v2)\./)[1], guess, correct: guess === domain, credits: j.usage?.factory_credits });
    writeFileSync('bench/out/judge.json', JSON.stringify(rows, null, 1));
    console.log(id.padEnd(30), guess, guess === domain ? 'OK' : '');
  }
}
await Promise.all([judge(), judge(), judge(), judge(), judge()]);
process.exit(0);
