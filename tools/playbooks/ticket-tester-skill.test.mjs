// Tests for playbooks/ticket-tester and the run rules it shares (plan 034): the index keeps every step, the noisy work
// leaves the main thread through briefs that keep the ledger in one writer, and the cost rules stay written. Offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const T = { timeout: 5000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const SKILL = path.join(CORE, 'playbooks', 'ticket-tester');
const read = (...p) => fs.readFileSync(path.join(...p), 'utf8');
const phaseFiles = () => fs.readdirSync(path.join(SKILL, 'references', 'phases')).map((f) => read(SKILL, 'references', 'phases', f));

test('every step from 0 to 31 is written once, in a phase file', T, () => {
  const steps = phaseFiles().flatMap((t) => [...t.matchAll(/^(\d+)\. \*\*/gm)].map((m) => Number(m[1])));
  assert.deepEqual([...steps].sort((a, b) => a - b), Array.from({ length: 32 }, (_, i) => i));
});

test('SKILL.md is an index: it names each step and holds none of their text', T, () => {
  const skill = read(SKILL, 'SKILL.md');
  assert.match(skill, /\|\s*Read on entry\s*\|/);
  assert.equal([...skill.matchAll(/^\d+\. \*\*/gm)].length, 0);
});

for (const brief of ['plan-brief.md', 'prove-brief.md', 'fix-brief.md']) {
  test(`${brief} is a whole brief and leaves the ledger to the main thread`, T, () => {
    const text = read(SKILL, 'assets', brief);
    for (const part of [/\*\*Goal\.\*\*/, /\*\*Read\*\* \(at most 5 paths\)/, /\*\*Acceptance items\.\*\*/, /\*\*Never\.\*\*/, /\*\*Done when\*\*/, /\*\*Return\*\*.*at most 15 lines/]) assert.match(text, part);
    // plan 073: a process that outlives its command is the one line a subagent appends itself (run contract §4)
    assert.match(text, /Write `ledger\.jsonl` \(but for your `process` lines, run contract §4\) or `state\.yaml`/);
    assert.match(text, /ask the owner/);
  });
}

test('the plan, the proof and the fix run in subagents, and the rule allows it', T, () => {
  const all = phaseFiles().join('\n');
  for (const brief of ['assets/plan-brief.md', 'assets/prove-brief.md', 'assets/fix-brief.md']) assert.ok(all.includes(brief), brief);
  const rule = read(CORE, 'rules', 'delivery.md').split(/\r?\n/).find((l) => l.startsWith('R-AGT-01:'));
  assert.match(rule, /one subagent at a time/);
});

