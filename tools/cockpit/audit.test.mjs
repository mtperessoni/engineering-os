// Tests for tools/cockpit/transcript.mjs and audit.mjs (plan 010 slices 7 and 8). Offline: synthetic transcript lines
// and a temporary folder for the file reader; no network.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { scanLines, scanTranscript, scanTranscriptAsync, transcriptIndex } from './transcript.mjs';
import { sessionAudit, phaseTokens, AUDIT } from './audit.mjs';

const T = { timeout: 10000 };
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-audit-')); made.push(d); return d; };
const at = (min) => new Date(Date.parse('2026-11-07T12:00:00Z') + min * 60000).toISOString();

// A tiny transcript: a question, a Read of a big file, an Edit, a compaction, an idle gap, a skill, a subagent.
const usage = (o) => ({ input_tokens: o.in ?? 5, output_tokens: o.out ?? 100, cache_read_input_tokens: o.cr ?? 0, cache_creation_input_tokens: o.cw ?? 0 });
const asst = (id, min, u, content = []) => JSON.stringify({ type: 'assistant', timestamp: at(min), message: { id, model: 'claude-opus-5-5', usage: usage(u), content } });
const result = (min, id, text) => JSON.stringify({ type: 'user', timestamp: at(min), message: { content: [{ type: 'tool_result', tool_use_id: id, content: text }] } });
const LINES = [
  JSON.stringify({ type: 'user', timestamp: at(0), message: { content: 'fix the drawer' } }),
  asst('m1', 1, { cw: 20000 }, [{ type: 'tool_use', id: 't1', name: 'Read', input: { file_path: 'C:\\repo\\big.ts' } }]),
  // The same message id again (a second content block): counted once.
  asst('m1', 1, { cw: 20000 }, [{ type: 'text', text: 'reading' }]),
  result(2, 't1', 'x'.repeat(40000)),
  asst('m2', 3, { cr: 20000, cw: 10000 }, [{ type: 'tool_use', id: 't2', name: 'Bash', input: { command: 'npm test -- --token=sk-ant-SECRET123456789' } }]),
  result(4, 't2', 'ok'),
  asst('m3', 5, { cr: 30000, cw: 500 }, [{ type: 'tool_use', id: 't3', name: 'Skill', input: { skill: 'bug-resolution' } }]),
  result(5, 't3', 'loaded'),
  JSON.stringify({ type: 'system', subtype: 'compact_boundary', timestamp: at(6), compactMetadata: { trigger: 'auto', preTokens: 30500, postTokens: 4000 } }),
  // After 70 minutes idle the whole context is written to the cache again.
  JSON.stringify({ type: 'user', timestamp: at(76), message: { content: '<command-name>/pr-review</command-name>' } }),
  asst('m4', 77, { cr: 0, cw: 25000 }, [{ type: 'tool_use', id: 't4', name: 'Agent', input: { subagent_type: 'Explore', description: 'Find the drawer' } }]),
  result(80, 't4', 'found'),
  asst('m5', 81, { cr: 25000, cw: 300 }),
  JSON.stringify({ type: 'attachment', timestamp: at(0), attachment: { type: 'instructions', files: [{ path: 'C:/Projects/engineering-os/rules/core.md', content: 'R'.repeat(3000) }] } }),
  JSON.stringify({ type: 'attachment', timestamp: at(3), attachment: { type: 'hook_success', hookName: 'PreToolUse:Bash', command: 'node "C:/Projects/engineering-os/tools/run-log/log.mjs" hook' } }),
  'not json',
];

test('scan: one usage per message id, tool calls with their result size and redacted target, compactions, skills, instructions, hooks', T, () => {
  const s = scanLines(LINES);
  assert.equal(s.messages.length, 5);
  assert.deepEqual(s.messages.map((m) => m.cw), [20000, 10000, 500, 25000, 300]);
  assert.equal(s.messages[1].ctx, 5 + 20000 + 10000);
  const read = s.calls.find((c) => c.name === 'Read');
  assert.equal(read.target, 'C:\\repo\\big.ts');
  assert.ok(read.chars >= 40000);
  const bash = s.calls.find((c) => c.name === 'Bash');
  assert.ok(!bash.target.includes('SECRET123456789'), 'commands are redacted');
  assert.deepEqual(s.compactions.map((c) => [c.pre, c.post]), [[30500, 4000]]);
  assert.deepEqual(s.skills.map((k) => [k.name, k.via]), [['bug-resolution', 'tool'], ['pr-review', 'command']]);
  assert.equal(s.calls.find((c) => c.name === 'Agent').target, 'Explore: Find the drawer');
  assert.deepEqual(s.instructions, [{ path: 'C:/Projects/engineering-os/rules/core.md', chars: 3000 }]);
  assert.equal(s.hooks[0].command.includes('log.mjs'), true);
});

