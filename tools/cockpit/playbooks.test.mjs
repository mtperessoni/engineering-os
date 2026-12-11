// The playbooks view's model: every message of a linked session goes to one run, by time, so nothing counts twice.
// Offline, over hand-made scans.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { artifactClass, fileLabel, isRecording, playbookUsageOf, playbookWeights } from './playbooks.mjs';
import { recordsOnly, scanLines } from './transcript.mjs';

const T = { timeout: 5000 };
const t = (min) => new Date(Date.parse('2026-11-07T12:00:00Z') + min * 60000).toISOString();
const msg = (min, o = {}) => ({ ts: t(min), in: 0, out: 10, cr: 100, cw: 5, ctx: 105, after: [], compacted: false, ...o });
const scan = (messages, calls = [], skills = [], agents = []) => ({ main: { messages, calls, skills }, agents });
const run = (id, o = {}) => ({ id: `a/T/${id}`, project: 'a', subject: 'T', folder: id, playbook: 'x', status: 'done', started: t(0), updated: t(60),
  sessions: [{ id: 's1', link: 'confirmed' }], timeline: { phases: [] }, reviews: [], files: [], evidence: [], ...o });
const model = (runs, scans, o = {}) => playbookUsageOf({ runs, sessions: [] }, { scanOf: (id) => scans[id] ?? null, weights: {}, now: Date.parse(t(1000)), sizeOf: () => 0, ...o });
const only = (data, name = 'x') => data.playbooks.find((p) => p.name === name);

test('a session on two runs splits by time: no message counts twice, and the rest is outside', T, () => {
  const data = model([run('x-r1', { updated: t(30) }), run('x-r2', { started: t(40), updated: t(60) })], { s1: scan([msg(10), msg(35), msg(50)]) });
  const [r2, r1] = only(data).runs;
  assert.equal(r1.new, 15);
  assert.equal(r2.new, 15);
  assert.equal(data.outside.new, 15, 'the message between the runs is on neither');
  assert.equal(only(data).new, 30);
  assert.equal(only(data).reread, 200);
});

test('where windows overlap the message goes to the newest run; an open run runs until now', T, () => {
  const data = model([run('x-r1', { status: 'active', updated: t(1) }), run('x-r2', { started: t(5), updated: t(60) })], { s1: scan([msg(2), msg(10), msg(70)]) });
  const [r2, r1] = only(data).runs;
  assert.equal(r2.folder, 'x-r2', 'newest first');
  assert.equal(r2.calls, 1, 'minute 10 is inside both: the newer takes it');
  assert.equal(r1.calls, 2, 'minutes 2 and 70: an open run has no end yet');
});

test('a probable link counts no token; a subagent of a confirmed session does', T, () => {
  const agent = { type: 'general', scan: { messages: [msg(20)], calls: [], skills: [] } };
  const data = model([run('x-r1', { sessions: [{ id: 's1', link: 'confirmed' }, { id: 's2', link: 'probable' }] })], { s1: scan([msg(10)], [], [], [agent]), s2: scan([msg(15)]) });
  assert.equal(only(data).new, 30);
  assert.equal(data.coverage.sessions, 1);
});

test('new tokens and active time go to the phase running at the time, and a long gap counts as in a session: fifteen minutes', T, () => {
  const timeline = { phases: [{ key: 'P2', title: 'Two', start: t(30) }, { key: 'P1', title: 'One', start: t(5) }] };
  const data = model([run('x-r1', { timeline })], { s1: scan([msg(1), msg(10), msg(12), msg(30), msg(50)]) });
  const p = only(data);
  assert.deepEqual(p.phases.map((x) => [x.key, x.title, x.new]), [['_start', 'Before the first phase', 15], ['P1', 'One', 30], ['P2', 'Two', 30]]);
  assert.equal(p.runs[0].active_min, 9 + 2 + 15 + 15, 'gaps of 9, 2, 18 and 20 minutes');
  assert.equal(p.phases[1].active_min, 2, 'minutes 10 to 12');
});

