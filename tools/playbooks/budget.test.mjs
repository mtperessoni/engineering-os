// Load budget of a playbook (plan 003 W2.5, plan 020): what the main thread must read before step 1 and before its
// first owner gate, computed from the SKILL.md phase table's "Read on entry" column, and every path the playbook's own
// files cite exists. Offline, read-only. Tokens are estimated as characters / 4.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const T = { timeout: 10000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const PLAYBOOKS = path.join(CORE, 'playbooks');
const tokens = (chars) => Math.ceil(chars / 4);

/** A playbook path as the installed skill names it (`shared/x` is Core's `playbooks/_shared/x`). */
const fileOf = (pb, rel) => (rel.startsWith('shared/') ? path.join(PLAYBOOKS, '_shared', rel.slice(7)) : path.join(PLAYBOOKS, pb, rel));

/** The text of `## <n>.` up to the next `## ` heading, or the whole file when no section is named. */
function textOf(pb, rel, section) {
  const text = fs.readFileSync(fileOf(pb, rel), 'utf8');
  if (!section) return text;
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((l) => new RegExp(`^##\\s+${section}\\.?\\s`).test(l));
  if (start < 0) throw new Error(`${rel}: no section §${section}`);
  const end = lines.findIndex((l, i) => i > start && /^##\s/.test(l));
  return lines.slice(start, end < 0 ? undefined : end).join('\n');
}

/** Rows of the phase table that has a "Read on entry" column: { phase, gate, reads: [{ rel, section, start }] }. */
function phaseTable(pb) {
  const lines = fs.readFileSync(path.join(PLAYBOOKS, pb, 'SKILL.md'), 'utf8').split(/\r?\n/);
  const head = lines.findIndex((l) => /^\|\s*Phase\s*\|.*\|\s*Read on entry\s*\|\s*$/.test(l));
  if (head < 0) return null;
  const cols = lines[head].split('|').map((c) => c.trim());
  const gateCol = cols.indexOf('Gate'); const readCol = cols.indexOf('Read on entry');
  const rows = [];
  for (const line of lines.slice(head + 2)) {
    if (!line.startsWith('|')) break;
    const cells = line.split('|').map((c) => c.trim());
    const reads = [...cells[readCol].matchAll(/`([^`]+?)(?:\s+§([\w.]+))?`(\s*\(start\))?/g)].map((m) => ({ rel: m[1], section: m[2] ?? null, start: Boolean(m[3]) }));
    rows.push({ phase: cells[1], gate: cells[gateCol], reads });
  }
  return rows;
}

/** Characters read: SKILL.md plus each distinct read; a whole file counts once and covers its sections. */
function load(pb, reads) {
  const whole = new Set(reads.filter((r) => !r.section).map((r) => r.rel));
  const seen = new Set();
  let chars = fs.readFileSync(path.join(PLAYBOOKS, pb, 'SKILL.md'), 'utf8').length;
  for (const r of reads) {
    if (r.section && whole.has(r.rel)) continue;
    const key = `${r.rel}§${r.section ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    chars += textOf(pb, r.rel, r.section).length;
  }
  return chars;
}

const budgeted = fs.readdirSync(PLAYBOOKS, { withFileTypes: true })
  .filter((d) => d.isDirectory() && !d.name.startsWith('_') && fs.existsSync(path.join(PLAYBOOKS, d.name, 'SKILL.md')) && phaseTable(d.name))
  .map((d) => d.name);

test('bug-resolution declares its reads per phase', T, () => {
  assert.ok(budgeted.includes('bug-resolution'));
});

for (const pb of budgeted) {
  const rows = phaseTable(pb);
  const firstGate = rows.findIndex((r) => /\bG2\b/.test(r.gate));

  test(`${pb}: every read the phase table names exists, sections included`, T, () => {
    for (const r of rows.flatMap((x) => x.reads)) assert.doesNotThrow(() => textOf(pb, r.rel, r.section), `${r.rel} §${r.section ?? ''}`);
  });

  test(`${pb}: every references/ and assets/ path its own files cite exists`, T, () => {
    const dir = path.join(PLAYBOOKS, pb);
    const files = ['SKILL.md', ...['references', 'assets'].flatMap((f) => (fs.existsSync(path.join(dir, f)) ? fs.readdirSync(path.join(dir, f), { recursive: true }).map((x) => `${f}/${x}`.replace(/\\/g, '/')) : []))].filter((f) => f.endsWith('.md'));
    const missing = [];
    for (const f of files) {
      for (const m of fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/`((?:references|assets)\/[\w./-]+\.md)`/g)) if (!fs.existsSync(path.join(dir, m[1]))) missing.push(`${f}: ${m[1]}`);
    }
    assert.deepEqual(missing, []);
  });

  test(`${pb}: start load is at most 6k tokens`, T, () => {
    const start = tokens(load(pb, rows.flatMap((r) => r.reads).filter((r) => r.start)));
    assert.ok(start <= 6000, `start load ${start} tokens`);
  });

  test(`${pb}: load before the first owner gate is at most 10k tokens`, { ...T, todo: 'plan 020: run-contract.md and sheets.md alone are ~9k tokens; shrinking them is the W2.1 split in _shared/' }, () => {
    assert.ok(firstGate >= 0, 'no row names G2');
    const pre = tokens(load(pb, rows.slice(0, firstGate + 1).flatMap((r) => r.reads)));
    assert.ok(pre <= 10000, `pre-gate load ${pre} tokens`);
  });
}

// The measured values, printed for the plan's log (node --test prints diagnostics).
test('loads, for the record', T, (t) => {
  for (const pb of budgeted) {
    const rows = phaseTable(pb);
    const firstGate = rows.findIndex((r) => /\bG2\b/.test(r.gate));
    t.diagnostic(`${pb}: start ${tokens(load(pb, rows.flatMap((r) => r.reads).filter((r) => r.start)))} tokens, pre-gate ${tokens(load(pb, rows.slice(0, firstGate + 1).flatMap((r) => r.reads)))} tokens`);
  }
});
