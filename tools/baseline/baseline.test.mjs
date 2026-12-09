// Offline tests for the baseline script (slice 0.2). Fixtures are synthetic; no real transcript is read.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { useSkillKinds } from '../scan/usecases.mjs';
import { firstTurn, transcriptDirs, promptCounts, ownerPrompts, isBugSession, run, tokensOf, SOURCES, SOURCE_LABEL, UNATTRIBUTED } from './baseline.mjs';

// Core knows no tracker tool by name: the tracker row is a fixture of the scan, read the way the tool reads the machine list.
useSkillKinds(fs.readFileSync(path.join(import.meta.dirname, '..', 'scan', 'fixtures', 'skill-kinds.txt'), 'utf8'));

const T = { timeout: 15000 };
const ts = (d, m) => new Date(Date.UTC(2026, 9, d, 9, m)).toISOString();
const fakeSkills = () => ({ os: new Set(['bug-resolution']), team: new Set(['create-pr']), personal: new Set(['worklog']) });
const att = (m, a) => JSON.stringify({ type: 'attachment', timestamp: ts(10, m), attachment: a });
const human = (d, m, text) => JSON.stringify({ type: 'user', origin: { kind: 'human' }, turnOrigin: 'human', timestamp: ts(d, m), message: { role: 'user', content: text } });
const assistant = (d, m, id, usage) => JSON.stringify({ type: 'assistant', timestamp: ts(d, m), message: { id, role: 'assistant', model: 'm', content: [], usage } });

/** One synthetic session: chars of each source are exact so the figures are checkable by hand. */
function session({ day = 10, g = 400, p = 800, imp = 0, mem = 200, skills = ['bug-resolution', 'create-pr', 'worklog', 'wt-x:create-pr', 'pl:thing', 'builtin'], total = 5000, prompt = 'hello there friend', extra = [] } = {}) {
  const files = [{ path: 'C:\\u\\.claude\\CLAUDE.md', type: 'User', content: 'g'.repeat(g) }, { path: 'C:\\r\\CLAUDE.md', type: 'Project', content: 'p'.repeat(p) },
    { path: 'C:\\u\\.claude\\projects\\x\\memory\\MEMORY.md', type: 'AutoMem', content: 'm'.repeat(mem) }];
  if (imp) files.push({ path: 'C:\\r\\docs\\rules.md', type: 'Project', content: 'i'.repeat(imp) });
  return [
    att(0, { type: 'environment', snapshot: { workingDirectory: 'C:\\r', additionalWorkingDirectories: ['C:\\r\\wt-x'] } }),
    att(0, { type: 'skill_listing', content: skills.map((s) => `- ${s}`).join('\n') }),
    att(0, { type: 'deferred_tools_delta', addedLines: ['a'.repeat(39)] }),
    att(0, { type: 'instructions', files }),
    human(day, 1, prompt),
    assistant(day, 2, 'm1', { input_tokens: 2, cache_creation_input_tokens: total - 2, cache_read_input_tokens: 0, output_tokens: 10 }),
    ...extra,
  ];
}

test('first turn: chars/4 per source, measured total, unattributed is the exact residual', T, () => {
  const f = firstTurn(session({ imp: 120 }), fakeSkills);
  assert.equal(f.sources.global_bootstrap.tokens, 100);
  assert.equal(f.sources.project_bootstrap.tokens, 200);
  assert.equal(f.sources.project_imports.tokens, tokensOf(120));
  assert.equal(f.sources.memory_index.tokens, 50);
  const listed = (n) => `- ${n}\n`.length;
  assert.equal(f.sources.os_skills.chars, listed('bug-resolution'));
  assert.equal(f.sources.team_skills.chars, listed('create-pr'));
  assert.equal(f.sources.personal_skills.chars, listed('worklog'));
  assert.equal(f.sources.workspace_duplicates.chars, listed('wt-x:create-pr'));
  assert.equal(f.sources.workspace_duplicates.files, 1);
  assert.equal(f.harnessEstimate.harness_skills, tokensOf(listed('pl:thing') + listed('builtin')));
  assert.equal(f.harnessEstimate.deferred_tools, 10);
  assert.equal(f.measured, 5000);
  assert.equal(f.attributed, SOURCES.reduce((n, s) => n + f.sources[s].tokens, 0));
  assert.equal(f.unattributed, f.measured - f.attributed);
});