test('review 1: a skill loads before its run starts, and its SKILL.md still counts on that run', T, () => {
  const weights = { x: { skill_tokens: 2000, files_tokens: 2000, files: 1, declares_reads: true } };
  const data = model([run('x-r1', { started: t(2) })], { s1: scan([msg(1), msg(3), msg(4)], [], [{ name: 'x', ts: t(1), via: 'tool' }]) }, { weights });
  assert.equal(only(data).artifacts.skill.reads, 1);
  assert.deepEqual(data.files.map((f) => f.file), ['x/SKILL.md']);
});

test('review 1: a skill before its run never charges the older run of another playbook', T, () => {
  const weights = { y: { skill_tokens: 2000, files_tokens: 2000, files: 1, declares_reads: true } };
  const data = model([run('x-r1', { status: 'active', started: t(0) }), run('y-r1', { playbook: 'y', started: t(10) })], { s1: scan([msg(5), msg(11)], [], [{ name: 'y', ts: t(5), via: 'tool' }]) }, { weights });
  assert.equal(only(data, 'x').artifacts.skill.reads, 0);
  assert.equal(only(data, 'y').artifacts.skill.reads, 1);
});

test('review 1: a run with no transcript has no active time, and stays out of the median', T, () => {
  const data = model([run('x-r1', { started: t(0), sessions: [] }), run('x-r2', { started: t(100), updated: t(130), sessions: [{ id: 's1', link: 'confirmed' }] })], { s1: scan([msg(101), msg(103)]) });
  const p = only(data);
  assert.equal(p.runs.find((r) => r.folder === 'x-r1').active_min, null);
  assert.equal(p.active_median, 2);
  assert.equal(p.active_min, 2);
});

test('review 1: the median of an even list is the middle of its two middles', T, () => {
  const data = model([run('x-r1', { elapsed_min: 10 }), run('x-r2', { started: t(5), elapsed_min: 100 })], {});
  assert.equal(only(data).elapsed_median, 55);
});

test('review 1: only a command that runs a record tool records; naming its file does not', T, () => {
  for (const target of ['grep -n x tools/run-log/log.mjs', 'git diff -- tools/run-log/ledger.mjs', 'cat tools/x/checks.mjs | head -5', 'npm test node tools/run-log/ledger.mjs append']) assert.equal(isRecording({ name: 'Bash', target }), false, target);
  for (const target of ['node "$EOS_CORE/tools/run-log/log.mjs" note --subject x', 'cd /c/x && node tools/run-log/ledger.mjs append a b', 'L="node C:/x/tools/run-log/ledger.mjs"; $L append a', 'FOO=1 node ledger.mjs validate']) assert.equal(isRecording({ name: 'Bash', target }), true, target);
});

test('review 1: the whole command decides, so work past the clip or on the next line is seen', T, () => {
  const lines = (command) => scanLines([JSON.stringify({ type: 'assistant', timestamp: t(0), message: { id: 'm1', role: 'assistant', usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: 'tool_use', id: 'c1', name: 'Bash', input: { command } }] } })]).calls[0];
  assert.equal(isRecording(lines(`node tools/run-log/ledger.mjs append "${'x'.repeat(250)}" && npm test`)), false, 'past the clip');
  assert.equal(isRecording(lines('node tools/run-log/ledger.mjs append a\nnpm test')), false, 'on the next line');
  assert.equal(isRecording(lines('node tools/run-log/ledger.mjs append a\nnode tools/run-log/log.mjs note b')), true, 'both record');
});

