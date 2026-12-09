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
const rule = (file, id) => fs.readFileSync(path.join(CORE, 'rules', file), 'utf8').split(/\r?\n/).find((l) => l.startsWith(`${id}:`)) ?? '';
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

test('Ship names the host-sync merge it must recognise, which a size cap once cut (plan 059)', T, () => {
  assert.match(skill(), /A branch that moved on the host \(a base sync, such as a "Merged dev into" commit\)/);
});

test('it loads no contract machinery', T, () => {
  // The e2e subagent alone reads two harness bullets of ac-verify §2 (plan 057), and the map subagent its readiness
  // probe (plan 067); the main thread loads none of it.
  const allowed = ['the readiness probe of `{skill}/shared/ac-verify.md` §2'];
  for (const f of bundle()) assert.doesNotMatch(allowed.reduce((t, a) => t.replace(a, ''), read(f)), /run-contract|shared\/(sheets|outward|workspace|dod|exceptions|final-message|ac-verify|merged-subject)\.md/, f);
  assert.doesNotMatch(skill(), /checks\.mjs labels|go-ahead/i);
});

test('the phases keep the owner\'s order, with three stops', T, () => {
  const order = ['Read', 'Map', 'Plan', 'Build', 'Review', 'Validate', 'Tests', 'Ship', 'Finish'].map((p) => skill().indexOf(`## ${p}`));
  assert.ok(order.every((n) => n > 0), `a phase heading is missing: ${order}`);
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  const phase = (name, next) => skill().slice(skill().indexOf(`## ${name}`), skill().indexOf(`## ${next}`));
  for (const [name, next, gate] of [['Plan', 'Build', 'G1.9'], ['Validate', 'Tests', 'G-VALIDATE'], ['Ship', 'Finish', 'G4.4']]) {
    assert.match(phase(name, next), new RegExp(`${gate.replace('.', '\\.')} \`waiting\`[^.]*\\bstop\\b`), `${name} waits at ${gate} and stops`);
  }
});

test('the ok at validation is recorded, so a lost session resumes at the tests and not at the sheet', T, () => {
  const validate = skill().slice(skill().indexOf('## Validate'), skill().indexOf('## Tests'));
  assert.match(validate, /On the ok: an `answer` line, then G-VALIDATE `pass` with `next` `tests`/);
});

test('a resumed run reads its review lines, so it reuses the branch and keeps the round count', T, () => {
  const read2 = skill().slice(skill().indexOf('## Read'), skill().indexOf('## Map'));
  assert.match(read2, /`open: <run>` \(exit 1\): that run resumes as `shared\/resume\.md` says/, 'the resume procedure is loaded only when a run is open');
  assert.match(read2, /existing branch/);
  const resume = fs.readFileSync(path.join(CORE, 'playbooks', '_shared', 'resume.md'), 'utf8');
  assert.match(resume, /gate\|answer\|side_effect\|review\|process/, 'the ledger lines a resume reads, by grep');
  assert.match(resume, /stop it by its PID/, 'a server still open is stopped');
  assert.match(resume, /git -C <worktree> status --short/, 'work left uncommitted is seen');
});

test('a change asked at validation has a way out: its clean round is what passes the gate', T, () => {
  const validate = skill().slice(skill().indexOf('## Validate'), skill().indexOf('## Tests'));
  assert.match(validate, /G-VALIDATE passes when that round comes back clean/);
  assert.match(validate, /`evidence` `sheets\/validate\.md`/);
});