test('the proof asks for less machine time and proves the same rows', T, () => {
  const proofs = read(SKILL, 'references', 'checks-and-proofs.md');
  assert.match(proofs, /base runs come last, once the subject's runs of steps 17 and 18 and the captures of step 20 are done/i, 'the subject stack is not gone while a later step needs it');
  assert.match(proofs, /N of N/, 'the repeated proof of a written spec stays');
  assert.match(proofs, /whole repository when the diff touches root configuration/, 'a scoped check cannot pass a root config change unseen');
  const fix = read(SKILL, 'references', 'fix-to-green.md');
  assert.match(fix, /in a new detached tree at the fix HEAD/, 'a tree stays at the anchor, so a regression never reads as pre-existing');
  assert.match(fix, /A fix is green only when the whole ticket is re-proved/, 'the guard after a fix stays');
});

test('a re-test keeps the proof at the anchor and the baseline it compares against', T, () => {
  assert.match(read(SKILL, 'references', 'fix-to-green.md'), /evidence\/fix\/round-<n>\/green\.md/);
  assert.match(read(SKILL, 'assets', 'prove-brief.md'), /evidence\/fix\/round-<n>\//);
});

test('after a fix the verdict and G-GREEN read the checks at the fix HEAD, so a red check never reads as PASS', T, () => {
  const fix = read(SKILL, 'references', 'fix-to-green.md');
  assert.match(fix, /evidence\/fix\/round-<n>\/checks\.md/);
  assert.match(fix, /G-GREEN · evidence · pass:[^\n]*build, lint and typecheck green or each failure in the baseline/);
  assert.match(read(SKILL, 'references', 'phases', 'p5-verdict.md'), /evidence\/fix\/round-<n>\/checks\.md/);
  assert.match(read(SKILL, 'assets', 'prove-brief.md'), /evidence\/fix\/round-<n>\/green\.md/);
});

test('a failure in the re-test keeps its class, so an introduced failure left open still reads FAIL', T, () => {
  const fix = read(SKILL, 'references', 'fix-to-green.md');
  assert.match(fix, /Every failure row[^\n]*carries a class[^\n]*copied from `evidence\/checks\.md`/);
  assert.match(fix, /A baseline `flaky` row stays listed/);
  assert.match(fix, /each failure of that run gets a row in `evidence\/checks\.md`/, 'a local-only failure has a class to copy');
  assert.match(read(SKILL, 'references', 'checks-and-proofs.md'), /one row per failure of any check/, 'a lint or typecheck failure has a class to copy');
  assert.match(read(SKILL, 'assets', 'prove-brief.md'), /one per failure of any check/);
  const brief = read(SKILL, 'assets', 'prove-brief.md');
  assert.match(brief, /with its class/);
  assert.match(brief, /item 6 replaces item 1/);
  assert.match(brief, /subagents\/\{name\}-lines\.txt/);
  assert.match(brief, /subagents\/\{name\}-report\.md/);
  assert.doesNotMatch(brief, /subagents\/prove-(lines|report|progress)/);
});

test('a fact after a fix cites the gate of the fix HEAD', T, () => {
  for (const file of ['final-sheet.md', 'report.md']) assert.match(read(SKILL, 'assets', file), /after a fix,? E-G-GREEN/i, file);
});

test('the matrix G-AC reads holds the base runs', T, () => {
  assert.match(read(SKILL, 'references', 'phases', 'p2-p4-prove.md'), /Then the base batch[^\n]*rewrite the matrix whole[^\n]*G-AC reads that matrix/);
  assert.match(read(SKILL, 'assets', 'prove-brief.md'), /after the base batch/);
});

// The run contract with its §4d part (plan 076 slice 6: the subagent records live in shared/subagents.md).
const contractText = () => ['run-contract.md', 'subagents.md'].map((f) => read(CORE, 'playbooks', '_shared', f)).join('\n');

test('no ledger line is appended twice, and none is left behind', T, () => {
  const contract = contractText();
  // Plan 056 2b: the append deletes the staging file it appended (no .appended-<k> copy); a refused batch keeps it
  // (ledger.test.mjs proves both in code).
  assert.match(contract, /`--batch @<file>` deletes that file once its lines are in[^\n]*so no line goes in twice/);
  const resume = read(CORE, 'playbooks', '_shared', 'resume.md');
  assert.match(resume, /First append any `subagents\/<name>-lines\.txt` left/);
  assert.match(contract, /--batch @<run>\/subagents\//, 'a batch path resolves against the working directory');
  assert.match(contract, /subagents\/<name>-id\.txt/);
  assert.match(resume, /E-<step>-dev-<n>/);
  const fix = read(SKILL, 'assets', 'fix-brief.md');
  assert.match(fix, /subagents\/fix-r<n>-lines\.txt/);
  assert.match(fix, /subagents\/fix-r<n>-report-a\.md/);
  assert.match(read(SKILL, 'assets', 'plan-brief.md'), /subagents\/plan-progress\.txt/);
  for (const phase of ['p1-plan.md', 'p2-p4-prove.md']) assert.match(read(SKILL, 'references', 'phases', phase), /--batch @<run>\/subagents\//, phase);
});

test('a subagent hands its ledger lines over in a file, so its report stays short and the main thread invents none', T, () => {
  for (const brief of ['plan-brief.md', 'prove-brief.md', 'fix-brief.md']) assert.match(read(SKILL, 'assets', brief), /subagents\/[\w{}<>-]+-lines\.txt/, brief);
  const contract = contractText();
  assert.match(contract, /While a subagent runs/);
  assert.match(contract, /A subagent that is gone/);
});

test('the run contract carries the cost rules every playbook inherits', T, () => {
  const contract = contractText();
  const section = contract.slice(contract.indexOf('### 4b. Run records'));
  for (const part of [/Raw output stays out of the run/, /prints, in the same call, its exit code, counts and at most 20 lines of failures/, /Documents read once/, /Noisy work leaves the main thread/, /A fresh session/]) assert.match(section, part);
  assert.match(read(CORE, 'playbooks', '_shared', 'workspace.md'), /One stack per commit/);
});

test('the lessons of this audit stay written', T, () => {
  const page = read(CORE, 'docs', 'standards', 'playbook-authoring', 'efficiency.md');
  for (const id of ['EFF-21', 'EFF-22', 'EFF-23']) assert.match(page, new RegExp(`\\| ${id} \\|`));
});

// Plan 061: the layout comparison measures against values read from the design tool, as feature-development does.
test('plan 061: the design reference is a spec by values, shared with feature-development', T, () => {
  const p1 = read(SKILL, 'references', 'phases', 'p1-plan.md');
  assert.match(p1.split('\n').find((l) => l.startsWith('11. **Design reference**')) ?? '', /shared\/design-parity\.md` §1/);
  const layout = read(SKILL, 'references', 'layout.md');
  assert.match(layout, /shared\/design-parity\.md` §3/);
  assert.match(layout, /shared\/design-parity\.md` §1 says, the owner's words decide/);
  const prove = read(SKILL, 'references', 'phases', 'p2-p4-prove.md');
  assert.match(prove, /P4 reads the design spec step 11 wrote, never the design tool/);
  assert.doesNotMatch(layout, /the row follows the criterion/);
});

// 2026-11-25 audit of four ticket-tester runs: each ran as one Opus subagent holding the whole playbook, re-proved
// specs the dev run had already made stable, and spent most of its time on a mobile viewport the screen did not have.
test('a playbook runs in the main thread; several subjects are a queue there, never a playbook inside a subagent', T, () => {
  const c = read(CORE, 'playbooks', '_shared', 'run-contract.md');
  assert.match(c, /never itself a subagent that runs the whole playbook/);
  assert.match(c, /Several subjects in one request/);
});

test('the dev run of the subject is a source, and its stable specs run once', T, () => {
  const plan = read(SKILL, 'references', 'test-plan.md');
  assert.match(plan, /\| `dev` \|/);
  const proofs = read(SKILL, 'references', 'checks-and-proofs.md');
  assert.match(proofs, /recorded it passing N of N .* §1a counts its runs: once in each runner project[^\n]* where that record holds, N of N where it lacks/);
  assert.match(proofs, /`reused: <dev run> <its evidence ID> <result>, base <same \| equivalent at <commit>>`/);
  assert.match(proofs, /mobile only when the screen is reachable at the mobile viewport/);
  const prove = read(SKILL, 'references', 'phases', 'p2-p4-prove.md');
  assert.doesNotMatch(prove, /in every runner project \(desktop and mobile\)/);
});

// Plan 074 slice 1: an earlier run's red at an equivalent base is reused, and no base stack starts for it.
test('a red at an equivalent base is reused, so a spec with one needs no local base stack', T, () => {
  const proofs = read(SKILL, 'references', 'checks-and-proofs.md');
  assert.match(proofs, /\*\*Equivalent base\*\*: a red-at-base record taken by an earlier run[^\n]*as `shared\/ac-verify\.md` §3 says an earlier result stands/);
  // Plan 075: the equalities (same unchanged file, the commit it ran against, an empty diff of the changed files) are written once, in ac-verify §3.
  assert.match(proofs, /the commit the deployed environment served then/);
  assert.doesNotMatch(proofs, /git diff --no-index|`git diff <that commit> <this run's base>/);
  assert.match(proofs, /A spec the run writes or changes, and one with no such record, runs at a local base stack/);
  assert.match(proofs, /only the specs with no record \*\*Equivalent base\*\* lets the run reuse have base runs; with none, no base stack starts/);
  const prove = read(SKILL, 'references', 'phases', 'p2-p4-prove.md');
  assert.match(prove, /an earlier run's spec, unchanged, reuses its red record instead, as reference §2 \*\*Equivalent base\*\* allows/);
  assert.match(read(SKILL, 'references', 'test-plan.md'), /when the base moved and `shared\/ac-verify\.md` §3 does not let the earlier result stand/);
});

// Plan 074 slice 1: a coverage gap is the owner's choice on the plan sheet, never a new spec by default.
test('a coverage gap is a plan-sheet question, not a finding or a spec by default', T, () => {
  const plan = read(SKILL, 'references', 'test-plan.md');
  assert.match(plan, /\*\*Coverage gaps\*\*/);
  assert.match(plan, /The owner chooses when a dev run of the subject proved the ticket's criteria/);
  assert.match(plan, /With no such dev run, A is taken as a default and listed under Defaults taken, and no question is asked for it/);
  assert.match(plan, /An API row is never a gap/);
  assert.match(plan, /A gap is never a finding by itself/);
  assert.doesNotMatch(plan, /Record as findings \(Medium\): a row no test covers/);
  const p1 = read(SKILL, 'references', 'phases', 'p1-plan.md');
  assert.match(p1, /no coverage gap the owner chooses on/);
  assert.match(read(SKILL, 'assets', 'plan-sheet.md'), /Coverage gaps: \{each row/);
  const prove = read(SKILL, 'references', 'phases', 'p2-p4-prove.md');
  assert.doesNotMatch(prove, /otherwise cite it as support and write the run's own spec/);
});

test('the deep planner names the risk areas the hunt starts from, never a limit on it', T, () => {
  const plan = read(SKILL, 'references', 'test-plan.md');
  assert.match(plan, /\*\*Risk areas\*\*/);
  assert.match(plan, /never limited to them/);
  assert.match(read(SKILL, 'assets', 'prove-brief.md'), /starting from step 9's risk areas/);
});

// Plan 074 slice 2: a deployed row skips flag-off as a default, and QA scope follows a dev hunt on the same code.
test('a deployed row has no flag-off run and no finding for it, and QA scope follows a dev hunt on the same code', T, () => {
  const proofs = read(SKILL, 'references', 'checks-and-proofs.md');
  assert.match(proofs, /`flag-off: not run: deployed environment`, listed under Defaults taken, and it is never a finding/);
  assert.match(proofs, /a flag-off run not run on a local stack \(a deployed row's is a default\)/);
  assert.match(proofs, /A flag a local stack cannot set is `flag-off: not run: <reason>` in the Note, a Low finding/);
  const plan = read(SKILL, 'references', 'test-plan.md');
  assert.match(plan, /\*\*Scope\*\* \(`shared\/qa\.md`\): `affected flows` when a dev run of the subject already ran its QA hunt on the same code/);
  assert.match(plan, /A row that runs on a deployed environment has no flag-off run there/);
  assert.match(read(SKILL, 'assets', 'prove-brief.md'), /QA \*\*Scope\*\* \{affected flows \| open\}/);
  assert.match(read(SKILL, 'assets', 'prove-brief.md'), /The QA hunt ran in the plan's \*\*Scope\*\*/);
  assert.match(read(SKILL, 'assets', 'plan-sheet.md'), /QA hunt: scope \{affected flows \| open\}/);
});
