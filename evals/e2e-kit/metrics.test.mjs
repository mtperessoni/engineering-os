// The eval's metrics read a subagent transcript the way plan 067's audit did. Offline, synthetic transcript.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { metrics } from './metrics.mjs';

const T = { timeout: 5000 };
const at = (s) => `2026-11-26T10:${String(s).padStart(2, '0')}:00.000Z`;
const use = (min, id, name, command) => JSON.stringify({ type: 'assistant', timestamp: at(min), message: { id: `m${id}`, usage: { input_tokens: 10, output_tokens: 5, cache_creation_input_tokens: 100, cache_read_input_tokens: 1000 }, content: [{ type: 'tool_use', id: `t${id}`, name, input: command ? { command } : { file_path: 'x' } }] } });
const result = (min, id, body, err = false) => JSON.stringify({ type: 'user', timestamp: at(min), message: { content: [{ type: 'tool_result', tool_use_id: `t${id}`, is_error: err, content: body }] } });

test('counts calls before the first runner run, failed runs and failures before the first green', T, () => {
  const text = [
    JSON.stringify({ type: 'user', timestamp: at(0), message: { content: 'brief' } }),
    use(1, 1, 'Read'), result(1, 1, 'file'),
    use(2, 2, 'Grep'), result(2, 2, 'hits'),
    use(4, 3, 'PowerShell', 'npx playwright test specs/a.spec.ts'), result(5, 3, '1 failed\n0 passed'),
    use(6, 4, 'Edit'), result(6, 4, 'ok'),
    use(7, 5, 'PowerShell', 'npx playwright test specs/a.spec.ts --repeat-each 3'), result(9, 5, '3 passed'),
  ].join('\n');
  const m = metrics(text);
  assert.equal(m.calls, 5);
  assert.equal(m.calls_before_first_run, 2);
  assert.equal(m.min_before_first_run, 4);
  assert.equal(m.runner_invocations, 2);
  assert.equal(m.runner_failed, 1);
  assert.equal(m.failures_before_first_green, 1);
  assert.equal(m.reads, 2);
  assert.equal(m.wall_min, 9);
  assert.equal(m.new_work_tokens, 5 * 115);
});

test('the runner called through its cli.js counts as a runner invocation', T, () => {
  const m = metrics([use(0, 1, 'PowerShell', 'node node_modules/@playwright/test/cli.js test a.spec.ts'), result(1, 1, '1 passed')].join('\n'));
  assert.equal(m.runner_invocations, 1);
  assert.equal(m.runner_failed, 0);
});

test('a run with no runner command counts every call as before the first run', T, () => {
  const m = metrics([use(0, 1, 'Read'), result(1, 1, 'x')].join('\n'));
  assert.equal(m.runner_invocations, 0);
  assert.equal(m.calls_before_first_run, 1);
  assert.equal(m.min_before_first_run, null);
});

test('context read is the characters of every tool result; app-source reads exclude the app README', T, () => {
  const read = (min, id, file_path) => JSON.stringify({ type: 'assistant', timestamp: at(min), message: { id: `m${id}`, content: [{ type: 'tool_use', id: `t${id}`, name: 'Read', input: { file_path } }] } });
  const text = [
    read(1, 1, 'C:/Projects/engineering-os/evals/fixtures/desk-app/public/app.js'), result(1, 1, 'x'.repeat(1000)),
    read(2, 2, 'C:/Projects/engineering-os/evals/fixtures/desk-app/README.md'), result(2, 2, 'y'.repeat(300)),
    use(3, 3, 'Bash', 'cat C:/Projects/engineering-os/evals/fixtures/desk-app/server.mjs'), result(3, 3, 'z'.repeat(200)),
  ].join('\n');
  const m = metrics(text);
  assert.equal(m.context_chars, 1500);
  assert.equal(m.app_source_reads, 2);
});

test('a time window splits one transcript: the run before the retro message, the retro after it', T, () => {
  const text = [
    use(1, 1, 'Read'), result(1, 1, 'aaaa'),
    use(2, 2, 'PowerShell', 'npx playwright test a'), result(3, 2, '1 passed'),
    use(10, 3, 'Read'), result(10, 3, 'bb'),
    use(12, 4, 'Edit'), result(12, 4, 'c'),
  ].join('\n');
  const run = metrics(text, { until: at(5) });
  assert.equal(run.calls, 2);
  assert.equal(run.context_chars, 12);
  const retro = metrics(text, { since: at(5) });
  assert.equal(retro.calls, 2);
  assert.equal(retro.wall_min, 2);
  assert.equal(retro.runner_invocations, 0);
});

test('in a window, a line with no timestamp is counted in neither part', T, () => {
  const bare = JSON.stringify({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'tx', content: 'z'.repeat(50) }] } });
  const text = [use(1, 1, 'Read'), result(1, 1, 'aa'), bare, use(10, 2, 'Read'), result(10, 2, 'b')].join('\n');
  assert.equal(metrics(text, { until: at(5) }).context_chars + metrics(text, { since: at(5) }).context_chars, 3);
  assert.equal(metrics(text).context_chars, 53);
});

test('a failed invocation on a base port is the expected red, not a head failure', T, () => {
  const text = [
    use(1, 1, 'PowerShell', "$env:E2E_BASE_URL='http://127.0.0.1:4411'; npx playwright test a --repeat-each 3"), result(2, 1, '3 passed'),
    use(3, 2, 'PowerShell', "$env:E2E_BASE_URL='http://127.0.0.1:4404'; npx playwright test a"), result(4, 2, '1 failed'),
  ].join('\n');
  assert.equal(metrics(text).runner_failed_head, 1);
  assert.equal(metrics(text, { basePorts: ['4404'] }).runner_failed_head, 0);
});

// Iteration 4 (plan 071): the kit's own runner, the browser tool and how long a red takes.
test('the kit runner counts as a runner; browser-tool calls and the red and green durations are measured', T, () => {
  const text = [
    use(0, 1, 'mcp__browser__browser_navigate'), result(0, 1, 'ok'),
    use(1, 2, 'mcp__browser__browser_snapshot'), result(1, 2, 'tree'),
    use(1, 3, 'mcp__playwright__browser_take_screenshot'), result(1, 3, 'png'),
    use(2, 4, 'mcp__browser__browser_run_code_unsafe'), result(2, 4, 'ok'),
    use(3, 5, 'PowerShell', "$env:E2E_BASE_URL='http://127.0.0.1:4512'; npm run run -- specs/tickets/DESK-107 -x"), result(5, 5, 'failed specs/a.spec.ts:3\n1 failed'),
    use(6, 6, 'PowerShell', 'npm run run -- specs/tickets/DESK-107 --repeat-each 3'), result(7, 6, '3 passed'),
    use(8, 7, 'Bash', 'npm run session -- agent'), result(8, 7, 'login code'),
  ].join('\n');
  const m = metrics(text);
  assert.equal(m.runner_invocations, 2);
  assert.equal(m.runner_failed, 1);
  assert.equal(m.browser_calls, 4);
  assert.equal(m.browser_snapshots, 1);
  assert.equal(m.browser_screenshots, 1);
  assert.equal(m.browser_run_code, 1);
  assert.equal(m.calls_before_first_run, 4);
  assert.equal(m.red_s_median, 120);
  assert.equal(m.green_s_median, 60);
});
