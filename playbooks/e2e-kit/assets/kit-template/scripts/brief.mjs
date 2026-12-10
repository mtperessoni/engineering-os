#!/usr/bin/env node
// `npm run brief -- <area>`: the first thing a run reads for an area, at most 3k characters, whole lines only. It reads
// the area's file, `areas/<tag>.md` (and `areas/all.md`, what holds for every area), plus identities.ts, the recipes and the
// spec files, so it never disagrees with them. It prints the area's routes, identities with their roles, page objects,
// regression specs with their test titles, product map, capabilities (the stack included), recipes by goal, data and
// traps. Each fact carries its age; a fact that is only observed, older than the freshness window (90 days, `--fresh-days`
// or E2E_FRESH_DAYS) or citing a spec that is gone is marked `lead`: a claim to check, never a cause to build on.
//   npm run brief -- tickets                       one area, or any unique part of its tag
//   npm run brief -- --from-diff <base> [--repo <dir>]   the briefs of the areas the change touches (git diff --name-only
//                                                  <base> in the app repository: --repo, else the current folder) and the
//                                                  changed paths no area claims
//   npm run brief -- all                           per area: size, lead facts, traps whose spec or page object is gone
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { codePaths, entriesOf, globToRegExp, leadReasons, readAreas, testTitles, ticks, tableCells } from './areas-lib.mjs';

const KIT = path.resolve(import.meta.dirname, '..');
const LIMIT = 3000;
const argv = process.argv.slice(2);
const flag = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : undefined);
const VALUE_FLAGS = ['--from-diff', '--repo', '--today', '--fresh-days'];
const positional = argv.filter((a, i) => !a.startsWith('--') && !VALUE_FLAGS.includes(argv[i - 1]));
const TODAY = flag('--today') ?? new Date().toISOString().slice(0, 10);
const FRESH = Number(flag('--fresh-days') ?? process.env.E2E_FRESH_DAYS ?? 90);
const ctx = { kit: KIT, today: TODAY, freshDays: FRESH };
// An area tag is compared without its backticks and its `@`, so `tickets` and `@tickets` name the same area.
const strip = (s = '') => s.replace(/`/g, '').replace(/^@/, '');

const all = readAreas(KIT);
const own = all.filter((a) => a.tag !== 'all');
const shared = all.find((a) => a.tag === 'all')?.area;
const roles = fs.existsSync(path.join(KIT, 'identities.ts'))
  ? Object.fromEntries([...fs.readFileSync(path.join(KIT, 'identities.ts'), 'utf8').matchAll(/name: '([^']+)',\s*role: '((?:[^'\\]|\\.)*)'/g)].map((m) => [m[1], m[2].replace(/\\'/g, "'")]))
  : {};
const stackProcesses = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(KIT, 'stack.config.json'), 'utf8')).processes ?? [];
  } catch {
    return [];
  }
})();

/** What a fact's proof says, for a line: its age, or why it is a lead. */
function mark(entry) {
  if (!entry) return '';
  const lead = leadReasons(entry, ctx);
  if (lead.length) return ` [lead: ${lead.join('; ')}]`;
  const days = Math.floor((Date.parse(`${TODAY}T00:00:00Z`) - Date.parse(`${entry.proof.date}T00:00:00Z`)) / 86400000);
  return ` [proved ${days}d]`;
}

/** The items of one field of an area: its section's entries, and the catalog row's cell when the file still has one. */
function items(area, heading, column) {
  const out = entriesOf(area, heading).map((e) => ({ text: e.text, entry: e }));
  const row = area.sections['catalog row'];
  const e = row?.entries[0];
  if (e && column) {
    const cell = tableCells(e.raw)[row.header?.indexOf(column) ?? -1] ?? '';
    if (cell && cell !== 'none') out.push({ text: cell, entry: e });
  }
  return out;
}
const cellOf = (area, column) => {
  const row = area.sections['catalog row'];
  return row?.entries[0] ? tableCells(row.entries[0].raw)[row.header?.indexOf(column) ?? -1] ?? '' : '';
};
const dataLine = (area, e) => {
  if (!e.raw.startsWith('|')) return e.text;
  const header = area.sections.data.header ?? [];
  const c = tableCells(e.raw);
  const col = (n) => c[header.indexOf(n)] ?? '';
  return `${col('Where')}: has ${col('What exists')}; missing ${col('What is missing')}; made by ${col('Helper that makes it')}`;
};
const untag = (text) => text.replace(/^(`@[^`]*`\s*)+/, '').trim();

