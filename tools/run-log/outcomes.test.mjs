// Tests for tools/run-log/outcomes.mjs (plan 070 slice 10, D12): outcome metrics per project from run records. Offline: fixtures only.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { outcomes, readRuns, formatOutcomes } from './outcomes.mjs';

const T = { timeout: 15000 };
const g = (id, result) => ({ id, result });
const run = (o) => ({ project: 'shop', subject: 'S1', playbook: 'bug-resolution', status: 'done', started: '2026-11-01T10:00:00Z', ended: '2026-11-01T11:00:00Z', actor: 'a@example.invalid', gates: [], cost_usd: null, ...o });

const FIXTURE = [
  run({ run: 'r-a', subject: 'S1', gates: [g('G1', 'pass'), g('G2', 'pass')], cost_usd: 2 }),
  run({ run: 'r-b', subject: 'S2', actor: 'b@example.invalid', gates: [g('G1', 'fail'), g('G1', 'pass'), g('G2', 'pass')], cost_usd: 4 }),
  run({ run: 'r-c', subject: 'S3', playbook: 'feature-development', status: 'partial', gates: [g('G1', 'pass'), g('G2', 'fail')], cost_usd: 6 }),
  // A later bug-resolution on S1, after r-a closed: r-a failed after it was done.
  run({ run: 'r-d', subject: 'S1', started: '2026-11-03T10:00:00Z', ended: '2026-11-03T11:00:00Z', gates: [g('G1', 'waiting'), g('G1', 'pass')], cost_usd: null }),
  run({ run: 'r-e', subject: 'S4', status: 'running', gates: [g('G1', 'pass')] }),
  run({ run: 'r-x', project: 'other', subject: 'O1', gates: [g('G1', 'pass')], cost_usd: 1 }),
];

test('outcomes: first-pass acceptance, rework, failure after merge, approval per gate and cost, per project', T, () => {
  const [other, shop] = outcomes(FIXTURE);
  assert.equal(other.project, 'other');
  assert.equal(shop.project, 'shop');
  assert.deepEqual([shop.runs, shop.closed, shop.open], [5, 4, 1], 'the running run is counted apart and stays out of every rate');
  // closed: a (clean, done), b (a gate failed), c (partial, a gate failed), d (clean, done): 2 of 4.
  assert.deepEqual(shop.first_pass, { n: 2, of: 4, rate: 0.5 });
  // a gate failed and the same gate came again: only b.
  assert.deepEqual(shop.rework, { n: 1, of: 4, rate: 0.25 });
  // done runs: a, b, d; a has a later bug-resolution run of its subject.
  assert.deepEqual(shop.after_merge, { n: 1, of: 3, rate: 0.3333 });
  // G1: decided by a (pass), b (first decision fail), c (pass), d (pass; its waiting line is no decision), e is open and excluded; G2: a pass, b pass, c fail.
  assert.deepEqual(shop.approval.G1, { n: 3, of: 4, rate: 0.75 });
  assert.deepEqual(shop.approval.G2, { n: 2, of: 3, rate: 0.6667 });
  // cost: a 2, b 4, c 6 priced, d none: median 4, mean 4, 3 of 4 runs priced.
  assert.deepEqual(shop.cost, { median: 4, mean: 4, priced: 3, of: 4 });
  assert.deepEqual(other.first_pass, { n: 1, of: 1, rate: 1 });
});

test('outcomes: the default view is per project and names no developer; --actor narrows to one developer\'s own runs', T, () => {
  const all = outcomes(FIXTURE);
  assert.ok(!JSON.stringify(all).includes('example.invalid'), 'no actor in the per-project result');
  assert.ok(all.every((p) => !('actors' in p) && !('by_actor' in p)), 'no per-developer breakdown');
  const mine = outcomes(FIXTURE, { actor: 'b@example.invalid' });
  assert.deepEqual(mine.map((p) => [p.project, p.runs]), [['shop', 1]]);
  assert.deepEqual(mine[0].rework, { n: 1, of: 1, rate: 1 });
  assert.deepEqual(outcomes(FIXTURE, { actor: 'nobody@example.invalid' }), []);
});

