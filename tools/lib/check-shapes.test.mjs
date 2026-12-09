// Tests for tools/lib/check-shapes.mjs and tools/lib/machine-lists.mjs (plan 075 slice 10b, review round 2). Offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkKindOf, checkShapeIn } from './check-shapes.mjs';
import { readMachineList, absentNote } from './machine-lists.mjs';

const T = { timeout: 10000 };

test('checkKindOf: a check verb in command position, after any tool, a path, a runner prefix or env assignments', T, () => {
  const k = checkKindOf;
  assert.equal(k('zork run test -- a'), 'test');
  assert.equal(k('zork test src/a'), 'test');
  assert.equal(k('zork lint'), 'lint');
  assert.equal(k('zork run type-check'), 'typecheck');
  assert.equal(k('zork typecheck'), 'typecheck');
  assert.equal(k('zork build'), 'build');
  assert.equal(k('zork run e2e'), 'test');
  assert.equal(k('FOO=1 rtk proxy zork run test:unit a'), 'test');
  assert.equal(k('rtk zork lint'), 'lint');
  assert.equal(k('bash scripts/x.sh test:unit a'), 'test');
  assert.equal(k('rtk proxy node --test tools/x.test.mjs'), 'test');
  assert.equal(k('node node_modules/x/bin/somelint src'), 'lint', 'a program whose name ends in lint');
  assert.equal(k('./bin/golint ./...'), 'lint');
  assert.equal(k('launcher zork test a.spec.x'), 'test', 'a launcher before the tool');
  assert.equal(k('rtk proxy launcher --no zork test'), 'test');
});

test('checkKindOf: a reader, a file command or a mention is no check, with or without a runner prefix', T, () => {
  const k = checkKindOf;
  assert.equal(k('mkdir -p e2e test'), null);
  for (const c of ['rmdir build', 'du -sh build', 'pushd test', 'ln -s a build', 'rtk du -sh test', 'code build']) assert.equal(k(c), null, c);
  assert.equal(k('rtk git log --grep build'), null);
  assert.equal(k('git log --grep build'), null);
  assert.equal(k('grep -n "a unit test here" notes.md'), null);
  assert.equal(k('rtk grep -rn lint src'), null);
  assert.equal(k('test -f a.txt'), null, 'the POSIX test command');
  assert.equal(k('echo lint'), null);
  assert.equal(k('cat lint.md'), null);
  assert.equal(k('zork a.bin'), null);
  assert.equal(k('zork "x lint"'), null);
});

test('checkShapeIn: any statement of a command line, `do`/`then` words and `cd x &&` stripped', T, () => {
  assert.equal(checkShapeIn('cd w && zork run test > out.txt'), 'test');
  assert.equal(checkShapeIn('for i in 1 2; do zork test a > o$i.txt; done'), 'test');
  assert.equal(checkShapeIn('git status\nzork lint'), 'lint');
  assert.equal(checkShapeIn('mkdir -p e2e test'), null);
});

test('machine lists: a present list is read; an absent one prints ONE line "no <list>: generic shapes only" and never fails', T, () => {
  const v = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-ml-'));
  try {
    assert.equal(readMachineList('zork-signatures.txt', v), null);
    fs.mkdirSync(path.join(v, 'local'));
    fs.writeFileSync(path.join(v, 'local', 'zork-signatures.txt'), 'a\tb\n');
    assert.equal(readMachineList('zork-signatures.txt', v), 'a\tb\n');
    const seen = [];
    const note = absentNote('quux-signatures.txt', (m) => seen.push(m));
    note(); note(); note();
    assert.deepEqual(seen, ['no quux-signatures.txt: generic shapes only'], 'once, however often it is asked');
    assert.equal(readMachineList('zork-signatures.txt', ''), null, 'no Vault: no read from the working folder');
  } finally { fs.rmSync(v, { recursive: true, force: true }); }
});
