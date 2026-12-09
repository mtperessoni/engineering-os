// Tests of the read-only counters of collect.mjs (plan 075 slice 1): offline, fixtures in a temp folder, a timeout per test.
// Neutral commands only: `runner` (a check), `suite` (a whole-suite run), `server` (a stack start).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { analyseSession, loadSignatures, classifyCall, runCounters } from './collect.mjs';

const T = { timeout: 10000 };
const SIGFILE = ['runner\t^runner\\b', 'suite\t^suite\\b', 'stack\t^server\\b', 'memory\tmemory-gone', ''].join('\n');
const SIG = { memory: [], runner: [/^runner\b/], suite: [/^suite\b/], stack: [/^server\b/] };
const at = (min, sec = 0) => new Date(Date.UTC(2026, 11, 8, 10, min, sec)).toISOString();
const line = (o) => JSON.stringify(o);
let seq = 0;

/** A transcript from steps: {m, s, dur (s), cmd | name + input, out, err, bg, agent, cwd}. One tool_use line and its result line. */
function transcript(root, id, steps, extra = []) {
  const dir = path.join(root, 'tx', 'c--repo');
  fs.mkdirSync(path.join(dir, id, 'subagents'), { recursive: true });
  const files = { main: [], sub: [] };
  for (const st of steps) {
    const tid = `t${++seq}`; const start = at(st.m, st.s ?? 0); const end = at(st.m, (st.s ?? 0) + (st.dur ?? 1));
    const input = st.input ?? { command: st.cmd, ...(st.bg ? { run_in_background: true } : {}) };
    const bucket = st.agent ? files.sub : files.main;
    bucket.push(line({ type: 'assistant', timestamp: start, cwd: st.cwd ?? 'C:/w/tree', message: { id: `m${seq}`, model: 'm-1', content: [{ type: 'tool_use', id: tid, name: st.name ?? 'Bash', input }] } }));
    bucket.push(line({ type: 'user', timestamp: end, cwd: st.cwd ?? 'C:/w/tree', message: { content: [{ type: 'tool_result', tool_use_id: tid, is_error: Boolean(st.err), content: st.out ?? (st.err ? `Exit code ${st.err}` : 'ok') }] } }));
    if (st.note) bucket.push(line({ type: 'queue-operation', operation: 'enqueue', timestamp: at(st.m, (st.s ?? 0) + (st.dur ?? 1) + st.note.after), content: `<task-notification>\n<task-id>k${seq}</task-id>\n<tool-use-id>${tid}</tool-use-id>\n<status>${st.note.status}</status>\n<summary>${st.note.summary}</summary>\n</task-notification>` }));
  }
  const main = path.join(dir, `${id}.jsonl`);
  fs.writeFileSync(main, [...files.main, ...extra].join('\n') + '\n');
  if (files.sub.length) fs.writeFileSync(path.join(dir, id, 'subagents', 'agent-a1.jsonl'), files.sub.join('\n') + '\n');
  return main;
}
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'eos-counters-'));
const run = (steps, extra) => { const root = tmp(); try { return analyseSession(transcript(root, 's-1', steps, extra), SIG); } finally { fs.rmSync(root, { recursive: true, force: true }); } };

