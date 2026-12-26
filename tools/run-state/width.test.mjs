// Plan 085 D5: independent subagents run in parallel within the project's `overrides:` width, while heavy test work stays one
// at a time on the machine. Offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parse } from '../lib/yaml-subset.mjs';
import { subagentWidth, DEFAULT_WIDTH } from './width.mjs';

const T = { timeout: 10000 };
const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'width.mjs');

test('subagentWidth: the project width from overrides, else 2; a bad width is named and ignored', T, () => {
  assert.deepEqual(subagentWidth(parse('id: x\noverrides:\n  R-AGT-01: { width: 3, reason: "a big machine" }\n')), { width: 3, heavy: 1, source: 'overrides R-AGT-01 width' });
  assert.equal(subagentWidth(parse('id: x\noverrides: {}\n')).width, DEFAULT_WIDTH);
  assert.equal(subagentWidth({}).width, 2);
  assert.equal(subagentWidth({ overrides: { 'R-AGT-01': 'a reason with no width' } }).width, 2, 'a plain reason sets no width');
  for (const bad of [0, -1, 1.5, 'many', '']) {
    const w = subagentWidth({ overrides: { 'R-AGT-01': { width: bad } } });
    assert.equal(w.width, 2, `width ${JSON.stringify(bad)}`);
    assert.match(w.source, /ignored/);
  }
  assert.equal(subagentWidth({ overrides: { 'R-AGT-01': { width: 1 } } }).width, 1, 'a project may run one at a time');
});

test('subagentWidth: capped at 3, the orchestration wave cap, with a warning (review F10)', T, () => {
  const w = subagentWidth({ overrides: { 'R-AGT-01': { width: 8 } } });
  assert.equal(w.width, 3);
  assert.match(w.warning, /asks for 8/);
  assert.equal(subagentWidth({ overrides: { 'R-AGT-01': { width: 3 } } }).warning, undefined);
});

test('width.mjs --project prints the width and the heavy limit', T, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'width-'));
  const file = path.join(dir, 'project.yaml');
  fs.writeFileSync(file, 'id: x\noverrides:\n  R-AGT-01: { width: 3, reason: "r" }\n');
  const r = spawnSync(process.execPath, [SCRIPT, '--project', file], { encoding: 'utf8', windowsHide: true });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout.trim(), 'width: 3 (overrides R-AGT-01 width); heavy: 1');
  fs.writeFileSync(file, 'id: x\noverrides:\n  R-AGT-01: { width: 5, reason: "r" }\n');
  const big = spawnSync(process.execPath, [SCRIPT, '--project', file], { encoding: 'utf8', windowsHide: true });
  assert.match(big.stdout, /^width: 3 /);
  assert.match(big.stderr, /warning: .*asks for 5.*cap is 3/);
  assert.equal(spawnSync(process.execPath, [SCRIPT], { encoding: 'utf8', windowsHide: true }).status, 2);
});
