// LC-23 tests (slice 0.1c): pure rules, then the real hooks in scratch Vaults with a local bare remote (offline).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { evaluate, clearedIds, keyedId } from './lc23.mjs';
import { CORE, GL, envWith, cleanup, write, read, git, gitr, commit, scratchVault, clone, localFiles, project, posix } from './scratch.mjs';

const T = { timeout: 120000, skip: GL ? false : 'gitleaks not found' };
after(cleanup);
const fakeToken = () => 'ghp_' + crypto.randomBytes(27).toString('base64').replace(/[^A-Za-z0-9]/g, 'A').slice(0, 36);
const stage = (m, rel, text, force = false) => { write(path.join(m, rel), text); git(m, 'add', ...(force ? ['-f'] : []), rel); };
const noValues = (s) => assert.ok(!/alphaco|zorblat|sharedorg|alp-entry-one|\bALP-12\b/i.test(s), 'a value was printed');

// ---- pure rules ------------------------------------------------------------------------------------------------
const row = (id, kind, value) => ({ id, kind, value });
const mk = (rows) => ({ rows: [...rows, row('*', 'selftest', 'eosst0123')], allow: [], selftest: 'eosst0123' });
const reg = new Map([
  ['a', { remote: 'allowed', sensitivity: 'confidential', related: [] }],
  ['r', { remote: 'local-only', sensitivity: 'restricted', related: [] }],
  ['x', { remote: 'allowed', sensitivity: 'confidential', related: ['r'] }],
  ['y', { remote: 'allowed', sensitivity: 'confidential', related: ['a'] }],
  ['alpha', { remote: 'allowed', sensitivity: 'confidential', related: [] }],
]);

test('keyedId reads the keyed roots and ignores reports and history', () => {
  assert.equal(keyedId('projects/a/x.md'), 'a'); assert.equal(keyedId('runs/b/1/x.md'), 'b');
  assert.equal(keyedId('tickets/e/X-1/runs/bug-resolution-r1/state.yaml'), 'e', 'plan 009: tickets/<id>/ is project-keyed');
  assert.equal(keyedId('tickets/e/X-1/logs/notes.yaml'), 'e');
  assert.equal(keyedId('archive/memory/c/x.md'), 'c'); assert.equal(keyedId('metrics/evals/d/x.json'), 'd');
  assert.equal(keyedId('metrics/reports/z/x.md'), null); assert.equal(keyedId('knowledge/x.md'), null);
});

test('clearedIds reads allowlist lines only', () => {
  assert.deepEqual([...clearedIds('projects/*/\n!projects/a/\n!runs/b/\n# !projects/c/\n!metrics/evals/d/\n!tickets/e/\n')].sort(), ['a', 'b', 'd', 'e']);
});

test('an allowlist line of a cleared project passes; the same text of an uncleared project does not', () => {
  const terms = mk([row('alpha', 'term', 'alpha')]);
  const f = [{ path: '.gitignore', text: 'projects/*/\n!projects/alpha/\n' }];
  assert.deepEqual(evaluate({ files: f, gitignoreText: f[0].text, terms, registry: reg }), []);
  const g = [{ path: '.gitignore', text: 'projects/*/\n!projects/alpha/\nalpha-notes\n' }];
  assert.equal(evaluate({ files: g, gitignoreText: g[0].text, terms, registry: reg }).length, 1);
  const h = [{ path: '.gitignore', text: 'projects/*/\n' }, { path: '.ignore', text: '!projects/alpha/\n' }];
  assert.equal(evaluate({ files: h, gitignoreText: h[0].text, terms, registry: reg }).length, 1, 'not cleared by .gitignore');
});

test('related allows only a project no looser than the owner', () => {
  const terms = mk([row('a', 'term', 'alphaco'), row('r', 'term', 'zorblat')]);
  const gi = '!projects/a/\n!projects/x/\n!projects/y/\n';
  const files = [
    { path: 'projects/y/n.md', text: 'alphaco' }, // y lists a, both cleared: allowed
    { path: 'projects/x/n.md', text: 'zorblat' }, // x lists r, r is local-only: refused
    { path: 'projects/y/m.md', text: 'zorblat' }, // y does not list r
  ];
  const hits = evaluate({ files, gitignoreText: gi, terms, registry: reg });
  assert.deepEqual(hits.map((h) => h.file).sort(), ['projects/x/n.md', 'projects/y/m.md']);
});

test('a value registered by two projects is allowed in the paths of either', () => {
  const terms = mk([row('a', 'term', 'sharedorg'), row('y', 'term', 'sharedorg')]);
  const files = [{ path: 'projects/a/n.md', text: 'sharedorg' }, { path: 'projects/y/n.md', text: 'sharedorg' }, { path: 'knowledge/n.md', text: 'sharedorg' }];
  const hits = evaluate({ files, gitignoreText: '!projects/a/\n!projects/y/\n', terms, registry: reg });
  assert.deepEqual(hits.map((h) => `${h.file}|${h.ids}`), ['knowledge/n.md|a/y']);
});

