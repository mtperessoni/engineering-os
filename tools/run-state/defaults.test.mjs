// Offline tests for `ledger.mjs defaults <run>` (plan 081): the missing-binding defaults, printed from a
// temp project binding file and a temp git checkout. Temp folders only.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const T = { timeout: 30000 };
const SCRIPT = path.join(import.meta.dirname, 'ledger.mjs');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-defaults-')); made.push(d); return d; };
const git = (cwd, ...args) => { const r = spawnSync('git', args, { cwd, encoding: 'utf8', windowsHide: true }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };

function checkout(branch = 'trunk') {
  const dir = tmp();
  git(dir, 'init', '-q', '-b', branch);
  git(dir, 'config', 'user.email', 't@example.com'); git(dir, 'config', 'user.name', 't'); git(dir, 'config', 'commit.gpgsign', 'false');
  fs.writeFileSync(path.join(dir, 'a.txt'), 'one\n');
  git(dir, 'add', 'a.txt'); git(dir, 'commit', '-q', '-m', 'first');
  git(dir, 'update-ref', `refs/remotes/origin/${branch}`, 'HEAD');
  git(dir, 'symbolic-ref', 'refs/remotes/origin/HEAD', `refs/remotes/origin/${branch}`);
  return dir;
}
function run(playbook, repos = ['fe']) {
  const dir = path.join(tmp(), `${playbook}-20261210-ab12`);
  fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, 'state.yaml'), `playbook: ${playbook}\nsubject: x-1\nrun: ${path.basename(dir)}\nprevious: ~\nstatus: active\nnext: S0.1\nroute: ~\nstarted: "2026-12-10T10:00:00Z"\nelapsed_min: 0\nestimate_min: ~\nstop_at_min: ~\nrepos:\n${repos.map((k) => `  ${k}:\n    branch: ~`).join('\n')}\nhandoff: {}\n`);
  return dir;
}
const project = (yaml) => { const f = path.join(tmp(), 'project.yaml'); fs.writeFileSync(f, yaml); return f; };
const defaults = (r, file, ...checkouts) => spawnSync(process.execPath, [SCRIPT, 'defaults', r, '--project', file, ...checkouts.flatMap(([k, d]) => ['--checkout', `${k}=${d}`])], { encoding: 'utf8', windowsHide: true });

