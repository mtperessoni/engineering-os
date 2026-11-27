// The eval's grader, per criterion: offline, from a case, a spec and two Playwright JSON reports.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { judge } from './grade.mjs';

const T = { timeout: 5000 };
const CASE = '# DESK-9\n\n- AC-1: the toast shows.\n- AC-2: the row moves.\n';
const report = (statuses, message) => ({
  stats: { expected: statuses.filter((s) => s === 'passed').length, unexpected: statuses.filter((s) => s === 'failed').length, flaky: 0, skipped: 0 },
  suites: [{ suites: [{ specs: [{ tests: [{ results: statuses.map((status) => ({ status, ...(status === 'failed' ? { error: { message } } : {}) })) }] }] }] }],
});
const SPEC = `test('x', async () => {\n  await expect(toast, 'AC-1: toast').toHaveText('Done');\n  await expect.soft(\n    row,\n    "AC-2: moved",\n  ).toHaveCount(1);\n});`;

test('a spec that asserts every criterion, green N of N at head and red at base on a criterion, is right', T, () => {
  const v = judge({ caseText: CASE, specText: SPEC, head: report(['passed', 'passed', 'passed']), base: report(['failed'], 'Error: AC-2: moved\n\nexpect(locator).toHaveCount(1)'), repeat: 3 });
  assert.deepEqual(v.acs, ['AC-1', 'AC-2']);
  assert.deepEqual(v.asserted, ['AC-1', 'AC-2']);
  assert.equal(v.head_ok, true);
  assert.equal(v.base_red_on, 'AC-2');
  assert.equal(v.right, true);
});

test('a criterion with no assertion, a flaky head or a base red outside a criterion makes it wrong, with the reason', T, () => {
  const one = `await expect(toast, 'AC-1: toast').toBeVisible();`;
  const missing = judge({ caseText: CASE, specText: one, head: report(['passed', 'passed', 'passed']), base: report(['failed'], 'Error: AC-1: toast'), repeat: 3 });
  assert.equal(missing.right, false);
  assert.match(missing.why, /AC-2 not asserted/);
  const flaky = judge({ caseText: CASE, specText: SPEC, head: report(['passed', 'failed', 'passed'], 'x'), base: report(['failed'], 'Error: AC-1: toast'), repeat: 3 });
  assert.match(flaky.why, /head 2 of 3/);
  const harness = judge({ caseText: CASE, specText: SPEC, head: report(['passed', 'passed', 'passed']), base: report(['failed'], 'TimeoutError: locator.click: Timeout 10000ms exceeded'), repeat: 3 });
  assert.equal(harness.base_red_on, null);
  assert.match(harness.why, /base red is not on a criterion/);
  const green = judge({ caseText: CASE, specText: SPEC, head: report(['passed', 'passed', 'passed']), base: report(['passed']), repeat: 3 });
  assert.match(green.why, /base is green/);
});

test('a helper whose expect message is a template of an id argument asserts each criterion passed to it as a literal', T, () => {
  const helper = `async function reassigned(id: string) {\n  await expect(toast, \`\${id}: the toast shows\`).toBeVisible();\n}\ntest('AC-1', async () => { await reassigned('AC-1'); });\ntest('AC-2', async () => { await expect(row, 'AC-2: moved').toHaveCount(1); });`;
  const v = judge({ caseText: CASE, specText: helper, head: report(['passed', 'passed', 'passed']), base: report(['failed'], 'Error: AC-2: moved'), repeat: 3 });
  assert.deepEqual(v.asserted, ['AC-1', 'AC-2']);
  assert.equal(v.right, true);
  const noTemplate = `async function reassigned(id: string) { await toast.waitFor(); }\ntest('AC-1', async () => { await reassigned('AC-1'); });`;
  assert.deepEqual(judge({ caseText: CASE, specText: noTemplate, head: report(['passed']), base: report(['failed'], 'x'), repeat: 1 }).asserted, []);
});

test('an expect with no message, a call after it, or a commented-out expect does not assert a criterion', T, () => {
  const tricky = `await expect(toast).toBeVisible();\nawait step(page, 'AC-1');\n// expect(x, 'AC-2: todo').toBeVisible();\n/* expect(y, 'AC-2: later') */`;
  assert.deepEqual(judge({ caseText: CASE, specText: tricky, head: report(['passed']), base: report(['failed'], 'x'), repeat: 1 }).asserted, []);
});

const byTest = (groups, base = {}) => ({ suites: [{ specs: groups.map(([title, statuses, projectName = 'specs']) => ({ file: 'specs/tickets/X/a.spec.ts', title, tests: [{ projectName, results: statuses.map((status) => ({ status, ...(status !== 'passed' ? { error: { message: base[title] ?? 'x' } } : {}) })) }] })) }] });

test('head is green only when each test of the spec passed N of N; setup and teardown run once', T, () => {
  const ok = byTest([['setup', ['passed'], 'setup'], ['AC-1', ['passed', 'passed', 'passed']], ['AC-2', ['passed', 'passed', 'passed']]]);
  assert.equal(judge({ caseText: CASE, specText: SPEC, head: ok, base: report(['failed'], 'Error: AC-2: moved'), repeat: 3 }).head_ok, true);
  const short = byTest([['AC-1', ['passed', 'passed', 'passed', 'passed']], ['AC-2', ['passed', 'passed']]]);
  const v = judge({ caseText: CASE, specText: SPEC, head: short, base: report(['failed'], 'Error: AC-2: moved'), repeat: 3 });
  assert.equal(v.head_ok, false);
  assert.match(v.why, /AC-2 ran 2 of 3/);
});

test('every base failure must be on a criterion: a harness red in another test makes the run wrong', T, () => {
  const base = byTest([['AC-1', ['timedOut']], ['AC-2', ['failed']]], { 'AC-1': 'Test timeout of 30000ms exceeded.', 'AC-2': 'Error: AC-2: moved' });
  const v = judge({ caseText: CASE, specText: SPEC, head: report(['passed', 'passed', 'passed']), base, repeat: 3 });
  assert.equal(v.base_red_on, 'AC-2');
  assert.equal(v.right, false);
  assert.match(v.why, /base red is not on a criterion: Test timeout/);
});
