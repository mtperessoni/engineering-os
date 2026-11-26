// Tests for backup.mjs: local snapshots of the Vault's record of work. Offline, temporary folders only.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { tmp, write, cleanup } from './scratch.mjs';
import { snapshot, status, resolveDest } from './backup.mjs';

after(cleanup);
const T = { timeout: 5000 };
const H = 3600000;
const NOW = Date.UTC(2026, 10, 7, 18, 30, 0);

function fixtureVault() {
  const v = tmp();
  const files = {
    'projects/a/project.yaml': 'id: a\n',
    'projects/a/tickets/ABC-1/logs/2026-11-07-1234abcd.yaml': 'summary: x\n',
    'projects/a/tickets/ABC-1/runs/r1/state.yaml': 'status: done\n',
    'projects/a/tickets/ABC-1/runs/r1/ledger.jsonl': '{"kind":"step"}\n',
    'projects/a/tickets/ABC-1/runs/r1/evidence/shot.png': 'PNG',
    'projects/a/inbox.md': '# inbox\n',
    'inbox/unregistered/2026-11-07-x.md': 'lesson\n',
    'promotion-queue.md': 'queue\n',
    'os-plan/plan.md': 'plan\n',
    'metrics/logs/_unregistered/plan-007/a.json': '{}',
    'local/run-log-cursor.json': '{}',
    'local/roots.yaml': 'roots: []\n',
    '.gitignore': 'projects/*/\n',
    // Never copied: regenerable output, credentials, test output, half-written files, git internals.
    'metrics/evals/skill-creator/v03-workspace/out.json': '{}',
    'local/fixtures/shelf-app/x.txt': 'x',
    'local/run-log-cursor.json.123.abcd.tmp': '{}',
    'projects/a/tickets/ABC-1/runs/r1/.auth/state.json': 'secret',
    'projects/a/tickets/ABC-1/runs/r1/storageState-user.json': 'secret',
    'projects/a/tickets/ABC-1/runs/r1/test-results/out.txt': 'x',
    '.git/HEAD': 'ref: refs/heads/main\n',
  };
  for (const [p, s] of Object.entries(files)) write(path.join(v, ...p.split('/')), s);
  return v;
}
const listTree = (d) => fs.readdirSync(d, { recursive: true, withFileTypes: true }).filter((e) => e.isFile())
  .map((e) => path.relative(d, path.join(e.parentPath ?? e.path, e.name)).split(path.sep).join('/')).sort();

test('copies the record of work and leaves out regenerable output, credentials and half-written files', T, () => {
  const vault = fixtureVault(); const dest = tmp();
  const r = snapshot({ vault, dest, now: NOW });
  assert.equal(r.status, 'made');
  assert.equal(r.stamp, '20261107T183000Z');
  const snap = path.join(dest, r.stamp);
  const got = listTree(snap).filter((f) => f !== 'manifest.json');
  assert.deepEqual(got, [
    '.gitignore', 'inbox/unregistered/2026-11-07-x.md', 'local/roots.yaml', 'local/run-log-cursor.json',
    'metrics/logs/_unregistered/plan-007/a.json', 'os-plan/plan.md',
    'projects/a/inbox.md', 'projects/a/project.yaml',
    'projects/a/tickets/ABC-1/logs/2026-11-07-1234abcd.yaml', 'projects/a/tickets/ABC-1/runs/r1/evidence/shot.png',
    'projects/a/tickets/ABC-1/runs/r1/ledger.jsonl', 'projects/a/tickets/ABC-1/runs/r1/state.yaml',
    'promotion-queue.md',
  ]);
  const m = JSON.parse(fs.readFileSync(path.join(snap, 'manifest.json'), 'utf8'));
  assert.equal(m.files.length, got.length);
  for (const f of m.files) {
    const buf = fs.readFileSync(path.join(snap, ...f.path.split('/')));
    assert.equal(crypto.createHash('sha256').update(buf).digest('hex'), f.sha256, f.path);
    assert.equal(buf.length, f.size);
  }
  assert.equal(r.files, got.length);
});

test('leaves out an e2e kit\'s installed dependencies and any .env file, keeping the kit itself (plan 067)', T, () => {
  const vault = fixtureVault(); const dest = tmp();
  const kit = path.join(vault, 'projects', 'a', 'e2e-kit');
  for (const [rel, body] of [['playwright.config.ts', 'x'], ['node_modules/pkg/index.js', 'x'], ['.env', 'E2E_PASS=secret'], ['.env.local', 'x'], ['.envrc', 'x']]) {
    fs.mkdirSync(path.dirname(path.join(kit, rel)), { recursive: true });
    fs.writeFileSync(path.join(kit, rel), body);
  }
  const r = snapshot({ vault, dest, now: NOW });
  const got = listTree(path.join(dest, r.stamp)).filter((f) => f.startsWith('projects/a/e2e-kit/'));
  assert.deepEqual(got, ['projects/a/e2e-kit/playwright.config.ts']);
});

