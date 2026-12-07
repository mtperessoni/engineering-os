// Plan 073 slice 4, One rulebook ([R-SSOT-01], plan Structure principle 1): each rule lives once, in `rules/*.md`
// or the one `_shared` file that owns it, and every other file cites its ID or file section. Two checks:
// 1. M-13 (`tools/doc-audit/check.mjs`, `dup-sentence`): no normalised sentence of 60+ characters in two files of the scope.
// 2. RULES: a rule restated in other words, found by a fingerprint of its wording, outside its canonical file.
// An ID citation (`[R-AGT-02]`, `contract §4b`) matches neither. A restatement kept on purpose is in KEEP, with its reason.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { audit } from '../doc-audit/check.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const T = { timeout: 30000 };

// The scope, by slice: 4a below; slices 4b and 4c append their playbook folders.
export const SCOPE = [
  'rules', 'playbooks/_shared', 'playbooks/bug-resolution',
  // 4b
  'playbooks/feature-development', 'playbooks/ticket-tester', 'playbooks/pr-review', 'playbooks/pr-feedback',
  // 4c
  'agents/eos-executor.md', 'agents/eos-investigator.md', 'agents/eos-reviewer.md',
  'playbooks/alert-resolution', 'playbooks/cron', 'playbooks/doc-audit', 'playbooks/e2e-kit', 'playbooks/housekeeping',
  'playbooks/product', 'playbooks/product-html', 'playbooks/product-ticket', 'playbooks/run-audit', 'playbooks/start-work',
];

