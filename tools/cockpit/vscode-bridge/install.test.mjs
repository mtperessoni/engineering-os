import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { installBridge, EXT_ID, OLD_IDS, VERSION } from './install.mjs';

const T = { timeout: 5000 };
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'eos-bridge-'));

test('installs a stub extension that loads bridge.mjs from Core and follows its changes', T, () => {
  const ext = tmp();
  const core = path.join('C:', 'Projects', 'engineering-os');
  const r = installBridge({ core, extensions: ext });
  assert.equal(r.changed, true);
  const dir = path.join(ext, `${EXT_ID}-${VERSION}`);
  const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  assert.equal(`${pkg.publisher}.${pkg.name}`, EXT_ID);
  assert.equal(pkg.main, './extension.cjs');
  assert.deepEqual(pkg.activationEvents, ['onStartupFinished']);
  const stub = fs.readFileSync(path.join(dir, 'extension.cjs'), 'utf8');
  assert.ok(stub.includes(JSON.stringify(path.join(core, 'tools', 'cockpit', 'vscode-bridge', 'bridge.mjs'))), stub);
  assert.match(stub, /watchFile/, 'a changed bridge.mjs is picked up without a window reload');
});

test('a second install with the same Core writes nothing', T, () => {
  const ext = tmp();
  installBridge({ core: 'C:/core', extensions: ext });
  assert.equal(installBridge({ core: 'C:/core', extensions: ext }).changed, false);
});

test('an older version and an old name of the stub are removed, nothing else', T, () => {
  const ext = tmp();
  fs.mkdirSync(path.join(ext, `${EXT_ID}-0.0.1`));
  fs.mkdirSync(path.join(ext, `${OLD_IDS[0]}-0.1.0`));
  fs.mkdirSync(path.join(ext, 'other.ext-1.0.0'));
  installBridge({ core: 'C:/core', extensions: ext });
  assert.deepEqual(fs.readdirSync(ext).sort(), [`${EXT_ID}-${VERSION}`, 'other.ext-1.0.0'].sort());
});

test('a machine without VS Code gets nothing installed', T, () => {
  const missing = path.join(tmp(), 'no-vscode', 'extensions');
  const r = installBridge({ core: 'C:/core', extensions: missing });
  assert.equal(r.skipped, true);
  assert.equal(fs.existsSync(missing), false);
});
