// Tests for the 0.7 entry point's data folder (review round 1: cross-project data must not sit in a keyed path).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { dataDir } from './diet.mjs';
import { keyedId } from '../vault/lc23.mjs';

const T = { timeout: 5000 };

test('the diet data folder is machine-local, never a project-keyed or pushable path', T, () => {
  const vault = path.join('V:', 'vault');
  const rel = path.relative(vault, dataDir({ vault })).split(path.sep).join('/');
  assert.equal(rel, 'local/diet');
  assert.equal(keyedId(rel + '/usage.json'), null);
});
