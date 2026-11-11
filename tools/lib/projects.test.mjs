// Offline tests for the registry's list of work projects (plan 045 slice 2: no hardcoded project ids).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { workProjects } from './projects.mjs';

const T = { timeout: 10000 };
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

test('work projects are the registered confidential and restricted ones, sorted; buckets and internal projects are not', T, () => {
  const v = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-projects-')); made.push(v);
  const reg = (id, sens) => { fs.mkdirSync(path.join(v, 'projects', id), { recursive: true }); fs.writeFileSync(path.join(v, 'projects', id, 'project.yaml'), `id: ${id}\nsensitivity: ${sens}\n`); };
  reg('zeta-web', 'confidential'); reg('alpha-api', 'restricted'); reg('engineering-os', 'internal'); reg('fixture', 'public');
  fs.mkdirSync(path.join(v, 'projects', '_unregistered'));
  assert.deepEqual(workProjects(v), ['alpha-api', 'zeta-web']);
});