test('review 1: what is quoted, continued or in a heredoc is not a command of its own', T, () => {
  const yes = ['node tools/run-log/log.mjs note --subject p --did "a; b && c" --left "none"',
    `cd /x && R=y; L="node $EOS_CORE/tools/run-state/ledger.mjs"\n$L append $R evidence '{"a":"b; c"}'\n$L append $R ask '{"q":"d\\ne"}'`,
    `node "$EOS_CORE/tools/run-state/ledger.mjs" append r --batch - <<'EOF'\nstep {"a":"b; c"}\nEOF`,
    'node tools/run-state/ledger.mjs append a \\\n  --flag b',
    `node x/ledger.mjs append a 'first line\nsecond; line'`,
    'export EOS_CORE=/c/core && node "$EOS_CORE/tools/run-log/log.mjs" note --subject p',
    '# close the step\nnode x/ledger.mjs validate r; echo "exit $?"',
    'LEDGER="$EOS_CORE/tools/run-state/ledger.mjs"\nnode "$LEDGER" append a\n"$LEDGER" append b',
    'node "$EOS_CORE"/tools/run-log/log.mjs note --subject p',
    'node "$env:EOS_CORE\\tools\\run-log\\log.mjs" note --subject p'];
  for (const c of yes) assert.equal(recordsOnly(c), true, c);
  const no = ['node x/ledger.mjs append a "b; c"\nnpm test', 'node x/ledger.mjs append a <<EOF\nbody\nEOF\nnpm test', 'node x/log.mjs brief p | head -5; git status --short', 'echo "node x/ledger.mjs"',
    'node scripts/deploy-checks.mjs', 'node tools/run-log.mjs', 'node a/error.log.mjs'];
  for (const c of no) assert.equal(recordsOnly(c), false, c);
});

test('review 2: a PowerShell call that only records is marked too, and a half minute never reaches the page', T, () => {
  assert.equal(isRecording({ name: 'PowerShell', target: 'node "$env:EOS_CORE\\tools\\run-log\\log.mjs" note --subject p' }), true);
  const line = JSON.stringify({ type: 'assistant', timestamp: t(0), message: { id: 'm1', role: 'assistant', usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: 'tool_use', id: 'c1', name: 'PowerShell', input: { command: 'node x/ledger.mjs validate r' } }] } });
  assert.equal(scanLines([line]).calls[0].records_only, true);
  assert.equal(only(model([run('x-r1', { elapsed_min: 12 }), run('x-r2', { started: t(5), elapsed_min: 13 })], {})).elapsed_median, 13);
});

test('review 1: each playbook has its own heaviest files, with only its own cost', T, () => {
  const read = (id, file) => ({ id, name: 'Read', target: `C:/core/playbooks/${file}`, chars: 4000, ts: t(0) });
  const calls = [read('c1', '_shared/run-contract.md'), read('c2', 'x/SKILL.md'), read('c3', '_shared/run-contract.md'), read('c4', 'y/SKILL.md')];
  const data = model([run('x-r1', { updated: t(30) }), run('y-r1', { playbook: 'y', started: t(40), updated: t(70) })], { s1: scan([msg(1, { after: ['c1', 'c2'] }), msg(2), msg(41, { after: ['c3', 'c4'] }), msg(42)], calls) });
  assert.deepEqual(only(data, 'x').files.map((f) => f.file).sort(), ['_shared/run-contract.md', 'x/SKILL.md']);
  assert.equal(only(data, 'x').files.find((f) => f.file === '_shared/run-contract.md').reads, 1, 'not the reads of y');
  assert.equal(data.files.find((f) => f.file === '_shared/run-contract.md').reads, 2, 'the page of all still sums them');
});

test('review 1: a skill read through the Skill tool counts once', T, () => {
  const weights = { x: { skill_tokens: 2000, files_tokens: 2000, files: 1, declares_reads: true } };
  const data = model([run('x-r1')], { s1: scan([msg(1), msg(2, { after: ['c1'] }), msg(3)], [{ id: 'c1', name: 'Skill', target: 'x', chars: 100, ts: t(1) }], [{ name: 'x', ts: t(1), via: 'tool' }]) }, { weights });
  assert.equal(only(data).artifacts.skill.reads, 1);
});

test('review 1: at the stop limit a run is over it, as Alerts says', T, () => {
  assert.equal(only(model([run('x-r1', { elapsed_min: 100, estimate_min: 50, stop_at_min: 100 })], {})).runs[0].over, 'stop');
});

