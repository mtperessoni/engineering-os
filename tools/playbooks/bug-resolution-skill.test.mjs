// bug-resolution's speed and context rules (from the audit of three field runs): the texts that hold them, and the
// agent types they name. Offline, read-only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadToolTerms, toolTermLines } from './tool-terms.mjs';

const T = { timeout: 10000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const read = (...p) => fs.readFileSync(path.join(CORE, ...p), 'utf8');
const bug = (...p) => read('playbooks', 'bug-resolution', ...p);
const shared = (f) => read('playbooks', '_shared', f);
// The run contract with its parts (plan 076 slice 6: §4d, the subagent records, lives in shared/subagents.md).
const contractText = () => `${shared('run-contract.md')}\n${shared('subagents.md')}`;
const rule = (id) => read('rules', 'delivery.md').split(/\r?\n/).find((l) => l.startsWith(`${id}:`)) ?? '';
const frontmatter = (text) => text.split(/\r?\n---/)[0];

// Plan 051 slice 4: two audited runs led with a cause the ticket's own captures refute, because nobody opened them.
test('the intake lists each attachment as opened or not, and the pre-flight gate reads that field', T, () => {
  const p0 = bug('references', 'phases', 'p0-start.md');
  assert.match(p0, /\*\*Attachments\*\*: each capture, file or link of the ticket, opened before the scope line, or `not opened: <reason>`/);
  assert.match(bug('references', 'phases', 'p1-reproduce.md'), /G-PRE · human · pass:[^\n]*`intake\.md` has its Attachments field filled/);
});

test('a detached tree belongs to one run', T, () => {
  const w = shared('workspace.md');
  assert.match(w, /`<main>-<subject>-<run>-base-<sha12>`/);
  assert.doesNotMatch(w, /every run at that base finds the same tree/);
});

test('the reproduction loop has a ceiling, then explores or changes method', T, () => {
  const r = bug('references', 'reproduction.md');
  assert.match(r, /at most 5 attempts or 15 minutes/i);
  assert.match(r, /explore \(§2a\)/);
  assert.match(r, /the stack's start not counted/);
  assert.match(bug('references', 'phases', 'p1-reproduce.md'), /under the ceiling \(`references\/reproduction\.md` §4\)/);
});

test('exploring is not skipped because the run is headless', T, () => {
  const r = bug('references', 'reproduction.md');
  assert.match(r, /headless is how the browser runs, never a reason to skip/i);
  // Plan 071: exploring is live in the browser tool, by the shared method, never a throwaway spec.
  assert.match(r, /explore live before writing the test, as `shared\/browser-testing\.md` says/);
});

// Plan 056: the reproduction performs the ticket as written; interception no longer stands in for missing data at P1.
test('missing data is found or created at G-PRE, never intercepted; verification keeps its no-hunt rule', T, () => {
  const r = bug('references', 'reproduction.md');
  assert.doesNotMatch(r, /Missing or slow data/);
  assert.doesNotMatch(r, /\*\*e2e with interception\*\*/);
  assert.doesNotMatch(r, /never hunt for a record/i);
  const p6 = bug('references', 'phases', 'p6-verify.md');
  assert.match(p6, /never hunt for a record/i);
  assert.match(p6, /integration stays `probable`/);
  assert.match(p6, /proves the changed server itself is never intercepted/);
  assert.doesNotMatch(shared('ac-verify.md'), /hunt for a record/i, 'it binds this playbook, not the others that read ac-verify');
});

test('the reproduction reads no diagnosis file; the diagnosis brief reads them (plan 065)', T, () => {
  const b = bug('assets', 'investigate-brief.md');
  const now = b.slice(b.indexOf('**Read'), b.indexOf('**Settled inputs'));
  assert.doesNotMatch(now, /p2-diagnose\.md|diagnosis\.md/);
  const d = bug('assets', 'diagnose-brief.md');
  const dnow = d.slice(d.indexOf('**Read'), d.indexOf('**Settled inputs'));
  assert.match(dnow, /p2-diagnose\.md/);
  assert.match(dnow, /references\/diagnosis\.md/);
});

test('the stack warms while the review reads', T, () => {
  assert.match(bug('references', 'phases', 'p5-review.md'), /Warm the stack/);
});

test('the full suite runs every time, once, at the shipping HEAD, through verify.mjs (plan 073 slice 3)', T, () => {
  assert.doesNotMatch(rule('R-TEST-02'), /small fix/);
  const p6 = bug('references', 'phases', 'p6-verify.md');
  assert.match(p6, /The full suite runs every time/);
  assert.match(p6, /verify\.mjs suite/);
  assert.match(p6, /refuses while a `process` line of the run is still up/);
  assert.doesNotMatch(bug('assets', 'ship.md'), /^0\.s /m);
  assert.match(bug('references', 'evidence-records.md'), /written only by `verify\.mjs`/);
  assert.match(shared('estimating.md'), /suite's last known duration/);
});

// Plan 075 (owner's O2, bug runs only): plan 073 decision 5 keeps the suite at the shipping HEAD and never beside a stack;
// the order may flip when the run would otherwise wait, and the result stands only while HEAD does not move.
test('the full suite may run before the e2e at the final HEAD when the run would wait, and stands only while HEAD does not move', T, () => {
  const p6 = bug('references', 'phases', 'p6-verify.md');
  assert.match(p6, /The full suite runs every time\*\*, once, at the HEAD that ships, by the main thread, after the e2e and the dev server have stopped; when the run would otherwise wait[^:]*it may run first at the same final HEAD, and the e2e and QA follow it, never beside it/);
  assert.match(p6, /its result stands only while HEAD does not move: a commit after it makes G4 ask for a rerun/);
  assert.match(p6, /refuses while a `process` line of the run is still up/);
  assert.doesNotMatch(p6, /small fix|few files/i);
});

test('the ship sheet shows a suite not run only as kind: none, and the judge\'s verdict only when QA had findings (review round 1)', T, () => {
  const ship = bug('assets', 'ship.md');
  assert.match(ship, /full suite \{at that HEAD vs baseline in final\.md \| not run: full_suite bound as kind: none, the project's choice\}/);
  assert.match(ship, /- QA: \{the QA verdict line; when QA had findings, then the judge's verdict line\}/);
  assert.doesNotMatch(ship, /- QA: \{the judge's verdict line\}/);
});

test('a suite bound as a skill or recipe runs through suite --cmd or suite record; a baseline is recorded as IDs (review round 2)', T, () => {
  assert.match(bug('references', 'phases', 'p6-verify.md'), /`verify\.mjs suite --cmd <command>`.*`verify\.mjs suite record <run> --repo <key> --project <project_file> --output <file> --exit <code>`/);
  assert.match(read('playbooks', 'feature-development', 'references', 'tests.md'), /A `full_suite` bound as a skill or recipe runs through it.*`verify\.mjs ids test <output file>`/);
  assert.match(shared('workspace.md'), /A baseline is recorded as IDs \(`verify\.mjs ids`\)/);
  assert.match(bug('references', 'phases', 'p6-verify.md'), /its output starts with `git rev-parse HEAD`; `suite record` refuses an output that does not carry the full HEAD SHA/);
});

test('the verify block has a Build row from build_cmd, and failures compare by test, type-error and lint ID (review round 1)', T, () => {
  const rec = bug('references', 'evidence-records.md');
  assert.match(rec, /^\| Build \| \{build_cmd\} \|/m);
  assert.match(rec, /`<file> > <test name>`/);
  assert.match(shared('workspace.md'), /`verify\.mjs ids <test\|tsc\|lint> <output file>/);
  assert.match(contractText(), /`build_cmd`: none; the build runs only when bound/);
  assert.match(bug('references', 'phases', 'p6-verify.md'), /the related tests of step 18 \(every test that imports a touched file\)/);
});

test('a file that fails to load in the full run is run alone, without a hunt for the cause', T, () => {
  assert.match(shared('workspace.md'), /fails to load/);
  assert.match(shared('workspace.md'), /no hunt for its cause/i);
  assert.match(shared('workspace.md'), /reaching no touched file through its imports, direct or not/);
});

test('a non-test fix made at verification returns to review for its diff; a second fix is X-REPEAT (plan 073)', T, () => {
  const p6 = bug('references', 'phases', 'p6-verify.md');
  assert.match(p6, /any fix made here whose diff since the last round read changes a non-test file returns to step 19 for that diff only/);
  assert.match(p6, /a second fix after that review is X-REPEAT/);
  assert.doesNotMatch(p6, /150 changed lines/);
  assert.match(p6, /the ship sheet names each test-only commit that went unreviewed/);
  assert.match(bug('assets', 'ship.md'), /test-only commits since it, unreviewed under G4's rule/);
  assert.doesNotMatch(p6, /a fix made here goes through step 19 for its diff/);
  assert.doesNotMatch(bug('references', 'evidence-records.md'), /no: G4 fails\}/);
  assert.doesNotMatch(shared('ac-verify.md'), /<yes \| no: the gate fails>/);
  assert.match(bug('references', 'phases', 'p7-ship.md'), /tests only and leaves the regression test as it was/);
});

test('the agent types exist, restricted, run a named skill, and the steps name them with no model', T, () => {
  const executor = frontmatter(read('agents', 'eos-executor.md'));
  const investigator = frontmatter(read('agents', 'eos-investigator.md'));
  const reviewer = frontmatter(read('agents', 'eos-reviewer.md'));
  assert.match(executor, /^tools: .*\bEdit\b/m);
  assert.match(reviewer, /^tools: Read, Grep, Glob, Bash$/m);
  // A skill-bound fix or proof stays on its type's tier instead of falling to general-purpose (2026-12-02 audit);
  // the list stays short (EFF-24): no Agent, no MCP connectors.
  for (const f of [executor, investigator]) assert.match(f, /^tools: .*\bSkill\b/m);
  for (const f of [executor, investigator, reviewer]) {
    assert.match(f, /^name: eos-/m);
    assert.match(f, /^maxTurns: \d+$/m);
    assert.match(f, /^eos-version: /m);
    // Plan 071: the one MCP allowed is the agent's own isolated browser server; no connector, no Agent.
    assert.doesNotMatch(f.replace('mcp__browser__*', ''), /^tools: .*\b(Agent|mcp__\S*)\b/m);
  }
  assert.doesNotMatch(reviewer, /^tools: .*\bSkill\b/m);
  const p1 = bug('references', 'phases', 'p1-reproduce.md');
  assert.match(p1, /`eos-executor`/);
  assert.match(p1, /the main thread makes the detached tree first/, 'a skill-bound workspace still works');
  assert.match(p1, /tools cannot make/, 'a connector-only log source still works');
  assert.match(shared('review-brief.md'), /`eos-reviewer`/);
  assert.match(shared('review-brief.md'), /checks not completed is not finished/);
});

test('a long subagent hands over at a ceiling, which is not a stuck agent', T, () => {
  assert.match(rule('R-AGT-02'), /60 calls by its own count/);
  assert.match(contractText(), /A subagent's ceiling/);
  assert.match(bug('assets', 'investigate-brief.md'), /you reach 60 calls by your count/);
  assert.match(bug('references', 'phases', 'p1-reproduce.md'), /report that starts with `ceiling`/, 'the main thread does not read it as the result');
});

test('an investigation that hits its ceiling before a red G1 stops at G-REPRO, not at a second investigator (plan 057)', T, () => {
  const p1 = bug('references', 'phases', 'p1-reproduce.md');
  assert.match(p1, /starts with `ceiling` while `evidence\/G1\.md` is not red and `evidence\/repro\/attempts\.md` holds at least one attempt line [^:]*: is taken as the last return/);
  assert.match(p1, /G1 fails to step 11 instead of a second reproducer/, 'the ceiling report is still recorded by the bullets below');
  assert.match(p1, /cheapest next check/);
});

test('a reproducer that hits its ceiling before its first attempt hands over as contract §4b says, no owner question (plan 072)', T, () => {
  const p1 = bug('references', 'phases', 'p1-reproduce.md');
  assert.match(p1, /`evidence\/repro\/attempts\.md` holds at least one attempt line/, 'the stall stop needs an attempt to stall on');
  assert.match(p1, /no attempt yet[^.]*contract §4b says, with no stall question/, 'a ceiling spent on setup is the plain hand-over');
});

test('waits wake the main thread only when it has something to do', T, () => {
  const c = contractText();
  assert.match(c, /never on each progress line/i);
  assert.match(c, /every 4 minutes/);
});

test('a blocker is asked at once, in any phase', T, () => {
  assert.match(read('rules', 'core.md'), /^R-ASK-01: /m);
  const x = shared('exceptions.md');
  const row = (id) => x.split(/\r?\n/).find((l) => l.startsWith(`| \`${id}\``)) ?? '';
  assert.match(row('X-BLOCKED'), /rejected/);
  assert.match(row('X-BLOCKED'), /Ask at once/);
  assert.doesNotMatch(row('X-ENV'), /the login fails/);
  assert.match(shared('ac-verify.md'), /A rejected login is `X-BLOCKED`/);
});

test('a rejected credential stops the reproduction instead of spending attempts', T, () => {
  const r = bug('references', 'reproduction.md');
  assert.match(r, /a credential the app rejects/i);
  assert.match(r, /never a broken test/i);
  assert.match(bug('references', 'phases', 'p1-reproduce.md'), /missing or rejected credential or identity is a new G-PRE item/);
  assert.match(bug('assets', 'investigate-brief.md'), /a missing or rejected credential or identity/);
});

test('no loop runs on without asking', T, () => {
  assert.match(bug('references', 'reproduction.md'), /A second method past its ceiling stops the loop/);
  const c = contractText();
  // Plan 073 slice 2b: the cap of 2 hand-overs fired 0 times in 30 chains; the attempts ceiling and R-DEL-02 bound the loop.
  assert.match(c, /the attempts ceiling of the phase and \[R-DEL-02\] bound a loop that makes no progress/);
  assert.match(c, /two wakes with no new line/);
  assert.doesNotMatch(shared('exceptions.md'), /Subagent hand-overs at the call ceiling/);
});

test('a return cut by the turn limit is recognised, and only types with a limit are held to it', T, () => {
  assert.match(contractText(), /a type with a turn limit \(`agents\/eos-\*\.md`\) ends its report with a closing line/);
  assert.match(read('agents', 'eos-executor.md'), /The last line is exactly `report: done`/);
  assert.match(bug('assets', 'investigate-brief.md'), /the last line, exactly `report: done`/);
  assert.match(bug('references', 'phases', 'p1-reproduce.md'), /no closing `report: done`/);
  assert.match(shared('review-brief.md'), /A hand-back from `eos-reviewer` without its `review: done` line was cut/);
  assert.match(read('agents', 'eos-reviewer.md'), /The last line is `review: done, <n> findings`, whatever format the brief uses/);
  assert.match(contractText(), /from the brief when the type is read-only/);
});

test('the decision that rejected counts says it was changed', T, () => {
  assert.match(read('docs', 'decisions', 'ADR-0014-autonomous-bug-runs.md'), /superseded in part for the reproduction loop/);
  assert.doesNotMatch(read('playbooks', '_shared', 'hyper.md'), /steps 9 and 13 stop on lack of progress/);
});

test('a 401 or 403 after the login is not a rejected credential', T, () => {
  const r = bug('references', 'reproduction.md');
  assert.match(r, /the login step itself, with a fresh session/);
  assert.match(r, /A 401 or 403 after the login is not this/);
});

test('a blocker comes first, and every reader of the exits gives one answer', T, () => {
  const p1 = bug('references', 'phases', 'p1-reproduce.md');
  assert.ok(p1.indexOf('closed or not') < p1.indexOf('a report that starts with `ceiling`'), 'the blocker branch runs first');
  assert.match(contractText(), /before anything else but a blocker the report names/);
  assert.match(shared('ac-verify.md'), /a missing variable is `X-BLOCKED`/);
  assert.doesNotMatch(shared('exceptions.md'), /the tracker, a login, an egress entry/);
  assert.match(read('playbooks', 'ticket-tester', 'references', 'checks-and-proofs.md'), /A credential the app rejects is `X-BLOCKED`/);
  assert.match(read('playbooks', 'ticket-tester', 'assets', 'prove-brief.md'), /`X-BLOCKED`/);
  assert.match(bug('SKILL.md'), /X-ENV, X-BLOCKED\)/);
  // Plan 076: the scheduled-job clause of R-ASK-01 lives with the rule's other exceptions in rules/index.md.
  assert.match(read('rules', 'index.md'), /A scheduled job has nobody to ask/);
  assert.match(read('rules', 'index.md'), /21 defaults[\s\S]*28 pack/);
});

test('no step still treats a rejected login as a test to fix', T, () => {
  const tt = read('playbooks', 'ticket-tester', 'references', 'phases', 'p2-p4-prove.md');
  assert.match(tt, /A rejected login is `X-BLOCKED` and is not retried/);
  assert.match(tt, /A credential the app rejects stops as in step 16/);
  assert.doesNotMatch(tt, /A row failing on a selector, a login or the environment/);
  assert.doesNotMatch(bug('references', 'phases', 'p1-reproduce.md'), /A failure on a selector, a login, a timeout/);
});

test('the reproduction sheet can say a method ran past its ceiling, and an answer restarts the count', T, () => {
  const s = bug('assets', 'repro-sheet.md');
  assert.match(s, /ran past its ceiling/);
  assert.match(s, /with a new count of attempts/);
});

test('a quiet subagent is asked about, and the owner decides whether it stops', T, () => {
  assert.match(contractText(), /no answer by the next wake, tell the owner, with the choice to wait or to stop it/);
});

test('the skill says which version holds these rules', T, () => {
  assert.match(bug('SKILL.md'), /eos-version: "0\.11\.0"/);
});

test('the architecture says when delegation pays, and the lessons carry the numbers', T, () => {
  const a = read('docs', 'architecture', 'agents-and-orchestration.md');
  assert.match(a, /eos-executor/);
  assert.match(a, /Long phase/);
  const eff = read('docs', 'standards', 'playbook-authoring', 'efficiency.md');
  assert.match(eff, /EFF-24/);
  assert.match(eff, /^\| EFF-34 \|/m, 'cited by the architecture and the skill');
  assert.equal(eff.match(/^\| EFF-\d+ /gm).length, new Set(eff.match(/^\| EFF-\d+ /gm)).size, 'every EFF ID is used once');
});

// Interface checks only: the names and tokens another file or the harness reads. Wording is free to change.
test('each agent type names its model, and no dispatch to an eos-* type passes one (plan 065)', T, () => {
  for (const a of ['eos-executor.md', 'eos-reviewer.md', 'eos-investigator.md']) assert.match(frontmatter(read('agents', a)), /^model: (sonnet|opus|haiku|inherit|claude-(opus|sonnet|haiku)-\d+-\d+)$/m, `${a}: a value the harness accepts`);
  // Plan 056: the exact IDs pin the tier, so an alias upgrade cannot change a measured run.
  assert.match(frontmatter(read('agents', 'eos-executor.md')), /^model: claude-sonnet-5-5$/m);
  assert.match(frontmatter(read('agents', 'eos-reviewer.md')), /^model: claude-opus-5-5$/m);
  assert.match(frontmatter(read('agents', 'eos-investigator.md')), /^model: claude-opus-5-5$/m);
  // Plan 065: a different tier is a different type. Since 2026-12-02 the executor runs a skill-bound check itself, so
  // the fix never falls to general-purpose, whose model followed an Opus main thread in the field.
  assert.doesNotMatch(bug('references', 'phases', 'p1-reproduce.md'), /`model: /);
  assert.doesNotMatch(bug('references', 'phases', 'p4-fix.md'), /general-purpose|`model: /);
  assert.match(bug('references', 'phases', 'p4-fix.md'), /bound to a skill, the brief names it and the executor runs it/);
  assert.match(read('playbooks', 'ticket-tester', 'references', 'phases', 'p6-fix.md'), /`eos-investigator`[^\n]*`eos-executor`/);
  assert.match(read('playbooks', 'pr-review', 'SKILL.md'), /type `eos-investigator`/);
});

// Plan 056 slice 1a: the ticket's items are the source of truth, and the records show each one covered.
test('the intake holds an Items table, product-ticket keys map onto it, and an unknown PRE is asked', T, () => {
  const p0 = bug('references', 'phases', 'p0-start.md');
  assert.match(p0, /\| ID \| Kind \| Quote \| Source \|/);
  for (const k of ['`PRE-n`', '`STEP-n`', '`OBS-n`', '`AC-n`', '`ATT-n`']) assert.ok(p0.includes(k), k);
  assert.match(p0, /Steps to `STEP`; Actual to `OBS`; Expected to `AC`; Environment, Role, Tenant, Flags, Build and Where to `PRE`; Evidence to `ATT`/);
  assert.match(p0, /unknown `PRE`[^.]*pre-flight question[^.]*never a default/);
});

test('the pre-flight asks the fidelity items first and G-PRE finds or creates the test data', T, () => {
  const p1 = bug('references', 'phases', 'p1-reproduce.md');
  assert.match(p1, /fidelity items first/);
  assert.match(p1, /never another tenant, role or record in its place/);
  assert.match(p1, /G-PRE · human · pass:[^\n]*each `PRE` record found or created/);
  const r = bug('references', 'reproduction.md');
  assert.match(r, /existing data the ticket does not name stays untouched/i);
  assert.match(r, /Settings, roles, feature flags, tenant configuration and irreversible writes[^.]*\[R-SAFE-01\]/);
  assert.match(r, /forced condition passes G1 only when[^.]*`PRE` item/i);
});

test('G1 records a Coverage table, checked by code, and the ceiling falls back to G-REPRO', T, () => {
  const e = bug('references', 'evidence-records.md');
  assert.match(e, /\| Item \| Kind \| Covered by \| Matches the ticket \|/);
  assert.match(e, /`checks\.mjs g1 <run>`/);
  const p1 = bug('references', 'phases', 'p1-reproduce.md');
  assert.match(p1, /G1 · evidence · pass:[^\n]*`checks\.mjs g1 <run>` exits 0/);
  assert.match(bug('references', 'reproduction.md'), /fails to the reproduction sheet \(G-REPRO\)/);
  assert.doesNotMatch(bug('references', 'reproduction.md'), /interception first/);
  assert.match(p1, /B\) \*\*accept a static diagnosis\*\*, a deviation from the ticket you take knowingly/);
  assert.match(bug('assets', 'go-ahead.md'), /- Fidelity: /);
});

test('the investigation brief holds only settled inputs, checked before the dispatch', T, () => {
  assert.match(bug('assets', 'investigate-brief.md'), /no hypothesis, assertion or expected cause/);
  assert.match(bug('references', 'phases', 'p1-reproduce.md'), /`checks\.mjs brief subagents\/investigate-brief\.md/);
});

// Plan 056 slice 1b: an independent reader compares the ticket's steps and result with the whole spec.
test('the fidelity judge runs at G1, and its fail is a question to the owner', T, () => {
  const p1 = bug('references', 'phases', 'p1-reproduce.md');
  assert.match(p1, /`assets\/fidelity-judge-brief\.md`/);
  assert.match(p1, /`eos-reviewer`/);
  assert.match(p1, /`subagents\/fidelity-judge\.md`/);
  assert.match(p1, /`not performed` or `unclear`[^.]*item for the owner[^.]*never passes on its own/);
  // Plan 059 (the owner, 2026-11-18): the stop stays (plan 056's O1), but every such line goes in one question, not one each.
  assert.match(p1, /All lines `not performed` or `unclear` go in one fidelity question to the owner, numbered by item, each with its quote and, for `unclear`, the fact the judge lacked/);
  assert.doesNotMatch(p1, /fidelity-judge.jsonl/, "the calibration rows are derived at audit time (calibrate.mjs --runs), never appended by hand");
  const brief = bug('assets', 'fidelity-judge-brief.md');
  for (const token of ['performed | not performed | unclear', 'subagents/fidelity-judge.md', 'review: done']) assert.ok(brief.includes(token), token);
  // Plan 076: R-AGT-01 states the intent; the phases each playbook hands over are its own (p0-start.md below).
  assert.match(bug('references', 'phases', 'p0-start.md'), /Four dispatches are allowed/);
  assert.ok(fs.existsSync(path.join(CORE, 'evals', 'bug-resolution', 'fidelity-judge', 'case.yaml')), 'its eval case');
});

test('the fix subagent is dispatched, and its brief keeps the hand-back interface', T, () => {
  assert.match(bug('SKILL.md'), /`assets\/fix-brief\.md`/);
  const p4 = bug('references', 'phases', 'p4-fix.md');
  for (const token of ['`eos-executor`', 'bound to a skill', 'subagents/fix-id.txt']) assert.ok(p4.includes(token), `p4: ${token}`);
  assert.ok(bug('references', 'phases', 'p6-verify.md').includes('evidence/final.md'), 'G4 reads it');
  const brief = bug('assets', 'fix-brief.md');
  for (const token of ['subagents/fix-lines.txt', 'subagents/fix-state-<k>.md', '`ceiling`', '`report: done`', 'G4: ']) assert.ok(brief.includes(token), token);
  const never = brief.slice(brief.indexOf('**Never.**'), brief.indexOf('**Done when**'));
  for (const token of ['ledger.jsonl', 'state.yaml']) assert.ok(never.includes(token), `never writes ${token}`);
});

// Review of plan 056: the judge ran only after the diagnosis, because the subagent went on to step 12 once G1 was red.
test('the reproduction subagent returns after G1 is recorded, and the diagnosis is a new investigator only after the G1 pass', T, () => {
  const p1 = bug('references', 'phases', 'p1-reproduce.md');
  assert.match(p1, /returns after step 10/);
  assert.match(p1, /G1 passes: dispatches the diagnosis as `references\/phases\/p2-diagnose\.md` says, a new `eos-investigator`/);
  assert.match(p1, /A: accept[^\n]*B: rewrite/, 'the fidelity question\'s options');
  assert.doesNotMatch(bug('references', 'phases', 'p2-diagnose.md'), /right after G1 is recorded red/);
  const brief = bug('assets', 'investigate-brief.md');
  assert.match(brief, /return after step 10/);
  assert.doesNotMatch(brief, /12 to 14 as written/);
});

// Plan 075 slice 3: the fix agent's related checks become the record step 20 reuses.
test('related checks run through the verify tool by default, and a base run happens only for a failure at HEAD', T, () => {
  const p4 = bug('references', 'phases', 'p4-fix.md');
  assert.match(p4, /By default they run through the verify tool[^\n]*the record step 20 reuses is the tool's from the start; a check the tool cannot run is run by hand and named on the `step` line/);
  assert.match(p4, /A related check runs at the base only when it fails at HEAD, in that tree/);
  assert.doesNotMatch(p4, /related checks at the base then run before the first edit/);
  assert.doesNotMatch(p4, /the related checks of the approved files at the base SHA, before the first edit/);
  assert.match(shared('workspace.md'), /runs at the base only when it fails at HEAD, in the base tree already kept/);
});

// Plan 075 slice 4: rows that need no stack do not wait for it; the suite's failures are classified by the fix agent.
test('verification settles stackless rows beside the review, and the fix agent classifies a suite failure', T, () => {
  const p6 = bug('references', 'phases', 'p6-verify.md');
  assert.match(p6, /the rows that need no stack are settled by the tool as soon as HEAD stops moving, while a review round reads it, and only the e2e rows wait for the stack/);
  assert.doesNotMatch(p6, /continued \(P4\) with the dev server's pid and URL and the next report's name/);
  assert.match(p6, /A suite failure outside the baseline, or a load failure, is classified by the fix subagent continued \(P4\), which never reruns the whole suite, while the main thread waits/);
  assert.match(p6, /`shared\/ac-verify\.md` §3/);
  assert.doesNotMatch(p6, /git diff --no-index|git diff <that commit>/);
  const p5 = bug('references', 'phases', 'p5-review.md');
  assert.match(p5, /so the stack warms during the review/);
  assert.doesNotMatch(p5, /about 10 minutes/);
});

// Plan 075 slice 5: the go-ahead and the stops.
test('stop, print and wait is said once in messages.md, and the steps cite it', T, () => {
  assert.match(bug('references', 'messages.md'), /\*\*Stop, print and wait\*\*[^\n]*stop the run's processes \(\[R-OPS-01\]\), print, wait/);
  for (const f of ['p1-reproduce.md', 'p2-diagnose.md', 'p3-go-ahead.md', 'finish.md']) {
    const t = bug('references', 'phases', f);
    assert.match(t, /references\/messages\.md/, `${f} cites it`);
    assert.doesNotMatch(t, /[Ss]top every process the run started/, `${f} does not repeat it`);
  }
});

test('the go-ahead has no fresh-session sentence, writes the hyper stop file only when a stop holds, and the estimate line only when it changes', T, () => {
  const p3 = bug('references', 'phases', 'p3-go-ahead.md');
  assert.doesNotMatch(p3, /may come from a fresh session/);
  assert.match(p3, /None holds: the G2 gate line says so/);
  assert.match(p3, /Any stop holds: write one line per stop with its result to `evidence\/E-S15-hyper\.md`/);
  assert.doesNotMatch(p3, /into `evidence\/E-S15-hyper\.md`, one line per stop/);
  assert.match(p3, /item 3's estimate gets its own `evidence` line only when it changes the scope line's estimate/);
});

test('the sheets open with the answer, drop the none line, and offer the ticket comment in one place', T, () => {
  const ship = bug('assets', 'ship.md');
  assert.match(ship, /- \*\*Safe to ship:\*\* \{yes \| no\}, the answer to the choices below[^\n]*E-S20/);
  assert.ok(ship.indexOf('**Safe to ship:**') < ship.indexOf('- **ACs:**'), 'the verdict is the first slot');
  assert.match(bug('references', 'phases', 'p1-reproduce.md'), /opens with item 0, the owner's own criterion, as its first slot the answer with its evidence ID/);
  for (const f of ['ship.md', 'go-ahead.md', 'repro-sheet.md']) {
    const t = bug('assets', f);
    assert.match(t, /\{Only with an item\} Outside the project:/, `${f}: the line appears with an item`);
    assert.doesNotMatch(t, /Outside the project: \{none/, `${f}: no none line`);
  }
  assert.match(ship, /Offer: a ticket comment[^\n]*`shared\/outward\.md` §2 says\. Unanswered, it is C/);
  assert.match(bug('assets', 'ticket-comment.md'), /Offered as `shared\/outward\.md` §2 says/);
  assert.match(bug('references', 'phases', 'p7-ship.md'), /offered as `shared\/outward\.md` §2 says/);
  assert.match(bug('references', 'phases', 'p2-diagnose.md'), /offered in one line and its body rendered to `ship\/ticket-comment\.md` as `shared\/outward\.md` §2 says/);
  assert.doesNotMatch(bug('references', 'phases', 'p2-diagnose.md'), /shown above the choices/);
});

// Plan 075 slice 10a/10b: dated stories and tool names leave the rule text.
test('the bug text keeps no dated story, measured anecdote or machine-local tool term as a rule', T, (t) => {
  const all = [bug('references', 'phases', 'p5-review.md'), bug('references', 'phases', 'p6-verify.md'), bug('references', 'phases', 'p1-reproduce.md'), bug('references', 'reproduction.md')].join('\n');
  for (const gone of [/a field run spent 14 min/, /a hunt took 10 minutes/, /requests over about 30 seconds/, /about 39 calls over 27 items/, /27 and 46 minutes/, /a field run's owner asked exactly that/]) assert.doesNotMatch(all, gone);
  const terms = loadToolTerms();
  if (!terms) t.diagnostic('no machine-local tool-term list: the vendor-name part of this check is skipped here');
  for (const f of [['references', 'reproduction.md'], ['assets', 'ticket-comment.md']]) assert.deepEqual(toolTermLines(terms, `playbooks/bug-resolution/${f.join('/')}`, bug(...f)), [], `${f.join('/')}: a machine-local tool term (value withheld)`);
});
