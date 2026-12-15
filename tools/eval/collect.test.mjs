// Tests of collect.mjs (plan 040 slice 2): offline, fixtures built in a temp folder, a timeout per test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
// The machine's own tools, as rows of <Vault>/local/counter-signatures.txt: Core carries only generic shapes, so the sample
// commands below that name a runner or a tool are classified through these rows, as on a machine that has them.
// The rows are a fixture file (fixtures/counter-signatures.txt), read the way the tool reads the Vault's.
const MACHINE_ROWS = fs.readFileSync(path.join(import.meta.dirname, 'fixtures', 'counter-signatures.txt'), 'utf8');
const MACHINE = (() => {
  const v = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-sig-'));
  fs.mkdirSync(path.join(v, 'local'));
  fs.writeFileSync(path.join(v, 'local', 'counter-signatures.txt'), MACHINE_ROWS);
  try { return loadSignatures(v); } finally { fs.rmSync(v, { recursive: true, force: true }); }
})();
import { loadSignatures, parseDigest, transcriptEdits, contractVerdicts, firstFailure, collect, phaseMinutes, phaseSummary, estimateRow, biggestCategories, gateWaits, digestCost, summaryLines, classifyCall, coverageCounts, deriveRun, deriveRuns, writeRunLine, recordWaste } from './collect.mjs';
import { gateWaitSpans } from '../run-state/ledger.mjs';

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
  - {kind: lint, cmd: "npx zorkfix", ts: "2026-11-02T10:40:00.000Z", exit: 0}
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
  const ent = [...entries(), { ts: '2026-11-02T10:05:00Z', kind: 'evidence', id: 'E-S14-1', claim: 'c', status: 'confirmed', artifact: 'a', evidence_kind: 'check' }];
  const bad = contractVerdicts({ ...base, entries: ent, edits: [], finalMessage: 'Fixed the null guard (confirmed, E-P9.9).\n' });
  assert.equal(bad['R-EVID-01'].v, 'fail');
  assert.equal(contractVerdicts({ ...base, entries: entries(), edits: [] })['R-EVID-01'].v, 'n/a');
  const none = contractVerdicts({ ...base, entries: ent, edits: [], finalMessage: '- Deviation: none (confirmed, E-S14-1).\n' });
  assert.equal(none['R-EVID-01'].v, 'pass', 'an absence citing a check record passes: the kinds reach labelProblems');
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
  // plan 073: a line written late is no departure, so it is not the first failure
  const late = firstFailure(entries([{ kind: 'step', step: 'P3.5', result: 'noted late', deviation: true, late: true, ts: '2026-11-02T10:42:00Z' }]));
  assert.equal(late, null);
  const dev = firstFailure(entries([{ kind: 'gate', id: 'G1.2', result: 'pass', ts: '2026-11-02T10:41:30Z' }, { kind: 'step', step: 'P3.5', result: 'departed', deviation: true, ts: '2026-11-02T10:42:00Z' }]));
  assert.deepEqual(dev, { last_pass: 'G1.2', first_fail: 'P3.5 (deviation)' });
  const lateDev = firstFailure(entries([{ kind: 'gate', id: 'G1.2', result: 'pass', ts: '2026-11-02T10:41:30Z' }, { kind: 'step', step: 'P3.5', result: 'noted late', deviation: true, late: true, ts: '2026-11-02T10:42:00Z' }]));
  assert.equal(lateDev, null);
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
    assert.equal(sub.runs[0].contract['R-AGT-03'].v, 'n/a', 'no dispatch');
    // Plan 065: a dispatch that overrides its eos type's tier is an R-AGT-03 fail, and the run carries its tiers.
    const dispatchLine = JSON.stringify({ type: 'assistant', timestamp: '2026-11-02T10:05:00Z', message: { id: 'd1', model: 'claude-opus-5-5', usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: 'tool_use', id: 'tu1', name: 'Agent', input: { subagent_type: 'eos-executor', model: 'opus', description: 'fix', prompt: 'tier: balanced' } }] } });
    fs.writeFileSync(path.join(tx, 's-1.jsonl'), dispatchLine + '\n');
    const tiered = collect({ projects: root, project: 'p1', since: '2026-11-01', until: '2026-11-10', excludeRun: OWN, transcripts: path.join(root, 'tx') });
    assert.equal(tiered.runs[0].contract['R-AGT-03'].v, 'fail');
    assert.match(tiered.runs[0].contract['R-AGT-03'].why, /eos-executor.*override/);
    assert.equal(tiered.runs[0].tiers.dispatches.length, 1);
    assert.deepEqual(tiered.runs[0].tiers.main_models, { 'claude-opus-5-5': 1 });
    fs.writeFileSync(path.join(tx, 's-1.jsonl'), '{}\n');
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

// Plan 051 slice 5: the code pass reports cost and phase minutes, so an audit needs no one-off script.
const ev = (hhmm, o) => ({ ts: `2026-11-02T${hhmm}:00Z`, ...o });
const ZERO_BR = { intake: 0, repro: 0, diagnosis: 0, fix: 0, review: 0, ship: 0, owner_wait: 0, idle: 0 };

test('phaseMinutes: bug-resolution phases from the gates; a waiting gate is owner_wait, a gap over 120 minutes idle', T, () => {
  const p = phaseMinutes([
    ev('10:00', { kind: 'step', step: 'S0', result: 'pass' }),
    ev('10:10', { kind: 'gate', id: 'G-PRE', result: 'pass' }),
    ev('10:30', { kind: 'gate', id: 'G1', result: 'pass' }),
    ev('10:40', { kind: 'gate', id: 'G2', result: 'waiting' }),
    ev('11:10', { kind: 'answer', sheet: 'plan', item: 1 }),
    ev('11:20', { kind: 'gate', id: 'G2', result: 'pass' }),
    ev('11:50', { kind: 'step', step: 'S19.1', result: 'pass' }),
    ev('12:00', { kind: 'review', round: 1 }),
    ev('14:30', { kind: 'gate', id: 'G4', result: 'pass' }),
    ev('14:40', { kind: 'step', step: 'END', result: 'pass' }),
  ], 'bug-resolution');
  assert.deepEqual(p, { intake: 10, repro: 20, diagnosis: 20, fix: 30, review: 10, ship: 10, owner_wait: 30, idle: 150 });
});

test('phaseMinutes: review starts at the first review line when no S19 step came; a playbook with no phase map has one work phase', T, () => {
  const r = phaseMinutes([ev('10:00', { kind: 'step', step: 'S0' }), ev('10:05', { kind: 'gate', id: 'G-PRE', result: 'pass' }), ev('10:10', { kind: 'gate', id: 'G1', result: 'pass' }), ev('10:15', { kind: 'gate', id: 'G2', result: 'pass' }), ev('10:45', { kind: 'review', round: 1 }), ev('11:00', { kind: 'review', round: 2 })], 'bug-resolution');
  assert.deepEqual(r, { ...ZERO_BR, intake: 5, repro: 5, diagnosis: 5, fix: 30, review: 15 });
  const w = phaseMinutes([ev('10:00', { kind: 'step', step: 'P1' }), ev('10:20', { kind: 'gate', id: 'G1.1', result: 'waiting' }), ev('10:50', { kind: 'answer', sheet: 'plan' }), ev('13:00', { kind: 'step', step: 'P2' }), ev('13:10', { kind: 'step', step: 'P3' })], 'pr-review');
  assert.deepEqual(w, { work: 30, owner_wait: 30, idle: 130 });
  assert.deepEqual(phaseMinutes([], 'bug-resolution'), ZERO_BR);
  assert.equal(phaseMinutes([ev('10:00', { kind: 'step', step: 'S0' }), { kind: 'step', step: 'S1' }, ev('10:10', { kind: 'step', step: 'S2' })], null).work, 10, 'a line with no time is skipped');
});

// Plan 095: the same windows as the phase cost, for feature-development and ticket-tester too.
test('plan 095: phaseMinutes gives feature-development and ticket-tester their phases; a gate that was never passed leaves the run in the earlier phase', T, () => {
  const fd = phaseMinutes([
    ev('10:00', { kind: 'step', step: 'P1' }), ev('10:10', { kind: 'gate', id: 'G1.9', result: 'waiting' }), ev('10:40', { kind: 'gate', id: 'G1.9', result: 'pass' }),
    ev('11:00', { kind: 'step', step: 'P3' }), ev('11:30', { kind: 'review', round: 1 }), ev('11:45', { kind: 'gate', id: 'G3.4', result: 'pass' }),
    ev('12:00', { kind: 'gate', id: 'G4.4', result: 'pass' }), ev('12:20', { kind: 'step', step: 'END' }),
  ], 'feature-development');
  assert.deepEqual(fd, { plan: 10, 'build-review': 50, tests: 15, ship: 15, finish: 20, after: 0, owner_wait: 30, idle: 0 });
  const tt = phaseMinutes([
    ev('10:00', { kind: 'step', step: 'S0' }), ev('10:05', { kind: 'gate', id: 'G-PLAN', result: 'pass' }), ev('10:20', { kind: 'gate', id: 'G-BUILD', result: 'pass' }),
    ev('10:50', { kind: 'gate', id: 'G-AC', result: 'pass' }), ev('11:00', { kind: 'step', step: 'S9' }),
  ], 'ticket-tester');
  assert.deepEqual(tt, { plan: 5, build: 15, ac: 30, report: 10, fix: 0, green: 0, finish: 0, after: 0, owner_wait: 0, idle: 0 });
  // G3.4 never passed: the time before G4.4 is the phase G4.4 closes (ship), as the phase cost has it; after it the run is in finish
  const skipped = phaseMinutes([ev('10:00', { kind: 'step', step: 'P1' }), ev('10:20', { kind: 'gate', id: 'G4.4', result: 'pass' }), ev('10:30', { kind: 'step', step: 'END' })], 'feature-development');
  assert.deepEqual([skipped.plan, skipped.tests, skipped.ship, skipped.finish], [0, 0, 20, 10]);
  // a review line before G2 passed: the run stays in diagnosis until G2, as the phase cost windows have it (plan 095 pins this; the removed code moved to review at the line)
  const early = phaseMinutes([ev('10:00', { kind: 'step', step: 'S0' }), ev('10:05', { kind: 'gate', id: 'G-PRE', result: 'pass' }), ev('10:10', { kind: 'gate', id: 'G1', result: 'pass' }), ev('10:20', { kind: 'review', round: 1 }), ev('10:40', { kind: 'gate', id: 'G2', result: 'pass' }), ev('10:50', { kind: 'gate', id: 'G4', result: 'pass' }), ev('11:00', { kind: 'step', step: 'END' })], 'bug-resolution');
  assert.deepEqual([early.diagnosis, early.fix, early.review, early.ship], [30, 0, 10, 10]);
  // a ticket-tester run that never fixed anything: G-FIX and G-GREEN never pass, so the time from the report to G-DOD is finish, not fix
  const nofix = phaseMinutes([ev('10:00', { kind: 'step', step: 'S0' }), ev('10:10', { kind: 'gate', id: 'G-REPORT', result: 'pass' }), ev('10:40', { kind: 'gate', id: 'G-DOD', result: 'pass' }), ev('10:45', { kind: 'step', step: 'END' })], 'ticket-tester');
  assert.deepEqual([nofix.fix, nofix.green, nofix.finish, nofix.after], [0, 0, 30, 5]);
});

test('plan 095: biggestCategories keeps three categories of at least half a minute, biggest first, waits included', T, () => {
  assert.deepEqual(biggestCategories({ tests: 12.34, owner: 8, 'product-edit': 0.4, records: 3, idle: 2.26, other: 0.5 }), [['tests', 12.3], ['owner', 8], ['records', 3]]);
  assert.deepEqual(biggestCategories({ text: 0.2 }), []);
  assert.deepEqual(biggestCategories({}), []);
});

