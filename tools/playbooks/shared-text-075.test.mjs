// Plan 075: the text of playbooks/_shared that short changes read. Each test pins an intent, offline and read-only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { toolTermsOrSkip, toolTermLines, parseToolTerms } from './tool-terms.mjs';

const T = { timeout: 10000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const shared = (name) => fs.readFileSync(path.join(CORE, 'playbooks', '_shared', name), 'utf8');

// Slice 4: no re-proof of a proven criterion; the equalities that let an earlier result stand have one home.
test('QA cites a criterion the matrix already confirms, and its brief carries the already-proven rows', T, () => {
  assert.match(shared('qa.md'), /A criterion the brief lists as already proven[^\n]*cited with its row, never re-proved/);
  assert.match(shared('qa-brief.md'), /\*\*Already proven\*\*: \{the AC-matrix rows confirmed at this HEAD by their method, the served tree included/);
});

test('only ac-verify states the equalities of an earlier result; workspace and qa cite it', T, () => {
  const av = shared('ac-verify.md');
  assert.match(av, /\*\*An earlier result stands\*\*[^\n]*git diff --no-index[^\n]*git diff <that commit> <this base> -- <the changed files>/);
  for (const f of ['workspace.md', 'qa.md']) {
    const t = shared(f);
    assert.match(t, /`shared\/ac-verify\.md` §3/, `${f} cites the equalities`);
    assert.doesNotMatch(t, /git diff --no-index|git diff <that commit>/, `${f} does not restate them`);
  }
  assert.doesNotMatch(shared('qa.md'), /At another base it reuses only/);
  // Across all playbooks the compare-two-files equality appears only there; the kit retro's own untracked-file check is a different question.
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  const holders = walk(path.join(CORE, 'playbooks')).filter((f) => f.endsWith('.md') && /git diff --no-index/.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(path.join(CORE, 'playbooks'), f).split(path.sep).join('/'));
  assert.deepEqual(holders.filter((f) => f !== 'e2e-kit/references/retro.md'), ['_shared/ac-verify.md']);
});

test('knowledge is looked up at the mapping step and again when a check fails unexpectedly', T, () => {
  const k = shared('knowledge.md');
  assert.match(k, /again when a check fails for a reason the run did not expect/);
  assert.doesNotMatch(k, /first human sheet/);
  assert.doesNotMatch(shared('sheets.md'), /first human sheet, look up/);
  assert.doesNotMatch(shared('INDEX.md') + shared('run-contract.md'), /before the first human sheet when no step/);
});

// Slice 5: what the owner reads.
test('a hand-back opens with the answer and its evidence ID, and the outside-project slot appears only with an item', T, () => {
  const s = shared('sheets.md');
  assert.match(s, /opens with the answer to the decision it asks, with the evidence ID behind it, and ends with \*\*numbered choices\*\*/);
  assert.match(s, /\*\*Outside the project\*\*: a go-ahead, review, handoff or ship sheet has this slot when it has an item, and none when it has not/);
  assert.doesNotMatch(s, /`none` when empty/);
  assert.doesNotMatch(s, /\*\*Outside the project\*\* \(the label after/);
});

test('the ticket comment is offered in one line, in one place, and an unanswered offer holds nothing open', T, () => {
  const o = shared('outward.md');
  assert.match(o, /\*\*A ticket comment\*\* \(the one place[^\n]*is offered in one line[^\n]*when the owner asks for it or the project's conventions say the team comments, and always before it posts/);
  assert.match(o, /An unanswered offer holds no run or ship gate open/);
  assert.doesNotMatch(shared('hyper.md'), /the ticket comment waits/);
  assert.match(shared('hyper.md'), /the ticket comment is offered in one line \(`shared\/outward\.md` §2\)/);
});

// Slice 6: a file inside the plan's modules is no stop by itself.
test('hyper validate stops for a file that adds behaviour, a module, a repository or a contract, not for one inside the plan', T, () => {
  const h = shared('hyper.md');
  assert.match(h, /a change beyond the plan that adds behaviour, another module, another repository or a contract \(a file the change needs inside the plan's modules is listed on the sheet and passes\)/);
  assert.doesNotMatch(h, /a file or defect/);
});

// Slice 7: records the tools derive.
test('a "none" deviations claim cites the gate snapshot, and the DoD H rows and phase rows are printed, not hand-written', T, () => {
  const s = shared('sheets.md');
  assert.match(s, /"none" cites the gate snapshot `E-<gate id>-snap`, which carries the count of `deviation: true` lines since the go-ahead/);
  assert.doesNotMatch(s, /has <run> --kind step --deviation true/);
  const d = shared('dod.md');
  assert.match(d, /the run writes the playbook's DOD-n rows; H-1 to H-3 and H-5 are the rows `ledger\.mjs validate` prints[^\n]*H-1 covers processes only[^\n]*the run judges H-4 itself, with an evidence ID/);
  assert.doesNotMatch(d, /\| H-1 \| Nothing left running/);
  assert.match(d, /the phase rows \(phase, minutes, what it produced\) are printed from the ledger's gate times; the run adds the rework/);
  assert.doesNotMatch(d, /deviation check/);
});

// Slice 8: the parts of the contract a short run never reads are read on their trigger.
test('the contract keeps a pointer for each moved part, and the moved parts are read at their trigger', T, () => {
  const c = shared('run-contract.md');
  const r = shared('resume.md');
  assert.match(c, /Old run names \(`<playbook>-r<N>`\) and an evaluation override[^\n]*`shared\/resume\.md` §5/);
  assert.doesNotMatch(c, /\*\*Evaluation override\*\*|Runs of the old form/);
  assert.match(r, /^## 5\. /m);
  assert.match(r, /\*\*Evaluation override\*\*: when the opening request names the run folder for an evaluation/);
  assert.match(r, /\*\*Old run names\*\*/);
  assert.match(r, /\*\*What it looks at\*\*: `<artifacts>\/<subject>\/runs\/<playbook>-\*\/state\.yaml`/);
  assert.match(r.split('\n')[2], /names a run folder for an evaluation/, 'resume.md is read when the evaluation trigger holds');
  assert.match(c, /`shared\/resume\.md` \| [^\n]*the request names a run folder for an evaluation/);
  // §4a keeps the rule and a pointer; the pattern list lives in redaction.md, read at the first capture.
  assert.match(c, /\*\*Redaction\*\* \(§4a, `shared\/redaction\.md`\): everything written[^\n]*`<redacted:kind>`/);
  assert.doesNotMatch(c, /JWTs|private-key blocks/);
  assert.match(shared('redaction.md'), /JWTs \(`eyJ` then two dots\)/);
  assert.match(c, /`shared\/redaction\.md` \(§4a\) \| the first capture of external text/);
  // The tier self-report is gone: the launcher sets the tier.
  assert.match(c, /`eos-main-tier` \(\[R-AGT-03\]\), which the session's launcher sets/);
  assert.doesNotMatch(c, /\/model sonnet|says so once, with the switch/);
});

// Slice 9: a partial close or a run parked at its ship sheet still keeps what its specs built.
test('Finish runs the retro spec-commit and catalog parts for a partial close or a run parked at ship', T, () => {
  const order = shared('dod.md').split('## 1. Order')[1].split('## 2.')[0];
  assert.match(order, /A run that closes `partial` or parks at its ship sheet still runs the retro's spec-commit and catalog parts; a change that needs the code gate waits as a harvest item/);
});

// Slice 10: dated stories and one project's tools leave the _shared rule text.
test('_shared rule text carries no dated incident story and names no workspace tool or one ecosystem as universal', T, () => {
  const files = fs.readdirSync(path.join(CORE, 'playbooks', '_shared')).filter((f) => f.endsWith('.md') && !/^(host-|browser-testing|INDEX)/.test(f));
  for (const f of files) {
    const t = shared(f);
    assert.doesNotMatch(t, /Why: (on 20\d\d-|in the audit of plan)|\bon 20\d\d-\d\d-\d\d\b|week to 20\d\d-|field run, 20\d\d/, `${f}: a dated story stays in its plan's log`);
  }
  assert.match(shared('workspace.md'), /\(in the owner's workspace tool\)/);
});

// Core tests name no vendor: the tool and vendor words come from the machine-local list (skipped when it is absent).
test('the _shared rule files name no term of the machine-local tool list', T, (t) => {
  const terms = toolTermsOrSkip(t);
  if (!terms) return;
  for (const f of ['workspace.md', 'qa.md', 'run-contract.md', 'dod.md', 'ac-verify.md']) {
    const lines = toolTermLines(terms, `playbooks/_shared/${f}`, shared(f));
    assert.deepEqual(lines, [], `${f}: a machine-local tool term (value withheld) on line(s) ${lines.join(', ')}`);
  }
});

// Review round 1: a deleted sentence never glues the next list item onto the line before, and no cite names the old deviation check.
test('no list item or heading is glued to the line before it, and bug-resolution cites the gate snapshot for "none" deviations', T, () => {
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.md') ? [path.join(d, e.name)] : []));
  for (const f of walk(path.join(CORE, 'playbooks'))) {
    const inFence = { on: false };
    fs.readFileSync(f, 'utf8').split('\n').forEach((l, i) => {
      if (l.startsWith('```')) inFence.on = !inFence.on;
      if (inFence.on) return;
      assert.doesNotMatch(l, /[a-z.)`]\.(- [A-Za-z*`]|\d+\. \*\*[A-Z])|\.\s{2}- \*\*/, `${path.relative(CORE, f)}:${i + 1} glues a list item to the line before`);
    });
  }
  for (const f of [['bug-resolution', 'assets', 'ship.md'], ['bug-resolution', 'references', 'phases', 'p7-ship.md']]) {
    assert.doesNotMatch(fs.readFileSync(path.join(CORE, 'playbooks', ...f), 'utf8'), /deviation check/, f.join('/'));
  }
});

test('the tool-term helper finds a listed word by line, withholds it, and honours an allowed path', T, () => {
  const terms = parseToolTerms('# a comment\nacmetool\nallow\tplaybooks/_shared/host-*.md\n');
  assert.deepEqual(toolTermLines(terms, 'playbooks/_shared/qa.md', 'one\nuse AcmeTool here\nthree'), [2]);
  assert.deepEqual(toolTermLines(terms, 'playbooks/_shared/qa.md', 'acmetools are not the word'), []);
  assert.deepEqual(toolTermLines(terms, 'playbooks/_shared/host-x.md', 'acmetool'), []);
  assert.deepEqual(toolTermLines(null, 'a.md', 'acmetool'), []);
});