test('local-only is computed: remote, restricted, or no allowlist line each keep a project out', () => {
  const terms = mk([row('a', 'term', 'alphaco')]);
  const files = [{ path: 'projects/a/n.md', text: 'fine' }];
  assert.equal(evaluate({ files, gitignoreText: '', terms, registry: reg }).length, 1, 'no allowlist line');
  const r2 = new Map(reg); r2.set('a', { remote: 'local-only', sensitivity: 'confidential', related: [] });
  assert.equal(evaluate({ files, gitignoreText: '!projects/a/\n', terms, registry: r2 }).length, 1, 'remote local-only');
  r2.set('a', { remote: 'allowed', sensitivity: 'restricted', related: [] });
  assert.equal(evaluate({ files, gitignoreText: '!projects/a/\n', terms, registry: r2 }).length, 1, 'restricted');
  assert.equal(evaluate({ files: [{ path: 'os-plan/x.md', text: '' }], gitignoreText: '', terms, registry: reg }).length, 1, 'os-plan');
});

// ---- hooks in scratch Vaults -----------------------------------------------------------------------------------
test('commit: a seeded term, ticket key or entry id outside its project is rejected, and no value is printed', T, () => {
  const { m1 } = scratchVault({ push: false });
  for (const [text, re] of [['the AlphacoWeb rollout\n', /registered term outside its project's paths/], ['see ALP-12 for details\n', /registered key outside its project's paths/], ['follows alp-entry-one\n', /registered entry outside its project's paths/]]) {
    stage(m1, 'knowledge/n.md', text);
    const r = commit(m1); assert.notEqual(r.status, 0, 'accepted'); assert.match(r.stderr, re); noValues(r.stderr);
    git(m1, 'rm', '-q', '--cached', 'knowledge/n.md');
  }
});

test('commit: own paths pass, a shared org name passes in B and C only, a related project passes', T, () => {
  const { m1 } = scratchVault({ push: false });
  stage(m1, 'projects/a/notes.md', 'alphaco ALP-12 alp-entry-one\n');
  stage(m1, 'projects/b/notes.md', 'sharedorg bravoco\n'); stage(m1, 'projects/c/notes.md', 'sharedorg charlieco\n');
  stage(m1, 'projects/e/notes.md', 'echoco works with alphaco\n'); // e lists a as related, both cleared
  const ok = commit(m1); assert.equal(ok.status, 0, ok.stderr);
  stage(m1, 'projects/a/more.md', 'sharedorg\n'); // a does not register sharedorg
  const bad = commit(m1); assert.notEqual(bad.status, 0); assert.match(bad.stderr, /registered term outside its project's paths/); noValues(bad.stderr);
});

test('commit: a restricted fixture term inside an allowed project that lists it as related is rejected', T, () => {
  const { m1 } = scratchVault({ push: false });
  stage(m1, 'projects/d/notes.md', 'zorblat appears here\n'); // d lists r as related, r is local-only
  const r = commit(m1); assert.notEqual(r.status, 0); assert.match(r.stderr, /registered term outside its project's paths/); noValues(r.stderr);
  assert.match(r.stderr, /projects\/d\/notes\.md/, 'a path with no registered value prints as is');
});

test('commit: a tracked file of a local-only project is rejected even without a term', T, () => {
  const { m1 } = scratchVault({ push: false });
  stage(m1, 'projects/r/n.md', 'plain text\n', true);
  const r = commit(m1); assert.notEqual(r.status, 0); assert.match(r.stderr, /tracked file of a local-only project/);
  git(m1, 'rm', '-q', '--cached', 'projects/r/n.md');
  stage(m1, 'os-plan/p.md', 'plain text\n', true);
  const o = commit(m1); assert.notEqual(o.status, 0); assert.match(o.stderr, /stays on this machine/);
});

test('commit: a seeded secret is rejected by gitleaks, and the evidence binaries and browser sessions stay ignored', T, () => {
  const { m1 } = scratchVault({ push: false });
  stage(m1, 'projects/a/cfg.txt', `token = "${fakeToken()}"\n`);
  const r = commit(m1); assert.notEqual(r.status, 0); assert.match(r.stderr, /gitleaks found a secret/);
  git(m1, 'rm', '-q', '--cached', 'projects/a/cfg.txt'); fs.rmSync(path.join(m1, 'projects/a/cfg.txt'));
  for (const f of ['runs/a/1/shot.png', 'runs/a/1/v.webm', 'tickets/a/X-1/runs/bug-resolution-r1/evidence/shot.png', 'tickets/a/X-1/runs/bug-resolution-r1/v.webm', 'tickets/a/X-1/logs/notes.yaml', 'projects/a/.auth/s.json', 'projects/a/storageState.json', 'projects/a/test-results/x.txt', 'metrics/reports/r.md', 'metrics/history/h.jsonl']) write(path.join(m1, f), 'x');
  const left = git(m1, 'status', '--porcelain', '--untracked-files=all').trim();
  assert.equal(left, '', `not ignored: ${left}`);
});

test('push: a commit that tracks a file of the restricted fixture or of os-plan/ is refused', T, () => {
  const { m1, remote } = scratchVault();
  for (const f of ['projects/r/n.md', 'os-plan/p.md']) {
    stage(m1, f, 'plain\n', true);
    const c = gitr(m1, ['commit', '-q', '--no-verify', '-m', 'sneaky']); assert.equal(c.status, 0, c.stderr);
    const p = gitr(m1, ['push', '-q', 'origin', 'main']); assert.notEqual(p.status, 0, `${f} was pushed`);
    assert.match(p.stderr, /lc23:/);
    git(m1, 'reset', '-q', '--hard', 'origin/main'); // scratch clone only
  }
  assert.equal(git(m1, '--git-dir', remote, 'rev-list', '--count', 'main').trim(), '1');
});

test('push: when a clearance is withdrawn, the files already tracked are refused even if the commit does not touch them', T, () => {
  const { m1 } = scratchVault();
  write(path.join(m1, 'projects/a/project.yaml'), project('a', { terms: ['alphaco'], key: 'ALP', remote: 'local-only' }));
  execFileSync(process.execPath, [path.join(CORE, 'tools', 'terms-derive.mjs'), '--vault', m1]);
  stage(m1, 'knowledge/x.md', 'plain\n');
  const c = gitr(m1, ['commit', '-q', '--no-verify', '-m', 'unrelated']); assert.equal(c.status, 0, c.stderr);
  const p = gitr(m1, ['push', '-q', 'origin', 'main']);
  assert.notEqual(p.status, 0, 'pushed tracked files of a project that is now local-only');
  assert.match(p.stderr, /tracked file of a local-only project/);
});

test('evidence binaries stay ignored under an allowlisted runs/ or tickets/ root (review M2)', T, () => {
  const { m1 } = scratchVault({ push: false });
  fs.appendFileSync(path.join(m1, '.gitignore'), '!runs/a/\n!tickets/a/\n');
  for (const f of ['runs/a/1/shot.png', 'tickets/a/X-1/runs/bug-resolution-r1/evidence/shot.png']) {
    write(path.join(m1, f), 'x');
    assert.equal(gitr(m1, ['check-ignore', '-q', f]).status, 0, `${f} is not ignored`);
  }
});

test('a cleared project still keeps its tickets, metrics and archived memory ignored (plan 011 D2)', T, () => {
  const { m1 } = scratchVault({ push: false });
  fs.appendFileSync(path.join(m1, '.gitignore'), '!projects/a/\n');
  for (const f of ['projects/a/tickets/X-1/logs/notes.yaml', 'projects/a/tickets/X-1/runs/bug-resolution-r1/state.yaml', 'projects/a/tickets/X-1/runs/bug-resolution-r1/evidence/shot.png', 'projects/a/metrics/runs/2026-11.jsonl', 'projects/a/archive/memory/note.md']) {
    write(path.join(m1, f), 'x');
    assert.equal(gitr(m1, ['check-ignore', '-q', f]).status, 0, `${f} is not ignored`);
  }
  write(path.join(m1, 'projects/a/conventions.md'), 'x');
  assert.equal(gitr(m1, ['check-ignore', '-q', 'projects/a/conventions.md']).status, 1, 'the cleared project\'s maps are trackable');
});

test('push: with remote: allowed set on the restricted fixture the pre-push still refuses its paths', T, () => {
  const { m1 } = scratchVault();
  // restricted + allowed, plus an allowlist line: only "restricted" is left to stop it. Derive refuses this pair,
  // so the list is touched by hand to stay newer than the edited project.yaml.
  write(path.join(m1, 'projects/r/project.yaml'), project('r', { terms: ['zorblat'], key: 'ZRB', remote: 'allowed', sens: 'restricted' }));
  fs.appendFileSync(path.join(m1, '.gitignore'), '!projects/r/\n');
  write(path.join(m1, 'local/terms.txt'), read(path.join(m1, 'local/terms.txt')));
  stage(m1, 'projects/r/n.md', 'plain\n');
  git(m1, 'add', '.gitignore');
  const c = gitr(m1, ['commit', '-q', '--no-verify', '-m', 'r']); assert.equal(c.status, 0, c.stderr);
  const p = gitr(m1, ['push', '-q', 'origin', 'main']); assert.notEqual(p.status, 0);
  assert.match(p.stderr, /tracked file of a local-only project/);
});

test('push: the first push covers the whole history, a leak removed later still blocks it', T, () => {
  const { m1, remote } = scratchVault({ push: false });
  stage(m1, 'knowledge/leak.md', 'AlphacoWeb\n');
  assert.equal(gitr(m1, ['commit', '-q', '--no-verify', '-m', 'leak']).status, 0);
  git(m1, 'rm', '-q', 'knowledge/leak.md'); assert.equal(commit(m1, 'remove').status, 0);
  const p = gitr(m1, ['push', '-q', '-u', 'origin', 'main']); assert.notEqual(p.status, 0);
  assert.match(p.stderr, /knowledge\/leak\.md:1 \(commit [0-9a-f]{8}\)/); noValues(p.stderr);
  assert.equal(git(m1, 'ls-remote', '--heads', remote).trim(), '');
});

test('push: a secret in a commit made without the hook is refused by gitleaks', T, () => {
  const { m1 } = scratchVault();
  stage(m1, 'projects/a/cfg.txt', `token = "${fakeToken()}"\n`);
  assert.equal(gitr(m1, ['commit', '-q', '--no-verify', '-m', 's']).status, 0);
  const p = gitr(m1, ['push', '-q', 'origin', 'main']); assert.notEqual(p.status, 0); assert.match(p.stderr, /gitleaks found a secret/);
});

test('push: a clean commit goes through and ls-remote lists the branch', T, () => {
  const { m1, remote } = scratchVault({ push: false });
  const p = gitr(m1, ['push', '-q', '-u', 'origin', 'main']); assert.equal(p.status, 0, p.stderr);
  assert.match(git(m1, 'ls-remote', '--heads', remote), /refs\/heads\/main/);
  stage(m1, 'projects/a/n.md', 'alphaco\n'); assert.equal(commit(m1, 'more').status, 0);
  const q = gitr(m1, ['push', '-q']); assert.equal(q.status, 0, q.stderr);
});

test('a fresh clone after the setup step commits nothing: no core.path, then no term list', T, () => {
  const { root, remote } = scratchVault();
  const m2 = clone(root, remote, 'm2');
  write(path.join(m2, 'projects/a/n.md'), 'x\n'); git(m2, 'add', 'projects/a/n.md');
  const a = commit(m2); assert.notEqual(a.status, 0); assert.match(a.stderr, /local\/core\.path/);
  write(path.join(m2, 'local/core.path'), posix(CORE) + '\n');
  const b = commit(m2); assert.notEqual(b.status, 0); assert.match(b.stderr, /term list missing/);
  const c = gitr(m2, ['commit', '-q', '--no-verify', '-m', 'x']); assert.equal(c.status, 0);
  const p = gitr(m2, ['push', '-q', 'origin', 'main']); assert.notEqual(p.status, 0); assert.match(p.stderr, /term list missing/);
  localFiles(m2, { withR: false }); // restore: the list is re-derived
  git(m2, 'reset', '-q', '--soft', 'HEAD~1');
  const d = commit(m2); assert.equal(d.status, 0, d.stderr);
});

test('both hooks fail closed without gitleaks on the PATH and name the install command', T, () => {
  const { m1 } = scratchVault({ push: false });
  stage(m1, 'projects/a/n.md', 'x\n');
  const c = commit(m1, 'x', envWith(null)); assert.notEqual(c.status, 0); assert.match(c.stderr, /winget install Gitleaks\.Gitleaks/);
  const p = gitr(m1, ['push', '-q', '-u', 'origin', 'main'], envWith(null)); assert.notEqual(p.status, 0); assert.match(p.stderr, /winget install Gitleaks\.Gitleaks/);
});

test('both hooks fail closed without local/core.path', T, () => {
  const { m1 } = scratchVault({ push: false });
  fs.rmSync(path.join(m1, 'local/core.path'));
  stage(m1, 'projects/a/n.md', 'x\n');
  assert.match(commit(m1).stderr, /local\/core\.path/);
  assert.match(gitr(m1, ['push', '-q', '-u', 'origin', 'main']).stderr, /local\/core\.path/);
});

test('the latest approval record carries the three template files verbatim', () => {
  // Plan 011 D2 is the latest record of the owner's approval of these safety-net files (after 0.1c and plan 009).
  const prop = read(path.join(CORE, 'changes/011-project-folders/plan.md')).replace(/\r\n/g, '\n');
  for (const n of ['gitignore', 'ignore', 'gitattributes']) {
    assert.ok(prop.includes(read(path.join(CORE, 'tools/vault/templates', n)).replace(/\r\n/g, '\n')), `${n} differs from the approval record`);
  }
});
