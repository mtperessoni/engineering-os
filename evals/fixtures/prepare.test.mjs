import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { buildTemplate, prepare, prepareDocSample, removeCopy, ORIGIN, DOC_ORIGIN } from './prepare.mjs';

const T = { timeout: 20_000 };
const git = (dir, ...args) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8' }).trim();
let tmp;

function write(file, text) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); }

/** A small stand-in for the fixture source: tracked files, a grader key and build output that must not travel. */
function fakeSource(dir) {
  write(path.join(dir, 'package.json'), '{"name":"x","private":true}\n');
  write(path.join(dir, 'server.mjs'), 'export {};\n');
  write(path.join(dir, '.gitignore'), 'node_modules/\ntest-results/\ne2e/repro/\n');
  write(path.join(dir, 'e2e', 'smoke.spec.mjs'), '// smoke\n');
  write(path.join(dir, '_grader', 'planted.json'), '{}\n');
  write(path.join(dir, 'cases', 'x', 'graders', 'y.md'), 'names the planted cause\n');
  write(path.join(dir, 'node_modules', 'stale', 'index.js'), '');
  write(path.join(dir, 'test-results', 'x.txt'), '');
  return dir;
}

/** A template as buildTemplate leaves it: the source plus an installed node_modules. */
function fakeTemplate(dir) {
  fakeSource(dir);
  fs.rmSync(path.join(dir, '_grader'), { recursive: true });
  fs.rmSync(path.join(dir, 'test-results'), { recursive: true });
  fs.rmSync(path.join(dir, 'cases'), { recursive: true });
  write(path.join(dir, 'node_modules', '@playwright', 'test', 'package.json'), '{"version":"1.59.1"}\n');
  return dir;
}

