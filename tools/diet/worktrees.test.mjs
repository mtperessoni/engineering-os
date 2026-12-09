// Offline tests for the worktree removal list (slice 0.7), on real throwaway git repositories in a temp folder.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseWorktrees, removalList, activeTokens, renderRemoval, DEFAULT_RECIPE } from './worktrees.mjs';

const T = { timeout: 30000 };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-diet-wt-'));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const g = (cwd, ...args) => { const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', '-C', cwd, ...args], { encoding: 'utf8' }); assert.equal(r.status, 0, `${args.join(' ')}: ${r.stderr}`); return r.stdout; };

function fixture() {
  const repo = path.join(tmp, 'repo'); fs.mkdirSync(repo); g(repo, 'init', '-q', '-b', 'main');
  fs.writeFileSync(path.join(repo, 'a.txt'), '1'); g(repo, 'add', '.'); g(repo, 'commit', '-q', '-m', 'one');
  // merged and clean, with an ignored e2e spec and a node_modules junction-like symlink target absent
  g(repo, 'worktree', 'add', '-q', '-b', 'fix/T-1111-done', path.join(tmp, 'wt-1111'));
  fs.writeFileSync(path.join(repo, '.git', 'info', 'exclude'), 'e2e/\n');
  fs.mkdirSync(path.join(tmp, 'wt-1111', 'e2e', '.auth'), { recursive: true }); fs.mkdirSync(path.join(tmp, 'wt-1111', 'e2e', 'specs'), { recursive: true });
  fs.writeFileSync(path.join(tmp, 'wt-1111', 'e2e', 'specs', 'a.spec.ts'), 'x');
  // a spec folder that merely ends in -report is a spec; a report folder directly under e2e is a result
  fs.mkdirSync(path.join(tmp, 'wt-1111', 'e2e', 'specs', 'sales-report'), { recursive: true }); fs.writeFileSync(path.join(tmp, 'wt-1111', 'e2e', 'specs', 'sales-report', 'list.spec.ts'), 'x');
  fs.mkdirSync(path.join(tmp, 'wt-1111', 'e2e', 'zork-report'), { recursive: true }); fs.writeFileSync(path.join(tmp, 'wt-1111', 'e2e', 'zork-report', 'index.html'), 'x'); fs.writeFileSync(path.join(tmp, 'wt-1111', 'e2e', '.auth', 'state.json'), '{}');
  // merged but dirty
  g(repo, 'worktree', 'add', '-q', '-b', 'fix/T-2222-dirty', path.join(tmp, 'wt-2222')); fs.writeFileSync(path.join(tmp, 'wt-2222', 'new.txt'), 'x');
  // unmerged
  g(repo, 'worktree', 'add', '-q', '-b', 'fix/T-3333-open', path.join(tmp, 'wt-3333')); fs.writeFileSync(path.join(tmp, 'wt-3333', 'b.txt'), '2'); g(path.join(tmp, 'wt-3333'), 'add', '.'); g(path.join(tmp, 'wt-3333'), 'commit', '-q', '-m', 'work');
  return repo;
}

test('parseWorktrees: the first entry is main; detached and branch entries are read', T, () => {
  const w = parseWorktrees('worktree C:/r\nHEAD aaa\nbranch refs/heads/main\n\nworktree C:/wt\nHEAD bbb\ndetached\n\nworktree C:/x\nHEAD ccc\nbranch refs/heads/fix/a\nlocked\n');
  assert.deepEqual(w.map((x) => [x.main, x.branch, x.detached, x.locked]), [[true, 'main', false, false], [false, null, true, false], [false, 'fix/a', false, true]]);
});

test('eligible only when merged and clean; ignored e2e specs are listed, auth state is not; nothing is removed', T, () => {
  const repo = fixture();
  const before = fs.readdirSync(tmp).sort();
  const rows = removalList([{ key: 'fe', path: repo, bases: ['origin/nope', 'main'] }]);
  const by = Object.fromEntries(rows.map((r) => [r.name, r]));
  assert.equal(by['wt-1111'].eligible, true); assert.equal(by['wt-1111'].base, 'main');
  assert.deepEqual([...by['wt-1111'].e2e].sort(), ['e2e/specs/a.spec.ts', 'e2e/specs/sales-report/list.spec.ts']);
  assert.equal(by['wt-2222'].eligible, false); assert.match(by['wt-2222'].reasons.join(), /not clean/);
  assert.equal(by['wt-3333'].eligible, false); assert.match(by['wt-3333'].reasons.join(), /not proven merged/);
  assert.deepEqual(fs.readdirSync(tmp).sort(), before, 'no folder added or removed');
  assert.ok(fs.existsSync(path.join(tmp, 'wt-1111', 'e2e', 'specs', 'a.spec.ts')));
  assert.deepEqual(activeTokens(rows), ['2222', '3333']);
});

test('the markdown lists eligible worktrees with the recipe and the e2e archive step, and kept ones with the reason', T, () => {
  const rows = [
    { repo: 'fe', name: 'w1', path: 'C:/x/w1', branch: 'fix/a', base: 'origin/dev', eligible: true, junction: true, e2e: ['e2e/s/a.spec.ts'], reasons: [] },
    { repo: 'fe', name: 'w2', path: 'C:/x/w2', branch: 'fix/b', base: 'origin/dev', eligible: false, junction: false, e2e: [], reasons: ['git status not clean (2 entries)'] },
  ];
  const md = renderRemoval({ id: 'a', rows, date: '2026-11-06', recipe: DEFAULT_RECIPE, e2eDest: 'C:/v/projects/a/archive/e2e' });
  assert.match(md, /1 eligible, 1 kept/); assert.match(md, /yes, unlink first/); assert.match(md, /e2e\/s\/a\.spec\.ts/);
  assert.match(md, /git status not clean/); assert.match(md, /cmd \/c rmdir/); assert.match(md, /gitleaks dir/);
});
