// prune: run and eval leftovers out of the Vault (plan 039). Offline, on a temporary Vault.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { scan, apply, summarize } from './prune.mjs';
import { layoutErrors, missingCore } from '../run-state/layout.mjs';

const T = { timeout: 10000 };
const DAY = 86400000;
const NOW = Date.parse('2026-11-10T12:00:00Z');
const OLD = new Date(NOW - 5 * DAY);

function vault() {
  const v = fs.mkdtempSync(path.join(os.tmpdir(), 'prune-'));
  process.on('exit', () => fs.rmSync(v, { recursive: true, force: true }));
  return v;
}
function put(root, rel, text, mtime = OLD) {
  const f = path.join(root, ...rel.split('/'));
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, text);
  fs.utimesSync(f, mtime, mtime);
  return f;
}
const big = (label) => `${label}\n${'    at Object.<anonymous> (node_modules/x.js:1:1)\n'.repeat(800)}FAIL src/a.test.ts\nTests:       1 failed, 9 passed, 10 total\n`;
const ev = (o) => JSON.stringify({ ts: '2026-11-05T10:00:00Z', kind: 'evidence', claim: 'c', status: 'confirmed', ...o });
const run = (v, subject, folder, status, ledger = []) => {
  const dir = `projects/a/tickets/${subject}/runs/${folder}`;
  put(v, `${dir}/state.yaml`, `playbook: "bug-resolution"\nstatus: ${status}\nhandoff:\n  open: []\n`);
  put(v, `${dir}/ledger.jsonl`, ledger.map((l) => `${l}\n`).join(''));
  return dir;
};
const remote = (v, subject, states) => put(v, `projects/a/tickets/${subject}/remote.yaml`,
  `synced: "2026-11-10T00:00:00Z"\nsource: bitbucket\nprs:\n${states.map((s, i) => `  - {repo: o/fe, number: ${i + 1}, state: ${s}}\n`).join('')}`);
const exists = (v, rel) => fs.existsSync(path.join(v, ...rel.split('/')));
const read = (v, rel) => fs.readFileSync(path.join(v, ...rel.split('/')), 'utf8');
const byPath = (map) => Object.fromEntries(map.items.map((i) => [i.path, i]));
// A backup destination holding one complete snapshot (a stamp folder with its manifest), as tools/vault/backup.mjs makes.
const stamp = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z').replace(/[-:]/g, '');
function backups(at) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'prune-dest-'));
  process.on('exit', () => fs.rmSync(d, { recursive: true, force: true }));
  if (at !== undefined) put(d, `${stamp(at)}/manifest.json`, '{"files":[],"bytes":0}');
  return d;
}
const snapNew = () => backups(NOW + 60000); // a snapshot this run made after its scan at NOW

test('a closed run: cited raw output is reduced in place, uncited raw and scratch go, value stays', T, () => {
  const v = vault();
  const d = run(v, 'ABC-1', 'bug-resolution-r1', 'done', [
    ev({ id: 'E-S20', artifact: 'evidence/final/full-suite.txt' }),
    JSON.stringify({ ts: '2026-11-05T10:00:00Z', kind: 'artifact', path: 'evidence/pinned.txt', sha256: 'x' }),
  ]);
  remote(v, 'ABC-1', ['open']);
  put(v, `${d}/evidence/final/full-suite.txt`, big('suite'));
  put(v, `${d}/work/tsc-head.txt`, big('tsc'));
  put(v, `${d}/evidence/pinned.txt`, big('pinned'));
  put(v, `${d}/work/g2-gate.json`, '{"id":"G2"}');
  put(v, `${d}/work/handoff-sheet-v1.md`, '# draft');
  put(v, `${d}/work/handoff-sheet-v2.md`, '# final');
  put(v, `${d}/work/message-G-HANDOFF-v1.md`, '# the only copy');
  put(v, `${d}/work/empty.txt`, '');
  for (const keep of ['work/context-map.md', 'work/diagnosis/hypotheses.md', 'evidence/repro/a.spec.ts', 'evidence/F1.md', 'subagents/review-r1.txt', 'report.md', 'sheets/ship.md']) put(v, `${d}/${keep}`, big(keep));
  const map = scan({ vault: v, now: NOW });
  const items = byPath(map);
  assert.equal(items[`${d}/evidence/final/full-suite.txt`].action, 'reduce');
  assert.equal(items[`${d}/work/tsc-head.txt`].action, 'delete');
  assert.equal(items[`${d}/work/g2-gate.json`].action, 'delete');
  assert.equal(items[`${d}/work/handoff-sheet-v1.md`].action, 'delete', 'a draft a later version supersedes');
  assert.equal(items[`${d}/work/handoff-sheet-v2.md`], undefined, 'the latest version stays');
  assert.equal(items[`${d}/work/message-G-HANDOFF-v1.md`], undefined, 'a draft with no later version is the only copy');
  assert.equal(items[`${d}/work/empty.txt`].action, 'delete');
  assert.equal(items[`${d}/evidence/pinned.txt`], undefined, 'a file pinned by sha256 is never rewritten');
  for (const keep of ['work/context-map.md', 'work/diagnosis/hypotheses.md', 'evidence/repro/a.spec.ts', 'evidence/F1.md', 'subagents/review-r1.txt', 'report.md', 'sheets/ship.md']) assert.equal(items[`${d}/${keep}`], undefined, keep);
  const r = apply({ map, vault: v, today: '2026-11-10', dest: snapNew() });
  assert.equal(r.skipped.length, 0);
  put(v, `${d}/evidence/final/full-suite.txt`, `${read(v, `${d}/evidence/final/full-suite.txt`)}${'x'.repeat(21000)}`);
  assert.equal(byPath(scan({ vault: v, now: NOW }))[`${d}/evidence/final/full-suite.txt`], undefined, 'a reduced file is not reduced again');
  const reduced = read(v, `${d}/evidence/final/full-suite.txt`);
  assert.match(reduced, /^pruned 2026-11-10 \(plan 039\)/);
  assert.match(reduced, /FAIL src\/a\.test\.ts/);
  assert.match(reduced, /Tests: {7}1 failed/);
  assert.doesNotMatch(reduced, /node_modules\/x\.js/);
  assert.ok(!exists(v, `${d}/work/tsc-head.txt`) && !exists(v, `${d}/work/g2-gate.json`) && !exists(v, `${d}/work/empty.txt`));
  assert.ok(exists(v, `${d}/work/context-map.md`) && exists(v, `${d}/evidence/pinned.txt`));
});

