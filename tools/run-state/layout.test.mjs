// Offline tests for tools/run-state/layout.mjs (plan 012 slice 4): the run folder layout of the run contract §4.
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
// The Layout bullet of contract §4e lives in run-records.md (plan 085 S2a).
const CONTRACT = path.resolve(import.meta.dirname, '..', '..', 'playbooks', '_shared', 'run-records.md');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const runDir = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-layout-')); made.push(d); return d; };
const touch = (run, rel, text = 'x') => { const p = path.join(run, ...rel.split('/')); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); };

/** The Layout bullet of the run contract §4: the core files, the role entries (a folder ends with "/") and the work folder. */
function contractLayout() {
  const line = fs.readFileSync(CONTRACT, 'utf8').split('\n').find((l) => l.startsWith('- **Layout**'));
  assert.ok(line, 'the Layout bullet was found');
  const names = (s) => [...s.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
  const [coreText, rest] = line.split('the core files')[1].split('and the role entries');
  const [roleText, workText] = rest.split('; everything else');
  return { core: names(coreText), role: names(roleText), work: names(workText.split('goes under')[1])[0] };
}

test('the constants match the Layout bullet of playbooks/_shared/run-contract.md §4', T, () => {
  const { core, role, work } = contractLayout();
  assert.deepEqual([...core].sort(), [...CORE_FILES].sort());
  assert.deepEqual(role.filter((n) => n.endsWith('/')).map((n) => n.slice(0, -1)).sort(), [...ROLE_DIRS].sort());
  assert.equal(work, `${WORK_DIR}/`);
  // refusals.jsonl is written by ledger.mjs, so the contract names it outside the Layout bullet.
  assert.deepEqual([...role.filter((n) => !n.endsWith('/')), 'refusals.jsonl'].sort(), [...ROLE_FILES].sort());
  // plan 099: run-records.md no longer names refusals.jsonl (its gate-check sentence went with verify/proof); the layout constant above still holds it.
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

test('a layout run accepts core and role entries and work/, and names any other root entry', T, () => {
  const run = runDir();
  for (const f of ['state.yaml', 'ledger.jsonl', 'intake.md', 'approved-files.txt', 'sheets/go-ahead.md', 'work/plan.md', 'evidence/G1.md', '.DS_Store']) touch(run, f);
  assert.deepEqual(layoutErrors(run, { layout: 2 }, []), []);
  touch(run, 'plan.md');
  touch(run, 'diagnosis/hypotheses.md');
  const errs = layoutErrors(run, { layout: 2 }, []).join('\n');
  assert.match(errs, /plan\.md: not a core file or role entry; move it under work\//);
  assert.match(errs, /diagnosis\/: not a core file or role entry/);
  assert.deepEqual(layoutErrors(run, {}, []), [], 'a run without the marker is pre-contract: not checked');
});

test('a waiting gate names its sheet, whose file exists unless it is an exception stop', T, () => {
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

test('a side_effect body is a file under ship/', T, () => {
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
  assert.deepEqual(layoutErrors(run, { layout: 2, status: 'done' }, []), ['final-message.md: a closed run holds every core file; write it before setting the status']);
  assert.deepEqual(layoutErrors(run, { status: 'done' }, []), [], 'a pre-contract run is not held to it');
});

test('missingCore lists the core files a run lacks', T, () => {
  const run = runDir();
  touch(run, 'state.yaml'); touch(run, 'ledger.jsonl'); touch(run, 'report.md');
  assert.deepEqual(missingCore(run), ['intake.md', 'final-message.md']);
});
