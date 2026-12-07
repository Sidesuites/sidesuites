#!/usr/bin/env node
/* Keeps sidenet/app/ami-limits.json in step with HUD's income limits.

   HUD publishes new income limits once a fiscal year (usually in spring). This script looks for the newest
   fiscal year HUD has published for each Sidenet county, and rewrites the JSON when any number changes.
   The app computes every rent cap from these numbers, so a HUD update changes the caps everywhere at once.

   Sources, in order:
   1. HUD's Income Limits API, when the HUD_API_TOKEN secret is set (free token from huduser.gov).
   2. HUD's public Income Limits Documentation System summary page (no token needed).

   Usage: node tools/sidenet/update_ami.mjs [--html-file county=path.html]   (the flag is for offline tests)
   Prints "changed=1" or "changed=0" for GitHub Actions. */
import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';

const FILE = new URL('../../sidenet/app/ami-limits.json', import.meta.url);
const data = JSON.parse(readFileSync(FILE, 'utf8'));
const token = process.env.HUD_API_TOKEN || '';
const offline = {};
process.argv.slice(2).forEach((a, i, all) => { if (a === '--html-file') { const [k, p] = all[i + 1].split('='); offline[k] = readFileSync(p, 'utf8'); } });

const nums = (s) => s.match(/[\d,]+/g).map((n) => +n.replace(/,/g, '')).filter((n) => n > 0);

export function parseSummary(html) {
  const text = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
  const row = (label) => {
    const m = text.match(new RegExp(label + '[^\\d]*?((?:\\d{1,3}(?:,\\d{3})+\\s*){8})'));
    return m ? nums(m[1]).slice(0, 8) : null;
  };
  const mfi = text.match(/HUD Metro FMR Area\s*\$\s*([\d,]+)/);
  const fy = text.match(/FY (\d{4}) Income Limits Summary/);
  const out = { fiscalYear: fy && +fy[1], mfi: mfi && +mfi[1].replace(/,/g, ''), vli50: row('Very Low \\(50%\\) Income Limits \\(\\$\\)'), li80: row('Low \\(80%\\) Income Limits \\(\\$\\)') };
  if (!out.fiscalYear || !out.mfi || !out.vli50 || !out.li80) return null;
  return out;
}

async function fromApi(county, year) {
  const r = await fetch(`https://www.huduser.gov/hudapi/public/il/data/${county.hudEntityId}?year=${year}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) return null;
  const d = (await r.json()).data;
  if (!d || !d.very_low || String(d.year) !== String(year)) return null;
  const p = (o, k) => [1, 2, 3, 4, 5, 6, 7, 8].map((n) => +o[`${k}_p${n}`]);
  return { fiscalYear: year, mfi: +d.median_income, vli50: p(d.very_low, 'il50'), li80: p(d.low, 'il80') };
}

async function fromPage(id, county, year) {
  if (offline[id]) return parseSummary(offline[id]);
  const url = `https://www.huduser.gov/datasets/il/il${year}/summary?counties=${county.hudEntityId}&reporttype=county&states=12&year=${year}`;
  const r = await fetch(url, { headers: { 'User-Agent': 'sidenet-ami-watch' } });
  if (!r.ok) return null;
  const got = parseSummary(await r.text());
  return got && got.fiscalYear === year ? { ...got, url } : null;
}

let changed = false;
const notes = [];
for (const [id, county] of Object.entries(data.counties)) {
  let found = null;
  // Try next fiscal year first, then the current one (to catch HUD corrections).
  for (const year of [data.fiscalYear + 1, data.fiscalYear]) {
    found = (token && !offline[id] && await fromApi(county, year).catch(() => null)) || await fromPage(id, county, year).catch(() => null);
    if (found) break;
  }
  if (!found) { notes.push(`${county.name}: could not read HUD limits; kept FY${data.fiscalYear}.`); continue; }
  const same = found.fiscalYear === data.fiscalYear && found.mfi === county.mfi && String(found.vli50) === String(county.vli50) && String(found.li80) === String(county.li80);
  if (same) { notes.push(`${county.name}: FY${found.fiscalYear} unchanged.`); continue; }
  // Sanity checks so a bad parse never lowers every rent: 8 sizes, ascending, within 25% of last year.
  const ok = found.vli50.length === 8 && found.li80.length === 8 && found.vli50.every((v, i) => !i || v >= found.vli50[i - 1]) && Math.abs(found.mfi / county.mfi - 1) < 0.25;
  if (!ok) { notes.push(`${county.name}: FY${found.fiscalYear} numbers failed sanity checks; kept old numbers.`); continue; }
  notes.push(`${county.name}: FY${county.fiscalYear || data.fiscalYear} → FY${found.fiscalYear}, median income $${county.mfi.toLocaleString()} → $${found.mfi.toLocaleString()}.`);
  Object.assign(county, { fiscalYear: found.fiscalYear, mfi: found.mfi, vli50: found.vli50, li80: found.li80, source: found.url || county.source });
  changed = true;
}
if (changed) {
  data.fiscalYear = Math.max(...Object.values(data.counties).map((c) => c.fiscalYear));
  data.updated = new Date().toISOString().slice(0, 10);
  writeFileSync(FILE, JSON.stringify(data, null, 2) + '\n');
}
console.log(notes.join('\n'));
const out = process.env.GITHUB_OUTPUT;
if (out) { appendFileSync(out, `changed=${changed ? 1 : 0}\n`); appendFileSync(out, `notes<<EOF\n${notes.join('\n')}\nEOF\n`); }
else console.log(`changed=${changed ? 1 : 0}`);