test('a browser trace a record does not cite is deleted; a cited one stays', T, () => {
  const v = vault();
  // A bare name cites too (the check is conservative), so the cited trace has its own name.
  // A sibling path (work/fix/options.md) does not cite its folder; a folder named as one (work/fix/held/) does.
  const d = run(v, 'ABC-9', 'ticket-tester-r1', 'done', [ev({ id: 'E-1', artifact: 'evidence/kept/login.trace' }), ev({ id: 'E-2', artifact: 'work/fix/options.md' }), ev({ id: 'E-3', claim: 'see work/fix/held/ for the trace' })]);
  put(v, `${d}/work/fix/options.md`, '# options');
  put(v, `${d}/work/fix/held/held.trace`, 'x');
  put(v, `${d}/work/fix/trace08/0-trace.trace`, 'x');
  put(v, `${d}/work/fix/trace08/0-trace.network`, 'x');
  put(v, `${d}/work/fix/trace08/resources/76e458fb952f1376886024325958d4d1c37ddeb6`, 'x');
  put(v, `${d}/work/fix/trace08/resources/page@1-17.jpeg`, 'x'); // a trace's screenshot is the trace, not an image of value
  put(v, `${d}/evidence/panel.png`, 'x');
  put(v, `${d}/evidence/kept/login.trace`, 'x');
  const got = scan({ vault: v, now: NOW }).items.filter((i) => i.class === 'raw').map((i) => `${i.action} ${i.path.slice(d.length + 1)}`).sort();
  assert.deepEqual(got, ['delete work/fix/trace08/0-trace.network', 'delete work/fix/trace08/0-trace.trace', 'delete work/fix/trace08/resources/76e458fb952f1376886024325958d4d1c37ddeb6', 'delete work/fix/trace08/resources/page@1-17.jpeg']);
});

test('an open run is never touched', T, () => {
  const v = vault();
  const d = run(v, 'ABC-2', 'bug-resolution-r1', 'waiting-human');
  put(v, `${d}/work/tsc-head.txt`, big('tsc'));
  assert.deepEqual(scan({ vault: v, now: NOW }).items, []);
});

