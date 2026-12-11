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
// The always-loaded rule lines (plan 085: R-TEST-02 merged into R-PROOF-01, in core.md).
const rule = (id) => `${read('rules', 'core.md')}\n${read('rules', 'delivery.md')}`.split(/\r?\n/).find((l) => l.startsWith(`${id}:`)) ?? '';
const frontmatter = (text) => text.split(/\r?\n---/)[0];

test('a detached tree belongs to one run', T, () => {
  const w = shared('workspace.md');
  assert.match(w, /`<main>-<subject>-<run>-base-<sha12>`/);
  assert.doesNotMatch(w, /every run at that base finds the same tree/);
});

// Plan 078 (D-13): the reproduction cites the shared explore rule instead of restating it; the rule there still
// starts with the tool, headless, so a headless run is no reason to skip exploring.
test('exploring is not skipped because the run is headless', T, () => {
  const r = bug('references', 'reproduction.md');
  assert.match(r, /explore live before writing the test, as `shared\/browser-testing\.md` §2 says[^.]*\[R-OPS-03\]/);
  const b = shared('browser-testing.md');
  assert.match(b, /The agent always starts with the tool/);
  assert.match(b.split('## 2. Explore')[1] ?? '', /headless unless the owner asked in the session to watch/);
});

// Plan 056: the reproduction performs the ticket as written; interception no longer stands in for missing data at P1.
test('missing data is found or created at G-PRE, never intercepted; verification keeps its no-hunt rule', T, () => {
  const p6 = bug('references', 'phases', 'p6-verify.md');
  assert.match(p6, /integration stays `probable`/);
  assert.match(p6, /proves the changed server itself is never intercepted/);
});