test('outcomes: an empty set and runs with nothing to rate give null rates, never a division by zero', T, () => {
  assert.deepEqual(outcomes([]), []);
  const [p] = outcomes([run({ run: 'r-1', status: 'running' })]);
  assert.deepEqual(p.first_pass, { n: 0, of: 0, rate: null });
  assert.deepEqual(p.cost, { median: null, mean: null, priced: 0, of: 0 });
  assert.deepEqual(p.approval, {});
});

test('outcomes: the repair playbooks are an option; a later run of another kind on the subject is no failure', T, () => {
  const runs = [run({ run: 'r-a', subject: 'S1', playbook: 'feature-development' }), run({ run: 'r-b', subject: 'S1', playbook: 'ticket-tester', started: '2026-11-05T10:00:00Z', ended: '2026-11-05T11:00:00Z' })];
  assert.equal(outcomes(runs)[0].after_merge.n, 0);
  assert.equal(outcomes(runs, { repair: ['ticket-tester'] })[0].after_merge.n, 1);
});

test('outcomes: failure after merge counts only runs that shipped (a push, PR or merge side effect); an unshipped done run is out of it', T, () => {
  const later = run({ run: 'r-fix', playbook: 'bug-resolution', started: '2026-11-09T10:00:00Z', ended: '2026-11-09T11:00:00Z', shipped: false });
  const shipped = run({ run: 'r-ship', playbook: 'feature-development', shipped: true });
  const kept = run({ run: 'r-local', subject: 'S2', playbook: 'feature-development', shipped: false });
  assert.deepEqual(outcomes([shipped, kept, later])[0].after_merge, { n: 1, of: 1, rate: 1 }, 'of = the done runs that shipped: only r-ship');
});

test('readRuns: shipped comes from a side_effect line whose action is a push, a PR or a merge', T, () => {
  const runs = readRuns({ projects, project: 'shop' });
  assert.ok(runs.every((r) => typeof r.shipped === 'boolean'));
  assert.equal(runs.find((r) => r.run.endsWith('S1/runs/bug-resolution-r1')).shipped, true);
  assert.equal(runs.find((r) => r.run.endsWith('S3/runs/bug-resolution-r1')).shipped, false);
});

// --- run folders --------------------------------------------------------------------------------------------------

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'outcomes-'));
const w = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };
const line = (o) => `${JSON.stringify({ ts: '2026-11-02T10:05:00Z', ...o })}\n`;
const projects = path.join(tmp, 'vault', 'projects');

function makeRun(subject, name, state, ledger) {
  const dir = path.join(projects, 'shop', 'tickets', subject, 'runs', name);
  w(path.join(dir, 'state.yaml'), Object.entries(state).map(([k, v]) => `${k}: ${v}\n`).join(''));
  w(path.join(dir, 'ledger.jsonl'), ledger.join(''));
}
const digest = (subject, session, usd) => w(path.join(projects, 'shop', 'tickets', subject, 'logs', `2026-11-02-${session.slice(0, 8)}.yaml`),
  `session: ${session}\nstarted: "2026-11-02T10:00:00Z"\ntokens: 1\ntokens_agents: 0\ntokens_by:\n  in: ${usd * 500000}\n  out: 0\n  cache_read: 0\n  cache_write: 0\nmodels: [claude-sonnet-5-5]\n`);

