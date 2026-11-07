// Offline tests for tools/run-state/checks.mjs (plan 003 W2.4): checks a playbook used to describe in prose.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { renderProblems, outsideList, budget } from './checks.mjs';

const T = { timeout: 20000 };
const SCRIPT = path.join(import.meta.dirname, 'checks.mjs');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-checks-')); made.push(d); return d; };
const cli = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });

test('render: a clean body passes; placeholders, undefined, literal \\n, empty labels and secrets are named with their line', T, () => {
  assert.deepEqual(renderProblems('## Fix\n\nThe guard now checks `role` (see `a.ts:12`).\nObject `{ id }` stays in code spans.\n'), []);
  const p = renderProblems('Title: {ticket key}\nvalue undefined here\nline one\\nline two\nOwner:\nnull\nAuthorization: Bearer abcdefghijklmnopqrst\n');
  const text = p.join('\n');
  assert.match(text, /line 1: unfilled placeholder \{ticket key\}/);
  assert.match(text, /line 2: undefined/);
  assert.match(text, /line 3: literal \\n/);
  assert.match(text, /line 4: empty label Owner:/);
  assert.match(text, /line 5: null/);
  assert.match(text, /line 6: credential-shaped value/);
});

test('render: fenced code blocks are not checked for braces', T, () => {
  assert.deepEqual(renderProblems('Steps:\n```ts\nconst x = { a: 1 };\n```\nDone.\n'), []);
});

test('files: lists changed files outside the approved list, globs allowed', T, () => {
  assert.deepEqual(outsideList(['src/a.ts', 'src/b.spec.ts', 'README.md'], ['src/a.ts', 'src/*.spec.ts']), ['README.md']);
  assert.deepEqual(outsideList(['libs/x/y/z.ts'], ['libs/x/**']), []);
  assert.deepEqual(outsideList([], ['a']), []);
});

test('budget: elapsed minutes from started, and X-BUDGET at or past stop_at_min', T, () => {
  const now = new Date('2026-11-06T11:30:00Z');
  assert.deepEqual(budget({ started: '2026-11-06T10:00:00Z', stop_at_min: 120 }, now), { elapsed_min: 90, stop_at_min: 120, exceeded: false });
  assert.deepEqual(budget({ started: '2026-11-06T10:00:00Z', stop_at_min: 90 }, now), { elapsed_min: 90, stop_at_min: 90, exceeded: true });
  assert.deepEqual(budget({ started: '2026-11-06T10:00:00Z', stop_at_min: null }, now), { elapsed_min: 90, stop_at_min: null, exceeded: false });
});

test('CLI: render exits 1 with the problems, files reads a list file, budget reads state.yaml', T, () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, 'body.md'), 'Fixed in {sha}.\n');
  let r = cli('render', path.join(d, 'body.md'));
  assert.equal(r.status, 1);
  assert.match(r.stdout, /body\.md line 1: unfilled placeholder \{sha\}/);
  fs.writeFileSync(path.join(d, 'ok.md'), 'Fixed in abc1234.\n');
  assert.equal(cli('render', path.join(d, 'ok.md')).status, 0);
  fs.writeFileSync(path.join(d, 'approved.txt'), 'src/a.ts\n# comment\nsrc/b.ts\n');
  fs.writeFileSync(path.join(d, 'changed.txt'), 'src/a.ts\nsrc/c.ts\n');
  r = cli('files', '--approved', path.join(d, 'approved.txt'), '--changed', path.join(d, 'changed.txt'));
  assert.equal(r.status, 1);
  assert.match(r.stdout, /outside the approved list: src\/c\.ts/);
  fs.writeFileSync(path.join(d, 'state.yaml'), 'started: 2026-11-06T10:00:00Z\nstop_at_min: 1\n');
  r = cli('budget', d);
  assert.equal(r.status, 1, 'X-BUDGET exits 1');
  assert.match(r.stdout, /X-BUDGET/);
  assert.equal(cli('bogus').status, 2);
});

test('render: a credential inside a fenced block is still caught (review round 1)', T, () => {
  assert.match(renderProblems('Repro:\n```\ncurl -H "Authorization: Bearer abcdefghijklmnopqrst"\n```\n').join(), /line 3: credential-shaped value/);
});

test('files --repo --base also sees staged, unstaged and untracked changes (review by 7a)', T, () => {
  const d = tmp();
  const g = (...a) => spawnSync('git', a, { cwd: d, encoding: 'utf8' });
  g('init', '-q'); fs.writeFileSync(path.join(d, 'a.ts'), 'a\n'); g('add', '.'); g('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '-m', 'base');
  const base = g('rev-parse', 'HEAD').stdout.trim();
  fs.writeFileSync(path.join(d, 'a.ts'), 'a2\n');
  fs.writeFileSync(path.join(d, 'staged.ts'), 's\n'); g('add', 'staged.ts');
  fs.writeFileSync(path.join(d, 'new.ts'), 'n\n');
  fs.writeFileSync(path.join(d, 'approved.txt'), 'a.ts\n');
  const r = cli('files', '--approved', path.join(d, 'approved.txt'), '--repo', d, '--base', base);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /new\.ts/); assert.match(r.stdout, /staged\.ts/); assert.doesNotMatch(r.stdout, /a\.ts,|: a\.ts$/m);
});