test('plan 095: phaseSummary: median minutes over the runs that spent any, n beside it, the two biggest categories; null with no phase map', T, () => {
  const row = (m, top, active) => ({ phase_min: { plan: 10, tests: m, owner_wait: 0, idle: 0 }, phase_cost: top ? { phases: { tests: { minutes: active, top } } } : null });
  const s = phaseSummary([row(20, [['tests', 12], ['owner', 8]], 15), row(40, [['tests', 20], ['product-edit', 10], ['owner', 4]], 30), row(0, null, 0), row(30, null, 0)]);
  assert.deepEqual(s.tests, { n: 3, median_min: 30, median_active_min: 22.5, n_active: 2, n_split: 2, top: [['tests', 16], ['owner', 6]] });
  assert.equal(s.plan.n, 4);
  assert.equal(s.owner_wait.n, 0);
  assert.equal(phaseSummary([{ phase_min: { work: 30, owner_wait: 0, idle: 0 } }]), null);
});

test('plan 095: estimateRow takes the clock at the go-ahead off the run clock; no ratio for ticket-tester or with no stop', T, () => {
  // go-ahead at clock 20 with a 40 minute estimate: stop_at_min 20 + 60 = 80; the run ended at clock 62
  assert.deepEqual(estimateRow({ playbook: 'feature-development', estimate_min: 40, elapsed_min: 62, stop_at_min: 80 }), { estimate_min: 40, clock_min: 62, since_go_min: 42, ratio: 1.05 });
  assert.equal(estimateRow({ playbook: 'feature-development', estimate_min: '40', elapsed_min: '62', stop_at_min: '80' }).ratio, 1.05, 'numbers read as text');
  assert.deepEqual(estimateRow({ playbook: 'ticket-tester', estimate_min: 40, elapsed_min: 62, stop_at_min: 80 }), { estimate_min: 40, clock_min: 62, since_go_min: null, ratio: null });
  assert.equal(estimateRow({ playbook: 'bug-resolution', estimate_min: 40, elapsed_min: 62 }).ratio, null);
  assert.equal(estimateRow({ playbook: 'bug-resolution', estimate_min: 40, elapsed_min: 62, stop_at_min: '' }).ratio, null, 'an empty stop is no stop');
  assert.equal(estimateRow({ playbook: 'bug-resolution', estimate_min: 60, elapsed_min: 70, stop_at_min: 80 }).ratio, null, 'a stop rewritten by hand that puts the go-ahead before the start');
  assert.equal(estimateRow({ playbook: 'bug-resolution', elapsed_min: 62 }), null);
  assert.equal(estimateRow(null), null);
});

// Plan 087: owner minutes per gate, read from the ledger alone.
test('gateWaits: a waiting gate ends at the owner\'s reply or the next gate line that is not waiting; open, late and untimed lines are skipped', T, () => {
  const w = gateWaits([
    ev('10:00', { kind: 'gate', id: 'G1.9', result: 'waiting' }),
    ev('10:12', { kind: 'answer', sheet: 'plan', item: 1 }),
    ev('10:20', { kind: 'gate', id: 'G1.9', result: 'pass' }),
    ev('10:30', { kind: 'gate', id: 'G4.4', result: 'waiting' }),
    ev('10:50', { kind: 'gate', id: 'G4.4', result: 'pass' }),
    ev('11:00', { kind: 'gate', id: 'G-ASK', result: 'waiting' }),
    { ts: '2026-11-02T11:05:00Z', kind: 'answer', late: true },
    { kind: 'gate', id: 'G-ASK', result: 'pass' },
  ]);
  assert.deepEqual(w, [{ id: 'G1.9', min: 12 }, { id: 'G4.4', min: 20 }], 'G-ASK was never answered on a timed, non-late line');
  // Hyper mode writes a standing answer a second after the gate; the wait is still the owner's, so it ends at the real reply.
  const h = gateWaits([
    ev('10:00', { kind: 'gate', id: 'G5', result: 'waiting' }),
    { ts: '2026-11-02T10:00:01Z', kind: 'answer', sheet: 'hyper', item: 'mode', standing: true },
    { ts: '2026-11-02T10:01:00Z', kind: 'answer', sheet: 'x', item: 'revoked' },
    ev('10:25', { kind: 'answer', sheet: 'x', item: 1 }),
  ]);
  assert.deepEqual(h, [{ id: 'G5', min: 25 }], 'a standing answer and a revoke end no wait');
  assert.deepEqual(gateWaits([ev('10:10', { kind: 'gate', id: 'G3', result: 'waiting' }), ev('10:00', { kind: 'answer', sheet: 'x', item: 1 })]), [{ id: 'G3', min: 0 }], 'lines out of time order: never a negative wait');
  assert.deepEqual(gateWaits([]), []);
  assert.deepEqual(gateWaits([ev('10:00', { kind: 'gate', id: 'G2', result: 'waiting' }), ev('10:00', { kind: 'answer', sheet: 'x' })]), [{ id: 'G2', min: 0 }]);
});

test('gateWaitSpans: one wait per run of waiting lines; it ends at the owner\'s reply or the next gate line that is not waiting; an open wait has no end', T, () => {
  const s = gateWaitSpans([
    ev('10:00', { kind: 'gate', id: 'G1.9', result: 'waiting' }),
    ev('10:05', { kind: 'gate', id: 'G1.9', result: 'waiting' }), // asked again: still the same wait
    ev('10:20', { kind: 'gate', id: 'G2', result: 'pass' }),      // the run moved on: a gate line that is not waiting ends it
    ev('10:30', { kind: 'gate', id: 'G4.4', result: 'waiting' }),
  ]);
  const t = (hhmm) => Date.parse(`2026-11-02T${hhmm}:00Z`);
  assert.deepEqual(s, [{ id: 'G1.9', from: t('10:00'), to: t('10:20') }, { id: 'G4.4', from: t('10:30'), to: null }]);
  assert.deepEqual(gateWaits([ev('10:00', { kind: 'gate', id: 'G4.4', result: 'waiting' })]), [], 'an open wait is not a sample');
});

test('plan 073: a line written late is no time point for phases and no first failure', T, () => {
  // G1 was written at 10:50, after the fact: when it really passed is unknown, so 10:30 to 11:00 stays in the phase before it
  const p = phaseMinutes([
    ev('10:00', { kind: 'step', step: 'S0' }), ev('10:10', { kind: 'gate', id: 'G-PRE', result: 'pass' }), ev('10:30', { kind: 'step', step: 'S5' }),
    ev('10:50', { kind: 'gate', id: 'G1', result: 'pass', late: true }), ev('11:00', { kind: 'gate', id: 'G2', result: 'pass' }), ev('11:20', { kind: 'step', step: 'S12' }),
  ], 'bug-resolution');
  assert.deepEqual(p, { ...ZERO_BR, intake: 10, repro: 50, fix: 20 });
  assert.equal(firstFailure([ev('10:00', { kind: 'gate', id: 'G1', result: 'pass' }), ev('10:10', { kind: 'step', step: 'S5', result: 'ok', late: true })]), null);
});

const PRICED = DIGEST.replace('tokens_by:\n  in: 10\n  out: 90\n  cache_read: 800\n  cache_write: 100\n', 'tokens_by:\n  in: 1000000\n  out: 100000\n  cache_read: 5000000\n  cache_write: 400000\ntokens_agents_by:\n  in: 500000\n  out: 0\n  cache_read: 0\n  cache_write: 0\nmodels: ["claude-sonnet-5"]\n');

test('digestCost prices the main thread and the subagents at the digest\'s model; null when the digest lacks what the price needs', T, () => {
  // sonnet 5.5, per million: in 2, out 10, cache read 0.2, cache write 2.5. Main 2 + 1 + 1 + 1 = 5, agents 1.
  assert.equal(digestCost(parseDigest(PRICED)), 6);
  assert.equal(digestCost(parseDigest(DIGEST)), null, 'no model and no agents split in the digest');
  assert.equal(digestCost(parseDigest(PRICED.replace('claude-sonnet-5', 'claude-unknown-9'))), null, 'a model with no price');
  assert.equal(digestCost(parseDigest(PRICED.replace('models: ["claude-sonnet-5"]', 'models: ["claude-sonnet-5", "claude-haiku-4-5"]'))), null, 'two models: which one priced what is unknown');
  assert.equal(digestCost(parseDigest(PRICED.replace('claude-sonnet-5', 'claude-haiku-5-5'))), null, 'a tiered price needs each message, not the totals');
  assert.equal(digestCost(parseDigest(PRICED.replace(/tokens_agents_by:\n(  .*\n){4}/, '').replace('tokens_agents: 200', 'tokens_agents: 0'))), 5, 'no subagents: their split is zero');
  assert.equal(digestCost(parseDigest(PRICED.replace(/tokens_agents_by:\n(  .*\n){4}/, ''))), null, 'subagent tokens with no split');
});

