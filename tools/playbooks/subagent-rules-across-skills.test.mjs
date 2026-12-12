// The subagent and e2e rules learned in bug-resolution, in every other playbook that has the same flow: the type each
// dispatch names, the exception when that type lacks what the step needs, the hand-over at a ceiling, and a return cut
// short. Offline, read-only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const T = { timeout: 10000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const read = (...p) => fs.readFileSync(path.join(CORE, 'playbooks', ...p), 'utf8');
const feature = (...p) => read('feature-development', ...p);
const tester = (...p) => read('ticket-tester', ...p);
const review = (...p) => read('pr-review', ...p);

// Plan 066: the loop limits moved with their wording and values from the e2e brief of tests.md into the QA layer every
// caller dispatches; the return contract sits in the QA brief.
test('feature-development: the QA layer carries the loop limits, not only the type', T, () => {
  const brief = read('_shared', 'qa.md');
  assert.match(brief, /headless is how the browser runs, never a reason to skip/i);
});

test('feature-development: map and review name their types, with the design connector as the map\'s exception', T, () => {
  const s = feature('SKILL.md');
  assert.match(s, /round cap of `shared\/review-brief\.md` §1 \(`checks\.mjs review`\)/);
  assert.match(read('_shared', 'review-brief.md'), /of type `eos-reviewer`, over the combined diff/, 'the reviewer type is named once, in review-brief §1');
});

