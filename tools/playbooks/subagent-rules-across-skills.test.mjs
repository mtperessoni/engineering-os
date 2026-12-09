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

test('feature-development: the e2e subagent is an executor, and the main thread recognises a cut return', T, () => {
  const t = feature('references', 'tests.md');
  assert.match(t, /subagent of type `eos-executor` \(\[R-AGT-03\]/);
  assert.match(t, /starts with `ceiling`, or has no closing `report: done`/);
  assert.match(t, /goes to a new subagent with the same brief, .*`tests-2\.txt`, as contract §4b says\./, 'the hand-over follows the contract, with no cap of its own');
  assert.ok(t.indexOf('named as missing or rejected comes first') < t.indexOf('goes to a new subagent'), 'the blocker branch runs before the hand-over');
  assert.match(read('_shared', 'qa.md'), /The same failure twice after a named change is a gap at once/);
});

// Plan 066: the loop limits moved with their wording and values from the e2e brief of tests.md into the QA layer every
// caller dispatches; the return contract sits in the QA brief.
test('feature-development: the QA layer carries the loop limits, not only the type', T, () => {
  assert.match(feature('references', 'tests.md'), /Fill `\{skill\}\/shared\/qa-brief\.md` into `subagents\/tests-brief\.md`/);
  const brief = read('_shared', 'qa.md');
  assert.match(brief, /A screen is explored live, once, then its spec is written/);
  assert.match(brief, /headless is how the browser runs, never a reason to skip/i);
  assert.match(brief, /at most 5 attempts or 15 minutes per spec/i);
  assert.match(brief, /the stack's start not counted/);
  assert.match(brief, /the login step itself, with a fresh session/);
  assert.match(brief, /A 401 or 403 after the login is not this/);
  assert.match(brief, /never hunt for a record/i);
  const qb = read('_shared', 'qa-brief.md');
  assert.match(qb, /subagents\/\{name\}-state-<k>\.md/);
  assert.match(qb, /`ceiling`/);
  assert.match(qb, /exactly `report: done`/);
});

test('feature-development: map and review name their types, with the design connector as the map\'s exception', T, () => {
  const s = feature('SKILL.md');
  assert.match(s, /one subagent of type `eos-investigator`, read-only by its brief, because every later phase rests on the map \(`general-purpose` with `model: opus` and a prompt whose first line is `tier: deep` only when the ticket links a design/);
  assert.match(s, /One read-only subagent of type `eos-reviewer` over/);
  assert.match(s, /without its `review: done` line was cut, and one that lists checks not completed is unfinished/);
  assert.ok(s.indexOf('After any blocker it names') < s.indexOf('map-2.txt'), 'a blocker comes before the map hand-over');
  const m = feature('assets', 'map-brief.md');
  assert.match(m, /subagents\/map-state-<k>\.md/);
  assert.match(m, /exactly `report: done`/);
});

test('ticket-tester: every brief hands over at the ceiling and ends with the closing line', T, () => {
  for (const [brief, name] of [['plan-brief.md', 'plan'], ['prove-brief.md', '{name}'], ['fix-brief.md', 'fix-r<n>'], ['fix-b-brief.md', 'fix-r<n>']]) {
    const b = tester('assets', brief);
    assert.ok(b.includes(`subagents/${name}-state-<k>.md`), `${brief} names its state file`);
    assert.match(b, /60 calls by your count/, brief);
    assert.match(b, /`ceiling`/, brief);
    assert.match(b, /the last line, exactly `report: done`/, brief);
    assert.match(b, /in the state file at the ceiling/, `${brief}: a held process is handed over, not an order to stop it`);
  }
  assert.match(tester('assets', 'prove-brief.md'), /the detached trees the main thread made/);
  assert.match(tester('references', 'phases', 'p6-fix.md'), /Part B is a new subagent started from/);
});

test('ticket-tester: each dispatch names its type, and says why when the step needs what the executor lacks', T, () => {
  const plan = tester('references', 'phases', 'p1-plan.md');
  assert.match(plan, /`general-purpose` with `model: opus` and a prompt whose first line is `tier: deep`, because steps 4 and 11 read the tracker and the design through connectors/);
  const prove = tester('references', 'phases', 'p2-p4-prove.md');
  // Plan 061: P4 reads the design spec step 11 wrote, never the design tool; a team `ac_verify` skill runs in the executor.
  assert.match(prove, /subagent of type `eos-executor` \(when `ac_verify` is a team skill, the brief names it and the executor runs it/);
  assert.match(prove, /the main thread makes the detached trees first and the brief names them/);
  assert.match(prove, /a call its tools cannot make/);
  const fix = tester('references', 'phases', 'p6-fix.md');
  assert.match(fix, /Part A is of type `eos-investigator`[^\n]*part B is of type `eos-executor`[^\n]*When the `workspace` binding is a skill or has an `after:` skill, part B's brief names it/);
  assert.match(fix, /The proof subagent's type is step 14's/);
});

test('ticket-tester: the main thread reads a cut return as a hand-over, in every dispatch', T, () => {
  for (const f of ['p1-plan.md', 'p2-p4-prove.md', 'p6-fix.md']) {
    assert.match(tester('references', 'phases', f), /A cut return hands over as contract §4b says\./, f);
  }
  // Plan 073 slice 4b: the phase files cite the contract, which defines a cut return and the hand-over once.
  const c = read('_shared', 'subagents.md'); // §4d, a part of the run contract read at the first dispatch (plan 076)
  assert.match(c, /started its report with the word `ceiling`/);
  assert.match(c, /a return from such a type without it is a ceiling with no state file/);
  assert.match(c, /dispatches a new subagent of the same type with the same brief, that file and the next report's name/);
  assert.match(c, /reads the last report when the work ends/);
});

test('ticket-tester: a spec explores first, and proofs keep the stricter rerun', T, () => {
  const c = tester('references', 'checks-and-proofs.md');
  assert.match(c, /live in the browser tool, as `shared\/browser-testing\.md` says/);
  // Plan 073 slice 4b: the rule lives in R-TEST-05, which the file cites.
  assert.match(c, /Headless never skips it \(\[R-TEST-05\]\)/);
  // Plan 076: R-TEST-05's full text moved to browser-testing.md, beside its method.
  assert.match(read('_shared', 'browser-testing.md'), /\*\*The rule in full\*\*[^\n]*headless[^\n]*The agent always starts with the tool/);
  assert.ok(c.indexOf('live in the browser tool') < c.indexOf('**Writing a spec**'), 'exploring comes before writing');
  assert.match(c, /rerun once with the change named/, 'one rerun stays stricter than the ceiling of 5');
});

test('pr-review: the reader writes records, so it is an executor; the refuter only reads', T, () => {
  const s = review('SKILL.md');
  assert.match(s, /subagent of type `eos-investigator`, read-only by its brief, because it finds and refutes review findings and writes `evidence\/` files \(\[R-AGT-03\]; a `workspace` skill or `after:` skill is named in its brief\)/);
  assert.match(s, /After any blocker it names, a report that starts with `ceiling`/);
  assert.match(s, /starts with `ceiling`, or has no closing `report: done`/);
  const b = review('assets', 'reader-brief.md');
  assert.match(b, /subagents\/reader-\{n\}-state-<k>\.md/);
  assert.match(b, /exactly `report: done`/);
  const p = review('references', 'phases', 'p1-p3-find-refute.md');
  assert.match(p, /read-only refuter per PR, of type `eos-reviewer`, for/);
  assert.match(p, /without its `review: done` line was cut/);
});

test('pr-feedback: its optional review names the reviewer type', T, () => {
  const s = read('pr-feedback', 'SKILL.md');
  assert.match(s, /Add one `eos-reviewer` subagent over the diff/);
  assert.match(s, /no `review: done` line means cut: rerun it/);
});

test('each skill says which version holds these rules', T, () => {
  assert.match(feature('SKILL.md'), /eos-version: "0\.7\.0"/);
  assert.match(tester('SKILL.md'), /eos-version: "0\.10\.0"/);
  assert.match(review('SKILL.md'), /eos-version: "0\.6\.0"/);
  assert.match(read('pr-feedback', 'SKILL.md'), /eos-version: "0\.6\.0"/);
});

// Plan 057 slice 1: the worst e2e runs logged in on every runner command and restarted their servers. The harness rules
// are written once in ac-verify; since plan 067 they hold per tree and target for every browser proof, ticket-tester too.
// The run budget of runner commands was removed on 2026-11-18: uncalibrated, it only turned loops into owner stops; the
// per-spec limits of tests.md and R-TEST-03 hold the loop.
test('one login and one server are written once in ac-verify, with no run budget, and the e2e runners point to them', T, () => {
  const av = read('_shared', 'ac-verify.md');
  const s2 = av.slice(av.indexOf('## 2.'), av.indexOf('## 3.'));
  const h = s2.slice(s2.indexOf('**E2e harness**'));
  assert.ok(s2.includes('**E2e harness**'), 'the harness rules sit in §2, before the first item');
  // Plan 067: one rule for every browser proof, ticket-tester included, per tree and target (it needs a base stack).
  assert.match(h, /in every browser proof \(feature-development Tests §2, bug-resolution steps 9 and 20, ticket-tester steps 16 to 20\)/);
  assert.match(h, /\*\*One login per identity and target\*\*[^\n]*session state[^\n]*Every spec and rerun reuses it/);
  assert.match(h, /\*\*One server per tree and target\*\*[^\n]*every spec, rerun and ceiling hand-over[^\n]*restarted only when a code change must be served/);
  const t = feature('references', 'tests.md');
  const brief = read('_shared', 'qa.md');
  assert.match(brief, /\*\*One server per tree and target\*\*, \*\*One login per identity and target\*\*, \*\*Every wait for the network is bounded\*\*, \*\*A red that is not the assertion\*\* and, when the brief names a kit, \*\*Bound kit\*\*, in `shared\/ac-verify\.md` §2/, 'the harness bullets only, not all of §2 and §3');
  assert.doesNotMatch(brief, /ac-verify\.md` §2 and §3|session state/, 'the QA layer points to ac-verify, never restates it');
  assert.doesNotMatch(t, /ac-verify\.md` §2 and §3|session state/, 'tests.md points to ac-verify, never restates it');
  const p4 = read('bug-resolution', 'references', 'phases', 'p4-fix.md');
  const p6 = read('bug-resolution', 'references', 'phases', 'p6-verify.md');
  for (const [name, text] of [['ac-verify', av], ['tests.md', t], ['p4-fix', p4], ['p6-verify', p6]]) assert.doesNotMatch(text, /Run budget|runner budget|4 plus 2 per flow/, `${name} keeps no run budget`);
});

test('every browser runs headless unless the owner asks to watch: in the rule and in each brief that drives one', T, () => {
  const ops = fs.readFileSync(path.join(CORE, 'rules', 'core.md'), 'utf8').split('\n').find((l) => l.startsWith('R-OPS-03:'));
  assert.match(ops, /headless unless the owner asks to watch/i);
  assert.match(ops, /headed mode, a UI mode, a debugger or a pause call/);
  assert.doesNotMatch(read('_shared', 'ac-verify.md'), /may be headed/i, 'no playbook lets a first run open a window');
  assert.match(read('_shared', 'ac-verify.md'), /every browser run is headless/i);
  const briefs = [
    ['bug-resolution', 'investigate-brief.md'],
    ['bug-resolution', 'fix-brief.md'],
    ['feature-development', 'build-brief.md'],
    ['ticket-tester', 'prove-brief.md'],
    ['ticket-tester', 'fix-brief.md'],
    ['ticket-tester', 'fix-b-brief.md'],
  ];
  for (const [skill, brief] of briefs) {
    assert.match(read(skill, 'assets', brief), /every browser headless[^;]*\[R-OPS-03\]/i, `${skill}/assets/${brief}`);
  }
  assert.match(read('_shared', 'qa.md'), /headed only when the owner asked to watch/i);
});

// 2026-12-02 audit: 87 of 118 field dispatches passed `model: opus`, overriding the executor's tier, and fixes and maps
// fell to general-purpose on the main thread's Opus. The eos types are installed with Core and run a named skill, so a
// phase names its type with no fallback; general-purpose stays only for a connector, with its model and tier line.
test('no phase falls back to general-purpose for an eos type; a connector dispatch names its model and tier line', T, () => {
  const files = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.md')) files.push(p); } };
  walk(path.join(CORE, 'playbooks'));
  for (const f of files) {
    const t = fs.readFileSync(f, 'utf8');
    const rel = path.relative(CORE, f);
    assert.doesNotMatch(t, /where (that type|it|its type) is not installed|where not installed/, `${rel}: an installed-type fallback`);
    for (const line of t.split('\n').filter((l) => /`general-purpose`/.test(l))) {
      assert.match(line, /`model: (opus|sonnet)`[^\n]*`tier: (deep|balanced)`/, `${rel}: a general-purpose dispatch without its model and tier line`);
      assert.match(line, /connector/, `${rel}: general-purpose for something other than a connector`);
    }
  }
});

// Plan 074 slice 1: runs queue only on a single-holder resource; widths are project-overridable defaults.
test('several runs go side by side and queue only for a single-holder resource', T, () => {
  const c = read('_shared', 'run-contract.md');
  assert.match(c, /the runs go side by side\. Two runs queue only for a resource both need that one holder can have at a time/);
  assert.match(c, /A run against a deployed environment holds none of these, so it never waits for another run/);
  // Review 1/1: local stacks, builds and suites still never overlap across the session's runs.
  assert.match(c, /a local stack, a local build and a full suite never overlap the way `shared\/workspace\.md` §3 item 6 forbids, two local stacks never bind one port, and at most two local stacks run at once unless the environment map names another number/);
  assert.match(read('_shared', 'workspace.md'), /while a full suite of any run of the session is running/);
  assert.doesNotMatch(c, /their subagents in one queue: one at a time, or two at once/);
  const o = read('product', 'references', 'orchestration.md');
  assert.doesNotMatch(o, /16 GB machine/);
  assert.match(o, /unless the project's `overrides:` of \[R-AGT-01\] sets another width/);
  const d = fs.readFileSync(path.join(CORE, 'rules', 'delivery.md'), 'utf8');
  assert.match(d, /at most 2 executors unless the project's `overrides:` sets its width/);
  assert.match(read('_shared', 'estimating.md'), /\*\*Several subjects in one request\*\* run side by side/);
});

// Plan 074 slice 2: QA reuses an earlier base result only in the safe direction; stability N and the judge keep their bar.
test('QA reuses an earlier base result only where it cannot hide a cause, and Core names no repository fact', T, () => {
  assert.match(read('_shared', 'ac-verify.md'), /N of N headless runs at HEAD \(N at least 3; a bug uses its reproduction's N\)/);
  assert.match(read('bug-resolution', 'references', 'reproduction.md'), /N = max\(3, the k of the reproduction\)/);
  const q = read('_shared', 'qa.md');
  assert.match(q, /reuses that result as `shared\/ac-verify\.md` §3 says an earlier result stands/);
  assert.match(read('_shared', 'ac-verify.md'), /only a result that counts the failure as caused by the change stands/);
  assert.match(q, /\*\*The judge\*\*, only when the QA subagent returned a finding: with none/);
  const w = read('_shared', 'workspace.md');
  assert.doesNotMatch(w, /single sign-on|\bSSO\b|\bport \d{2,5}\b/i, 'a repository fact lives in its environment map, not in Core');
  // A named login provider as the example of the one allowed origin was such a fact (plan 074): the shape is "a/an/the <Name> login".
  const PROVIDER = /\b(?:an?|the) [A-Z][\w.-]* (?:login|sign-in)\b/;
  assert.match('the one an Acme login allows', PROVIDER, 'the pattern catches the old sentence shape');
  assert.doesNotMatch(w, PROVIDER, 'no login provider is named as an example');
});

// Plan 074 slice 3: machine and product facts come from the project's maps; CI and equivalent records are reused.
test('install check, wait bound and viewports come from the maps, and CI or equivalent records skip reruns', T, () => {
  const a = read('_shared', 'ac-verify.md');
  assert.match(a, /the environment map's install check, else the package manager's own/);
  assert.match(a, /at most 30 s, or the bound the environment map gives for a slow environment/);
  assert.match(read('ticket-tester', 'references', 'layout.md'), /the viewports `conventions\.md` names for the product, else 1440 pixels wide/);
  assert.match(read('_shared', 'browser-testing.md'), /flag off where the flag can be set/);
  assert.match(read('_shared', 'ac-verify.md'), /N of N headless runs at HEAD \(N at least 3; a bug uses its reproduction's N\)/);
  assert.match(read('feature-development', 'references', 'tests.md'), /unless a green CI status of this exact commit ran that suite/);
  // Review 2: a base tree stays per run (a shared one would take two builds), and a reused base result can only mark a failure introduced.
  assert.doesNotMatch(read('_shared', 'workspace.md'), /may share one detached tree/);
  const c = read('ticket-tester', 'references', 'checks-and-proofs.md');
  assert.match(c, /the subject's CI ran the test and failed it, and a green CI status of the base commit ran it too/);
  assert.match(c, /an earlier run's result for the test stands as `shared\/ac-verify\.md` §3 says; at another base only a pass stands, which can only make the failure `introduced`/);
  assert.match(c, /\*\*Copy\*\* each spec, with the files of its ticket folder it imports/);
  // Review 2: committed ticket specs stay out of area runs; a re-test adds a changed copy, never edits the tracked file.
  const r = read('e2e-kit', 'references', 'retro.md');
  assert.match(r, /writes the changed version beside it as `<name>\.r<N>\.<ext>`/);
  assert.match(r, /with every file of the ticket folder they import/);
  assert.match(read('e2e-kit', 'assets', 'kit-template', 'package.json'), /"area": "node scripts\/run\.mjs specs\/regression --grep"/);
});