makeRun('S1', 'bug-resolution-r1', { playbook: 'bug-resolution', subject: 'S1', status: 'done', started: '"2026-11-02T10:00:00Z"', actor: 'a@example.invalid' },
  [line({ kind: 'gate', id: 'G1', result: 'pass', evidence: 'E-1', session: 'sessaaaa-1' }), line({ kind: 'gate', id: 'G2', result: 'pass', evidence: 'E-2', session: 'sessaaaa-1' }), line({ kind: 'side_effect', action: 'push', target: 'fix/S1', host_id: 'h1', session: 'sessaaaa-1' })]);
makeRun('S1', 'bug-resolution-r2', { playbook: 'bug-resolution', subject: 'S1', status: 'done', started: '"2026-11-04T10:00:00Z"', actor: 'b@example.invalid' },
  [line({ ts: '2026-11-04T10:05:00Z', kind: 'gate', id: 'G1', result: 'fail', summary: 'no repro', evidence: 'E-1', session: 'sessbbbb-2' }), line({ ts: '2026-11-04T10:30:00Z', kind: 'gate', id: 'G1', result: 'pass', evidence: 'E-1', session: 'sessbbbb-2' }), line({ ts: '2026-11-04T10:40:00Z', kind: 'side_effect', action: 'pr', target: 'S1', host_id: 'h2', session: 'sessbbbb-2' })]);
makeRun('S2', 'feature-development-r1', { playbook: 'feature-development', subject: 'S2', status: 'running', started: '"2026-11-02T12:00:00Z"' }, [line({ kind: 'gate', id: 'G1', result: 'pass', evidence: 'E-1' })]);
makeRun('S3', 'bug-resolution-r1', { playbook: 'bug-resolution', subject: 'S3', status: 'done', started: '"2025-01-02T10:00:00Z"' }, [line({ ts: '2025-01-02T10:05:00Z', kind: 'gate', id: 'G1', result: 'pass', evidence: 'E-1' })]);
digest('S1', 'sessaaaa-1', 2); // $2 at claude-sonnet-5-5's $2 per million input tokens: 1M input tokens
digest('S1', 'sessbbbb-2', 4);

test('readRuns: the runs of a project from state.yaml, the ledger and the digests of its sessions, with the actor and the cost', T, () => {
  const runs = readRuns({ projects, project: 'shop' });
  assert.equal(runs.length, 4);
  const r1 = runs.find((r) => r.run === 'shop/tickets/S1/runs/bug-resolution-r1');
  assert.deepEqual([r1.project, r1.subject, r1.playbook, r1.status, r1.actor], ['shop', 'S1', 'bug-resolution', 'done', 'a@example.invalid']);
  assert.deepEqual(r1.gates, [g('G1', 'pass'), g('G2', 'pass')]);
  assert.equal(r1.cost_usd, 2);
  assert.equal(runs.find((r) => r.run.endsWith('S2/runs/feature-development-r1')).cost_usd, null, 'no digest: unpriced, never zero');
  const period = readRuns({ projects, project: 'shop', since: '2026-11-01', until: '2026-11-30' });
  assert.equal(period.length, 3, 'the 2025 run is outside the period');
});

test('readRuns and the CLI take an in-repo artifacts root (the `artifacts:` line of which-lite) in place of the Vault', T, () => {
  const tickets = path.join(projects, 'shop', 'tickets');
  const viaVault = readRuns({ projects, project: 'shop' });
  const inRepo = readRuns({ artifacts: tickets, project: 'shop' });
  assert.deepEqual(inRepo, viaVault);
  const cli = path.join(import.meta.dirname, 'outcomes.mjs');
  const r = spawnSync(process.execPath, [cli, '--artifacts', tickets, '--project', 'shop', '--json'], { encoding: 'utf8', windowsHide: true });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout)[0].project, 'shop');
});