// Each rule restated in other words: its fingerprint, and the file or files it lives in.
export const RULES = [
  { id: 'ceiling', rule: 'subagent ceiling, as a count ([R-AGT-02], contract §4b)', re: /\b60 calls by (?:your|its) (?:own )?count\b|\breach 60 calls\b/i,
    canonical: ['rules/delivery.md', 'playbooks/_shared/run-contract.md'] },
  { id: 'no-new-red', rule: 'a changed regression test needs no new red only when no executed line changes', re: /changes? no executed line/i,
    canonical: ['playbooks/bug-resolution/assets/fix-brief.md'] },
  { id: 'main-checkout-recheck', rule: 'main checkouts snapshot (E-S5) and its recheck at each hand-back', re: /main checkouts?[^.]{0,40}\b(?:as (?:recorded )?in|against) E-S5|recheck(?:ed)? (?:each|the) main checkouts?/i,
    canonical: ['playbooks/bug-resolution/references/phases/p0-start.md'] },
  { id: 'labels', rule: 'labels on every fact line ([R-EVID-01], sheets.md Labels)', re: /ends? with ["`]?\(confirmed, E-<id>\)|labels? \(contract §7\) reach/i,
    canonical: ['playbooks/_shared/sheets.md'] },
  { id: 'defaults-line', rule: 'the final message repeats the sheet\'s Defaults taken and deviations line', re: /repeats the (?:sheet's )?Defaults taken and deviations line/i,
    canonical: ['playbooks/_shared/sheets.md'] },
];

// Restatements kept on purpose: a file pattern, the rule's id (or `dup-sentence`), and why.
export const KEEP = [
  { rule: 'dup-sentence', re: /^playbooks\/_shared\/host-(github|bitbucket)\.md$/,
    why: 'a run reads only the host file its project binds, so each host file stays whole' },
  { rule: 'dup-sentence', re: /^playbooks\/(bug-resolution|feature-development|ticket-tester|pr-review)\/assets\/[\w-]+-brief\.md$/,
    why: 'a brief is rendered whole as one subagent\'s prompt, and that subagent reads no other brief' },
  { rule: 'dup-sentence', re: /^playbooks\/(_shared\/qa|bug-resolution\/references\/phases\/p6-verify)\.md$/,
    why: 'the no-hunt line is read by two agents (the fix agent at step 20, the QA agent), each from its own file only' },
  { rule: 'labels', re: /^playbooks\/feature-development\/assets\/plan-draft-brief\.md$/,
    why: 'the brief is the plan drafter\'s whole prompt, and the sheet it drafts must pass the label check of the G1.9 append' },
  { rule: 'labels', re: /^playbooks\/feature-development\/SKILL\.md$/,
    why: 'feature-development\'s main thread loads no shared sheet file (feature-development-skill.test.mjs, "it loads no contract machinery"), so its one label line is its whole rule' },
  { rule: 'dup-sentence', re: /^playbooks\/(ticket-tester|pr-review)\/references\/phases\/s0-start\.md$/,
    why: 'step 0 of each playbook gives its own contract read order, and a run reads only its own playbook\'s S0' },
  { rule: 'dup-sentence', re: /^agents\/eos-(executor|investigator)\.md$/,
    why: 'an agent file is its subagent\'s whole system prompt, and a subagent loads only its own type' },
  { rule: 'dup-sentence', re: /^playbooks\/e2e-kit\/(references\/api-kit|assets\/kit-template\/docs\/capabilities\/api)\.md$/,
    why: 'the kit template is copied whole into the project\'s kit, whose readers never open Core\'s references' },
  { rule: 'dup-sentence', re: /^playbooks\/product-ticket\/references\/tracker-(jira|clickup)\.md$/,
    why: 'a run reads only the tracker file its project binds, so each tracker file stays whole' },
  { rule: 'ceiling', re: /^playbooks\/((bug-resolution|feature-development|ticket-tester|pr-review)\/assets\/[\w-]+-brief|_shared\/qa-brief|_shared\/qa)\.md$/,
    why: 'the brief is the subagent\'s prompt, and a ceiling not stated there as a count was passed (limits.md §1: reports at 62 to 110 calls)' },
];

const kept = (rule, ...files) => KEEP.some((k) => k.rule === rule && files.every((f) => k.re.test(f)));

function mdFiles(rel) {
  const abs = path.join(root, rel);
  if (!fs.statSync(abs).isDirectory()) return [rel];
  return fs.readdirSync(abs, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? mdFiles(`${rel}/${e.name}`) : e.name.endsWith('.md') ? [`${rel}/${e.name}`] : []);
}

test('no sentence is restated word for word across the scope (M-13)', T, () => {
  const { findings } = audit({ root, inputs: SCOPE, terms: false });
  const dups = findings.filter((f) => f.check === 'dup-sentence')
    .map((f) => ({ at: `${f.file}:${f.line}`, file: f.file, other: /also in ([^:]+):/.exec(f.message)?.[1], msg: f.message }))
    .filter((d) => !kept('dup-sentence', d.file, d.other));
  assert.deepEqual(dups.map((d) => `${d.at} ${d.msg}`), []);
});

test('no rule is restated in other words outside its canonical file', T, () => {
  const out = [];
  for (const file of SCOPE.flatMap(mdFiles)) {
    if (/\/example-[^/]*$/.test(file)) continue; // a filled example repeats its template by design
    fs.readFileSync(path.join(root, file), 'utf8').split(/\r?\n/).forEach((line, i) => {
      for (const r of RULES) {
        if (!r.re.test(line) || r.canonical.includes(file) || kept(r.id, file)) continue;
        out.push(`${file}:${i + 1} restates "${r.rule}"; cite ${r.canonical.join(' or ')} instead`);
      }
    });
  }
  assert.deepEqual(out, []);
});

test('every canonical file still states its rule, and the scope lists folders that exist', T, () => {
  for (const r of RULES) assert.ok(r.canonical.some((f) => r.re.test(fs.readFileSync(path.join(root, f), 'utf8'))), r.rule);
  for (const s of SCOPE) assert.ok(fs.existsSync(path.join(root, s)), s);
  // A KEEP entry names its rule by id, so rewording a rule's description never silently drops the exemption.
  const ids = new Set(['dup-sentence', ...RULES.map((r) => r.id)]);
  assert.equal(ids.size, RULES.length + 1, 'every RULES entry has its own id');
  for (const k of KEEP) assert.ok(ids.has(k.rule), `KEEP names an unknown rule id: ${k.rule}`);
});
