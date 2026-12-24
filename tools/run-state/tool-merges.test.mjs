// Plan 103 S5: tool merges. One pre-action call for an outward action (`ledger.mjs outward`: already done + the owner's answer),
// `ledger.mjs close` writes the run note, `ledger.mjs new` prints the median estimate. Offline: temp folders only.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseRunName } from '../lib/locate.mjs';
import { testToolLines } from './ledger.mjs';

const T = { timeout: 30000 };
const CLI = path.join(import.meta.dirname, 'ledger.mjs');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-merge-')); made.push(d); return d; };
const write = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
const line = (o) => JSON.stringify(o);
const cli = (args, env = {}) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', windowsHide: true, env: { ...process.env, ...env } });

const STATE = (name) => `playbook: bug-resolution
subject: ABC-1
run: ${name}
previous: ~
status: active
next: S1
route: S
started: 2026-12-17T10:00:00Z
elapsed_min: 3
stop_at_min: ~
repos: {}
handoff: {}
`;
const ts = '2026-12-17T10:05:00Z';
const mode = { ts, kind: 'answer', sheet: 'hyper', item: 'mode', verbatim: '--hyper', standing: true };
const owner = { ts, kind: 'answer', sheet: 'ship', item: '2', verbatim: '2A', option: 'A' };

function runWith(entries) {
  const run = path.join(tmp(), 'ABC-1', 'runs', 'bug-resolution-20261217-ab12');
  write(path.join(run, 'state.yaml'), STATE('bug-resolution-20261217-ab12'));
  write(path.join(run, 'ledger.jsonl'), entries.map(line).join('\n') + (entries.length ? '\n' : ''));
  return run;
}

// --- 1. the pre-action call -------------------------------------------------------------------------------------------

test('outward: clear (exit 0) when the action is not done yet and the owner answered it', T, () => {
  const run = runWith([owner]);
  const r = cli(['outward', run, 'comment', 'fe#5/c1', '--answer', 'ship/2']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /outward clear: comment/);
});

test('outward: exit 1 "already done" when a side_effect of that action and target exists (case-insensitive action)', T, () => {
  const run = runWith([owner, { ts, kind: 'side_effect', action: 'comment', target: 'fe#5/c1', host_id: 'c1', answer: 'ship/2' }]);
  const r = cli(['outward', run, 'COMMENT', 'fe#5/c1', '--answer', 'ship/2']);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /already done: COMMENT fe#5\/c1/);
  assert.equal(cli(['outward', run, 'comment', 'fe#5/c2', '--answer', 'ship/2']).status, 0, 'another target is a new action');
});

test('outward: exit 1 with the reason when no owner answer covers the action, or the named one is not the owner\'s', T, () => {
  const run = runWith([mode]);
  const none = cli(['outward', run, 'ticket-comment', 'fe#5/c1']);
  assert.equal(none.status, 1, none.stdout + none.stderr);
  assert.match(none.stdout, /ticket-comment needs the owner's answer/);
  const wrong = cli(['outward', run, 'ticket-comment', 'fe#5/c1', '--answer', 'ship/2']);
  assert.equal(wrong.status, 1);
  assert.match(wrong.stdout, /ship\/2 is not an owner answer/);
});

test('outward: hyper\'s mode line covers a push with no named answer; a force push still needs one', T, () => {
  const run = runWith([mode]);
  assert.equal(cli(['outward', run, 'push', 'fe@fix/x@abc123abc123']).status, 0);
  assert.equal(cli(['outward', run, 'force-push', 'fe#5/x']).status, 1);
});

test('outward: a non-outward action (a commit) is checked for "already done" only', T, () => {
  const run = runWith([{ ts, kind: 'side_effect', action: 'commit', target: 'fe@fix/x#S1', host_id: 'abc1234' }]);
  assert.equal(cli(['outward', run, 'commit', 'fe@fix/x#S1']).status, 1);
  assert.equal(cli(['outward', run, 'commit', 'fe@fix/x#S2']).status, 0);
});

test('outward: a malformed target key is a usage error (2) and a corrupt ledger fails closed (2)', T, () => {
  const run = runWith([owner]);
  const bad = cli(['outward', run, 'push', 'fe-no-sha', '--answer', 'ship/2']);
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /push target must be <repo>@<branch>@<sha>/);
  fs.appendFileSync(path.join(run, 'ledger.jsonl'), 'not json\n');
  assert.equal(cli(['outward', run, 'comment', 'fe#5/c1', '--answer', 'ship/2']).status, 2);
  assert.equal(cli(['outward', run]).status, 2, 'no action or target');
});

