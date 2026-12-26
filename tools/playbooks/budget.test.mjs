// Progressive disclosure of a playbook (plan 003 W2.5, plan 020, plan 059, plan 085): every skill declares what it reads, per phase
// in its SKILL.md phase table ("Read on entry") or in its Know-how lines, every reference says when to read it, and every path its own files cite
// exists. The loads (before step 1, before the first owner gate) are reported against the targets of
// docs/architecture/context-loading.md §1, never failed on: a skill over a target splits into references, it never cuts an
// instruction to fit (plan 059). Offline, read-only. Tokens are estimated as characters / 4.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { audit } from '../doc-audit/check.mjs';
import { sectionOf, knowHowRows } from './phase.mjs';
import { startLoadOf } from './start-load.mjs';

const T = { timeout: 10000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const PLAYBOOKS = path.join(CORE, 'playbooks');
const tokens = (chars) => Math.ceil(chars / 4);

/** A playbook path as the installed skill names it (`shared/x` is Core's `playbooks/_shared/x`). */
const fileOf = (pb, rel) => (rel.startsWith('shared/') ? path.join(PLAYBOOKS, '_shared', rel.slice(7)) : path.join(PLAYBOOKS, pb, rel));

/** The text of one part (a number, a heading name or `intro`, as tools/playbooks/phase.mjs prints it), or the whole file. */
function textOf(pb, rel, section) {
  return sectionOf(fs.readFileSync(fileOf(pb, rel), 'utf8'), section, rel);
}

/** Rows of the phase table that has a "Read on entry" column, else the one row of the Know-how lines (plan 085, the target
 *  shape): { phase, gate, reads: [{ rel, section, start }] }; null when the skill declares neither. */
function phaseTable(pb) {
  const lines = fs.readFileSync(path.join(PLAYBOOKS, pb, 'SKILL.md'), 'utf8').split(/\r?\n/);
  const head = lines.findIndex((l) => /^\|\s*Phase\s*\|.*\|\s*Read on entry\s*\|\s*$/.test(l));
  // A Know-how section that names no read (product-html: its renderer holds everything) declares that it reads nothing.
  if (head < 0) return knowHowRows(lines.join('\n'))?.map((r) => ({ phase: r.id, gate: '', reads: r.reads.map((x) => ({ rel: x.rel, section: x.section, start: false })) })) ?? (lines.some((l) => /^## Know-how\s*$/.test(l)) ? [{ phase: 'know-how', gate: '', reads: [] }] : null);
  const cols = lines[head].split('|').map((c) => c.trim());
  const gateCol = cols.indexOf('Gate'); const readCol = cols.indexOf('Read on entry');
  const rows = [];
  for (const line of lines.slice(head + 2)) {
    if (!line.startsWith('|')) break;
    const cells = line.split('|').map((c) => c.trim());
    const reads = [...cells[readCol].matchAll(/`([^`]+?)(?:\s+§([^`]+?))?`(\s*\(start\))?/g)].map((m) => ({ rel: m[1], section: m[2] ?? null, start: Boolean(m[3]) }));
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
// Targets, not limits: the S0 load of context-loading §1, and the load before the first owner gate (plan 020).
const TARGET = { start: 6000, preGate: 10000 };
/** The rows read before the first owner gate; a light skill with no such gate reads all of them. The Know-how row (plan 085) is
 *  conditional by its lines ("Read X when ..."), so it is not in this one; the reads of it that name a start are in the start
 *  load, which tools/playbooks/start-load.mjs measures (plan 086 S2). */
const preGateRows = (rows) => { const own = rows.filter((r) => r.phase !== 'know-how'); const i = own.findIndex((r) => FIRST_GATE.test(r.gate)); return i < 0 ? own : own.slice(0, i + 1); };

// Debt: a skill that does not declare its reads per phase yet, with a ceiling in bytes so it cannot grow unnoticed. Empty
// since plan 034; a new skill declares its reads from its first version. See docs/standards/playbook-authoring/efficiency.md.
const DEBT = {};

/** Why a skill breaks the load rule: it declares its reads, or it is on the debt list and under its ceiling. */
function loadProblem(name, { declaresReads, bytes }, debt = DEBT) {
  if (declaresReads) return null;
  if (!Object.hasOwn(debt, name)) return `${name}: no "Read on entry" table or Know-how reads in SKILL.md, and not on the debt list`;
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

test('the Know-how reads are conditional: in neither the start load nor the pre-gate load', T, () => {
  const know = [{ phase: 'know-how', gate: '', reads: [{ rel: 'shared/a.md', section: null, start: false }] }];
  assert.deepEqual(preGateRows(know), []);
  const mixed = [{ phase: 'S0', gate: 'G2', reads: [] }, ...know];
  assert.deepEqual(preGateRows(mixed).map((r) => r.phase), ['S0']);
  assert.ok(know.flatMap((r) => r.reads).every((r) => !r.start));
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

test('every skill declares its reads (a phase table or Know-how lines), and the debt list is empty', T, () => {
  assert.deepEqual(Object.keys(DEBT), []);
  assert.deepEqual(allSkills.filter((name) => !budgeted.includes(name)), []);
});

// Plan 059: progressive disclosure is held by structure, on the real tree: a pointer to a missing file and an orphan file
// are errors of tools/doc-audit/check.mjs. A missing "Read when" line is wording and only warns (plan 076 slice 6).
test('every skill discloses progressively: each pointer has its file and each file a pointer', T, () => {
  const findings = audit({ root: CORE, inputs: ['playbooks'], terms: false }).findings.filter((f) => ['read-when', 'pointer'].includes(f.check));
  assert.deepEqual(findings.filter((f) => f.severity === 'error').map((f) => `${f.file}:${f.line} ${f.check}: ${f.message}`), []);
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

}

// The measured loads against their targets, printed for the plan's log (node --test prints diagnostics); never a failure. The
// start load is the meter of tools/playbooks/start-load.mjs (plan 086 S2), the one tools/doc-audit/check.mjs reports as `s0-load`:
// words, with the bytes/4 token estimate beside them, for the start reads (SKILL.md and the Know-how reads that name a start) and,
// apart, the reads a tool or step triggers (tools/playbooks/start-reads.json).
test('loads, for the record', T, (t) => {
  const mark = (n, target) => `${n} tokens${n > target ? ` (over the ${target} target: split into references)` : ''}`;
  const figure = (x) => `${x.words.toLocaleString('en-US')} words (estimate ${x.tokens.toLocaleString('en-US')} tokens)`;
  for (const pb of budgeted) {
    const rows = phaseTable(pb);
    const sl = startLoadOf(pb, CORE, rows.flatMap((r) => r.reads).filter((r) => r.start).map((r) => ({ rel: r.rel, section: r.section })));
    const over = sl.start.tokens > TARGET.start ? ` (over the ${TARGET.start}-token target: split into references)` : '';
    t.diagnostic(`${pb}: start ${figure(sl.start)}${over}, triggered reads ${sl.triggered ? figure(sl.triggered) : 'none listed'}, pre-gate ${mark(tokens(load(pb, preGateRows(rows).flatMap((r) => r.reads))), TARGET.preGate)}`);
  }
  for (const f of ['delivery-contract.md', 'review-contract.md']) t.diagnostic(`${f}: ${fs.statSync(path.join(PLAYBOOKS, '_shared', f)).size} bytes`);
});