test('defaults: an empty bindings block prints each default with its source, pr_base from origin/HEAD', T, () => {
  const fe = checkout('trunk');
  const r = defaults(run('bug-resolution'), project('id: demo\nbindings: {}\n'), ['fe', fe]);
  assert.equal(r.status, 0, r.stderr);
  const out = r.stdout.split('\n').filter(Boolean);
  assert.ok(out.includes('pr_base: trunk, marked as a default on every sheet that shows it, resting on git symbolic-ref refs/remotes/origin/HEAD'), r.stdout);
  assert.ok(out.some((l) => /^tracker: kind: none; the owner pastes the ticket/.test(l)), r.stdout);
  assert.ok(out.some((l) => /^test_cmd: none bound; run the command the repository's [^;]*README names, and with none there it is not run/.test(l)), r.stdout);
  assert.ok(out.some((l) => /^pr: every PR-host write stops at its sheet as X-DEP/.test(l)), r.stdout);
  assert.ok(out.some((l) => /^design: kind: none/.test(l)) && out.some((l) => /^ac_verify: kind: none/.test(l)) && out.some((l) => /^review: no lenses/.test(l)), r.stdout);
  assert.ok(!out.some((l) => /^(build_cmd|plan_dir|lib_manifests):/.test(l)), 'a binding this playbook does not use is not listed');
});

test('defaults: a bound binding prints nothing; check_defaults gives the command; a map by repository key lacking the key is missing', T, () => {
  const fe = checkout();
  const file = project([
    'id: demo', 'repos:', '  fe:', '    remote: https://example.com/fe.git', '  be:', '    remote: https://example.com/be.git', 'bindings:', '  tracker:', '    kind: jira', '  pr_base: develop', '  pr:', '    cmd: gh pr create',
    '  test_cmd: npm test', '  lint_cmd:', '    be: npm run lint', '  check_defaults:', '    typecheck_cmd: npx tsc --noEmit', '',
  ].join('\n'));
  const r = defaults(run('bug-resolution'), file, ['fe', fe]);
  assert.equal(r.status, 0, r.stderr);
  const out = r.stdout.split('\n').filter(Boolean);
  for (const bound of ['tracker', 'pr_base', 'pr', 'test_cmd']) assert.ok(!out.some((l) => l.startsWith(`${bound}:`)), `${bound} is bound: ${r.stdout}`);
  assert.ok(out.includes('typecheck_cmd: npx tsc --noEmit, resting on bindings.check_defaults'), r.stdout);
  assert.ok(out.some((l) => /^lint_cmd: none bound;/.test(l)), `a map with no key for fe: ${r.stdout}`);
});

test('defaults: two repositories print per repository only when they differ; an unreadable origin/HEAD is named, not guessed', T, () => {
  const fe = checkout('main');
  const be = tmp(); git(be, 'init', '-q');
  const r = defaults(run('bug-resolution', ['fe', 'be']), project('id: demo\nbindings:\n  tracker:\n    kind: jira\n'), ['fe', fe], ['be', be]);
  assert.equal(r.status, 0, r.stderr);
  const out = r.stdout.split('\n').filter(Boolean);
  assert.ok(out.some((l) => l.startsWith('pr_base[fe]: main,')), r.stdout);
  assert.ok(out.some((l) => /^pr_base\[be\]: unknown, no readable origin\/HEAD/.test(l)), r.stdout);
  assert.ok(out.some((l) => /^design: kind: none/.test(l)), 'the same default for both repositories is one line');
  assert.ok(!out.some((l) => l.startsWith('design[')), r.stdout);
});

test('defaults: everything bound prints none; an unknown run is a usage error', T, () => {
  const fe = checkout();
  const names = ['tracker', 'workspace', 'repro', 'e2e', 'design', 'tests', 'test_cmd', 'lint_cmd', 'typecheck_cmd', 'full_suite', 'ac_verify', 'review', 'pr', 'pr_base'];
  const file = project(`id: demo\nbindings:\n${names.map((n) => `  ${n}: x`).join('\n')}\n`);
  const r = defaults(run('bug-resolution'), file, ['fe', fe]);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout.trim(), 'none');
  const bad = defaults(path.join(tmp(), 'nope'), file);
  assert.equal(bad.status, 2);
});

// The shape of p0-start step 3: no --project and no --checkout, so the resolver supplies the project file and the main checkouts.
// An in-repo project needs no Vault: the repository holds .eos/project.yaml and is its own main checkout.
function inRepo(branch = 'trunk') {
  const dir = checkout(branch);
  git(dir, 'remote', 'add', 'origin', 'https://example.org/team/fe.git');
  fs.mkdirSync(path.join(dir, '.eos'));
  fs.writeFileSync(path.join(dir, '.eos', 'project.yaml'), 'id: team\nmode: in-repo\nrepos:\n  fe: { remote: "example.org/team/fe" }\nbindings: {}\n');
  return dir;
}
const resolverEnv = () => { const e = { ...process.env }; delete e.EOS_VAULT; delete e.EOS_CORE; return e; };
const defaultsIn = (r, cwd, ...flags) => spawnSync(process.execPath, [SCRIPT, 'defaults', r, '--cwd', cwd, ...flags], { encoding: 'utf8', windowsHide: true, env: resolverEnv() });

test('defaults: no --project and no --checkout, the resolver supplies the project file and the main checkout', T, () => {
  const repo = inRepo('trunk');
  const r = defaultsIn(run('bug-resolution'), repo);
  assert.equal(r.status, 0, r.stderr);
  assert.ok(r.stdout.split('\n').includes('pr_base: trunk, marked as a default on every sheet that shows it, resting on git symbolic-ref refs/remotes/origin/HEAD'), r.stdout);
});

test('defaults: --project without --checkout takes checkouts only from that project, never from the resolver\'s other one', T, () => {
  const repo = inRepo('trunk'); // the resolver's project, with a repository key fe that has a readable origin/HEAD
  const other = project('id: other\nrepos:\n  fe: { remote: "example.org/other/fe" }\nbindings: {}\n'); // also keys a repository fe
  const r = defaultsIn(run('bug-resolution'), repo, '--project', other);
  assert.equal(r.status, 0, r.stderr);
  const out = r.stdout.split('\n');
  assert.ok(out.some((l) => /^pr_base: unknown, no readable origin\/HEAD \(no main checkout found\)/.test(l)), `the other project's checkout must not be read: ${r.stdout}`);
  assert.ok(!out.some((l) => l.startsWith('pr_base: trunk')), r.stdout);
  // The same project file as the resolver's keeps the resolver's checkouts.
  const same = defaultsIn(run('bug-resolution'), repo, '--project', path.join(repo, '.eos', 'project.yaml'));
  assert.equal(same.status, 0, same.stderr);
  assert.ok(same.stdout.split('\n').some((l) => l.startsWith('pr_base: trunk,')), same.stdout);
});