test('collect: each run has cost.usd and kpi.phase_min; an unpriced run is left out of the median cost; the summary line shows it', T, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-collect-'));
  try {
    const mk = (subject, digest, ledger) => {
      const run = path.join(root, 'p1', 'tickets', subject, 'runs', 'bug-resolution-r1');
      fs.mkdirSync(run, { recursive: true });
      fs.mkdirSync(path.join(root, 'p1', 'tickets', subject, 'logs'), { recursive: true });
      fs.writeFileSync(path.join(run, 'state.yaml'), `playbook: "bug-resolution"\nsubject: "${subject}"\nrun: r1\nstatus: done\nstarted: "2026-11-02T10:00:00Z"\n`);
      fs.writeFileSync(path.join(run, 'ledger.jsonl'), ledger.map((e) => JSON.stringify({ ...e, session: `s-${subject}` })).join('\n') + '\n');
      fs.writeFileSync(path.join(root, 'p1', 'tickets', subject, 'logs', 'd.yaml'), digest.replace('session: "s-1"', `session: "s-${subject}"`));
    };
    const ledger = [ev('10:00', { kind: 'step', step: 'S0' }), ev('10:10', { kind: 'gate', id: 'G-PRE', result: 'waiting' }), ev('10:40', { kind: 'gate', id: 'G-PRE', result: 'pass' }), ev('13:00', { kind: 'step', step: 'S1' }), ev('13:05', { kind: 'step', step: 'S2' })];
    mk('T-1', PRICED, ledger);
    mk('T-2', PRICED.replace('tokens_agents_by:\n  in: 500000', 'tokens_agents_by:\n  in: 1500000'), ledger); // 5 + 3 = 8
    mk('T-3', DIGEST, ledger);
    // plan 095: T-1 has a saved line whose phase cost outlived its transcript (none is found here)
    fs.mkdirSync(path.join(root, 'p1', 'metrics', 'runs'), { recursive: true });
    fs.writeFileSync(path.join(root, 'p1', 'metrics', 'runs', '2026-11.jsonl'), JSON.stringify({ run: 'p1/tickets/T-1/runs/bug-resolution-r1', transcripts: 1, phase_cost: { phases: { intake: { minutes: 7, top: [['tests', 5], ['owner', 2]] } } } }) + '\n');
    const out = collect({ projects: root, project: 'p1', since: '2026-11-01', until: '2026-11-10', transcripts: path.join(root, 'none') });
    const by = Object.fromEntries(out.runs.map((r) => [r.subject, r]));
    assert.equal(by['T-1'].cost.usd, 6);
    assert.equal(by['T-2'].cost.usd, 8);
    assert.equal(by['T-3'].cost.usd, null);
    assert.deepEqual(by['T-1'].kpi.phase_min, { ...ZERO_BR, intake: 10, repro: 5, owner_wait: 30, idle: 140 });
    assert.deepEqual(by['T-1'].kpi.gate_waits, [{ id: 'G-PRE', min: 30 }], 'plan 087: the wait from the waiting gate to its pass');
    assert.equal(out.playbooks['bug-resolution'].gate_wait_samples, 3);
    assert.equal(out.playbooks['bug-resolution'].median_gate_wait_min, 30);
    assert.deepEqual(out.playbooks['bug-resolution'].phases.intake, { n: 3, median_min: 10, median_active_min: 7, n_active: 1, n_split: 1, top: [['tests', 5], ['owner', 2]] }, 'plan 095: the saved phase cost is read when the transcript is gone; the runs without one are not counted in it');
    assert.equal(out.playbooks['bug-resolution'].estimate.n, 0);
    assert.ok(summaryLines(out).some((l) => l === '    phase minutes (runs): intake 10 (3), mostly tests 5 and owner 2 over 1 run(s); repro 5 (3); owner_wait 30 (3)'), summaryLines(out).join('\n'));
    assert.match(summaryLines(out)[1], /gate wait 30 min over 3;/);
    assert.match(summaryLines({ ...out, playbooks: { x: { runs: 1, status: {}, contract_fail: {}, contract_unknown: {}, median_gate_wait_min: null, gate_wait_samples: 0, median_cost_usd: null } } })[1], /gate wait \?;/, 'no wait: a question mark');
    assert.equal(out.playbooks['bug-resolution'].median_cost_usd, 7, 'median of 6 and 8; the unpriced run is left out');
    assert.match(summaryLines(out)[1], /median 1200 tokens, \$7\.00 \(2 of 3 priced\), 90 min/);
    assert.match(summaryLines({ ...out, playbooks: { x: { ...out.playbooks['bug-resolution'], runs: 2, priced: 2 } } })[1], /\$7\.00, 90 min/, 'all priced: unchanged');
    assert.equal(by['T-1'].cost.tokens, 1200, 'existing fields keep their names');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('digestCost prices each subagent by its own model when its entry carries model and tokens_by; else at the digest\'s', T, () => {
  const agent = (extra) => `agents:\n  - {type: x, ${extra}}\n`;
  const own = 'model: claude-opus-5-5, tokens_by: {in: 1000000, out: 0, cache_read: 0, cache_write: 0}'; // opus 5.5: in 4
  assert.equal(digestCost(parseDigest(PRICED + agent(own))), 9, 'main 5 at sonnet + the agent 4 at opus');
  assert.equal(digestCost(parseDigest(PRICED + agent('tokens_by: {in: 1000000, out: 0, cache_read: 0, cache_write: 0}'))), 6, 'no model on the entry: the aggregate split at the digest\'s model');
  assert.equal(digestCost(parseDigest(PRICED + agent('model: claude-opus-5-5'))), 6, 'no split on the entry: the aggregate');
  assert.equal(digestCost(parseDigest(PRICED + agent(own.replace('claude-opus-5-5', 'claude-unknown-9')))), null, 'an agent\'s model with no price');
});

test('collect: a session costed from its window is priced message by message, subagents included; null when the transcript is gone', T, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-collect-'));
  try {
    const mkRun = (subject, started, lines) => {
      const run = path.join(root, 'p1', 'tickets', subject, 'runs', 'bug-resolution-r1');
      fs.mkdirSync(run, { recursive: true });
      fs.writeFileSync(path.join(run, 'state.yaml'), `playbook: "bug-resolution"\nsubject: "${subject}"\nrun: r1\nstatus: done\nstarted: "${started}"\n`);
      fs.writeFileSync(path.join(run, 'ledger.jsonl'), lines.map((ts) => JSON.stringify({ kind: 'step', step: 'S1', result: 'pass', ts, session: 's-1' })).join('\n') + '\n');
    };
    mkRun('T-1', '2026-11-02T10:00:00Z', ['2026-11-02T10:00:00Z', '2026-11-02T10:30:00Z']);
    mkRun('T-2', '2026-11-02T11:00:00Z', ['2026-11-02T11:00:00Z', '2026-11-02T11:30:00Z']);
    fs.mkdirSync(path.join(root, 'p1', 'tickets', 'T-1', 'logs'));
    fs.writeFileSync(path.join(root, 'p1', 'tickets', 'T-1', 'logs', 's1.yaml'), DIGEST); // no model in it: the digest cannot price
    const none = collect({ projects: root, project: 'p1', since: '2026-11-01', until: '2026-11-10', transcripts: path.join(root, 'none') });
    for (const r of none.runs) assert.equal(r.cost.usd, null, 'transcript gone');
    // sonnet 5.5 per million: in 2, out 10.
    const msg = (ts, id, usage, model = 'claude-sonnet-5') => JSON.stringify({ type: 'assistant', timestamp: ts, message: { id, model, usage, content: [] } });
    const tx = path.join(root, 'tx', 'c--repo');
    fs.mkdirSync(path.join(tx, 's-1', 'subagents'), { recursive: true });
    fs.writeFileSync(path.join(tx, 's-1.jsonl'), [
      msg('2026-11-02T09:00:00Z', 'early', { input_tokens: 9000000 }), // before both windows
      msg('2026-11-02T10:10:00Z', 'a', { input_tokens: 1000000 }), // $2
      msg('2026-11-02T10:20:00Z', 'b', { output_tokens: 100000 }), // $1
      msg('2026-11-02T11:10:00Z', 'c', { input_tokens: 500000 }), // $1
      msg('2026-11-02T11:20:00Z', 'c', { input_tokens: 500000 }), // the same message again: once
    ].join('\n') + '\n');
    fs.writeFileSync(path.join(tx, 's-1', 'subagents', 'agent-x.jsonl'), msg('2026-11-02T10:15:00Z', 'sub1', { input_tokens: 250000 }, 'claude-opus-5-5') + '\n'); // opus 5.5: in 4, $1
    const w = collect({ projects: root, project: 'p1', since: '2026-11-01', until: '2026-11-10', transcripts: path.join(root, 'tx') });
    const [t1, t2] = w.runs;
    assert.equal(t1.cost.shared, 'windowed');
    assert.equal(t1.cost.usd, 4);
    assert.equal(t2.cost.usd, 1);
    assert.equal(w.playbooks['bug-resolution'].median_cost_usd, 2.5);
    // A message of a model with no price makes the run's cost unknown, never zero.
    fs.appendFileSync(path.join(tx, 's-1.jsonl'), msg('2026-11-02T10:25:00Z', 'x', { input_tokens: 1 }, 'claude-unknown-9') + '\n');
    assert.equal(collect({ projects: root, project: 'p1', since: '2026-11-01', until: '2026-11-10', transcripts: path.join(root, 'tx') }).runs[0].cost.usd, null);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

// Plan 052 slice 2: the code pass stops distorting the numbers.
test('plan 052: R-EVID-01 is unknown, not fail, when the ledger keeps no evidence line at all', T, () => {
  const v = contractVerdicts({ ...base, playbook: 'feature-development', entries: entries(), edits: [], finalMessage: 'Shipped the filter (confirmed, E-P9.9).\n' });
  assert.deepEqual(v['R-EVID-01'], { v: 'unknown', why: "no evidence lines kept; judge the final message's labels" });
  // A fact with no label at all is a breach whatever the ledger kept (plan 052 review).
  const bare = contractVerdicts({ ...base, playbook: 'feature-development', entries: entries(), edits: [], finalMessage: 'Shipped the filter; all tests pass.\n' });
  assert.equal(bare['R-EVID-01'].v, 'fail');
});

test('plan 052: two runs whose windows over one session overlap split its cost there, so the pair is counted once', T, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-collect-'));
  try {
    const mkRun = (subject, started, lines) => {
      const run = path.join(root, 'p1', 'tickets', subject, 'runs', 'pr-feedback-r1');
      fs.mkdirSync(run, { recursive: true });
      fs.writeFileSync(path.join(run, 'state.yaml'), `playbook: "pr-feedback"\nsubject: "${subject}"\nrun: r1\nstatus: done\nstarted: "${started}"\n`);
      fs.writeFileSync(path.join(run, 'ledger.jsonl'), lines.map((ts) => JSON.stringify({ kind: 'step', step: 'S1', result: 'pass', ts, session: 's-1' })).join('\n') + '\n');
    };
    // T-1 from 10:00 to 10:40, T-2 from 10:20 to 11:00: both are live from 10:20 to 10:40.
    mkRun('T-1', '2026-11-02T10:00:00Z', ['2026-11-02T10:00:00Z', '2026-11-02T10:40:00Z']);
    mkRun('T-2', '2026-11-02T10:20:00Z', ['2026-11-02T10:20:00Z', '2026-11-02T11:00:00Z']);
    fs.mkdirSync(path.join(root, 'p1', 'tickets', 'T-1', 'logs'));
    fs.writeFileSync(path.join(root, 'p1', 'tickets', 'T-1', 'logs', 's1.yaml'), DIGEST);
    const calls = (n) => Array.from({ length: n }, (_, i) => ({ type: 'tool_use', id: `t${Math.random()}${i}`, name: 'Read', input: {} }));
    // sonnet 5 per million: in 2.
    const msg = (ts, id, input_tokens, nCalls) => JSON.stringify({ type: 'assistant', timestamp: ts, message: { id, model: 'claude-sonnet-5', usage: { input_tokens, output_tokens: 0 }, content: calls(nCalls) } });
    const tx = path.join(root, 'tx', 'c--repo');
    fs.mkdirSync(tx, { recursive: true });
    fs.writeFileSync(path.join(tx, 's-1.jsonl'), [
      msg('2026-11-02T10:05:00Z', 'a', 1000000, 2), msg('2026-11-02T10:15:00Z', 'a2', 0, 0), // T-1 only: $2
      msg('2026-11-02T10:25:00Z', 'b', 500000, 2), msg('2026-11-02T10:35:00Z', 'b2', 0, 0), // both: $1, half each
      msg('2026-11-02T10:45:00Z', 'c', 250000, 1), msg('2026-11-02T10:55:00Z', 'c2', 0, 0), // T-2 only: $0.5
    ].join('\n') + '\n');
    const w = collect({ projects: root, project: 'p1', since: '2026-11-01', until: '2026-11-10', transcripts: path.join(root, 'tx') });
    const [t1, t2] = w.runs;
    for (const r of [t1, t2]) assert.equal(r.cost.shared, 'split');
    assert.deepEqual([t1.cost.tokens, t2.cost.tokens], [1250000, 500000]);
    assert.deepEqual([t1.cost.usd, t2.cost.usd], [2.5, 1]);
    assert.deepEqual([t1.cost.tool_calls, t2.cost.tool_calls], [3, 2]);
    assert.deepEqual([t1.cost.active_min, t2.cost.active_min], [15, 15]);
    assert.equal(t1.cost.tokens + t2.cost.tokens, 1750000, 'the session counted once across the pair');
    assert.equal(w.playbooks['pr-feedback'].median_cost_usd, 1.75, 'split runs stay in the medians');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

// --- Plan 056 slice 2a: one derived metrics line per closed run --------------------------------------------------------
const COMMIT_F = ['git', 'commit', '-F'].join(' '); // built at run time: a literal would read as a commit to the guards

/** A Vault with one bug-resolution run of session s-1, its digest, and a transcript with one subagent. */
function derivedFixture({ status = 'done', updated = '2026-11-02T10:41:00Z', coverage = true } = {}) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'derive-'));
  const vault = path.join(base, 'vault'); const projects = path.join(vault, 'projects');
  fs.mkdirSync(path.join(vault, 'local'), { recursive: true });
  fs.writeFileSync(path.join(vault, 'local', 'counter-signatures.txt'), MACHINE_ROWS);
  const subj = path.join(projects, 'p1', 'tickets', 'ABC-1');
  const dir = path.join(subj, 'runs', 'bug-resolution-r1');
  for (const d of [path.join(dir, 'sheets'), path.join(dir, 'evidence'), path.join(subj, 'logs')]) fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(dir, 'state.yaml'), `playbook: "bug-resolution"\nsubject: "ABC-1"\nstatus: ${status}\nstarted: "2026-11-02T10:00:00Z"\nupdated: "${updated}"\n`);
  const L = (o) => JSON.stringify({ session: 's-1', ...o });
  fs.writeFileSync(path.join(dir, 'ledger.jsonl'), [
    L({ ts: '2026-11-02T10:02:00Z', kind: 'step', step: 'S1' }),
    L({ ts: '2026-11-02T10:20:00Z', kind: 'answer', sheet: 'go-ahead', item: '1', verbatim: 'yes' }),
    L({ ts: '2026-11-02T10:21:00Z', kind: 'answer', sheet: 'go-ahead', item: '2', verbatim: 'yes', standing: true }),
    L({ ts: '2026-11-02T10:22:00Z', kind: 'answer', sheet: 'pre-flight', item: '1', verbatim: 'x', assumed: true }),
    L({ ts: '2026-11-02T10:23:00Z', kind: 'answer', sheet: 'fix', item: '1', verbatim: 'take B', option: 'B', taken_as: 'B' }),
    L({ ts: '2026-11-02T10:40:00Z', kind: 'gate', id: 'G4', result: 'pass' }),
  ].join('\n') + '\n');
  fs.writeFileSync(path.join(dir, 'intake.md'), '# intake\n');
  fs.writeFileSync(path.join(dir, 'sheets', 'go-ahead.md'), '# sheet\n');
  if (coverage) fs.writeFileSync(path.join(dir, 'evidence', 'G1.md'), ['# G1', '', '## Coverage', '', '| ID | Kind | Evidence | Note |', '|---|---|---|---|',
    '| PRE1 | PRE | tenant T1 (owner answer ledger.jsonl:4) | |', '| STEP1 | STEP | e2e/a.spec.ts:12 | |', '| STEP2 | STEP | | gap |',
    '| OBS1 | OBS | e2e/a.spec.ts:20, matches the ticket\'s actual: yes | |', '', '## Verdict', 'reproduced'].join('\n'));
  else fs.writeFileSync(path.join(dir, 'evidence', 'G1.md'), '# G1\nreproduced\n');
  // The digest's tests: red at 10:06 and green at 10:35 inside the window, one red at 12:00 outside it.
  fs.writeFileSync(path.join(subj, 'logs', '2026-11-02-s-1.yaml'), DIGEST
    .replace('ts: "2026-11-02T10:30:00.000Z", exit: 1', 'ts: "2026-11-02T10:06:00.000Z", exit: 1')
    .replace('ts: "2026-11-02T11:30:00.000Z", exit: 0}', 'ts: "2026-11-02T10:35:00.000Z", exit: 0}\n  - {kind: test, cmd: "npm test", ts: "2026-11-02T12:00:00.000Z", exit: 1}'));
  const tx = path.join(base, 'tx', 'c--repo'); fs.mkdirSync(path.join(tx, 's-1', 'subagents'), { recursive: true });
  const at = (m, s = 0) => `2026-11-02T10:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.000Z`;
  const A = (ts, content, model = 'claude-opus-5-5') => JSON.stringify({ type: 'assistant', timestamp: ts, sessionId: 's-1', message: { model, content } });
  const use = (id, name, input) => [{ type: 'tool_use', id, name, input }];
  const R = (ts, id) => JSON.stringify({ type: 'user', timestamp: ts, message: { content: [{ type: 'tool_result', tool_use_id: id, content: 'ok' }] } });
  const U = (ts, text) => JSON.stringify({ type: 'user', timestamp: ts, message: { content: text } });
  fs.writeFileSync(path.join(tx, 's-1.jsonl'), [
    U(at(0), 'fix ABC-1'),
    A(at(1), use('t1', 'Read', { file_path: 'C:/Projects/engineering-os/playbooks/bug-resolution/SKILL.md' })), R(at(1, 30), 't1'),
    A(at(3, 30), use('t2', 'Bash', { command: 'node C:/core/tools/run-state/ledger.mjs append --kind step' })), R(at(4, 30), 't2'),
    A(at(5, 30), use('t3', 'Bash', { command: 'npx zorkrun src/a.test.ts' })), R(at(9, 30), 't3'),
    A(at(10, 30), use('t4', 'Edit', { file_path: 'C:/repo/src/a.ts' })), R(at(10, 40), 't4'),
    A(at(12, 40), [{ type: 'text', text: 'the sheet' }]),
    U(at(30), 'no, use the other screen'),
    A(at(31), use('t5', 'Bash', { command: 'git -C C:/repo status' })), R(at(31, 30), 't5'),
    A(at(32, 30), use('t6', 'Bash', { command: 'npx zorkc --noEmit && node C:/core/tools/run-state/checks.mjs g4 r' })), R(at(33, 30), 't6'),
    A(at(34, 30), use('t7', 'Bash', { command: `node C:/core/tools/run-state/ledger.mjs append --kind side_effect && ${COMMIT_F} ${vault}/m.txt` })), R(at(35), 't7'),
    A(at(36), [{ type: 'text', text: 'done' }], '<synthetic>'),
    U('2026-11-02T13:00:00.000Z', 'outside the window'),
  ].join('\n') + '\n');
  fs.writeFileSync(path.join(tx, 's-1', 'subagents', 'agent-a1.jsonl'), A(at(15), use('x', 'Read', { file_path: 'C:/repo/src/a.ts' }), 'claude-sonnet-5-5') + '\n');
  fs.writeFileSync(path.join(tx, 's-1', 'subagents', 'agent-a1.meta.json'), JSON.stringify({ agentType: 'eos-executor' }));
  return { base, vault, projects, dir, transcripts: path.join(base, 'tx'), rel: 'p1/tickets/ABC-1/runs/bug-resolution-r1' };
}

test('plan 056: classifyCall puts test runners and git before records, Vault paths in records, product edits apart', T, () => {
  const vault = 'C:/V';
  assert.equal(classifyCall('Bash', { command: 'npx zorkc --noEmit && node C:/core/tools/run-state/checks.mjs g4 r' }, { vault, sig: MACHINE }), 'tests');
  assert.equal(classifyCall('Bash', { command: `node ledger.mjs append && ${COMMIT_F} C:/V/m.txt` }, { vault, sig: MACHINE }), 'git');
  assert.equal(classifyCall('Bash', { command: 'node C:/core/tools/run-state/ledger.mjs append --kind step' }, { vault, sig: MACHINE }), 'records');
  assert.equal(classifyCall('PowerShell', { command: 'Get-Content C:/V/projects/p/x.md' }, { vault, sig: MACHINE }), 'records');
  assert.equal(classifyCall('Write', { file_path: 'C:\\V\\projects\\p\\tickets\\A\\runs\\r\\intake.md' }, { vault, sig: MACHINE }), 'records');
  assert.equal(classifyCall('Edit', { file_path: 'C:/repo/src/a.ts' }, { vault, sig: MACHINE }), 'product-edit');
  assert.equal(classifyCall('Read', { file_path: 'C:/repo/src/a.ts' }, { vault, sig: MACHINE }), 'product-read');
  assert.equal(classifyCall('Read', { file_path: 'C:/Projects/engineering-os/rules/core.md' }, { vault, sig: MACHINE }), 'playbook-read');
  assert.equal(classifyCall('Agent', {}, { vault, sig: MACHINE }), 'dispatch');
});

test('plan 081 F5b: a suite run, a map read through a variable and a read of Core\'s own tool source are not record work', T, () => {
  const vault = 'C:/V';
  const R = 'C:/V/projects/a/tickets/T-1/runs/bug-resolution-r1';
  const k = (command) => classifyCall('Bash', { command }, { vault, sig: MACHINE });
  // verify.mjs suite and ids run (or read the output of) the suite: tests
  assert.equal(k(`node "$EOS_CORE/tools/run-state/verify.mjs" suite ${R} --repo fe --project "$PROJECT_YAML" --timeout-min 20`), 'tests');
  assert.equal(k('node "$EOS_CORE/tools/run-state/verify.mjs" ids test "$OUT/base-suite.txt"'), 'tests');
  // the maps of the project, named through a variable the path pattern cannot see: knowledge
  assert.equal(k('cat "$K/conventions.md"'), 'knowledge');
  assert.equal(k('sed -n 1,40p "$KNOWLEDGE/environment.md"'), 'knowledge');
  assert.equal(k('cat "$PROJECT_YAML"'), 'knowledge');
  // reading a run-state tool's source or usage to learn it is reading Core, never record work
  assert.equal(k('grep -n "append --batch" "$EOS_CORE/tools/run-state/ledger.mjs"'), 'playbook-read');
  assert.equal(k('sed -n 1,60p C:/Projects/engineering-os/tools/run-state/checks.mjs'), 'playbook-read');
  // only Core's own tools, and not an edit: a product's `tools/<dir>/x.mjs` is a product read, `sed -i` is no read
  assert.equal(k('cat C:/app/tools/build/x.mjs'), 'product-read');
  assert.equal(k('grep -n step C:/app/tools/lint/rules.mjs'), 'product-read');
  assert.equal(k('sed -i "s/a/b/" "$EOS_CORE/tools/run-state/ledger.mjs"'), 'records');
  assert.equal(k('sed -n 1,20p "$EOS_CORE/tools/eval/collect.mjs"'), 'playbook-read');
  // what stays records: running the tool, reading a run's own files
  assert.equal(k(`node "$EOS_CORE/tools/run-state/ledger.mjs" append ${R} --batch -`), 'records');
  assert.equal(k(`node "$EOS_CORE/tools/run-state/checks.mjs" brief ${R}/subagents/x-brief.md`), 'records');
  assert.equal(k(`grep -n step ${R}/ledger.jsonl`), 'records');
});

test('plan 081 F5b review: each reader of Core\'s own tool source through $EOS_CORE or the checkout is playbook-read, and each editing sed is not (a table, so every row reports)', T, () => {
  const k = (command) => classifyCall('Bash', { command }, { vault: 'C:/V', sig: MACHINE });
  const rows = [
    // before TOOL_READ these read as the product's own file (or, for the run-state tools, as record work)
    ['cat "$EOS_CORE/tools/eval/collect.mjs"', 'playbook-read'],
    ['head -20 C:/Projects/engineering-os/tools/eval/collect.mjs', 'playbook-read'],
    ['sed -n 1,5p "$EOS_CORE/tools/eval/collect.mjs"', 'playbook-read'],
    ['grep -n "append" "$EOS_CORE/tools/run-state/ledger.mjs"', 'playbook-read'],
    // an editing sed is no read, whatever its spelling: the pre-exclusion shape of the regex classed every one of these playbook-read
    ['sed -i "s/a/b/" "$EOS_CORE/tools/eval/collect.mjs"', 'shell-other'],
    ["sed -i.bak 's/a/b/' $EOS_CORE/tools/eval/collect.mjs", 'shell-other'],
    ["sed -ni 's/a/b/p' $EOS_CORE/tools/eval/collect.mjs", 'shell-other'],
    ['sed --in-place "s/a/b/" $EOS_CORE/tools/eval/collect.mjs', 'shell-other'],
    ['sed -i "s/a/b/" "$EOS_CORE/tools/run-state/ledger.mjs"', 'records'],
  ];
  assert.deepEqual(rows.filter(([c, want]) => k(c) !== want).map(([c, want]) => `${want}: ${c} (got ${k(c)})`), []);
});

test('plan 069 eval: a command that only writes its output to a run folder is the work it runs, not records', T, () => {
  const vault = 'C:/V';
  const E = 'C:/V/projects/a/tickets/T-1/runs/ticket-tester-r2/evidence/e2e';
  // a wait loop polling a background run's progress file is waiting, as a Monitor is
  assert.equal(classifyCall('Bash', { command: `E=${E}; for i in $(seq 1 58); do grep -q "^a done" $E/progress.txt 2>/dev/null && break; sleep 10; done; cat $E/progress.txt` }, { vault, sig: MACHINE }), 'wait-bg');
  assert.equal(classifyCall('Bash', { command: `node C:/core/tools/run-state/checks.mjs budget ${E}; for i in $(seq 1 280); do grep -aq '^exit=' "${E}/e2e-3.txt" && break; sleep 5; done` }, { vault, sig: MACHINE }), 'wait-bg');
  // a probe loop waiting for a server is the environment
  assert.equal(classifyCall('Bash', { command: `for i in $(seq 1 30); do if netstat -ano | grep -qE ':4000 .*LISTEN'; then break; fi; sleep 2; done > ${E}/bff-probe-1.txt` }, { vault, sig: MACHINE }), 'env');
  // a browser or spec script run from the run folder is the reproduction or the proof
  assert.equal(classifyCall('Bash', { command: `cd "${E}" && PLAN=p30 NODE_PATH=C:/app/zorkmods timeout 420 node p10-myjobs.js` }, { vault, sig: MACHINE }), 'tests');
  assert.equal(classifyCall('Bash', { command: `sh ${E}/../work/fix/pw.sh fix-try1 --project=desktop tests/tt-AC-5.spec.ts` }, { vault, sig: MACHINE }), 'tests');
  // the record work itself stays records
  assert.equal(classifyCall('Bash', { command: `cat ${E}/../../ledger.jsonl | tail -5` }, { vault, sig: MACHINE }), 'records');
  assert.equal(classifyCall('Bash', { command: `node C:/core/tools/run-state/ledger.mjs append ${E}/../.. --batch @lines.txt` }, { vault, sig: MACHINE }), 'records');
  assert.equal(classifyCall('Bash', { command: `cat > ${E}/../work/lint.sh <<'EOF'\nnpx zorkfix src\nEOF` }, { vault, sig: MACHINE }), 'records');
});

// --- Plan 073 slice 0: the time map (main thread and subagents, by activity) and the record waste ---------------------
test('plan 073: classifyCall puts e2e kit reads and edits in kit, not records; a spec run through npm run is tests', T, () => {
  const vault = 'C:/V';
  const K = 'C:/V/projects/a/e2e-kit';
  assert.equal(classifyCall('Read', { file_path: `${K}/README.md` }, { vault, sig: MACHINE }), 'kit');
  assert.equal(classifyCall('Grep', { pattern: 'storageState', path: `${K}/support` }, { vault, sig: MACHINE }), 'kit');
  assert.equal(classifyCall('Bash', { command: `cd ${K} && grep -rn storageState support fixtures | head -5` }, { vault, sig: MACHINE }), 'kit');
  assert.equal(classifyCall('Bash', { command: 'cat "$TMP/eos/e2e-kit/a/retro-r1/catalog.md"' }, { vault, sig: MACHINE }), 'kit');
  assert.equal(classifyCall('Write', { file_path: `${K}/specs/tickets/T-1/a.spec.ts` }, { vault, sig: MACHINE }), 'kit');
  assert.equal(classifyCall('Bash', { command: `cd ${K} && npm run run -- specs/tickets/T-1/a.spec.ts --reporter=list` }, { vault, sig: MACHINE }), 'tests');
  assert.equal(classifyCall('Bash', { command: `cd ${K} && npx zorkbrowser test specs/a.spec.ts` }, { vault, sig: MACHINE }), 'tests');
  assert.equal(classifyCall('Bash', { command: `git -C ${K} log -1` }, { vault, sig: MACHINE }), 'git');
  assert.equal(classifyCall('Read', { file_path: 'C:/Projects/engineering-os/playbooks/e2e-kit/SKILL.md' }, { vault, sig: MACHINE }), 'playbook-read');
  assert.equal(classifyCall('Read', { file_path: 'C:/V/projects/a/tickets/T-1/runs/r/state.yaml' }, { vault, sig: MACHINE }), 'records');
  // the browser tool's launcher names its server `browser` (tools/browser/mcp-server.mjs), not zorkbrowser
  assert.equal(classifyCall('mcp__browser__browser_run_code_unsafe', { code: 'async (page) => {}' }, { vault, sig: MACHINE }), 'browser');
  assert.equal(classifyCall('mcp__zorkbrowser__browser_snapshot', {}, { vault, sig: MACHINE }), 'browser');
});

test('plan 073: classifyCall follows the hand labels of slice 0: setup, reads and edits by what they do, not by the tool named', T, () => {
  const vault = 'C:/V';
  const k = (command) => classifyCall('Bash', { command }, { vault, sig: MACHINE });
  // a tree made for the run is the environment; a search of the code with git is reading the product
  assert.equal(k('cd /c/app; git worktree add --detach "C:/app-base" origin/dev 2>&1 | tail -2'), 'env');
  assert.equal(k(`cd C:/app-base && git grep -n "WidgetInput" -- 'libs/*.ts'`), 'product-read');
  // a formatter that writes the product is an edit, even with a diff after it
  assert.equal(k('cd C:/app && node zorkmods/prettier/bin/prettier.cjs --write libs/a.tsx && git diff --stat'), 'product-edit');
  // the project's maps in the Vault are knowledge, not run records
  assert.equal(k('cat /c/V/projects/a/extensions/adapters/workspace.md | head -60'), 'knowledge');
  assert.equal(classifyCall('Read', { file_path: 'C:/V/projects/a/environment.md' }, { vault, sig: MACHINE }), 'knowledge');
  // starting or probing the browser tool is the environment
  assert.equal(k('cd C:/app && node "$EOS_CORE/tools/browser/mcp-server.mjs" --help 2>&1 | head -20; ls "$TMP/eos/e2e-kit/a/auth"'), 'env');
  // reading a playbook through $EOS_CORE is a playbook read
  assert.equal(k(`sed -n '1,40p' "$EOS_CORE/playbooks/_shared/watch.md"`), 'playbook-read');
  // a search or read of the product tree from the shell is a product read
  assert.equal(k('cd C:/app-repro; grep -rn "export const pickView" libs | head'), 'product-read');
  // a kit's spec runner, and reading a test run's own output, are tests
  assert.equal(classifyCall('PowerShell', { command: "Set-Location 'C:\\V\\projects\\a\\e2e-kit'; & powershell -NoProfile -File scripts\\run.ps1 specs/tickets/T-1 --project=specs" }, { vault, sig: MACHINE }), 'tests');
  assert.equal(k('f=$(ls -d "$TEMP/eos/e2e-kit/a/out/20261207-134945/test-results"/*/ | head -1); grep -n "Page snapshot" "$f/error-context.md"'), 'tests');
  // a read-only git query whose answer is written into a run record is record work; a commit stays git
  assert.equal(k('R=C:/V/projects/a/tickets/T-1/runs/r; H=$(git -C C:/app rev-parse --short=12 HEAD); sed -i "s/^anchor: .*/anchor: $H/" "$R/state.yaml"'), 'records');
  assert.equal(k(`node C:/core/tools/run-state/ledger.mjs append && ${COMMIT_F} C:/V/m.txt`), 'git');
  // second sample: an installed skill is a playbook; continuing a subagent is a dispatch; project.yaml is knowledge;
  // a test run's trace or saved red output is read as part of the test; cloning the kit for its retro is kit work
  assert.equal(classifyCall('Read', { file_path: 'C:/Users/u/profiles/x/home/skills/bug-resolution/references/phases/p4-fix.md' }, { vault, sig: MACHINE }), 'playbook-read');
  assert.equal(k('S=C:/Users/u/home/skills/bug-resolution; sed -n 24,32p $S/references/phases/p1-reproduce.md'), 'playbook-read');
  // a repository install keeps the shared files once, in .claude/skills/_shared/ (plan 093)
  assert.equal(k('sed -n 1,40p C:/app/.claude/skills/_shared/run-contract.md'), 'playbook-read');
  assert.equal(classifyCall('Bash', { command: 'grep -n G1 /c/app/.claude/skills/_shared/gates.md' }, { vault, sig: {} }), 'playbook-read');
  assert.equal(classifyCall('Bash', { command: 'cat .claude/skills/_shared/qa.md' }, { vault, sig: {} }), 'playbook-read');
  assert.equal(classifyCall('SendMessage', { to: 'a1', message: 'Continue for step 20' }, { vault, sig: MACHINE }), 'dispatch');
  assert.equal(k('cat /c/V/projects/a/project.yaml'), 'knowledge');
  assert.equal(k('T="$TEMP/eos/r1"; grep -A16 "keeps the id" "$T/r1-red-base.txt" | sed -n 3,16p'), 'tests');
  assert.equal(k(`S="$LOCALAPPDATA/Temp/eos/r1/traces/r"; ls "$S"; node -e "console.log(1)"`), 'tests');
  assert.equal(k('K=C:/V/projects/a/e2e-kit; C="$TMP/eos/e2e-kit/a/retro-r1"; git clone -q "$K" "$C"'), 'kit');
  // third sample: code read at a commit; a search of a test run's results; a reproduction script run from PowerShell;
  // listing trees and finding processes are the environment
  assert.equal(k('cd C:/app && git show 0a1b2c3d4e5f:libs/a/job.js | sed -n 135,150p'), 'product-read');
  assert.equal(classifyCall('Grep', { pattern: 'saved|alert', path: 'C:/app/e2e/T-1/test-results' }, { vault, sig: MACHINE }), 'tests');
  assert.equal(classifyCall('PowerShell', { command: '& "$env:TEMP\\eos\\T-1-r1\\run.ps1" 2; Get-Content "$env:TEMP\\eos\\T-1-r1\\repro-run2.txt" -Tail 70' }, { vault, sig: MACHINE }), 'tests');
  assert.equal(k('cd C:/app && git worktree list | head -20'), 'env');
  assert.equal(classifyCall('PowerShell', { command: "Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Select-Object ProcessId" }, { vault, sig: MACHINE }), 'env');
});

test('plan 073 review: near misses of the slice 0 rules keep their own category', T, () => {
  const vault = 'C:/V';
  const k = (command) => classifyCall('Bash', { command }, { vault, sig: MACHINE });
  // the token proxy's read form reads the product; a heredoc that writes a product file edits it
  assert.equal(k('rtk read libs/a.ts'), 'product-read');
  assert.equal(k("cat > libs/a.ts <<'EOF'\nexport const a = 1;\nEOF"), 'product-edit');
  assert.equal(k('echo x | tee libs/a.txt'), 'product-edit');
  // a stderr redirect is no write, and a heredoc into /tmp is the run's own file
  assert.equal(k('cat C:/app/libs/a.ts 2>/dev/null | head'), 'product-read');
  assert.equal(k('cat libs/a.ts 2>&1'), 'product-read');
  assert.equal(k("cat > /tmp/notes.txt <<'EOF'\nx\nEOF"), 'shell-other');
  // a repository's own index.md under a projects folder is not the Vault's maps; an in-repo project's maps are knowledge
  assert.equal(classifyCall('Read', { file_path: 'C:/Projects/app/index.md' }, { vault, sig: MACHINE }), 'product-read');
  assert.equal(classifyCall('Read', { file_path: 'C:/app/.eos/knowledge/environment.md' }, { vault, sig: MACHINE }), 'knowledge');
  assert.equal(k('cat /c/V/projects/a/environment.md'), 'knowledge');
});

test('plan 073: recordWaste counts evidence IDs nothing cites and foreground process pairs', T, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'waste-'));
  try {
    for (const d of ['sheets', 'ship']) fs.mkdirSync(path.join(dir, d));
    fs.writeFileSync(path.join(dir, 'sheets', 'go-ahead.md'), 'Reproduced (confirmed, E-S1).\n');
    fs.writeFileSync(path.join(dir, 'report.md'), 'See E-S3-1.\n');
    const entries = [
      { ts: '2026-11-02T10:00:00.000Z', kind: 'evidence', id: 'E-S1', claim: 'a' },
      { ts: '2026-11-02T10:01:00.000Z', kind: 'step', step: 'S2', evidence: { id: 'E-S2', claim: 'b' } },
      { ts: '2026-11-02T10:02:00.000Z', kind: 'evidence', id: 'E-S3', claim: 'c' },
      { ts: '2026-11-02T10:02:30.000Z', kind: 'evidence', id: 'E-S3-1', claim: 'd' },
      { ts: '2026-11-02T10:03:00.000Z', kind: 'gate', gate: 'G2', result: 'pass', summary: 'cause shown by E-S2', evidence: { id: 'E-G2' } },
      { ts: '2026-11-02T10:04:00.000Z', kind: 'process', event: 'started', pid: 1, command: 'npm test' },
      { ts: '2026-11-02T10:04:00.400Z', kind: 'process', event: 'stopped', pid: 1, command: 'npm test' },
      { ts: '2026-11-02T10:05:00.000Z', kind: 'process', event: 'started', pid: 2, command: 'npm start' },
      { ts: '2026-11-02T10:15:00.000Z', kind: 'process', event: 'stopped', pid: 2, command: 'npm start' },
      { ts: '2026-11-02T10:16:00.000Z', kind: 'process', event: 'started', pid: 3, command: 'npm start' },
    ];
    // E-S3 is cited by no sheet, report, final message or gate ("E-S3-1" is another ID); E-G2 rides on its gate line.
    assert.deepEqual(recordWaste(dir, entries), { evidence_ids: 5, uncited: 1, uncited_share: 0.2, process_lines: 5, paired_at_once: 1 });
    assert.deepEqual(recordWaste(dir, []), { evidence_ids: 0, uncited: 0, uncited_share: null, process_lines: 0, paired_at_once: 0 });
    // the final message, a ship body and the AC matrix are readers too
    fs.mkdirSync(path.join(dir, 'verification'));
    fs.writeFileSync(path.join(dir, 'final-message.md'), 'Fixed (confirmed, E-F1).\n');
    fs.writeFileSync(path.join(dir, 'ship', 'pr-body.md'), 'Proof: E-F2\n');
    fs.writeFileSync(path.join(dir, 'verification', 'ac-matrix.md'), '| AC-1 | E-F3 |\n');
    const more = ['E-F1', 'E-F2', 'E-F3', 'E-F4'].map((id) => ({ ts: '2026-11-02T10:00:00.000Z', kind: 'evidence', id, claim: 'x' }));
    assert.deepEqual(recordWaste(dir, more), { evidence_ids: 4, uncited: 1, uncited_share: 0.25, process_lines: 0, paired_at_once: 0 });
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('plan 073: deriveRun and collect carry the subagents\' minutes and every thread\'s calls by category, and the record waste', T, () => {
  const f = derivedFixture();
  try {
    const at = (m, s = 0) => `2026-11-02T10:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.000Z`;
    const A = (ts, content) => JSON.stringify({ type: 'assistant', timestamp: ts, sessionId: 's-1', message: { model: 'claude-sonnet-5-5', content } });
    const use = (id, name, input) => [{ type: 'tool_use', id, name, input }];
    const R = (ts, id) => JSON.stringify({ type: 'user', timestamp: ts, message: { content: [{ type: 'tool_result', tool_use_id: id, content: 'ok' }] } });
    const U = (ts, text) => JSON.stringify({ type: 'user', timestamp: ts, message: { content: text } });
    const sub = path.join(f.transcripts, 'c--repo', 's-1', 'subagents');
    fs.writeFileSync(path.join(sub, 'agent-a2.jsonl'), [
      U(at(15, 30), 'Your brief is the file b.md'),
      A(at(16), use('k1', 'Read', { file_path: `${f.vault}/projects/p1/e2e-kit/README.md` })), R(at(16, 30), 'k1'),
      A(at(17, 30), use('k2', 'Bash', { command: 'npx zorkbrowser test a.spec.ts' })), R(at(20, 30), 'k2'),
      A(at(21), [{ type: 'text', text: 'report: done' }]),
      U(at(35), 'continue with step 20'), // a continuation is the main thread's wait, not the agent's work
      A(at(35, 30), [{ type: 'text', text: 'report: done' }]),
    ].join('\n') + '\n');
    const line = deriveRun({ projects: f.projects, project: 'p1', dir: f.dir, transcripts: f.transcripts });
    // the slice 0 classifier changed what records_share and minutes mean: its lines are v 2, not comparable with v 1
    assert.equal(line.v, 2);
    assert.deepEqual(line.minutes_agents, { kit: 1, tests: 4, text: 1, idle: 14, active: 6 });
    assert.deepEqual(line.agents, { n: 2, active_min: 6 });
    assert.deepEqual(line.calls, {
      main: { 'playbook-read': 1, records: 1, tests: 2, 'product-edit': 1, git: 2 },
      agents: { 'product-read': 1, kit: 1, tests: 1 },
    });
    assert.deepEqual(line.record_waste, { evidence_ids: 0, uncited: 0, uncited_share: null, process_lines: 0, paired_at_once: 0 });
    const out = collect({ projects: f.projects, project: 'p1', since: '2026-11-01', until: '2026-11-03', transcripts: f.transcripts });
    const run = out.runs.find((r) => r.run === f.rel);
    assert.deepEqual(run.time_map.agents, line.minutes_agents);
    assert.deepEqual(run.time_map.calls, line.calls);
    assert.deepEqual(run.record_waste, line.record_waste);
  } finally { fs.rmSync(f.base, { recursive: true, force: true }); }
});

test('plan 056: coverageCounts reads the G1 Coverage table; null when there is none', T, () => {
  const f = derivedFixture();
  try {
    assert.deepEqual(coverageCounts(fs.readFileSync(path.join(f.dir, 'evidence', 'G1.md'), 'utf8')), { rows: 4, PRE: 1, STEP: 2, OBS: 1, gaps: 1, answered: 1 });
    assert.equal(coverageCounts('# G1\nreproduced\n'), null);
    assert.equal(coverageCounts(null), null);
  } finally { fs.rmSync(f.base, { recursive: true, force: true }); }
});

test('plan 056: deriveRun keeps identifiers, counts and paths only: models, owner, fidelity, tests, records, minutes, stale flag', T, () => {
  const f = derivedFixture();
  try {
    const line = deriveRun({ projects: f.projects, project: 'p1', dir: f.dir, transcripts: f.transcripts });
    assert.equal(line.run, f.rel);
    assert.equal(line.playbook, 'bug-resolution');
    assert.deepEqual(line.models, { main: ['claude-opus-5-5'], dispatches: [{ agent: 'eos-executor', model: 'claude-sonnet-5-5', n: 1 }] });
    assert.deepEqual(line.owner, { turns: 1, answers: 2, standing: 1, assumed: 1, corrections: 1, unprompted: [{ ts: '2026-11-02T10:30:00.000Z', step: 'S1' }] }); // plan 077 M1: the owner's turn no answer line quotes
    assert.equal(line.fidelity_questions, 1);
    assert.deepEqual(line.g1_coverage, { rows: 4, PRE: 1, STEP: 2, OBS: 1, gaps: 1, answered: 1 });
    assert.deepEqual(line.tests, { order: 'RG', runs: 2, dropped: false });
    assert.deepEqual(line.records, { files: 5, authored: 3, tool: 2 });
    assert.equal(line.minutes.records, 3);
    assert.equal(line.minutes.tests, 7);
    assert.equal(line.minutes.git, 3);
    assert.equal(line.minutes['product-edit'], 1.2);
    assert.equal(line.minutes.text, 3);
    assert.equal(line.minutes.active, 18.7);
    assert.equal(line.records_share, 0.16);
    assert.deepEqual(line.stale_state, { flag: false, why: [] });
    assert.equal(line.transcripts, 1);
    const text = JSON.stringify(line);
    for (const leak of ['no, use the other screen', 'take B', 'zorkrun', 'the sheet']) assert.ok(!text.includes(leak), `no prompt or command text: ${leak}`);
  } finally { fs.rmSync(f.base, { recursive: true, force: true }); }
});

test('plan 056: deriveRun is tolerant: no Coverage table, no transcript; a stale state.yaml is flagged', T, () => {
  const f = derivedFixture({ status: 'running', updated: '2026-11-02T10:30:00Z', coverage: false });
  try {
    const line = deriveRun({ projects: f.projects, project: 'p1', dir: f.dir, transcripts: path.join(f.base, 'none') });
    assert.equal(line.g1_coverage, null);
    assert.equal(line.fidelity_questions, null);
    assert.equal(line.models, null);
    assert.equal(line.minutes, null);
    assert.equal(line.owner.turns, null);
    assert.equal(line.owner.answers, 2);
    assert.deepEqual(line.stale_state, { flag: true, why: ['status-open', 'updated-before-last-line'] });
  } finally { fs.rmSync(f.base, { recursive: true, force: true }); }
});

test('plan 056: writeRunLine writes <yyyy-mm>.jsonl by the run start and replaces that run\'s line on a rerun', T, () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'derive-w-'));
  try {
    const a = { v: 1, run: 'p/tickets/A/runs/r1', started: '2026-11-02T10:00:00Z', n: 1 };
    const b = { v: 1, run: 'p/tickets/B/runs/r1', started: '2026-11-05T10:00:00Z', n: 1 };
    const file = writeRunLine(base, a); writeRunLine(base, b); writeRunLine(base, { ...a, n: 2 });
    assert.equal(file, path.join(base, '2026-11.jsonl'));
    const rows = fs.readFileSync(file, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    assert.deepEqual(rows.map((r) => [r.run, r.n]), [['p/tickets/B/runs/r1', 1], ['p/tickets/A/runs/r1', 2]]);
    assert.deepEqual(fs.readdirSync(base), ['2026-11.jsonl'], 'no temporary file left');
  } finally { fs.rmSync(base, { recursive: true, force: true }); }
});

