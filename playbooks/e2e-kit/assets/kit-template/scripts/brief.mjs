#!/usr/bin/env node
// `npm run brief -- <area>`: the first thing a run reads for an area, at most 3k characters. It prints the area's
// routes, its identities with their roles, its recipes by goal, its product map, its own test-data rows and its traps
// (the area's first, whole lines only). It reads only this kit's files (catalog.md, identities.ts, docs/recipes/), so
// it never disagrees with them. `npm run brief -- all` prints each area's size and fails when one is over the limit.
//   npm run brief -- tickets        or any unique part of an area tag
import fs from 'node:fs';
import path from 'node:path';

const KIT = path.resolve(import.meta.dirname, '..');
const LIMIT = 3000;
const read = (p) => fs.readFileSync(path.join(KIT, p), 'utf8');
const catalog = read('catalog.md');
// An area tag is compared without its backticks and its `@`, so `tickets` and `@tickets` name the same area.
const strip = (s = '') => s.replace(/`/g, '').replace(/^@/, '');

/** The table of a catalog section, as objects keyed by its header. */
function table(title) {
  const lines = (catalog.split(/^## /m).find((s) => s.startsWith(title)) ?? '').split(/\r?\n/).filter((l) => l.startsWith('|'));
  const cells = (l) => l.split('|').slice(1, -1).map((c) => c.trim());
  const head = lines.length ? cells(lines[0]) : [];
  return lines
    .slice(1)
    .map(cells)
    .filter((c) => !c.every((x) => /^:?-+:?$/.test(x)))
    .map((c) => Object.fromEntries(head.map((h, i) => [h, c[i] ?? ''])));
}

const areas = table('Areas');
const names = areas.map((a) => strip(a['Area tag']));
const roles = Object.fromEntries(
  [...read('identities.ts').matchAll(/name: '([^']+)',\s*role: '((?:[^'\\]|\\.)*)'/g)].map((m) => [m[1], m[2].replace(/\\'/g, "'")]),
);
const traps = (catalog.split(/^## /m).find((s) => s.startsWith('Locator traps')) ?? '').split(/\r?\n/).filter((l) => l.startsWith('- '));

function brief(name) {
  const a = areas.find((x) => strip(x['Area tag']) === name);
  const out = [`# ${name}`, '', `Routes: ${a['Screens and routes']}`];
  const ids = [...(a['Identities'] ?? '').matchAll(/`([^`]+)`/g)].map((m) => m[1]);
  out.push(`Identities: ${ids.join(', ') || 'the default'}`);
  for (const id of ids) if (roles[id]) out.push(`  ${id}: ${roles[id].slice(0, 160)}`);
  out.push(`Page objects: ${a['Page objects'] || 'none'}`, `Regression specs: ${a['Regression specs'] || 'none'}`);
  out.push(`Product map: ${a['Product map'] || 'none'} (the project's knowledge/areas/)`);
  const recipes = [...(a['Helper recipes'] ?? '').matchAll(/`([^`]+\.md)`/g)].map((m) => m[1]);
  out.push('Recipes:');
  if (!recipes.length) out.push('  none yet: write the steps with the capabilities, and name the missing recipe in the report');
  for (const r of recipes) {
    const goal = fs.existsSync(path.join(KIT, r)) ? /^Goal: (.+)$/m.exec(read(r))?.[1] : undefined;
    out.push(`  ${r}: ${(goal ?? '(no such file)').slice(0, 140)}`);
  }
  out.push('Data (user.lookup.find or user.records.create; never a pinned id):');
  const rows = table('Test data').filter((d) => strip(d['Area']) === name || strip(d['Area']) === 'all');
  if (!rows.length) out.push('  no row for this area in catalog.md, Test data');
  for (const d of rows) out.push(`  ${d['Where']}: has ${d['What exists']}; missing ${d['What is missing']}; made by ${d['Helper that makes it']}`);
  out.push(`Proved: ${a['Proved']}`, 'Traps:');
  let text = out.join('\n');
  // The area's own traps first, then those for every area; whole lines only, so no trap is read half.
  const mine = traps.filter((l) => l.includes(`\`@${name}\``));
  const all = traps.filter((l) => l.includes('`@all`'));
  const more = '\n  (more in catalog.md, Locator traps)';
  for (const l of [...mine, ...all]) {
    const line = `\n  ${l.replace(/^- (`@[^`]*`\s*)+/, '- ')}`;
    if (text.length + line.length + more.length > LIMIT) return text + more;
    text += line;
  }
  return text;
}

const arg = process.argv[2] && strip(process.argv[2]);
if (arg === 'all') {
  let over = 0;
  for (const n of names) {
    const size = brief(n).length;
    if (size > LIMIT) over += 1;
    console.log(`${String(size).padStart(5)} chars  ${n}`);
  }
  console.log(over ? `${over} brief(s) over ${LIMIT}` : `every brief is within ${LIMIT} characters`);
  process.exit(over ? 1 : 0);
}
const name = arg && (names.find((n) => n === arg) ?? names.find((n) => n.includes(arg)));
if (!name) {
  console.log(`usage: npm run brief -- <area>\nareas: ${names.join(', ') || 'none in catalog.md yet'}`);
  process.exit(arg ? 1 : 0);
}
console.log(brief(name));