test('the pid reaches the ledger: the heredoc that records a server is unquoted', T, () => {
  const t = shared('qa.md');
  assert.match(t, /P=\$!/);
  assert.match(t, /--batch - <<EOF`[^\n]*"pid":\$P/);
});

test('review rounds outside Review count in the 3, and a run with none left asks', T, () => {
  const validate = skill().slice(skill().indexOf('## Validate'), skill().indexOf('## Tests'));
  assert.match(validate, /counted in the 3/);
  assert.match(validate, /ask now/);
  assert.match(read('references/tests.md'), /counted in the 3; none left, or a Critical or High in it: ask now/);
});

test('a fix to product code in the test phase gets the full suite again, so "clean" is true of what ships', T, () => {
  assert.match(read('references/tests.md'), /last fix that changed product code/);
});

test('the test subagent is told how to record its servers, and the rule allows it', T, () => {
  const t = shared('qa.md');
  assert.match(t, /process \{"command":[^}]*"event":"started","pid":/);
  assert.match(t, /"event":"stopped"/);
});

test('the closing message repeats each Done when item as met or not', T, () => {
  const finish = skill().slice(skill().indexOf('## Finish'));
  assert.match(finish, /`Done when` item, met or not, with its evidence/);
});

test('ticket-tester reads the plan this skill writes, not the files it no longer writes', T, () => {
  const plan = fs.readFileSync(path.join(CORE, 'playbooks', 'ticket-tester', 'references', 'test-plan.md'), 'utf8');
  const row = plan.split(/\r?\n/).find((l) => l.startsWith('| `plan` |')) ?? '';
  assert.match(row, /sheets\/plan\.md/);
  assert.doesNotMatch(plan, /work\/acceptance\.md|sheets\/go-ahead\.md/);
});

test('it runs on its own and asks when in doubt, never assuming', T, () => {
  assert.match(skill(), /\*\*Autonomy\.\*\*/);
  assert.match(skill(), /never assume/i);
  assert.match(skill(), /ask now/i);
});

test('review stops at the first round with no Critical or High, at most 3', T, () => {
  assert.match(skill(), /at most 3 rounds/i);
  assert.match(skill(), /first round with no Critical or High/i);
  // Plan 076: each playbook's round cap is written in review-brief.md, which R-REV-01 points to.
  assert.match(fs.readFileSync(path.join(CORE, 'playbooks', '_shared', 'review-brief.md'), 'utf8'), /`feature-development` runs at most 3 rounds and stops at the first with no Critical or High/);
});

test('e2e is written only in the test phase, and unit and integration stay test-first', T, () => {
  const build = skill().slice(skill().indexOf('## Build'), skill().indexOf('## Review'));
  assert.match(build, /failing (unit or integration )?test first/i);
  assert.match(build, /no e2e/i);
  assert.match(read('references/tests.md'), /no red run/i);
  assert.match(rule('core.md', 'R-TEST-01'), /feature-development/);
});

test('the test phase covers the whole API, the UI and every other test, with the suite once', T, () => {
  const t = read('references/tests.md');
  assert.match(t, /real API/i);
  assert.match(t, /e2e spec written once/);
  assert.match(t, /full suite once/i);
  assert.match(t, /Any fix whose diff changes a non-test file goes back to review for that diff only/);
});

test('the run records what the cockpit needs through batched appends', T, () => {
  assert.match(skill(), /--batch/);
  assert.match(skill(), /rev-parse/);
  assert.match(skill(), /Monitor/);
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

test('plan 057: the map writes edit points, starts from the ticket\'s verified pointers, and names data and login per AC', T, () => {
  const m = read('assets/map-brief.md');
  assert.match(m, /one line per change: `path:symbol:lines@sha12 — today: <what it does> — what changes — model to copy — test`/);
  assert.match(m, /`product-ticket` stamp/);
  assert.match(m, /replace only item 1's search/);
  assert.match(m, /[Ii]tems 3 and 4 run as always/);
  assert.match(m, /per AC, the record or seed .* and the identity it needs[^\n]*open question/);
  const read3 = skill().slice(skill().indexOf('## Read'), skill().indexOf('## Map'));
  assert.match(read3, /`Where in the code` and `Test data` sections/);
  const map = skill().slice(skill().indexOf('## Map'), skill().indexOf('## Plan'));
  assert.match(map, /type `eos-investigator`, read-only by its brief, because [^(]+\(`general-purpose` with `model: opus`/);
  const p = read('assets/plan.md');
  assert.match(p, /per AC, data \{record or seed\} and identity \{env-var name, set or unset\}/);
  assert.match(p, /could not name/);
});

test('plan 057: Build runs in one balanced-tier executor from its brief, continued for every later fix', T, () => {
  const b = read('assets/build-brief.md');
  for (const part of [/\*\*Goal\.\*\*/, /\*\*Acceptance items\.\*\*/, /\*\*Done when\*\*/, /at most 15 lines/, /exactly `report: done`/, /subagents\/build-lines\.txt/, /subagents\/build-state-<k>\.md/, /work\/impact-map\.txt/, /by range/, /as a gap/]) assert.match(b, part);
  const reads = b.slice(b.indexOf('**Read**'), b.indexOf('**Settled inputs'));
  assert.ok((reads.match(/^\d+\. /gm) ?? []).length <= 5, 'at most 5 paths');
  assert.match(b, /Write `ledger\.jsonl` \(but for your `process` lines, run contract §4\) or `state\.yaml`/);
  const build = skill().slice(skill().indexOf('## Build'), skill().indexOf('## Review'));
  assert.match(build, /`assets\/build-brief\.md`/);
  assert.match(build, /type `eos-executor` \(\[R-AGT-03\]\), its ID/);
  for (const kept of ['`.worktreeinclude`', 'setup step', '`repos.<key>`', 'base SHA', 'build-lines.txt']) assert.ok(build.includes(kept), `the main thread keeps ${kept}`);
  assert.match(build, /the map's SHA/);
  assert.match(build, /continued, never replaced/);
  assert.match(skill().slice(skill().indexOf('## Review'), skill().indexOf('## Validate')), /build subagent/);
  assert.match(skill().slice(skill().indexOf('## Validate'), skill().indexOf('## Tests')), /build subagent/);
  const t4 = read('references/tests.md');
  assert.match(t4.slice(t4.indexOf('## 4.'), t4.indexOf('## 5.')), /build subagent/);
  const eff = fs.readFileSync(path.join(CORE, 'docs', 'standards', 'playbook-authoring', 'efficiency.md'), 'utf8').split(/\r?\n/).find((l) => l.startsWith('| EFF-34 |')) ?? '';
  assert.match(eff, /feature-development's build/);
});

test('plan 057 review: every later fix has an owner, and the build lines pass the ledger', T, () => {
  const t = read('references/tests.md');
  const t4 = t.slice(t.indexOf('## 4.'), t.indexOf('## 5.'));
  assert.match(t4, /QA subagent, continued, restarts the server/);
  assert.match(t4, /a fix to a spec alone stays with the QA subagent/);
  const b = read('assets/build-brief.md');
  assert.match(b, /`host_id` the SHA git printed/);
  assert.match(b, /the main thread repairs a refused batch/);
  assert.doesNotMatch(b, /its output in `\{run\}\/evidence/);
  assert.match(b, /the command, exit code and failure message/);
  assert.match(b, /existing test fails before the first edit/);
  assert.match(read('assets/map-brief.md'), /`path:symbol:lines@sha12 — today: <what it does> — what changes — model to copy — test`/);
  const build = skill().slice(skill().indexOf('## Build'), skill().indexOf('## Review'));
  assert.match(build, /rewrites `subagents\/build-id\.txt`/);
  assert.match(build, /per continuation/);
  assert.match(build, /existing test fails before the first edit[^.]*asked now/);
  assert.match(skill().slice(skill().indexOf('## Review'), skill().indexOf('## Validate')), /Medium or Low is fixed once when cheap, by the build subagent in the same continuation/);
  // Plan 065: the dispatch names a deep type and why, never a model; the map is a dispatch.
  assert.match(skill().slice(skill().indexOf('## Map'), skill().indexOf('## Plan')), /`eos-investigator`, read-only by its brief, because every later phase rests on the map/);
  assert.doesNotMatch(skill().slice(skill().indexOf('## Map'), skill().indexOf('## Plan')), /Do it yourself/);
});