test('first turn: skipped when the instructions or the usage are missing; later turns are ignored', T, () => {
  assert.equal(firstTurn(session().filter((l) => !l.includes('"instructions"')), fakeSkills), null);
  assert.equal(firstTurn(session().filter((l) => !l.includes('"assistant"')), fakeSkills), null);
  const later = session({ extra: [assistant(10, 5, 'm2', { input_tokens: 9, cache_creation_input_tokens: 0, cache_read_input_tokens: 90000, output_tokens: 1 })] });
  assert.equal(firstTurn(later, fakeSkills).measured, 5000);
});

test('transcript folders come from project paths, globs by prefix, case-insensitive', T, () => {
  const project = { repos: { fe: { paths: ['C:/Work/projx-client', 'C:/Work/projx-*'] }, bff: { paths: ['C:/Work/gql-*'] } } };
  const names = ['c--Work-projx-client', 'C--Work-projx-pr-agent-context', 'C--Projects-projz', 'C--Work-other'];
  assert.deepEqual(transcriptDirs(project, names), ['C--Work-projx-pr-agent-context', 'c--Work-projx-client']);
});

test('prompt counts: pings and environment re-asks are counted, text is not returned', T, () => {
  const c = promptCounts(['what is left?', 'o que falta?', 'status', 'as I said, the port is 4200', 'I told you the branch already', 'fix the list please, it is broken and the port is wrong']);
  assert.deepEqual(c, { leftPings: 3, envReasks: 2 });
  assert.deepEqual(Object.keys(c).sort(), ['envReasks', 'leftPings']);
});

test('bug session: needs a confirmed key in the first prompt and an ask to reproduce, diagnose or fix', T, () => {
  const r = { ticketKeys: ['XY-12'] };
  assert.equal(isBugSession(r, ['please reproduce and diagnose XY-12 now']), true);
  assert.equal(isBugSession(r, ['please look at XY-12 and explain']), false);
  assert.equal(isBugSession(r, ['please fix the list now']), false);
  assert.equal(isBugSession({ ticketKeys: [] }, ['please fix XY-12 now']), false);
});

test('ownerPrompts skips notices and interrupts', T, () => {
  const lines = [human(10, 0, 'one two three'), human(10, 1, '[Request interrupted by user]'),
    JSON.stringify({ type: 'user', origin: { kind: 'task-notification' }, message: { role: 'user', content: 'x' } })];
  assert.deepEqual(ownerPrompts(lines), ['one two three']);
});

/** A sandbox with a Vault, a Core and a transcript root. */
function sandbox() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'baseline-'));
  after(() => fs.rmSync(root, { recursive: true, force: true }));
  const vault = path.join(root, 'vault'); const core = path.join(root, 'core'); const tr = path.join(root, 'tr'); const home = path.join(root, 'home');
  for (const d of [vault, core, tr, home]) fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(core, 'eos.yaml'), 'version: 0\nbudgets:\n  always_loaded: 6000\n  l0_bootstrap: 1200\n  l1_listing: 2500\n  l0_memory: 800\n');
  const proj = (id, sens, p) => { fs.mkdirSync(path.join(vault, 'projects', id), { recursive: true }); fs.writeFileSync(path.join(vault, 'projects', id, 'project.yaml'), `id: ${id}\nname: "n"\nrepos:\n  r: { remote: "x", paths: ["${p}"] }\nsensitivity: ${sens}\n`); };
  proj('a', 'confidential', 'C:/src/alpha-*'); proj('b', 'confidential', 'C:/src/beta'); proj('c', 'restricted', 'C:/src/gamma');
  const put = (dir, id, lines) => { fs.mkdirSync(path.join(tr, dir), { recursive: true }); fs.writeFileSync(path.join(tr, dir, id + '.jsonl'), lines.join('\n') + '\n'); };
  // A: 12 sessions; the last 11 are bug sessions of the ticket pair XY-1..XY-11, plus one resume of XY-11.
  const tracker = (d, m, key) => JSON.stringify({ type: 'assistant', timestamp: ts(d, m), message: { id: 'tk' + d + key, content: [{ type: 'tool_use', id: 'tu' + d, name: 'mcp__zorkissue__get_issue', input: { issueIdOrKey: key } }] } });
  for (let i = 1; i <= 12; i++) {
    const key = `XY-${Math.min(i, 11)}`;
    const lines = session({ day: i, total: 5000 + i, prompt: i === 12 ? 'continue the work please' : `please reproduce and fix ${key} now`, extra: [tracker(i, 3, key), human(i, 10 + i, 'what is left?'), assistant(i, 12 + i, 'm9' + i, { input_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 100, output_tokens: 10 })] });
    put('C--src-alpha-' + (i % 2 ? 'one' : 'two'), 'sess-a-' + String(i).padStart(2, '0'), lines.map((l) => l.replaceAll('"timestamp":"2026-10-10', `"timestamp":"2026-10-${String(i).padStart(2, '0')}`)));
  }
  for (let i = 1; i <= 6; i++) put('C--src-beta', 'sess-b-' + i, session({ day: i, total: 6000 + i }));
  for (let i = 1; i <= 5; i++) put('C--src-gamma', 'sess-c-' + i, session({ day: i, total: 7000 + i }));
  return { root, vault, core, tr, home };
}

