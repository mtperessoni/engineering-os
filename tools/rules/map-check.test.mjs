// Offline tests for map-check (slice 0.3). Synthetic fixtures only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { check, ruleIds, parseTable } from './map-check.mjs';

const T = { timeout: 10000 };
const ids = ruleIds(['R-AAA-01: one rule.\nR-BBB-02: another rule.\nnot a rule line\n']);
const instr = '<!-- start marker here -->\n\n## Section heading\n- First instruction line\n- Second instruction line\n';
const row = (n, s, m) => `| ${n} | ${s} | ${m} |\n`;
const good = row(1, '<!-- start marker', 'drop: marker removed in 0.4') + row(3, 'Section heading', 'drop: heading only')
  + row(4, 'First instruction line', 'R-AAA-01') + row(5, 'Second instruction line', 'R-BBB-02');

test('ruleIds reads only "ID: sentence" lines', T, () => assert.deepEqual([...ids], ['R-AAA-01', 'R-BBB-02']));
test('parseTable keeps numbered rows only', T, () => assert.equal(parseTable('| Line | x | y |\n|---|---|---|\n' + good).length, 4));
test('100 % when every non-blank line maps once', T, () => {
  const r = check({ instructions: instr, table: good, ids });
  assert.equal(r.pct, 100); assert.deepEqual(r.errors, []);
});
test('an unmapped line fails', T, () => {
  const r = check({ instructions: instr, table: good.replace(/\| 5 .*\n/, ''), ids });
  assert.ok(r.pct < 100); assert.match(r.errors.join('\n'), /line 5: not in the table/);
});
test('a line mapped twice fails', T, () => {
  const r = check({ instructions: instr, table: good + row(4, 'First instruction line', 'R-BBB-02'), ids });
  assert.match(r.errors.join('\n'), /mapped more than once/);
});
test('an unknown rule ID fails', T, () => {
  const r = check({ instructions: instr, table: good.replace('R-BBB-02', 'R-ZZZ-09'), ids });
  assert.match(r.errors.join('\n'), /not a rule in rules/);
});
test('two IDs in one cell fail', T, () => {
  const r = check({ instructions: instr, table: good.replace('R-BBB-02', 'R-BBB-02, R-AAA-01'), ids });
  assert.ok(r.pct < 100);
});
test('a drop without a reason fails', T, () => {
  const r = check({ instructions: instr, table: good.replace('drop: heading only', 'drop:'), ids });
  assert.ok(r.pct < 100);
});
test('a stale "starts with" cell fails', T, () => {
  const r = check({ instructions: instr + '- Third line\n', table: good + row(6, 'Different text here', 'R-AAA-01'), ids });
  assert.match(r.errors.join('\n'), /does not match the line/);
});
test('a row for a blank line fails', T, () => {
  const r = check({ instructions: instr, table: good + row(2, 'Nothing is here', 'R-AAA-01'), ids });
  assert.match(r.errors.join('\n'), /blank or past the end/);
});
test('CRLF input is handled', T, () => {
  const r = check({ instructions: instr.replace(/\n/g, '\r\n'), table: good, ids });
  assert.equal(r.pct, 100);
});
