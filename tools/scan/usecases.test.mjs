// Offline tests for the use-case scan. Fixtures are synthetic; no transcript is read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { scanLines, classify, aggregate, redact, finalize, useSkillKinds } from './usecases.mjs';

// Core knows no skill, tool or vendor word by name: a person's own are rows of their machine's list, here a fixture file read
// the way the tool reads <Vault>/local/skill-kinds.txt.
const MACHINE_SKILLS = fs.readFileSync(path.join(import.meta.dirname, 'fixtures', 'skill-kinds.txt'), 'utf8');
useSkillKinds(MACHINE_SKILLS);

const T = { timeout: 5000 };
const ts = (m) => new Date(Date.UTC(2026, 9, 10, 9, m)).toISOString();
const human = (m, text, extra = {}) => JSON.stringify({ type: 'user', origin: { kind: 'human' }, turnOrigin: 'human', timestamp: ts(m), gitBranch: extra.branch ?? 'dev', sessionId: 's1', message: { role: 'user', content: text } });
const notice = (m) => JSON.stringify({ type: 'user', origin: { kind: 'task-notification' }, timestamp: ts(m), message: { role: 'user', content: 'task done' } });
const toolUse = (m, id, name, input = {}, usage) => JSON.stringify({ type: 'assistant', timestamp: ts(m), message: { id: 'msg' + id, role: 'assistant', content: [{ type: 'tool_use', id, name, input }], ...(usage ? { usage } : {}) } });
const toolResult = (m, id, text) => JSON.stringify({ type: 'user', timestamp: ts(m), message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content: text }] } });
const title = (t) => JSON.stringify({ type: 'ai-title', aiTitle: t });
const skillAttr = (m, s) => JSON.stringify({ type: 'assistant', timestamp: ts(m), attributionSkill: s, message: { id: 'x' + m, content: [] } });

test('a bug session: issue type, key, turns, edits, tokens and minutes', T, () => {
  const lines = [
    human(0, 'Please reproduce and fix XY-123, the list is broken. Contact me at someone@example.com', { branch: 'bugfix/XY-123-list' }),
    toolUse(1, 't1', 'mcp__tracker__getZorkIssue', { issueIdOrKey: 'XY-123' }, { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 100, cache_creation_input_tokens: 0 }),
    toolUse(1, 't1', 'mcp__tracker__getZorkIssue', { issueIdOrKey: 'XY-123' }, { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 100, cache_creation_input_tokens: 0 }),
    toolResult(2, 't1', '{"key":"XY-123","fields":{"issuetype":{"id":"1","name":"Bug"}}}'),
    toolUse(3, 't2', 'Edit', { file_path: 'a.ts' }),
    toolUse(4, 't3', 'Bash', { command: 'npx zorkbrowser test e2e/x.spec.ts --headed' }),
    notice(5),
    human(40, 'ok, now the error is gone'),
    title('Fix broken list'),
  ];
  const r = scanLines(lines, 'S-1');
  assert.equal(r.ownerTurns, 2);
  assert.deepEqual(r.ticketKeys, ['XY-123']);
  assert.deepEqual(r.issueTypes, ['Bug']);
  assert.equal(r.edits, 1);
  assert.equal(r.e2eRuns, 1);
  assert.equal(r.tokens, 115, 'usage counted once per message id');
  assert.equal(r.spanMin, 40);
  assert.equal(r.activeMin, 20, 'gaps above 15 min count as 15 (1+0+1+1+1+1+15)');
  assert.ok(!r.firstPrompt.includes('@example.com'), 'e-mail redacted');
  assert.equal(classify(r).kind, 'bug');
});

test('a review session maps to code review', T, () => {
  const r = scanLines([human(0, 'review PR 42 please'), skillAttr(1, 'zorkreview'), title('Review PR 42')], 'S-2');
  assert.equal(r.edits, 0);
  assert.equal(classify(r).kind, 'review');
});

test('a story with component work maps to feature', T, () => {
  const r = scanLines([
    human(0, 'implement the new drawer from zorkdesign for AB-7', { branch: 'feature/AB-7' }),
    toolUse(1, 'u1', 'mcp__t__getZorkIssue'), toolResult(2, 'u1', '"issuetype": {"name": "Story"}'),
    skillAttr(3, 'zorkmake'), toolUse(4, 'u2', 'Write', { file_path: 'b.tsx' }),
  ], 'S-3');
  assert.equal(classify(r).kind, 'feature');
});

