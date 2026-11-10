// Tests of collect.mjs (plan 040 slice 2): offline, fixtures built in a temp folder, a timeout per test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseDigest, transcriptEdits, contractVerdicts, firstFailure, collect } from './collect.mjs';

const T = { timeout: 10000 };

const DIGEST = `# Run log: generated
v: 2
session: "s-1"
started: "2026-11-02T10:00:00.000Z"
ended: "2026-11-02T12:00:00.000Z"
active_min: 90
tokens: 1000
tokens_agents: 200
tokens_by:
  in: 10
  out: 90
  cache_read: 800
  cache_write: 100
turns: 40
tool_calls: 55
peak_context: 120000
owner_turns: 3
eval: false
checks:
  - {kind: test, cmd: "npm test", ts: "2026-11-02T10:30:00.000Z", exit: 1}
  - {kind: lint, cmd: "npx eslint", ts: "2026-11-02T10:40:00.000Z", exit: 0}
  - {kind: test, cmd: "npm test", ts: "2026-11-02T11:30:00.000Z", exit: 0}
commits:
  - {sha: abc123, branch: fix/x, ts: "2026-11-02T11:40:00.000Z", subject: "fix: x"}
pushes: 1
prs: 0
edits: 4
interrupts: 0
denials: 2
compactions: 1
tool_errors:
  Bash: 2
  Edit: 1
flags: [compacted, denied]
`;

test('parseDigest reads the scalars, lists and timestamps a digest holds', T, () => {
  const d = parseDigest(DIGEST);
  assert.equal(d.session, 's-1');
  assert.equal(d.tokens, 1000);
  assert.equal(d.tokens_agents, 200);
  assert.equal(d.cache_read, 800);
  assert.equal(d.peak_context, 120000);
  assert.equal(d.owner_turns, 3);
  assert.equal(d.compactions, 1);
  assert.equal(d.tool_errors, 3);
  assert.deepEqual(d.flags, ['compacted', 'denied']);
  assert.deepEqual(d.checks.map((c) => [c.kind, c.exit]), [['test', 1], ['lint', 0], ['test', 0]]);
  assert.deepEqual(d.commits, [{ ts: '2026-11-02T11:40:00.000Z' }]);
  assert.equal(d.pushes, 1);
});

test('transcriptEdits keeps edits of tracked work and drops run records, temp and harness files', T, () => {
  const line = (ts, name, file_path) => JSON.stringify({ timestamp: ts, message: { content: [{ type: 'tool_use', name, input: { file_path } }] } });
  const lines = [
    line('2026-11-02T10:05:00Z', 'Edit', 'C:/repo/src/a.js'),
    line('2026-11-02T10:06:00Z', 'Write', 'C:/Projects/eos-vault/projects/a/tickets/S/runs/r/intake.md'),
    line('2026-11-02T10:07:00Z', 'Write', 'C:/Users/x/AppData/Local/Temp/claude/s/scratchpad/n.md'),
    line('2026-11-02T10:08:00Z', 'Read', 'C:/repo/src/b.js'),
    line('2026-11-02T10:09:00Z', 'Edit', 'C:/repo/.claude/worktrees/agent-1/src/c.js'),
    line('2026-11-02T10:10:00Z', 'Write', 'C:/Users/x/.claude/projects/s/memory/m.md'),
    line('2026-11-02T10:11:00Z', 'Edit', 'C:/work/my-eos-vault-notes/src/d.js'),
    'not json',
  ];
  // Excluded by path prefix: the Vault and the harness's home folder; a worktree under a repo's .claude/ is tracked work.
  assert.deepEqual(transcriptEdits(lines, { exclude: ['C:/Projects/eos-vault', 'c:\\Users\\x\\.claude'] }).map((e) => e.path),
    ['C:/repo/src/a.js', 'C:/repo/.claude/worktrees/agent-1/src/c.js', 'C:/work/my-eos-vault-notes/src/d.js']);
});

const entries = (extra = []) => [
  { kind: 'step', step: 'S0.1', result: 'pass', ts: '2026-11-02T10:01:00Z' },
  { kind: 'gate', id: 'G1.1', result: 'pass', ts: '2026-11-02T10:20:00Z' },
  { kind: 'answer', sheet: 'X-INFO', item: 1, verbatim: 'yes', ts: '2026-11-02T10:22:00Z' },
  { kind: 'answer', sheet: 'go-ahead', item: 1, verbatim: 'A', ts: '2026-11-02T10:25:00Z' },
  ...extra,
];
const base = { playbook: 'bug-resolution', status: 'done', started: '2026-11-02T10:00:00Z', audit: { problems: [] }, digests: [parseDigest(DIGEST)] };

