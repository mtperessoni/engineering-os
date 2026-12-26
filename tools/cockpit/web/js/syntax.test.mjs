// The two DOM shells parse. They touch the DOM, so no unit test imports them: a syntax error there would leave the whole
// page on "Loading the snapshot…" with a green suite (it did, in plan 026). A test imports every other page module. Offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

for (const shell of ['./main.js', '../v2/main.js']) {
  test(`${shell} parses`, { timeout: 15000 }, () => {
    // From stdin as a module: there is no package.json to say these .js files are ES modules.
    const r = spawnSync(process.execPath, ['--input-type=module', '--check'], { input: readFileSync(new URL(shell, import.meta.url)), encoding: 'utf8', windowsHide: true });
    assert.equal(r.status, 0, r.stderr.split('\n').slice(0, 5).join(' '));
  });
}
