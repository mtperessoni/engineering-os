// Slice 0.3: checks that every non-blank line of the owner's global instructions maps to exactly one
// rule ID or a drop reason in the mapping table. Node, no dependencies. Exit 0 only at 100 %.
//   node map-check.mjs [--instructions <file>] [--table <md>] [--rules <dir>]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ID = /^R-[A-Z]+-\d{2}$/;
const DROP = /^drop: \S.{5,}$/;
const strip = (s) => s.replace(/^(- |## )/, '').trim();

export function ruleIds(texts) {
  const ids = new Set();
  for (const text of texts) {
    for (const line of text.split(/\r?\n/)) {
      const m = /^(R-[A-Z]+-\d{2}): \S/.exec(line);
      if (m) ids.add(m[1]);
    }
  }
  return ids;
}

export function parseTable(md) {
  const rows = [];
  for (const raw of md.split(/\r?\n/)) {
    if (!raw.startsWith('|')) continue;
    const cells = raw.split('|').slice(1, -1).map((c) => c.trim());
    if (!/^\d+$/.test(cells[0] ?? '')) continue;
    rows.push({ line: Number(cells[0]), starts: cells[1] ?? '', maps: cells[2] ?? '' });
  }
  return rows;
}

export function check({ instructions, table, ids }) {
  const errors = [];
  const lines = instructions.split(/\r?\n/);
  const need = new Map();
  lines.forEach((l, i) => { if (l.trim() !== '') need.set(i + 1, l); });
  const rows = parseTable(table);
  const seen = new Map();
  for (const r of rows) {
    if (seen.has(r.line)) { errors.push(`line ${r.line}: mapped more than once`); continue; }
    seen.set(r.line, r);
  }
  let mapped = 0;
  for (const [n, text] of need) {
    const r = seen.get(n);
    if (!r) { errors.push(`line ${n}: not in the table`); continue; }
    const key = strip(text);
    if (r.starts.length < Math.min(12, key.length) || !key.startsWith(strip(r.starts))) {
      errors.push(`line ${n}: "starts with" cell does not match the line (table out of date?)`); continue;
    }
    if (ID.test(r.maps)) {
      if (!ids.has(r.maps)) { errors.push(`line ${n}: ${r.maps} is not a rule in rules/`); continue; }
    } else if (!DROP.test(r.maps)) {
      errors.push(`line ${n}: maps to "${r.maps}", expected one rule ID or "drop: <reason>"`); continue;
    }
    mapped++;
  }
  for (const n of seen.keys()) if (!need.has(n)) errors.push(`line ${n}: in the table but blank or past the end of the file`);
  const total = need.size;
  return { total, mapped, pct: total ? (100 * mapped) / total : 0, errors };
}

function main() {
  const a = process.argv.slice(2);
  const opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
  const root = path.resolve(import.meta.dirname, '../..');
  const instr = opt('--instructions', path.join(os.homedir(), '.claude', 'CLAUDE.md'));
  const table = opt('--table', path.join(root, 'changes/001-phase-0/c0-0.3-rule-pack.md'));
  const dir = opt('--rules', path.join(root, 'rules'));
  const ids = ruleIds(['core.md', 'delivery.md'].map((f) => fs.readFileSync(path.join(dir, f), 'utf8')));
  const r = check({ instructions: fs.readFileSync(instr, 'utf8'), table: fs.readFileSync(table, 'utf8'), ids });
  for (const e of r.errors) console.error(e);
  console.log(`map-check: ${r.mapped}/${r.total} lines mapped (${r.pct.toFixed(1)} %), ${ids.size} rule IDs`);
  process.exit(r.pct === 100 && r.errors.length === 0 ? 0 : 1);
}
if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) main();