test('CLI: prints the D12 metrics per project, filters to one actor, and exits 2 on a usage error', T, () => {
  const cli = path.join(import.meta.dirname, 'outcomes.mjs');
  const r = spawnSync(process.execPath, [cli, '--projects', projects, '--project', 'shop', '--since', '2026-11-01', '--until', '2026-11-30'], { encoding: 'utf8', windowsHide: true });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /shop total: 3 runs \(2 closed, 1 open\)/);
  assert.match(r.stdout, /shop \/ bug-resolution: 2 runs \(2 closed, 0 open\)/);
  assert.match(r.stdout, /first-pass acceptance: 50% \(1\/2\)/);
  assert.match(r.stdout, /rework: 50% \(1\/2\)/);
  assert.match(r.stdout, /failure after merge: 50% \(1\/2\)/);
  assert.match(r.stdout, /approval per gate: G1 50% \(1\/2\), G2 100% \(1\/1\)/);
  assert.match(r.stdout, /cost per run: median \$3\.00, mean \$3\.00 \(2 of 2 priced\)/);
  assert.ok(!r.stdout.includes('example.invalid'));
  const mine = spawnSync(process.execPath, [cli, '--projects', projects, '--project', 'shop', '--actor', 'b@example.invalid', '--json'], { encoding: 'utf8', windowsHide: true });
  assert.equal(mine.status, 0, mine.stderr);
  const [p] = JSON.parse(mine.stdout);
  assert.deepEqual([p.project, p.runs, p.rework.n], ['shop', 1, 1]);
  assert.equal(spawnSync(process.execPath, [cli], { encoding: 'utf8', windowsHide: true }).status, 2);
});

test('formatOutcomes: one block per project, a rate with nothing behind it reads n/a', T, () => {
  const text = formatOutcomes(outcomes([run({ run: 'r-1', status: 'running' })]));
  assert.match(text, /first-pass acceptance: n\/a \(0\/0\)/);
});

// --- plan 077 slice 3 (M3): escaped defects per done run ---------------------------------------------------------------

const mk = (subject, name, state, ledger) => {
  const dir = path.join(projects, 'esc', 'tickets', subject, 'runs', name);
  w(path.join(dir, 'state.yaml'), Object.entries(state).map(([k, v]) => `${k}: ${v}\n`).join(''));
  w(path.join(dir, 'ledger.jsonl'), ledger.join(''));
};
const done = (playbook, subject, started, extra = {}) => ({ playbook, subject, status: 'done', started: `"${started}"`, ...extra });
mk('S1', 'feature-development-r1', done('feature-development', 'S1', '2026-11-02T10:00:00Z', { previous: '~' }), [
  line({ kind: 'answer', sheet: 'ship', item: '1', ac: 'AC-1', option: 'B', verbatim: 'it still fails by hand' }),
  line({ kind: 'answer', sheet: 'ship', item: '2', ac: 'AC-2', option: 'A', verbatim: 'works' }),
  line({ kind: 'answer', sheet: 'ship', item: '3', ac: 'AC-3', option: 'B', verbatim: 'no' }),
  line({ ts: '2026-11-02T10:20:00Z', kind: 'answer', sheet: 'ship', item: '4', ac: 'AC-3', option: 'A', verbatim: 'now it works' }), // the last answer of AC-3 is A
]);
mk('S1', 'feature-development-r2', done('feature-development', 'S1', '2026-11-03T10:00:00Z', { previous: 'feature-development-r1' }), [line({ ts: '2026-11-03T10:05:00Z', kind: 'gate', id: 'G-DOD', result: 'pass', evidence: 'E-1' })]);
mk('S1', 'ticket-tester-r1', done('ticket-tester', 'S1', '2026-11-05T10:00:00Z'), [line({ ts: '2026-11-05T10:30:00Z', kind: 'gate', id: 'G-REPORT', result: 'pass', verdict: 'FAIL', evidence: 'E-1' })]);
mk('S2', 'bug-resolution-r1', done('bug-resolution', 'S2', '2026-11-02T10:00:00Z'), [line({ kind: 'gate', id: 'G4', result: 'pass', evidence: 'E-1' })]);
mk('S3', 'feature-development-r1', done('feature-development', 'S3', '2026-11-02T10:00:00Z'), [line({ kind: 'gate', id: 'G-DOD', result: 'pass', evidence: 'E-1' })]);
mk('S3', 'ticket-tester-r1', done('ticket-tester', 'S3', '2026-11-06T10:00:00Z'), [line({ ts: '2026-11-06T10:30:00Z', kind: 'gate', id: 'G-REPORT', result: 'pass', verdict: 'PASS WITH NOTES', evidence: 'E-1' })]);
mk('S4', 'bug-resolution-r1', done('bug-resolution', 'S4', '2026-11-02T10:00:00Z'), [line({ kind: 'gate', id: 'G4', result: 'pass', evidence: 'E-1' })]);
mk('S4', 'ticket-tester-r1', done('ticket-tester', 'S4', '2026-11-06T10:00:00Z'), [line({ ts: '2026-11-06T10:30:00Z', kind: 'gate', id: 'G-REPORT', result: 'pass', verdict: 'blocked (provisional)', evidence: 'E-1' })]);