test('review 1: the statuses keep one order whatever the oldest run is doing', T, () => {
  const a = only(model([run('x-r1', { status: 'done' }), run('x-r2', { started: t(5), status: 'active' })], {}));
  const b = only(model([run('x-r1', { status: 'active' }), run('x-r2', { started: t(5), status: 'done' })], {}));
  assert.deepEqual(Object.keys(a.by_status), Object.keys(b.by_status));
});

test('the same phase key of two runs is one row, in the order of the first run', T, () => {
  const a = { phases: [{ key: 'P1', title: 'One', start: t(0) }, { key: 'P2', title: 'Two', start: t(10) }] };
  const b = { phases: [{ key: 'P2', title: 'Two', start: t(40) }, { key: 'P3', title: 'Three', start: t(50) }] };
  const data = model([run('x-r1', { updated: t(30), timeline: a }), run('x-r2', { started: t(40), updated: t(60), timeline: b })], { s1: scan([msg(1), msg(11), msg(41), msg(51)]) });
  assert.deepEqual(only(data).phases.map((x) => [x.key, x.new]), [['P1', 15], ['P2', 30], ['P3', 15]]);
});

test('a file is classed by what it is, wherever the skill is installed', T, () => {
  const c = (target) => artifactClass({ name: 'Read', target });
  assert.equal(c('C:/Projects/engineering-os/playbooks/bug-resolution/SKILL.md'), 'skill');
  assert.equal(c('C:\\Users\\me\\.claude\\skills\\pr-review\\SKILL.md'), 'skill');
  assert.equal(c('C:/Projects/engineering-os/playbooks/_shared/run-contract.md'), 'contract');
  assert.equal(c('C:/Users/me/.claude/skills/ticket-tester/shared/sheets.md'), 'contract');
  assert.equal(c('C:/Users/me/.claude/skills/ticket-tester/references/test-plan.md'), 'references');
  assert.equal(c('C:/Projects/eos-vault/projects/a/tickets/T/runs/x-r1/verification/ac-matrix.md'), 'records');
  assert.equal(c('C:/Work/fe/src/app.ts'), 'work');
  assert.equal(artifactClass({ name: 'Edit', target: 'C:/Projects/engineering-os/playbooks/x/SKILL.md' }), 'work', 'writing a skill is work, not its load');
  assert.equal(artifactClass({ name: 'Bash', target: 'node tools/run-state/ledger.mjs validate' }), 'records');
  assert.equal(fileLabel('C:/Users/me/.claude/skills/ticket-tester/shared/sheets.md'), '_shared/sheets.md');
  assert.equal(fileLabel('C:/Projects/engineering-os/playbooks/_shared/sheets.md'), '_shared/sheets.md', 'one file, however it was reached');
  assert.equal(fileLabel('C:/Users/me/.claude/skills/ticket-tester/references/test-plan.md'), 'ticket-tester/references/test-plan.md');
  assert.equal(fileLabel('C:/Work/fe/src/app.ts'), null);
});

test('a call only records when every part of its command does', T, () => {
  const r = (target) => isRecording({ name: 'Bash', target });
  assert.equal(r('node "$EOS_CORE/tools/run-state/ledger.mjs" append x'), true);
  assert.equal(r('cd /c/x && node tools/run-log/log.mjs note --subject y'), true);
  assert.equal(r('npm test && node tools/run-state/ledger.mjs append x'), false, 'a record riding on real work costs no call');
  assert.equal(r('node tools/changelog.mjs'), false);
  assert.equal(r('cd /c/v/a && R=tickets/T/runs/x-r2; L="node $EOS_CORE/tools/run-state/ledger.mjs"; $L append $R evidence x'), true, 'through a variable');
  assert.equal(r('L="node tools/run-state/ledger.mjs" $L validate; node tools/run-state/checks.mjs ask x'), true);
  assert.equal(r('L="node tools/run-state/ledger.mjs"; npm test; $L append x'), false);
  assert.equal(isRecording({ name: 'Read', target: 'ledger.mjs' }), false);
});