// --- 2. close writes the run note ---------------------------------------------------------------------------------------

function closable() {
  const run = runWith([{ ts: '2026-12-17T10:00:00Z', kind: 'step', step: 'P1', result: 'intake read', session: 'sess-close' }]);
  write(path.join(run, 'intake.md'), '# intake\n');
  write(path.join(run, 'work', 'final.md'), '**Fixed:** the cart keeps its rows after a reload (confirmed).\n\n- The spec is red at the base and green at HEAD (confirmed).\n');
  return run;
}

test('close writes the run note beside the run (<subject>/logs/notes.yaml): result, run name and what was done', T, () => {
  const run = closable();
  const r = cli(['close', run, 'done', '--final', path.join(run, 'work', 'final.md')], { CLAUDE_CODE_SESSION_ID: 'sess-close' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /run note: /);
  const notes = path.join(path.dirname(path.dirname(run)), 'logs', 'notes.yaml');
  const text = fs.readFileSync(notes, 'utf8');
  assert.match(text, /result: ok/);
  assert.match(text, /run: bug-resolution-20261217-ab12/);
  assert.match(text, /did: "\*\*Fixed:\*\* the cart keeps its rows/);
  assert.match(text, /session: sess-close/);
});

test('close maps partial and abandoned to the note result, and a run outside <subject>/runs skips the note without failing', T, () => {
  const run = closable();
  const r = cli(['close', run, 'partial', '--final', path.join(run, 'work', 'final.md')]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(fs.readFileSync(path.join(path.dirname(path.dirname(run)), 'logs', 'notes.yaml'), 'utf8'), /result: partial/);
  // a run folder that is not <subject>/runs/<name>: no logs folder to write to
  const loose = path.join(tmp(), 'bug-resolution-20261217-cd34');
  write(path.join(loose, 'state.yaml'), STATE('bug-resolution-20261217-cd34'));
  write(path.join(loose, 'ledger.jsonl'), line({ ts: '2026-12-17T10:00:00Z', kind: 'step', step: 'P1', result: 'ok' }) + '\n');
  write(path.join(loose, 'intake.md'), '# intake\n');
  write(path.join(loose, 'final.md'), '**Fixed:** it works (confirmed).\n');
  const s = cli(['close', loose, 'abandoned', '--final', path.join(loose, 'final.md')]);
  assert.equal(s.status, 0, s.stdout + s.stderr);
  assert.match(s.stdout, /run note: skipped/);
  assert.match(fs.readFileSync(path.join(loose, 'state.yaml'), 'utf8'), /^status: "?abandoned"?(\s|$)/m);
});

// --- 3. new prints the median estimate ----------------------------------------------------------------------------------

const registered = () => {
  const v = tmp();
  write(path.join(v, 'projects', 'a', 'project.yaml'), 'id: alpha\nname: "Alpha"\nsensitivity: confidential\nconfidential_terms: [secretalpha]\nrepos:\n  fe: { remote: "example.org/team/alpha-fe" }\n');
  return v;
};
const repoDir = () => {
  const d = tmp();
  spawnSync('git', ['init', '-q'], { cwd: d, windowsHide: true });
  spawnSync('git', ['remote', 'add', 'origin', 'https://example.org/team/alpha-fe.git'], { cwd: d, windowsHide: true });
  return d;
};
const savedLine = (playbook, active, started, extra = {}) => ({ v: 2, run: `alpha/tickets/T/runs/${playbook}-${started.slice(0, 10).replace(/-/g, '')}-aaaa`, playbook, status: 'done', started, minutes: { active }, ...extra });
const newRun = (v, d, playbook = 'bug-resolution') => cli(['new', playbook, 'T-9', '--cwd', d, '--vault', v], { EOS_VAULT: '', EOS_CORE: tmp() });

test('new prints "median estimate: <min> min (<n> run(s) ...)" from the project\'s saved run lines of that playbook, last 30 days', T, () => {
  const v = registered(); const d = repoDir();
  const now = new Date();
  const ago = (days) => new Date(now.getTime() - days * 86400000).toISOString();
  const lines = [savedLine('bug-resolution', 10, ago(2)), savedLine('bug-resolution', 30, ago(5)), savedLine('bug-resolution', 20, ago(9)),
    savedLine('bug-resolution', 999, ago(45)), savedLine('pr-review', 1, ago(3)), savedLine('bug-resolution', null, ago(4))];
  write(path.join(v, 'projects', 'a', 'metrics', 'runs', `${ago(2).slice(0, 7)}.jsonl`), lines.map(line).join('\n') + '\n');
  const r = newRun(v, d);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /^median estimate: 20 min \(3 runs of bug-resolution, 30 days\)$/m);
});

test('new prints "median estimate: none" with no saved line of the playbook, and still creates the run', T, () => {
  const v = registered(); const d = repoDir();
  const r = newRun(v, d);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /^median estimate: none$/m);
  assert.match(r.stdout, /^run: /m);
});

// The owner, 2026-12-24: the bound kit is the default for e2e, and a run learns it exists without opening project.yaml.
const bind = (v, text) => fs.appendFileSync(path.join(v, 'projects', 'a', 'project.yaml'), text);

test('new prints the bound e2e kit (folder and catalog, absolute) as the default, and each repository\'s test command', T, () => {
  const v = registered(); const d = repoDir();
  write(path.join(v, 'projects', 'a', 'e2e-kit', 'catalog.md'), '# Catalog\n');
  bind(v, 'bindings:\n  e2e_kit: { dir: projects/a/e2e-kit, catalog: projects/a/e2e-kit/catalog.md }\n  test_cmd:\n    fe: "run-tests --workers=2 <path>"\n');
  const kit = path.join(v, 'projects', 'a', 'e2e-kit').replace(/\\/g, '/');
  const r = newRun(v, d);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const l = r.stdout.split('\n').find((x) => x.startsWith('e2e kit: '));
  assert.ok(l?.includes(`${kit} `) && l.includes(`${kit}/catalog.md`), r.stdout);
  assert.match(l, /default/);
  assert.match(l, /brief/);
  assert.match(r.stdout, /^test command \(fe\): run-tests --workers=2 <path>$/m);
  const again = newRun(v, d);
  assert.equal(again.status, 1, 'the open run is resumed');
  assert.match(again.stdout, /^e2e kit: .*e2e-kit/m, 'a resumed run is told too');
});

test('new prints "e2e kit: none" and no test command when the project binds neither; a kit that is the tracked suite keeps its folder name', T, () => {
  const v = registered(); const d = repoDir();
  const r = newRun(v, d);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /^e2e kit: none$/m);
  assert.doesNotMatch(r.stdout, /^test command/m);
  const w = registered();
  bind(w, 'bindings:\n  e2e_kit: { dir: e2e }\n  test_cmd: { kind: none }\n');
  const t = newRun(w, d);
  assert.match(t.stdout, /^e2e kit: e2e in the repository\b/m, t.stdout);
  assert.doesNotMatch(t.stdout, /^test command/m);
});

