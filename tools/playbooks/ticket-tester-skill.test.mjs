// Tests for playbooks/ticket-tester (plans 034, 076, 085): SKILL.md is the outcome contract in the target shape, its step and
// evidence IDs stay in one table (plan 086 D3), every path it declares exists, and the guards of the proof stay written.
// Structure and guards, never wording (plan 085 D12). Offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { knowHowRows } from './phase.mjs';

const T = { timeout: 5000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const SKILL = path.join(CORE, 'playbooks', 'ticket-tester');
const read = (...p) => fs.readFileSync(path.join(...p), 'utf8');
const idTable = () => read(SKILL, 'references', 'evidence-ids.md');
const section = (text, head) => text.split(new RegExp(`^## ${head}\\r?$`, 'm'))[1]?.split(/^## /m)[0] ?? '';
/** A path the skill names, resolved as an installed skill does: shared/ is playbooks/_shared/. */
const resolve = (rel) => rel.startsWith('shared/') ? path.join(CORE, 'playbooks', '_shared', rel.slice(7)) : path.join(SKILL, rel);

// Plan 086 S11a: the numbered steps are gone; their IDs stay as record names in references/evidence-ids.md (D3).
test('each step ID is written once, in the ID table, and every evidence ID a sheet, brief or reference cites is one of them', T, () => {
  assert.ok(!fs.existsSync(path.join(SKILL, 'references', 'phases')), 'no phase files (plan 086 S11a)');
  const table = idTable();
  const ids = [...table.matchAll(/^\| (S0\.\d+|P\d\.\d+|\d+) \|/gm)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'an ID is written once');
  // The table holds exactly the steps the skill had (tools/cockpit/sources/legacy-steps.json), each in the lane it had: a row deleted while no sheet cites it fails here.
  const legacy = JSON.parse(read(CORE, 'tools', 'cockpit', 'sources', 'legacy-steps.json'))['ticket-tester'];
  assert.deepEqual(Object.fromEntries(ids.map((id) => (id.includes('.') ? [id.split('.')[1], id.split('.')[0]] : [id, 'F']))), legacy, 'the ID table equals the legacy step index');
  const refs = fs.readdirSync(path.join(SKILL, 'references')).filter((f) => f.endsWith('.md')).map((f) => read(SKILL, 'references', f));
  const texts = [...fs.readdirSync(path.join(SKILL, 'assets')).map((f) => read(SKILL, 'assets', f)), ...refs].join('\n');
  const cited = [...texts.matchAll(/E-((?:S0|P\d)\.\d+)/g)].map((m) => m[1]);
  assert.ok(cited.length > 0);
  for (const id of cited) assert.ok(ids.includes(id), `${id}, cited as an evidence ID, is a row of references/evidence-ids.md`);
  for (const m of texts.matchAll(/E-(?:S0|P\d)\.\d+-[a-z]+/g)) assert.ok(table.includes(m[0]), `${m[0]} is named in the ID table`);
});

test('the frontmatter carries the trigger: what it produces, the owner\'s asks, and the neighbours that take the rest', T, () => {
  const fm = read(SKILL, 'SKILL.md').split(/^---\r?$/m)[1];
  assert.match(fm, /^name: ticket-tester\r?$/m);
  const desc = fm.split('description:')[1].split(/^\S/m)[0];
  assert.match(desc, /verdict/);
  for (const n of ['feature-development', 'bug-resolution', 'pr-review']) assert.match(desc, new RegExp(`Do not use when[^]*\\b${n}\\b`), n);
  for (const key of ['eos-main-tier', 'eos-bindings']) assert.match(fm, new RegExp(`${key}: "`), `${key}, which a tool reads`);
});

// Plan 076 and 085: the outcome contract opens SKILL.md, and each proof bar and hard limit names what holds it.
test('the contract: five pieces first, the three proof bars with their tools, limits with mechanisms, two standing stops', T, () => {
  const skill = read(SKILL, 'SKILL.md');
  const heads = [...skill.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim());
  assert.match(skill.split(/^## /m)[0], /\*\*Goal\.\*\*/, 'the goal and why open the body');
  assert.deepEqual(heads.slice(0, 4), ['Done when', 'Hard limits', 'Gotchas', 'Stops']);
  const done = section(skill, 'Done when');
  assert.match(done, /`checks\.mjs verdict <run>`/, 'the verdict is computed, never judged');
  for (const [bar, tools] of [['P-AC', ['verify\\.mjs checks --mode change --final', 'checks\\.mjs ac']], ['P-DESIGN', ['checks\\.mjs design']], ['P-REGRESSION', ['verify\\.mjs checks --mode change', 'shared/qa\\.md']]]) {
    const line = done.split(/\r?\n/).find((l) => l.includes(`**${bar}.**`)) ?? '';
    for (const t of tools) assert.match(line, new RegExp(`\`${t}\``), `${bar} names ${t}`);
  }
  assert.match(done, /\(G-GREEN\)[^\n]*T-B2/, 'a fix is proved as the tests contract says');
  const limits = section(skill, 'Hard limits').split(/\r?\n/).filter((l) => l.startsWith('- '));
  assert.ok(limits.length >= 5);
  for (const l of limits) assert.match(l, /Prose only|checks\.mjs|guard\.mjs|ledger/, `a mechanism, or "Prose only": ${l.slice(0, 60)}`);
  for (const id of ['G-FIX', 'R-TEST-03', 'R-SAFE-01', 'R-OUT-01', 'R-GIT-01']) assert.match(section(skill, 'Hard limits'), new RegExp(id));
  // The safety limits keep their mechanism and their bound (R-TEST-03: never loosened).
  const limitOf = (id) => limits.find((l) => l.includes(`[${id}]`)) ?? '';
  assert.match(limitOf('R-OUT-01'), /`checks\.mjs outward`/, 'the outward limit is held by checks.mjs outward');
  assert.match(limitOf('R-SAFE-01'), /deployed environment[^\n]*never production/, 'a deployed write needs its own answer, and production never');
  assert.match(limitOf('R-SAFE-01'), /`X-SAFETY`/, 'the deployed write stops as X-SAFETY');
  const gotchas = section(skill, 'Gotchas').split(/\r?\n/).filter((l) => l.startsWith('- '));
  for (const g of gotchas) assert.match(g, /\((plan \d+|run [\d-]+|EFF-\d+)\)\s*$/, `an origin tag: ${g.slice(0, 60)}`);
  const stops = section(skill, 'Stops');
  assert.equal([...stops.matchAll(/^- \*\*/gm)].length, 2, 'two standing stops: the go-ahead and the report');
  assert.match(stops, /\*\*Test plan go-ahead \(G-ASK\)\.\*\*[\s\S]*\*\*Report \(G-REPORT\)\.\*\*[\s\S]*Ask at once/);
});

// Plan 085, working-defaults §1: past 1.5x the estimate is a progress line in an attended run and a stop only unattended.
test('the budget is a stop only in an unattended run, in SKILL.md, the sheets and the fix loop', T, () => {
  // Plan 086 S3: the Stops line cites the rule's home instead of restating it, and the home keeps the attended/unattended split.
  assert.match(section(read(SKILL, 'SKILL.md'), 'Stops'), /`X-BUDGET`[^\n]*`docs\/standards\/working-defaults\.md` §1/);
  const home = fs.readFileSync(path.join(CORE, 'docs', 'standards', 'working-defaults.md'), 'utf8');
  assert.match(home, /unattended mode \(`--hyper`, another autonomous mode, a scheduled job\) it is a stop[^\n]*Otherwise the progress line says so and the work goes on/);
  for (const f of ['plan-sheet.md', 'fix-sheet.md', 'final-sheet.md']) assert.doesNotMatch(read(SKILL, 'assets', f), /stops? at \{stop_at_min\}/, f);
  assert.doesNotMatch(read(SKILL, 'references', 'fix-to-green.md'), /safety net \(\[R-SAFE-01\]\) or `stop_at_min` reopens/);
});

test('every path SKILL.md names exists, each Know-how line has its condition, and the gates the tools read stay in headings', T, () => {
  const skill = read(SKILL, 'SKILL.md');
  for (const m of skill.matchAll(/`((?:references|assets|shared)\/[\w./-]+\.md)(?: §[^`]+)?`/g)) assert.ok(fs.existsSync(resolve(m[1])), `${m[1]} exists`);
  const rows = knowHowRows(skill);
  assert.ok(rows?.[0]?.reads.length >= 6, 'the Know-how lines declare the reads');
  for (const r of rows[0].reads) assert.ok(fs.existsSync(resolve(r.rel)), `${r.rel} exists`);
  const heads = [...skill.matchAll(/^## ([SP]\d+|Finish)\b.*$/gm)].map((m) => m[0]).join('\n');
  for (const g of ['G-PLAN', 'G-ASK', 'G-BUILD', 'G-AC', 'G-REPORT', 'G-FIX', 'G-GREEN']) assert.match(heads, new RegExp(`\\b${g}\\b`), `${g} in a phase heading`);
  assert.doesNotMatch(skill, /^\d+\. \*\*/m, 'SKILL.md numbers no step');
});

test('the proof asks for less machine time and proves the same rows', T, () => {
  const proofs = read(SKILL, 'references', 'checks-and-proofs.md');
  assert.match(proofs, /whole repository when the diff touches root configuration/, 'a scoped check cannot pass a root config change unseen');
  const fix = read(SKILL, 'references', 'fix-to-green.md');
  assert.match(fix, /in a new detached tree at the fix HEAD/, 'a tree stays at the anchor, so a regression never reads as pre-existing');
  assert.match(fix, /A fix is proved at the commit that would be pushed/, 'the guard after a fix stays');
  // Plan 097 S5 review 7: every carried row still runs once in the final batch (plan 079 B3, the owner's 2026-12-10 point).
  assert.match(fix, /every other row[^\n]*carried: its spec runs once, in the final batch/);
  // Plan 097 round 2: a dev run's spec is stable only headless, with no failing run at the tested commit (or the PR head rule).
  assert.match(read(SKILL, 'references', 'checks-and-proofs.md'), /passing headless with no failing run of it at that commit[^\n]*PR head/);
});

// Plan 086 S8: a gate is written as its outcome and the check that grades it (shared/gates.md §5), in no fixed grammar.
test('every gate a phase heading or Stops line names is defined in a reference with its type and the check that grades it', T, () => {
  const skill = read(SKILL, 'SKILL.md');
  const named = new Set([...`${[...skill.matchAll(/^## ([SP]\d+|Finish)\b.*$/gm)].map((m) => m[0]).join('\n')}\n${section(skill, 'Stops')}`.matchAll(/\bG(?:-[A-Z]+|\d+(?:\.\d+)?)\b/g)].map((m) => m[0]));
  for (const g of ['G-PLAN', 'G-ASK', 'G-BUILD', 'G-AC', 'G-REPORT', 'G-FIX', 'G-GREEN']) assert.ok(named.has(g), `${g} is named by a phase heading or the Stops`);
  const refs = [...fs.readdirSync(path.join(SKILL, 'references')).filter((f) => f.endsWith('.md')).map((f) => read(SKILL, 'references', f))].join('\n');
  const paragraph = (id) => refs.split(/\r?\n/).find((l) => l.trimStart().startsWith(`**${id} (`)) ?? '';
  for (const g of named) assert.match(paragraph(g), new RegExp(`^\\s*\\*\\*${g} \\((human|evidence|check)\\)\\.\\*\\*[^\\n]*Graded by `), `${g}: a reference paragraph with its type and its grader`);
  const graders = (g) => paragraph(g).split('Graded by ')[1] ?? '';
  for (const [g, checks] of [['G-AC', ['`checks.mjs ac`', '`checks.mjs design`']], ['G-GREEN', ['`checks.mjs review`']], ['G-REPORT', ['`checks.mjs verdict`']]]) for (const c of checks) assert.ok(graders(g).includes(c), `${g} is graded by ${c}`);
});

test('after a fix the verdict and G-GREEN read the checks at the fix HEAD, so a red check never reads as PASS', T, () => {
  const fix = read(SKILL, 'references', 'fix-to-green.md');
  assert.match(fix, /^\*\*G-GREEN \(evidence\)\.\*\*[^\n]*build, lint and typecheck green or each failure in the baseline/m);
});

test('a failure in the re-test keeps its class, so an introduced failure left open still reads FAIL', T, () => {
  const fix = read(SKILL, 'references', 'fix-to-green.md');
  assert.match(fix, /Every failure row[^\n]*carries a class[^\n]*copied from `evidence\/checks\.md`/);
  assert.match(fix, /A baseline `flaky` row stays listed/);
  assert.match(fix, /a local-only failure is known: it gets a row in `evidence\/checks\.md`/, 'a local-only failure has a class to copy');
  assert.match(read(SKILL, 'references', 'checks-and-proofs.md'), /one row per failure of any check/, 'a lint or typecheck failure has a class to copy');
  assert.match(read(SKILL, 'assets', 'prove-brief.md'), /one per failure of any check/);
});

// Plan 061: the layout comparison measures against values read from the design tool, as feature-development does.
test('plan 061: the design reference is a spec by values, shared with feature-development', T, () => {
  const plan = read(SKILL, 'references', 'test-plan.md');
  assert.match(plan.split('\n').find((l) => l.startsWith('**Design source**')) ?? '', /shared\/design-parity\.md` §1/);
  const layout = read(SKILL, 'references', 'layout.md');
  assert.match(layout, /shared\/design-parity\.md` §3/);
  assert.match(layout, /\*\*Criterion against frame\*\*: each difference is a Medium D-row, asked as `shared\/design-parity\.md` §1 says: [^\n]*the criterion says \{[^\n]*the frame says \{[^\n]*\(owner decides\)/, 'a Medium D-row showing both sides, the rule cited from §1');
});

// Plan 074 slice 1: an earlier run's red at an equivalent base is reused, and no base stack starts for it.
test('a red at an equivalent base is reused, so a spec with one needs no local base stack', T, () => {
  const proofs = read(SKILL, 'references', 'checks-and-proofs.md');
  assert.match(proofs, /A spec the run writes or changes, and one with no such record, runs at a local base stack/);
});
