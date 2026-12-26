// The subagent and e2e rules learned in bug-resolution, in every other playbook that has the same flow: the type each
// dispatch names, the hand-over at a ceiling, and a return cut short. Plan 099: the three delivery playbooks take their
// boundaries and loop brake from shared/delivery-contract.md. Offline, read-only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const T = { timeout: 10000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const read = (...p) => fs.readFileSync(path.join(CORE, 'playbooks', ...p), 'utf8');
const feature = (...p) => read('feature-development', ...p);
const review = (...p) => read('pr-review', ...p);
const agent = (a) => fs.readFileSync(path.join(CORE, 'agents', a), 'utf8');
const rule = (id) => fs.readFileSync(path.join(CORE, 'rules', 'core.md'), 'utf8').split('\n').find((l) => l.startsWith(`${id}:`));

test('feature-development: the review is a fresh reviewer of the reviewer type, named once, in review-brief', T, () => {
  assert.match(feature('SKILL.md'), /a fresh `eos-reviewer` over the combined diff \(`shared\/review-brief\.md`\)/);
  assert.match(read('_shared', 'review-brief.md'), /of type `eos-reviewer`, over the combined diff/, 'the reviewer type is named once, in review-brief §1');
});

// Plan 078: a guard, not a sentence: the fresh refuter is the read-only reviewer type, and the parallel reader's brief forbids edits.
test('pr-review: the refuter is the read-only reviewer type; the reader brief forbids repository edits', T, () => {
  assert.match(review('references', 'finding-and-refuting.md'), /refuter[^\n]*`eos-reviewer`/);
  assert.match(review('assets', 'reader-brief.md'), /Do not edit any tracked file/);
});

test('every browser runs headless unless the owner asks to watch: in the rule, the contract and each writing agent', T, () => {
  const ops = rule('R-OPS-03');
  assert.match(ops, /headless unless the owner asks to watch/i);
  assert.match(ops, /headed mode, a UI mode, a debugger or a pause call/);
  assert.match(read('_shared', 'delivery-contract.md'), /\*\*Headless\*\* \(\[R-OPS-03\]\)/);
  for (const a of ['eos-executor.md', 'eos-investigator.md']) assert.match(agent(a), /headless \(\[R-OPS-03\]\)/, a);
});

// Owner request 2026-12-12 (plan 090): per-ticket spec configs defaulted to a window. The rule names the config once
// (core.md, the limit in browser-testing §2); each skill that drives a browser only cites it: the three delivery playbooks
// through the delivery contract (plan 099), the others under their Hard limits.
test('R-OPS-03 names the runner config once, and each skill that drives a browser cites it', T, () => {
  assert.match(rule('R-OPS-03'), /runner config/);
  for (const skill of ['bug-resolution', 'feature-development', 'ticket-tester']) assert.match(read(skill, 'SKILL.md'), /shared\/delivery-contract\.md/, `${skill}: cites the contract that holds the headless boundary`);
  for (const skill of ['pr-feedback', 'product', 'e2e-kit']) {
    const hard = read(skill, 'SKILL.md').split(/^## Hard limits$/m)[1]?.split(/^## /m)[0] ?? '';
    assert.match(hard, /headless[^\n]*\[R-OPS-03\]/, `${skill}: Hard limits cite R-OPS-03`);
  }
  assert.match(read('_shared', 'browser-testing.md'), /\*\*Headless\*\* \(\[R-OPS-03\]\)[^\n]*runner configs/);
});

// Plan 074 slice 1: runs queue only on a single-holder resource; widths are project-overridable defaults.
test('several runs go side by side and queue only for a single-holder resource', T, () => {
  const w = read('_shared', 'workspace.md');
  assert.match(w, /go side by side and queue only for what one holder can have at a time/);
  assert.match(w, /\*\*Heavy test work\*\* \(a full suite, an e2e run, a local stack, a build\) runs one at a time on the machine/);
  assert.match(read('_shared', 'workspace.md'), /nor a full suite while they run/);
});

// Plan 074 slice 2: Core names no repository fact (a login provider, a port) in the workspace rules.
test('Core names no repository fact in workspace.md', T, () => {
  const w = read('_shared', 'workspace.md');
  assert.doesNotMatch(w, /single sign-on|\bSSO\b|\bport \d{2,5}\b/i, 'a repository fact lives in its environment map, not in Core');
  // A named login provider as the example of the one allowed origin was such a fact (plan 074): the shape is "a/an/the <Name> login".
  const PROVIDER = /\b(?:an?|the) [A-Z][\w.-]* (?:login|sign-in)\b/;
  assert.match('the one an Acme login allows', PROVIDER, 'the pattern catches the old sentence shape');
  assert.doesNotMatch(w, PROVIDER, 'no login provider is named as an example');
});

// Plan 074 slice 3 (review 2): a base tree stays per run (a shared one would take two builds).
test('a base tree is per run', T, () => {
  assert.doesNotMatch(read('_shared', 'workspace.md'), /may share one detached tree/);
});

// 2026-12-11 run analysis: a continuation restarted a run its predecessor left in flight, and a loop rule reached 2 of about 35
// tests agents. The loop brake is the delivery contract's, a flaky pass is no proof, and each writing agent's own file, which the
// harness loads, carries the in-flight hand-over.
test('the loop brake, the flaky rule and the in-flight hand-over each have a live home', T, () => {
  assert.match(read('_shared', 'delivery-contract.md'), /^## 3\. Loop brake/m);
  assert.match(read('_shared', 'workspace.md'), /a pass that failed before at the same state is flaky, never proof/);
  for (const a of ['eos-executor.md', 'eos-investigator.md']) assert.match(agent(a), /in flight/, a);
  assert.match(read('_shared', 'resume.md'), /never over a run it left in flight/);
});