test('PR feedback, grooming, investigation and tooling are their own kinds', T, () => {
  assert.equal(classify(scanLines([human(0, 'address the PR comments and reply'), toolUse(1, 'e', 'Edit')], 'a')).kind, 'pr-feedback');
  assert.equal(classify(scanLines([human(0, '/zorkplan AB-9'), skillAttr(1, 'zorkplan')], 'b')).kind, 'grooming');
  assert.equal(classify(scanLines([human(0, 'why does the graph refetch twice? explain')], 'c')).kind, 'investigation');
  assert.equal(classify(scanLines([human(0, 'update the engineering-os installer'), toolUse(1, 'e', 'Edit')], 'd')).kind, 'tooling');
});

test('slash commands are read from command tags', T, () => {
  const r = scanLines([human(0, '<command-message>zorkplan</command-message>\n<command-name>/zorkplan</command-name>\n<command-args>AB-1</command-args>')], 'S-5');
  assert.deepEqual(r.commands, ['/zorkplan']);
  assert.deepEqual(r.ticketKeys, ['AB-1']);
});

test('aggregate groups sessions by ticket and keeps unticketed ones apart', T, () => {
  const a = { ...scanLines([human(0, 'fix XY-1 bug')], 'A'), };
  const b = { ...scanLines([human(0, 'XY-1 error still there, fix it')], 'B') };
  const c = { ...scanLines([human(0, 'explain the pipeline')], 'C') };
  const agg = aggregate([a, b, c].map((r) => ({ ...r, ...classify(r) })));
  assert.equal(agg.tickets.get('XY-1').sessions.length, 2);
  assert.equal(agg.unticketed.length, 1);
  assert.equal(agg.byKind.get('bug').sessions, 2);
});

test('an unrelated checkout branch does not decide the ticket or the kind; worktree edit paths and the ticket type do', T, () => {
  const r = scanLines([
    human(0, 'implement the filter for XY-200 as in the story', { branch: 'fix/XY-999-old' }),
    toolUse(1, 'j1', 'mcp__t__getZorkIssue', { issueIdOrKey: 'XY-200' }),
    toolResult(2, 'j1', JSON.stringify({ key: 'XY-200', fields: { parent: { key: 'XY-1', fields: { issuetype: { name: 'Bug' } } }, issuetype: { name: 'História' } } })),
    toolUse(3, 'e1', 'Edit', { file_path: 'C:/src/app-XY-200/src/list.tsx' }),
    toolUse(4, 'e2', 'Edit', { file_path: 'C:/src/app-XY-200/src/list.test.tsx' }),
  ], 'S-6');
  assert.equal(r.primaryKey, 'XY-200');
  assert.equal(r.primaryType, 'História');
  assert.equal(classify(r).kind, 'feature');
});

test('PR feedback is decided by the opening intent, not by a late mention', T, () => {
  const late = scanLines([human(0, 'implement the new page for XY-5'), toolUse(1, 'e', 'Write'), human(30, 'now reply to the PR comments')], 'S-7');
  assert.equal(classify(late).kind, 'feature');
  const early = scanLines([human(0, 'address the review comments on XY-5'), toolUse(1, 'e', 'Edit')], 'S-8');
  assert.equal(classify(early).kind, 'pr-feedback');
});

test('Portuguese and team task types map to kinds', T, () => {
  for (const [type, kind] of [['Tarefa', 'feature'], ['FE Task', 'feature'], ['BE Task', 'feature'], ['Bug', 'bug']]) {
    const r = scanLines([human(0, 'work on XY-9'), toolUse(1, 'j', 'mcp__t__getZorkIssue', { issueIdOrKey: 'XY-9' }),
      toolResult(2, 'j', JSON.stringify({ key: 'XY-9', fields: { issuetype: { name: type } } })), toolUse(3, 'e', 'Edit')], 'S-9');
    assert.equal(classify(r).kind, kind, type);
  }
});

test('the checkout branch alone never picks the ticket; housekeeping is admin', T, () => {
  const r = scanLines([human(0, 'tarefas trabalhadas na semana passada', { branch: 'fix/XY-77-old' })], 'S-10');
  assert.equal(r.primaryKey, null);
  assert.equal(classify(r).kind, 'admin');
  assert.equal(classify(scanLines([human(0, 'quais PRs mergeados hoje?')], 'S-11')).kind, 'admin');
});

test('Portuguese openings and activity tags', T, () => {
  const rc = scanLines([human(0, 'diagnóstico e causa raiz do XY-3'), toolUse(1, 'b', 'Bash', { command: 'npx zorkbrowser test' })], 'S-12');
  assert.equal(classify(rc).kind, 'bug');
  assert.deepEqual(rc.tags.sort(), ['e2e', 'root-cause']);
  const plan = scanLines([human(0, 'planejamento do XY-4 e impacto no BFF')], 'S-13');
  assert.ok(plan.tags.includes('planning') && plan.tags.includes('impact'));
  const ac = scanLines([human(0, 'escrever testes e2e dos ACs do XY-5'), toolUse(1, 'w', 'Write')], 'S-14');
  assert.ok(ac.tags.includes('ac-verify') && ac.tags.includes('e2e'));
});