test('audit: totals, a context curve, new tokens by what caused them, the biggest results, rewrites after idle', T, () => {
  const a = sessionAudit({ main: scanLines(LINES), agents: [{ type: 'Explore', desc: 'Find the drawer', scan: scanLines([asst('a1', 78, { cw: 8000, out: 400 })]) }] }, { window: 1_000_000 });
  // Totals include the subagents, so the causes below add up to them.
  assert.equal(a.totals.new, 5 * 5 + 5 * 100 + 20000 + 10000 + 500 + 25000 + 300 + 8405);
  assert.equal(a.totals.reread, 20000 + 30000 + 25000);
  assert.equal(a.by_cause.reduce((n, c) => n + c.tokens, 0), a.totals.new);
  assert.equal(a.curve.length, 5);
  assert.equal(a.peak, 30505);
  assert.equal(a.marks.filter((m) => m.kind === 'compaction').length, 1);
  assert.ok(a.marks.some((m) => m.kind === 'skill' && m.label === 'pr-review'));
  // m2's cache write follows the Read result: Read caused it. m4's follows a 70-minute gap: a cache rewrite.
  const by = Object.fromEntries(a.by_cause.map((c) => [c.cause, c.tokens]));
  assert.equal(by.Read, 10000);
  assert.equal(by['cache rewrite after idle'], 25000);
  assert.equal(by['model output'], 500);
  assert.equal(by['subagent: Explore'], 8000 + 400 + 5);
  assert.equal(a.rewrites.length, 1);
  assert.equal(a.rewrites[0].idle_min, 72);
  assert.equal(a.top_results[0].tool, 'Read');
  assert.equal(a.top_results[0].tokens_est, Math.round(a.top_results[0].chars / AUDIT.charsPerToken));
  assert.deepEqual(a.agents.map((x) => [x.type, x.new]), [['Explore', 8405]]);
});

test('audit: a long curve is cut to at most curveMax points and keeps the peak', T, () => {
  const lines = Array.from({ length: 1000 }, (_, i) => asst(`m${i}`, i, { cr: i === 777 ? 900000 : 1000, cw: 10 }));
  const a = sessionAudit({ main: scanLines(lines), agents: [] }, { window: 1_000_000 });
  assert.ok(a.curve.length <= AUDIT.curveMax);
  assert.equal(Math.max(...a.curve.map((p) => p.ctx)), a.peak);
});

test('phase tokens: each message goes to the phase running at its time; before the first and after a closed run are said', T, () => {
  const scan = { main: scanLines(LINES), agents: [] };
  const phases = [{ key: 'S1', title: 'Intake', start: at(2), end: at(4) }, { key: 'S2', title: 'Fix', start: at(5), end: at(78) }];
  const out = phaseTokens([scan], phases, { closedAt: at(80) });
  const by = Object.fromEntries(out.map((p) => [p.key, p.new]));
  assert.equal(by._before, 20105);
  assert.equal(by.S1, 10105);
  assert.equal(by.S2, 605 + 25105);
  assert.equal(by._after, 405);
  assert.equal(out.find((p) => p.key === 'S2').title, 'Fix');
});

test('review 1: credentials in commands and search patterns never reach a target; file paths stay', T, () => {
  // Fake values built at run time, so the repository's secret scanner sees no credential-shaped literal in this file.
  const pw = ['hun', 'ter2', 'xyz'].join(''), up = ['S3', 'cret', 'Pw'].join(''), tk = ['Tok3n', 'Value99'].join('');
  const key = ['sk', 'ant', 'api03', 'AbCdEfGhIjKlMnOpQrStUvWxYz0123456789'].join('-');
  const s = scanLines([
    asst('r1', 1, {}, [{ type: 'tool_use', id: 'c1', name: 'Bash', input: { command: `mysql -u root --password ${pw} db` } }]),
    asst('r2', 2, {}, [{ type: 'tool_use', id: 'c2', name: 'Bash', input: { command: `curl -u admin:${up} https://x/api` } }]),
    asst('r3', 3, {}, [{ type: 'tool_use', id: 'c3', name: 'Grep', input: { pattern: key, path: 'C:\\repo' } }]),
    asst('r4', 4, {}, [{ type: 'tool_use', id: 'c4', name: 'Bash', input: { command: `git push https://bob:${tk}@github.com/x/y.git fix-abc-1234-room-drawer-current-jobs-cards` } }]),
    asst('r5', 5, {}, [{ type: 'tool_use', id: 'c5', name: 'Read', input: { file_path: 'C:\\Users\\PERESS~1\\AppData\\Local\\Temp\\x.md' } }]),
  ]);
  const all = s.calls.map((c) => c.target).join(' | ');
  for (const secret of [pw, up, key.slice(13), tk]) assert.ok(!all.includes(secret), `${secret} leaked: ${all}`);
  assert.ok(all.includes('fix-abc-1234-room-drawer-current-jobs-cards'), 'a branch name is not a key');
  assert.equal(s.calls[4].target, 'C:\\Users\\PERESS~1\\AppData\\Local\\Temp\\x.md');
});