test('a merged ticket keeps its core files, sheets, ship bodies, pins, G1.md and repro/, still passes the layout check, and is marked pruned', T, () => {
  const v = vault();
  const d = run(v, 'ABC-3', 'bug-resolution-r1', 'done', [
    ev({ id: 'E-1', artifact: 'evidence/E-1.md' }),
    JSON.stringify({ ts: '2026-11-05T10:00:00Z', kind: 'gate', id: 'G2', result: 'waiting', sheet: 'go-ahead' }),
    JSON.stringify({ ts: '2026-11-05T10:00:00Z', kind: 'side_effect', action: 'pr', target: 'o/fe#1', host_id: '1', body: 'ship/pr-body.md' }),
    JSON.stringify({ ts: '2026-11-05T10:00:00Z', kind: 'artifact', path: 'evidence/pinned.txt', sha256: 'x' }),
  ]);
  const t = run(v, 'ABC-3', 'ticket-tester-r1', 'done');
  remote(v, 'ABC-3', ['merged', 'closed']);
  // Plan 056 2b: G1.md and repro/ stay too (the coverage citations and the fidelity judge's calibration input).
  const kept = ['report.md', 'intake.md', 'final-message.md', 'verification/ac-matrix.md', 'sheets/go-ahead.md', 'ship/pr-body.md', 'evidence/pinned.txt', 'evidence/G1.md', 'evidence/repro/cart.repro.spec.ts', 'evidence/repro/attempts.md'];
  for (const f of [...kept, 'evidence/E-1.md', 'work/context-map.md', 'subagents/map.txt', 'verification/rows.md']) put(v, `${d}/${f}`, `# ${f}`);
  put(v, `${t}/report.md`, '# verdict');
  const map = scan({ vault: v, now: NOW });
  assert.ok(map.items.every((i) => i.class === 'merged'));
  apply({ map, vault: v, today: '2026-11-10', dest: snapNew() });
  for (const f of ['state.yaml', 'ledger.jsonl', ...kept]) assert.ok(exists(v, `${d}/${f}`), f);
  for (const f of ['evidence/E-1.md', 'work', 'subagents', 'verification/rows.md']) assert.ok(!exists(v, `${d}/${f}`), f);
  assert.match(read(v, `${d}/state.yaml`), /^pruned: "2026-11-10"$/m);
  assert.match(read(v, `${t}/state.yaml`), /^pruned: "2026-11-10"$/m);
  const entries = read(v, `${d}/ledger.jsonl`).trim().split('\n').map((l, i) => ({ ...JSON.parse(l), line: i + 1 }));
  assert.deepEqual(layoutErrors(path.join(v, d), { layout: 2 }, entries), [], 'the waiting sheet and the ship body are still there');
  assert.deepEqual(missingCore(path.join(v, d)), []);
  assert.deepEqual(scan({ vault: v, now: NOW }).items, [], 'a pruned run is not listed again');
});

test('a merged ticket keeps the audit records: briefs, review rounds, findings, final.md, the design record and refusals (plan 077 M11)', T, () => {
  const v = vault();
  const d = run(v, 'ABC-7', 'feature-development-r1', 'done');
  remote(v, 'ABC-7', ['merged']);
  const audit = ['subagents/executor-brief.md', 'subagents/review-r1.txt', 'subagents/review-r2.txt', 'evidence/F1.md', 'evidence/Q2.md', 'evidence/final.md', 'verification/design-parity.md', 'refusals.jsonl'];
  const gone = ['subagents/executor-report.txt', 'subagents/review-brief.txt', 'evidence/E-9.md', 'evidence/F1.txt', 'verification/other.md', 'work/notes.md'];
  for (const f of [...audit, ...gone]) put(v, `${d}/${f}`, `# ${f}`);
  const map = scan({ vault: v, now: NOW });
  apply({ map, vault: v, today: '2026-11-10', dest: snapNew() });
  for (const f of audit) assert.ok(exists(v, `${d}/${f}`), `${f} is kept`);
  for (const f of gone) assert.ok(!exists(v, `${d}/${f}`), `${f} goes`);
});

test('a ticket is not merged while a PR is open, none is merged, or one of its runs is open', T, () => {
  const v = vault();
  run(v, 'ABC-4', 'bug-resolution-r1', 'done'); remote(v, 'ABC-4', ['merged', 'open']);
  run(v, 'ABC-5', 'bug-resolution-r1', 'done'); remote(v, 'ABC-5', ['closed']);
  run(v, 'ABC-6', 'bug-resolution-r1', 'done'); run(v, 'ABC-6', 'bug-resolution-r2', 'active'); remote(v, 'ABC-6', ['merged']);
  run(v, 'ABC-7', 'bug-resolution-r1', 'done');
  for (const s of ['ABC-4', 'ABC-5', 'ABC-6', 'ABC-7']) put(v, `projects/a/tickets/${s}/runs/bug-resolution-r1/report.md`, '# r');
  assert.deepEqual(scan({ vault: v, now: NOW }).items.filter((i) => i.class === 'merged'), []);
});

test('an eval workspace with a benchmark and nothing new for 3 days loses its viewer and outputs only', T, () => {
  const v = vault();
  const w = 'metrics/evals/skill-creator/v03-workspace/iteration-2';
  put(v, `${w}/benchmark.json`, '{}');
  put(v, `${w}/review.html`, '<html>');
  put(v, `${w}/case-a/with_skill/grading.json`, '{}');
  put(v, `${w}/case-a/with_skill/outputs/run/evidence/suite.txt`, big('suite'));
  put(v, `${w}/case-a/eval_metadata.json`, '{}');
  const fresh = 'metrics/evals/skill-creator/v05-workspace/iteration-1';
  put(v, `${fresh}/benchmark.json`, '{}');
  put(v, `${fresh}/review.html`, '<html>', new Date(NOW - DAY));
  const map = scan({ vault: v, now: NOW });
  assert.deepEqual(map.items.filter((i) => i.class === 'evals').map((i) => i.path).sort(), [`${w}/case-a/with_skill/outputs`, `${w}/review.html`]);
  apply({ map, vault: v, today: '2026-11-10', dest: snapNew() });
  assert.ok(exists(v, `${w}/benchmark.json`) && exists(v, `${w}/case-a/with_skill/grading.json`) && exists(v, `${w}/case-a/eval_metadata.json`));
  assert.ok(!exists(v, `${w}/review.html`) && !exists(v, `${w}/case-a/with_skill/outputs`) && exists(v, `${fresh}/review.html`));
});