test('readRuns: the escape signals come from the records: previous, the stated verdict, the manual checks other than A', T, () => {
  const runs = readRuns({ projects, project: 'esc' });
  const r1 = runs.find((r) => r.run.endsWith('S1/runs/feature-development-r1'));
  assert.equal(r1.previous, null);
  assert.deepEqual(r1.manual_other, ['AC-1'], 'the last answer of an item decides, as proof.mjs reads it');
  assert.equal(runs.find((r) => r.run.endsWith('S1/runs/feature-development-r2')).previous, 'feature-development-r1');
  assert.equal(runs.find((r) => r.run.endsWith('S1/runs/ticket-tester-r1')).verdict, 'FAIL');
  assert.equal(runs.find((r) => r.run.endsWith('S4/runs/ticket-tester-r1')).verdict, 'blocked (provisional)');
});

test('outcomes: escaped defects per done run: a rerun naming the run, a failing test run on its subject, a manual check other than A', T, () => {
  const [p] = outcomes(readRuns({ projects, project: 'esc' }));
  assert.equal(p.closed, 8);
  // done runs: 8. S1 fd-r1: manual AC-1 = 1 (fd-r2 is its follow-up, not a defect). S1 fd-r2: ticket-tester FAIL = 1.
  // S4 bug-resolution: the tester was BLOCKED (not run): reported apart, not an escaped defect. S3: PASS WITH NOTES is no escape; the tester runs themselves are not escaped.
  assert.deepEqual(p.escaped.by, { tester: 1, manual: 1 });
  assert.equal(p.escaped.blocked, 1);
  assert.equal(p.follow_ups, 1, 'fd-r2 names fd-r1 as previous');
  assert.deepEqual([p.escaped.defects, p.escaped.runs, p.escaped.of, p.escaped.per_run], [2, 2, 8, 0.25]);
  assert.deepEqual(p.escaped.detail.map((d) => [d.run.split('/').slice(-3).join('/'), d.kind, d.ref]).sort(), [
    ['S1/runs/feature-development-r1', 'manual', 'AC-1'],
    ['S1/runs/feature-development-r2', 'tester', 'ticket-tester-r1'],
  ].sort());
  assert.match(formatOutcomes([p]), /escaped defects per done run: 0\.25 \(2 defects in 2 of 8 done runs; tester 1, manual 1; 1 tester verdict BLOCKED, not counted\)/);
  assert.match(formatOutcomes([p]), /follow-ups: 1/);
});

