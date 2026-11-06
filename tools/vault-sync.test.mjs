// vault-sync tests (slice 0.1c): scratch Vaults with a local bare remote, real hooks, offline.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { sync, SyncStop } from './vault-sync.mjs';
import { GL, env, cleanup, write, read, git, scratchVault, clone, localFiles } from './vault/scratch.mjs';

process.env.PATH = env.PATH; // the hooks the sync triggers need gitleaks
const T = { timeout: 120000, skip: GL ? false : 'gitleaks not found' };
after(cleanup);
const stop = (fn) => { try { fn(); } catch (e) { if (e instanceof SyncStop) return e; throw e; } assert.fail('expected the sync to stop'); };
const lockFile = (m) => path.join(m, '.git', 'eos-sync.lock');

test('two clones appending to one .jsonl sync with no conflict, and ls-remote lists the branch', T, () => {
  const { root, remote, m1 } = scratchVault();
  const m2 = clone(root, remote, 'm2'); localFiles(m2, { withR: false });
  const log = 'projects/a/log.jsonl';
  fs.appendFileSync(path.join(m1, log), '{"n":1}\n');
  assert.deepEqual(sync({ vault: m1, paths: [log], message: 'm1 run', push: true }), { committed: true, pushed: true });
  fs.appendFileSync(path.join(m2, log), '{"n":2}\n');
  assert.deepEqual(sync({ vault: m2, paths: [log], message: 'm2 run', push: true }), { committed: true, pushed: true });
  const lines = read(path.join(m2, log)).trim().split('\n').sort();
  assert.deepEqual(lines, ['{"n":0}', '{"n":1}', '{"n":2}']);
  assert.ok(!read(path.join(m2, log)).includes('<<<<'));
  assert.deepEqual(sync({ vault: m1, paths: [log], message: 'm1 again', push: true }), { committed: false, pushed: true });
  assert.deepEqual(read(path.join(m1, log)).trim().split('\n').sort(), lines);
  assert.match(git(m1, 'ls-remote', '--heads', remote), /refs\/heads\/main/);
  assert.ok(!fs.existsSync(lockFile(m1)), 'lock left behind');
});

test('a conflict stops the sync, pushes nothing and is reported with its files; the next run refuses', T, () => {
  const { root, remote, m1 } = scratchVault();
  write(path.join(m1, 'projects/a/notes.md'), 'one\n'); sync({ vault: m1, paths: ['projects/a/notes.md'], message: 'base', push: true });
  const m2 = clone(root, remote, 'm2'); localFiles(m2, { withR: false });
  write(path.join(m1, 'projects/a/notes.md'), 'from m1\n'); sync({ vault: m1, paths: ['projects/a/notes.md'], message: 'm1', push: true });
  const head = git(m1, '--git-dir', remote, 'rev-parse', 'main').trim();
  write(path.join(m2, 'projects/a/notes.md'), 'from m2\n');
  const e = stop(() => sync({ vault: m2, paths: ['projects/a/notes.md'], message: 'm2', push: true }));
  assert.equal(e.code, 3); assert.match(e.message, /conflict in 1 file\(s\): projects\/a\/notes\.md/);
  assert.equal(git(m1, '--git-dir', remote, 'rev-parse', 'main').trim(), head, 'the remote moved');
  assert.equal(stop(() => sync({ vault: m2, paths: ['projects/a/notes.md'], message: 'again', push: true })).code, 3);
  assert.ok(!fs.existsSync(lockFile(m2)));
});

test('only the given paths are staged: bad paths, ignored paths and foreign staged files are refused', T, () => {
  const { m1 } = scratchVault();
  for (const p of ['../x', '/abs/x', 'C:/x', '-f', '.']) assert.match(stop(() => sync({ vault: m1, paths: [p], message: 'x' })).message, /plain relative path|whole Vault/);
  assert.match(stop(() => sync({ vault: m1, paths: [], message: 'x' })).message, /no paths/);
  assert.match(stop(() => sync({ vault: m1, paths: ['projects/a/log.jsonl'] })).message, /message/);
  write(path.join(m1, 'projects/r/n.md'), 'x\n'); // ignored, never forced
  assert.match(stop(() => sync({ vault: m1, paths: ['projects/r/n.md'], message: 'x' })).message, /git add refused/);
  assert.equal(git(m1, 'ls-files', 'projects/r').trim(), '');
  write(path.join(m1, 'projects/a/other.md'), 'x\n'); git(m1, 'add', 'projects/a/other.md');
  write(path.join(m1, 'projects/a/mine.md'), 'x\n');
  assert.match(stop(() => sync({ vault: m1, paths: ['projects/a/mine.md'], message: 'x' })).message, /already holds 1 staged/);
  assert.equal(git(m1, 'ls-files', 'projects/a/mine.md').trim(), '', 'staged despite the refusal');
});