// 1. same_proof_same_head
test('same_proof_same_head: an equal passing check with no edit or commit between is a pair, with its minutes', T, () => {
  const a = run([
    { m: 0, cmd: 'runner test a.spec > out1.txt', dur: 30 },
    { m: 2, cmd: 'runner test a.spec > out2.txt', dur: 90 }, // same check, other output path, nothing changed
  ]);
  assert.equal(a.same.length, 1);
  assert.equal(a.same[0].minutes, 1.5);
  assert.deepEqual([a.same[0].first, a.same[0].again], [Date.parse(at(0)), Date.parse(at(2))]);
});
test('same_proof_same_head: an edit, a commit, a failure or a hook denial in between is no repeat; another tree is another proof', T, () => {
  const edit = run([{ m: 0, cmd: 'runner test a' }, { m: 1, name: 'Edit', input: { file_path: 'C:/w/tree/src/a.ts' } }, { m: 2, cmd: 'runner test a' }]);
  assert.equal(edit.same.length, 0, 'an edit under the tree');
  const commit = run([{ m: 0, cmd: 'runner test a' }, { m: 1, cmd: 'git commit -F msg.txt' }, { m: 2, cmd: 'runner test a' }]);
  assert.equal(commit.same.length, 0, 'a commit');
  const failed = run([{ m: 0, cmd: 'runner test a', err: 1 }, { m: 2, cmd: 'runner test a' }]);
  assert.equal(failed.same.length, 0, 'the first one failed');
  const denied = run([{ m: 0, cmd: 'runner test a' }, { m: 2, cmd: 'runner test a', err: 2, out: 'PreToolUse:Bash hook error: Resource gate: not run' }]);
  assert.equal(denied.same.length, 0, 'a denied call did not run');
  const tree = run([{ m: 0, cmd: 'runner test a', cwd: 'C:/w/one' }, { m: 2, cmd: 'runner test a', cwd: 'C:/w/two' }]);
  assert.equal(tree.same.length, 0, 'another tree');
  const other = run([{ m: 0, cmd: 'runner test a' }, { m: 1, name: 'Edit', input: { file_path: 'C:/other/x.ts' } }, { m: 2, cmd: 'runner test a' }]);
  assert.equal(other.same.length, 1, 'an edit outside the tree changes nothing');
  const mention = run([{ m: 0, cmd: 'echo runner test a' }, { m: 2, cmd: 'echo runner test a' }]);
  assert.equal(mention.same.length, 0, 'a mention is no check');
});
test('same_proof_same_head: a heredoc body or a node -e string that names the runner is data, not a check', T, () => {
  const cmd = "cat > note.md <<'EOF'\nrunner test a\nEOF";
  assert.equal(run([{ m: 0, cmd }, { m: 2, cmd }]).same.length, 0);
});

// The window apportioning of plan 052 applies to every counter: a stretch two runs share is counted once across the pair.
import { collect } from './collect.mjs';
const DIGEST = (id) => `v: 2\nsession: "${id}"\nstarted: "${at(0)}"\nended: "${at(59)}"\nactive_min: 10\ntokens: 1\ntokens_agents: 0\nturns: 1\ntool_calls: 1\n`;
/** A project of runs over one session. runs: [{subject, from, to, gates?, answers?}] in minutes of the fixture hour. */
export function project(root, runs, session = 's-1') {
  for (const r of runs) {
    const dir = path.join(root, 'projects', 'p1', 'tickets', r.subject, 'runs', 'bug-resolution-r1');
    fs.mkdirSync(path.join(dir), { recursive: true });
    fs.writeFileSync(path.join(dir, 'state.yaml'), `playbook: "bug-resolution"\nsubject: "${r.subject}"\nrun: r1\nstatus: done\nstarted: "${at(r.from)}"\n${r.state ?? ''}`);
    const lines = [{ kind: 'step', step: 'S1', result: 'pass', ts: at(r.from), session }, ...(r.entries ?? []).map((e) => ({ session, ...e })), { kind: 'step', step: 'S2', result: 'pass', ts: at(r.to), session }];
    fs.writeFileSync(path.join(dir, 'ledger.jsonl'), lines.map((l) => JSON.stringify(l)).join('\n') + '\n');
  }
  fs.mkdirSync(path.join(root, 'projects', 'p1', 'tickets', runs[0].subject, 'logs'), { recursive: true });
  fs.writeFileSync(path.join(root, 'projects', 'p1', 'tickets', runs[0].subject, 'logs', `${session}.yaml`), DIGEST(session));
}
const collectAll = (root) => collect({ projects: path.join(root, 'projects'), project: 'p1', since: '2026-12-01', until: '2026-12-10', transcripts: path.join(root, 'tx') });

