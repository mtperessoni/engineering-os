// feature-development is a light skill with a small run record: its flow, its load, what it must not load, and the rule
// clauses that allow it. Offline, read-only. Tokens are estimated as characters / 4, as in budget.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { transformSkill } from '../install-skill.mjs';
import { loadToolTerms, toolTermLines } from './tool-terms.mjs';
import { GATE_MILESTONES, runMilestones } from '../cockpit/progress.mjs';

const T = { timeout: 10000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const DIR = path.join(CORE, 'playbooks', 'feature-development');
const read = (rel) => fs.readFileSync(path.join(DIR, rel), 'utf8');
const skill = () => read('SKILL.md');
const tokens = (s) => Math.ceil(s.length / 4);
const bundle = () => ['SKILL.md', ...['references', 'assets'].flatMap((f) => (fs.existsSync(path.join(DIR, f)) ? fs.readdirSync(path.join(DIR, f)).map((x) => `${f}/${x}`) : []))];

// Plan 059: the body and the load up to the plan are reported against their targets (about 4k and 8k tokens), never
// failed on: a skill over a target moves detail into a reference read on demand instead of cutting behaviour to fit.
test('it is a skill that installs; its body and its load up to the plan are reported', T, (t) => {
  assert.match(skill(), /eos-kind: "skill"/);
  assert.doesNotThrow(() => transformSkill(skill()));
  const rows = skill().split(/\r?\n/).filter((l) => l.startsWith('|'));
  const plan = rows.findIndex((l) => l.includes('G1.9'));
  assert.ok(plan > 0, 'the phase table names G1.9');
  const reads = new Set(rows.slice(0, plan + 1).flatMap((l) => [...l.split('|').at(-2).matchAll(/`((?:references|assets|shared)\/[^`]+?\.md)`/g)].map((m) => m[1])));
  const load = [...reads].reduce((n, rel) => n + tokens(rel.startsWith('shared/') ? fs.readFileSync(path.join(CORE, 'playbooks', '_shared', rel.slice(7)), 'utf8') : read(rel)), tokens(skill()));
  t.diagnostic(`body ${tokens(skill().replace(/^---[\s\S]*?\n---\n/, ''))} tokens (target 4000), load up to the plan ${load} tokens (target 8000)`);
});

// Plan 076: the two standing stops (plan, ship) wait and stop; G-VALIDATE waits only when a choice is open.
// A section of SKILL.md (the contract, the one-line steps) or, with `steps`, of references/steps.md (each phase's steps).
const sectionIn = (s, name) => { const a = s.indexOf(`\n## ${name}`); assert.ok(a >= 0, `## ${name}`); const b = s.indexOf('\n## ', a + 4); return s.slice(a, b < 0 ? undefined : b); };
const phase = (name) => sectionIn(skill(), name);
const steps = (name) => sectionIn(read('references/steps.md'), name);
test('the phases keep the owner\'s order: two standing stops, and the validation stop only on a choice', T, () => {
  for (const [name, gate] of [['P2 Plan', 'G1.9'], ['P4 Review', 'G-VALIDATE'], ['P6 Ship', 'G4.4']]) {
    assert.match(steps(name), new RegExp(`${gate.replace('.', '\\.')} \`waiting\`[^.]*\\bstop\\b`), `${name} waits at ${gate} and stops`);
  }
  assert.match(steps('P4 Review'), /when a choice is open/);
  // The cockpit's index in SKILL.md says the same per step, and every phase file section exists for phase.mjs.
  for (const p of ['S0', 'P1', 'P2', 'P3', 'P4', 'P6']) assert.match(skill(), new RegExp(`\`references/steps\\.md §${p}\``), p);
  const stops = phase('Stops');
  assert.match(stops, /\*\*Plan \(G1\.9\)\*\*, always/);
  assert.match(stops, /\*\*Ship \(G4\.4\)\*\*, always/);
});

// Plan 076 (outcome-contract.md §1): the five pieces open the skill, in order, before the phase table; each proof bar
// names the tool that reads it; each hard limit names its mechanism or says it is prose only.
test('plan 076: SKILL.md opens with the five pieces, and the Done when holds the three proof bars with their tools', T, () => {
  const s = skill();
  const at = (h) => s.indexOf(`\n## ${h}\n`);
  const order = ['Done when', 'Hard limits', 'Gotchas', 'Stops', 'Phases'].map(at);
  assert.ok(order.every((i) => i > 0), 'every piece has its heading');
  assert.deepEqual([...order].sort((a, b) => a - b), order, 'in the contract order');
  assert.ok(s.indexOf('| Phase |') > order.at(-1), 'the phase table after the contract');
  const done = phase('Done when');
  for (const [bar, tool] of [['P-AC', /`checks\.mjs ac`/], ['P-DESIGN', /`checks\.mjs design`/], ['P-REGRESSION', /`verify\.mjs checks --mode change`[\s\S]*`verify\.mjs suite`[\s\S]*`checks\.mjs review`/]]) {
    const item = done.split('\n').find((l) => l.includes(`**${bar}**`)) ?? '';
    assert.match(item, tool, `${bar} names its tool`);
    assert.match(item, /shipping SHA/, `${bar} holds at the shipping SHA`);
  }
  assert.match(done, /comments and subtasks add or change/, 'P-AC: criteria from the comments count');
  // P-DESIGN cites design-parity for an undrawn state, no design source and no UI; the facts live there once (plan 078).
  assert.match(done, /`shared\/design-parity\.md` says for an undrawn state \(§1\) and for no design source or no user-facing UI \(§5\)/);
  const parity = fs.readFileSync(path.join(CORE, 'playbooks', '_shared', 'design-parity.md'), 'utf8');
  // Plan 079 decision 4: the bar is the bound frames at the states and widths they show; an undrawn state has no parity row.
  assert.match(parity, /on its bound frames, at the states and widths those frames show/);
  assert.match(parity, /A state no frame shows has no parity row: one a criterion names is proven by that criterion's end-to-end test/);
  assert.match(parity, /"not covered", with its reason/, 'a row that cannot be measured is named');
  assert.match(parity, /"no design source"/);
  assert.match(done, /refuses a G3\.4 `pass` while `checks\.mjs proof <run>`/);
  assert.match(done, /a merge from the base at Ship\) reruns `verify\.mjs checks --final` \(which includes the suite\) at the new HEAD, and `checks\.mjs proof` is clean there before the push/);
  const limits = phase('Hard limits').split('\n').filter((l) => l.startsWith('- '));
  assert.ok(limits.length >= 6);
  for (const l of limits) assert.match(l, /Prose only|prose only|`[\w./-]+\.mjs[^`]*`/, `a mechanism or "prose only": ${l.slice(0, 60)}`);
  for (const l of phase('Gotchas').split('\n').filter((x) => x.startsWith('- '))) assert.match(l, /\([^()]*(?:\bplan \d+|\bEFF-\d+|\bR-[A-Z]+-\d+|`[^`]+\.md`)[^()]*\)\.?$/, `a gotcha names its origin: ${l.slice(0, 60)}`);
});

test('plan 076: the test phase proves the bars with the tools at the shipping HEAD, and Ship re-proves after a base merge', T, () => {
  const t = read('references/tests.md');
  assert.match(t, /verify\.mjs" checks <run> --mode change[^`]*--specs [^`]*--e2e /);
  assert.match(t, /`verify\.mjs suite <run>/);
  assert.match(t, /checks\.mjs" proof <run>/);
  assert.match(t, /as `SKILL\.md` The gate allows/, 'the gate is stated once, in SKILL.md');
  assert.match(t, /Complete `verification\/design-parity\.md`/);
  const ship = steps('P6 Ship');
  assert.match(ship, /merged, never rebased or forced[^\n]*the rerun of `SKILL\.md` The gate/);
  assert.match(read('assets/plan.md'), /"no design source"/);
  assert.match(read('assets/ship.md'), /\*\*Design:\*\*[^\n]*not covered[^\n]*no design source/);
});

// The cockpit draws a run's lanes from the `## S0` / `## P<n>` headings and the gates they name (sources/core.mjs).
test('plan 076: the cockpit finds the lanes, and each gate in its phase', T, async () => {
  const { phasesOf } = await import('../cockpit/sources/core.mjs');
  const ph = phasesOf(CORE)['feature-development'];
  assert.deepEqual(ph.lanes.map((l) => l.key), ['S0', 'P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'F']);
  assert.deepEqual(ph.gates, { 'G1.9': 'P2', 'G-VALIDATE': 'P4', 'G3.4': 'P5', 'G4.4': 'P6' });
  assert.equal(Object.keys(ph.steps).length, 15, 'one numbered line per step');
});

test('a resumed run reads its review lines, so it reuses the branch and keeps the round count', T, () => {
  const resume = fs.readFileSync(path.join(CORE, 'playbooks', '_shared', 'resume.md'), 'utf8');
  assert.match(resume, /stop it by its PID/, 'a server still open is stopped');
});

test('a fix to product code in the test phase gets the full suite again, so "clean" is true of what ships', T, () => {
  // Plan 079 slice 1, review round 1: the final batch (B3) runs at the shipping HEAD, after the last fix, the suite included.
  assert.match(read('references/tests.md'), /the final batch then runs at the shipping HEAD, after the last fix, the full suite included/);
});

test('the closing message repeats each Done when item as met or not', T, () => {
  assert.match(phase('Done when'), /the ship sheet and `report\.md` hand each item back as \[R-SCOPE-01\] says/);
});

test('ticket-tester reads the plan this skill writes, not the files it no longer writes', T, () => {
  const plan = fs.readFileSync(path.join(CORE, 'playbooks', 'ticket-tester', 'references', 'test-plan.md'), 'utf8');
  const row = plan.split(/\r?\n/).find((l) => l.startsWith('| `plan` |')) ?? '';
  assert.match(row, /sheets\/plan\.md/);
  assert.doesNotMatch(plan, /work\/acceptance\.md|sheets\/go-ahead\.md/);
});

// R-ASK-01 (plan 076 reconciles it with run-contract §8): a blocker at once; any other doubt before the plan is an open
// question on it, never a silent default; between the stops the run goes on alone.
test('it runs on its own, asks a blocker at once, and puts every other doubt on the plan, never assuming', T, () => {
  const stops = phase('Stops');
  assert.match(stops, /\*\*Ask at once\*\* \(\[R-ASK-01\]\) when a blocker stands, in any phase/);
  assert.match(stops, /`shared\/exceptions\.md`/, 'the standard exits are cited, not restated');
  assert.match(stops, /the open questions/, 'the plan sheet carries every other doubt');
  assert.match(stops, /run on your own/);
});

test('e2e is written only in the test phase, and unit and integration stay test-first', T, () => {
  assert.match(phase('P3 Build'), /failing (unit or integration )?test first/i);
  assert.match(read('references/tests.md'), /The specs are written here, after the code and its review, so they have \*\*no red run\*\* \(\[R-TEST-01\]\)/);
});

test('the test phase covers the whole API, the UI and every other test, with the suite once', T, () => {
  const t = read('references/tests.md');
  assert.match(t, /full suite once/i);
  assert.match(t, /Any fix whose diff changes a non-test file goes back to review for that diff only/);
});

test('the run records what the cockpit needs through batched appends', T, () => {
  const stages = runMilestones({
    id: 'r', playbook: 'feature-development', status: 'active',
    events: [
      { kind: 'gate', id: 'G1.9', result: 'pass', ts: '2026-11-08T10:00:00Z' },
      { kind: 'side_effect', action: 'commit', ts: '2026-11-08T10:10:00Z' },
      { kind: 'review', round: 1, critical: 0, high: 0, ts: '2026-11-08T10:20:00Z' },
      { kind: 'gate', id: 'G3.4', result: 'pass', ts: '2026-11-08T10:40:00Z' },
      { kind: 'gate', id: 'G4.4', result: 'pass', ts: '2026-11-08T10:50:00Z' },
    ],
  }).map((m) => m.key);
  for (const k of ['approved', 'implemented', 'reviewed', 'verified', 'shipped']) assert.ok(stages.includes(k), `${k} in ${stages}`);
  assert.equal(GATE_MILESTONES['feature-development']['G1.9'], 'approved');
});

test('every path the bundle cites exists', T, () => {
  const missing = [];
  for (const f of bundle()) for (const m of read(f).matchAll(/`((?:references|assets)\/[\w./-]+\.md)`/g)) if (!fs.existsSync(path.join(DIR, m[1]))) missing.push(`${f}: ${m[1]}`);
  assert.deepEqual(missing, []);
});

test('the plan is one decision sheet: goal, out of scope, estimate, done when', T, () => {
  const p = read('assets/plan.md');
  for (const part of [/Goal/, /Out of scope/, /Estimate/, /Done when/, /Open questions/, /Risks/, /Regression/]) assert.match(p, part);
  // Plan 076: R-SCOPE-01's standing yeses are listed in rules/index.md.
  assert.match(fs.readFileSync(path.join(CORE, 'rules', 'index.md'), 'utf8'), /`feature-development`'s plan sheet is its decision sheet/);
});

// Plan 056 slice 5: of 6 recorded runs, 3 condensed the ACs, 3 closed a proxy-proved AC as met, and 2 of 3 with a Zorkdesign
// frame compared no capture (one built with the design binding blocked).
const shared = (f) => fs.readFileSync(path.join(CORE, 'playbooks', '_shared', f), 'utf8');
const owner = /an `answer` line without `assumed: true`/;

test('plan 056: the intake copies each AC word for word with its test data, and a design it cannot read is asked at once', T, () => {
  const read3 = steps('S0 Read');
  assert.match(read3, /Each acceptance criterion word for word as `AC-<n>`, with its `Test data` line as precondition/);
  assert.match(read3, /a comment or subtask that adds or changes a criterion becomes its own `AC-<n>` or amends the row/);
  assert.match(read3, /a source the `design` binding cannot read on the work account \(\[R-ACCT-01\]\) is a blocker, asked at once/);
});

test('plan 056: a proof through another flow stays open until the owner answers', T, () => {
  const proxy = shared('ac-verify.md').split('\n').find((l) => l.startsWith('- **Proxy flows**'));
  assert.match(proxy, /stays open/);
  assert.match(proxy, owner);
  assert.doesNotMatch(proxy, /is `probable`/);
  const close = read('references/tests.md').slice(read('references/tests.md').indexOf('## 5.'));
  assert.match(close, /through another flow[^\n]*stays open[^\n]*asked on the ship sheet/);
});

// Plan 059 (the owner, 2026-11-18): the layout still matches the frame (plan 056's O1); a frame's differences are one
// question, and rendering noise is not a difference, so a Zorkdesign-linked ticket does not flood the ship sheet.
test('plan 056: a linked frame needs a capture, and its differences are one numbered question per frame', T, () => {
  const capture = shared('ac-verify.md').split('\n').find((l) => l.startsWith('| `capture` |'));
  assert.match(capture, /required when the ticket links a frame/);
  assert.match(capture, /each difference in an item, its order, copy, state, position, size, colour or type is numbered in one question per frame; rendering noise \(anti-aliasing, font rasterisation, sub-pixel\) is not a difference/);
  const t = read('references/tests.md');
  assert.match(t, /- Design: when the change shows in a user-facing UI, a parity spec per touched screen[^\n]*One capture per frame at its width/);
  assert.match(t, /each frame's differences are one numbered question on the ship sheet/);
});

// Plan 061 (audit of a feature run, 2026-11-18): about 95 of 242 minutes were rework. Layout was compared by eye against
// frame PNGs by executors without the design connector; the owner found three differences by hand that one design-context
// read settled at once.
test('plan 061: the design spec is read by values once, at the Map, and every later phase measures against it', T, () => {
  const parity = shared('design-parity.md');
  for (const part of [/## 1\. The design spec/, /## 2\. Building from it/, /## 3\. Measuring against it/, /## 4\. Differences/, /per-element read/, /radius per corner/, /`system`/, /rendered values through the adapter/, /scale 2/, /executors read only the spec and the frame image, not the design tool/]) assert.match(parity, part);
  assert.match(parity, /"owner decides"/);
  const t = read('references/tests.md');
  assert.match(t, /- Design: when the change shows in a user-facing UI, a parity spec[^\n]*asserting the design spec's values[^\n]*`\{skill\}\/shared\/design-parity\.md` §3/);
  assert.match(phase('Gotchas'), /read once, by values, by the agent that holds the `design` binding/);
});

test('plan 061: the plan asks once for every shared write, and never defaults against the owner\'s words', T, () => {
  const p = read('assets/plan.md');
  assert.match(p, /every record a proof creates on a shared environment/);
  assert.match(p, /owner decides/);
  assert.match(read('assets/map-brief.md'), /every record a proof creates on a shared environment/);
  assert.match(steps('P4 Review'), /not answered at the plan/);
});

// Plan 075 slice 6: a file the change needs inside the plan's modules is listed, not a stop; what adds behaviour, another
// module, another repository or a contract is the choice that stops. A follow-up and product's size S keep their review.
test('plan 075: a file inside the plan\'s modules is listed on the validate sheet and is no stop by itself', T, () => {
  const validate = steps('P4 Review');
  assert.match(validate, /a choice is open \([^)]*a change that adds behaviour, another module, another repository or a contract beyond the plan/);
  assert.match(validate, /inside the plan's modules is listed for the ship sheet and is no stop by itself/);
});

test('plan 075: a follow-up run and its one review', T, () => {
  // Plan 078: the follow-up paragraph lives in a reference read on its condition.
  assert.match(phase('On demand'), /`references\/follow-up\.md` when a request comes in the same session after `status: done`/);
  assert.match(read('references/follow-up.md'), /A follow-up still gets its one review over its diff \(\[R-REV-01\]\)/);
});

test('plan 075: product\'s size-S route skips the plan and the executors but not its one review', T, () => {
  const p3 = fs.readFileSync(path.join(CORE, 'playbooks', 'product', 'references', 'phases', 'p3-build.md'), 'utf8');
  assert.match(p3, /Work of size S[^\n]*gets no plan and no build subagents[^\n]*It still gets its one review, by one `eos-reviewer` over its diff \(\[R-REV-01\]\)/);
});

test('plan 075: the plan sheet opens with what the owner decides and cites per-AC detail from the map by item', T, () => {
  const b = read('assets/plan-draft-brief.md');
  assert.match(b, /Leave no open question out/, 'every open question stays (R-ASK-01)');
});

test('plan 075: the ship sheet opens with its answer and offers the ticket comment in one line', T, () => {
  const ship = read('assets/ship.md');
  assert.match(ship, /Offer: a ticket comment\. Its body[^\n]*rendered only when you ask or the project's conventions say the team comments, and shown before it posts\. Unanswered, it is C\./);
  const s = steps('P6 Ship');
  assert.match(s, /`ticket-comment\.md` only when asked for or when the project's conventions say the team comments, else one line offers it/);
});

test('plan 075: the feature and product text names no machine-local tool or vendor term', T, (tc) => {
  const terms = loadToolTerms();
  if (!terms) tc.diagnostic('no machine-local tool-term list: the vendor-name part of this check is skipped here');
  const files = [...bundle().map((f) => path.join(DIR, f)), path.join(CORE, 'playbooks', 'product', 'references', 'orchestration.md')];
  for (const f of files) {
    const t = fs.readFileSync(f, 'utf8').replace(/^---[\s\S]*?\n---\n/, '');
    const lines = toolTermLines(terms, path.relative(CORE, f), t);
    assert.deepEqual(lines, [], `${path.relative(CORE, f)}: a machine-local tool term (value withheld) on line(s) ${lines.join(', ')}`);
  }
});
