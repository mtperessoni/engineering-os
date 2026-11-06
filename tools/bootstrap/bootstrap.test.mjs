// Tests for tools/bootstrap/bootstrap.mjs: backup and restore of the user-level CLAUDE.md.
// Temp files only (offline); the real ~/.claude is never touched.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { backup, restore, apply, latestBackup, sha256 } from './bootstrap.mjs';

const T = { timeout: 30000 };
const SCRIPT = path.join(import.meta.dirname, 'bootstrap.mjs');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-boot-')); made.push(d); return d; };

const MIXED = Buffer.concat([Buffer.from('<!-- start -->\r\nline one\r\nline two\n'), Buffer.from([0xef, 0xbb, 0xbf, 0xc3, 0xa9, 0x00, 0xff]), Buffer.from('\r\n\r\ntail without newline')]);

test('backup copies the bytes and writes a manifest with the hash', T, () => {
  const d = tmp(); const src = path.join(d, 'CLAUDE.md'); fs.writeFileSync(src, MIXED);
  const b = backup(src, path.join(d, 'bk'));
  assert.deepEqual(fs.readFileSync(b.file), MIXED);
  const m = JSON.parse(fs.readFileSync(b.file + '.json', 'utf8'));
  assert.equal(m.sha256, sha256(MIXED));
  assert.equal(m.bytes, MIXED.length);
});

test('restore brings back the previous file byte for byte, CRLF and binary bytes included', T, () => {
  const d = tmp(); const src = path.join(d, 'CLAUDE.md'); fs.writeFileSync(src, MIXED);
  const dir = path.join(d, 'bk'); backup(src, dir);
  fs.writeFileSync(src, '@C:/x/rules/core.md\n');
  restore(src, dir);
  assert.deepEqual(fs.readFileSync(src), MIXED);
});

test('apply backs up first, then writes the new bytes unchanged (CRLF kept)', T, () => {
  const d = tmp(); const src = path.join(d, 'CLAUDE.md'); fs.writeFileSync(src, MIXED);
  const next = path.join(d, 'new.md'); const NEW = Buffer.from('@a\r\n@b\r\n'); fs.writeFileSync(next, NEW);
  const dir = path.join(d, 'bk');
  apply(src, next, dir);
  assert.deepEqual(fs.readFileSync(src), NEW);
  restore(src, dir);
  assert.deepEqual(fs.readFileSync(src), MIXED);
});

test('restore refuses a backup whose bytes no longer match the manifest', T, () => {
  const d = tmp(); const src = path.join(d, 'CLAUDE.md'); fs.writeFileSync(src, MIXED);
  const dir = path.join(d, 'bk'); const b = backup(src, dir);
  fs.writeFileSync(b.file, 'tampered');
  fs.writeFileSync(src, 'current');
  assert.throws(() => restore(src, dir), /hash/);
  assert.equal(fs.readFileSync(src, 'utf8'), 'current');
});

test('restore picks the newest backup and honours an explicit one', T, () => {
  const d = tmp(); const src = path.join(d, 'CLAUDE.md'); const dir = path.join(d, 'bk');
  fs.writeFileSync(src, 'v1'); const b1 = backup(src, dir, new Date('2026-01-01T00:00:00Z'));
  fs.writeFileSync(src, 'v2'); const b2 = backup(src, dir, new Date('2026-01-02T00:00:00Z'));
  assert.equal(latestBackup(dir), b2.file);
  restore(src, dir); assert.equal(fs.readFileSync(src, 'utf8'), 'v2');
  restore(src, dir, b1.file); assert.equal(fs.readFileSync(src, 'utf8'), 'v1');
});

test('backup of a missing file fails and restore with no backup fails', T, () => {
  const d = tmp();
  assert.throws(() => backup(path.join(d, 'none.md'), path.join(d, 'bk')), /not found/);
  assert.throws(() => restore(path.join(d, 'x.md'), path.join(d, 'bk')), /no backup/);
});

test('CLI backup and restore round trip', T, () => {
  const d = tmp(); const src = path.join(d, 'CLAUDE.md'); fs.writeFileSync(src, MIXED); const dir = path.join(d, 'bk');
  const a = spawnSync(process.execPath, [SCRIPT, 'backup', '--file', src, '--dir', dir], { encoding: 'utf8' });
  assert.equal(a.status, 0, a.stderr);
  fs.writeFileSync(src, 'changed');
  const r = spawnSync(process.execPath, [SCRIPT, 'restore', '--file', src, '--dir', dir], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(fs.readFileSync(src), MIXED);
  const bad = spawnSync(process.execPath, [SCRIPT, 'restore', '--file', src, '--dir', path.join(d, 'empty')], { encoding: 'utf8' });
  assert.equal(bad.status, 1);
});

test('the Core rule files carry their canary on the first line', T, () => {
  const core = path.resolve(import.meta.dirname, '..', '..', 'rules');
  const seen = new Set();
  for (const f of ['bootstrap.md', 'core.md', 'delivery.md']) {
    const first = fs.readFileSync(path.join(core, f), 'utf8').split(/\r?\n/)[0];
    const m = first.match(/^<!-- eos-canary ([a-z]+-[a-z0-9]{4}) -->$/);
    assert.ok(m, `${f}: canary on line 1`);
    assert.ok(!seen.has(m[1]), `${f}: canary is unique`); seen.add(m[1]);
  }
});
