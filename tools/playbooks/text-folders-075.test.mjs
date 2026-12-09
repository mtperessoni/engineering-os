// Plan 075: the text of ticket-tester, pr-review, run-audit and the other short playbooks. Each test pins an intent, offline and read-only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadToolTerms, toolTermLines } from './tool-terms.mjs';

const T = { timeout: 10000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const pb = (...p) => fs.readFileSync(path.join(CORE, 'playbooks', ...p), 'utf8');

// Slice 5: what the owner reads.
test('the ticket-tester final sheet opens with whether the ticket can move on, and each finding carries its attribution', T, () => {
  const sheet = pb('ticket-tester', 'assets', 'final-sheet.md');
  const slots = sheet.split('\n').filter((l) => l.trim() && !l.startsWith('#'));
  assert.match(slots[0], /^Can the ticket move on: \{yes \| no, because/);
  assert.match(sheet, /A defect: \{real \| not shown\}; the change causes it: \{caused \| already there\}; fix recommended:/);
  const step = pb('ticket-tester', 'references', 'phases', 'p5-verdict.md');
  assert.match(step, /Its first slot says whether the ticket can move on; each finding says whether it is a defect, whether the change causes it[^\n]*and the fix recommended, and the recommendation follows that attribution/);
});

test('the outside-the-project slot is written only with an item, in the ticket-tester and pr-review templates', T, () => {
  for (const f of [['ticket-tester', 'assets', 'final-sheet.md'], ['pr-review', 'assets', 'review-sheet.md']]) {
    assert.match(pb(...f), /\{Only with an item\} Outside the project:/, f.join('/'));
    assert.doesNotMatch(pb(...f), /Outside the project:[^\n]*\| none\}/, f.join('/'));
  }
  for (const f of [['ticket-tester', 'references', 'example-final-sheet.md'], ['pr-review', 'references', 'example-review-sheet.md']]) {
    assert.doesNotMatch(pb(...f), /^- Outside the project: none/m, f.join('/'));
  }
});

test('the reader brief cites the redaction list, and the audit sheet states the judges\' unknown checks as one Facts line', T, () => {
  assert.match(pb('pr-review', 'assets', 'reader-brief.md'), /shared\/redaction\.md/);
  assert.doesNotMatch(pb('pr-review', 'assets', 'reader-brief.md'), /run-contract\.md §4a/);
  const p3 = pb('run-audit', 'references', 'phases', 'p3-sheet.md');
  assert.match(p3, /are one Facts line: their count and where they are \(the verdict files\), not a list/);
  assert.doesNotMatch(pb('run-audit', 'assets', 'findings-sheet.md'), /^## Owner checks/m);
});

// Slice 8: an entry phase reads the contract parts it uses, never the whole file.
test('the entry phase of ticket-tester, pr-review and doc-audit reads named contract parts, not the whole contract', T, () => {
  for (const name of ['ticket-tester', 'pr-review', 'doc-audit']) {
    const row = pb(name, 'SKILL.md').split('\n').find((l) => /^\| S0 /.test(l));
    const reads = [...row.matchAll(/`shared\/run-contract\.md(?: §([^`]+))?`/g)].map((m) => m[1] ?? 'whole');
    assert.deepEqual(reads, ['intro', '1', '2', '4', '6', 'Before the first sheet', '8', '9'], name); // the parts phase.mjs prints, none in a parenthesis
    assert.doesNotMatch(row, /\(and its intro/, name);
  }
});

// Slices 10a and 10b: dated stories and tool, vendor and ecosystem names leave the rule text of these folders (adapters stay).
test('the ticket-tester rule text names no machine-local tool term and no dated story', T, (t) => {
  const terms = loadToolTerms();
  if (!terms) t.diagnostic('no machine-local tool-term list: the vendor-name part of this check is skipped here');
  const dir = path.join(CORE, 'playbooks', 'ticket-tester');
  const files = [];
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.md') && files.push(path.join(d, e.name))));
  walk(dir);
  for (const f of files.filter((x) => !x.endsWith('SKILL.md'))) {
    const t = fs.readFileSync(f, 'utf8');
    assert.doesNotMatch(t, /^.*Why: on 20\d\d-|Why: one audited run/m, path.relative(CORE, f));
    const lines = toolTermLines(terms, path.relative(CORE, f), t);
    assert.deepEqual(lines, [], `${path.relative(CORE, f)}: a machine-local tool term (value withheld) on line(s) ${lines.join(', ')}`);
  }
  assert.match(pb('ticket-tester', 'references', 'checks-and-proofs.md'), /Every status the host adapter reads as green/);
  assert.match(pb('ticket-tester', 'references', 'checks-and-proofs.md'), /viewports come from the project maps and the design's frames, and a silent map is an open question at the plan/);
  assert.match(pb('ticket-tester', 'references', 'test-plan.md'), /the grooming state of the ticket, where the project's map names it/);
});

test('the workspace tool and the dependency folder are generic in start-work, pr-feedback, alert-resolution and the agents', T, (tc) => {
  const terms = loadToolTerms();
  if (!terms) tc.diagnostic('no machine-local tool-term list: the vendor-name part of this check is skipped here');
  assert.match(pb('start-work', 'SKILL.md'), /ask the owner to reopen the session in that project/);
  assert.match(pb('alert-resolution', 'references', 'idle-sessions.md'), /its tab in the owner's workspace tool stays open/);
  assert.match(pb('pr-feedback', 'SKILL.md'), /the owner made it in their workspace tool for this ticket/);
  for (const a of ['eos-executor.md', 'eos-investigator.md']) {
    const t = fs.readFileSync(path.join(CORE, 'agents', a), 'utf8');
    assert.match(t, /the main checkout's installed dependencies/, a);
    assert.deepEqual(toolTermLines(terms, `agents/${a}`, t), [], `${a}: a machine-local tool term (value withheld)`);
  }
  for (const f of [['start-work', 'SKILL.md'], ['alert-resolution', 'references', 'idle-sessions.md']]) assert.deepEqual(toolTermLines(terms, `playbooks/${f.join('/')}`, pb(...f)), [], `${f.join('/')}: a machine-local tool term (value withheld)`);
});
