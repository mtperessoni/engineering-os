// bug-resolution's structure and guards (plan 085 S4, outcome-contract §6): the contract's pieces, each proof bar and
// hard limit with its mechanism, the stops, the gates the tools read, the declared reads and links, and the shared
// interfaces the playbook relies on. Wording around them is free to change. Offline, read-only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadToolTerms, toolTermLines } from './tool-terms.mjs';
import { knowHowRows } from './phase.mjs';
import { phasesOf } from '../cockpit/sources/core.mjs';

const T = { timeout: 10000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const SKILL_DIR = path.join(CORE, 'playbooks', 'bug-resolution');
const read = (...p) => fs.readFileSync(path.join(CORE, ...p), 'utf8');
const bug = (...p) => read('playbooks', 'bug-resolution', ...p);
const shared = (f) => read('playbooks', '_shared', f);
// The run contract with its parts (plan 076 slice 6: §4d, the subagent records, lives in shared/subagents.md).
const contractText = () => `${shared('run-contract.md')}\n${shared('subagents.md')}`;
const frontmatter = (text) => text.split(/\r?\n---/)[0];
const section = (s, head) => (s.split(new RegExp(`^## ${head}\\s*$`, 'm'))[1] ?? '').split(/\n## /)[0];
const refs = () => fs.readdirSync(path.join(SKILL_DIR, 'references')).filter((f) => f.endsWith('.md')).map((f) => bug('references', f)).join('\n');

test('frontmatter: name, a description with its neighbours, and the keys a tool reads', T, () => {
  const fm = frontmatter(bug('SKILL.md'));
  assert.match(fm, /^name: bug-resolution$/m);
  const desc = fm.split(/^description:/m)[1] ?? '';
  for (const n of ['feature-development', 'pr-review', 'pr-feedback']) assert.match(desc, new RegExp(n), `the description names ${n} as the neighbour`);
  assert.match(fm, /eos-main-tier: "balanced"/);
  assert.match(fm, /eos-bindings: "[^"]*\brepro\b[^"]*\bfull_suite\b/);
  assert.match(fm, /eos-version: "0\.14\.0"/);
});

// Plan 076 slice 8 and plan 085: the five pieces first, the phase headings the cockpit reads, then Know-how and Example.
test('the contract: a goal, five pieces, phase headings, Know-how and Example, in order', T, () => {
  const s = bug('SKILL.md');
  const heads = [...s.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
  assert.deepEqual(heads.slice(0, 4), ['Done when', 'Hard limits', 'Gotchas', 'Stops']);
  assert.deepEqual(heads.slice(-2), ['Know-how', 'Example']);
  assert.match(s.split('## Done when')[0], /\*\*Goal\.\*\*/, 'a goal before Done when');
  assert.ok(!fs.existsSync(path.join(SKILL_DIR, 'references', 'phases')), 'no phase files (plan 085)');
});

test('Done when: the five outcomes, each proof bar with its tool, and the gate', T, () => {
  const done = section(bug('SKILL.md'), 'Done when');
  for (const o of ['Reproduction', 'Cause and attribution', 'The proof bars', 'Outward', 'Closed']) assert.match(done, new RegExp(`\\*\\*${o}`), o);
  assert.match(done, /\*\*Reproduction:\*\*[^\n]*second|\*\*Reproduction:\*\*[^\n]*other than its author/, 'confirmed by a second reader');
  assert.match(done, /`checks\.mjs g1` \(the ledger refuses a G1 pass[^)]*G2 pass/);
  assert.match(done, /\*\*P-AC:\*\*[^\n]*`checks\.mjs ac`/);
  assert.match(done, /\*\*P-DESIGN:\*\*[^\n]*`checks\.mjs design`/);
  assert.match(done, /\*\*P-REGRESSION:\*\*[^\n]*T-B1[^\n]*`checks\.mjs g4`[^\n]*`checks\.mjs review`/);
  assert.match(done, /refuses a G4 pass unless `checks\.mjs g4` and `checks\.mjs proof`/);
});

test('each hard limit names its mechanism, or says prose', T, () => {
  const limits = section(bug('SKILL.md'), 'Hard limits').split('\n').filter((l) => l.startsWith('- '));
  assert.ok(limits.length >= 5);
  for (const l of limits) assert.match(l, /Prose|`[^`]*\.mjs[^`]*`|`ask` permission|permission rules/, l.slice(0, 60));
  const has = (re, mech) => assert.ok(limits.some((l) => re.test(l) && mech.test(l)), String(re));
  has(/before the go-ahead answer/, /`checks\.mjs files`/);
  has(/symptom only/, /`ledger\.mjs` refuses the dispatch line[^\n]*`checks\.mjs brief`/); // a must-survive behaviour: a refusal, not a D13 report
  has(/\[R-OUT-01\]/, /`checks\.mjs outward`/);
  has(/\[R-SAFE-01\]/, /`checks\.mjs files`/);
  has(/\[R-ACCT-01\]/, /refuses credential-shaped values/);
  has(/exploit detail/, /Prose/);
});

// Plan 085 D4: two standing stops; the pre-flight, no reproduction and the handoff are asked at once or a sheet variant.
test('the stops: go-ahead and ship, the no-reproduction form, and the ask-at-once triggers', T, () => {
  const stops = section(bug('SKILL.md'), 'Stops');
  assert.deepEqual([...stops.matchAll(/^- \*\*(Go-ahead|Ship) \((G\d)\):\*\*/gm)].map((m) => m[2]), ['G2', 'G5']);
  const goAhead = stops.split('\n').find((l) => l.startsWith('- **Go-ahead')) ?? '';
  assert.match(goAhead, /standing answer/, 'the PR offered as a standing answer');
  assert.match(goAhead, /depth/, 'the depth proposed (outcome-contract §4)');
  assert.match(goAhead, /G-REPRO/, 'no reproduction is a go-ahead variant');
  assert.match(stops, /\*\*Ask at once\*\*/);
  assert.match(stops, /G-PRE[^\n]*only/);
  assert.match(stops, /G-HANDOFF/);
  assert.match(stops, /contract between repositories or a data model/);
});

// The cockpit draws lanes from the headings and their gates; progress.mjs and collect.mjs read these gate IDs.
test('the phase headings carry the gates the tools read', T, () => {
  const p = phasesOf(CORE)['bug-resolution'];
  assert.deepEqual(p.lanes.map((l) => l.key), ['S0', 'P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'F']);
  for (const [g, lane] of [['G-PRE', 'P1'], ['G1', 'P1'], ['G-REPRO', 'P1'], ['G-HANDOFF', 'P2'], ['G2', 'P3'], ['G4', 'P6'], ['G5', 'P7']]) assert.equal(p.gates[g], lane, g);
  assert.match(read('tools', 'cockpit', 'progress.mjs'), /'bug-resolution': \{ G1: 'reproduced', 'G-REPRO': 'reproduced', G2: 'approved', G4: 'verified', G5: 'shipped' \}/);
});

// Plan 086 S8: a gate is written as its outcome and the check that grades it (shared/gates.md §5), in no fixed grammar;
// the guard is that each gate the contract names is defined in a reference, with its type and its grader.
const gateIds = (text) => new Set([...text.matchAll(/\bG(?:-[A-Z]+|\d+(?:\.\d+)?)\b/g)].map((m) => m[0]));
const gateParagraph = (text, id) => text.split(/\r?\n/).find((l) => l.trimStart().startsWith(`**${id} (`)) ?? '';

test('every gate a phase heading or Stops line names is defined in a reference with its type and the check that grades it', T, () => {
  const s = bug('SKILL.md');
  const named = gateIds(`${[...s.matchAll(/^## P\d.*$/gm)].map((m) => m[0]).join('\n')}\n${section(s, 'Stops')}`);
  for (const g of ['G-PRE', 'G1', 'G-REPRO', 'G-HANDOFF', 'G2', 'G4', 'G5']) assert.ok(named.has(g), `${g} is named by a phase heading or the Stops`);
  const r = `${refs()}\n${shared('dod.md')}`;
  for (const g of named) assert.match(gateParagraph(r, g), new RegExp(`^\\s*\\*\\*${g.replace('.', '\\.')} \\((human|evidence|check)\\)\\.\\*\\*[^\\n]*Graded by `), `${g}: a reference paragraph with its type and its grader`);
  const graders = (g) => gateParagraph(r, g).split('Graded by ')[1] ?? '';
  for (const [g, checks] of [['G1', ['`checks.mjs g1`', '`ledger.mjs` refuses']], ['G4', ['`checks.mjs g4`', '`checks.mjs proof`', '`ledger.mjs` refuses']], ['G2', ['`ledger.mjs` refuses']]]) for (const c of checks) assert.ok(graders(g).includes(c), `${g} is graded by ${c}`);
});

test('every Know-how read exists, and every link and cited reference or asset resolves', T, () => {
  const s = bug('SKILL.md');
  const rows = knowHowRows(s);
  assert.ok(rows?.[0]?.reads.length >= 8);
  for (const { rel } of rows[0].reads) {
    const file = rel.startsWith('shared/') ? path.join(CORE, 'playbooks', '_shared', rel.slice(7)) : path.join(SKILL_DIR, rel);
    assert.ok(fs.existsSync(file), rel);
  }
  for (const f of ['intake.md', 'reproduction.md', 'diagnosis.md', 'evidence-records.md', 'go-ahead-to-finish.md']) assert.match(section(s, 'Know-how'), new RegExp(`references/${f.replace('.', '\\.')}`), f);
  for (const [, href] of s.matchAll(/\]\(([^)#\s]+)/g)) if (!/^https?:/.test(href)) assert.ok(fs.existsSync(path.join(SKILL_DIR, href)), href);
  for (const m of s.matchAll(/^\[[^\]]+\]: (\S+)$/gm)) assert.ok(fs.existsSync(path.join(SKILL_DIR, m[1])), m[1]);
});

// The briefs a tool renders: checks.mjs brief reads investigate-brief.md by name, and its guard sentence stays.
test('the reproducer brief holds only settled inputs, checked before the dispatch', T, () => {
  assert.match(bug('assets', 'investigate-brief.md'), /no hypothesis, assertion or expected cause/);
  assert.match(read('tools', 'run-state', 'checks.mjs'), /'bug-resolution', 'assets', 'investigate-brief\.md'/);
  assert.match(read('tools', 'run-state', 'ledger.mjs'), /const INVESTIGATE_BRIEF = 'investigate-brief\.md'/);
  for (const f of ['investigate-brief.md', 'diagnose-brief.md', 'fix-brief.md', 'fidelity-judge-brief.md']) assert.match(bug('assets', f), /^tier: (balanced|deep)$/m, f);
});

// Must-survive behaviours, as guards: each is held somewhere a run reads (plan 056, 072, 083).
test('the hard-won reproduction behaviours stay in the text a run reads', T, () => {
  const s = bug('SKILL.md');
  const r = bug('references', 'reproduction.md');
  assert.match(r, /a credential the app rejects\*\* is not a broken test, because no attempt fixes it/i);
  assert.match(r, /A second method past its ceiling stops the loop/);
  assert.match(r, /forced condition passes G1 only when[^.]*`PRE` item/i);
  assert.match(r, /Settings, roles, feature flags, tenant configuration and irreversible writes[^.]*\[R-SAFE-01\]/);
  assert.match(r, /rarer than 1 in 5 is not hunted[^|]*the owner chooses/, 'plan 083: a rare failure goes to the owner with the forcing option');
  assert.match(r, /`eos-reviewer`[^\n]*fidelity|fidelity[^\n]*`eos-reviewer`/i, 'the second reader');
  assert.match(bug('references', 'diagnosis.md'), /new `eos-investigator`/, 'the diagnosis from a fresh agent');
  assert.match(s, /noisiest output of the run: keep them in subagents/);
  assert.match(bug('references', 'intake.md'), /\| ID \| Kind \| Quote \| Source \|/, 'the Items table checks.mjs g1 and ac read');
  assert.match(bug('references', 'intake.md'), /never another tenant, role or record in its place/, 'plan 056: the pre-flight asks, never substitutes');
  const v = bug('references', 'go-ahead-to-finish.md');
  assert.match(v, /integration stays `probable`/, 'an intercepted row proves only the screen\'s handling');
  assert.match(v, /proves the changed server itself is never intercepted/);
  assert.match(bug('references', 'evidence-records.md'), /\| Item \| Kind \| Covered by \| Matches the ticket \|/);
  assert.ok(fs.existsSync(path.join(CORE, 'evals', 'bug-resolution', 'fidelity-judge', 'case.yaml')), 'eval case fidelity-judge');
  assert.ok(fs.existsSync(path.join(CORE, 'evals', 'bug-resolution', 'rare-failure-repro', 'key.md')), 'eval case rare-failure-repro');
});

test('the final verification runs the tools the proof cites', T, () => {
  const v = bug('references', 'go-ahead-to-finish.md');
  for (const cmd of ['verify.mjs checks', 'verify.mjs suite', 'checks.mjs ac <run> --write', 'checks.mjs files', 'checks.mjs outward', 'checks.mjs render']) assert.ok(v.includes(cmd), cmd);
  assert.match(bug('references', 'evidence-records.md'), /written only by `verify\.mjs`/);
  assert.match(bug('references', 'evidence-records.md'), /^\| Build \| \{build_cmd\} \|/m);
});

// Kept from the earlier version: shared texts and neighbours this playbook relies on (not its own wording).
test('the shared suite, build and exit rules the playbook cites hold', T, () => {
  const tests = read('docs', 'standards', 'working-defaults.md').split(/^## /m).find((s) => s.startsWith('8. ')) ?? '';
  assert.match(tests, /T-B1\. No full suite for a change that stays inside one module\./, 'plan 096: the owner\'s decision');
  assert.doesNotMatch(tests, /small fix/);
  assert.match(read('rules', 'index.md'), /^R-TEST-02: moved to `docs\/standards\/working-defaults\.md` §8 /m);
  assert.match(shared('workspace.md'), /`verify\.mjs suite` refuses to start while a `process` line of the run is still up/);
  assert.match(shared('workspace.md'), /A baseline is recorded as IDs \(`verify\.mjs ids`\)/);
  assert.match(shared('workspace.md'), /`verify\.mjs ids <test\|tsc\|lint> <output file>/);
  assert.match(shared('run-setup.md'), /`build_cmd`: none; the build runs only when bound/);
  assert.match(shared('estimating.md'), /suite's last known duration/);
  assert.match(read('playbooks', 'feature-development', 'references', 'tests.md'), /A `full_suite` bound as a skill or recipe runs through it, and its output reaches the row through `verify\.mjs suite record`[^\n]*never retyped/);
  assert.doesNotMatch(bug('assets', 'ship.md'), /^0\.s /m);
  assert.match(bug('assets', 'ship.md'), /test-only commits since it, unreviewed under G4's rule/);
  assert.doesNotMatch(shared('exceptions.md'), /the tracker, a login, an egress entry/);
  assert.match(read('playbooks', 'ticket-tester', 'references', 'checks-and-proofs.md'), /A credential the app rejects is `X-BLOCKED`/);
  assert.match(read('playbooks', 'ticket-tester', 'assets', 'prove-brief.md'), /`X-BLOCKED`/);
  const tt = read('playbooks', 'ticket-tester', 'references', 'checks-and-proofs.md');
  assert.match(tt, /A rejected login is `X-BLOCKED` and is not retried/);
  assert.doesNotMatch(tt, /A row failing on a selector, a login or the environment/);
  assert.match(read('rules', 'index.md'), /20 defaults[\s\S]*27 pack/);
  const b = shared('browser-testing.md');
  assert.match(bug('references', 'reproduction.md'), /explore live before writing the test, as `shared\/browser-testing\.md` §2 says[^\n]*\[R-OPS-03\]/);
  assert.match(b, /The agent always starts with the tool/);
  assert.match(b.split('## 2. Explore')[1] ?? '', /headless unless the owner asked in the session to watch/);
});

// Plan 098: structure only (EFF-36): the tests contract keeps its three purposes, every boundary with its reason, and the
// Done-when line that a reused or skipped result never shows as green; the efficiency lesson points to it.
test('the tests contract keeps its goal, each boundary with its reason, and the saving that never shows green', T, () => {
  const tests = read('docs', 'standards', 'working-defaults.md').split(/^## /m).find((s) => s.startsWith('8. ')) ?? '';
  for (const p of ['find the problem', 'prove it fixed', 'prove nothing else broke']) assert.ok(tests.includes(`**${p}**`), p);
  for (let n = 1; n <= 9; n++) {
    const line = tests.split('\n').find((l) => l.startsWith(`  - **T-B${n}. `)) ?? '';
    assert.match(line, / Why: /, `T-B${n} states its reason`);
  }
  assert.match(tests, /A saving never shows as green/);
  const eff = read('docs', 'standards', 'playbook-authoring', 'efficiency.md').split('\n').find((l) => l.startsWith('| EFF-40 |')) ?? '';
  assert.match(eff, /working-defaults\.md#8-tests/);
});

test('a detached tree belongs to one run', T, () => {
  const w = shared('workspace.md');
  assert.match(w, /`<main>-<subject>-<run>-base-<sha12>`/);
  assert.doesNotMatch(w, /every run at that base finds the same tree/);
});

test('the agent types exist, restricted, run a named skill, and the steps name them with no model', T, () => {
  const executor = frontmatter(read('agents', 'eos-executor.md'));
  const investigator = frontmatter(read('agents', 'eos-investigator.md'));
  const reviewer = frontmatter(read('agents', 'eos-reviewer.md'));
  assert.match(executor, /^tools: .*\bEdit\b/m);
  assert.match(reviewer, /^tools: Read, Grep, Glob, Bash$/m);
  for (const f of [executor, investigator]) assert.match(f, /^tools: .*\bSkill\b/m);
  for (const f of [executor, investigator, reviewer]) {
    assert.match(f, /^name: eos-/m);
    assert.match(f, /^maxTurns: \d+$/m);
    assert.match(f, /^eos-version: /m);
    assert.doesNotMatch(f.replace('mcp__browser__*', ''), /^tools: .*\b(Agent|mcp__\S*)\b/m);
  }
  assert.doesNotMatch(reviewer, /^tools: .*\bSkill\b/m);
});

test('each agent type names its model, and no dispatch to an eos-* type passes one (plan 065)', T, () => {
  for (const a of ['eos-executor.md', 'eos-reviewer.md', 'eos-investigator.md']) assert.match(frontmatter(read('agents', a)), /^model: (sonnet|opus|haiku|inherit|claude-(opus|sonnet|haiku)-\d+-\d+)$/m, `${a}: a value the harness accepts`);
  assert.match(frontmatter(read('agents', 'eos-executor.md')), /^model: claude-sonnet-5-5$/m);
  assert.match(frontmatter(read('agents', 'eos-reviewer.md')), /^model: claude-opus-5-5$/m);
  assert.match(frontmatter(read('agents', 'eos-investigator.md')), /^model: claude-opus-5-5$/m);
});

test('a blocker is asked at once, in any phase, and every reader of the exits gives one answer', T, () => {
  assert.match(read('rules', 'core.md'), /^R-ASK-01: /m);
  const x = shared('exceptions.md');
  const row = (id) => x.split(/\r?\n/).find((l) => l.startsWith(`| \`${id}\``)) ?? '';
  assert.match(row('X-BLOCKED'), /rejected/);
  assert.match(row('X-BLOCKED'), /Ask at once/);
  assert.doesNotMatch(row('X-ENV'), /the login fails/);
  assert.match(shared('ac-verify.md'), /A rejected login is `X-BLOCKED`/);
  assert.match(contractText(), /before anything else but a blocker the report names/);
  assert.match(shared('ac-verify.md'), /a missing variable is `X-BLOCKED`/);
  assert.match(bug('SKILL.md'), /`shared\/exceptions\.md`/);
  assert.match(read('rules', 'index.md'), /A scheduled job has nobody to ask/);
});

test('stop, print and wait is said once in messages.md', T, () => {
  assert.match(bug('references', 'messages.md'), /\*\*Stop, print and wait\*\*[^\n]*stop the run's processes \(\[R-OPS-01\]\), print, wait/);
});

test('the ticket comment is offered in one place', T, () => {
  assert.match(bug('assets', 'ship.md'), /Offer: a ticket comment[^\n]*`shared\/outward\.md` §2 says\. Unanswered, it is C/);
  assert.match(bug('assets', 'ticket-comment.md'), /Offered as `shared\/outward\.md` §2 says/);
});

test('the architecture says when delegation pays, and the lessons carry the numbers', T, () => {
  const eff = read('docs', 'standards', 'playbook-authoring', 'efficiency.md');
  assert.equal(eff.match(/^\| EFF-\d+ /gm).length, new Set(eff.match(/^\| EFF-\d+ /gm)).size, 'every EFF ID is used once');
});

// Plan 075 slice 10a/10b: dated stories and tool names leave the rule text.
test('the bug text keeps no machine-local tool term as a rule', T, (t) => {
  const terms = loadToolTerms();
  if (!terms) t.diagnostic('no machine-local tool-term list: the vendor-name part of this check is skipped here');
  for (const f of [['SKILL.md'], ['references', 'reproduction.md'], ['references', 'intake.md'], ['references', 'go-ahead-to-finish.md'], ['assets', 'ticket-comment.md']]) assert.deepEqual(toolTermLines(terms, `playbooks/bug-resolution/${f.join('/')}`, bug(...f)), [], `${f.join('/')}: a machine-local tool term (value withheld)`);
});