test('plan 056: deriveRuns picks the runs a session wrote to, or only those already derived; the CLI backfills a period', T, () => {
  const f = derivedFixture();
  try {
    const out = path.join(f.base, 'out');
    const pick = (o) => deriveRuns({ projects: f.projects, project: 'p1', subject: 'ABC-1', transcripts: f.transcripts, outDir: out, ...o }).runs;
    assert.deepEqual(pick({ session: 's-1', onlyExisting: true }), [], 'the hook never starts a line');
    assert.deepEqual(pick({ session: 'other' }), []);
    assert.deepEqual(pick({ session: 's-1' }), [f.rel]);
    assert.deepEqual(pick({ session: 's-1', onlyExisting: true }), [f.rel]);
    const r = spawnSync(process.execPath, [path.join(import.meta.dirname, 'collect.mjs'), 'derive', '--projects', f.projects, '--project', 'p1', '--since', '2026-11-01', '--until', '2026-11-30', '--transcripts', f.transcripts, '--out-dir', path.join(f.base, 'cli')], { encoding: 'utf8', windowsHide: true });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /derive: 1 run/);
    const rows = fs.readFileSync(path.join(f.base, 'cli', '2026-11.jsonl'), 'utf8').trim().split('\n');
    assert.equal(rows.length, 1);
    assert.equal(JSON.parse(rows[0]).records.authored, 3);
  } finally { fs.rmSync(f.base, { recursive: true, force: true }); }
});