test('a .tmp older than a day whose writer is gone is listed; a live writer\'s is not', T, () => {
  const v = vault();
  put(v, 'local/run-log-cursor.json.999999.ab12cd34.tmp', 'x');
  put(v, `local/run-log-cursor.json.${process.pid}.ab12cd34.tmp`, 'x');
  put(v, 'local/fresh.json.999998.tmp', 'x', new Date(NOW - 3600000));
  assert.deepEqual(scan({ vault: v, now: NOW }).items.filter((i) => i.class === 'tmp').map((i) => i.path), ['local/run-log-cursor.json.999999.ab12cd34.tmp']);
});

test('apply skips an entry that changed since the scan', T, () => {
  const v = vault();
  const d = run(v, 'ABC-8', 'bug-resolution-r1', 'done');
  put(v, `${d}/work/tsc.txt`, big('tsc'));
  const map = scan({ vault: v, now: NOW });
  put(v, `${d}/work/tsc.txt`, big('tsc changed'), new Date(NOW));
  const r = apply({ map, vault: v, today: '2026-11-10', dest: snapNew() });
  assert.equal(r.skipped.length, 1);
  assert.ok(exists(v, `${d}/work/tsc.txt`));
});

test('apply skips an entry whose action changed since the scan, and a reduced .json still parses', T, () => {
  const v = vault();
  const d = run(v, 'ABC-10', 'bug-resolution-r1', 'done', [ev({ id: 'E-2', artifact: 'evidence/e2e/full.json' })]);
  put(v, `${d}/work/lint.txt`, big('lint'));
  put(v, `${d}/evidence/e2e/full.json`, JSON.stringify({ suites: big('e2e').split('\n') }, null, 2));
  const map = scan({ vault: v, now: NOW });
  assert.equal(byPath(map)[`${d}/work/lint.txt`].action, 'delete');
  put(v, `${d}/report.md`, 'see work/lint.txt'); // now cited: a delete became a reduce
  const r = apply({ map, vault: v, today: '2026-11-10', dest: snapNew() });
  assert.deepEqual(r.skipped.map((s) => s.path), [`${d}/work/lint.txt`]);
  assert.ok(exists(v, `${d}/work/lint.txt`));
  const j = JSON.parse(read(v, `${d}/evidence/e2e/full.json`));
  assert.match(j.pruned, /^pruned 2026-11-10 \(plan 039\)/);
  assert.ok(j.lines.some((l) => /Tests: +1 failed/.test(l)));
});

// Plan 078 decision 3: a deletion needs a snapshot of this run, newer than the map, because that snapshot is the only
// copy of what apply removes.
test('apply refuses without a snapshot newer than the map, and touches nothing', T, () => {
  const v = vault();
  const d = run(v, 'ABC-11', 'bug-resolution-r1', 'done');
  put(v, `${d}/work/tsc.txt`, big('tsc'));
  const map = scan({ vault: v, now: NOW });
  assert.throws(() => apply({ map, vault: v, today: '2026-11-10', dest: backups() }), /no snapshot/);
  assert.throws(() => apply({ map, vault: v, today: '2026-11-10', dest: backups(NOW - DAY) }), /older than the map/);
  assert.throws(() => apply({ map: { ...map, made: undefined }, vault: v, today: '2026-11-10', dest: snapNew() }), /scan time/);
  assert.ok(exists(v, `${d}/work/tsc.txt`), 'nothing is deleted on a refusal');
  const r = apply({ map, vault: v, today: '2026-11-10', dest: snapNew() });
  assert.equal(r.done.length, 1);
  assert.ok(!exists(v, `${d}/work/tsc.txt`));
});

// Plan 086 S12: the C4 and C6 hand deletes go through prune.mjs, with its snapshot refusal and recheck. Each test has
// its own temp folder, home and Core: a test never reaches this machine's.
const DEAD = 999999; // not a multiple of 4, so never a Windows PID; the .tmp test above relies on it too
const ago = (days) => new Date(NOW - days * DAY);
/** Files under root/rel at mtime, and every folder from rel down at the same time. */
function tree(root, rel, mtime, files = ['notes.md']) {
  for (const f of files) put(root, `${rel}/${f}`, 'x', mtime);
  const age = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) if (e.isDirectory()) age(path.join(d, e.name)); fs.utimesSync(d, mtime, mtime); };
  age(path.join(root, ...rel.split('/')));
}
function machine() {
  const temp = vault(); const home = vault(); const core = vault();
  fs.mkdirSync(path.join(home, '.claude', 'sessions'), { recursive: true });
  for (const d of ['changes', 'docs', 'playbooks', 'evals']) fs.mkdirSync(path.join(core, d));
  return { temp, home, core, env: {} }; // env: {}, so no CLAUDE_CONFIG_DIR of this machine's session reaches the scan
}
const liveSession = (home, id) => put(home, `.claude/sessions/${process.pid}.json`, JSON.stringify({ pid: process.pid, sessionId: id }));
const of = (map, ...cls) => map.items.filter((i) => cls.includes(i.class)).map((i) => i.path).sort();

