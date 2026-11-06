// Offline tests for the diet backup and restore (slice 0.7): a skill disabled through skillOverrides comes back byte for byte.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { backup, restore } from './backup.mjs';

const T = { timeout: 15000 };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-diet-bak-'));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

test('restore brings back settings byte for byte (CRLF kept), removes a created file, moves an agent back', T, () => {
  const home = path.join(tmp, 'home'); fs.mkdirSync(path.join(home, 'agents'), { recursive: true });
  const user = path.join(home, 'settings.json'); const local = path.join(tmp, 'repo', '.claude', 'settings.local.json');
  const original = Buffer.from('{\r\n  "effortLevel": "high"\r\n}\r\n');
  fs.writeFileSync(user, original); fs.writeFileSync(path.join(home, 'agents', 'idle.md'), 'agent');
  const dir = path.join(tmp, 'bak');
  const moves = [{ from: path.join(home, 'agents', 'idle.md'), to: path.join(home, 'agents-disabled', 'idle.md') }];
  backup({ files: [user, local], moves, dir });
  // apply (simulated): disable one skill, create the local file, move the agent
  fs.writeFileSync(user, '{"effortLevel":"high","skillOverrides":{"my-eval":"off"}}');
  fs.mkdirSync(path.dirname(local), { recursive: true }); fs.writeFileSync(local, '{"skillOverrides":{"x":"off"}}');
  fs.mkdirSync(path.join(home, 'agents-disabled')); fs.renameSync(moves[0].from, moves[0].to);
  const done = restore(dir);
  assert.ok(fs.readFileSync(user).equals(original));
  assert.ok(!fs.existsSync(local));
  assert.equal(fs.readFileSync(moves[0].from, 'utf8'), 'agent'); assert.ok(!fs.existsSync(moves[0].to));
  assert.equal(done.length, 3);
});

test('a second backup into the same folder is refused, so a first backup is never overwritten', T, () => {
  const dir = path.join(tmp, 'bak2'); const f = path.join(tmp, 'f.json'); fs.writeFileSync(f, '{}');
  backup({ files: [f], dir });
  assert.throws(() => backup({ files: [f], dir }), /already holds a manifest/);
});
