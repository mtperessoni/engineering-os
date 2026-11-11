// Tests for owner-mark.mjs (plan 043 slice 3): the owner's mark of whose work a task is, in its Vault folder.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { writeOwnerMark } from './owner-mark.mjs';
import { OWNER_FILE, readOwnerMark } from './sources/vault.mjs';

const T = { timeout: 5000 };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'owner-mark-'));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const vault = path.join(tmp, 'v');
const dir = path.join(vault, 'projects', 'a', 'tickets', 'SHOP-30');
fs.mkdirSync(dir, { recursive: true });
const NOW = new Date('2026-11-11T12:00:00Z');

test('a mark is written into the task\'s own folder and read back', T, () => {
  assert.deepEqual(writeOwnerMark({ vault, body: { project: 'a', subject: 'SHOP-30', who: 'other', role: 'reviewer' }, now: NOW }), { ok: true });
  assert.deepEqual(readOwnerMark(dir, { map: new Map(), parses: 0 }), { who: 'other', role: 'reviewer', name: null, at: NOW.toISOString() });
  assert.deepEqual(writeOwnerMark({ vault, body: { project: 'a', subject: 'SHOP-30', who: 'you' }, now: NOW }), { ok: true });
  assert.equal(readOwnerMark(dir, { map: new Map(), parses: 0 }).who, 'you');
});

test('clear removes the mark; clearing none is fine', T, () => {
  assert.deepEqual(writeOwnerMark({ vault, body: { project: 'a', subject: 'SHOP-30', clear: true }, now: NOW }), { ok: true });
  assert.equal(fs.existsSync(path.join(dir, OWNER_FILE)), false);
  assert.deepEqual(writeOwnerMark({ vault, body: { project: 'a', subject: 'SHOP-30', clear: true }, now: NOW }), { ok: true });
});

test('only a known task folder and known words: never a path made from the request', T, () => {
  for (const body of [{ project: 'a', subject: '../../x', who: 'you' }, { project: '..', subject: 'SHOP-30', who: 'you' }, { project: 'a', subject: 'NOPE-1', who: 'you' }]) {
    assert.equal(writeOwnerMark({ vault, body, now: NOW }).code, 404, JSON.stringify(body));
  }
  assert.equal(writeOwnerMark({ vault, body: { project: 'a', subject: 'SHOP-30', who: 'boss' }, now: NOW }).code, 400);
  assert.equal(writeOwnerMark({ vault, body: { project: 'a', subject: 'SHOP-30', who: 'other', role: 'king' }, now: NOW }).code, 400);
  assert.equal(fs.readdirSync(path.join(vault, 'projects', 'a', 'tickets')).length, 1, 'nothing created');
});