// --- Plan 069 slice 4: records that serve the audit ---------------------------------------------------------------------
const gitIn = (repo, env, ...a) => spawnSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8', windowsHide: true, env: { ...process.env, ...env } });

/** A usage-bearing message appended to the fixture's main transcript and to its subagent's. */
function addUsage(f) {
  const line = (ts, id, usage, model) => JSON.stringify({ type: 'assistant', timestamp: ts, sessionId: 's-1', message: { id, model, usage, content: [{ type: 'text', text: 'x' }] } }) + '\n';
  const tx = path.join(f.transcripts, 'c--repo');
  fs.appendFileSync(path.join(tx, 's-1.jsonl'), line('2026-11-02T10:05:00.000Z', 'm-main', { input_tokens: 100, output_tokens: 50, cache_read_input_tokens: 1000, cache_creation_input_tokens: 200 }, 'claude-opus-5-5'));
  fs.appendFileSync(path.join(tx, 's-1.jsonl'), line('2026-11-02T13:00:00.000Z', 'm-out', { input_tokens: 9999, output_tokens: 1 }, 'claude-opus-5-5')); // outside the window
  fs.appendFileSync(path.join(tx, 's-1', 'subagents', 'agent-a1.jsonl'), line('2026-11-02T10:16:00.000Z', 'm-sub', { input_tokens: 10, output_tokens: 5 }, 'claude-sonnet-5-5'));
}