test('outcomes: a run still open, or a later run of another playbook, is no escape; no done run gives a null rate', T, () => {
  const open = run({ run: 'p/tickets/S1/runs/feature-development-r1', playbook: 'feature-development', status: 'running' });
  const later = run({ run: 'p/tickets/S1/runs/bug-resolution-r2', playbook: 'bug-resolution', previous: 'feature-development-r1', started: '2026-11-03T10:00:00Z' });
  const [p] = outcomes([open, later]);
  assert.deepEqual([p.escaped.defects, p.escaped.of], [0, 1]);
  assert.deepEqual(outcomes([open])[0].escaped, { defects: 0, runs: 0, of: 0, per_run: null, by: { tester: 0, manual: 0 }, blocked: 0, detail: [] });
});

test('outcomes: a later run naming `previous:` is a follow-up for every playbook, never an escaped defect (the audit judges decide whether it was a defect)', T, () => {
  const at = (n) => `2026-11-0${n}T10:00:00Z`;
  const runs = [
    run({ run: 'p/tickets/S1/runs/pr-review-r1', playbook: 'pr-review', started: at(1) }), run({ run: 'p/tickets/S1/runs/pr-review-r2', playbook: 'pr-review', previous: 'pr-review-r1', started: at(2) }),
    run({ run: 'p/tickets/S2/runs/ticket-tester-r1', subject: 'S2', playbook: 'ticket-tester', started: at(1) }), run({ run: 'p/tickets/S2/runs/ticket-tester-r2', subject: 'S2', playbook: 'ticket-tester', previous: 'ticket-tester-r1', started: at(2) }),
    run({ run: 'p/tickets/S3/runs/bug-resolution-r1', subject: 'S3', playbook: 'bug-resolution', started: at(1) }), run({ run: 'p/tickets/S3/runs/bug-resolution-r2', subject: 'S3', playbook: 'bug-resolution', previous: 'bug-resolution-r1', started: at(2) }),
  ];
  const [p] = outcomes(runs);
  assert.deepEqual(p.escaped.detail, []);
  assert.equal(p.follow_ups, 3);
  assert.deepEqual(p.playbooks.map((b) => [b.playbook, b.follow_ups]), [['bug-resolution', 1], ['pr-review', 1], ['ticket-tester', 1]]);
});

// --- plan 083 slice 1: three outcomes, per playbook, follow-ups, owner turns outside an answer -----------------------------

const gs = (id, result, sheet) => (sheet ? { id, result, sheet } : { id, result });

test('outcomes: a tester-style fail followed by a waiting line with a sheet is a stop: first-pass, stopped to ask, not rework', T, () => {
  const [p] = outcomes([run({ run: 'p/tickets/S1/runs/ticket-tester-r1', playbook: 'ticket-tester', gates: [gs('G-PLAN', 'fail'), gs('G-ASK', 'waiting', 'plan'), gs('G-PLAN', 'pass'), gs('G-REPORT', 'pass')] })]);
  assert.deepEqual(p.first_pass, { n: 1, of: 1, rate: 1 });
  assert.deepEqual(p.stopped, { n: 1, of: 1, rate: 1 });
  assert.deepEqual(p.rework, { n: 0, of: 1, rate: 0 });
  assert.match(formatOutcomes([p]), /stopped to ask: 100% \(1\/1\)/);
});

test('outcomes: a bug-style G1 fail followed by a waiting gate with sheet repro stays visible as stopped, never rework', T, () => {
  const [p] = outcomes([run({ run: 'p/tickets/S1/runs/bug-resolution-r1', status: 'partial', gates: [gs('G1', 'fail'), gs('G1', 'waiting', 'repro'), gs('G1', 'pass')] })]);
  assert.deepEqual([p.stopped.n, p.rework.n, p.first_pass.n], [1, 0, 0], 'the run did not close done, so it is no first-pass');
});

