#!/usr/bin/env node
// `npm run check`'s second half (after tsc). Four things, Node only, no dependencies (3 and 4 are below):
// 1. Which capabilities the project adapted: every section of adapter/index.ts left `notAdapted('<capability>')` is
//    listed, so a run knows before its first spec which capability will throw (plan 068). Printed, never a failure.
// 2. catalog.md names only what the kit has: every path in a table's "Regression specs" column exists, and every
//    helper, page object or fixture named in a "Page objects", "Helper" or "Fixture" column is defined in the kit's
//    code. A catalog that names a helper the kit lacks sends a run looking for it (plan 067 eval).
//   node scripts/check-kit.mjs        exit 0 when every catalog name resolves, 1 with the list of missing ones
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const KIT = path.resolve(import.meta.dirname, '..');

// 1. The adapter's state, by section: `<key>: notAdapted('<capability>')` is not adapted, any other value is.
const adapterFile = path.join(KIT, 'adapter', 'index.ts');
if (fs.existsSync(adapterFile)) {
  const DOC = { signIn: 'sign-in', nav: 'navigate' };
  const adapted = [];
  const not = [];
  for (const [, key, value] of fs.readFileSync(adapterFile, 'utf8').matchAll(/^ {2}(\w+):\s*(.+?),?\s*$/gm)) {
    const m = value.match(/^notAdapted\('([\w-]+)'\)/);
    if (m) not.push(m[1]);
    else adapted.push(DOC[key] ?? key);
  }
  console.log(`adapter: adapted ${adapted.join(', ') || 'none'}; not adapted ${not.join(', ') || 'none'}`);
}
const CODE_DIRS = ['pages', 'api', 'fixtures', 'support', 'capabilities', 'adapter'];
const CHECKED = /regression specs|page objects?|helper|fixture/i;

const code = CODE_DIRS.flatMap((d) => {
  const dir = path.join(KIT, d);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { recursive: true }).filter((f) => /\.(ts|mjs|js)$/.test(f)).map((f) => fs.readFileSync(path.join(dir, f), 'utf8'));
}).join('\n');

// A bare name (`createTicket`, `TicketsPage`) must be a top-level definition; a member (`app.confirm`, `api.create()`)
// may also be a class member or object property. Any method elsewhere sharing the name does not count for a bare one.
const defines = (name, member) =>
  new RegExp(`^\\s*(?:export\\s+)?(?:default\\s+)?(?:async\\s+)?(?:function\\*?|class|const|let|var|type|interface)\\s+${name}\\b`, 'm').test(code) ||
  (member && new RegExp(`^\\s*(?:async\\s+|static\\s+|get\\s+|readonly\\s+|public\\s+)*${name}\\s*[(:=?]`, 'm').test(code));