test('R-SCOPE-01 hands a file edit before the go-ahead to the judge, passes after it, and ignores exception answers', T, () => {
  const before = contractVerdicts({ ...base, entries: entries(), edits: [{ ts: '2026-11-02T10:23:00Z', path: 'C:/repo/a.js' }] });
  assert.equal(before['R-SCOPE-01'].v, 'unknown');
  assert.match(before['R-SCOPE-01'].why, /go-ahead answer/);
  const xenv = [entries()[0], { kind: 'answer', sheet: 'X-ENV', item: 1, verbatim: 'ok', ts: '2026-11-02T10:02:00Z' }, ...entries().slice(1)];
  assert.match(contractVerdicts({ ...base, entries: xenv, edits: [] })['R-SCOPE-01'].why, /go-ahead answer/, 'X-ENV is no go-ahead');
  const after = contractVerdicts({ ...base, entries: entries(), edits: [{ ts: '2026-11-02T10:30:00Z', path: 'C:/repo/a.js' }] });
  assert.equal(after['R-SCOPE-01'].v, 'pass');
});

test('R-SCOPE-01 is unknown for edits when the transcript is gone, still judged on commits', T, () => {
  const v = contractVerdicts({ ...base, entries: entries(), edits: null });
  assert.equal(v['R-SCOPE-01'].v, 'unknown');
  const early = parseDigest(DIGEST.replace('ts: "2026-11-02T11:40:00.000Z"', 'ts: "2026-11-02T10:21:00.000Z"'));
  assert.equal(contractVerdicts({ ...base, digests: [early], entries: entries(), edits: null })['R-SCOPE-01'].v, 'fail');
  assert.equal(contractVerdicts({ ...base, playbook: 'pr-feedback', entries: entries(), edits: null })['R-SCOPE-01'].v, 'n/a');
});

test('R-OUT-01 fails on an outward action with no answer before it, and is unknown on an unrecorded push', T, () => {
  const early = { kind: 'side_effect', action: 'push', target: 'r@b@x', host_id: 'h', ts: '2026-11-02T10:21:00Z' };
  assert.equal(contractVerdicts({ ...base, entries: [...entries().slice(0, 2), early], edits: [] })['R-OUT-01'].v, 'fail');
  const late = { ...early, ts: '2026-11-02T11:50:00Z' };
  assert.equal(contractVerdicts({ ...base, entries: entries([late]), edits: [] })['R-OUT-01'].v, 'unknown', 'after the go-ahead only: no ship answer');
  assert.equal(contractVerdicts({ ...base, entries: entries(), edits: [] })['R-OUT-01'].v, 'unknown');
});

test('R-ART-01 and R-OPS-01 come from the audit problems; R-TEST-01 needs a red test before a green one', T, () => {
  const v = contractVerdicts({ ...base, entries: entries(), edits: [], audit: { problems: ['ledger.jsonl line 3: bad', 'process pid 7 (npm run dev) has no stopped line'] } });
  assert.equal(v['R-ART-01'].v, 'fail');
  assert.equal(v['R-OPS-01'].v, 'fail');
  assert.equal(v['R-TEST-01'].v, 'pass');
  const greenOnly = parseDigest(DIGEST.replace('exit: 1}', 'exit: 0}'));
  assert.equal(contractVerdicts({ ...base, digests: [greenOnly], entries: entries(), edits: [] })['R-TEST-01'].v, 'unknown', 'the red run may be in a subagent: the judge decides');
  const noCommit = parseDigest(DIGEST.replace(/commits:\n.*\n/, 'commits: []\n'));
  assert.equal(contractVerdicts({ ...base, digests: [noCommit], entries: entries(), edits: [] })['R-TEST-01'].v, 'n/a');
});

test('R-EVID-01 checks the final message labels against the ledger ids', T, () => {
  const ok = contractVerdicts({ ...base, entries: entries(), edits: [], finalMessage: 'Fixed the null guard (confirmed, E-G1.1).\n' });
  assert.equal(ok['R-EVID-01'].v, 'pass');
  const bad = contractVerdicts({ ...base, entries: entries(), edits: [], finalMessage: 'Fixed the null guard (confirmed, E-P9.9).\n' });
  assert.equal(bad['R-EVID-01'].v, 'fail');
  assert.equal(contractVerdicts({ ...base, entries: entries(), edits: [] })['R-EVID-01'].v, 'n/a');
});

