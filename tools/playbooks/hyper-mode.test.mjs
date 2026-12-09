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

test('every covered playbook names its gates for the mode and points to hyper.md', T, () => {
  for (const pb of covered()) assert.match(skill(pb), /(\*\*Hyper mode\*\*|`--hyper`)[^\n]*`shared\/hyper\.md`/, `${pb} needs its Hyper mode line`);
});

test('hyper.md §5 says what the mode does in each covered playbook, once', T, () => {
  const sec = hyper().split('## 5. Per playbook')[1] ?? '';
  for (const pb of covered()) assert.equal((sec.match(new RegExp(`^- \\*\\*${pb}\\*\\*`, 'gm')) ?? []).length, 1, `${pb} needs one bullet in §5`);
  assert.match(sec, /G-VALIDATE passes unless its sheet holds a Critical or High left/);
  assert.match(sec, /item 4 \(the push to the tested PR's branch[^)]*\)[^\n]*wait/);
});

test('every other playbook says it ignores --hyper', T, () => {
  for (const pb of all().filter((n) => !covered().includes(n))) assert.match(skill(pb), /ignores `--hyper`/, `${pb} needs the ignore line`);
});

test('start-work under --hyper shows no menu, takes the recommended option and hands the flag on', T, () => {
  assert.match(skill('start-work'), /`--hyper`[^\n]*no menu[^\n]*option 1[^\n]*flag/);
});

test('"modo autônomo" is an alias of --hyper, and the pilot file is gone', T, () => {
  assert.match(hyper(), /"modo autônomo"/);
  assert.ok(!fs.existsSync(path.join(PLAYBOOKS, 'bug-resolution', 'references', 'autonomous.md')));
  for (const pb of all()) assert.doesNotMatch(skill(pb), /references\/autonomous\.md/, pb);
  assert.doesNotMatch(read('playbooks', '_shared', 'sheets.md'), /\*\*Autonomous mode\*\*/);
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
  for (const pb of ['bug-resolution', 'feature-development']) assert.doesNotMatch(read('playbooks', pb, 'assets', 'ship.md'), /draft PR/, pb);
  assert.doesNotMatch(skill('bug-resolution'), /push and draft PR of hyper mode/);
  assert.doesNotMatch(h, /open question c/);
  assert.match(skill('pr-feedback'), /steps 3 to 5 under `--hyper`[^\n]*replies wait/);
});

// Plan 056 (owner's O1): when the run cannot follow the ticket, it stops and asks, also under hyper.
test('hyper never passes G-REPRO, and stops on a fidelity gap, a judge fail or an option that leaves a quoted AC unmet', T, () => {
  const h = hyper();
  const bug = h.split('## 5. Per playbook')[1].split('- **feature-development**')[0];
  assert.match(bug, /G-REPRO stops/);
  assert.doesNotMatch(bug, /G-REPRO passes/);
  const stops = h.split('## 4. What still stops')[1].split('\n## ')[0];
  for (const s of [/a fidelity gap/, /a fidelity judge line `not performed` or `unclear`/, /leaves a quoted `AC` unmet/]) assert.match(stops, s);
  const p3 = read('playbooks', 'bug-resolution', 'references', 'phases', 'p3-go-ahead.md');
  assert.doesNotMatch(p3, /a cause that is only probable \(the static path or a circular reproduction\)[^.]*take the recommended option/);
  assert.match(p3, /an option that leaves a quoted `AC` unmet/);
});

test('ADR-0014 says ADR-0015 replaced its mode', T, () => {
  assert.match(read('docs', 'decisions', 'ADR-0014-autonomous-bug-runs.md'), /\*\*Status:\*\*[^\n]*superseded by \[ADR-0015\]/);
});

// Review of plan 056: an AC proved only by proxy, or an open design difference, shipped in a hyper draft PR. Plan 076
// (F-47): bug-resolution's G5 had no such stop. One stop in §4 holds for every ship gate, and `checks.mjs outward`
// refuses the push and the PR while it holds (tools/run-state/hyper-ship.test.mjs).
test('hyper: every ship gate stops while an AC row is not confirmed at the shipping SHA or a design row is open or missing', T, () => {
  const stops = hyper().split('## 4. What still stops')[1].split('\n## ')[0];
  const bar = stops.split('\n').find((l) => /\*\*Proof bars not met\*\*/.test(l)) ?? '';
  assert.match(bar, /not `confirmed` at the shipping SHA/);
  assert.match(bar, /a design row open, or a deviation no owner answer accepts/);
  assert.match(bar, /a design source linked with no design row/);
  assert.match(bar, /draft included/);
  assert.match(bar, /`checks\.mjs outward` refuses them/);
  for (const gate of [/G5 runs the push and the PR/, /G4\.4 runs the push and the PR/]) {
    const l = hyper().split('\n').find((x) => gate.test(x)) ?? '';
    assert.match(l, /stops while a proof bar is not met \(§4\)/, String(gate));
  }
  const fd = hyper().split('\n').find((l) => /G4\.4/.test(l)) ?? '';
  assert.match(fd, /an AC row proved only by proxy or a design difference open/);
});

// Plan 075 (owner's O1): a high-risk default the maps recommend is assumed and shown; a credential, an access or an
// item the maps cannot answer still stops, and the pre-flight step agrees.
test('hyper: G-PRE assumes a map-recommended high-risk default and shows it, while a credential, an access or an unanswered item still stops', T, () => {
  const line = hyper().split('\n').find((l) => /G-PRE is the pre-flight/.test(l)) ?? '';
  assert.match(line, /high-risk default[^.]*recommended value from the project's maps is assumed[^.]*shown with its source on the G1 fidelity question/);
  assert.match(line, /; a credential, an access, or an item the maps cannot answer still stops/);
  assert.doesNotMatch(line, /also asks the high-risk defaults/);
  const p1 = read('playbooks', 'bug-resolution', 'references', 'phases', 'p1-reproduce.md');
  assert.match(p1, /in hyper mode, each high-risk `default` the maps give no recommended value for; at most 5/);
  assert.doesNotMatch(p1, /every high-risk `default` too/);
});
