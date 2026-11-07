// Tests for tools/cockpit/message.mjs (plan 017): a session's last message to the owner, whole, from its transcript.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { lastMessage, lastMessageOf } from './message.mjs';

const T = { timeout: 5000 };
const rec = (o) => JSON.stringify(o);
const say = (ts, ...blocks) => rec({ type: 'assistant', timestamp: ts, message: { content: blocks } });
const text = (t) => ({ type: 'text', text: t });

test('the last assistant text of the main chain, line breaks kept, its blocks joined', T, () => {
  const lines = [
    rec({ type: 'user', timestamp: '2026-11-07T10:00:00Z', message: { content: 'hi' } }),
    say('2026-11-07T10:01:00Z', text('Quick update: reading.'), { type: 'tool_use', name: 'Read', input: {} }),
    say('2026-11-07T10:02:00Z', text('## Done\n\n1. First\n2. Second'), text('Go ahead?')),
    rec({ type: 'assistant', isSidechain: true, timestamp: '2026-11-07T10:03:00Z', message: { content: [text('subagent talk')] } }),
    'not json',
  ];
  const m = lastMessage(lines.join('\n'));
  assert.equal(m.text, '## Done\n\n1. First\n2. Second\n\nGo ahead?');
  assert.equal(m.ts, '2026-11-07T10:02:00Z');
});

test('credentials are redacted; a very long message is cut with a mark; nothing said is null', T, () => {
  const m = lastMessage(say('t', text('auth Bearer abcdefghijklmnopqrstuvwxyz0123 here')));
  assert.doesNotMatch(m.text, /abcdefghijklmnop/);
  assert.match(lastMessage(say('t', text('x'.repeat(30000)))).text, /…\n\n\(cut at 20000 characters\)$/);
  assert.equal(lastMessage(rec({ type: 'user', message: { content: 'x' } })), null);
});

test('from a file: only its tail is read, so a large transcript costs little', T, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-msg-'));
  try {
    const f = path.join(dir, 's.jsonl');
    fs.writeFileSync(f, `${'x'.repeat(3 * 1024 * 1024)}\n${say('2026-11-07T11:00:00Z', text('**Ready.**'))}\n`);
    assert.equal((await lastMessageOf(f)).text, '**Ready.**');
    assert.equal(await lastMessageOf(path.join(dir, 'none.jsonl')), null);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('review: a huge message is cut before it is redacted, so the server is not blocked', T, () => {
  const t0 = Date.now();
  const m = lastMessage(say('t', text('a-'.repeat(60000))));
  assert.ok(Date.now() - t0 < 1500, `took ${Date.now() - t0} ms`);
  assert.match(m.text, /cut at 20000 characters/);
});