test('plan 069 S4-1: the derived line carries tokens {main, agents, total} over the run\'s session windows', T, () => {
  const f = derivedFixture();
  try {
    addUsage(f);
    const line = deriveRun({ projects: f.projects, project: 'p1', dir: f.dir, transcripts: f.transcripts });
    assert.deepEqual(line.tokens, { main: 1350, agents: 15, total: 1365 });
    const none = deriveRun({ projects: f.projects, project: 'p1', dir: f.dir, transcripts: path.join(f.base, 'none') });
    assert.equal(none.tokens, null, 'no transcript: unknown, never zero');
  } finally { fs.rmSync(f.base, { recursive: true, force: true }); }
});

test('plan 069 S4-1: the derived line carries phase minutes from the ledger', T, () => {
  const f = derivedFixture();
  try {
    const line = deriveRun({ projects: f.projects, project: 'p1', dir: f.dir, transcripts: f.transcripts });
    assert.equal(typeof line.phases, 'object');
    assert.deepEqual(Object.keys(line.phases), ['intake', 'repro', 'diagnosis', 'fix', 'review', 'ship', 'owner_wait', 'idle']);
    assert.equal(line.phases.review, 38, 'no gate passed before G4 (plan 095): the 38 minutes from the first to the last ledger line go to the phase G4 closes, as the phase cost windows do');
  } finally { fs.rmSync(f.base, { recursive: true, force: true }); }
});

