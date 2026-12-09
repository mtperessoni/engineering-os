// Plan 056 slice 3 (D2, D3): a run writes no lessons; it leaves a note candidate, and learning happens at the run audit
// against one persistent taxonomy per project. Offline text tests over Core's Markdown.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const T = { timeout: 10_000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const read = (...p) => fs.readFileSync(path.join(CORE, ...p), 'utf8');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.md') ? [path.join(d, e.name)] : []));
// Plan 076: R-LEARN-01 keeps its intent always loaded; its full text is the run-note paragraph of knowledge-lifecycle §2.
const rule = () => read('docs', 'architecture', 'knowledge-lifecycle.md').split(/\r?\n/).find((l) => l.startsWith('**The run note**'));
const ASKS = /at most (?:three|3) lessons|lessons? (?:to|in) [^\n]*`inbox\.md`|learning candidates?|playbook[- ]feedback|learning line|`learning` line|a lesson proposing|\[R-LEARN-01\] lessons|writes? no note and no lesson/i;

test('R-LEARN-01: a run writes no lessons, only the run note and its candidate', T, () => {
  const r = rule();
  assert.match(r, /A run writes no lessons/);
  assert.match(r, /--candidate "<[^"]+>"/);
  assert.match(r, /a gate failed, a deviation was taken, the owner corrected the run or the Kit retro found a gap in Core's kit/);
  assert.match(r, /`run-audit`[^.]*`taxonomy\.md`/);
  assert.match(r, /only as a pointer to a case or a check/);
  assert.doesNotMatch(r, /at most three lessons|`inbox\.md`/);
});

test('dod.md G-LEARN agrees with R-LEARN-01: the candidate, then the note at the close', T, () => {
  const d = read('playbooks', '_shared', 'dod.md');
  const g = d.split('\n').find((l) => l.startsWith('`G-LEARN ·'));
  assert.match(g, /a gate failed, a deviation was taken, the owner corrected the run or the Kit retro found a gap in Core's kit/);
  assert.match(g, /evidence ID/);
  assert.doesNotMatch(d, /learning candidates|playbook-feedback|nothing worth keeping/);
  assert.match(d, /## 5\. Close the run[\s\S]*run note \(\[R-LEARN-01\][^\n]*--candidate/);
});

test('no playbook asks a run for a lesson', T, () => {
  const owned = walk(path.join(CORE, 'playbooks')).filter((f) => !f.includes(`${path.sep}bug-resolution${path.sep}`));
  const hits = owned.flatMap((f) => fs.readFileSync(f, 'utf8').split('\n').map((l, i) => [f, i + 1, l]).filter(([, , l]) => ASKS.test(l))).map(([f, n]) => `${path.relative(CORE, f)}:${n}`);
  assert.deepEqual(hits, []);
  for (const f of ['doc-audit/SKILL.md', 'ticket-tester/SKILL.md', 'feature-development/SKILL.md', 'pr-review/SKILL.md', 'product/SKILL.md']) {
    assert.doesNotMatch(read('playbooks', f), /\blessons\b/i, f);
  }
});

test('bug-resolution asks for no lesson either', T, () => {
  const hits = walk(path.join(CORE, 'playbooks', 'bug-resolution')).filter((f) => ASKS.test(fs.readFileSync(f, 'utf8')) || /\blessons\b/.test(fs.readFileSync(f, 'utf8')));
  assert.deepEqual(hits, []);
});

test('run-audit reads and writes the project taxonomy, seeded from its asset', T, () => {
  const a = (...p) => read('playbooks', 'run-audit', ...p);
  const tax = a('assets', 'taxonomy.md');
  assert.match(tax, /\| Category \| Definition \| Near-miss \| Runs per audit \| Cases \|/);
  for (const c of ['wrong screen', 'substituted precondition', 'circular forced input', 'pre-solved brief', 'smallest-option fix under hyper']) assert.match(tax, new RegExp(`\\| ${c} \\|`, 'i'));
  assert.match(a('SKILL.md'), /`<knowledge>taxonomy\.md`/);
  const p3 = a('references', 'phases', 'p3-sheet.md');
  assert.match(p3, /`taxonomy\.md`[^\n]*near-miss/);
  assert.match(p3, /`candidate:`[^\n]*`inbox\.md`[^\n]*archived/);
  const fin = a('references', 'phases', 'finish.md');
  assert.match(fin, /\*\*Taxonomy\.\*\*[^\n]*`taxonomy\.md`/);
  assert.match(fin, /not seen in 3 audits[^\n]*retire/);
  assert.match(fin, /only as a pointer to a case or a check/);
  assert.match(fin, /source run, session and component versions/);
  assert.doesNotMatch(fin + a('SKILL.md'), /sheets\/lessons\.md|lessons triage/);
});

test('knowledge.md writes nothing to the inbox, and the exits and estimates need no feedback line', T, () => {
  assert.doesNotMatch(read('playbooks', '_shared', 'knowledge.md'), /inbox\.md|playbook-feedback/);
  assert.doesNotMatch(read('playbooks', '_shared', 'exceptions.md'), /G-LEARN/);
  assert.doesNotMatch(read('playbooks', '_shared', 'estimating.md'), /G-LEARN/);
});