// Plan 056 slice 5: of 6 recorded runs, 3 condensed the ACs, 3 closed a proxy-proved AC as met, and 2 of 3 with a Zorkdesign
// frame compared no capture (one built with the design binding blocked).
const shared = (f) => fs.readFileSync(path.join(CORE, 'playbooks', '_shared', f), 'utf8');
const owner = /an `answer` line without `assumed: true`/;

test('plan 056: the intake copies each AC word for word with its test data, and a frame it cannot read is asked now', T, () => {
  const read3 = skill().slice(skill().indexOf('## Read'), skill().indexOf('## Map'));
  assert.match(read3, /each acceptance criterion word for word as `AC-<n>`, with its `Test data` line as precondition/);
  assert.match(read3, /A linked frame needs the `design` binding on the work account \(\[R-ACCT-01\]\)[^.]*: one that cannot read it is asked now/);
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
  assert.match(t, /- Design: when the ticket links a frame, one capture per frame at its width/);
  assert.match(t.slice(t.indexOf('## 5.')), /each frame's visual differences are one numbered question there too/);
});

// Plan 061 (audit of a feature run, 2026-11-18): about 95 of 242 minutes were rework. Layout was compared by eye against
// frame PNGs by executors without the design connector; the owner found three differences by hand that one design-context
// read settled at once.
test('plan 061: the design spec is read by values once, at the Map, and every later phase measures against it', T, () => {
  const parity = shared('design-parity.md');
  for (const part of [/## 1\. The design spec/, /## 2\. Building from it/, /## 3\. Measuring against it/, /## 4\. Differences/, /per-element read/, /radius per corner/, /`system`/, /rendered values through the adapter/, /scale 2/, /never reads the design tool/]) assert.match(parity, part);
  assert.match(parity, /owner's words decide/);
  const map = read('assets/map-brief.md');
  assert.match(map, /`\{skill\}\/shared\/design-parity\.md` §1/);
  assert.match(skill().slice(skill().indexOf('## Map'), skill().indexOf('## Plan')), /design spec/);
  const b = read('assets/build-brief.md');
  assert.match(b, /item 6/);
  const reads = b.slice(b.indexOf('**Read**'), b.indexOf('**Settled inputs'));
  assert.ok((reads.match(/^\d+\. /gm) ?? []).length <= 5, 'the spec adds no path to the build brief');
  const t = read('references/tests.md');
  assert.match(t, /- Design: when the ticket links a frame, one capture per frame at its width[^\n]*`\{skill\}\/shared\/design-parity\.md` §3/);
});

test('plan 061: a request to test an open PR is routed, and testing and completing it verifies first', T, () => {
  const read4 = skill().slice(skill().indexOf('## Read'), skill().indexOf('## Map'));
  assert.match(read4, /An open PR[^.]*holds the implementation[^.]*only to test[^.]*ticket-tester/);
  assert.match(read4, /\*\*Verify first\*\*, as `references\/verify-first\.md` says/);
  // Plan 075: the paragraph is read when its trigger holds; the always-read text carries only the pointer.
  const vf = read('references/verify-first.md');
  assert.match(vf, /^Read when: /m);
  assert.match(vf, /writes only item 6, the design spec[^\n]*`references\/tests\.md` §2[^\n]*before the rest of Map/);
  assert.match(vf, /intercepted/);
  assert.match(vf, /detached worktree[^\n]*specs left uncommitted/);
  assert.match(vf, /second Map dispatch keeps item 6/);
});

test('plan 075: Evaluation only and Verify first are read when their trigger holds; the always-read text carries no tier sentence, date or anecdote', T, () => {
  const ev = read('references/evaluation-only.md');
  assert.match(ev, /^Read when: the opening request has a paragraph `Owner's standing answers for this evaluation:`/m);
  assert.match(ev, /`sensitivity: public` and `pr_host: none`[^\n]*`standing: true`, outward items C/);
  assert.match(skill(), /references\/evaluation-only\.md/);
  assert.doesNotMatch(skill(), /sensitivity: public/, 'the evaluation paragraph is not in the always-read text');
  assert.doesNotMatch(skill(), /\/model sonnet|% cheaper|ran past its call ceiling|on 20\d\d-\d\d-\d\d/);
  assert.doesNotMatch(read('references/tests.md'), /saturated machine/);
});

test('plan 061: the plan asks once for every shared write, and never defaults against the owner\'s words', T, () => {
  const p = read('assets/plan.md');
  assert.match(p, /every record a proof creates on a shared environment/);
  assert.match(p, /owner decides/);
  assert.match(read('assets/map-brief.md'), /every record a proof creates on a shared environment/);
  assert.match(skill().slice(skill().indexOf('## Validate'), skill().indexOf('## Tests')), /not answered at the plan/);
});

test('plan 061: an environment fact the owner states is checked before Build', T, () => {
  const plan = skill().slice(skill().indexOf('## Plan'), skill().indexOf('## Build'));
  assert.match(plan, /states a fact about an environment[^.]*one read-only command before Build/);
});

test('plan 061: one build executor per repository, and a request after Finish is a new run', T, () => {
  const build = skill().slice(skill().indexOf('## Build'), skill().indexOf('## Review'));
  assert.match(build, /one per repository/);
  const fin = skill().slice(skill().indexOf('## Finish'));
  assert.match(fin, /after `status: done`[^.]*`r<N\+1>`/);
  assert.match(fin, /its own `report\.md`/);
  assert.match(fin, /Its plan is one item[^\n]*at G1\.9, shown, and it stops there/);
  assert.match(build, /`build-lines-<repo>\.txt`/);
});

// Plan 075 slice 6: a file the change needs inside the plan's modules is listed, not a stop; what adds behaviour, another
// module, another repository or a contract is the choice that stops. A follow-up and product's size S keep their review.
test('plan 075: a file inside the plan\'s modules is listed on the validate sheet and is no stop by itself', T, () => {
  const validate = skill().slice(skill().indexOf('## Validate'), skill().indexOf('## Tests'));
  assert.match(validate, /A file the change needs inside the plan's modules is listed on the sheet and is not a stop by itself/);
  assert.match(validate, /open choice \([^)]*a change that adds behaviour, another module, another repository or a contract beyond the plan/);
  assert.doesNotMatch(validate, /a file or defect outside the plan/);
});

test('plan 075: the map is a dispatch; a ticket that names its files and links no frame also gets its plan drafted by the same investigator', T, () => {
  const map = skill().slice(skill().indexOf('## Map'), skill().indexOf('## Plan'));
  assert.doesNotMatch(map, /always a dispatch|however small/);
  assert.match(map, /The map is a dispatch/);
  assert.match(map, /names the files it changes and links no design frame[^.]*same investigator also drafts the plan[^.]*`step` line/);
  const plan = skill().slice(skill().indexOf('## Plan'), skill().indexOf('## Build'));
  assert.match(plan, /Unless the map investigator already drafted it/);
});

test('plan 075: a follow-up run and its one review', T, () => {
  const fin = skill().slice(skill().indexOf('## Finish'));
  assert.match(fin, /A follow-up still gets its one review over its diff \(\[R-REV-01\]\)/);
});

test('plan 075: one answer line names the items it answers', T, () => {
  const plan = skill().slice(skill().indexOf('## Plan'), skill().indexOf('## Build'));
  assert.match(plan, /one `answer` line names the items it answers \(`items`\)/);
  assert.doesNotMatch(plan, /an `answer` line per item/);
});

test('plan 075: product\'s size-S route skips the plan and the executors but not its one review', T, () => {
  const p3 = fs.readFileSync(path.join(CORE, 'playbooks', 'product', 'references', 'phases', 'p3-build.md'), 'utf8');
  assert.match(p3, /Work of size S[^\n]*gets no plan and no build subagents[^\n]*It still gets its one review, by one `eos-reviewer` over its diff \(\[R-REV-01\]\)/);
});

test('plan 075: the plan sheet opens with what the owner decides and cites per-AC detail from the map by item', T, () => {
  const p = read('assets/plan.md');
  const at = (re) => p.search(re);
  const order = [/\*\*Goal:\*\*/, /\*\*Out of scope:\*\*/, /\*\*Slices:\*\*/, /\*\*Estimate:\*\*/, /\*\*Done when:\*\*/, /\*\*Open questions\*\*/, /\*\*Per AC:\*\*/, /\*\*Risks:\*\*/].map(at);
  assert.ok(order.every((n) => n >= 0), `a slot is missing: ${order}`);
  assert.deepEqual(order, [...order].sort((a, b) => a - b), 'the decision slots come before the reference slots');
  assert.match(p, /the owner-decides ones and those that change what is built come first/);
  assert.match(p, /AC-1 \{behaviour, in the ticket's words\}: map item \{n\}/);
  assert.doesNotMatch(p, /\*\*What changes, per AC/);
  const b = read('assets/plan-draft-brief.md');
  assert.match(b, /cite the map item that holds its files, change and test \(by item, never copied\)/);
  assert.match(b, /Leave no open question out/, 'every open question stays (R-ASK-01)');
});

test('plan 075: the ship sheet opens with its answer and offers the ticket comment in one line', T, () => {
  const ship = read('assets/ship.md');
  const slots = ship.split(/\r?\n/).filter((l) => l.startsWith('**'));
  assert.match(slots[0], /^\*\*Safe to ship:\*\* \{yes \| no\}, the answer to the choices below[^\n]*citing the evidence ID/);
  assert.match(ship, /Offer: a ticket comment\. Its body[^\n]*rendered only when you ask or the project's conventions say the team comments, and shown before it posts\. Unanswered, it is C\./);
  const s = skill().slice(skill().indexOf('## Ship'), skill().indexOf('## Finish'));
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