test('plan 069 S4-1: core is the state.yaml stamp when present, else the last Core commit before started, else null', T, () => {
  const f = derivedFixture();
  const repo = path.join(f.base, 'core'); fs.mkdirSync(repo);
  try {
    gitIn(repo, {}, 'init', '-q');
    fs.writeFileSync(path.join(repo, 'a'), '1');
    gitIn(repo, {}, 'add', '.');
    gitIn(repo, { GIT_AUTHOR_DATE: '2026-11-02T09:00:00Z', GIT_COMMITTER_DATE: '2026-11-02T09:00:00Z' }, 'commit', '-q', '-m', 'before');
    const before = gitIn(repo, {}, 'rev-parse', 'HEAD').stdout.trim();
    fs.writeFileSync(path.join(repo, 'a'), '2');
    gitIn(repo, { GIT_AUTHOR_DATE: '2026-11-02T11:00:00Z', GIT_COMMITTER_DATE: '2026-11-02T11:00:00Z' }, 'commit', '-q', '-am', 'after');
    const derive = () => deriveRun({ projects: f.projects, project: 'p1', dir: f.dir, transcripts: f.transcripts, coreDir: repo });
    assert.deepEqual(derive().core, { sha: before, from: 'date' });
    const sf = path.join(f.dir, 'state.yaml');
    fs.appendFileSync(sf, 'core: "abc1234def56"\n');
    assert.deepEqual(derive().core, { sha: 'abc1234def56', from: 'state' });
    fs.writeFileSync(sf, fs.readFileSync(sf, 'utf8').replace(/^core:.*\n/m, '').replace('started: "2026-11-02T10:00:00Z"', 'started: "2026-11-02T08:00:00Z"'));
    assert.equal(derive().core, null, 'no Core commit before started: null');
    const nogit = deriveRun({ projects: f.projects, project: 'p1', dir: f.dir, transcripts: f.transcripts, coreDir: f.base });
    assert.equal(nogit.core, null, 'not a git folder: null');
  } finally { fs.rmSync(f.base, { recursive: true, force: true }); }
});

test('plan 069 S4-2: a runner in a loop, a runner writing into the Vault and a wrapper script naming a spec are tests; prose written to the Vault is records', T, () => {
  const vault = 'C:/V'; const ev = 'C:/V/projects/a/tickets/X/runs/r/evidence';
  const k = (command) => classifyCall('Bash', { command }, { vault, sig: MACHINE });
  assert.equal(k(`for i in 1 2 3; do npx zorkbrowser test t.spec.ts > ${ev}/x$i.txt; done`), 'tests');
  assert.equal(k(`cd ${ev} && node zorkmods/zorkbrowser/cli.js test a.spec.ts`), 'tests');
  assert.equal(k(`for i in 1 2; do PW_HEADLESS=1 rtk proxy node zorkmods/@zorkbrowser/test/cli.js test t.spec.ts > ${ev}/r$i.txt 2>&1; done`), 'tests');
  assert.equal(k(`SP="C:/tmp/sp"; R=${ev}; bash "$SP/run.sh" green-2.txt 16-partial-errors.spec.ts 2>&1 | grep passed`), 'tests');
  assert.equal(k(`for i in 1 2; do zorkrun tests/a_test.py > ${ev}/p$i.txt; done`), 'tests');
  assert.equal(k('pnpm test'), 'tests');
  assert.equal(k(`cat > ${ev}/E-S1.md <<'EOF'\nran zorkbrowser and zorkrun, 3 green\nEOF`), 'records');
  assert.equal(k(`cat ${ev}/repro/a.spec.ts | head -50`), 'records', 'reading a spec in the Vault is not running it');
});

test('plan 069 S4-3: coverageCounts reads a Coverage list item as the real G1 records write it, not only a heading', T, () => {
  const g1 = ['# G1 ABC-1', '- Method: e2e', '- Coverage:', '', '| Item | Kind | Covered by | Matches the ticket |', '|---|---|---|---|',
    '| PRE-1 | PRE | property 1089 | yes |', '| PRE-2 | PRE | the owner\'s admin login | no: gap, identity; accepted, answer fidelity/PRE-2 |',
    '| STEP-1 | STEP | repro.spec.ts:42 | yes |', '| OBS-1 | OBS | repro.spec.ts:52 | yes |', '', '- Status: red (2/2)'].join('\n');
  assert.deepEqual(coverageCounts(g1), { rows: 4, PRE: 2, STEP: 1, OBS: 1, gaps: 1, answered: 1 });
  assert.equal(coverageCounts('# G1\n- Method: e2e, full coverage of the steps\n- Status: red\n'), null, 'a mention of coverage is not a table');
  const f = derivedFixture({ coverage: false });
  try {
    fs.writeFileSync(path.join(f.dir, 'evidence', 'G1.md'), g1);
    const line = deriveRun({ projects: f.projects, project: 'p1', dir: f.dir, transcripts: f.transcripts });
    assert.equal(line.g1_coverage.rows, 4);
    assert.equal(line.fidelity_questions, 1);
  } finally { fs.rmSync(f.base, { recursive: true, force: true }); }
});

// Plan 083 S1: a deviation the owner answered is the owner's choice, not the run's first failure.
test('plan 083: firstFailure skips a deviation with an owner answer since the previous gate', T, () => {
  const dev = { kind: 'step', step: 'P2.3', result: 'pass', deviation: true, ts: '2026-11-02T10:41:00Z' };
  assert.equal(firstFailure(entries([dev])), null, 'the go-ahead answer sits between G1.1 and the deviation');
  const g2 = { kind: 'gate', id: 'G2.1', result: 'pass', ts: '2026-11-02T10:40:00Z' };
  assert.deepEqual(firstFailure(entries([g2, dev])), { last_pass: 'G2.1', first_fail: 'P2.3 (deviation)' }, 'no answer since G2.1');
  const ans = { kind: 'answer', sheet: 'X-SCOPE', item: 1, verbatim: 'A', ts: '2026-11-02T10:40:30Z' };
  assert.equal(firstFailure(entries([g2, ans, dev])), null);
  assert.deepEqual(firstFailure(entries([g2, ans, dev, { kind: 'gate', id: 'G3.1', result: 'fail', ts: '2026-11-02T10:50:00Z' }])), { last_pass: 'G2.1', first_fail: 'G3.1' });
});

// Plan 083 S1: R-SCOPE-01 counts "a commit or a change to a tracked file"; git classes each early edit.
test('plan 083: classifyEdits classes early edits as new, ignored, tracked, outside or gone, by git', T, async () => {
  const { classifyEdits } = await import('./collect.mjs');
  const dirs = new Set(['c:/r/e2e/t', 'c:/r/src', 'c:/r', 'c:/r/node_modules/x', 'c:/plain', 'c:/locked']);
  const exists = (d) => dirs.has(d.toLowerCase()); // a Windows file system ignores case
  const calls = [];
  const git = (args, cwd) => {
    calls.push(args.join(' '));
    if (args[0] === 'rev-parse') return cwd.toLowerCase().startsWith('c:/r') ? { status: 0, stdout: 'C:/r\n' }
      : cwd === 'C:/locked' ? { status: 128, stdout: '', stderr: 'fatal: detected dubious ownership in repository' }
        : { status: 128, stdout: '', stderr: 'fatal: not a git repository (or any of the parent directories): .git' };
    if (args[0] === 'check-ignore') return { status: args.at(-1).startsWith('node_modules/') ? 0 : 1, stdout: '' };
    if (args[0] === 'log') return { status: 0, stdout: args.at(-1) === 'src/a.ts' ? '2026-10-01T00:00:00+00:00\n' : args.at(-1) === 'e2e/t/late.spec.ts' ? '2026-11-03T00:00:00+00:00\n' : '' };
    return { status: 1, stdout: '' };
  };
  const at = '2026-11-02T10:23:00Z';
  const out = classifyEdits([
    { ts: at, path: 'C:/r/e2e/t/repro.spec.ts' }, // no commit adds it: new
    { ts: at, path: 'C:/r/e2e/t/late.spec.ts' }, // added by a commit after the edit: new when edited
    { ts: at, path: 'c:/r/src/a.ts' }, // added before the edit: tracked (case-insensitive drive)
    { ts: at, path: 'C:/r/node_modules/x/i.js' },
    { ts: at, path: 'C:/plain/notes.md' }, // a folder no repository holds
    { ts: at, path: 'C:/gone-tree/src/b.ts' }, // its folder was removed
    { ts: at, path: 'C:/locked/c.ts' }, // git refused the folder: unclassed, never free
    { ts: at, path: '(shell)', shell: true },
  ], { git, exists });
  assert.deepEqual(out.map((e) => e.cls), ['new', 'new', 'tracked', 'ignored', 'outside', 'gone', undefined, undefined]);
  assert.equal(calls.filter((c) => c.startsWith('rev-parse')).length, 5, 'one rev-parse per folder');
});

