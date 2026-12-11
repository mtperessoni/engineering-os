// Plan 069 slice 2: fewer ledger lines and calls for the same records.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { appendMany, readLedger, has, validateRun } from './ledger.mjs';
import { ledgerIds, ledgerKinds, labelProblems } from './checks.mjs';

const T = { timeout: 20000 };
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const runDir = () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-lean-')); made.push(root);
  const d = path.join(root, 'bug-resolution-r1'); fs.mkdirSync(d); return d;
};
const NO_TX = { transcripts: null, session: 's-1' };

test('an answer with items is one line on disk and one entry per item for every reader', T, () => {
  const run = runDir();
  appendMany(run, [{ kind: 'answer', entry: { sheet: 'go-ahead', items: [1, 2, 'outward'], verbatim: 'me retorne o pr pronto', standing: true } }], NO_TX);
  assert.equal(fs.readFileSync(path.join(run, 'ledger.jsonl'), 'utf8').trim().split('\n').length, 1);
  const answers = readLedger(run).entries.filter((e) => e.kind === 'answer');
  assert.deepEqual(answers.map((a) => a.item), [1, 2, 'outward']);
  assert.ok(answers.every((a) => a.verbatim === 'me retorne o pr pronto' && !('items' in a)));
  assert.equal(has(run, 'answer', { sheet: 'go-ahead', item: 'outward' }).length, 1);
});

test('an answer needs item or items, and items holds ids only', T, () => {
  const run = runDir();
  assert.throws(() => appendMany(run, [{ kind: 'answer', entry: { sheet: 'ship', verbatim: 'sim', standing: true } }], NO_TX), /item or items/);
  assert.throws(() => appendMany(run, [{ kind: 'answer', entry: { sheet: 'ship', items: [{}], verbatim: 'sim', standing: true } }], NO_TX), /items/);
});

test('a step carrying its evidence is one line on disk; readers get the evidence entry before the step', T, () => {
  const run = runDir();
  appendMany(run, [{ kind: 'step', entry: { step: 'S17', result: 'regression red at base, green at HEAD', evidence: { id: 'E-S17', claim: 'regression red 3/3 at base, green at HEAD', status: 'confirmed', artifact: 'evidence/E-S17.md', kind: 'check' } } }], NO_TX);
  const es = readLedger(run).entries;
  assert.deepEqual(es.map((e) => e.kind), ['evidence', 'step']);
  assert.equal(es[0].id, 'E-S17'); assert.equal(es[0].status, 'confirmed'); assert.equal(es[0].evidence_kind, 'check');
  assert.equal(ledgerIds(es).get('E-S17'), 'confirmed');
  assert.equal(ledgerKinds(es).get('E-S17'), 'check');
  assert.throws(() => appendMany(run, [{ kind: 'step', entry: { step: 'S18', result: 'x', evidence: { id: 'E-S18', claim: 'c', status: 'sure', artifact: 'a' } } }], NO_TX), /evidence: field status/);
});

test('a waiting gate is its own snapshot: E-<gate>-snap resolves for the label check and validate', T, () => {
  const run = runDir();
  appendMany(run, [{ kind: 'gate', entry: { id: 'G2', result: 'waiting', evidence: 'sheets/go-ahead.md', sheet: 'go-ahead', summary: 'Plan made' } }], NO_TX);
  const es = readLedger(run).entries;
  assert.equal(ledgerIds(es).get('E-G2-snap'), 'confirmed');
  assert.equal(ledgerKinds(es).get('E-G2-snap'), 'check');
  assert.deepEqual(labelProblems('- Deviations: none (confirmed, E-G2-snap)\n', ledgerIds(es), ledgerKinds(es)), []);
});