test('testToolLines: a Vault kit is found from an in-repo project, a missing one says so, a plain-value binding counts, a skill-bound test command is named', T, () => {
  const v = tmp(); const file = path.join(v, 'p.yaml');
  const lines = (yaml, vault = v) => { write(file, yaml); return testToolLines({ vault: null, project_file: file }, vault); };
  const kit = 'bindings:\n  e2e_kit: { dir: projects/a/e2e-kit, catalog: projects/a/e2e-kit/catalog.md }\n';
  assert.match(lines(kit)[0], /projects\/a\/e2e-kit \(missing on this machine\)/, 'never sent to look in the repository');
  write(path.join(v, 'projects', 'a', 'e2e-kit', 'catalog.md'), '# Catalog\n');
  assert.ok(lines(kit)[0].includes(`${v.replace(/\\/g, '/')}/projects/a/e2e-kit/catalog.md`), 'the Vault the call located is used');
  assert.match(lines('bindings:\n  e2e_kit: projects/a/e2e-kit\n')[0], /^e2e kit: .*projects\/a\/e2e-kit /);
  assert.deepEqual(lines('repos:\n  fe: { remote: x }\nbindings:\n  test_cmd: { skill: run-tests }\n').slice(1), ['test command (fe): bound as skill: run-tests']);
  assert.match(testToolLines({ vault: null, project_file: path.join(v, 'none.yaml') }, v)[0], /^e2e kit: unknown/);
});