test('outcomes: a real G4 fail then G4 pass is rework; a waiting line without a sheet makes no stop', T, () => {
  const [p] = outcomes([
    run({ run: 'r-1', gates: [gs('G4', 'fail'), gs('G4', 'pass')] }),
    run({ run: 'r-2', subject: 'S2', gates: [gs('G4', 'fail'), gs('G4', 'waiting'), gs('G4', 'pass')] }),
    run({ run: 'r-3', subject: 'S3', gates: [gs('G4', 'pass')] }),
  ]);
  assert.deepEqual(p.rework, { n: 2, of: 3, rate: 0.6667 });
  assert.deepEqual(p.stopped, { n: 0, of: 3, rate: 0 });
  assert.deepEqual(p.first_pass, { n: 1, of: 3, rate: 0.3333 });
});

test('outcomes: one block per playbook, sorted, then the project total; each block rates only its own runs', T, () => {
  const [p] = outcomes([
    run({ run: 'r-1', playbook: 'bug-resolution', gates: [gs('G4', 'fail'), gs('G4', 'pass')], cost_usd: 2 }),
    run({ run: 'r-2', subject: 'S2', playbook: 'ticket-tester', gates: [gs('G-PLAN', 'fail'), gs('G-ASK', 'waiting', 'plan')], cost_usd: 4 }),
    run({ run: 'r-3', subject: 'S3', playbook: 'ticket-tester', gates: [gs('G-REPORT', 'pass')], cost_usd: 6 }),
  ]);
  assert.deepEqual(p.playbooks.map((b) => [b.playbook, b.runs, b.first_pass.n, b.stopped.n, b.rework.n]), [['bug-resolution', 1, 0, 0, 1], ['ticket-tester', 2, 2, 1, 0]]);
  assert.deepEqual(p.playbooks[1].cost, { median: 5, mean: 5, priced: 2, of: 2 });
  assert.deepEqual([p.runs, p.first_pass.n, p.stopped.n, p.rework.n], [3, 2, 1, 1], 'the project total keeps the same fields');
  const text = formatOutcomes([p]);
  assert.ok(text.indexOf('shop / bug-resolution:') < text.indexOf('shop / ticket-tester:') && text.indexOf('shop / ticket-tester:') < text.indexOf('shop total:'));
});

test('outcomes: --actor still narrows the per-playbook view to one developer', T, () => {
  const [p] = outcomes([run({ run: 'r-1', actor: 'a@example.invalid' }), run({ run: 'r-2', subject: 'S2', playbook: 'pr-review', actor: 'b@example.invalid' })], { actor: 'b@example.invalid' });
  assert.deepEqual(p.playbooks.map((b) => b.playbook), ['pr-review']);
});

test('outcomes: a follow-up (a later run of the same playbook with `previous:` naming the run) is counted as a follow-up and is no escaped defect', T, () => {
  const [p] = outcomes([
    run({ run: 'p/tickets/S1/runs/bug-resolution-r1', gates: [gs('G4', 'pass')] }),
    run({ run: 'p/tickets/S1/runs/bug-resolution-r2', previous: 'bug-resolution-r1', started: '2026-11-03T10:00:00Z', gates: [gs('G4', 'pass')] }),
  ]);
  assert.equal(p.follow_ups, 1);
  assert.equal(p.escaped.defects, 0);
  assert.match(formatOutcomes([p]), /follow-ups: 1/);
});

test('outcomes: the owner turns outside an answer are an upper bound beside first-pass, never inside it; a run without derived lines is absent, not zero', T, () => {
  const [p] = outcomes([
    run({ run: 'r-1', gates: [gs('G4', 'pass')], unprompted: 2 }),
    run({ run: 'r-2', subject: 'S2', gates: [gs('G4', 'pass')], unprompted: 0 }),
    run({ run: 'r-3', subject: 'S3', gates: [gs('G4', 'pass')], unprompted: null }),
  ]);
  assert.deepEqual(p.first_pass, { n: 3, of: 3, rate: 1 }, 'first-pass is not touched by the owner turns');
  assert.deepEqual(p.owner_outside, { n: 1, of: 2, rate: 0.5 }, 'of = the closed runs whose derived lines were read');
  assert.match(formatOutcomes([p]), /runs with owner turns outside an answer: 1\/2 \(upper bound\)/);
  const [q] = outcomes([run({ run: 'r-4', gates: [gs('G4', 'pass')] })]);
  assert.deepEqual(q.owner_outside, { n: 0, of: 0, rate: null });
  assert.match(formatOutcomes([q]), /runs with owner turns outside an answer: n\/a \(no derived lines\)/);
});