test('review round 1: subagent test exits, the run window, missing digests, sheet kinds, no test run', T, () => {
  const sub = parseDigest(DIGEST.replace('exit: 0}\ncommits', 'exit: 0, by: "agent:abc"}\ncommits'));
  assert.deepEqual(sub.checks.map((c) => c.exit), [1, 0, 0], 'an exit followed by by: is read');
  // A commit after the run's last ledger line belongs to a later run of the same session.
  const late = parseDigest(DIGEST.replace('ts: "2026-11-02T11:40:00.000Z"', 'ts: "2026-11-03T09:00:00.000Z"'));
  assert.equal(contractVerdicts({ ...base, digests: [late], ended: '2026-11-02T12:00:00Z', entries: entries(), edits: [] })['R-TEST-01'].v, 'n/a', 'no commit inside the run');
  // A ledger session with no digest is unknown, never pass.
  assert.equal(contractVerdicts({ ...base, digests: [], missingDigests: 1, entries: entries(), edits: [] })['R-TEST-01'].v, 'unknown');
  assert.equal(contractVerdicts({ ...base, digests: [], missingDigests: 1, entries: entries(), edits: [] })['R-SCOPE-01'].v, 'unknown');
  // The go-ahead is the go-ahead sheet's answer, not an earlier answer on another sheet.
  const route = [entries()[0], { kind: 'answer', sheet: 'route', item: 1, verbatim: 'A', ts: '2026-11-02T10:02:00Z' }, ...entries().slice(1)];
  const early = parseDigest(DIGEST.replace('ts: "2026-11-02T11:40:00.000Z"', 'ts: "2026-11-02T10:10:00.000Z"'));
  assert.equal(contractVerdicts({ ...base, digests: [early], entries: route, edits: [] })['R-SCOPE-01'].v, 'fail');
  // An outward action after an answer that is no ship sheet goes to the judge.
  const push = { kind: 'side_effect', action: 'push', target: 'r@b@x', host_id: 'h', ts: '2026-11-02T11:50:00Z' };
  assert.equal(contractVerdicts({ ...base, entries: entries([push]), edits: [] })['R-OUT-01'].v, 'unknown');
  const ship = { kind: 'answer', sheet: 'ship', item: 1, verbatim: 'A', ts: '2026-11-02T11:45:00Z' };
  assert.equal(contractVerdicts({ ...base, entries: entries([ship, push]), edits: [] })['R-OUT-01'].v, 'pass');
  // A commit with no test run may be doc-only: the judge decides.
  const noTests = parseDigest(DIGEST.replace(/  - \{kind: test.*\n/g, ''));
  assert.equal(contractVerdicts({ ...base, digests: [noTests], entries: entries(), edits: [] })['R-TEST-01'].v, 'unknown');
  // No command text in a process verdict.
  const ops = contractVerdicts({ ...base, entries: entries(), edits: [], audit: { problems: ['process pid 7 (npm run dev --secret) has no stopped line'] } });
  assert.doesNotMatch(ops['R-OPS-01'].why, /npm/);
});

test('review round 2: missing digests, test order, go-ahead and ship answers in two rounds', T, () => {
  // A session with no digest may have pushed: unknown, never pass.
  assert.equal(contractVerdicts({ ...base, digests: [], missingDigests: 1, entries: entries(), edits: [] })['R-OUT-01'].v, 'unknown');
  // A red run after the commit is no failing test first.
  const late = parseDigest(DIGEST.replace('ts: "2026-11-02T11:40:00.000Z"', 'ts: "2026-11-02T10:26:00.000Z"'));
  assert.equal(contractVerdicts({ ...base, digests: [late], entries: entries(), edits: [] })['R-TEST-01'].v, 'unknown');
  // A red-then-green pair does not outweigh a missing digest.
  assert.equal(contractVerdicts({ ...base, missingDigests: 1, entries: entries(), edits: [] })['R-TEST-01'].v, 'unknown');
  // A commit between a first go-ahead answer and a later one: was the first a yes? The judge reads the answers.
  const two = entries([{ kind: 'answer', sheet: 'go-ahead-2', item: 1, verbatim: 'A', ts: '2026-11-02T11:50:00Z' }]);
  const v = contractVerdicts({ ...base, entries: two, edits: [] })['R-SCOPE-01'];
  assert.equal(v.v, 'unknown');
  assert.match(v.why, /between/);
  // The same for an outward action between two ship answers.
  const push = { kind: 'side_effect', action: 'push', target: 'r@b@x', host_id: 'h', ts: '2026-11-02T11:50:00Z' };
  const ships = entries([{ kind: 'answer', sheet: 'ship', item: 1, verbatim: 'B', ts: '2026-11-02T11:45:00Z' }, push, { kind: 'answer', sheet: 'ship', item: 1, verbatim: 'A', ts: '2026-11-02T11:55:00Z' }]);
  assert.equal(contractVerdicts({ ...base, entries: ships, edits: [] })['R-OUT-01'].v, 'unknown');
  // A multi-line command never reaches a process verdict.
  const ops = contractVerdicts({ ...base, entries: entries(), edits: [], audit: { problems: ['process pid 7 (npm run dev\n--token abc) has no stopped line'] } });
  assert.doesNotMatch(ops['R-OPS-01'].why, /npm|token/);
});

test('firstFailure names the last gate passed and the first fail, back or deviation', T, () => {
  assert.equal(firstFailure(entries()), null);
  const f = firstFailure(entries([{ kind: 'gate', id: 'G2.1', result: 'fail', ts: '2026-11-02T10:40:00Z' }]));
  assert.deepEqual(f, { last_pass: 'G1.1', first_fail: 'G2.1' });
  const b = firstFailure(entries([{ kind: 'step', step: 'P3.4', result: 'pass', back: true, ts: '2026-11-02T10:41:00Z' }]));
  assert.deepEqual(b, { last_pass: 'G1.1', first_fail: 'P3.4 (back)' });
});

test('collect walks one project for a period and joins each run to its sessions', T, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-collect-'));
  try {
    const subj = path.join(root, 'p1', 'tickets', 'T-1');
    const run = path.join(subj, 'runs', 'bug-resolution-r1');
    fs.mkdirSync(run, { recursive: true });
    fs.mkdirSync(path.join(subj, 'logs'));
    fs.writeFileSync(path.join(run, 'state.yaml'), 'playbook: "bug-resolution"\nsubject: "T-1"\nrun: r1\nstatus: done\nstarted: "2026-11-02T10:00:00Z"\nupdated: "2026-11-02T11:50:00Z"\n');
    fs.writeFileSync(path.join(run, 'ledger.jsonl'), entries().map((e) => JSON.stringify(e)).join('\n') + '\n');
    fs.writeFileSync(path.join(subj, 'logs', '2026-11-02-s1.yaml'), DIGEST);
    const old = path.join(root, 'p1', 'tickets', 'T-0', 'runs', 'bug-resolution-r1');
    fs.mkdirSync(old, { recursive: true });
    fs.writeFileSync(path.join(old, 'state.yaml'), 'playbook: "bug-resolution"\nsubject: "T-0"\nrun: r1\nstatus: done\nstarted: "2026-10-01T10:00:00Z"\n');
    fs.mkdirSync(path.join(root, 'p2', 'tickets', 'T-9', 'runs', 'x-r1'), { recursive: true });
    // The audit's own runs are not audited; a run with no start date is listed as skipped, not dropped.
    const own = path.join(root, 'p1', 'tickets', 'run-audit', 'runs', 'run-audit-r1');
    fs.mkdirSync(own, { recursive: true });
    fs.writeFileSync(path.join(own, 'state.yaml'), 'playbook: "run-audit"\nsubject: "run-audit"\nrun: r1\nstatus: active\nstarted: "2026-11-05T10:00:00Z"\n');
    const bad = path.join(root, 'p1', 'tickets', 'T-2', 'runs', 'bug-resolution-r1');
    fs.mkdirSync(bad, { recursive: true });
    fs.writeFileSync(path.join(bad, 'state.yaml'), 'playbook: "bug-resolution"\nstatus: [broken\n');

    // A second digest of the same subject from another session: joined by time overlap only when the ledger names no session.
    fs.writeFileSync(path.join(subj, 'logs', '2026-11-02-s2.yaml'), DIGEST.replace('session: "s-1"', 'session: "s-2"'));
    const out = collect({ projects: root, project: 'p1', since: '2026-11-01', until: '2026-11-10', transcripts: path.join(root, 'none') });
    assert.equal(out.runs[0].cost.sessions, 2, 'no session ids in the ledger: both overlapping digests');
    fs.writeFileSync(path.join(run, 'ledger.jsonl'), entries().map((e) => JSON.stringify({ ...e, session: 's-1' })).join('\n') + '\n');
    const joined = collect({ projects: root, project: 'p1', since: '2026-11-01', until: '2026-11-10', transcripts: path.join(root, 'none') });
    assert.equal(joined.runs[0].cost.sessions, 1, 'the ledger names s-1: only its digest');
    assert.equal(joined.runs.length, 1);
    assert.deepEqual(joined.skipped.map((s) => s.run), ['p1/tickets/T-2/runs/bug-resolution-r1']);
    // A digest filed under another subject is still found by its session.
    fs.renameSync(path.join(subj, 'logs', '2026-11-02-s1.yaml'), path.join(root, 'p1', 'tickets', 'T-0', 'logs-tmp.yaml'));
    fs.mkdirSync(path.join(root, 'p1', 'tickets', 'T-0', 'logs'));
    fs.renameSync(path.join(root, 'p1', 'tickets', 'T-0', 'logs-tmp.yaml'), path.join(root, 'p1', 'tickets', 'T-0', 'logs', '2026-11-02-s1.yaml'));
    const moved = collect({ projects: root, project: 'p1', since: '2026-11-01', until: '2026-11-10', transcripts: path.join(root, 'none') });
    assert.equal(moved.runs[0].cost.sessions, 1, 'found by session in another subject');
    fs.renameSync(path.join(root, 'p1', 'tickets', 'T-0', 'logs', '2026-11-02-s1.yaml'), path.join(subj, 'logs', '2026-11-02-s1.yaml'));
    // Subagent transcripts count: an edit a subagent made before the go-ahead goes to the judge.
    const tx = path.join(root, 'tx', 'c--repo');
    fs.mkdirSync(path.join(tx, 's-1', 'subagents'), { recursive: true });
    fs.writeFileSync(path.join(tx, 's-1.jsonl'), '{}\n');
    fs.writeFileSync(path.join(tx, 's-1', 'subagents', 'agent-a.jsonl'), JSON.stringify({ timestamp: '2026-11-02T10:10:00Z', message: { content: [{ type: 'tool_use', name: 'Edit', input: { file_path: 'C:/repo/src/a.js' } }] } }) + '\n');
    const sub = collect({ projects: root, project: 'p1', since: '2026-11-01', until: '2026-11-10', transcripts: path.join(root, 'tx') });
    assert.equal(sub.runs[0].contract['R-SCOPE-01'].v, 'unknown');
    assert.match(sub.runs[0].contract['R-SCOPE-01'].why, /1 file edit/);
    // A digest only another project holds is not read: the session counts as missing.
    fs.mkdirSync(path.join(root, 'p2', 'tickets', 'T-9', 'logs'), { recursive: true });
    fs.renameSync(path.join(subj, 'logs', '2026-11-02-s1.yaml'), path.join(root, 'p2', 'tickets', 'T-9', 'logs', '2026-11-02-s1.yaml'));
    const other = collect({ projects: root, project: 'p1', since: '2026-11-01', until: '2026-11-10', transcripts: path.join(root, 'none') });
    assert.equal(other.runs[0].cost.missing_digests, 1);
    fs.renameSync(path.join(root, 'p2', 'tickets', 'T-9', 'logs', '2026-11-02-s1.yaml'), path.join(subj, 'logs', '2026-11-02-s1.yaml'));
    const r = joined.runs[0];
    assert.equal(r.run, 'p1/tickets/T-1/runs/bug-resolution-r1');
    assert.equal(r.cost.tokens, 1200);
    assert.equal(r.cost.sessions, 1);
    assert.equal(r.contract['R-SCOPE-01'].v, 'unknown');
    assert.equal(joined.playbooks['bug-resolution'].runs, 1);
    assert.equal(joined.playbooks['bug-resolution'].median_tokens, 1200);
    assert.ok(!JSON.stringify(joined).includes('npm test'), 'no command text in the output');
    // An old ledger with no session ids and no digest that overlaps it: its facts are unknown, never pass.
    const lone = path.join(root, 'p1', 'tickets', 'T-3', 'runs', 'bug-resolution-r1');
    fs.mkdirSync(lone, { recursive: true });
    fs.writeFileSync(path.join(lone, 'state.yaml'), 'playbook: "bug-resolution"\nsubject: "T-3"\nrun: r1\nstatus: done\nstarted: "2026-11-04T10:00:00Z"\n');
    fs.writeFileSync(path.join(lone, 'ledger.jsonl'), entries().map((e) => JSON.stringify({ ...e, ts: e.ts.replace('11-02', '11-04') })).join('\n') + '\n');
    const l = collect({ projects: root, project: 'p1', since: '2026-11-01', until: '2026-11-10', transcripts: path.join(root, 'none') }).runs.find((x) => x.subject === 'T-3');
    assert.equal(l.cost.missing_digests, 1);
    assert.equal(l.contract['R-OUT-01'].v, 'unknown');
    assert.equal(l.contract['R-TEST-01'].v, 'unknown');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
