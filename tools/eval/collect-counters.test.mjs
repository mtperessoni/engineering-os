// Tests of the read-only counters of collect.mjs (plan 075 slice 1): offline, fixtures in a temp folder, a timeout per test.
// Neutral commands only: `runner` (a check), `suite` (a whole-suite run), `server` (a stack start).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { analyseSession, loadSignatures } from './collect.mjs';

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
    assert.deepEqual(loadSignatures(root), { memory: [], runner: [], suite: [], stack: [] });
    fs.mkdirSync(path.join(root, 'local'));
    fs.writeFileSync(path.join(root, 'local', 'counter-signatures.txt'), `${SIGFILE}bogus\tx\nrunner\t(\n`);
    const s = loadSignatures(root);
    assert.deepEqual(Object.values(s).map((l) => l.length), [1, 1, 1, 1], 'a bad row or an unknown kind is skipped');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