test('a rerun on the same sessions reproduces every figure; restricted output carries no ids, paths or dates', T, async () => {
  const s = sandbox();
  const opts = { vault: s.vault, core: s.core, claudeProjects: s.tr, claudeHome: s.home, until: Date.UTC(2026, 11, 1), n: 10, tickets: 10, resolveSkills: fakeSkills };
  const one = await run(opts);
  const files = () => ['a', 'b', 'c'].map((id) => fs.readFileSync(path.join(s.vault, 'projects', id, 'metrics', 'runs', 'baseline.jsonl'), 'utf8')).concat(fs.readFileSync(path.join(s.core, 'evals', 'baselines.md'), 'utf8'), fs.readFileSync(path.join(s.vault, 'projects', 'a', 'metrics', 'runs', 'baseline.md'), 'utf8'));
  const first = files();
  const two = await run(opts);
  assert.deepEqual(files(), first);
  assert.equal(one.aggregate, two.aggregate);
  // A, B and C each cover at least 5 sessions and name every source, the bucket and the measured total.
  for (const id of ['a', 'b', 'c']) {
    const m = one.projects[id].rows[0]; assert.ok(m.meetsMin && m.firstTurnSessions >= 5, id);
    const md = one.projects[id].md; assert.ok(md.includes(UNATTRIBUTED) && md.includes('measured total') && md.includes('chars/4'));
    for (const src of SOURCES) assert.ok(md.includes(SOURCE_LABEL[src]), src);
  }
  const c = fs.readFileSync(path.join(s.vault, 'projects', 'c', 'metrics', 'runs', 'baseline.jsonl'), 'utf8') + one.projects.c.md;
  assert.ok(!/sess-c|"session"|"paths"|"date"|C:\\|2026-10/.test(c), 'restricted project holds counts only');
  const agg = one.aggregate;
  assert.ok(!/sess-|alpha|beta|gamma|XY-/.test(agg), 'the Core aggregate names no project or case');
  assert.ok(agg.includes('0.8a run') && agg.includes(UNATTRIBUTED) && agg.includes('chars/4'));
});

test('per-ticket baseline: last 10 of 12 bug sessions, median, resume counted, placeholder row for 0.8a', T, async () => {
  const s = sandbox();
  const res = await run({ vault: s.vault, core: s.core, claudeProjects: s.tr, claudeHome: s.home, until: Date.UTC(2026, 11, 1), resolveSkills: fakeSkills, write: false });
  const rows = res.projects.a.rows;
  const meta = rows.find((r) => r.kind === 'ticket_meta'); const tickets = rows.filter((r) => r.kind === 'ticket_session');
  assert.equal(meta.found, 10); assert.equal(meta.candidates, 11); assert.equal(tickets.length, 10);
  assert.ok(tickets.slice(0, -1).every((t) => t.ownerTurns === 2 && t.leftPings === 1 && !('prompt' in t)));
  const eleven = tickets.at(-1); assert.equal(eleven.resumeSessions, 1); assert.equal(eleven.ownerTurns, 4);
  assert.ok(rows.find((r) => r.kind === 'ticket_median').ownerTurns >= 2);
  assert.equal(rows.find((r) => r.kind === 'ticket_run').run, '0.8a');
  assert.ok(res.projects.a.md.includes('median') && res.projects.a.md.includes('0.8a run'));
  assert.ok(!res.projects.b.rows.some((r) => r.kind.startsWith('ticket')));
});
