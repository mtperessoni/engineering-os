import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { transcriptSlice, deriveFacts } from './derive.mjs';

const T = { timeout: 5000 };
const human = (ts, text) => ({ type: 'user', timestamp: ts, origin: { kind: 'human' }, message: { content: text } });
const asst = (ts, ...content) => ({ type: 'assistant', timestamp: ts, message: { content } });
const result = (ts, id, text, extra = {}) => ({ type: 'user', timestamp: ts, message: { content: [{ type: 'tool_result', tool_use_id: id, content: text, ...extra }] } });
const use = (id, name, input) => ({ type: 'tool_use', id, name, input });
const note = (ts, body) => ({ type: 'user', timestamp: ts, message: { content: [{ type: 'text', text: `<task-notification>${body}</task-notification>` }] } });

test('transcriptSlice reads from an offset and leaves a partial last line for the next read', T, () => {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'derive-')), 's.jsonl');
  const a = JSON.stringify(human('2026-12-02T10:00:00Z', 'go')); const b = JSON.stringify(human('2026-12-02T10:01:00Z', 'yes'));
  fs.writeFileSync(f, `${a}\n${b}\n{"type":"us`);
  const first = transcriptSlice(f, 0);
  assert.equal(first.records.length, 2);
  assert.equal(first.end, Buffer.byteLength(`${a}\n${b}\n`));
  const again = transcriptSlice(f, first.end);
  assert.deepEqual(again.records, []);
  assert.equal(again.end, first.end);
});

test('deriveFacts: owner turns, a background dispatch with its answer, a background task stopped, outward commands, last text', T, () => {
  const recs = [
    human('2026-12-02T10:00:00Z', 'me retorne o pr pronto'),
    asst('2026-12-02T10:00:05Z', use('a1', 'Agent', { subagent_type: 'eos-executor', description: 'Reproduce', prompt: 'brief text', run_in_background: true })),
    result('2026-12-02T10:00:06Z', 'a1', 'Async agent launched successfully.'),
    asst('2026-12-02T10:00:10Z', use('b1', 'Bash', { command: 'node static.js build 3000', run_in_background: true })),
    result('2026-12-02T10:00:11Z', 'b1', 'Command running in background with ID: bk42. Output is being written to: x'),
    note('2026-12-02T10:14:00Z', '<task-id>t9</task-id><tool-use-id>a1</tool-use-id><status>completed</status><result>red 3/3 at base</result>'),
    asst('2026-12-02T10:15:00Z', use('s1', 'TaskStop', { task_id: 'bk42' })),
    asst('2026-12-02T10:16:00Z', use('g1', 'Bash', { command: 'git push -u origin fix/x' })),
    result('2026-12-02T10:16:05Z', 'g1', 'branch set up to track'),
    asst('2026-12-02T10:17:00Z', { type: 'text', text: '## Ship sheet\n1. Push A' }, use('c1', 'Bash', { command: 'node ledger.mjs checkpoint run' })),
    { ...asst('2026-12-02T10:05:00Z', { type: 'text', text: 'subagent inner text' }), isSidechain: true },
  ];
  const f = deriveFacts(recs);
  assert.deepEqual(f.owner, [{ at: '2026-12-02T10:00:00Z', text: 'me retorne o pr pronto' }]);
  assert.equal(f.dispatches.length, 1);
  assert.equal(f.dispatches[0].prompt, 'brief text');
  assert.equal(f.dispatches[0].result, 'red 3/3 at base');
  assert.equal(f.dispatches[0].ended, '2026-12-02T10:14:00Z');
  assert.deepEqual(f.tasks.map((t) => [t.task_id, t.status, t.ended]), [['bk42', 'stopped', '2026-12-02T10:15:00Z']]);
  assert.deepEqual(f.outward.map((o) => [o.action, o.ok]), [['push', true]]);
  assert.equal(f.lastText.text, '## Ship sheet\n1. Push A');
});

test('deriveFacts: a foreground dispatch takes its tool result as the answer; a failed push is not ok', T, () => {
  const f = deriveFacts([
    asst('2026-12-02T11:00:00Z', use('a2', 'Agent', { subagent_type: 'eos-reviewer', description: 'Review', prompt: 'p', run_in_background: false })),
    result('2026-12-02T11:03:00Z', 'a2', 'C0 H0'),
    asst('2026-12-02T11:04:00Z', use('g2', 'Bash', { command: 'git push' })),
    result('2026-12-02T11:04:02Z', 'g2', '! [rejected] main -> main (fetch first)', { is_error: true }),
  ]);
  assert.equal(f.dispatches[0].result, 'C0 H0');
  assert.equal(f.dispatches[0].status, 'completed');
  assert.equal(f.outward[0].ok, false);
});

test('deriveFacts: a task notification sent as plain string content ends its dispatch and its task', T, () => {
  const f = deriveFacts([
    asst('2026-12-02T12:00:00Z', use('a3', 'Agent', { subagent_type: 'eos-executor', description: 'x', prompt: 'p', run_in_background: true })),
    result('2026-12-02T12:00:01Z', 'a3', 'Async agent launched successfully.'),
    { type: 'user', timestamp: '2026-12-02T12:09:00Z', message: { content: '<task-notification><tool-use-id>a3</tool-use-id><status>completed</status><result>done</result></task-notification>' } },
  ]);
  assert.equal(f.dispatches[0].ended, '2026-12-02T12:09:00Z');
  assert.equal(f.dispatches[0].result, 'done');
});
