// Every page module parses. main.js touches the DOM, so no unit test imports it: a syntax error there would leave the
// whole page on "Loading the snapshot…" with a green suite (it did, in plan 026). Offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const WEB = fileURLToPath(new URL('.', import.meta.url));
const modules = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? modules(join(dir, e.name))
  : e.name.endsWith('.js') ? [join(dir, e.name)] : []));

test('every page module parses, main.js above all', { timeout: 60000 }, () => {
  const files = modules(WEB);
  assert.ok(files.some((f) => f.endsWith('main.js')), 'main.js is among them');
  const dir = mkdtempSync(join(tmpdir(), 'cockpit-syntax-'));
  try {
    for (const [i, f] of files.entries()) {
      const copy = join(dir, `${i}.mjs`); // .mjs: these are ES modules, whatever package.json says
      copyFileSync(f, copy);
      const r = spawnSync(process.execPath, ['--check', copy], { encoding: 'utf8', windowsHide: true });
      assert.equal(r.status, 0, `${f} does not parse: ${r.stderr.split('\n').slice(0, 5).join(' ')}`);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
