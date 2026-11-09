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

const FIRST_GATE = /\b(G2|G1\.9|G-ASK|G3\.1)\b/;
// Over the 10k before the first gate, on the contract's weight alone (plan 020, the W2.1 split in _shared/); pr-review and
// doc-audit also reach their first gate only with the whole review or audit written.
const OVER_PRE_GATE = new Set(['bug-resolution', 'ticket-tester', 'pr-review', 'doc-audit']);
/** The rows read before the first owner gate; a light skill with no such gate reads all of them. */
const preGateRows = (rows) => { const i = rows.findIndex((r) => FIRST_GATE.test(r.gate)); return i < 0 ? rows : rows.slice(0, i + 1); };

// Debt: a skill that does not declare its reads per phase yet, with a ceiling in bytes so it cannot grow unnoticed. Empty
// since plan 034; a new skill declares its reads from its first version. See docs/standards/playbook-authoring/efficiency.md.
const DEBT = {};

/** Why a skill breaks the load rule: it declares its reads, or it is on the debt list and under its ceiling. */
function loadProblem(name, { declaresReads, bytes }, debt = DEBT) {
  if (declaresReads) return null;
  if (!Object.hasOwn(debt, name)) return `${name}: no "Read on entry" table in SKILL.md, and not on the debt list`;
  return bytes > debt[name] ? `${name}: ${bytes} bytes, over its ceiling of ${debt[name]}` : null;
}

const allSkills = fs.readdirSync(PLAYBOOKS, { withFileTypes: true })
  .filter((d) => d.isDirectory() && !d.name.startsWith('_') && fs.existsSync(path.join(PLAYBOOKS, d.name, 'SKILL.md')))
  .map((d) => d.name);

test('a skill with no declared reads fails, and a debt ceiling holds', T, () => {
  assert.match(loadProblem('new-skill', { declaresReads: false, bytes: 100 }), /not on the debt list/);
  assert.match(loadProblem('old', { declaresReads: false, bytes: 200 }, { old: 100 }), /over its ceiling/);
  assert.equal(loadProblem('old', { declaresReads: false, bytes: 100 }, { old: 100 }), null);
  assert.equal(loadProblem('new-skill', { declaresReads: true, bytes: 900000 }), null);
});

test('every skill under playbooks/ declares its reads or stays under its debt ceiling', T, () => {
  const problems = allSkills.map((name) => loadProblem(name, { declaresReads: Boolean(phaseTable(name)), bytes: Buffer.byteLength(fs.readFileSync(path.join(PLAYBOOKS, name, 'SKILL.md'))) })).filter(Boolean);
  assert.deepEqual(problems, []);
});

test('the debt list names only skills that still owe it', T, () => {
  for (const name of Object.keys(DEBT)) {
    assert.ok(allSkills.includes(name), `${name}: no such skill`);
    assert.equal(phaseTable(name), null, `${name} now declares its reads: take it off the list`);
  }
});

test('every skill declares its reads per phase, and the debt list is empty', T, () => {
  assert.deepEqual(Object.keys(DEBT), []);
  assert.deepEqual(allSkills.filter((name) => !budgeted.includes(name)), []);
});

test('the run contract carries the run-record rules every playbook inherits', T, () => {
  const contract = fs.readFileSync(path.join(PLAYBOOKS, '_shared', 'run-contract.md'), 'utf8');
  for (const part of [/### 4b\. Run records/, /--batch/, /Monitor/, /rev-parse/]) assert.match(contract, part);
});

// Every run reads the contract whole. It grew 20 % in one day of audits while tokens per bug did not fall (plan 036): a
// new rule brings a measured gain and takes room from another (EFF-29). Lower this ceiling when the contract shrinks.
const CONTRACT_CEILING = 35_744;
test('the run contract stays under its ceiling in bytes', T, () => {
  const bytes = fs.statSync(path.join(PLAYBOOKS, '_shared', 'run-contract.md')).size;
  assert.ok(bytes <= CONTRACT_CEILING, `run-contract.md is ${bytes} bytes, over its ceiling of ${CONTRACT_CEILING}: take a rule out or measure the one you add (EFF-29)`);
});

for (const pb of budgeted) {
  const rows = phaseTable(pb);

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

  test(`${pb}: load before the first owner gate is at most 10k tokens`, { ...T, todo: OVER_PRE_GATE.has(pb) ? 'plan 020: run-contract.md alone is ~8k tokens' : undefined }, () => {
    const pre = tokens(load(pb, preGateRows(rows).flatMap((r) => r.reads)));
    assert.ok(pre <= 10000, `pre-gate load ${pre} tokens`);
  });
}

// The measured values, printed for the plan's log (node --test prints diagnostics).
test('loads, for the record', T, (t) => {
  for (const pb of budgeted) {
    const rows = phaseTable(pb);
    t.diagnostic(`${pb}: start ${tokens(load(pb, rows.flatMap((r) => r.reads).filter((r) => r.start)))} tokens, pre-gate ${tokens(load(pb, preGateRows(rows).flatMap((r) => r.reads)))} tokens`);
  }
});