test('C4: an old scratchpad and a dead browser output folder are listed; apply refuses without a snapshot, then deletes them', T, () => {
  const v = vault(); const m = machine();
  tree(m.temp, 'claude/proj-a/old-session', ago(10), ['scratchpad/notes.md']);
  tree(m.temp, 'claude/proj-a/fresh-session', ago(2), ['scratchpad/notes.md']);
  tree(m.temp, 'claude/proj-a/live-session', ago(20), ['scratchpad/notes.md']);
  liveSession(m.home, 'live-session');
  tree(m.temp, `eos/mcp/${DEAD}`, ago(2), ['page.yml']);
  tree(m.temp, `eos/mcp/${process.pid}`, ago(5), ['page.yml']);
  tree(m.temp, 'eos/mcp/999998', new Date(NOW - 3600000), ['page.yml']);
  tree(m.temp, 'eos/mcp/not-a-pid', ago(5), ['page.yml']);
  const map = scan({ vault: v, now: NOW, ...m });
  assert.deepEqual(of(map, 'scratchpad', 'mcp'), ['claude/proj-a/old-session', `eos/mcp/${DEAD}`]);
  assert.ok(map.items.filter((i) => i.class !== 'evaldir').every((i) => i.root === 'temp' && i.action === 'delete-dir'));
  assert.throws(() => apply({ map, vault: v, now: NOW, dest: backups(), ...m }), /no snapshot/);
  assert.throws(() => apply({ map, vault: v, now: NOW, dest: backups(NOW - DAY), ...m }), /older than the map/);
  assert.ok(exists(m.temp, 'claude/proj-a/old-session/scratchpad/notes.md') && exists(m.temp, `eos/mcp/${DEAD}/page.yml`), 'nothing is deleted on a refusal');
  const r = apply({ map, vault: v, now: NOW, dest: snapNew(), ...m, classes: ['scratchpad', 'mcp'] });
  assert.deepEqual(r.skipped, []);
  assert.ok(!exists(m.temp, 'claude/proj-a/old-session') && !exists(m.temp, `eos/mcp/${DEAD}`));
  for (const kept of ['claude/proj-a/fresh-session', 'claude/proj-a/live-session', `eos/mcp/${process.pid}`, 'eos/mcp/999998', 'eos/mcp/not-a-pid']) assert.ok(exists(m.temp, kept), kept);
});

test('C4: no scratchpad is a candidate without a readable session registry, and none without a temp folder given', T, () => {
  const v = vault(); const m = machine();
  tree(m.temp, 'claude/proj-a/old-session', ago(10));
  put(m.home, '.claude/sessions/123.json', '{not json');
  assert.deepEqual(of(scan({ vault: v, now: NOW, ...m }), 'scratchpad'), []);
  assert.deepEqual(of(scan({ vault: v, now: NOW, temp: m.temp, core: m.core }), 'scratchpad'), [], 'no home: no session provably gone');
  assert.deepEqual(scan({ vault: v, now: NOW, core: m.core }).items, []);
});

test('C4: the session registry is read from the harness config folder too; a registry with no .json file makes no scratchpad a candidate (plan 086 R4)', T, () => {
  const v = vault(); const m = machine();
  tree(m.temp, 'claude/proj-a/old-session', ago(10));
  tree(m.temp, 'claude/proj-a/live-session', ago(20));
  put(m.home, '.claude/sessions/4242.key', 'secret'); // this machine's ~/.claude/sessions: .key files only
  assert.deepEqual(of(scan({ vault: v, now: NOW, ...m }), 'scratchpad'), [], 'a registry with no .json file proves no session gone');
  const cfg = path.join(vault(), 'profA'); // an Orca profile (nested in its own root, so no sibling is this machine's): <profile>/home/sessions/<pid>.json
  put(cfg, `home/sessions/${process.pid}.json`, JSON.stringify({ pid: process.pid, sessionId: 'live-session' }));
  const env = { CLAUDE_CONFIG_DIR: cfg };
  assert.deepEqual(of(scan({ vault: v, now: NOW, ...m, env }), 'scratchpad'), ['claude/proj-a/old-session']);
  const cfg2 = path.join(vault(), 'profA'); // a config folder keeping them under sessions/ directly
  fs.mkdirSync(cfg2, { recursive: true });
  put(cfg2, `sessions/${process.pid}.json`, JSON.stringify({ pid: process.pid, sessionId: 'live-session' }));
  assert.deepEqual(of(scan({ vault: v, now: NOW, ...m, env: { CLAUDE_CONFIG_DIR: cfg2 } }), 'scratchpad'), ['claude/proj-a/old-session']);
  const home2 = vault(); // <home>/sessions
  put(home2, `sessions/${process.pid}.json`, JSON.stringify({ pid: process.pid, sessionId: 'live-session' }));
  assert.deepEqual(of(scan({ vault: v, now: NOW, ...m, home: home2 }), 'scratchpad'), ['claude/proj-a/old-session']);
});

