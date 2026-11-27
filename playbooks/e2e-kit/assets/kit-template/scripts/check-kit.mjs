#!/usr/bin/env node
// `npm run check`'s second half (after tsc). Two things, Node only, no dependencies:
// 1. Which capabilities the project adapted: every section of adapter/index.ts left `notAdapted('<capability>')` is
//    listed, so a run knows before its first spec which capability will throw (plan 068). Printed, never a failure.
// 2. catalog.md names only what the kit has: every path in a table's "Regression specs" column exists, and every
//    helper, page object or fixture named in a "Page objects", "Helper" or "Fixture" column is defined in the kit's
//    code. A catalog that names a helper the kit lacks sends a run looking for it (plan 067 eval).
//   node scripts/check-kit.mjs        exit 0 when every catalog name resolves, 1 with the list of missing ones
import fs from 'node:fs';
import path from 'node:path';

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

if (missing.length) {
  console.error(`catalog names ${missing.length} thing(s) the kit does not have:\n${missing.join('\n')}`);
  process.exit(1);
}
console.log('catalog: every named spec, helper and page object exists');
