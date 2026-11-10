// Tests of collect.mjs (plan 040 slice 2): offline, fixtures built in a temp folder, a timeout per test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseDigest, transcriptEdits, contractVerdicts, firstFailure, collect } from './collect.mjs';

const T = { timeout: 10000 };
const OWN = 'p1/tickets/run-audit/runs/run-audit-r1';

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

test('transcriptEdits also returns shell commands that may write tracked files, never their text', T, () => {
  const sh = (ts, command, name = 'Bash') => JSON.stringify({ timestamp: ts, message: { content: [{ type: 'tool_use', name, input: { command } }] } });
  const lines = [
    sh('2026-11-02T10:01:00Z', 'echo x > src/a.js'),
    sh('2026-11-02T10:02:00Z', "sed -i 's/a/b/' src/b.js"),
    sh('2026-11-02T10:03:00Z', 'node -e "require(\'fs\').writeFileSync(\'c.js\', \'x\')"'),
    sh('2026-11-02T10:04:00Z', 'Set-Content -Path d.ps1 -Value x', 'PowerShell'),
    sh('2026-11-02T10:05:00Z', 'npm test > $TMP/out.txt 2>&1'),
    sh('2026-11-02T10:06:00Z', 'ls -la 2>/dev/null'),
    sh('2026-11-02T10:07:00Z', 'git status --short'),
    sh('2026-11-02T10:08:00Z', 'node x.mjs > C:/Projects/eos-vault/projects/a/tickets/S/runs/r/work/o.txt'),
    sh('2026-11-02T10:09:00Z', 'grep -n "a > b" src/a.js'),
  ];
  // Not writes of tracked work: a variable set in the same command to a run folder, a relative path after cd into one,
  // a heredoc body (a script's "=>" and "> 0" are code, not redirects), and a relative path from a Vault cwd.
  const R = 'C:/Projects/eos-vault/projects/a/tickets/S/runs/r';
  lines.push(
    sh('2026-11-02T10:10:00Z', `R=${R}; node x.mjs > "$R/evidence/o.txt"`),
    sh('2026-11-02T10:11:00Z', `RUN="${R}"; cd "$RUN" && echo ok > work/a.txt`),
    sh('2026-11-02T10:12:00Z', "node - <<'EOF'\nconst f = (a) => a > 0;\nconsole.log([1].map((x) => x))\nEOF"),
    JSON.stringify({ timestamp: '2026-11-02T10:13:00Z', cwd: R, message: { content: [{ type: 'tool_use', name: 'Bash', input: { command: 'echo x > evidence/n.txt' } }] } }),
    sh('2026-11-02T10:14:00Z', "cat > src/e.js <<'EOF'\nx\nEOF"),
    sh('2026-11-02T10:15:00Z', 'X=src; echo y > "$X/f.js"'),
    // A git-bash drive path, a cd after a quoted assignment, a verb whose own arguments sit in the Vault while the
    // command also runs a Core script and a URL, and a script run by node: none writes tracked work.
    sh('2026-11-02T10:16:00Z', 'node x.mjs > /c/Projects/eos-vault/projects/a/tickets/S/runs/r/work/o.txt'),
    sh('2026-11-02T10:17:00Z', `L="node C:/core/tools/ledger.mjs"; RUN=${R}; cd $RUN/work\ncat > b.txt <<'EOF'\nx\nEOF`),
    sh('2026-11-02T10:18:00Z', `node C:/core/tools/ledger.mjs append ${R} x; sed -i "s/^status: .*/status: done/" ${R}/state.yaml; curl http://localhost:3000/x`),
    sh('2026-11-02T10:19:00Z', `$R = '${R}'; Remove-Item "$R/work/x.txt"; Invoke-WebRequest http://localhost:3000`, 'PowerShell'),
    sh('2026-11-02T10:20:00Z', 'rm -rf src/old && echo done'),
    // Not tracked work: the home folder by ~, by an environment variable, or by its 8.3 short name; the Vault by $EOS_VAULT.
    sh('2026-11-02T10:21:00Z', 'echo x > ~/.claude/x.md; echo y > "$HOME/.claude/y.md"'),
    sh('2026-11-02T10:22:00Z', 'echo x > "$EOS_VAULT/projects/p/x.md"; echo y > C:/Users/ABCDEF~1/.claude/projects/y.md', 'Bash'),
    // Writes: git commands that change the tree, a formatter's --write, an arithmetic << that is no heredoc,
    // and a script writing a relative path while it names an absolute temp path.
    sh('2026-11-02T10:23:00Z', 'git checkout -- src/a.js'),
    sh('2026-11-02T10:24:00Z', 'git stash'),
    sh('2026-11-02T10:25:00Z', 'npx prettier --write src'),
    sh('2026-11-02T10:26:00Z', 'echo $((1<<3))\necho x > src/a.js'),
    sh('2026-11-02T10:27:00Z', 'node -e "const fs = require(\'fs\'); fs.writeFileSync(\'rel.js\', fs.readFileSync(\'C:/Temp/x/a\'))"'),
    // Git that changes no file, or changes one in a temp clone named by -C: not tracked work.
    sh('2026-11-02T10:28:00Z', 'git stash list; git checkout -b x; git switch -c y; git -C C:/Temp/clone checkout main'),
    // Writes: a new branch that also checks out a path, and git options before the verb (-c is not -C).
    sh('2026-11-02T10:29:00Z', 'git checkout -b x origin/main -- src/a.js'),
    sh('2026-11-02T10:30:00Z', 'git --no-pager checkout main'),
    sh('2026-11-02T10:31:00Z', 'git -c core.x=1 checkout main'),
  );
  const home = os.homedir().replace(/\\/g, '/');
  const out = transcriptEdits(lines, { exclude: ['C:/Projects/eos-vault', `${home}/.claude`], env: { HOME: home, EOS_VAULT: 'C:/Projects/eos-vault' } });
  assert.deepEqual(out.map((e) => e.ts), ['2026-11-02T10:01:00Z', '2026-11-02T10:02:00Z', '2026-11-02T10:03:00Z', '2026-11-02T10:04:00Z', '2026-11-02T10:14:00Z', '2026-11-02T10:15:00Z', '2026-11-02T10:20:00Z',
    '2026-11-02T10:23:00Z', '2026-11-02T10:24:00Z', '2026-11-02T10:25:00Z', '2026-11-02T10:26:00Z', '2026-11-02T10:27:00Z', '2026-11-02T10:29:00Z', '2026-11-02T10:30:00Z', '2026-11-02T10:31:00Z']);
  assert.ok(out.every((e) => e.shell === true));
  assert.ok(!JSON.stringify(out).includes('sed'), 'no command text kept');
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
  const shell = contractVerdicts({ ...base, entries: entries(), edits: [{ ts: '2026-11-02T10:23:00Z', path: '(shell)', shell: true }] });
  assert.equal(shell['R-SCOPE-01'].v, 'unknown', 'a shell write before the yes is never a pass');
  assert.match(shell['R-SCOPE-01'].why, /1 shell command\(s\) that may write/);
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
    // The current audit's own run folder is not audited; a run with no start date is listed as skipped, not dropped.
    const own = path.join(root, 'p1', 'tickets', 'run-audit', 'runs', 'run-audit-r1');
    fs.mkdirSync(own, { recursive: true });
    fs.writeFileSync(path.join(own, 'state.yaml'), 'playbook: "run-audit"\nsubject: "run-audit"\nrun: r1\nstatus: active\nstarted: "2026-11-05T10:00:00Z"\n');
    const bad = path.join(root, 'p1', 'tickets', 'T-2', 'runs', 'bug-resolution-r1');
    fs.mkdirSync(bad, { recursive: true });
    fs.writeFileSync(path.join(bad, 'state.yaml'), 'playbook: "bug-resolution"\nstatus: [broken\n');
    // A folder with no readable start is dated by its last change: listed as skipped only inside the period.
    const when = (d, iso) => { const t = new Date(iso); fs.utimesSync(d, t, t); for (const f of fs.readdirSync(d)) fs.utimesSync(path.join(d, f), t, t); };
    when(bad, '2026-11-05T10:00:00Z');
    const stale = path.join(root, 'p1', 'tickets', 'T-3', 'runs', 'bug-resolution-r1');
    fs.mkdirSync(stale, { recursive: true });
    when(stale, '2026-09-01T10:00:00Z');

    // A second digest of the same subject from another session: joined by time overlap only when the ledger names no session.
    fs.writeFileSync(path.join(subj, 'logs', '2026-11-02-s2.yaml'), DIGEST.replace('session: "s-1"', 'session: "s-2"'));
    const out = collect({ projects: root, project: 'p1', since: '2026-11-01', until: '2026-11-10', excludeRun: OWN, transcripts: path.join(root, 'none') });
    assert.equal(out.runs[0].cost.sessions, 2, 'no session ids in the ledger: both overlapping digests');
    fs.writeFileSync(path.join(run, 'ledger.jsonl'), entries().map((e) => JSON.stringify({ ...e, session: 's-1' })).join('\n') + '\n');
    const joined = collect({ projects: root, project: 'p1', since: '2026-11-01', until: '2026-11-10', excludeRun: OWN, transcripts: path.join(root, 'none') });
    assert.equal(joined.runs[0].cost.sessions, 1, 'the ledger names s-1: only its digest');
    assert.equal(joined.runs.length, 1);
    assert.deepEqual(joined.skipped.map((s) => s.run), ['p1/tickets/T-2/runs/bug-resolution-r1']);
    // An earlier audit is a run like any other: run-audit enters its own loop.
    const all = collect({ projects: root, project: 'p1', since: '2026-11-01', until: '2026-11-10', transcripts: path.join(root, 'none') });
    assert.deepEqual(all.runs.map((x) => x.playbook).sort(), ['bug-resolution', 'run-audit']);
    // A digest filed under another subject is still found by its session.
    fs.renameSync(path.join(subj, 'logs', '2026-11-02-s1.yaml'), path.join(root, 'p1', 'tickets', 'T-0', 'logs-tmp.yaml'));
    fs.mkdirSync(path.join(root, 'p1', 'tickets', 'T-0', 'logs'));
    fs.renameSync(path.join(root, 'p1', 'tickets', 'T-0', 'logs-tmp.yaml'), path.join(root, 'p1', 'tickets', 'T-0', 'logs', '2026-11-02-s1.yaml'));
    const moved = collect({ projects: root, project: 'p1', since: '2026-11-01', until: '2026-11-10', excludeRun: OWN, transcripts: path.join(root, 'none') });
    assert.equal(moved.runs[0].cost.sessions, 1, 'found by session in another subject');
    fs.renameSync(path.join(root, 'p1', 'tickets', 'T-0', 'logs', '2026-11-02-s1.yaml'), path.join(subj, 'logs', '2026-11-02-s1.yaml'));
    // Subagent transcripts count: an edit a subagent made before the go-ahead goes to the judge.
    const tx = path.join(root, 'tx', 'c--repo');
    fs.mkdirSync(path.join(tx, 's-1', 'subagents'), { recursive: true });
    fs.writeFileSync(path.join(tx, 's-1.jsonl'), '{}\n');
    fs.writeFileSync(path.join(tx, 's-1', 'subagents', 'agent-a.jsonl'), JSON.stringify({ timestamp: '2026-11-02T10:10:00Z', message: { content: [{ type: 'tool_use', name: 'Edit', input: { file_path: 'C:/repo/src/a.js' } }] } }) + '\n');
    const sub = collect({ projects: root, project: 'p1', since: '2026-11-01', until: '2026-11-10', excludeRun: OWN, transcripts: path.join(root, 'tx') });
    assert.equal(sub.runs[0].contract['R-SCOPE-01'].v, 'unknown');
    assert.match(sub.runs[0].contract['R-SCOPE-01'].why, /1 file edit/);
    // A digest only another project holds is not read: the session counts as missing.
    fs.mkdirSync(path.join(root, 'p2', 'tickets', 'T-9', 'logs'), { recursive: true });
    fs.renameSync(path.join(subj, 'logs', '2026-11-02-s1.yaml'), path.join(root, 'p2', 'tickets', 'T-9', 'logs', '2026-11-02-s1.yaml'));
    const other = collect({ projects: root, project: 'p1', since: '2026-11-01', until: '2026-11-10', excludeRun: OWN, transcripts: path.join(root, 'none') });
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
    const l = collect({ projects: root, project: 'p1', since: '2026-11-01', until: '2026-11-10', excludeRun: OWN, transcripts: path.join(root, 'none') }).runs.find((x) => x.subject === 'T-3');
    assert.equal(l.cost.missing_digests, 1);
    assert.equal(l.contract['R-OUT-01'].v, 'unknown');
    assert.equal(l.contract['R-TEST-01'].v, 'unknown');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('collect: a run overlapping the period is collected; a session shared by two runs is costed inside each run window', T, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-collect-'));
  try {
    const mkRun = (subject, started, lines) => {
      const run = path.join(root, 'p1', 'tickets', subject, 'runs', 'bug-resolution-r1');
      fs.mkdirSync(run, { recursive: true });
      fs.writeFileSync(path.join(run, 'state.yaml'), `playbook: "bug-resolution"\nsubject: "${subject}"\nrun: r1\nstatus: done\nstarted: "${started}"\n`);
      fs.writeFileSync(path.join(run, 'ledger.jsonl'), lines.map((ts) => JSON.stringify({ kind: 'step', step: 'S1', result: 'pass', ts, session: 's-1' })).join('\n') + '\n');
    };
    // Started before the period, still running inside it: collected. Ended before it: not.
    mkRun('T-1', '2026-10-30T10:00:00Z', ['2026-10-30T10:00:00Z', '2026-11-02T10:30:00Z']);
    mkRun('T-2', '2026-11-02T11:00:00Z', ['2026-11-02T11:00:00Z', '2026-11-02T11:30:00Z']);
    mkRun('T-0', '2026-10-01T10:00:00Z', ['2026-10-01T10:00:00Z', '2026-10-02T10:00:00Z']);
    fs.mkdirSync(path.join(root, 'p1', 'tickets', 'T-1', 'logs'));
    fs.writeFileSync(path.join(root, 'p1', 'tickets', 'T-1', 'logs', 's1.yaml'), DIGEST);
    const none = collect({ projects: root, project: 'p1', since: '2026-11-01', until: '2026-11-10', transcripts: path.join(root, 'none') });
    assert.deepEqual(none.runs.map((r) => r.subject), ['T-1', 'T-2']);
    // No transcript: the shared session's whole cost is marked, and kept out of the medians.
    for (const r of none.runs) assert.equal(r.cost.shared, 'whole-session');
    assert.equal(none.playbooks['bug-resolution'].median_tokens, null);
    // With the transcript: each run's tokens and active minutes come from its own window.
    const msg = (ts, id, n) => JSON.stringify({ type: 'assistant', timestamp: ts, message: { id, usage: { input_tokens: n, output_tokens: 0 }, content: [] } });
    const tx = path.join(root, 'tx', 'c--repo');
    fs.mkdirSync(tx, { recursive: true });
    fs.writeFileSync(path.join(tx, 's-1.jsonl'), [msg('2026-11-02T10:10:00Z', 'a', 100), msg('2026-11-02T10:20:00Z', 'b', 50), msg('2026-11-02T11:10:00Z', 'c', 7), msg('2026-11-02T11:20:00Z', 'c', 7)].join('\n') + '\n');
    const w = collect({ projects: root, project: 'p1', since: '2026-11-01', until: '2026-11-10', transcripts: path.join(root, 'tx') });
    const [t1, t2] = w.runs;
    assert.equal(t1.cost.shared, 'windowed');
    assert.equal(t1.cost.tokens, 150);
    assert.equal(t2.cost.tokens, 7, 'each message id counted once');
    assert.equal(t1.cost.active_min, 10);
    assert.equal(w.playbooks['bug-resolution'].median_tokens, 79);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
