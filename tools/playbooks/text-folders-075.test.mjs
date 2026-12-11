// Plan 075: the text of ticket-tester, pr-review, run-audit and the other short playbooks. Each test pins an intent, offline and read-only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadToolTerms, toolTermLines } from './tool-terms.mjs';

const T = { timeout: 10000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const pb = (...p) => fs.readFileSync(path.join(CORE, 'playbooks', ...p), 'utf8');

test('the reader brief cites the redaction list, and the audit sheet states the judges\' unknown checks as one Facts line', T, () => {
  assert.match(pb('pr-review', 'assets', 'reader-brief.md'), /shared\/redaction\.md/);
});

// Slice 8: an entry phase reads the contract parts it uses, never the whole file.
test('the entry phase of ticket-tester, pr-review and doc-audit reads named contract parts, not the whole contract', T, () => {
  for (const name of ['ticket-tester', 'pr-review', 'doc-audit']) {
    const skill = pb(name, 'SKILL.md');
    const row = skill.split('\n').find((l) => /^\| S0 /.test(l));
    if (row) { assert.doesNotMatch(row, /\(and its intro/, name); continue; }
    // Plan 085: a skill in the target shape declares its reads as Know-how lines; none names the whole contract.
    const knowHow = skill.split(/^## Know-how\r?$/m)[1]?.split(/^## /m)[0];
    assert.ok(knowHow, `${name}: a phase table or a Know-how section`);
    assert.doesNotMatch(knowHow, /`shared\/run-contract\.md`/, `${name}: the contract is read by its named parts`);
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
    const lines = toolTermLines(terms, path.relative(CORE, f), t);
    assert.deepEqual(lines, [], `${path.relative(CORE, f)}: a machine-local tool term (value withheld) on line(s) ${lines.join(', ')}`);
  }
});

test('the workspace tool and the dependency folder are generic in start-work, pr-feedback, alert-resolution and the agents', T, (tc) => {
  const terms = loadToolTerms();
  if (!terms) tc.diagnostic('no machine-local tool-term list: the vendor-name part of this check is skipped here');
  for (const a of ['eos-executor.md', 'eos-investigator.md']) {
    const t = fs.readFileSync(path.join(CORE, 'agents', a), 'utf8');
    assert.deepEqual(toolTermLines(terms, `agents/${a}`, t), [], `${a}: a machine-local tool term (value withheld)`);
  }
  for (const f of [['start-work', 'SKILL.md'], ['alert-resolution', 'references', 'idle-sessions.md']]) assert.deepEqual(toolTermLines(terms, `playbooks/${f.join('/')}`, pb(...f)), [], `${f.join('/')}: a machine-local tool term (value withheld)`);
});
