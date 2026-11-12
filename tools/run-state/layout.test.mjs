// Offline tests for tools/run-state/layout.mjs (plan 012 slice 4): the run folder layout of RUN-ART-01..12.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CORE_FILES, ROLE_DIRS, ROLE_FILES, WORK_DIR, LAYOUT_VERSION, CLOSED, isLayout, sheetPath, layoutErrors, missingCore } from './layout.mjs';
import { CLOSED as LEDGER_CLOSED } from './ledger.mjs';

test('the closed statuses are one list, kept in layout.mjs and re-exported by ledger.mjs (R-SSOT-01)', { timeout: 10_000 }, () => {
  assert.deepEqual(CLOSED, ['done', 'partial', 'abandoned']);
  assert.equal(LEDGER_CLOSED, CLOSED);
});

const T = { timeout: 20000 };
const PRD = path.resolve(import.meta.dirname, '..', '..', 'docs', 'prd', '_shared', 'run-artifacts.md');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const runDir = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-layout-')); made.push(d); return d; };
const touch = (run, rel, text = 'x') => { const p = path.join(run, ...rel.split('/')); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); };

/** The Layout block of the PRD page: each line's names and its tier word (core, role, agent-scoped). */
function prdLayout() {
  const text = fs.readFileSync(PRD, 'utf8');
  const block = text.split('## Layout')[1].split('```')[1];
  const rows = [];
  for (const line of block.split('\n').slice(2)) { // skip the fence's info line and `<run>/`
    const m = line.match(/^\s+(.*?)\s{2,}(core|role|agent-scoped):/);
    if (m) rows.push({ tier: m[2], names: m[1].split(/[\s,]+/).filter(Boolean) });
  }
  return rows;
}

test('the constants match the Layout block of docs/prd/_shared/run-artifacts.md (RUN-ART-12)', T, () => {
  const rows = prdLayout();
  assert.ok(rows.length >= 8, 'the Layout block was parsed');
  const core = rows.filter((r) => r.tier === 'core').flatMap((r) => r.names);
  assert.deepEqual([...core].sort(), [...CORE_FILES].sort());
  const files = new Set(); const dirs = new Set();
  for (const n of rows.filter((r) => r.tier !== 'core').flatMap((r) => r.names)) {
    const seg = n.split('/')[0];
    if (n.includes('/')) dirs.add(seg); else files.add(n);
  }
  assert.deepEqual([...dirs].sort(), [...ROLE_DIRS, WORK_DIR].sort());
  assert.deepEqual([...files].sort(), [...ROLE_FILES].sort());
});

test('isLayout reads the marker; sheetPath maps a kind and gives none for an exception stop', T, () => {
  assert.equal(LAYOUT_VERSION, 2);
  assert.equal(isLayout({ layout: 2 }), true);
  assert.equal(isLayout({ layout: '2' }), true);
  assert.equal(isLayout({}), false);
  assert.equal(isLayout(undefined), false);
  assert.equal(sheetPath('go-ahead'), 'sheets/go-ahead.md');
  assert.equal(sheetPath('X-INFO'), null);
  assert.equal(sheetPath('../x'), undefined, 'a kind that leaves sheets/ is no kind');
});

test('a layout run accepts core and role entries and work/, and names any other root entry (RUN-ART-01)', T, () => {
  const run = runDir();
  for (const f of ['state.yaml', 'ledger.jsonl', 'intake.md', 'approved-files.txt', 'sheets/go-ahead.md', 'work/plan.md', 'evidence/G1.md', '.DS_Store']) touch(run, f);
  assert.deepEqual(layoutErrors(run, { layout: 2 }, []), []);
  touch(run, 'plan.md');
  touch(run, 'diagnosis/hypotheses.md');
  const errs = layoutErrors(run, { layout: 2 }, []).join('\n');
  assert.match(errs, /plan\.md: not a core file or role entry; move it under work\/ \(RUN-ART-01\)/);
  assert.match(errs, /diagnosis\/: not a core file or role entry/);
  assert.deepEqual(layoutErrors(run, {}, []), [], 'a run without the marker is pre-contract: not checked');
});