test('ticket-tester: a spec explores first, and proofs keep the stricter rerun', T, () => {
  const c = tester('references', 'checks-and-proofs.md');
  // Plan 073 slice 4b: the rule lives in R-TEST-05, which the file cites.
  assert.match(c, /\*\*Explore first\*\*[^\n]*\(\[R-TEST-05\]/);
  // Plan 076: R-TEST-05's full text moved to browser-testing.md, beside its method.
  assert.match(read('_shared', 'browser-testing.md'), /\*\*The rule in full\*\*[^\n]*headless[^\n]*The agent always starts with the tool/);
});

// Plan 078: a guard, not a sentence: the fresh refuter is the read-only reviewer type, and the parallel reader's brief forbids edits.
test('pr-review: the refuter is the read-only reviewer type; the reader brief forbids repository edits', T, () => {
  assert.match(review('references', 'phases', 'p1-p3-find-refute.md'), /refuter[^\n]*`eos-reviewer`/);
  assert.match(review('assets', 'reader-brief.md'), /Do not edit any tracked file/);
});

test('each skill says which version holds these rules', T, () => {
  assert.match(feature('SKILL.md'), /eos-version: "0\.10\.0"/);
  assert.match(tester('SKILL.md'), /eos-version: "0\.13\.0"/);
});

test('every browser runs headless unless the owner asks to watch: in the rule and in each brief that drives one', T, () => {
  const ops = fs.readFileSync(path.join(CORE, 'rules', 'core.md'), 'utf8').split('\n').find((l) => l.startsWith('R-OPS-03:'));
  assert.match(ops, /headless unless the owner asks to watch/i);
  assert.match(ops, /headed mode, a UI mode, a debugger or a pause call/);
  assert.doesNotMatch(read('_shared', 'ac-verify.md'), /may be headed/i, 'no playbook lets a first run open a window');
  assert.match(read('_shared', 'ac-verify.md'), /\*\*Browser runs\*\* follow \[R-OPS-03\], a new spec's first run included/);
  const briefs = [
    ['bug-resolution', 'investigate-brief.md'],
    ['bug-resolution', 'fix-brief.md'],
    ['feature-development', 'build-brief.md'],
    ['ticket-tester', 'prove-brief.md'],
    ['ticket-tester', 'fix-brief.md'],
    ['ticket-tester', 'fix-b-brief.md'],
  ];
  for (const [skill, brief] of briefs) {
    // Plan 077 slice 6: a brief that points to shared/brief-common.md takes the headless rule from it (the file the subagent reads first).
    const text = read(skill, 'assets', brief);
    const rule = /shared\/brief-common\.md/.test(text) ? read('_shared', 'brief-common.md') : text;
    assert.match(rule, /every browser headless[^;]*\[R-OPS-03\]/i, `${skill}/assets/${brief}`);
  }
  assert.match(read('_shared', 'qa.md'), /on top of the `shared\/brief-common\.md` Never block/);
});

// Owner request 2026-12-12: per-ticket spec configs defaulted to a window; the rule names the config, and every skill that
// drives a browser carries it as a hard limit.
test('every skill that drives a browser says its spec config is headless outright, and the shared method and brief say how', T, () => {
  assert.match(fs.readFileSync(path.join(CORE, 'rules', 'core.md'), 'utf8'), /runner config you write or copy sets `headless: true` outright, never a variable that defaults to a window/);
  for (const skill of ['bug-resolution', 'feature-development', 'ticket-tester', 'pr-feedback', 'product']) {
    assert.match(read(skill, 'SKILL.md'), /runs? headless, [^\n]*`headless: true` outright[^\n]*\[R-OPS-03\], `shared\/browser-testing\.md` §3\); a window only/, skill);
  }
  assert.match(read('e2e-kit', 'SKILL.md'), /Runs are headless \(\[R-OPS-03\]\)[^\n]*never a variable or a "first run headed" step/);
  assert.match(read('_shared', 'browser-testing.md'), /Config: the runner config you write or copy sets `headless: true` outright[^\n]*A run adds no `--headed`, `--ui` or `--debug`/);
  assert.match(read('_shared', 'brief-common.md'), /A runner config you write or copy sets `headless: true` outright[^\n]*\[R-OPS-03\]/);
});

// Plan 074 slice 1: runs queue only on a single-holder resource; widths are project-overridable defaults.
test('several runs go side by side and queue only for a single-holder resource', T, () => {
  const c = read('_shared', 'run-setup.md'); // contract §1a moved to run-setup.md (plan 085 S2a)
  // Review 1/1: local stacks, builds and suites still never overlap across the session's runs.
  assert.match(c, /a local stack, a local build and a full suite never overlap the way `shared\/workspace\.md` §3 item 6 forbids, two local stacks never bind one port, and at most two local stacks run at once unless the environment map names another number/);
  assert.match(read('_shared', 'workspace.md'), /while a full suite of any run of the session is running/);
});

// Plan 074 slice 2: QA reuses an earlier base result only in the safe direction; stability N and the judge keep their bar.
test('QA reuses an earlier base result only where it cannot hide a cause, and Core names no repository fact', T, () => {
  assert.match(read('_shared', 'ac-verify.md'), /passes once, in the final batch at HEAD/);
  assert.match(read('bug-resolution', 'references', 'reproduction.md'), /N = max\(3, the k of the reproduction\)/);
  const q = read('_shared', 'qa.md');
  assert.match(q, /reuses that result as `shared\/ac-verify\.md` §3 says an earlier result stands/);
  assert.match(read('_shared', 'ac-verify.md'), /only a result that counts the failure as caused by the change stands/);
  const w = read('_shared', 'workspace.md');
  assert.doesNotMatch(w, /single sign-on|\bSSO\b|\bport \d{2,5}\b/i, 'a repository fact lives in its environment map, not in Core');
  // A named login provider as the example of the one allowed origin was such a fact (plan 074): the shape is "a/an/the <Name> login".
  const PROVIDER = /\b(?:an?|the) [A-Z][\w.-]* (?:login|sign-in)\b/;
  assert.match('the one an Acme login allows', PROVIDER, 'the pattern catches the old sentence shape');
  assert.doesNotMatch(w, PROVIDER, 'no login provider is named as an example');
});

// Plan 074 slice 3: machine and product facts come from the project's maps; CI and equivalent records are reused.
test('install check, wait bound and viewports come from the maps, and CI or equivalent records skip reruns', T, () => {
  assert.match(read('_shared', 'ac-verify.md'), /passes once, in the final batch at HEAD/);
  assert.match(read('feature-development', 'references', 'tests.md'), /unless a green CI status of this exact commit ran that suite/);
  // Review 2: a base tree stays per run (a shared one would take two builds), and a reused base result can only mark a failure introduced.
  assert.doesNotMatch(read('_shared', 'workspace.md'), /may share one detached tree/);
  const c = read('ticket-tester', 'references', 'checks-and-proofs.md');
  assert.match(c, /the subject's CI ran the test and failed it, and a green CI status of the base commit ran it too/);
  assert.match(c, /an earlier run's result for the test stands as `shared\/ac-verify\.md` §3 says; at another base only a pass stands, which can only make the failure `introduced`/);
});

// 2026-12-11 run analysis: the kit's brief reached 2 of about 35 tests agents, two loop rules lived only in the QA layer, and a
// continuation restarted a run its predecessor left in flight. brief-common is the file every executor brief reads first.
// Structure only (outcome-contract §6): the blocks exist, cite the rules where they live, and those rules still exist; the
// wording of each block is free.
test('brief-common: kit first, the loop rules and the in-flight hand-over reach every tests subagent', T, () => {
  const common = read('_shared', 'brief-common.md');
  // a block runs from its bold name at a line start to the next one
  const blocks = {}; let cur = null;
  for (const l of common.split('\n')) { const m = /^\*\*([A-Z][\w ]*)\.\*\*/.exec(l); if (m) cur = m[1]; if (cur) blocks[cur] = `${blocks[cur] ?? ''}${l}\n`; }
  const block = (name) => blocks[name] ?? '';
  assert.match(block('Kit first'), /`shared\/qa\.md` B6/);
  assert.match(block('Test loops'), /`shared\/qa\.md` B4[\s\S]*\*\*Loop guards\*\*[\s\S]*`shared\/ac-verify\.md` §1a/);
  assert.match(block('Ceiling'), /in flight/);
  const qa = read('_shared', 'qa.md');
  assert.match(qa, /^- \*\*B6\. /m);
  assert.match(qa, /^- \*\*B4\. /m);
  assert.match(qa, /^Loop guards /m);
  assert.match(read('_shared', 'ac-verify.md'), /^### 1a\. /m);
  const briefs = ['bug-resolution/assets/investigate-brief.md', 'bug-resolution/assets/fix-brief.md', 'feature-development/assets/build-brief.md', 'ticket-tester/assets/prove-brief.md', '_shared/qa-brief.md'];
  for (const b of briefs) assert.match(read(...b.split('/')), /brief-common\.md/, b);
});
