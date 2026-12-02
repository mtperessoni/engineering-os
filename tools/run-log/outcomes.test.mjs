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
  assert.match(r.stdout, /shop: 3 runs \(2 closed, 1 open\)/);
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