test('a waiting gate names its sheet, whose file exists unless it is an exception stop (RUN-ART-04)', T, () => {
  const run = runDir();
  const gate = (o) => ({ kind: 'gate', line: 3, id: 'G2', result: 'waiting', evidence: 'E-S15', ...o });
  assert.match(layoutErrors(run, { layout: 2 }, [gate({})]).join('\n'), /ledger\.jsonl:3: gate G2 waits with no sheet/);
  assert.match(layoutErrors(run, { layout: 2 }, [gate({ sheet: 'go-ahead' })]).join('\n'), /gate G2 waits on sheet go-ahead, but sheets\/go-ahead\.md does not exist/);
  touch(run, 'sheets/go-ahead.md');
  assert.deepEqual(layoutErrors(run, { layout: 2 }, [gate({ sheet: 'go-ahead' })]), []);
  assert.deepEqual(layoutErrors(run, { layout: 2 }, [gate({ id: 'S12', sheet: 'X-INFO' })]), []);
  assert.deepEqual(layoutErrors(run, { layout: 2 }, [gate({ result: 'pass' })]), [], 'only a waiting line needs a sheet');
  assert.deepEqual(layoutErrors(run, {}, [gate({})]), [], 'pre-contract run');
});

test('a side_effect body is a file under ship/ (RUN-ART-05)', T, () => {
  const run = runDir();
  const se = (body) => ({ kind: 'side_effect', line: 4, action: 'pr', target: 'fe@b', host_id: '1', body });
  assert.match(layoutErrors(run, { layout: 2 }, [se('sheets/ship.md')]).join('\n'), /ledger\.jsonl:4: side_effect body sheets\/ship\.md is not under ship\//);
  assert.match(layoutErrors(run, { layout: 2 }, [se('ship/pr-fe.md')]).join('\n'), /side_effect body ship\/pr-fe\.md does not exist/);
  touch(run, 'ship/pr-fe.md');
  assert.deepEqual(layoutErrors(run, { layout: 2 }, [se('ship/pr-fe.md')]), []);
  assert.deepEqual(layoutErrors(run, { layout: 2 }, [{ kind: 'side_effect', line: 5, action: 'push', target: 'fe@b@abc', host_id: 'x' }]), [], 'body is optional');
});

test('a sheet or a body must be a non-empty file, never a folder (review 012-r1 finding 6)', T, () => {
  const run = runDir();
  touch(run, 'sheets/go-ahead.md', '');
  fs.mkdirSync(path.join(run, 'ship'), { recursive: true });
  const errs = layoutErrors(run, { layout: 2 }, [
    { kind: 'gate', line: 1, id: 'G2', result: 'waiting', evidence: 'E-S15', sheet: 'go-ahead' },
    { kind: 'side_effect', line: 2, action: 'pr', target: 'fe@b', host_id: '1', body: 'ship/' },
  ]).join('\n');
  assert.match(errs, /gate G2 waits on sheet go-ahead, but sheets\/go-ahead\.md does not exist or is empty/);
  assert.match(errs, /side_effect body ship\/ does not exist or is empty/);
});

test('the shared state.yaml template writes the layout marker this module checks (review 012-r1 finding 8)', T, () => {
  const tmpl = fs.readFileSync(path.resolve(import.meta.dirname, '..', '..', 'playbooks', '_shared', 'state.yaml'), 'utf8');
  const m = tmpl.match(/^layout:\s*(\d+)/m);
  assert.ok(m, 'the template has a layout: line');
  assert.equal(Number(m[1]), LAYOUT_VERSION);
});

test('a closed layout run that lacks a core file is a layout error; an open one is not (plan 050)', T, () => {
  const run = runDir();
  for (const f of ['state.yaml', 'ledger.jsonl', 'intake.md', 'report.md']) touch(run, f);
  assert.deepEqual(layoutErrors(run, { layout: 2, status: 'active' }, []), []);
  assert.deepEqual(layoutErrors(run, { layout: 2, status: 'done' }, []), ['final-message.md: a closed run holds every core file; write it before setting the status (RUN-ART-02)']);
  assert.deepEqual(layoutErrors(run, { status: 'done' }, []), [], 'a pre-contract run is not held to it');
});

test('missingCore lists the core files a run lacks (RUN-ART-02)', T, () => {
  const run = runDir();
  touch(run, 'state.yaml'); touch(run, 'ledger.jsonl'); touch(run, 'report.md');
  assert.deepEqual(missingCore(run), ['intake.md', 'final-message.md']);
});