test('what a read costs: its size times the calls that re-read it, until a compaction clears it', T, () => {
  const read = { id: 'c1', name: 'Read', target: 'C:/core/playbooks/x/references/big.md', chars: 4000, ts: t(1) };
  const work = { id: 'c2', name: 'Read', target: 'C:/Work/app.ts', chars: 400, ts: t(1) };
  const data = model([run('x-r1')], { s1: scan([msg(1), msg(2, { after: ['c1', 'c2'] }), msg(3), msg(4), msg(5, { compacted: true }), msg(6)], [read, work]) });
  const a = only(data).artifacts;
  assert.deepEqual(a.references, { reads: 1, tokens_est: 1000, reread_est: 2000 }, 'minutes 3 and 4 re-read it; the compaction at 5 ends it');
  assert.deepEqual(a.work, { reads: 1, tokens_est: 100, reread_est: 200 });
  assert.deepEqual(data.files, [{ file: 'x/references/big.md', cls: 'references', reads: 1, tokens_est: 1000, reread_est: 2000 }], 'a file of the work is never listed');
});

test('an image counts what a model pays for it, not the length of its base64', T, () => {
  const shot = { id: 'c1', name: 'Read', target: 'C:/v/a/tickets/T/runs/x-r1/work/shot.png', chars: 252000, images: 1, image_chars: 250000, ts: t(1) };
  const data = model([run('x-r1')], { s1: scan([msg(1), msg(2, { after: ['c1'] }), msg(3)], [shot]) });
  assert.deepEqual(only(data).artifacts.records, { reads: 1, tokens_est: 500 + 1500, reread_est: 2000 });
  const lines = [{ type: 'assistant', timestamp: t(1), message: { id: 'm1', usage: {}, content: [{ type: 'tool_use', id: 'c1', name: 'Read', input: { file_path: 'a.png' } }] } },
    { type: 'user', timestamp: t(1), message: { content: [{ type: 'tool_result', tool_use_id: 'c1', content: [{ type: 'image', source: { data: 'x'.repeat(40) } }, { type: 'text', text: 'abc' }] }] } }];
  const [call] = scanLines(lines.map((l) => JSON.stringify(l))).calls;
  assert.deepEqual([call.chars, call.images, call.image_chars], [43, 1, 40], 'the audit keeps its chars; the images are said apart');
});

test('a skill loaded by its tool counts its SKILL.md, which no tool result carries', T, () => {
  const weights = { x: { skill_tokens: 500, files_tokens: 900, files: 3, declares_reads: true } };
  const data = model([run('x-r1')], { s1: scan([msg(1), msg(2), msg(3)], [], [{ name: 'x', via: 'tool', ts: t(1) }]) }, { weights });
  assert.deepEqual(only(data).artifacts.skill, { reads: 1, tokens_est: 500, reread_est: 1000 });
  assert.equal(data.files[0].file, 'x/SKILL.md');
});

test('a call that exists only to record costs its whole context re-read', T, () => {
  const rec = { id: 'c1', name: 'Bash', target: 'node tools/run-state/ledger.mjs append', chars: 40, ts: t(1) };
  const real = { id: 'c2', name: 'Bash', target: 'npm test', chars: 40, ts: t(2) };
  const data = model([run('x-r1')], { s1: scan([msg(1), msg(2, { after: ['c1'], cr: 700 }), msg(3, { after: ['c2'], cr: 900 })], [rec, real]) });
  assert.deepEqual(only(data).recording, { calls: 1, reread: 700 });
});

test('what a run spent against its limits, its size on disk and what cannot be read', T, () => {
  const data = model([
    run('x-r1', { elapsed_min: 940, estimate_min: 75, stop_at_min: 126, files: ['a', 'b'], dir: 'D', evidence: [{}], reviews: [{ round: 1 }, { round: 2 }], status: 'active' }),
    run('x-r2', { elapsed_min: 100, estimate_min: 75, stop_at_min: 126, sessions: [{ id: 's9', link: 'confirmed' }] }),
    run('x-r3', { elapsed_min: 10, estimate_min: 75, stop_at_min: null, sessions: [] }),
  ], { s1: scan([msg(1)]) }, { sizeOf: (f) => (f.endsWith('a') ? 7 : 3) });
  const p = only(data);
  assert.deepEqual(p.runs.map((r) => r.over), ['stop', 'estimate', null]);
  assert.deepEqual([p.over_stop, p.over_estimate], [1, 2]);
  assert.equal(p.elapsed_median, 100);
  assert.equal(p.review_rounds, 2);
  assert.equal(p.runs[0].disk_bytes, 10);
  assert.equal(p.runs[0].evidence, 1);
  assert.equal(p.disk_bytes, 10);
  assert.deepEqual(p.by_status, { active: 1, done: 2 });
  assert.deepEqual(data.coverage, { runs: 3, sessions: 2, read: 1, missing: 1 });
});