test('review 1: a cache write shared out by size never gives a cause negative tokens', T, () => {
  const lines = [
    asst('m1', 1, { cw: 0 }, [{ type: 'tool_use', id: 'a', name: 'Read', input: { file_path: 'a' } }, { type: 'tool_use', id: 'b', name: 'Grep', input: { pattern: 'b' } }, { type: 'tool_use', id: 'c', name: 'Edit', input: { file_path: 'c' } }]),
    result(1, 'a', 'x'), result(1, 'b', 'y'), result(1, 'c', ''),
    asst('m2', 2, { cw: 1 }),
  ];
  const a = sessionAudit({ main: scanLines(lines), agents: [] });
  assert.ok(a.by_cause.every((c) => c.tokens >= 0), JSON.stringify(a.by_cause));
  assert.equal(a.by_cause.reduce((n, c) => n + c.tokens, 0), a.totals.new);
});

test('a tool call the transcript writes twice under one id is one call, with its result and its skill once', T, () => {
  const use = { type: 'tool_use', id: 'tu-1', name: 'Read', input: { file_path: 'C:/x/run-contract.md' } };
  const skill = { type: 'tool_use', id: 'tu-2', name: 'Skill', input: { skill: 'bug-resolution' } };
  // The copy carries no timestamp, as real transcripts write it (plan 036).
  const copy = JSON.stringify({ type: 'assistant', message: { id: 'm1', model: 'claude-opus-5-5', usage: usage({}), content: [use, skill] } });
  const resultCopy = JSON.stringify({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'tu-1', content: 'x'.repeat(400) }] } });
  const s = scanLines([asst('m1', 0, {}, [use, skill]), result(1, 'tu-1', 'x'.repeat(400)), copy, resultCopy, asst('m2', 2, {})]);
  assert.equal(s.calls.length, 2);
  assert.equal(s.calls[0].chars, 400);
  assert.equal(s.calls[0].result_ts, at(1));
  assert.equal(s.skills.length, 1);
  assert.deepEqual(s.messages[1].after, ['tu-1']);
  // Review 1: a first result with no timestamp still counts once, the copy first keeps the later timestamp, and calls
  // without an id are each their own.
  const noTs = scanLines([copy, asst('m1', 0, {}, [use, skill]), resultCopy, resultCopy, asst('m2', 2, {})]);
  assert.equal(noTs.calls.length, 2);
  assert.equal(noTs.calls[0].ts, at(0));
  assert.equal(noTs.calls[0].chars, 400);
  assert.deepEqual(noTs.messages[1].after, ['tu-1']);
  const bare = { type: 'tool_use', name: 'Bash', input: { command: 'ls' } };
  assert.equal(scanLines([asst('b1', 0, {}, [bare]), asst('b2', 1, {}, [bare])]).calls.length, 2);
});

test('review 1: a transcript that cannot be read (a folder by that name, gone, too large) is null, never a throw; the async reader agrees', T, async () => {
  const root = tmp();
  fs.mkdirSync(path.join(root, 'C--x', 'dir-1.jsonl'), { recursive: true });
  assert.equal(scanTranscript(path.join(root, 'C--x', 'dir-1.jsonl'), new Map()), null);
  assert.equal(await scanTranscriptAsync(path.join(root, 'C--x', 'dir-1.jsonl'), new Map()), null);
  fs.writeFileSync(path.join(root, 'C--x', 'ok.jsonl'), LINES.join('\n'));
  const cache = new Map();
  const t = await scanTranscriptAsync(path.join(root, 'C--x', 'ok.jsonl'), cache);
  assert.equal(t.main.messages.length, 5);
  assert.equal(scanTranscript(path.join(root, 'C--x', 'ok.jsonl'), cache), t, 'one cache for both readers');
});

test('file reader: the transcript plus its subagents, cached until a file changes; the index finds a session by id', T, () => {
  const root = tmp();
  const proj = path.join(root, 'C--repo');
  fs.mkdirSync(path.join(proj, 'abc-123', 'subagents'), { recursive: true });
  fs.writeFileSync(path.join(proj, 'abc-123.jsonl'), LINES.join('\n'));
  fs.writeFileSync(path.join(proj, 'abc-123', 'subagents', 'agent-x.jsonl'), asst('a1', 78, { cw: 8000 }));
  fs.writeFileSync(path.join(proj, 'abc-123', 'subagents', 'agent-x.meta.json'), JSON.stringify({ agentType: 'Explore', description: 'Find' }));
  const cache = new Map();
  const idx = transcriptIndex(root, cache);
  assert.equal(idx.get('abc-123'), path.join(proj, 'abc-123.jsonl'));
  const t = scanTranscript(idx.get('abc-123'), cache);
  assert.equal(t.main.messages.length, 5);
  assert.deepEqual(t.agents.map((x) => [x.type, x.desc, x.scan.messages.length]), [['Explore', 'Find', 1]]);
  assert.equal(scanTranscript(idx.get('abc-123'), cache), t, 'cached');
  fs.appendFileSync(path.join(proj, 'abc-123.jsonl'), `\n${asst('m9', 90, { cw: 1 })}`);
  assert.equal(scanTranscript(idx.get('abc-123'), cache).main.messages.length, 6, 'a changed file is read again');
  assert.equal(scanTranscript(path.join(proj, 'missing.jsonl'), cache), null);
});