test('C4: a live session of a sibling profile (<root>/profB/home/sessions) keeps its scratchpad out (review of plan 086)', T, () => {
  const v = vault(); const m = machine();
  tree(m.temp, 'claude/proj-a/old-session', ago(10));
  tree(m.temp, 'claude/proj-a/sibling-live', ago(10));
  tree(m.temp, 'claude/proj-a/own-live', ago(10));
  const root = vault(); // mimics <claude-profiles>: profA is this session's, profB a sibling, both with a home/ folder
  put(root, `profA/home/sessions/${process.pid}.json`, JSON.stringify({ pid: process.pid, sessionId: 'own-live' }));
  put(root, `profB/home/sessions/${process.pid + 1}.json`, JSON.stringify({ pid: process.pid, sessionId: 'sibling-live' }));
  put(root, `profC/sessions/${process.pid + 2}.json`, JSON.stringify({ pid: DEAD, sessionId: 'dead-one' }));
  fs.mkdirSync(path.join(root, 'profD')); // a sibling with no sessions folder: skipped, no failure
  put(root, 'not-a-folder.txt', 'x');
  const env = { CLAUDE_CONFIG_DIR: path.join(root, 'profA', 'home') };
  assert.deepEqual(of(scan({ vault: v, now: NOW, ...m, env }), 'scratchpad'), ['claude/proj-a/old-session']);
  const env2 = { CLAUDE_CONFIG_DIR: path.join(root, 'profA') }; // the config folder without its home/ part
  assert.deepEqual(of(scan({ vault: v, now: NOW, ...m, env: env2 }), 'scratchpad'), ['claude/proj-a/old-session']);
});

test('C4: no session registry at all: no scratchpad is a candidate', T, () => {
  const v = vault(); const m = machine();
  fs.rmSync(path.join(m.home, '.claude'), { recursive: true });
  tree(m.temp, 'claude/proj-a/old-session', ago(10));
  assert.deepEqual(of(scan({ vault: v, now: NOW, ...m }), 'scratchpad'), []);
});

test('C4 and C6: a folder holding a link is never a candidate (a delete could reach through it)', T, (ctx) => {
  const v = vault(); const m = machine();
  liveSession(m.home, 'some-live-one');
  tree(m.temp, 'claude/proj-a/with-link', ago(10));
  tree(m.temp, 'claude/proj-a/plain', ago(10));
  tree(v, 'metrics/evals/core/with-link', ago(40), ['benchmark.json']);
  tree(v, 'metrics/evals/core/plain', ago(40), ['benchmark.json']);
  const elsewhere = vault(); put(elsewhere, 'precious.md', 'x', ago(60)); fs.utimesSync(elsewhere, ago(60), ago(60)); // old, so only the link itself keeps its folder out
  const links = [path.join(m.temp, 'claude/proj-a/with-link/link'), path.join(v, 'metrics/evals/core/with-link/link')];
  try { for (const l of links) fs.symlinkSync(elsewhere, l, 'junction'); } catch (e) { for (const l of links) fs.rmSync(l, { force: true }); ctx.skip(`this platform refuses to create a link here: ${e.code}`); return; }
  fs.utimesSync(path.dirname(links[0]), ago(10), ago(10)); fs.utimesSync(path.dirname(links[1]), ago(40), ago(40)); // making a link touched its folder
  try {
    const map = scan({ vault: v, now: NOW, ...m });
    assert.deepEqual(of(map, 'scratchpad'), ['claude/proj-a/plain']);
    assert.deepEqual(of(map, 'evaldir'), ['metrics/evals/core/plain']);
  } finally { for (const l of links) { try { fs.rmdirSync(l); } catch { fs.rmSync(l, { force: true }); } } }
  assert.ok(exists(elsewhere, 'precious.md'));
});