test('playbooks come in a fixed order, runs newest first, and one with no run is only named', T, () => {
  const weights = { a: { skill_tokens: 1 }, z: { skill_tokens: 1 }, idle: { skill_tokens: 9, files_tokens: 20, files: 2, declares_reads: false } };
  const data = model([run('z-r1', { playbook: 'z', started: t(0) }), run('z-r2', { playbook: 'z', started: t(5) }), run('a-r1', { playbook: 'a' }),
    { ...run('old'), legacy: true, playbook: null }], { s1: scan([msg(1)]) }, { weights });
  assert.deepEqual(data.playbooks.map((p) => p.name), ['a', 'z']);
  assert.deepEqual(only(data, 'z').runs.map((r) => r.folder), ['z-r2', 'z-r1']);
  assert.deepEqual(data.never_run, [{ name: 'idle', skill_tokens: 9, files_tokens: 20, files: 2, declares_reads: false }]);
});

test('no run, no scan, a bad date: an answer, never a throw', T, () => {
  assert.deepEqual(model([], {}).playbooks, []);
  const data = model([run('x-r1', { started: null })], { s1: scan([msg(1), { ...msg(2), ts: 'nope' }]) });
  assert.equal(only(data).new, 0);
  assert.equal(data.outside.new, 15, 'no window, and a bad date is skipped');
});

test('a playbook weighs its SKILL.md and all its files, and says whether it declares its reads', T, () => {
  const core = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-pb-'));
  try {
    fs.mkdirSync(path.join(core, 'playbooks', '_shared'), { recursive: true });
    fs.mkdirSync(path.join(core, 'playbooks', 'lean', 'references'), { recursive: true });
    fs.mkdirSync(path.join(core, 'playbooks', 'old'), { recursive: true });
    fs.writeFileSync(path.join(core, 'playbooks', '_shared', 'run-contract.md'), 'c'.repeat(40));
    fs.writeFileSync(path.join(core, 'playbooks', 'lean', 'SKILL.md'), `| Phase | Gate | Read on entry |\n${'s'.repeat(367)}`);
    fs.writeFileSync(path.join(core, 'playbooks', 'lean', 'references', 'a.md'), 'r'.repeat(400));
    fs.writeFileSync(path.join(core, 'playbooks', 'old', 'SKILL.md'), 'x'.repeat(40));
    const w = playbookWeights(core);
    assert.deepEqual(Object.keys(w), ['lean', 'old'], 'the shared files belong to no playbook');
    assert.deepEqual(w.lean, { skill_tokens: 100, files_tokens: 200, files: 2, declares_reads: true });
    assert.equal(w.old.declares_reads, false);
    assert.deepEqual(playbookWeights(path.join(core, 'nope')), {});
  } finally { fs.rmSync(core, { recursive: true, force: true }); }
});

// Plan 085 S7b review F1: a skill that declares its reads as Know-how lines (no phase table) declares its reads.
test('a SKILL.md with Know-how lines declares its reads', T, () => {
  const core = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-pbw-'));
  try {
    fs.mkdirSync(path.join(core, 'playbooks', 'kh'), { recursive: true });
    fs.writeFileSync(path.join(core, 'playbooks', 'kh', 'SKILL.md'), '# kh\n\n## Know-how\n- Read `references/a.md` when the plan starts.\n');
    assert.equal(playbookWeights(core).kh.declares_reads, true);
  } finally { fs.rmSync(core, { recursive: true, force: true }); }
});