test('a waiting gate line is stamped with its snapshot: elapsed and stop minutes, side effects by action', T, () => {
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), 'playbook: bug-resolution\nstarted: "2026-12-02T10:00:00Z"\nstop_at_min: 90\n');
  appendMany(run, [{ kind: 'side_effect', entry: { action: 'commit', target: 'fe@fix/x#F1', host_id: 'abc1234' } }], NO_TX);
  const [g] = appendMany(run, [{ kind: 'gate', entry: { id: 'G5', result: 'waiting', evidence: 'sheets/ship.md', sheet: 'ship', summary: 'Ready' } }], NO_TX);
  assert.deepEqual(g.snap.side_effects, { commit: 1 });
  assert.equal(g.snap.stop_at_min, 90);
  assert.ok(Number.isInteger(g.snap.elapsed_min));
});

// Plan 085 D13: a learning line and a failed gate with no summary grade form, so they are written with a warning (printed and
// recorded in refusals.jsonl with level warning); a gate with its summary writes none.
const warnRows = (run) => (fs.existsSync(path.join(run, 'refusals.jsonl')) ? fs.readFileSync(path.join(run, 'refusals.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
test('append warns on a new learning line and on a failed gate with no summary, and writes both; old learning lines still read', T, () => {
  const run = runDir();
  const w1 = [];
  appendMany(run, [{ kind: 'learning', entry: { candidate: 'x', destination: 'inbox' } }], { ...NO_TX, warnings: w1 });
  assert.match(w1.join('\n'), /^warning: learning: learning lines are legacy/m);
  const w2 = [];
  appendMany(run, [{ kind: 'gate', entry: { id: 'G1', result: 'fail', evidence: 'evidence/G1.md' } }], { ...NO_TX, warnings: w2 });
  assert.match(w2.join('\n'), /^warning: summary: gate: a failed gate needs a summary/m);
  assert.deepEqual(readLedger(run).entries.map((e) => e.kind), ['learning', 'gate'], 'both lines are written');
  assert.deepEqual(warnRows(run).map((r) => [r.check, r.level, r.kind]), [['learning', 'warning', 'learning'], ['summary', 'warning', 'gate']]);
  const w3 = [];
  appendMany(run, [{ kind: 'gate', entry: { id: 'G1', result: 'fail', evidence: 'evidence/G1.md', summary: 'not reproduced: the page loads' } }], { ...NO_TX, warnings: w3 });
  assert.deepEqual(w3, [], 'a failed gate with its summary draws no warning');
  fs.appendFileSync(path.join(run, 'ledger.jsonl'), `${JSON.stringify({ ts: '2026-11-10T10:00:00Z', kind: 'learning', candidate: 'old', destination: 'inbox' })}\n`);
  assert.deepEqual(readLedger(run).errors, []);
});

test('append --check runs the render check too: a sheet with a credential is refused, nothing appended', T, () => {
  const run = runDir();
  const sheet = path.join(run, 'sheets', 'ship.md'); fs.mkdirSync(path.dirname(sheet));
  fs.writeFileSync(sheet, '# Ship\n- Authorization: Bearer abcdefghijklmnopqrstuvwxyz123456 (confirmed, E-G5)\n');
  assert.throws(() => appendMany(run, [{ kind: 'gate', entry: { id: 'G5', result: 'waiting', evidence: 'sheets/ship.md', sheet: 'ship', summary: 'Ready' } }], { ...NO_TX, check: [sheet] }), /check failed/);
  assert.equal(fs.existsSync(path.join(run, 'ledger.jsonl')), false);
  assert.equal(typeof validateRun, 'function');
});

test('append --check on a body under ship/ runs the render check only: no labels needed, a placeholder refused', T, () => {
  const run = runDir();
  const body = path.join(run, 'ship', 'pr-fe.md'); fs.mkdirSync(path.dirname(body));
  fs.writeFileSync(body, '## Summary\nThe role cadence save now sends roleId.\n');
  appendMany(run, [{ kind: 'step', entry: { step: 'S21', result: 'PR body written' } }], { ...NO_TX, check: [body] });
  fs.writeFileSync(body, '## Summary\n{fill in the summary}\n');
  assert.throws(() => appendMany(run, [{ kind: 'step', entry: { step: 'S21', result: 'again' } }], { ...NO_TX, check: [body] }), /check failed/);
});

test('plan 069 r2: append --check on a record (evidence/, verification/) runs the render check only; a sheet, message or report keeps the label check, as a report (plan 076)', T, () => {
  const run = runDir();
  // a record is a list of fields, read by the audit, not a message to the owner: its lines carry no label (69 eval: 18 refusals)
  const g1 = path.join(run, 'evidence', 'G1.md'); fs.mkdirSync(path.dirname(g1));
  fs.writeFileSync(g1, '# G1\n- Method: e2e in the UI with a forced API failure\n- Result: 3/3 runs red\n');
  const matrix = path.join(run, 'verification', 'ac-matrix.md'); fs.mkdirSync(path.dirname(matrix));
  fs.writeFileSync(matrix, '| AC | Result |\n|---|---|\n| AC-1 | green at HEAD |\n');
  appendMany(run, [{ kind: 'step', entry: { step: 'S10', result: 'G1 recorded' } }], { ...NO_TX, check: [g1, matrix] });
  fs.writeFileSync(g1, '# G1\n- Method: {fill in}\n');
  assert.throws(() => appendMany(run, [{ kind: 'step', entry: { step: 'S10', result: 'again' } }], { ...NO_TX, check: [g1] }), /check failed/, 'a placeholder is still refused');
  for (const rel of ['sheets/go-ahead.md', 'final-message.md', 'report.md']) {
    const f = path.join(run, rel); fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, '# Sheet\n- Result: 3/3 runs red\n');
    // Plan 076 slice 6: reported, never refused (GE-01)
    const warnings = [];
    appendMany(run, [{ kind: 'step', entry: { step: 'S11', result: rel } }], { ...NO_TX, check: [f], warnings });
    assert.ok(warnings.some((w) => /^label: \S+ line 2: /.test(w)), `${rel} keeps the label check, as a report: ${warnings.join(' | ')}`);
  }
  const warnings = [];
  fs.writeFileSync(g1, '# G1\n- Result: 3/3 runs red\n');
  appendMany(run, [{ kind: 'step', entry: { step: 'S12', result: 'G1 again' } }], { ...NO_TX, check: [g1], warnings });
  assert.ok(!warnings.some((w) => w.startsWith('label:')), `a record gets no label report: ${warnings.join(' | ')}`);
});

test('plan 069 r2 review: a record named through another spelling of the run folder (8.3 name, junction) is still a record', T, () => {
  const run = runDir();
  const alias = `${run}-alias`; fs.symlinkSync(run, alias, 'junction');
  try {
    const rec = path.join(run, 'evidence', 'e2e', 'G1.md'); fs.mkdirSync(path.dirname(rec), { recursive: true });
    fs.writeFileSync(rec, '# G1\n- Result: 3/3 runs red\n');
    appendMany(alias, [{ kind: 'step', entry: { step: 'S10', result: 'G1 recorded' } }], { ...NO_TX, check: [rec] });
  } finally { fs.unlinkSync(alias); }
});

test('review fixes: an items answer with no transcript is written unverified; a passing gate with a sheet is stamped; a given snap is replaced by the stamp, with a warning', T, () => {
  const run = runDir();
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-notx-')); made.push(empty);
  appendMany(run, [{ kind: 'answer', entry: { sheet: 'ship', items: [1, 2], verbatim: 'siga' } }], { transcripts: empty, session: 's-1' });
  const written = JSON.parse(fs.readFileSync(path.join(run, 'ledger.jsonl'), 'utf8').trim());
  assert.equal(written.unverified, true);
  const [g] = appendMany(run, [{ kind: 'gate', entry: { id: 'G5', result: 'pass', evidence: 'sheets/ship.md', sheet: 'ship', summary: 'Shipped under hyper' } }], NO_TX);
  assert.ok(g.snap && g.snap.side_effects);
  assert.equal(ledgerIds(readLedger(run).entries).get('E-G5-snap'), 'confirmed');
  const given = [];
  const [g2] = appendMany(run, [{ kind: 'gate', entry: { id: 'G2', result: 'waiting', evidence: 'x', sheet: 'go-ahead', summary: 's', snap: { elapsed_min: 1, invented: true } } }], { ...NO_TX, warnings: given });
  assert.match(given.join('\n'), /^warning: snap: gate: snap is stamped by append/m);
  assert.ok(g2.snap && g2.snap.side_effects && !('invented' in g2.snap), 'the stamp replaced the given snap');
  assert.ok(warnRows(run).some((r) => r.check === 'snap' && r.level === 'warning' && r.id === 'G2'));
});

test('checks.mjs labels reads a step-carried evidence id as in the ledger', T, async () => {
  const run = runDir();
  appendMany(run, [{ kind: 'step', entry: { step: 'S17', result: 'done', evidence: { id: 'E-S17', claim: 'green', status: 'confirmed', artifact: 'evidence/E-S17.md' } } }], NO_TX);
  const f = path.join(run, 'report.md'); fs.writeFileSync(f, '- Regression green at HEAD (confirmed, E-S17)\n');
  const { spawnSync } = await import('node:child_process');
  const r = spawnSync(process.execPath, [path.join(import.meta.dirname, 'checks.mjs'), 'labels', f, '--run', run], { encoding: 'utf8', windowsHide: true });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

// Plan 075 slice 7 item 1: the snapshot carries the count of departures since the go-ahead, so "none" cites a tool fact.
test('a waiting gate snapshot counts the deviation: true lines since the go-ahead answer', T, () => {
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), 'playbook: bug-resolution\nstarted: "2026-12-02T10:00:00Z"\n');
  appendMany(run, [{ kind: 'step', entry: { step: 'S1', result: 'a departure before the go-ahead', id: 'E-S1-dev-1', deviation: true } }], NO_TX);
  appendMany(run, [{ kind: 'answer', entry: { sheet: 'go-ahead', item: 1, verbatim: 'go' } }], NO_TX);
  const [none] = appendMany(run, [{ kind: 'gate', entry: { id: 'G2', result: 'waiting', evidence: 'sheets/go-ahead.md', sheet: 'go-ahead', summary: 'a' } }], NO_TX);
  assert.equal(none.snap.deviations, 0);
  appendMany(run, [{ kind: 'step', entry: { step: 'S9', result: 'departed', id: 'E-S9-dev-1', deviation: true } }], NO_TX);
  const [one] = appendMany(run, [{ kind: 'gate', entry: { id: 'G5', result: 'waiting', evidence: 'sheets/ship.md', sheet: 'ship', summary: 'b' } }], NO_TX);
  assert.equal(one.snap.deviations, 1);
});

// Plan 075 review M5: a run that records its go-ahead under sheet plan counts from there, like one that uses go-ahead.
test('the snapshot counts deviations from the first answer on either go-ahead sheet name (go-ahead or plan)', T, () => {
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), 'playbook: feature-development\nstarted: "2026-12-02T10:00:00Z"\n');
  appendMany(run, [{ kind: 'step', entry: { step: 'S1', result: 'before the plan answer', id: 'E-S1-dev-1', deviation: true } }], NO_TX);
  appendMany(run, [{ kind: 'answer', entry: { sheet: 'plan', item: 1, verbatim: 'go' } }], NO_TX);
  const [g] = appendMany(run, [{ kind: 'gate', entry: { id: 'G2', result: 'waiting', evidence: 'sheets/plan.md', sheet: 'plan', summary: 'a' } }], NO_TX);
  assert.equal(g.snap.deviations, 0);
});