test('the full suite runs every time, once, at the shipping HEAD, through verify.mjs (plan 073 slice 3)', T, () => {
  // Plan 085: R-TEST-02 moved to working-defaults §8, which carries the full suite once per delivery at the shipping HEAD.
  const tests = read('docs', 'standards', 'working-defaults.md').split(/^## /m).find((s) => s.startsWith('8. ')) ?? '';
  assert.match(tests, /The full suite runs once per delivery at the shipping HEAD/);
  assert.doesNotMatch(tests, /small fix/);
  assert.match(read('rules', 'index.md'), /^R-TEST-02: moved to `docs\/standards\/working-defaults\.md` §8 /m);
  const p6 = bug('references', 'phases', 'p6-verify.md');
  assert.match(p6, /The full suite runs every time/);
  assert.match(p6, /verify\.mjs suite/);
  assert.match(p6, /stopped \(`shared\/workspace\.md` §3 item 6\)/, 'the no-overlap rule is cited');
  assert.match(shared('workspace.md'), /`verify\.mjs suite` refuses to start while a `process` line of the run is still up/, 'workspace §3 item 6 names the tool that holds it');
  assert.doesNotMatch(bug('assets', 'ship.md'), /^0\.s /m);
  assert.match(bug('references', 'evidence-records.md'), /written only by `verify\.mjs`/);
  assert.match(shared('estimating.md'), /suite's last known duration/);
});

// Plan 075 (owner's O2, bug runs only): plan 073 decision 5 keeps the suite at the shipping HEAD and never beside a stack;
// the order may flip when the run would otherwise wait, and the result stands only while HEAD does not move.
test('the full suite may run before the e2e at the final HEAD when the run would wait, and stands only while HEAD does not move', T, () => {
  const p6 = bug('references', 'phases', 'p6-verify.md');
  assert.match(p6, /its result stands only while HEAD does not move: a commit after it makes G4 ask for a rerun/);
  assert.match(p6, /stopped \(`shared\/workspace\.md` §3 item 6\)/, 'the no-overlap rule is cited');
  assert.doesNotMatch(p6, /small fix|few files/i);
});

test('the ship sheet shows a suite not run only as kind: none, and the judge\'s verdict only when QA had findings (review round 1)', T, () => {
  const ship = bug('assets', 'ship.md');
  assert.match(ship, /full suite \{at that HEAD vs baseline in final\.md \| not run: full_suite bound as kind: none, the project's choice\}/);
});

test('a suite bound as a skill or recipe runs through suite --cmd or suite record; a baseline is recorded as IDs (review round 2)', T, () => {
  assert.match(bug('references', 'phases', 'p6-verify.md'), /`verify\.mjs suite --cmd <command>`.*`verify\.mjs suite record <run> --repo <key> --project <project_file> --output <file> --exit <code>`/);
  assert.match(read('playbooks', 'feature-development', 'references', 'tests.md'), /A `full_suite` bound as a skill or recipe runs through it, and its output reaches the row through `verify\.mjs suite record`[^\n]*never retyped/);
  assert.match(shared('workspace.md'), /A baseline is recorded as IDs \(`verify\.mjs ids`\)/);
  assert.match(bug('references', 'phases', 'p6-verify.md'), /its output starts with `git rev-parse HEAD`; `suite record` refuses an output that does not carry the full HEAD SHA/);
});

test('the verify block has a Build row from build_cmd, and failures compare by test, type-error and lint ID (review round 1)', T, () => {
  const rec = bug('references', 'evidence-records.md');
  assert.match(rec, /^\| Build \| \{build_cmd\} \|/m);
  assert.match(rec, /`<file> > <test name>`/);
  assert.match(shared('workspace.md'), /`verify\.mjs ids <test\|tsc\|lint> <output file>/);
  assert.match(shared('run-setup.md'), /`build_cmd`: none; the build runs only when bound/); // contract §2d moved to run-setup.md (plan 085 S2a)
  assert.match(bug('references', 'phases', 'p6-verify.md'), /the related tests of step 18 \(every test that imports a touched file\)/);
});

test('a non-test fix made at verification returns to review for its diff; a second fix is X-REPEAT (plan 073)', T, () => {
  const p6 = bug('references', 'phases', 'p6-verify.md');
  assert.match(p6, /any fix made here whose diff since the last round read changes a non-test file returns to step 19 for that diff only/);
  assert.match(p6, /the ship sheet names each test-only commit that went unreviewed/);
  assert.match(bug('assets', 'ship.md'), /test-only commits since it, unreviewed under G4's rule/);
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
  assert.match(r, /a credential the app rejects\*\* is not a broken test, because no attempt fixes it/i);
  assert.match(bug('references', 'phases', 'p1-reproduce.md'), /missing or rejected credential or identity is a new G-PRE item/);
  assert.match(bug('assets', 'investigate-brief.md'), /a missing or rejected credential or identity/);
});

test('no loop runs on without asking', T, () => {
  assert.match(bug('references', 'reproduction.md'), /A second method past its ceiling stops the loop/);
});

test('a blocker comes first, and every reader of the exits gives one answer', T, () => {
  assert.match(contractText(), /before anything else but a blocker the report names/);
  assert.match(shared('ac-verify.md'), /a missing variable is `X-BLOCKED`/);
  assert.doesNotMatch(shared('exceptions.md'), /the tracker, a login, an egress entry/);
  assert.match(read('playbooks', 'ticket-tester', 'references', 'checks-and-proofs.md'), /A credential the app rejects is `X-BLOCKED`/);
  assert.match(read('playbooks', 'ticket-tester', 'assets', 'prove-brief.md'), /`X-BLOCKED`/);
  assert.match(bug('SKILL.md'), /`shared\/exceptions\.md`/);
  // Plan 076: the scheduled-job clause of R-ASK-01 lives with the rule's other exceptions in rules/index.md.
  assert.match(read('rules', 'index.md'), /A scheduled job has nobody to ask/);
  assert.match(read('rules', 'index.md'), /20 defaults[\s\S]*27 pack/);
});

test('no step still treats a rejected login as a test to fix', T, () => {
  const tt = read('playbooks', 'ticket-tester', 'references', 'phases', 'p2-p4-prove.md');
  assert.match(tt, /A rejected login is `X-BLOCKED` and is not retried/);
  assert.match(tt, /A credential the app rejects stops as in step 16/);
  assert.doesNotMatch(tt, /A row failing on a selector, a login or the environment/);
  assert.doesNotMatch(bug('references', 'phases', 'p1-reproduce.md'), /A failure on a selector, a login, a timeout/);
});

test('the skill says which version holds these rules', T, () => {
  assert.match(bug('SKILL.md'), /eos-version: "0\.13\.0"/);
});

// Plan 076 slice 8: the skill opens with the five pieces of the outcome contract (docs/standards/playbook-authoring/
// outcome-contract.md §1); each proof bar names the tool that refuses its gate, each hard limit its mechanism, and the
// owner has two standing stops. Structure and guards only: the wording around them is free to change.
test('the contract: five pieces first, the three proof bars with their tools, limits with mechanisms, two standing stops', T, () => {
  const s = bug('SKILL.md');
  const heads = [...s.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
  assert.deepEqual(heads.slice(0, 5), ['Done when', 'Hard limits', 'Gotchas', 'Stops', 'Phases']);
  const body = s.split(/\r?\n---\r?\n/)[1];
  assert.ok(body.indexOf('## Done when') > body.indexOf('# bug-resolution') + 'bug-resolution'.length + 10, 'a goal before Done when');
  const done = s.split('## Done when')[1].split('\n## ')[0];
  assert.match(done, /\*\*P-AC\*\*[^\n]*`checks\.mjs ac`/);
  assert.match(done, /\*\*P-DESIGN\*\*[^\n]*`checks\.mjs design`/);
  assert.match(done, /\*\*P-DESIGN\*\*[^\n]*no design source[^\n]*User-facing UI: no/);
  assert.match(done, /\*\*P-REGRESSION\*\*[^\n]*`checks\.mjs g4`[^\n]*the ledger refuses a G4 pass/);
  assert.match(done, /`checks\.mjs g1` \(the ledger refuses a G1 pass/);
  assert.match(done, /`checks\.mjs proof <run>`/);
  const limits = s.split('## Hard limits')[1].split('\n## ')[0];
  for (const [rule, mech] of [['R-SCOPE-01', /Prose/], ['R-OUT-01', /`checks\.mjs outward`/], ['R-SAFE-01', /`checks\.mjs files`/], ['R-GIT-01', /`(tools\/hooks\/)?guard\.mjs`/], ['R-ACCT-01', /refuses credential-shaped values/]]) {
    const line = limits.split('\n').find((l) => l.includes(`[${rule}]`)) ?? '';
    assert.match(line, mech, rule);
  }
  const stops = s.split('## Stops')[1].split('\n## ')[0];
  assert.deepEqual([...stops.matchAll(/^- \*\*(Go-ahead|Ship) \((G\d)\):\*\*/gm)].map((m) => m[2]), ['G2', 'G5']);
  assert.match(stops, /Ask at once \(\[R-ASK-01\]\) when/);
  // outcome-contract.md §4: the depth is proposed on the go-ahead with its reason; the bars above never scale with it.
  assert.match(stops, /\*\*Go-ahead \(G2\):\*\*[^\n]*the depth proposed with its reason/);
});

test('the architecture says when delegation pays, and the lessons carry the numbers', T, () => {
  const eff = read('docs', 'standards', 'playbook-authoring', 'efficiency.md');
  assert.equal(eff.match(/^\| EFF-\d+ /gm).length, new Set(eff.match(/^\| EFF-\d+ /gm)).size, 'every EFF ID is used once');
});

// Interface checks only: the names and tokens another file or the harness reads. Wording is free to change.
test('each agent type names its model, and no dispatch to an eos-* type passes one (plan 065)', T, () => {
  for (const a of ['eos-executor.md', 'eos-reviewer.md', 'eos-investigator.md']) assert.match(frontmatter(read('agents', a)), /^model: (sonnet|opus|haiku|inherit|claude-(opus|sonnet|haiku)-\d+-\d+)$/m, `${a}: a value the harness accepts`);
  // Plan 056: the exact IDs pin the tier, so an alias upgrade cannot change a measured run.
  assert.match(frontmatter(read('agents', 'eos-executor.md')), /^model: claude-sonnet-5-5$/m);
  assert.match(frontmatter(read('agents', 'eos-reviewer.md')), /^model: claude-opus-5-5$/m);
  assert.match(frontmatter(read('agents', 'eos-investigator.md')), /^model: claude-opus-5-5$/m);
});

// Plan 056 slice 1a: the ticket's items are the source of truth, and the records show each one covered.
test('the intake holds an Items table, product-ticket keys map onto it, and an unknown PRE is asked', T, () => {
  const p0 = bug('references', 'phases', 'p0-start.md');
  assert.match(p0, /\| ID \| Kind \| Quote \| Source \|/);
  assert.match(p0, /unknown `PRE`[^.]*pre-flight question[^.]*never a default/);
});

test('the pre-flight asks the fidelity items first and G-PRE finds or creates the test data', T, () => {
  const p1 = bug('references', 'phases', 'p1-reproduce.md');
  assert.match(p1, /never another tenant, role or record in its place/);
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
  assert.match(p1, /B\) \*\*accept a static diagnosis\*\*, a deviation from the ticket you take knowingly/);
});

test('the investigation brief holds only settled inputs, checked before the dispatch', T, () => {
  assert.match(bug('assets', 'investigate-brief.md'), /no hypothesis, assertion or expected cause/);
  assert.match(bug('references', 'phases', 'p1-reproduce.md'), /`checks\.mjs brief subagents\/investigate-brief\.md/);
});

// Plan 056 slice 1b: an independent reader compares the ticket's steps and result with the whole spec.
test('the fidelity judge runs at G1, and its fail is a question to the owner', T, () => {
  const p1 = bug('references', 'phases', 'p1-reproduce.md');
  assert.match(p1, /`eos-reviewer`/);
  assert.match(p1, /`not performed` or `unclear`[^.]*item for the owner[^.]*never passes on its own/);
  assert.ok(fs.existsSync(path.join(CORE, 'evals', 'bug-resolution', 'fidelity-judge', 'case.yaml')), 'its eval case');
});

// Plan 075 slice 5: the go-ahead and the stops.
test('stop, print and wait is said once in messages.md, and the steps cite it', T, () => {
  assert.match(bug('references', 'messages.md'), /\*\*Stop, print and wait\*\*[^\n]*stop the run's processes \(\[R-OPS-01\]\), print, wait/);
});

test('the sheets open with the answer, drop the none line, and offer the ticket comment in one place', T, () => {
  const ship = bug('assets', 'ship.md');
  assert.match(ship, /Offer: a ticket comment[^\n]*`shared\/outward\.md` §2 says\. Unanswered, it is C/);
  assert.match(bug('assets', 'ticket-comment.md'), /Offered as `shared\/outward\.md` §2 says/);
  assert.match(bug('references', 'phases', 'p7-ship.md'), /offered as `shared\/outward\.md` §2 says/);
  assert.match(bug('references', 'phases', 'p2-diagnose.md'), /offered in one line and its body rendered to `ship\/ticket-comment\.md` as `shared\/outward\.md` §2 says/);
});

// Plan 075 slice 10a/10b: dated stories and tool names leave the rule text.
test('the bug text keeps no dated story, measured anecdote or machine-local tool term as a rule', T, (t) => {
  const terms = loadToolTerms();
  if (!terms) t.diagnostic('no machine-local tool-term list: the vendor-name part of this check is skipped here');
  for (const f of [['references', 'reproduction.md'], ['assets', 'ticket-comment.md']]) assert.deepEqual(toolTermLines(terms, `playbooks/bug-resolution/${f.join('/')}`, bug(...f)), [], `${f.join('/')}: a machine-local tool term (value withheld)`);
});