test('apply acts only on the classes --classes names; the new classes need naming, the old ones apply without it', T, () => {
  const v = vault(); const m = machine();
  tree(m.temp, 'claude/proj-a/old-session', ago(10));
  tree(m.temp, `eos/mcp/${DEAD}`, ago(3), ['page.yml']);
  tree(v, 'metrics/evals/core/old-uncited', ago(40), ['benchmark.json']);
  put(v, 'local/run-log-cursor.json.999999.ab12cd34.tmp', 'x');
  liveSession(m.home, 'some-live-one');
  const map = scan({ vault: v, now: NOW, ...m });
  assert.deepEqual(map.items.map((i) => i.class).sort(), ['evaldir', 'mcp', 'scratchpad', 'tmp']);
  // no --classes: the old class applies, the three new ones are left untouched and reported
  const r1 = apply({ map, vault: v, now: NOW, dest: snapNew(), ...m });
  assert.deepEqual(r1.done.map((i) => i.class), ['tmp']);
  assert.equal(r1.skipped.length, 3);
  assert.ok(r1.skipped.every((s) => /only when named in --classes/.test(s.reason)));
  assert.ok(!exists(v, 'local/run-log-cursor.json.999999.ab12cd34.tmp'));
  for (const kept of ['claude/proj-a/old-session', `eos/mcp/${DEAD}`]) assert.ok(exists(m.temp, kept), kept);
  assert.ok(exists(v, 'metrics/evals/core/old-uncited/benchmark.json'));
  // --classes scratchpad: the mcp and evaldir entries of the same map survive
  const r2 = apply({ map, vault: v, now: NOW, dest: snapNew(), ...m, classes: ['scratchpad'] });
  assert.deepEqual(r2.done.map((i) => i.class), ['scratchpad']);
  assert.ok(r2.skipped.some((s) => s.path === `eos/mcp/${DEAD}` && /not named in --classes/.test(s.reason)));
  assert.ok(!exists(m.temp, 'claude/proj-a/old-session'));
  assert.ok(exists(m.temp, `eos/mcp/${DEAD}/page.yml`) && exists(v, 'metrics/evals/core/old-uncited/benchmark.json'));
  assert.throws(() => apply({ map, vault: v, now: NOW, dest: snapNew(), ...m, classes: ['scratchpad', 'bogus'] }), /unknown class bogus/);
});

test('C4: apply skips an entry that changed since the scan: a newer file, or its session or PID live again', T, () => {
  const v = vault(); const m = machine();
  liveSession(m.home, 'unrelated-live-one'); // a registry with one live session: the others are provably gone
  for (const s of ['grew', 'touched', 'resumed', 'kept']) tree(m.temp, `claude/proj-a/${s}`, ago(10));
  tree(m.temp, `eos/mcp/${DEAD}`, ago(3), ['page.yml']);
  const map = scan({ vault: v, now: NOW, ...m });
  assert.equal(map.items.length, 5);
  put(m.temp, 'claude/proj-a/grew/new.md', 'x', ago(0)); // written to again: no longer older than 7 days
  tree(m.temp, 'claude/proj-a/touched', ago(9), ['later.md']); // still old, but not what the owner saw
  liveSession(m.home, 'resumed');
  const dead = map.items.find((i) => i.class === 'mcp');
  tree(m.temp, `eos/mcp/${process.pid}`, ago(3), ['page.yml']);
  const answered = { ...map, items: [...map.items, { ...dead, path: `eos/mcp/${process.pid}` }] }; // a live PID's folder in the map
  const r = apply({ map: answered, vault: v, now: NOW, dest: snapNew(), ...m, classes: ['scratchpad', 'mcp'] });
  assert.deepEqual(Object.fromEntries(r.skipped.map((s) => [s.path, s.reason])), {
    'claude/proj-a/grew': 'no longer in its class', 'claude/proj-a/touched': 'changed since the scan',
    'claude/proj-a/resumed': 'no longer in its class', [`eos/mcp/${process.pid}`]: 'no longer in its class',
  });
  for (const s of ['grew', 'touched', 'resumed']) assert.ok(exists(m.temp, `claude/proj-a/${s}`), s);
  assert.ok(exists(m.temp, `eos/mcp/${process.pid}/page.yml`));
  assert.ok(!exists(m.temp, 'claude/proj-a/kept') && !exists(m.temp, `eos/mcp/${DEAD}`));
});