beforeEach(() => { tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-prepare-')); });
afterEach(() => {
  for (const d of fs.readdirSync(tmp)) {
    const nm = path.join(tmp, d, 'node_modules');
    try { if (fs.lstatSync(nm).isSymbolicLink()) fs.rmSync(nm); } catch { /* no link */ }
  }
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('buildTemplate copies the source without the grader key, node_modules or test output, then installs', T, () => {
  const src = fakeSource(path.join(tmp, 'src'));
  const tpl = path.join(tmp, 'tpl');
  const calls = [];
  buildTemplate({ source: src, template: tpl, install: (dir) => calls.push(dir) });
  assert.ok(fs.existsSync(path.join(tpl, 'server.mjs')));
  assert.ok(fs.existsSync(path.join(tpl, 'e2e', 'smoke.spec.mjs')));
  assert.ok(!fs.existsSync(path.join(tpl, '_grader')));
  assert.ok(!fs.existsSync(path.join(tpl, 'cases')));
  assert.ok(!fs.existsSync(path.join(tpl, 'test-results')));
  assert.ok(!fs.existsSync(path.join(tpl, 'node_modules', 'stale')));
  assert.deepEqual(calls, [tpl]);
});

test('buildTemplate keeps an installed node_modules and drops files the source no longer has', T, () => {
  const src = fakeSource(path.join(tmp, 'src'));
  const tpl = fakeTemplate(path.join(tmp, 'tpl'));
  write(path.join(tpl, 'old.mjs'), '');
  buildTemplate({ source: src, template: tpl, install: () => {} });
  assert.ok(fs.existsSync(path.join(tpl, 'node_modules', '@playwright', 'test', 'package.json')));
  assert.ok(!fs.existsSync(path.join(tpl, 'old.mjs')));
});

test('prepare makes a fresh repository on main with one commit "initial" and an origin that cannot be pushed to', T, () => {
  const tpl = fakeTemplate(path.join(tmp, 'tpl'));
  const dest = path.join(tmp, 'copy');
  const out = prepare({ template: tpl, dest });
  assert.equal(git(dest, 'rev-parse', '--abbrev-ref', 'HEAD'), 'main');
  assert.equal(git(dest, 'log', '--format=%s'), 'initial');
  assert.equal(git(dest, 'remote', 'get-url', 'origin'), ORIGIN);
  assert.match(ORIGIN, /\.invalid\//);
  assert.equal(out.head, git(dest, 'rev-parse', 'HEAD'));
  assert.equal(git(dest, 'status', '--porcelain'), '');
  const tracked = git(dest, 'ls-files').split('\n');
  assert.ok(tracked.includes('server.mjs') && tracked.includes('e2e/smoke.spec.mjs'));
  assert.ok(!tracked.some((f) => f.startsWith('node_modules/')));
});

test('prepare never carries eval cases into the copy, even from a template that has them', T, () => {
  const tpl = fakeTemplate(path.join(tmp, 'tpl'));
  write(path.join(tpl, 'cases', 'x', 'graders', 'y.md'), 'answer\n');
  const dest = path.join(tmp, 'copy');
  prepare({ template: tpl, dest });
  assert.ok(!fs.existsSync(path.join(dest, 'cases')));
});

test('prepare gives the copy origin/main at HEAD and origin/HEAD pointing to it, since a fetch from .invalid fails', T, () => {
  const tpl = fakeTemplate(path.join(tmp, 'tpl'));
  const dest = path.join(tmp, 'copy');
  const out = prepare({ template: tpl, dest });
  assert.equal(git(dest, 'rev-parse', 'refs/remotes/origin/main'), out.head);
  assert.equal(git(dest, 'symbolic-ref', 'refs/remotes/origin/HEAD'), 'refs/remotes/origin/main');
});

/** A stand-in for the Core checkout: the parts the doc-sample copy takes, plus parts it must leave out. */
function fakeCore(dir) {
  write(path.join(dir, 'rules', 'core.md'), 'R-X-01: rule\n');
  write(path.join(dir, 'tools', 'doc-audit', 'allow.tsv'), 'a\tb\n');
  write(path.join(dir, 'tools', 'doc-audit', 'check.mjs'), 'export {};\n');
  write(path.join(dir, 'evals', 'fixtures', 'doc-sample', 'README.md'), '# docs\n');
  write(path.join(dir, 'evals', 'fixtures', 'doc-sample', 'expected-findings.json'), '[]\n');
  write(path.join(dir, 'evals', 'fixtures', 'doc-sample', 'cases', 'c', 'case.yaml'), 'answer\n');
  write(path.join(dir, 'playbooks', 'x', 'SKILL.md'), '# x\n');
  return dir;
}

test('prepareDocSample copies rules, the allow list and doc-sample without its cases and key, as a fresh repository', T, () => {
  const core = fakeCore(path.join(tmp, 'core'));
  const dest = path.join(tmp, 'docs');
  const out = prepareDocSample({ core, dest });
  const tracked = git(dest, 'ls-files').split('\n').sort();
  assert.deepEqual(tracked, ['evals/fixtures/doc-sample/README.md', 'rules/core.md', 'tools/doc-audit/allow.tsv']);
  assert.equal(git(dest, 'rev-parse', '--abbrev-ref', 'HEAD'), 'main');
  assert.equal(git(dest, 'log', '--format=%s'), 'initial');
  assert.equal(git(dest, 'remote', 'get-url', 'origin'), DOC_ORIGIN);
  assert.match(DOC_ORIGIN, /\.invalid\//);
  assert.equal(git(dest, 'rev-parse', 'refs/remotes/origin/main'), out.head);
  assert.equal(git(dest, 'symbolic-ref', 'refs/remotes/origin/HEAD'), 'refs/remotes/origin/main');
  assert.equal(git(dest, 'status', '--porcelain'), '');
  removeCopy(dest);
  assert.ok(!fs.existsSync(dest));
});

test('prepareDocSample refuses a destination that exists and is not empty', T, () => {
  const core = fakeCore(path.join(tmp, 'core'));
  const dest = path.join(tmp, 'busy');
  write(path.join(dest, 'keep.txt'), 'x');
  assert.throws(() => prepareDocSample({ core, dest }), /not empty/);
  assert.ok(fs.existsSync(path.join(dest, 'keep.txt')));
});

test('prepare links node_modules to the template instead of copying it', T, () => {
  const tpl = fakeTemplate(path.join(tmp, 'tpl'));
  const dest = path.join(tmp, 'copy');
  prepare({ template: tpl, dest });
  const nm = path.join(dest, 'node_modules');
  assert.ok(fs.lstatSync(nm).isSymbolicLink());
  assert.equal(fs.realpathSync.native(nm).toLowerCase(), fs.realpathSync.native(path.join(tpl, 'node_modules')).toLowerCase());
});

test('prepare refuses a destination that exists and is not empty', T, () => {
  const tpl = fakeTemplate(path.join(tmp, 'tpl'));
  const dest = path.join(tmp, 'busy');
  write(path.join(dest, 'keep.txt'), 'x');
  assert.throws(() => prepare({ template: tpl, dest }), /not empty/);
  assert.ok(fs.existsSync(path.join(dest, 'keep.txt')));
});

test('prepare refuses a template without an installed node_modules', T, () => {
  const tpl = fakeSource(path.join(tmp, 'tpl'));
  fs.rmSync(path.join(tpl, 'node_modules'), { recursive: true });
  assert.throws(() => prepare({ template: tpl, dest: path.join(tmp, 'copy') }), /node_modules/);
});

test('removeCopy unlinks node_modules first, so the template keeps its packages', T, () => {
  const tpl = fakeTemplate(path.join(tmp, 'tpl'));
  const dest = path.join(tmp, 'copy');
  prepare({ template: tpl, dest });
  removeCopy(dest);
  assert.ok(!fs.existsSync(dest));
  assert.ok(fs.existsSync(path.join(tpl, 'node_modules', '@playwright', 'test', 'package.json')));
});