const own = (project, subject, name, state, ledger) => {
  const dir = path.join(projects, project, 'tickets', subject, 'runs', name);
  w(path.join(dir, 'state.yaml'), Object.entries(state).map(([k, v]) => `${k}: ${v}\n`).join(''));
  w(path.join(dir, 'ledger.jsonl'), ledger.join(''));
};
own('stp', 'S1', 'ticket-tester-r1', done('ticket-tester', 'S1', '2026-11-02T10:00:00Z'), [
  line({ kind: 'gate', id: 'G-PLAN', result: 'fail', evidence: 'E-1' }),
  line({ ts: '2026-11-02T10:06:00Z', kind: 'gate', id: 'G-ASK', result: 'waiting', sheet: 'plan', evidence: 'E-1' }),
  line({ ts: '2026-11-02T10:20:00Z', kind: 'gate', id: 'G-REPORT', result: 'pass', verdict: 'PASS', evidence: 'E-1' }),
]);
for (const s of ['S1', 'S2', 'S3']) own('own', s, 'bug-resolution-r1', done('bug-resolution', s, '2026-11-02T10:00:00Z'), [line({ kind: 'gate', id: 'G4', result: 'pass', evidence: 'E-1' })]);
w(path.join(projects, 'own', 'metrics', 'runs', '2026-11.jsonl'), [
  { v: 1, run: 'own/tickets/S1/runs/bug-resolution-r1', owner: { turns: 4, unprompted: [{ ts: 'x' }] } },
  { v: 1, run: 'own/tickets/S2/runs/bug-resolution-r1', owner: { turns: 2, unprompted: [] } },
  { v: 1, run: 'own/tickets/S3/runs/bug-resolution-r1', owner: { turns: 2, unprompted: null } },
].map((x) => `${JSON.stringify(x)}\n`).join(''));

test('readRuns: a gate line keeps its sheet, and the owner turns outside an answer come from the derived run lines (absent stays null)', T, () => {
  const [t] = readRuns({ projects, project: 'stp' });
  assert.deepEqual(t.gates.map((x) => x.sheet ?? null), [null, 'plan', null]);
  const [p] = outcomes([t]);
  assert.deepEqual([p.first_pass.n, p.stopped.n, p.rework.n], [1, 1, 0]);
  const o = readRuns({ projects, project: 'own' });
  assert.deepEqual(o.map((r) => [r.run.split('/')[2], r.unprompted]), [['S1', 1], ['S2', 0], ['S3', null]]);
  assert.equal(readRuns({ artifacts: path.join(projects, 'own', 'tickets'), project: 'own' }).every((r) => r.unprompted === null), true, 'no Vault, no derived lines');
});

test('CLI: the default output is one block per playbook, and --json carries the same per-playbook structure', T, () => {
  const cli = path.join(import.meta.dirname, 'outcomes.mjs');
  const r = spawnSync(process.execPath, [cli, '--projects', projects, '--project', 'own'], { encoding: 'utf8', windowsHide: true });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /own \/ bug-resolution: 3 runs/);
  assert.match(r.stdout, /own total: 3 runs/);
  assert.match(r.stdout, /runs with owner turns outside an answer: 1\/2 \(upper bound\)/);
  const j = spawnSync(process.execPath, [cli, '--projects', projects, '--project', 'own', '--json'], { encoding: 'utf8', windowsHide: true });
  assert.deepEqual(JSON.parse(j.stdout)[0].playbooks.map((b) => b.playbook), ['bug-resolution']);
});
