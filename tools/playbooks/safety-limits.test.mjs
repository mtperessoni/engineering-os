// The safety limits stay named where a run reads them. By rule ID or key term only, never by sentence: a reword passes,
// a limit dropped in a rewrite fails. It proves the limit is written, not that an agent obeys it. Offline, read-only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const T = { timeout: 5000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const read = (key) => {
  const [rel, start] = key.split(/#(?=## )/);
  const text = fs.readFileSync(path.join(CORE, rel), 'utf8');
  return start ? text.split(/^(?=## )/m).find((s) => s.startsWith(start)) ?? '' : text;
};

const BARS = ['P-AC', 'P-DESIGN', 'P-REGRESSION'];
// A key is a file, or `file#section start`: a limit stated in two sections is looked for in each.
const LIMITS = {
  'playbooks/_shared/delivery-contract.md': ['R-OUT-01', 'R-SAFE-01', 'R-OPS-01', 'R-OPS-03'],
  'playbooks/_shared/delivery-contract.md### 1. ': ['deployed environment'],
  'playbooks/_shared/delivery-contract.md### 5. ': ['deployed environment'],
  'playbooks/_shared/hyper.md': ['R-OUT-01', 'R-SAFE-01', 'R-PROOF-01'],
  'playbooks/_shared/hyper.md### 3. ': ['deployed environment'],
  'playbooks/_shared/hyper.md### 5. ': ['deployed environment'],
  'playbooks/_shared/outward.md### 5. ': ['merge or deploy'],
  'playbooks/_shared/workspace.md': ['machine-wide services'],
  'playbooks/_shared/browser-testing.md': ['R-OPS-03', 'deployed environment', 'credential', 'cookies'],
  'playbooks/_shared/redaction.md': ['<redacted:kind>', 'password', 'JWT'],
  'playbooks/pr-review/SKILL.md': ['R-OUT-01', 'R-GIT-01', 'shared tree'],
  'playbooks/doc-audit/SKILL.md': ['registered term'],
  'playbooks/housekeeping/SKILL.md': ['## Protected'],
  'playbooks/start-work/SKILL.md': ['R-OUT-01', 'security-rule-of-two.md'],
  'playbooks/pr-feedback/SKILL.md': ['R-OUT-01', 'R-OPS-03', 'R-PROOF-01', ...BARS],
  'playbooks/product/SKILL.md': ['R-OUT-01', 'R-OPS-03', 'R-PROOF-01', ...BARS],
  'playbooks/e2e-kit/SKILL.md': ['R-OPS-03', 'R-PROJ-01'],
  'playbooks/e2e-kit/references/retro.md': ['R-SCOPE-01', 'R-PROJ-01', 'deployed environment'],
  'agents/eos-executor.md': ['R-OPS-03', 'worktree', 'cookie'],
  'agents/eos-investigator.md': ['R-OPS-03', 'worktree', 'cookie'],
};

test('each safety limit is still named in the file a run reads it from', T, () => {
  const missing = Object.entries(LIMITS).flatMap(([file, limits]) => {
    const text = read(file).toLowerCase();
    return limits.filter((l) => !text.includes(l.toLowerCase())).map((l) => `${file}: ${l}`);
  });
  assert.deepEqual(missing, []);
});

test('each rule and proof bar named here is defined in rules/core.md', T, () => {
  const core = read('rules/core.md');
  const ids = [...new Set(Object.values(LIMITS).flat().filter((l) => /^[RP]-/.test(l)))];
  assert.deepEqual(ids.filter((id) => !core.includes(`${id}:`)), []);
});