test('counters are apportioned over a session two runs share, as the cost is', T, () => {
  const root = tmp();
  try {
    fs.mkdirSync(path.join(root, 'local'), { recursive: true }); fs.writeFileSync(path.join(root, 'local', 'counter-signatures.txt'), SIGFILE);
    transcript(root, 's-1', [
      { m: 5, cmd: 'runner test a', dur: 60 }, { m: 8, cmd: 'runner test a', dur: 60 }, // inside run one only
      { m: 25, cmd: 'runner test a', dur: 60 }, { m: 28, cmd: 'runner test a', dur: 120 }, // inside both runs: half each
    ]);
    project(root, [{ subject: 'T-1', from: 0, to: 40 }, { subject: 'T-2', from: 20, to: 50 }]);
    const { runs } = collectAll(root);
    const [one, two] = runs.map((r) => r.counters.same_proof_same_head);
    assert.deepEqual([one.count, two.count], [2, 1], 'the chain of four equal calls: three pairs, two of them in the shared stretch');
    assert.deepEqual([one.minutes, two.minutes], [2.5, 1.5]);
    assert.equal(one.pairs.length, 3);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('the machine-local signature list is read from <Vault>/local, and its absence is no error', T, () => {
  const root = tmp();
  try {
    assert.deepEqual(loadSignatures(root), { memory: [], runner: [], suite: [], stack: [], browser: [], tracker: [] });
    fs.mkdirSync(path.join(root, 'local'));
    fs.writeFileSync(path.join(root, 'local', 'counter-signatures.txt'), `${SIGFILE}browser\t^mcp__b__\ntracker\t^mcp__t__\nbogus\tx\nrunner\t(\n`);
    const s = loadSignatures(root);
    assert.deepEqual(Object.values(s).map((l) => l.length), [1, 1, 1, 1, 1, 1], 'a bad row or an unknown kind is skipped');
    assert.equal(loadSignatures('').runner.length, 0, 'no Vault: no rows, and no file read from the working folder');
    // Core alone knows only generic shapes: a check verb after any tool, this runtime's test command; a named runner comes from a row.
    assert.equal(classifyCall('Bash', { command: 'zork run test' }, { vault: root, sig: loadSignatures(os.tmpdir()) }), 'tests');
    assert.notEqual(classifyCall('Bash', { command: 'zork a.bin' }, { vault: root, sig: loadSignatures(os.tmpdir()) }), 'tests');
    assert.equal(classifyCall('Bash', { command: 'runner a.bin' }, { vault: root, sig: s }), 'tests', 'a machine row makes it a check');
    assert.equal(classifyCall('mcp__b__x', {}, { vault: root, sig: s }), 'browser');
    assert.equal(classifyCall('mcp__t__x', {}, { vault: root, sig: s }), 'tracker');
    assert.equal(classifyCall('mcp__t__x', {}, { vault: root, sig: loadSignatures('') }), 'other', 'without the row a tracker tool is just another tool');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('an absent counter-signatures list says so once and never fails; readers behind a runner prefix are no check', T, () => {
  const root = tmp();
  try {
    const seen = [];
    const s = loadSignatures(root, { warn: (m) => seen.push(m) });
    assert.deepEqual(seen, ['no counter-signatures.txt: generic shapes only']);
    assert.deepEqual(Object.values(s).map((l) => l.length), [0, 0, 0, 0, 0, 0]);
    const k = (command) => classifyCall('Bash', { command }, { vault: root, sig: s });
    assert.equal(k('zork run lint'), 'tests', 'a generic shape is still a check');
    for (const c of ['grep -n "a unit test here" notes.md', 'rtk git log --grep build', 'mkdir -p e2e test', 'rtk grep -rn lint src']) assert.notEqual(k(c), 'tests', c);
    // with the rows of a machine the same sample runner commands are checks again
    const rows = { ...s, runner: [/\brunner\b/i] };
    assert.equal(classifyCall('Bash', { command: 'runner a.bin' }, { vault: root, sig: rows }), 'tests');
    assert.notEqual(classifyCall('Bash', { command: 'grep -n "runner" a.md' }, { vault: root, sig: rows }), 'tests', 'a row does not turn a reader into a check');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('stack medians keep a zero: a stack ready the minute it started is 0, never null', T, () => {
  const parts = [{ id: 's1', weigh: () => 1, a: { same: [], refused: [], suites: [], waits: [], stacks: [{ ts: 1, head: 'h', start_to_ready: 0, ready_to_first_use: 0, last_use_to_stop: 0 }] } }];
  const c = runCounters(parts).stack_starts_and_idle;
  assert.deepEqual([c.start_to_ready_min, c.ready_to_first_use_min, c.last_use_to_stop_min], [0, 0, 0]);
});

// 2. refused_calls
test('refused_calls: hook denials and tool refusals by signature, the seconds to the next call, mentions counted apart', T, () => {
  const a = run([
    { m: 0, cmd: 'runner test a', err: 2, out: 'PreToolUse:Bash hook error: Resource gate: 8 workers on 16 GB. This command was not run.', dur: 1 },
    { m: 0, s: 30, cmd: 'echo runner test a', err: 2, out: 'PreToolUse:Bash hook error: Resource gate: 8 workers on 16 GB. This command was not run.', dur: 1 },
    { m: 1, cmd: 'suite run', err: 1, out: 'Exit code 1\nsuite: refused, another suite still holds <lock 41>', dur: 1 },
    { m: 2, cmd: 'runner test b' },
  ]);
  assert.equal(a.refused.length, 3);
  assert.deepEqual(a.refused.map((r) => r.kind), ['hook', 'hook', 'tool']);
  assert.deepEqual(a.refused.map((r) => r.mention_only), [false, true, false], 'a command with no runner invocation is a mention');
  assert.equal(a.refused[0].next_s, 29, 'from the denial to the next call of the same agent');
  assert.equal(a.refused[0].signature, a.refused[1].signature, 'one signature');
  assert.match(a.refused[2].signature, /still holds <lock #>/, 'digits are normalised');
});

// 3. suite_runs_per_head
test('suite_runs_per_head: runs per HEAD of a tree, and whether a quick refusal preceded an extra one', T, () => {
  const a = run([
    { m: 0, cmd: 'suite run', dur: 600 },
    { m: 11, cmd: 'suite run', err: 1, out: 'Exit code 1\nrefused: another suite still holds <x>', dur: 2 },
    { m: 12, cmd: 'suite run', dur: 600 },
    { m: 23, cmd: 'git commit -F msg.txt' },
    { m: 24, cmd: 'suite run', dur: 600 },
  ]);
  assert.equal(a.suites.length, 3, 'the refused call is no run');
  assert.deepEqual(a.suites.map((s) => s.nth), [0, 1, 0]);
  assert.deepEqual(a.suites.map((s) => s.after_refusal), [false, true, false]);
  assert.equal(a.suites[0].head, a.suites[1].head);
  assert.notEqual(a.suites[1].head, a.suites[2].head, 'a commit is another HEAD');
  assert.equal(a.suites[1].minutes, 10);
});
test('suite_runs_per_head: a suite that ran and found failures (verify failed, exit 1) is a run, never a refused call', T, () => {
  const a = run([
    { m: 0, cmd: 'suite run', err: 1, out: 'Exit code 1\nverify: Full suite: new: src/a.test.ts > x\nverify failed: evidence/final.md at abcdef123456', dur: 600 },
    { m: 11, cmd: 'suite run', err: 1, out: 'Exit code 1\nverify: Full suite: refused: <url> has no value', dur: 2 },
  ]);
  assert.equal(a.suites.length, 1, 'the failing run counts, the refusal does not');
});
test('the run record sums refusals and suite runs over its window', T, () => {
  const root = tmp();
  try {
    fs.mkdirSync(path.join(root, 'local'), { recursive: true }); fs.writeFileSync(path.join(root, 'local', 'counter-signatures.txt'), SIGFILE);
    transcript(root, 's-1', [
      { m: 1, cmd: 'suite run', dur: 120 }, { m: 5, cmd: 'suite run', dur: 120 },
      { m: 8, cmd: 'runner x', err: 2, out: 'PreToolUse:Bash hook error: Resource gate: no cap', dur: 1 }, { m: 9, cmd: 'runner x', err: 2, out: 'PreToolUse:Bash hook error: Resource gate: no cap', dur: 1 },
    ]);
    project(root, [{ subject: 'T-1', from: 0, to: 30 }]);
    const c = collectAll(root).runs[0].counters;
    assert.deepEqual([c.suite_runs_per_head.runs, c.suite_runs_per_head.heads, c.suite_runs_per_head.extra_runs, c.suite_runs_per_head.extra_minutes], [2, 1, 1, 2]);
    assert.equal(c.refused_calls.total, 2);
    assert.deepEqual(c.refused_calls.signatures.map((s) => [s.kind, s.count]), [['hook', 2]]);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

// 4. stack_starts_and_idle
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.02, `${a} is not near ${b}`);
test('stack_starts_and_idle: start to ready, ready to first use, last use to stop, per HEAD', T, () => {
  const a = run([
    { m: 0, cmd: 'server start', bg: true },
    { m: 1, cmd: 'ls log', out: 'Server ready at http://localhost:3000' },
    { m: 3, cmd: 'runner e2e http://localhost:3000', dur: 30 },
    { m: 6, cmd: 'runner e2e http://localhost:3000', dur: 30 },
    { m: 8, cmd: 'taskkill /PID 123' },
  ]);
  assert.equal(a.stacks.length, 1);
  const s = a.stacks[0];
  near(s.start_to_ready, 1.0167); near(s.ready_to_first_use, 1.9833); near(s.last_use_to_stop, 1.5);
  assert.deepEqual([s.restart, s.crashed], [false, false]);
});
test('stack_starts_and_idle: a start after one that died, in the same tree and HEAD, is a restart after a crash', T, () => {
  const a = run([
    { m: 0, cmd: 'server start', bg: true, note: { after: 60, status: 'failed', summary: 'Background command failed (exit code 1)' } },
    { m: 5, cmd: 'server start', bg: true },
    { m: 7, cmd: 'taskkill /PID 9' },
    { m: 40, cmd: 'server start', bg: true }, // long after the stop: a start of its own
  ]);
  assert.deepEqual(a.stacks.map((s) => [s.restart, s.crashed]), [[false, true], [true, false], [false, false]]);
  assert.equal(new Set(a.stacks.map((s) => s.head)).size, 1, 'one HEAD: no commit between');
});

// 5. wait_ended_by_timeout
test('wait_ended_by_timeout: an expired monitor and a wait loop that ended with no match, with their minutes', T, () => {
  const expired = line({ type: 'queue-operation', operation: 'enqueue', timestamp: at(15), content: '<task-notification>\n<task-id>bt1</task-id>\n<summary>Monitor event: "server up"</summary>\n<event>[Monitor expired after 15m with 1 event delivered. Re-arm it if you still need the watch.]</event>\n</task-notification>' });
  const a = run([
    { m: 20, cmd: 'until grep -q ready log; do sleep 5; done', bg: true, note: { after: 600, status: 'completed', summary: 'Background command "wait" completed (exit code 1: No matches found)' } },
    { m: 40, cmd: 'until grep -q ready log; do sleep 5; done', bg: true, note: { after: 90, status: 'completed', summary: 'Background command "wait" completed (exit code 0)' } },
    { m: 50, cmd: 'while read l; do echo $l; done < list.txt', err: 1 },
  ], [expired]);
  assert.deepEqual(a.waits.map((w) => [w.kind, Math.round(w.minutes)]).sort(), [['loop_no_match', 10], ['monitor_expired', 15]]);
});

// 6. heavy_overlap_machine and parallel_sessions
test('heavy_overlap_machine: a suite and a stack of two sessions of the machine that overlap, with the memory failure inside', T, () => {
  const root = tmp();
  try {
    fs.mkdirSync(path.join(root, 'local'), { recursive: true }); fs.writeFileSync(path.join(root, 'local', 'counter-signatures.txt'), SIGFILE);
    transcript(root, 's-1', [{ m: 5, cmd: 'server start', bg: true }, { m: 20, cmd: 'taskkill /PID 7' }]);
    transcript(root, 's-2', [{ m: 10, cmd: 'suite run', dur: 600 }, { m: 12, cmd: 'echo x', out: 'memory-gone: allocation failed' }, { m: 13, cmd: 'echo y', out: 'heap out of memory' }]);
    transcript(root, 's-3', [{ m: 50, cmd: 'suite run', dur: 60 }]); // after the run: no overlap, not parallel
    project(root, [{ subject: 'T-1', from: 0, to: 40 }]);
    const c = collectAll(root).runs[0].counters;
    assert.equal(c.heavy_overlap_machine.pairs, 1);
    assert.equal(c.heavy_overlap_machine.minutes, 10);
    assert.deepEqual(c.heavy_overlap_machine.memory_failures.map((m) => m.count), [1, 1], 'a machine-local signature and a generic one');
    assert.equal(c.parallel_sessions, true);
    assert.equal(c.parallel_session_count, 1);
    // alone on the machine: nothing overlaps
    fs.rmSync(path.join(root, 'tx', 'c--repo', 's-2.jsonl'));
    const alone = collectAll(root).runs[0].counters;
    assert.deepEqual([alone.heavy_overlap_machine.pairs, alone.parallel_sessions], [0, false]);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

// 7. owner_turns_per_gate
const ownerLine = (m, s = 0) => line({ type: 'user', timestamp: at(m, s), message: { content: 'ok' } });
test('owner_turns_per_gate: owner turns between a waiting gate and its answer line, beyond the first', T, () => {
  const root = tmp();
  try {
    transcript(root, 's-1', [{ m: 1, cmd: 'echo a' }, { m: 30, cmd: 'echo b' }], [ownerLine(0), ownerLine(10), ownerLine(12), ownerLine(14), ownerLine(25)]);
    project(root, [{ subject: 'T-1', from: 0, to: 40, entries: [
      { kind: 'gate', id: 'go-ahead', result: 'waiting', ts: at(5) }, { kind: 'answer', sheet: 'go-ahead', ts: at(15) },
      { kind: 'gate', id: 'ship', result: 'waiting', ts: at(20) }, { kind: 'answer', sheet: 'ship', ts: at(26) },
      { kind: 'gate', id: 'verdict', result: 'waiting', ts: at(35) }, // never answered
    ] }]);
    const g = collectAll(root).runs[0].counters.owner_turns_per_gate;
    assert.deepEqual(g.gates.map((x) => [x.gate, x.turns, x.beyond_first]), [['go-ahead', 3, 2], ['ship', 1, 0], ['verdict', null, null]]);
    assert.equal(g.beyond_first, 2);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});


// 8. context beside every comparison
test('counters.context: the main models, the subject size from git and the cited knowledge', T, () => {
  const root = tmp();
  try {
    const repo = path.join(root, 'repo'); fs.mkdirSync(repo);
    const git = (...a) => spawnSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8', windowsHide: true });
    git('init', '-q'); fs.writeFileSync(path.join(repo, 'a.txt'), 'one\n'); git('add', '.'); git('commit', '-q', '-m', 'base');
    const base = git('rev-parse', 'HEAD').stdout.trim();
    fs.writeFileSync(path.join(repo, 'a.txt'), 'one\ntwo\nthree\n'); fs.writeFileSync(path.join(repo, 'b.txt'), 'x\n'); git('add', '.'); git('commit', '-q', '-m', 'fix');
    transcript(root, 's-1', [{ m: 1, cmd: 'echo a' }]);
    project(root, [{ subject: 'T-1', from: 0, to: 40, state: `repos:\n  r1:\n    base: "${base}"\n    worktree: "${repo.split(path.sep).join('/')}"\n`, entries: [{ kind: 'evidence', id: 'E-1', status: 'confirmed', source: 'knowledge/x.md', ts: at(3) }] }]);
    const c = collectAll(root).runs[0].counters.context;
    assert.deepEqual(c.main_models, { 'm-1': 1 });
    assert.deepEqual(c.subject_size, { r1: { files: 2, added: 3, removed: 0 } });
    assert.equal(c.cited_knowledge, 1);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('wait_ended_by_timeout: a call the harness moved to the background after its timeout is read by its notification', T, () => {
  const a = run([{ m: 20, cmd: 'until grep -q ready log; do sleep 5; done', out: 'Command running in background with ID: k1', note: { after: 600, status: 'completed', summary: 'Background command "wait" completed (exit code 1: No matches found)' } }]);
  assert.deepEqual(a.waits.map((w) => [w.kind, Math.round(w.minutes)]), [['loop_no_match', 10]]);
});
