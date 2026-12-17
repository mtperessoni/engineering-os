// Tests for `--hyper` (plan 042, ADR-0015): one definition in playbooks/_shared/hyper.md, named by every playbook it
// covers, ignored by the others; "modo autônomo" is its alias, so bug-resolution's pilot file is gone. Offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const T = { timeout: 5000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const PLAYBOOKS = path.join(CORE, 'playbooks');
const read = (...p) => fs.readFileSync(path.join(CORE, ...p), 'utf8');
const hyper = () => read('playbooks', '_shared', 'hyper.md');
const skill = (pb) => read('playbooks', pb, 'SKILL.md');
const all = () => fs.readdirSync(PLAYBOOKS).filter((n) => fs.existsSync(path.join(PLAYBOOKS, n, 'SKILL.md')));

/** The playbooks the mode covers, read from hyper.md §1, its one list (R-SSOT-01). */
function covered() {
  const sec = hyper().split('## 1. Where it applies')[1].split('\n## ')[0];
  const line = sec.split(/\r?\n/).find((l) => l.trim());
  return line.split('.')[0].split(',').map((s) => s.trim().replace(/^and /, ''));
}

test('hyper.md §1 lists the seven delivery playbooks the owner chose, and each exists', T, () => {
  assert.deepEqual(covered().sort(), ['bug-resolution', 'doc-audit', 'feature-development', 'pr-feedback', 'run-audit', 'start-work', 'ticket-tester']);
  for (const pb of covered()) assert.ok(all().includes(pb), `${pb} has no SKILL.md`);
});

test('hyper.md §5 says what the mode does in each covered playbook, once', T, () => {
  const sec = hyper().split('## 5. Per playbook')[1] ?? '';
  for (const pb of covered()) assert.equal(sec.split(`**${pb}**`).length - 1, 1, `${pb} is named once in §5`);
});

test('every other playbook says it ignores --hyper', T, () => {
  for (const pb of all().filter((n) => !covered().includes(n))) assert.match(skill(pb), /ignores `--hyper`/, `${pb} needs the ignore line`);
});

test('outward: only push and the PR; every other outward item waits', T, () => {
  const h = hyper();
  assert.match(h, /An outward item gets no `answer` line from the mode, except the push and the PR under §3/);
  // Plan 051 (owner's D2): the owner marked the draft ready by hand in every shipped hyper run. The PR opens ready when
  // the request asked for one in words, or when nothing was assumed; a draft otherwise. Plan 076 (F-46): a draft is no
  // way to ship an AC row that is not confirmed, so the push and the PR, draft included, wait while a proof bar is unmet.
  assert.match(h, /The PR opens ready when the request asked for a ready PR in words, or when the run assumed no decision\./);
  assert.match(h, /It opens as a draft otherwise/);
  assert.match(h, /The push and the PR, draft included, run only while the proof bars hold \(§4\)/);
  assert.doesNotMatch(h, /before the owner has read an assumed decision or a `probable` AC/);
  assert.doesNotMatch(h, /runs the push and the draft PR/);
  // Review 1 of plan 051: the host files and the ship sheets still said "always a draft", so the decision never ran.
  const hostTexts = fs.readdirSync(path.join(CORE, 'playbooks', '_shared')).filter((f) => /^host-.+\.md$/.test(f)).map((f) => read('playbooks', '_shared', f));
  assert.ok(hostTexts.length >= 2);
  for (const t of hostTexts) assert.doesNotMatch(t, /always under hyper mode/);
  assert.ok(hostTexts.some((t) => /"draft": true` when `shared\/hyper\.md` §3 says/.test(t)), 'a host file that sets the draft flag says it follows hyper.md §3');
  assert.doesNotMatch(skill('bug-resolution'), /push and draft PR of hyper mode/);
  assert.doesNotMatch(h, /open question c/);
  // Plan 078: pr-feedback cites hyper.md §5, where its replies wait, instead of restating it.
  assert.match(skill('pr-feedback'), /`--hyper`, `shared\/hyper\.md` §2 and §5/);
  assert.match(h, /\*\*pr-feedback\*\*:[^\n]*Steps 3 to 5[^\n]*wait/);
});

// Plan 056 (owner's O1): when the run cannot follow the ticket, it stops and asks, also under hyper (plan 099: G-REPRO and the fidelity judge are gone).
test('hyper stops on a fidelity gap or an option that leaves a quoted AC unmet', T, () => {
  const stops = hyper().split('## 4. What still stops')[1].split('\n## ')[0];
  for (const s of [/a fidelity gap/, /leaves a quoted `AC` unmet/]) assert.match(stops, s);
});

// Review of plan 056: an AC proved only by proxy, or an open design difference, shipped in a hyper draft PR. One stop in §4
// holds for every ship gate (plan 099: the proof bars are R-PROOF-01's, with no tool refusing the push).
test('hyper: the ship gate stops while an AC is not confirmed at the shipping SHA or a design difference is open', T, () => {
  const stops = hyper().split('## 4. What still stops')[1].split('\n## ')[0];
  const bar = stops.split('\n').find((l) => /\*\*Proof bars not met\*\*/.test(l)) ?? '';
  assert.match(bar, /not confirmed at the shipping SHA/);
  assert.match(bar, /a Critical open/);
  assert.match(bar, /a design difference no owner answer accepts/);
  assert.match(bar, /draft included/);
});