test('plan 083: R-SCOPE-01 passes new and ignored early files, fails a tracked edit, keeps a gone or shell write unknown', T, () => {
  const at = '2026-11-02T10:23:00Z';
  const v = (edits) => contractVerdicts({ ...base, entries: entries(), edits })['R-SCOPE-01'];
  const ok = v([{ ts: at, path: 'C:/r/e2e/t/repro.spec.ts', cls: 'new' }, { ts: at, path: 'C:/r/node_modules/x', cls: 'ignored' }, { ts: at, path: 'C:/plain/n.md', cls: 'outside' }]);
  assert.equal(ok.v, 'pass');
  assert.match(ok.why, /3 untracked or ignored file\(s\)/);
  const bad = v([{ ts: at, path: 'C:/r/e2e/t/repro.spec.ts', cls: 'new' }, { ts: at, path: 'C:/r/src/a.ts', cls: 'tracked' }]);
  assert.equal(bad.v, 'fail');
  assert.match(bad.why, /1 tracked file\(s\) edited before the go-ahead answer \(first: a\.ts at/);
  assert.equal(v([{ ts: at, path: 'C:/gone/b.ts', cls: 'gone' }]).v, 'unknown');
  assert.equal(v([{ ts: at, path: 'C:/r/a.spec.ts', cls: 'new' }, { ts: at, path: '(shell)', shell: true }]).v, 'unknown', 'a shell write with no path stays unknown');
});

test('plan 083: transcriptEdits does not count a node_modules junction, the Orca harness home or a quoted script path; a detached switch still writes', T, () => {
  const sh = (ts, command, name = 'Bash') => JSON.stringify({ timestamp: ts, message: { content: [{ type: 'tool_use', name, input: { command } }] } });
  const lines = [
    sh('2026-11-02T10:01:00Z', String.raw`New-Item -ItemType Junction -Path C:\r-repro\node_modules -Target C:\r\node_modules | Out-Null`, 'PowerShell'),
    sh('2026-11-02T10:02:00Z', 'git -C "C:/r-repro" switch --detach origin/dev 2>&1 | tail -2'),
    sh('2026-11-02T10:03:00Z', 'S=C:/Users/x/AppData/Roaming/orca/claude-profiles/abc/home/skills/bug; R=C:/Projects/eos-vault/p/run; node - "$S/assets/brief.md" "$R/subagents/brief.md" <<\'EOF\'\nconst fs=require("fs");fs.writeFileSync(process.argv[3], fs.readFileSync(process.argv[2],"utf8"));\nEOF'),
    sh('2026-11-02T10:04:00Z', 'R=C:/Projects/eos-vault/p/run; node "C:/core/tools/run-state/ledger.mjs" append "$R" --batch - <<\'EOF\'\nstep {"step":"S1"}\nEOF\nnode -e "require(\'fs\').writeFileSync(process.argv[1], \'x\')" "$R/state.yaml"'),
    sh('2026-11-02T10:05:00Z', 'git switch --detach main -- src/a.js; echo x > src/b.js'), // still writes src/b.js
  ];
  const out = transcriptEdits(lines, { exclude: ['C:/Projects/eos-vault', 'C:/Users/x/.claude'], env: { HOME: 'C:/Users/x' } });
  // A detached checkout rewrites the tracked files of its tree, which may be the shared one (review round 1).
  assert.deepEqual(out.map((e) => e.ts), ['2026-11-02T10:02:00Z', '2026-11-02T10:05:00Z']);
});

test('plan 083: transcriptEdits marks a file the run created (its Write result) and its later edits as new', T, () => {
  const use = (ts, id, name, file) => JSON.stringify({ timestamp: ts, message: { content: [{ type: 'tool_use', id, name, input: { file_path: file } }] } });
  const res = (ts, id, text) => JSON.stringify({ timestamp: ts, message: { content: [{ type: 'tool_result', tool_use_id: id, content: text }] } });
  const lines = [
    use('2026-11-02T10:05:00Z', 'u0', 'Edit', 'C:/r/e2e/a.spec.ts'), // before its creation: not known to be new
    use('2026-11-02T10:10:00Z', 'u1', 'Write', 'C:/r/e2e/a.spec.ts'),
    res('2026-11-02T10:10:01Z', 'u1', 'File created successfully at: C:/r/e2e/a.spec.ts (file state is current)'),
    use('2026-11-02T10:11:00Z', 'u2', 'Edit', String.raw`C:\r\e2e\a.spec.ts`), // a Windows path names the same file
    use('2026-11-02T10:12:00Z', 'u3', 'Write', 'C:/r/src/b.ts'),
    res('2026-11-02T10:12:01Z', 'u3', [{ type: 'text', text: 'The file C:/r/src/b.ts has been updated successfully.' }]),
    use('2026-11-02T10:13:00Z', 'u4', 'Edit', 'C:/r/src/c.ts'),
  ];
  assert.deepEqual(transcriptEdits(lines).map((e) => e.cls), [undefined, 'new', 'new', undefined, undefined]);
});

test('2026-12-11: deriveRun carries the tests-phase signals and the ceiling hand-overs, so a cohort reads them after the transcripts expire', T, () => {
  const f = derivedFixture();
  try {
    const at = (m) => `2026-11-02T10:${String(m).padStart(2, '0')}:00.000Z`;
    const A = (ts, id, command) => JSON.stringify({ type: 'assistant', timestamp: ts, sessionId: 's-1', message: { model: 'claude-sonnet-5-5', content: [{ type: 'tool_use', id, name: 'Bash', input: { command } }] } });
    const R = (ts, id, out) => JSON.stringify({ type: 'user', timestamp: ts, message: { content: [{ type: 'tool_result', tool_use_id: id, content: out }] } });
    const sub = path.join(f.transcripts, 'c--repo', 's-1', 'subagents');
    fs.writeFileSync(path.join(sub, 'agent-t1.jsonl'), [
      A(at(16), 'p1', 'npx playwright test specs/tickets/X-1/a.spec.ts'), R(at(17), 'p1', '  1 failed'),
      A(at(18), 'p2', 'npx playwright test specs/tickets/X-1/a.spec.ts'), R(at(19), 'p2', '  1 passed'),
    ].join('\n') + '\n');
    fs.mkdirSync(path.join(f.dir, 'subagents'), { recursive: true });
    fs.writeFileSync(path.join(f.dir, 'subagents', 'investigate-state-1.md'), '# state\n');
    fs.writeFileSync(path.join(f.dir, 'subagents', 'fix-state-1.md'), '# state\n');
    const line = deriveRun({ projects: f.projects, project: 'p1', dir: f.dir, transcripts: f.transcripts });
    assert.equal(line.tests_signals.spec_reruns, 1);
    assert.equal(line.tests_signals.green_after_fail, 1);
    assert.equal(line.handovers, 2);
    assert.equal(line.tests_signals.tests_agents, 1); // the subagent; the main thread is never a tests agent
    const none = deriveRun({ projects: f.projects, project: 'p1', dir: f.dir, transcripts: path.join(f.base, 'none') });
    assert.equal(none.tests_signals, null);
    assert.equal(none.handovers, 2); // read from the run folder, not the transcript
  } finally { fs.rmSync(f.base, { recursive: true, force: true }); }
});

// Plan 089 S2: a playbook that keeps no run folder is read from the run-log digests: an invoked skill entry (`via` tool or
// command) counts a session; a file read (`via: read`, often a subagent's) does not; the numbers are the session's totals.
test('plan 089: collect lists the sessions of playbooks with no run folder from invoked skill entries, as session totals', T, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-noledger-'));
  try {
    const logs = path.join(root, 'p1', 'tickets', 'adhoc', 'logs');
    fs.mkdirSync(logs, { recursive: true });
    const digest = (session, started, skills, tokens = 1000, turns = 2, ended = started) => `# Run log: generated\nv: 2\nsession: "${session}"\nstarted: "${started}"\nended: "${ended}"\nactive_min: 10\ntokens: ${tokens}\nowner_turns: ${turns}\nskills:\n${skills.map((s) => `  - ${s}`).join('\n')}\n`;
    const entry = (name, via, result = 'ok', by = '') => `{name: ${name}, via: ${via}, ts: "2026-11-03T10:00:01Z", result: ${result}${by ? `, by: "${by}"` : ''}}`;
    fs.writeFileSync(path.join(logs, 'n1.yaml'), digest('n-1', '2026-11-03T10:00:00.000Z', [entry('housekeeping', 'command'), entry('cron', 'read', 'ok', 'agent:general-purpose')], 5000, 3));
    fs.writeFileSync(path.join(logs, 'n2.yaml'), digest('n-2', '2026-11-04T10:00:00.000Z', [entry('housekeeping', 'tool', 'error'), entry('pr-feedback', 'command'), entry('bug-resolution', 'command')], 2000, 1));
    fs.writeFileSync(path.join(logs, 'n3.yaml'), digest('n-3', '2026-10-01T10:00:00.000Z', [entry('housekeeping', 'command')])); // outside the period
    fs.writeFileSync(path.join(logs, 'n4.yaml'), digest('n-4', '2026-11-05T10:00:00.000Z', [entry('product', 'read', 'ok', 'agent:general-purpose')])); // a read only
    // review findings: a session that started before the period and ran into it counts (as a run overlapping it does), and an
    // entry a subagent invoked (`by: agent:`) is not the session's own run of the playbook
    fs.writeFileSync(path.join(logs, 'n6.yaml'), digest('n-6', '2026-10-31T22:00:00.000Z', [entry('housekeeping', 'command')], 300, 1, '2026-11-01T01:00:00.000Z'));
    fs.writeFileSync(path.join(logs, 'n7.yaml'), digest('n-7', '2026-11-07T10:00:00.000Z', [entry('alert-resolution', 'tool', 'ok', 'agent:general-purpose')]));
    // n-5's session also wrote a run folder (pr-feedback keeps one for some runs): counted, and marked
    fs.writeFileSync(path.join(logs, 'n5.yaml'), digest('n-5', '2026-11-06T10:00:00.000Z', [entry('pr-feedback', 'command')], 700, 1));
    const run = path.join(root, 'p1', 'tickets', 'pr-x-1', 'runs', 'pr-feedback-r1');
    fs.mkdirSync(run, { recursive: true });
    fs.writeFileSync(path.join(run, 'state.yaml'), 'playbook: "pr-feedback"\nsubject: "pr-x-1"\nrun: r1\nstatus: active\nstarted: "2026-11-06T10:00:00Z"\n');
    fs.writeFileSync(path.join(run, 'ledger.jsonl'), `${JSON.stringify({ ts: '2026-11-06T10:00:05Z', kind: 'step', step: 'S0', result: 'ok', session: 'n-5' })}\n`);
    const out = collect({ projects: root, project: 'p1', since: '2026-11-01', until: '2026-11-10', transcripts: path.join(root, 'none') });
    const nl = out.no_ledger;
    assert.deepEqual(Object.keys(nl).sort(), ['housekeeping', 'pr-feedback'], 'bug-resolution keeps a run folder; cron and product were only read');
    assert.equal(nl.housekeeping.sessions, 3, 'n-3 ended before the period and is left out; n-6 overlaps it');
    assert.deepEqual(nl.housekeeping.results, { ok: 2, error: 1 });
    assert.deepEqual(nl.housekeeping.session_totals, { owner_turns: 5, tokens: 7300, active_min: 30 });
    assert.equal('alert-resolution' in nl, false, 'a subagent\'s own invoked entry is not a run of the playbook');
    assert.equal(nl['pr-feedback'].sessions, 2);
    assert.equal(nl['pr-feedback'].with_run_line, 1, 'n-5 has a run folder');
    assert.ok(summaryLines(out).some((l) => /no run folder: housekeeping: 3 session\(s\) with 3 invoked entr/.test(l) && /session totals/.test(l)));
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
