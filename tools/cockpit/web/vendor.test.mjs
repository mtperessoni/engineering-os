// The vendored kit (plan 026 D1, plan 030): exactly the pinned files, unchanged, and nothing that runs from elsewhere.
// Offline: reads the files only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const T = { timeout: 15000 };
const WEB = path.dirname(fileURLToPath(import.meta.url));
const KIT = path.join(WEB, 'vendor', 'webawesome@3.14.0');
const pinned = fs.readFileSync(path.join(KIT, 'SHA256SUMS'), 'utf8').trim().split('\n').map((l) => { const [sha, file] = l.split('  '); return { sha, file }; });

test('every vendored file matches its sha256, and no file is unlisted', T, () => {
  for (const { sha, file } of pinned) assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(KIT, file))).digest('hex'), sha, file);
  const onDisk = fs.readdirSync(KIT, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.relative(KIT, path.join(e.parentPath, e.name)).replaceAll('\\', '/')).filter((f) => f !== 'SHA256SUMS').sort();
  assert.deepEqual(onDisk, pinned.map((p) => p.file).sort());
});

test('the license ships with it, and every import stays inside the folder', T, () => {
  assert.match(fs.readFileSync(path.join(KIT, 'LICENSE.md'), 'utf8'), /Permission is hereby granted/);
  const files = new Set(pinned.map((p) => p.file));
  for (const { file } of pinned.filter((p) => p.file.endsWith('.js'))) {
    const text = fs.readFileSync(path.join(KIT, file), 'utf8');
    for (const m of text.matchAll(/(?:from\s*|import\s*\(?\s*)["']([^"']+)["']/g)) {
      assert.ok(m[1].startsWith('.'), `${file} imports ${m[1]}`);
      assert.ok(files.has(path.posix.normalize(path.posix.join(path.posix.dirname(file), m[1]))), `${file} imports ${m[1]}, which is not vendored`);
    }
  }
});

test('the page loads the kit from this folder, and the policy of the server stays closed', T, () => {
  const page = fs.readFileSync(path.join(WEB, 'index.html'), 'utf8');
  const scripts = [...page.matchAll(/<script[^>]*src="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(scripts.some((s) => s.startsWith('/web/vendor/webawesome@3.14.0/')));
  assert.deepEqual(scripts.filter((s) => /^(https?:)?\/\//.test(s)), [], 'no script from another host');
  const server = fs.readFileSync(path.join(WEB, '..', 'serve.mjs'), 'utf8');
  assert.match(server, /script-src 'self'; connect-src 'self'/);
});
