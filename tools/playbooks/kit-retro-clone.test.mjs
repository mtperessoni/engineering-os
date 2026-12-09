// Tests for tools/playbooks/kit-retro-clone.mjs (plan 078, A-8): the Kit retro's clone links the kit's node_modules,
// and closing it unlinks the link before the clone goes, so the kit's install survives. Offline: a local git repo only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { open, close } from './kit-retro-clone.mjs';

const T = { timeout: 20000 };

function makeKit() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-retro-clone-'));
  const kit = path.join(dir, 'kit');
  fs.mkdirSync(path.join(kit, 'node_modules', 'pkg'), { recursive: true });
  fs.writeFileSync(path.join(kit, 'node_modules', 'pkg', 'index.js'), 'module.exports = 1;\n');
  fs.writeFileSync(path.join(kit, '.gitignore'), 'node_modules/\n');
  fs.writeFileSync(path.join(kit, 'catalog.md'), '# Catalog\n');
  const git = (...a) => spawnSync('git', ['-C', kit, '-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...a], { encoding: 'utf8', windowsHide: true });
  git('init', '-q');
  git('add', '.');
  git('commit', '-q', '-m', 'kit');
  return { dir, kit, clone: path.join(dir, 'retro-run') };
}

test('open clones the kit and links its node_modules; close unlinks first, keeps the kit install and removes the clone', T, () => {
  const { dir, kit, clone } = makeKit();
  try {
    assert.equal(open(kit, clone), 0);
    assert.ok(fs.existsSync(path.join(clone, 'catalog.md')));
    assert.ok(fs.lstatSync(path.join(clone, 'node_modules')).isSymbolicLink());
    assert.ok(fs.existsSync(path.join(clone, 'node_modules', 'pkg', 'index.js')), 'the link resolves to the kit install');
    assert.equal(close(kit, clone), 0);
    assert.ok(fs.existsSync(path.join(kit, 'node_modules', 'pkg', 'index.js')), 'the kit install survives the removal');
    assert.ok(!fs.existsSync(clone));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('close --keep unlinks but keeps the clone; open refuses a kit with no install or an existing clone path', T, () => {
  const { dir, kit, clone } = makeKit();
  try {
    assert.equal(open(kit, clone), 0);
    assert.equal(open(kit, clone), 1, 'an existing clone path is refused');
    assert.equal(close(kit, clone, { keep: true }), 0);
    assert.ok(fs.existsSync(path.join(clone, 'catalog.md')));
    assert.ok(!fs.existsSync(path.join(clone, 'node_modules')));
    assert.ok(fs.existsSync(path.join(kit, 'node_modules', 'pkg', 'index.js')));
    fs.rmSync(path.join(kit, 'node_modules'), { recursive: true, force: true });
    assert.equal(open(kit, path.join(dir, 'other')), 1, 'no install to link');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