// --- the text that points at these tools (boundaries and the call, not sentences) --------------------------------------------

const CORE = path.resolve(import.meta.dirname, '..', '..');
const shared = (f) => fs.readFileSync(path.join(CORE, 'playbooks', '_shared', f), 'utf8');

test('outward.md §5 has three numbered steps: the pre-action call, the act, the side_effect line and read-back; Never stays', T, () => {
  const s5 = shared('outward.md').split('## 5. Acting')[1];
  const steps = s5.split('\n').filter((l) => /^\d+\. /.test(l));
  assert.equal(steps.length, 3, steps.map((l) => l.slice(0, 40)).join(' | '));
  assert.match(steps[0], /ledger\.mjs" outward <run> <action> <target> --answer <sheet>\/<item>/);
  assert.match(steps[1], /\*\*Act\*\*/);
  assert.match(steps[2], /`side_effect` line and read-back/);
  assert.match(s5, /\*\*Never\*\*: merge, decline, close/);
});

test('workspace.md: dependencies install by default; a link only when the environment map says builds never write into the folder AND the lockfiles are byte-equal; nothing installs or generates through a link', T, () => {
  const w = shared('workspace.md');
  assert.match(w, /\*\*Dependencies:\*\* install by default/);
  assert.match(w, /only when the project's environment map says the project's builds never write into the dependency folder AND the tree's lockfile equals the main checkout's byte for byte/);
  assert.match(w, /Nothing is installed or generated through a link/);
  assert.match(w, /the main checkout is never reinstalled/);
  assert.match(w, /no run, phase or subagent removes one/, 'worktrees and links are kept');
  assert.match(w, /never in the owner's checkout/, 'the reproduction boundary stays');
});

test('estimating.md reads the median from `ledger.mjs new`, no separate scan', T, () => {
  const e = shared('estimating.md');
  assert.match(e, /`median estimate:` line/);
  assert.doesNotMatch(e, /collect\.mjs/);
});

// --- 4. close writes the metrics line, the title, the closer's draft; an evaluation run writes no note --------------------

// <vault>/projects/<project>/tickets/ABC-1/runs/<name>: the layout the Vault gives a run
function vaultRun(project = 'proj', name = 'bug-resolution-20261217-ab12') {
  const root = tmp();
  const run = path.join(root, 'projects', project, 'tickets', 'ABC-1', 'runs', name);
  write(path.join(run, 'state.yaml'), STATE(parseRunName(name) ? name : 'r1')); // an evaluation's folder name need not follow the pattern; its state says r<N>
  write(path.join(run, 'ledger.jsonl'), line({ ts: '2026-12-17T10:00:00Z', kind: 'step', step: 'P1', result: 'intake read', session: 'sess-m' }) + '\n');
  write(path.join(run, 'intake.md'), '# intake\n');
  write(path.join(run, 'work', 'final.md'), '# Cart rows survive a reload\n\n**Fixed:** the cart keeps its rows after a reload (confirmed).\n');
  return { root, run, project: path.join(root, 'projects', project) };
}
const noTranscripts = () => { const h = tmp(); return { HOME: h, USERPROFILE: h, CLAUDE_CODE_SESSION_ID: 'sess-m' }; };

test('close writes the run\'s metrics line like `log.mjs note` does (<project>/metrics/runs/<yyyy-mm>.jsonl), and the note carries the title', T, () => {
  const { run, project } = vaultRun();
  const r = cli(['close', run, 'done', '--final', path.join(run, 'work', 'final.md')], noTranscripts());
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /metrics line: .*2026-12\.jsonl/);
  const rows = fs.readFileSync(path.join(project, 'metrics', 'runs', '2026-12.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.equal(rows.length, 1);
  assert.equal(rows[0].run, 'proj/tickets/ABC-1/runs/bug-resolution-20261217-ab12');
  assert.equal(rows[0].status, 'done');
  const notes = fs.readFileSync(path.join(project, 'tickets', 'ABC-1', 'logs', 'notes.yaml'), 'utf8');
  assert.match(notes, /title: "?Cart rows survive a reload/);
  assert.match(notes, /did: "\*\*Fixed:\*\* the cart keeps its rows/);
});

test('close: a run with no project folder skips the metrics line with a printed line and still closes (exit 0)', T, () => {
  const run = closable(); // <tmp>/ABC-1/runs/<name>: no <project>/tickets/ above it
  const r = cli(['close', run, 'done', '--final', path.join(run, 'work', 'final.md')], noTranscripts());
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /metrics line: skipped \(the run has no project metrics folder\)/);
  assert.match(fs.readFileSync(path.join(run, 'state.yaml'), 'utf8'), /^status: "?done"?(\s|$)/m);
});

test('close passes --candidate and --left through to the note; a stray option is a usage error that closes nothing', T, () => {
  const { run, project } = vaultRun();
  const bad = cli(['close', run, 'done', '--final', path.join(run, 'work', 'final.md'), '--nope', 'x'], noTranscripts());
  assert.equal(bad.status, 2);
  assert.match(fs.readFileSync(path.join(run, 'state.yaml'), 'utf8'), /^status: "?active"?(\s|$)/m);
  const r = cli(['close', run, 'partial', '--final', path.join(run, 'work', 'final.md'), '--candidate', 'G2 failed twice (E-G2)', '--left', 'the e2e of the cart'], noTranscripts());
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const notes = fs.readFileSync(path.join(project, 'tickets', 'ABC-1', 'logs', 'notes.yaml'), 'utf8');
  assert.match(notes, /candidate: "?G2 failed twice \(E-G2\)/);
  assert.match(notes, /left: "?the e2e of the cart/);
});

test('close: an evaluation run (the fixture project, or a name outside the contract\'s pattern) writes no note and no metrics line', T, () => {
  for (const v of [vaultRun('fixture'), vaultRun('proj', 'eval-case-7')]) {
    const r = cli(['close', v.run, 'done', '--final', path.join(v.run, 'work', 'final.md')], noTranscripts());
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /run note: skipped \(an evaluation run/);
    assert.doesNotMatch(r.stdout, /metrics line: \S*jsonl/);
    assert.equal(fs.existsSync(path.join(v.project, 'tickets', 'ABC-1', 'logs')), false);
    assert.equal(fs.existsSync(path.join(v.project, 'metrics')), false);
  }
});
