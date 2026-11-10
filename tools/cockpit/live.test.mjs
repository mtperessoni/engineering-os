// Tests for tools/cockpit/live.mjs: the Live tab's conversation, read from Claude's own transcript from a byte offset.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { liveItems, readLive } from './live.mjs';

const T = { timeout: 5000 };
const rec = (o) => JSON.stringify(o);
const owner = (uuid, text, origin = 'human') => rec({ type: 'user', uuid, timestamp: '2026-11-10T10:00:00Z', turnOrigin: origin, message: { role: 'user', content: [{ type: 'text', text }] } });
const says = (uuid, ...content) => rec({ type: 'assistant', uuid, timestamp: '2026-11-10T10:01:00Z', message: { content } });
const results = (uuid, ...content) => rec({ type: 'user', uuid, timestamp: '2026-11-10T10:02:00Z', message: { content } });
const tmp = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'live-')), 's.jsonl');

test('the owner, Claude and its tools become items; meta, peers, subagents and other records stay out', T, () => {
  const lines = [
    owner('u1', 'Fix the bug'),
    owner('u2', 'from the cockpit', 'sdk'),
    rec({ type: 'user', uuid: 'm1', isMeta: true, message: { content: '<system-reminder>x</system-reminder>' } }),
    rec({ type: 'user', uuid: 'p1', isMeta: true, turnOrigin: 'peer', message: { content: 'Another session' } }),
    says('a1', { type: 'thinking', thinking: 'hidden' }, { type: 'text', text: 'Reading it. token Bearer abcdefghijklmnopqrstuvwxyz0123' },
      { type: 'tool_use', id: 't1', name: 'Bash', input: { command: 'npm test\n--more' } },
      { type: 'tool_use', id: 't2', name: 'Read', input: { file_path: 'C:/x/a.mjs' } }),
    results('r1', { type: 'tool_result', tool_use_id: 't1', content: 'all green' }, { type: 'tool_result', tool_use_id: 't2', is_error: true, content: [{ type: 'text', text: 'ENOENT' }] }),
    rec({ type: 'assistant', uuid: 's1', isSidechain: true, message: { content: [{ type: 'text', text: 'subagent' }] } }),
    rec({ type: 'attachment', uuid: 'x1' }),
    rec({ type: 'user', uuid: 'i1', message: { content: [{ type: 'text', text: '[Request interrupted by user]' }] } }),
    'not json',
  ];
  const items = liveItems(lines);
  assert.deepEqual(items.map((i) => i.kind), ['you', 'you', 'text', 'tool', 'tool', 'result', 'result', 'interrupted']);
  assert.equal(items[0].text, 'Fix the bug');
  assert.doesNotMatch(items[2].text, /abcdefghijklmnop/);
  assert.deepEqual([items[3].name, items[3].summary, items[3].tool], ['Bash', 'npm test', 't1']);
  assert.equal(items[4].summary, 'C:/x/a.mjs');
  assert.deepEqual([items[5].tool, items[5].ok, items[5].text], ['t1', true, 'all green']);
  assert.deepEqual([items[6].ok, items[6].text], [false, 'ENOENT']);
  assert.equal(new Set(items.map((i) => i.id)).size, items.length, 'each item has its own id');
});

test('a second read from the offset returns only the new complete lines; a line still being written waits', T, async () => {
  const f = tmp();
  fs.writeFileSync(f, `${owner('u1', 'one')}\n`);
  const a = await readLive(f, 0);
  assert.deepEqual(a.items.map((i) => i.text), ['one']);
  assert.equal(a.next, fs.statSync(f).size);
  const half = says('a1', { type: 'text', text: 'three' });
  fs.appendFileSync(f, `${says('a0', { type: 'text', text: 'two' })}\n${half.slice(0, 20)}`);
  const b = await readLive(f, a.next);
  assert.deepEqual(b.items.map((i) => i.text), ['two']);
  fs.appendFileSync(f, `${half.slice(20)}\n`);
  const c = await readLive(f, b.next);
  assert.deepEqual(c.items.map((i) => i.text), ['three']);
  const d = await readLive(f, c.next);
  assert.deepEqual([d.items.length, d.next], [0, c.next]);
});

test('a line longer than one read is stepped over, never read again and again', T, async () => {
  const f = tmp();
  const first = `${owner('u1', 'before')}\n`;
  fs.writeFileSync(f, `${first}${rec({ type: 'attachment', blob: 'x'.repeat(5000) })}\n${owner('u2', 'after')}\n`);
  const a = await readLive(f, Buffer.byteLength(first), { maxBytes: 1000 });
  assert.equal(a.items.length, 0);
  assert.ok(a.next > Buffer.byteLength(first) + 5000, 'the offset moves past the long line');
  const b = await readLive(f, a.next, { maxBytes: 1000 });
  assert.deepEqual(b.items.map((i) => i.text), ['after']);
  fs.appendFileSync(f, 'y'.repeat(3000));
  const c = await readLive(f, b.next, { maxBytes: 1000 });
  assert.deepEqual([c.items.length, c.next, c.more], [0, b.next, false], 'a long line still being written: wait for it');
});

test('a first read starts near the end on a long transcript, never mid-line; an offset past the end starts over', T, async () => {
  const f = tmp();
  const lines = Array.from({ length: 400 }, (_, i) => owner(`u${i}`, `message ${i} ${'x'.repeat(400)}`));
  fs.writeFileSync(f, `${lines.join('\n')}\n`);
  const a = await readLive(f, null, { startBytes: 20000 });
  assert.equal(a.truncated, true);
  assert.ok(a.items.length > 5 && a.items.length < 60);
  assert.match(a.items.at(-1).text, /^message 399 /);
  const b = await readLive(f, fs.statSync(f).size + 10, { startBytes: 20000 });
  assert.equal(b.reset, true);
  assert.match(b.items.at(-1).text, /^message 399 /);
  assert.equal(await readLive(path.join(path.dirname(f), 'none.jsonl'), 0), null);
});