test('the hook can refuse the commit: the sync stops, nothing is pushed, the lock is released', T, () => {
  const { m1, remote } = scratchVault();
  const head = git(m1, '--git-dir', remote, 'rev-parse', 'main').trim();
  write(path.join(m1, 'knowledge/n.md'), 'AlphacoWeb\n');
  assert.match(stop(() => sync({ vault: m1, paths: ['knowledge/n.md'], message: 'x' })).message, /commit refused/);
  assert.equal(git(m1, '--git-dir', remote, 'rev-parse', 'main').trim(), head);
  assert.ok(!fs.existsSync(lockFile(m1)));
});

test('a live lock stops the sync, a stale lock is taken over, and the message goes through a file', T, () => {
  const { m1 } = scratchVault();
  write(path.join(m1, 'projects/a/n.md'), 'x\n');
  fs.writeFileSync(lockFile(m1), String(process.pid));
  assert.match(stop(() => sync({ vault: m1, paths: ['projects/a/n.md'], message: 'x' })).message, /holds the lock/);
  assert.ok(fs.existsSync(lockFile(m1)), 'a lock that is not ours was removed');
  fs.writeFileSync(lockFile(m1), '999999');
  const mf = path.join(path.dirname(m1), 'msg.txt'); fs.writeFileSync(mf, 'subject line\n\nbody line\n');
  assert.equal(sync({ vault: m1, paths: ['projects/a/n.md'], messageFile: mf, push: true }).pushed, true);
  assert.equal(git(m1, 'log', '-1', '--format=%B').trim(), 'subject line\n\nbody line');
  assert.ok(!fs.existsSync(lockFile(m1)));
});

test('without an explicit push the sync commits locally and never pushes, even with a remote (D9, review High)', T, () => {
  const { m1, remote } = scratchVault();
  const head = git(m1, '--git-dir', remote, 'rev-parse', 'main').trim();
  write(path.join(m1, 'projects/a/n.md'), 'x\n');
  const said = [];
  assert.deepEqual(sync({ vault: m1, paths: ['projects/a/n.md'], message: 'x', log: (m) => said.push(m) }), { committed: true, pushed: false });
  assert.equal(git(m1, '--git-dir', remote, 'rev-parse', 'main').trim(), head, 'pushed without --push');
  assert.match(said.join('\n'), /not pushed: no --push/);
});

test('pathspec glob characters are refused before anything is staged', T, () => {
  const { m1 } = scratchVault();
  write(path.join(m1, 'projects/a/n.md'), 'x\n');
  for (const p of ['projects/a/*', 'projects/a/?.md', 'projects/[a]/n.md']) assert.match(stop(() => sync({ vault: m1, paths: [p], message: 'x' })).message, /glob/);
  assert.equal(git(m1, 'diff', '--cached', '--name-only').trim(), '', 'something was staged');
});

test('the term list is re-derived first, and a Vault without a remote commits locally and says so', T, () => {
  const { m1 } = scratchVault({ push: false });
  fs.rmSync(path.join(m1, 'local', 'terms.txt'));
  write(path.join(m1, 'projects/a/n.md'), 'x\n');
  const said = []; git(m1, 'remote', 'remove', 'origin');
  assert.deepEqual(sync({ vault: m1, paths: ['projects/a/n.md'], message: 'x', log: (m) => said.push(m) }), { committed: true, pushed: false });
  assert.ok(fs.existsSync(path.join(m1, 'local', 'terms.txt')));
  assert.match(said[0], /no remote/);
});