/** The brief of one area: `{ text, cut, overflow }`. Mandatory lines always print; the others while they fit. */
function brief({ tag, area }) {
  const must = [`# ${tag}`, ''];
  const may = [];
  const list = (label, its, none = 'none') => {
    if (!its.length) must.push(`${label}: ${none}`);
    else if (its.length === 1) must.push(`${label}: ${its[0].text}${mark(its[0].entry)}`);
    else must.push(`${label}:`, ...its.map((i) => `  ${i.text}${mark(i.entry)}`));
  };
  list('Routes', items(area, 'Routes', 'Screens and routes'), 'none yet');
  const ids = [...new Set([...entriesOf(area, 'Identities').flatMap((e) => ticks(e.text)), ...[...cellOf(area, 'Identities').matchAll(/`([^`]+)`/g)].map((m) => m[1])])];
  must.push(`Identities: ${ids.join(', ') || 'the default'}`);
  for (const id of ids) if (roles[id]) must.push(`  ${id}: ${roles[id].slice(0, 160)}`);
  list('Page objects', items(area, 'Page objects', 'Page objects'));
  // Regression specs: one line per spec path, then its test titles, parsed from the file.
  const specs = new Map();
  for (const i of items(area, 'Regression specs', 'Regression specs')) for (const p of i.text.startsWith('`') || i.entry?.raw.startsWith('|') ? ticks(i.text) : [i.text.split(/\s+/)[0]]) if (!specs.has(p)) specs.set(p, i.entry);
  if (!specs.size) must.push('Regression specs: none');
  else {
    must.push('Regression specs:');
    for (const [p, e] of specs) {
      const titles = testTitles(path.join(KIT, p));
      must.push(`  ${p}${mark(e)}`);
      if (titles === null) must.push('    (no such file)');
      else if (titles.length) {
        const joined = titles.join('; ');
        must.push(`    tests: ${joined.length > 220 ? `${joined.slice(0, 217)}...` : joined}`);
      }
    }
  }
  must.push(`Product map: ${items(area, 'Product map', 'Product map').map((i) => i.text).join(', ') || 'none'} (the project's knowledge/areas/)`);
  const caps = items(area, 'Capabilities');
  if (stackProcesses.length) caps.push({ text: `stack: npm run stack -- up|down|status (${stackProcesses.map((p) => p.name).join(', ')})`, entry: null });
  if (caps.length) may.push('Capabilities:', ...caps.map((c) => `  ${c.text}${mark(c.entry)}`));
  const recipes = [...new Set(items(area, 'Recipes', 'Helper recipes').flatMap((i) => ticks(i.text).filter((t) => t.endsWith('.md'))))];
  may.push('Recipes:');
  if (!recipes.length) may.push('  none yet: write the steps with the capabilities, and name the missing recipe in the report');
  for (const r of recipes) {
    const goal = fs.existsSync(path.join(KIT, r)) ? /^Goal: (.+)$/m.exec(fs.readFileSync(path.join(KIT, r), 'utf8'))?.[1] : undefined;
    may.push(`  ${r}: ${(goal ?? '(no such file)').slice(0, 140)}`);
  }
  may.push('Data (user.lookup.find or user.records.create; never a pinned id):');
  const rows = [...entriesOf(area, 'Data').map((e) => ({ e, a: area })), ...(shared ? entriesOf(shared, 'Data').map((e) => ({ e, a: shared })) : [])];
  if (!rows.length) may.push(`  no data row for this area in areas/${tag}.md`);
  for (const { e, a } of rows) may.push(`  ${dataLine(a, e)}${mark(e)}`);
  const proofs = [...entriesOf(area, 'Traps'), ...entriesOf(area, 'Data'), ...entriesOf(area, 'Routes')].map((e) => e.proof?.date).filter(Boolean).sort();
  may.push(`Proved: ${proofs.length ? `latest ${proofs[proofs.length - 1]}` : 'nothing yet'}`, 'Traps:');
  const traps = [...entriesOf(area, 'Traps'), ...(shared ? entriesOf(shared, 'Traps') : [])];
  for (const e of traps) may.push(`  ${untag(e.text)}${mark(e)}`);
  // Mandatory lines always print; the rest by whole lines, in order, while they fit.
  const more = `\n  (more in areas/${tag}.md)`;
  let text = must.join('\n');
  const overflow = text.length > LIMIT;
  let cut = 0;
  for (const [i, l] of may.entries()) {
    const line = `\n${l}`;
    if (cut || text.length + line.length + more.length > LIMIT) cut += 1;
    else text += line;
    if (cut === 1 && i >= 0) text += '';
  }
  return { text: cut ? text + more : text, cut, overflow };
}

/** Leads and dangling traps of an area, for `brief -- all`. */
function report({ tag, area }) {
  const leads = [];
  for (const s of Object.values(area.sections)) {
    if (s.name === 'retired' || s.name === 'catalog row') continue;
    for (const e of s.entries) {
      const r = leadReasons(e, ctx);
      if (r.length) leads.push(`${s.heading}: ${e.text.slice(0, 80)} [${r.join('; ')}]`);
    }
  }
  const dangling = [];
  for (const e of entriesOf(area, 'Traps')) {
    const cited = [...ticks(e.text), ...(e.proof?.by ? [e.proof.by.split(/\s+/)[0]] : [])];
    for (const c of new Set(cited)) if (/\.(ts|js|mjs|md)$/.test(c) && !/\s/.test(c) && !fs.existsSync(path.join(KIT, c))) dangling.push(`${untag(e.text).slice(0, 80)} -> ${c} (no such file)`);
  }
  return { leads, dangling };
}

if (flag('--from-diff') !== undefined) {
  const base = flag('--from-diff');
  const repo = path.resolve(flag('--repo') ?? process.cwd());
  const r = spawnSync('git', ['-C', repo, 'diff', '--name-only', base], { encoding: 'utf8', windowsHide: true });
  if (r.status !== 0) {
    console.error(`brief: git diff --name-only ${base} failed in ${repo}: ${(r.stderr || r.stdout).trim()}`);
    process.exit(1);
  }
  const files = r.stdout.split(/\r?\n/).filter(Boolean).map((f) => f.replace(/\\/g, '/'));
  if (!files.length) {
    console.log(`no changed file against ${base} in ${repo}`);
    process.exit(0);
  }
  const claims = own.map((a) => ({ a, res: codePaths(a.area).map(globToRegExp) }));
  const touched = new Map();
  const unmapped = [];
  for (const f of files) {
    const hit = claims.filter((c) => c.res.some((re) => re.test(f)));
    if (!hit.length) unmapped.push(f);
    for (const c of hit) touched.set(c.a.tag, [...(touched.get(c.a.tag) ?? []), f]);
  }
  console.log(`changed files: ${files.length}; areas touched: ${[...touched.keys()].join(', ') || 'none'}`);
  for (const [tag] of touched) console.log(`\n${brief(own.find((a) => a.tag === tag)).text}`);
  if (unmapped.length) {
    console.log(`\nunmapped (no area claims these paths; search the knowledge INDEX.md for them, and the retro adds each to its area's Code paths):`);
    for (const f of unmapped) console.log(`  unmapped: ${f}`);
  }
  process.exit(0);
}

const arg = positional[0] && strip(positional[0]);
if (arg === 'all') {
  let over = 0;
  for (const a of own) {
    const b = brief(a);
    const { leads, dangling } = report(a);
    if (b.overflow) over += 1;
    console.log(`${String(b.text.length).padStart(5)} / ${LIMIT} chars  ${a.tag}  cut ${b.cut} line(s)  lead ${leads.length}  dangling ${dangling.length}${b.overflow ? '  OVER' : ''}`);
    for (const l of leads) console.log(`      lead: ${l}`);
    for (const d of dangling) console.log(`      dangling trap: ${d}`);
  }
  if (shared) {
    const { leads, dangling } = report({ tag: 'all', area: shared });
    console.log(`        shared (areas/all.md)  lead ${leads.length}  dangling ${dangling.length}`);
    for (const l of leads) console.log(`      lead: ${l}`);
    for (const d of dangling) console.log(`      dangling trap: ${d}`);
  }
  console.log(over ? `${over} brief(s) over ${LIMIT}` : `every brief is within ${LIMIT} characters`);
  process.exit(over ? 1 : 0);
}
const names = own.map((a) => a.tag);
const name = arg && (names.find((n) => n === arg) ?? names.find((n) => n.includes(arg)));
if (!name) {
  console.log(`usage: npm run brief -- <area> | --from-diff <base> [--repo <dir>] | all\nareas: ${names.join(', ') || 'none in areas/ yet'}`);
  process.exit(arg ? 1 : 0);
}
console.log(brief(own.find((a) => a.tag === name)).text);
