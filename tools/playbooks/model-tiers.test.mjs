// Plan 065 slice 1: the playbook texts name an agent type whose tier fits the work, never a model on an eos-* dispatch,
// every dispatch prompt opens with its tier line, and each playbook says which tier its main thread runs on. Offline, read-only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const T = { timeout: 10000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const PB = path.join(CORE, 'playbooks');
const read = (...p) => fs.readFileSync(path.join(PB, ...p), 'utf8');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const texts = walk(PB).filter((f) => /\.(md|yaml)$/.test(f));
const skills = fs.readdirSync(PB, { withFileTypes: true }).filter((e) => e.isDirectory() && fs.existsSync(path.join(PB, e.name, 'SKILL.md'))).map((e) => e.name);

test('no playbook text passes a model or effort to an eos-* type; a model is only a general-purpose fallback\'s, as opus or sonnet', T, () => {
  for (const f of texts) {
    const rel = path.relative(CORE, f);
    for (const [i, line] of fs.readFileSync(f, 'utf8').split('\n').entries()) {
      const at = `${rel}:${i + 1}`;
      assert.doesNotMatch(line, /\beffort:/, `${at}: an effort field on a dispatch`);
      assert.doesNotMatch(line, /\b(Fast|Haiku)\b.*\b(effort|tier)\b|\bhaiku\b/i, `${at}: no Haiku or Fast tier`);
      for (const m of line.matchAll(/model:\s*([^\s`#,)]+)/g)) {
        if (/^</.test(m[1])) continue; // a pointer role ("model: <the existing code to copy>")
        assert.match(line, /general-purpose/, `${at}: model: ${m[1]} outside a general-purpose fallback`);
        assert.match(m[1], /^(opus|sonnet)$/, `${at}: a fallback names the alias of its tier`);
      }
    }
  }
});

test('every dispatch brief template opens with its tier line', T, () => {
  const briefs = walk(PB).filter((f) => /[\\/]assets[\\/][^\\/]*brief[^\\/]*\.md$/.test(f));
  assert.ok(briefs.length >= 11, 'the templates are found');
  for (const f of briefs) assert.match(fs.readFileSync(f, 'utf8').split('\n')[0], /^tier: (deep|balanced|\{[a-z ]+\})$/, path.relative(CORE, f));
});

test('every playbook says which tier its main thread runs on, and the contract says what to do on a mismatch', T, () => {
  assert.ok(skills.length >= 14);
  for (const s of skills) assert.match(read(s, 'SKILL.md').split('\n---')[0], /^ {2}eos-main-tier: "(balanced|deep)"$/m, s);
  const bal = ['bug-resolution', 'feature-development', 'ticket-tester', 'start-work', 'housekeeping', 'cron', 'product-html', 'e2e-kit'];
  for (const s of skills) assert.match(read(s, 'SKILL.md').split('\n---')[0], new RegExp(`eos-main-tier: "${bal.includes(s) ? 'balanced' : 'deep'}"`), s);
  assert.match(read('_shared', 'run-contract.md'), /eos-main-tier/);
  assert.match(read('feature-development', 'SKILL.md').split('## Map')[0], /eos-main-tier/, 'feature-development does not load the contract');
});

test('bug-resolution: the investigator diagnoses, the executor maps and reproduces, the judge returns both G1 verdicts', T, () => {
  const p1 = read('bug-resolution', 'references', 'phases', 'p1-reproduce.md');
  const p2 = read('bug-resolution', 'references', 'phases', 'p2-diagnose.md');
  assert.match(p2, /eos-investigator/);
  assert.match(p1, /eos-investigator/);
  assert.match(p1.slice(p1.indexOf('## Reproduction subagent')), /eos-executor/);
  assert.match(p1, /Context map.*eos-executor|eos-executor.*context map/is);
  assert.match(read('bug-resolution', 'references', 'phases', 'p3-go-ahead.md'), /eos-investigator/);
  const judge = read('bug-resolution', 'assets', 'fidelity-judge-brief.md');
  assert.match(judge, /reported reason/);
  assert.match(judge, /independent input/i);
  assert.match(read('feature-development', 'SKILL.md').split('## Map')[1].split('## Plan')[0], /eos-investigator/);
  assert.match(read('ticket-tester', 'references', 'phases', 'p6-fix.md'), /eos-investigator[\s\S]*eos-executor/);
  assert.match(read('pr-review', 'SKILL.md'), /eos-investigator/);
});

test('review triage: the main thread does not re-judge a finding; a disputed Critical or High goes back to an eos-reviewer', T, () => {
  const r = read('_shared', 'review-brief.md');
  assert.match(r, /does not re-judge/);
  assert.match(r, /eos-reviewer[^\n]*recheck|recheck[^\n]*eos-reviewer/);
});