test('C6: a folder older than 30 days that nothing cites is listed; a younger or cited one is not; apply refuses without a snapshot', T, () => {
  const v = vault(); const m = machine();
  tree(v, 'metrics/evals/core/old-uncited', ago(40), ['benchmark.json', 'trial-1/transcript.jsonl']);
  put(v, 'metrics/evals/core/old-uncited/notes.md', 'old-uncited: its own name does not cite it', ago(40));
  fs.utimesSync(path.join(v, 'metrics/evals/core/old-uncited'), ago(40), ago(40));
  tree(v, 'metrics/evals/core/young', ago(10), ['benchmark.json']);
  tree(v, 'metrics/evals/core/cited-by-vault', ago(40), ['benchmark.json']);
  tree(v, 'metrics/evals/skill/cited-by-core', ago(40), ['benchmark.json']);
  put(v, 'projects/a/tickets/ABC-1/report.md', 'numbers in metrics/evals/core/cited-by-vault/benchmark.json');
  put(m.core, 'changes/090-x/plan.md', 'see the cited-by-core folder');
  const map = scan({ vault: v, now: NOW, ...m });
  assert.deepEqual(of(map, 'evaldir'), ['metrics/evals/core/old-uncited']);
  assert.deepEqual(map.cited.map((c) => [c.path, c.citedBy]).sort(), [
    ['metrics/evals/core/cited-by-vault', ['projects/a/tickets/ABC-1/report.md']],
    ['metrics/evals/skill/cited-by-core', ['core:changes/090-x/plan.md']],
  ]);
  assert.throws(() => apply({ map, vault: v, now: NOW, dest: backups(), ...m, classes: ['evaldir'] }), /no snapshot/);
  assert.ok(exists(v, 'metrics/evals/core/old-uncited/benchmark.json'), 'nothing is deleted on a refusal');
  const r = apply({ map, vault: v, now: NOW, dest: snapNew(), ...m, classes: ['evaldir'] });
  assert.deepEqual(r.done.map((i) => i.path), ['metrics/evals/core/old-uncited']);
  assert.ok(!exists(v, 'metrics/evals/core/old-uncited'));
  for (const kept of ['young', 'cited-by-vault']) assert.ok(exists(v, `metrics/evals/core/${kept}/benchmark.json`), kept);
  assert.ok(exists(v, 'metrics/evals/skill/cited-by-core/benchmark.json'));
});

test('C6: a folder cited only by a file under Core evals/ is listed under cited, never as an entry', T, () => {
  const v = vault(); const m = machine();
  tree(v, 'metrics/evals/core/cited-by-evals', ago(40), ['benchmark.json']);
  put(m.core, 'evals/cron/RESULTS.md', 'numbers in the cited-by-evals folder');
  const map = scan({ vault: v, now: NOW, ...m });
  assert.deepEqual(of(map, 'evaldir'), []);
  assert.deepEqual(map.cited.map((c) => [c.path, c.citedBy]), [['metrics/evals/core/cited-by-evals', ['core:evals/cron/RESULTS.md']]]);
});

test('C6: a folder cited after the scan is skipped at apply', T, () => {
  const v = vault(); const m = machine();
  tree(v, 'metrics/evals/core/late-cite', ago(40), ['benchmark.json']);
  const map = scan({ vault: v, now: NOW, ...m });
  assert.deepEqual(of(map, 'evaldir'), ['metrics/evals/core/late-cite']);
  put(m.core, 'docs/notes.md', 'the late-cite run is the baseline');
  const r = apply({ map, vault: v, now: NOW, dest: snapNew(), ...m, classes: ['evaldir'] });
  assert.deepEqual(r.skipped, [{ path: 'metrics/evals/core/late-cite', reason: 'no longer in its class' }]);
  assert.ok(exists(v, 'metrics/evals/core/late-cite/benchmark.json'));
});

test('apply deletes only the saved map\'s entries: never one left out, never a path outside its root', T, () => {
  const v = vault(); const m = machine();
  liveSession(m.home, 'unrelated-live-one');
  tree(v, 'metrics/evals/core/answered', ago(40), ['benchmark.json']);
  tree(v, 'metrics/evals/core/not-answered', ago(40), ['benchmark.json']);
  tree(m.temp, 'claude/proj-a/answered', ago(10));
  tree(m.temp, 'claude/proj-a/not-answered', ago(10));
  put(m.temp, 'outside.txt', 'x');
  const map = scan({ vault: v, now: NOW, ...m });
  assert.equal(map.items.length, 4);
  const ans = map.items.filter((i) => i.path.endsWith('/answered'));
  const tampered = [{ ...ans[0], path: '../outside' }, { ...ans[1], path: '../outside.txt' }];
  const r = apply({ map: { ...map, items: [...ans, ...tampered] }, vault: v, now: NOW, dest: snapNew(), ...m, classes: ['scratchpad', 'evaldir'] });
  assert.deepEqual(r.done.map((i) => i.path).sort(), ['claude/proj-a/answered', 'metrics/evals/core/answered']);
  assert.deepEqual(r.skipped.map((s) => s.reason), ['outside its root', 'outside its root']);
  assert.ok(exists(v, 'metrics/evals/core/not-answered') && exists(m.temp, 'claude/proj-a/not-answered') && exists(m.temp, 'outside.txt'));
  const other = apply({ map: { ...map, items: ans }, vault: v, now: NOW, dest: snapNew(), ...m, temp: vault(), classes: ['scratchpad', 'evaldir'] });
  assert.ok(other.skipped.some((s) => s.reason === 'the map\'s temp folder is not this one'));
});

test('summarize keeps failures, errors and counts, capped, and drops the stack noise', T, () => {
  const s = summarize(big('x'), { size: 99999, today: '2026-11-10' });
  assert.ok(Buffer.byteLength(s) <= 20 * 1024);
  assert.match(s, /FAIL src\/a\.test\.ts/);
  assert.doesNotMatch(s, /node_modules/);
});
