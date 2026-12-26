// Plan 058: the watch after a push is one shared loop, cited by every playbook that pushes. Offline, read-only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const T = { timeout: 10_000 };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (...p) => fs.readFileSync(path.join(ROOT, 'playbooks', ...p), 'utf8');

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.md') ? [path.join(d, e.name)] : []));

test('slice 3: the watch after a push is one shared loop with a goal, a cap and a guard, cited by every playbook that pushes', T, () => {
  const w = read('_shared', 'watch.md');
  assert.match(w, /`--hyper` included[\s\S]{0,120}goes to the hand-back/);
  assert.match(w, /\[R-OUT-01\]/);
  // Every playbook whose steps push a branch cites the watch.
  const pushers = walk(path.join(ROOT, 'playbooks')).filter((f) => !f.includes(`${path.sep}_shared${path.sep}`) && /\bpush origin\b|^\d+\. \*\*Outward actions\*\*[^\n]*the push/m.test(fs.readFileSync(f, 'utf8')));
  assert.ok(pushers.length >= 1, `only ${pushers.length} pushing files found`);
  for (const f of [...pushers, path.join(ROOT, 'playbooks', 'feature-development', 'SKILL.md'), path.join(ROOT, 'playbooks', 'bug-resolution', 'SKILL.md')]) {
    assert.match(fs.readFileSync(f, 'utf8'), /shared\/watch\.md/, path.relative(ROOT, f));
  }
});