test('refuses a destination inside the Vault', T, () => {
  const vault = fixtureVault();
  assert.throws(() => snapshot({ vault, dest: path.join(vault, 'local', 'backups'), now: NOW }), /inside the Vault/);
});

test('makes no snapshot while the newest one is younger than minHours', T, () => {
  const vault = fixtureVault(); const dest = tmp();
  snapshot({ vault, dest, now: NOW });
  assert.equal(snapshot({ vault, dest, now: NOW + 2 * H, minHours: 20 }).status, 'fresh');
  assert.equal(snapshot({ vault, dest, now: NOW + 21 * H, minHours: 20 }).status, 'made');
  assert.equal(status({ dest }).count, 2);
});

test('keeps the newest snapshots and never deletes a folder it did not make', T, () => {
  const vault = fixtureVault(); const dest = tmp();
  for (let i = 0; i < 4; i++) snapshot({ vault, dest, now: NOW + i * 24 * H, keep: 99 });
  write(path.join(dest, 'notes', 'mine.txt'), 'owner file');
  write(path.join(dest, '20200101T000000Z', 'loose.txt'), 'no manifest: not a snapshot of this tool');
  write(path.join(dest, '.20261101T000000Z.partial', 'x'), 'stale partial');
  const r = snapshot({ vault, dest, now: NOW + 4 * 24 * H, keep: 2 });
  assert.deepEqual(r.removed.sort(), ['.20261101T000000Z.partial', '20261107T183000Z', '20261108T183000Z', '20261109T183000Z']);
  const left = fs.readdirSync(dest).sort();
  assert.deepEqual(left, ['20200101T000000Z', '20261110T183000Z', '20261111T183000Z', 'notes']);
});

test('links a file unchanged since the newest snapshot instead of copying it, and copies a changed one (plan 022)', T, () => {
  const vault = fixtureVault(); const dest = tmp();
  const r1 = snapshot({ vault, dest, now: NOW });
  write(path.join(vault, 'promotion-queue.md'), 'queue, changed\n');
  const r2 = snapshot({ vault, dest, now: NOW + 24 * H });
  const ino = (stamp, rel) => fs.statSync(path.join(dest, stamp, ...rel.split('/'))).ino;
  const same = 'projects/a/tickets/ABC-1/runs/r1/ledger.jsonl';
  assert.equal(ino(r1.stamp, same), ino(r2.stamp, same));
  assert.notEqual(ino(r1.stamp, 'promotion-queue.md'), ino(r2.stamp, 'promotion-queue.md'));
  assert.equal(fs.readFileSync(path.join(dest, r2.stamp, 'promotion-queue.md'), 'utf8'), 'queue, changed\n');
  assert.equal(r1.linked, 0);
  assert.equal(r2.linked, r2.files - 1);
  assert.equal(fs.readFileSync(path.join(dest, r1.stamp, 'promotion-queue.md'), 'utf8'), 'queue\n');
  // Rotating the older snapshot away leaves the newer one whole.
  snapshot({ vault, dest, now: NOW + 48 * H, keep: 1 });
  assert.equal(fs.readFileSync(path.join(dest, '20261109T183000Z', ...same.split('/')), 'utf8'), '{"kind":"step"}\n');
});

test('copies instead of linking when the previous copy no longer matches its manifest, even at the same size', T, () => {
  const vault = fixtureVault(); const dest = tmp();
  const r1 = snapshot({ vault, dest, now: NOW });
  const old = path.join(dest, r1.stamp, 'promotion-queue.md');
  fs.writeFileSync(old, 'QUEUE\n'); // same size, other bytes: a damaged copy must not be linked again
  const r2 = snapshot({ vault, dest, now: NOW + 24 * H });
  const fresh = path.join(dest, r2.stamp, 'promotion-queue.md');
  assert.notEqual(fs.statSync(old).ino, fs.statSync(fresh).ino);
  assert.equal(fs.readFileSync(fresh, 'utf8'), 'queue\n');
});

test('status reports the newest snapshot, or none', T, () => {
  const dest = tmp();
  assert.equal(status({ dest }).latest, null);
  snapshot({ vault: fixtureVault(), dest, now: NOW });
  const s = status({ dest });
  assert.equal(s.latest.stamp, '20261107T183000Z');
  assert.ok(s.latest.files > 0 && s.latest.bytes > 0);
});

test('destination: $EOS_VAULT_BACKUP, else <core>/local/backup.path, else ~/eos-vault-backups', T, () => {
  const core = tmp(); const home = tmp();
  assert.equal(resolveDest({ env: {}, core, home }), path.join(home, 'eos-vault-backups'));
  write(path.join(core, 'local', 'backup.path'), 'D:/backups/eos\n');
  assert.equal(resolveDest({ env: {}, core, home }), path.resolve('D:/backups/eos'));
  assert.equal(resolveDest({ env: { EOS_VAULT_BACKUP: 'E:/x' }, core, home }), path.resolve('E:/x'));
});