test('PR reviews win over tooling words, and a bare PR list without edits is a review', T, () => {
  const a = scanLines([human(0, 'use the rules in CLAUDE.md for this one'), title('Code review for PR 5803')], 'S-15');
  assert.equal(classify(a).kind, 'review');
  const b = scanLines([human(0, 'PRs 5874 and 5876'), title('PRs 5874 and 5876')], 'S-16');
  assert.equal(classify(b).kind, 'review');
  const c = scanLines([human(0, 'update the engineering os roadmap'), toolUse(1, 'e', 'Edit')], 'S-17');
  assert.equal(classify(c).kind, 'tooling');
});

test('document ids in edited paths never become a ticket prefix; tracker calls and branches do', T, () => {
  const doc = scanLines([human(0, 'answer the open questions in the note'), toolUse(1, 'e1', 'Edit', { file_path: 'notes/OQ-2.md' }),
    toolUse(2, 'e2', 'Edit', { file_path: 'notes/OQ-2.md' })], 'S-18');
  const real = scanLines([human(0, 'fix XY-40'), toolUse(1, 'j', 'mcp__t__getZorkIssue', { issueIdOrKey: 'XY-40' })], 'S-19');
  const comment = scanLines([human(0, 'post the answer on XY-50'), toolUse(1, 'c', 'mcp__t__addCommentToZorkIssue', { issueIdOrKey: 'XY-50', commentBody: 'see OQ-2 and OQ-3' })], 'S-22');
  assert.deepEqual(comment.strongKeys, ['XY-50'], 'a comment body confirms nothing');
  const [d, r] = finalize([doc, real]);
  assert.equal(d.primaryKey, null);
  assert.deepEqual(d.ticketKeys, []);
  assert.equal(r.primaryKey, 'XY-40');
});

test('PR sessions with edits that no other rule takes are review or PR feedback, not other', T, () => {
  const par = scanLines([human(0, 'revisão paralela dos PRs 5834 a 5837'), toolUse(1, 'w', 'Write'), toolUse(2, 'w2', 'Write'), toolUse(3, 'w3', 'Write')], 'S-20');
  assert.equal(classify(par).kind, 'review');
  const own = scanLines([human(0, 'PR 5843 needs the last changes'), toolUse(1, 'e', 'Edit'), toolUse(2, 'e2', 'Edit'), toolUse(3, 'e3', 'Edit')], 'S-21');
  assert.equal(classify(own).kind, 'pr-feedback');
});

test('redact removes e-mails, phone numbers and bearer tokens', T, () => {
  const s = redact('mail a.b@c.io call +55 11 98888-7777 Authorization: Bearer abc.def.ghi');
  assert.ok(!/@c\.io|98888|abc\.def/.test(s), s);
});

test('an absent skill-kinds list says so once and never fails; its rows restore a machine\'s skills, keywords and tool names', T, () => {
  const seen = [];
  try {
    useSkillKinds(null, { warn: (m) => seen.push(m) });
    const bare = (text) => classify(scanLines([human(0, text), toolUse(1, 'e', 'Edit')], 'z')).kind;
    bare('update the zorkkit installer'); bare('something else');
    assert.deepEqual(seen, ['no skill-kinds.txt: generic shapes only'], 'one line');
    assert.notEqual(bare('update the zorkkit installer'), 'tooling', 'a machine keyword is not known without its row');
    useSkillKinds(MACHINE_SKILLS);
    assert.equal(bare('update the zorkkit installer'), 'tooling', 'the @kw row brings it back');
    const calls = () => scanLines([human(0, 'x'), toolUse(1, 'j', 'mcp__zorkissue__get_issue', { issueKey: 'AB-1' }), toolUse(2, 'b', 'Bash', { command: 'zorkbrowser test a.bin' })], 'y');
    assert.deepEqual(calls().strongKeys, ['AB-1'], 'with the @tool tracker row the key of the tracker call is read');
    assert.equal(calls().e2eRuns, 1, 'with the @tool e2e row the runner command counts');
    useSkillKinds(null, { warn: () => {} });
    assert.deepEqual(calls().strongKeys, [], 'without the row the same call confirms no key');
    assert.equal(calls().e2eRuns, 0, 'and the runner command is no e2e run');
  } finally { useSkillKinds(MACHINE_SKILLS); }
});