const missing = [];
let table = null;
for (const [i, line] of fs.readFileSync(path.join(KIT, 'catalog.md'), 'utf8').split(/\r?\n/).entries()) {
  if (!line.startsWith('|')) { table = null; continue; }
  const cells = line.split('|').slice(1, -1).map((c) => c.trim());
  if (!table) { table = cells; continue; }
  if (cells.every((c) => /^:?-+:?$/.test(c))) continue;
  cells.forEach((cell, col) => {
    if (!CHECKED.test(table[col] ?? '')) return;
    for (const [, token] of cell.matchAll(/`([^`]+)`/g)) {
      // A path has a slash or a file extension; `app.confirm` or `api.create()` is a member, checked by its last name.
      if (/[\\/]/.test(token) || /\.(ts|mjs|js|json|md)$/.test(token)) {
        if (!fs.existsSync(path.join(KIT, token))) missing.push(`catalog.md:${i + 1}: ${token} (no such path)`);
      } else {
        const parts = token.replace(/\(.*\)$/, '').split('.');
        const name = parts.pop();
        // A fixture is a property of the `test.extend` object, so a Fixture column's bare name is checked as a member.
        const member = parts.length > 0 || /fixture/i.test(table[col]);
        if (/^[A-Za-z_$][\w$]*$/.test(name) && !defines(name, member)) missing.push(`catalog.md:${i + 1}: ${token} (not defined in ${CODE_DIRS.join(', ')})`);
      }
    }
  });
}

// 2b. Area files (plan 079): what `areas/*.md` names exists, and `catalog.md` is the one generated from them (a stale one fails).
if (fs.existsSync(path.join(KIT, 'areas'))) {
  const lib = await import('./areas-lib.mjs');
  const stale = fs.existsSync(path.join(KIT, 'catalog.md')) ? fs.readFileSync(path.join(KIT, 'catalog.md'), 'utf8').replace(/\r\n/g, '\n') : '';
  if (stale !== lib.generateCatalog(KIT)) missing.push('catalog.md is stale: run `npm run catalog` and commit it (it is generated from areas/*.md)');
  const exists = (token, at) => {
    if (/[\\/]/.test(token) || /\.(ts|mjs|js|json|md)$/.test(token)) {
      if (!fs.existsSync(path.join(KIT, token))) missing.push(`${at}: ${token} (no such path)`);
    } else {
      const parts = token.replace(/\(.*\)$/, '').split('.');
      const name = parts.pop();
      if (/^[A-Za-z_$][\w$]*$/.test(name) && !defines(name, parts.length > 0)) missing.push(`${at}: ${token} (not defined in ${CODE_DIRS.join(', ')})`);
    }
  };
  for (const { tag, area } of lib.readAreas(KIT)) {
    const at = `areas/${tag}.md`;
    for (const e of lib.entriesOf(area, 'Regression specs')) for (const p of lib.specPaths(e)) exists(p, at);
    for (const heading of ['Page objects', 'Recipes']) for (const e of lib.entriesOf(area, heading)) for (const t of lib.ticks(e.text)) exists(t, at);
    for (const e of lib.entriesOf(area, 'Catalog row')) {
      const header = area.sections['catalog row'].header ?? [];
      lib.tableCells(e.raw).forEach((cell, col) => {
        if (CHECKED.test(header[col] ?? '')) for (const t of lib.ticks(cell)) exists(t, at);
      });
    }
  }
}

// 3. Specs keep the kit's rules (field kit eval, 2026-12-02; plan 071): no index locator (it breaks when a row is added); no fixed
//    sleep, network idle or snapshot ref; no
//    identity registered inside a spec (the setup and other runs cannot see it); no `asIdentity` of a name
//    identities.ts lacks.
const walk = (dir, test) => (fs.existsSync(dir) ? fs.readdirSync(dir, { recursive: true }).filter(test).map((f) => path.join(dir, f)) : []);
const rel = (file) => path.relative(KIT, file);
const inTickets = (file) => !path.relative(path.join(KIT, 'specs', 'tickets'), file).startsWith('..');
const known = fs.existsSync(path.join(KIT, 'identities.ts'))
  ? new Set([...fs.readFileSync(path.join(KIT, 'identities.ts'), 'utf8').matchAll(/name: '([^']+)'/g)].map((m) => m[1]))
  : new Set();
const broken = [];
// Plan 104 S2: a ticket spec (specs/tickets/) is a run's own, often older than this check: its rule breaks are printed as harvest
// items and never fail the check, so a harvest is not held by errors it did not make. The kept shelf (specs/regression/) still fails.
const reported = [];
for (const file of walk(path.join(KIT, 'specs'), (f) => /\.spec\.ts$/.test(f))) {
  const out = inTickets(file) ? reported : broken;
  for (const [i, line] of fs.readFileSync(file, 'utf8').split(/\r?\n/).entries()) {
    const at = `${rel(file)}:${i + 1}`;
    const broken = out;
    if (/\.nth\(/.test(line)) broken.push(`${at}: index locator (.nth): locate by role, label or the row's own text`);
    // Plan 071: what a spec written from a live exploration must not carry over.
    // A fixed-time wait of a run's own spec (specs/tickets/) is printed in step 5 for the harvest; one of the kept shelf fails.
    if (/waitForTimeout\(/.test(line) && !inTickets(file)) broken.push(`${at}: fixed sleep (waitForTimeout): wait on the element or the response the step needs`);
    if (/networkidle/.test(line)) broken.push(`${at}: network idle: wait on the element that comes with the data, or on its response`);
    if (/aria-ref=|getByRef\(/.test(line)) broken.push(`${at}: element ref from a snapshot: refs change on every load; use the printed role locator`);
    if (/IDENTITIES\.(push|unshift|splice)\(/.test(line)) broken.push(`${at}: registers an identity in a spec: add it to identities.ts from environment.md`);
    for (const [, name] of line.matchAll(/asIdentity\(\s*'([^']+)'/g)) {
      if (!known.has(name)) broken.push(`${at}: unknown identity "${name}": add it to identities.ts from environment.md`);
    }
  }
}
// 4. No placeholder of the template left in what a run reads: `{project}`, or `{a ...}`, `{the ...}`, `{one ...}`.
const docs = [...['README.md', 'catalog.md'].map((f) => path.join(KIT, f)).filter((f) => fs.existsSync(f)), ...walk(path.join(KIT, 'docs'), (f) => f.endsWith('.md')), ...walk(path.join(KIT, 'areas'), (f) => f.endsWith('.md'))];
for (const file of docs) {
  for (const [i, line] of fs.readFileSync(file, 'utf8').split(/\r?\n/).entries()) {
    for (const [ph] of line.matchAll(/\{(?:project|(?:a|an|the|one) [^{}\n]+)\}/g)) broken.push(`${rel(file)}:${i + 1}: template placeholder ${ph}`);
  }
}

// A fixed-time wait in a helper of the kept shelf (page objects, support, api, capabilities, fixtures) fails like one in a kept spec.
for (const dir of ['pages', 'support', 'api', 'capabilities', 'fixtures', 'setup']) {
  for (const file of walk(path.join(KIT, dir), (f) => /\.ts$/.test(f))) {
    for (const [i, line] of fs.readFileSync(file, 'utf8').split(/\r?\n/).entries()) {
      if (/waitForTimeout\(/.test(line)) broken.push(`${rel(file)}:${i + 1}: fixed sleep (waitForTimeout) in a helper of the kept shelf: wait on the element or the response the step needs`);
    }
  }
}

// 5. Harvest items, printed and never a failure (plan 075 slice 9): what the Kit retro lists for the next harvest. A spec
//    that imports a helper of another ticket folder, a fixed-time wait a helper or a spec under specs/tickets/ carries (one in
//    a spec of the kept shelf fails above), and a ticket folder git does not track yet.
const tickets = path.join(KIT, 'specs', 'tickets');
for (const file of walk(path.join(KIT, 'specs'), (f) => /\.ts$/.test(f))) {
  const own = path.relative(tickets, file).split(path.sep)[0];
  const isSpec = /\.spec\.ts$/.test(file);
  for (const [i, line] of fs.readFileSync(file, 'utf8').split(/\r?\n/).entries()) {
    const at = `${rel(file)}:${i + 1}`;
    for (const [, spec] of line.matchAll(/(?:from|import|require\()\s*\(?\s*['"](\.[^'"]+)['"]/g)) {
      const target = path.relative(tickets, path.resolve(path.dirname(file), spec)).split(path.sep);
      if (target[0] !== '..' && target[0] !== own && !own.startsWith('..')) console.log(`harvest: ${at}: imports another ticket folder (${target[0]}): move the helper to pages/, support/ or api/`);
    }
    // A helper of the kept shelf (outside specs/tickets/) fails like a kept spec; one under specs/tickets/ is printed.
    if (!isSpec && !inTickets(file) && /waitForTimeout\(/.test(line)) broken.push(`${at}: fixed sleep (waitForTimeout) in a helper of the kept shelf: wait on the element or the response the step needs`);
    else if (/\bsetTimeout\(/.test(line) || (/waitForTimeout\(/.test(line) && (!isSpec || inTickets(file)))) console.log(`harvest: ${at}: fixed-time wait: wait on the element or the response the step needs`);
  }
}
const untracked = spawnSync('git', ['-C', KIT, 'ls-files', '--others', '--exclude-standard', '--', 'specs/tickets'], { encoding: 'utf8', windowsHide: true });
for (const dir of new Set((untracked.stdout ?? '').split(/\r?\n/).filter(Boolean).map((f) => f.split('/').slice(0, 3).join('/')))) console.log(`harvest: ${dir}: ticket folder not tracked in the kit's git yet`);

if (missing.length) console.error(`catalog names ${missing.length} thing(s) the kit does not have:\n${missing.join('\n')}`);
for (const r of reported) console.log(`harvest: ${r} (a ticket spec: reported, never a failure)`);
if (broken.length) console.error(`${broken.length} rule(s) broken in specs or docs:\n${broken.join('\n')}`);
if (missing.length || broken.length) process.exit(1);
console.log('catalog: every named spec, helper and page object exists; specs and docs keep the kit rules');
