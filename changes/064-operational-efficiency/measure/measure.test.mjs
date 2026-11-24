// Plan 064 slice 0: the eval's measure script, tested offline on synthetic transcripts the test writes itself.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { classify, isCheckCommand, isSameQuery, checkCore, isAppendCommand, ledgerLines, measureSets, compareTotals } from './measure.mjs';
import { messageCost } from '../../../tools/cockpit/prices.mjs';

const T0 = Date.parse('2026-01-01T00:00:00Z');
const iso = (s) => new Date(T0 + s * 1000).toISOString();
const MODEL = 'claude-sonnet-5-5';
const USAGE = { input_tokens: 1000, output_tokens: 200, cache_read_input_tokens: 5000, cache_creation_input_tokens: 0 };
const opt = { timeout: 20000 };
const HERE = '<<' + "'EOF'";

/** Writes one transcript file the way the harness does: one line per content block, a message id repeated. */
class Transcript {
  constructor(file) { this.file = file; this.lines = []; this.n = 0; fs.mkdirSync(path.dirname(file), { recursive: true }); }
  prompt(s, text = 'go') { this.lines.push({ type: 'user', timestamp: iso(s), message: { role: 'user', content: text } }); return this; }
  /** tools: [{name, input, result?, err?}]; the results are written `dt` seconds after the message. */
  say(s, tools, { dt = 5, usage = USAGE } = {}) {
    const id = `msg_${path.basename(this.file)}_${this.n++}`;
    const uses = tools.map((t, i) => ({ type: 'tool_use', id: `${id}_t${i}`, name: t.name, input: t.input }));
    for (const u of uses) this.lines.push({ type: 'assistant', timestamp: iso(s), message: { id, model: MODEL, usage, content: [u] } });
    tools.forEach((t, i) => this.lines.push({ type: 'user', timestamp: iso(s + dt), message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: uses[i].id, content: t.result ?? 'ok', is_error: !!t.err }] } }));
    return this;
  }
  save() { fs.writeFileSync(this.file, this.lines.map((l) => JSON.stringify(l)).join('\n') + '\n'); return this.file; }
}
const sh = (command, extra = {}) => ({ name: 'Bash', input: { command }, ...extra });
const rd = (file_path, extra = {}) => ({ name: 'Read', input: { file_path }, ...extra });
const ed = (file_path, extra = {}) => ({ name: 'Edit', input: { file_path, old_string: 'a', new_string: 'b' }, ...extra });
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'measure-test-'));
const script = fileURLToPath(new URL('./measure.mjs', import.meta.url));

test('classify: the audit classes', opt, () => {
  const c = (name, input) => classify({ name, input });
  assert.equal(c('Read', { file_path: 'C:/work/app/src/a.ts' }), 'explore');
  assert.equal(c('Read', { file_path: 'C:/Projects/engineering-os/playbooks/x.md' }), 'playbook-docs');
  assert.equal(c('Bash', { command: 'git grep -n foo -- src' }), 'explore');
  assert.equal(c('Bash', { command: 'npx jest src/a.test.ts' }), 'unit/type/lint');
  assert.equal(c('Bash', { command: 'npx playwright test e2e/a.spec.ts' }), 'e2e');
  assert.equal(c('Bash', { command: `node "$EOS_CORE/tools/run-state/ledger.mjs" append run --batch - ${HERE}\nstep {"step":"S1"}\nEOF` }), 'records');
  assert.equal(c('Bash', { command: 'git commit -m x' }), 'git-write');
  assert.equal(c('Bash', { command: 'curl -s http://localhost:3000/health' }), 'server');
  assert.equal(c('Edit', { file_path: 'C:/work/app/src/a.ts' }), 'edit');
  assert.equal(c('Write', { file_path: 'C:/eos-vault/projects/p/tickets/K/runs/r1/report.md' }), 'run-docs');
  assert.equal(c('Agent', { description: 'x' }), 'dispatch');
  assert.equal(c('mcp__playwright__browser_click', {}), 'browser');
  assert.equal(c('Skill', {}), 'playbook-docs');
  // a heredoc that merely writes a spec file is not a check run
  assert.notEqual(c('Bash', { command: `cat > e2e/a.spec.ts ${HERE}\nplaywright test\nEOF` }), 'e2e');
  assert.equal(isCheckCommand('cd app && npx tsc --noEmit -p tsconfig.json'), true);
  assert.equal(isCheckCommand('git status'), false);
  // a run root given by the caller is a run document
  assert.equal(classify({ name: 'Write', input: { file_path: 'D:/trial/run-1/report.md' } }, { runRoot: 'D:/trial/run-1' }), 'run-docs');
});

test('ledgerLines: kinds from a batch body and from one-line appends', opt, () => {
  const cmd = `node ledger.mjs append "R" --batch - ${HERE}\nstep {"step":"S1","result":"pass"}\nevidence {"id":"E1"}\nprocess {"event":"started"}\nEOF`;
  assert.deepEqual(ledgerLines(cmd), { step: 1, evidence: 1, process: 1 });
  assert.deepEqual(ledgerLines('node ledger.mjs append R answer \'{"sheet":"x"}\''), { answer: 1 });
  assert.deepEqual(ledgerLines('node ledger.mjs append R --batch @subagents/fix-lines.txt'), {});
  assert.deepEqual(ledgerLines('const x = {a: 1}\nfoo {bar}'), {});
  // lines joined by a literal \n in a printf, and an append through a shell variable that holds the tool
  const printf = String.raw`L="node $EOS_CORE/tools/run-state/ledger.mjs"; printf 'step {"step":"S1"}\nevidence {"id":"E1"}\n' > b.txt; $L append "$RUN" --batch @b.txt`;
  assert.deepEqual(ledgerLines(printf), { step: 1, evidence: 1 });
  assert.equal(isAppendCommand(printf), true);
  assert.equal(isAppendCommand('node ledger.mjs validate R'), false);
});

function fixture() {
  const dir = tmp();
  const run = path.join(dir, 'runs', 'r1');
  fs.mkdirSync(path.join(run, 'work'), { recursive: true });
  const sid = 'sess-1';
  const main = new Transcript(path.join(dir, `${sid}.jsonl`));
  const A = 'C:/w/app/src/a.ts', B = 'C:/w/app/src/b.ts', C = 'C:/w/app/src/c.ts', Z = 'C:/w/app/src/z.ts';
  const spec = 'C:/w/app/e2e/x.spec.ts';
  const map = path.join(run, 'work', 'context-map.md');
  const append = `node "$EOS_CORE/tools/run-state/ledger.mjs" append "${run}" --batch - ${HERE}\nstep {"step":"S1","result":"pass"}\nevidence {"id":"E1","claim":"c","status":"confirmed","artifact":"digest"}\nprocess {"event":"started","pid":1,"command":"x"}\nEOF`;
  main.prompt(0)
    .say(10, [rd(A), sh(`git grep foo ${B}`)], { dt: 10 })
    .say(30, [sh(append)], { dt: 5 })
    .say(40, [rd(A)])
    .say(50, [ed(A)])
    .say(60, [rd(A)])
    .say(70, [sh('npx jest src/a.test.ts', { result: 'Tests: 1 failed, 2 passed' })], { dt: 10 })
    .say(90, [sh('npx jest src/a.test.ts', { result: 'Tests: 3 passed' })], { dt: 10 })
    .say(110, [ed(A)])
    .say(120, [sh('npx jest src/a.test.ts', { result: 'Tests: 3 passed' })], { dt: 10 })
    .say(135, [{ name: 'Write', input: { file_path: path.join(run, 'report.md'), content: '# r' } }])
    .say(140, [{ name: 'Edit', input: { file_path: path.join(run, 'report.md'), old_string: 'r', new_string: 'rr' } }])
    .say(145, [{ name: 'Write', input: { file_path: map, content: 'files: src/a.ts src/b.ts' } }])
    .say(150, [{ name: 'Agent', input: { description: 'investigate the layer', subagent_type: 'worker', prompt: 'p' } }], { dt: 120 })
    .say(280, [rd(C)])
    .say(290, [sh('npx playwright test e2e/x.spec.ts', { result: '1 failed' })], { dt: 10 })
    .say(305, [{ name: 'Edit', input: { file_path: spec, old_string: 'a', new_string: 'b' } }])
    .say(310, [{ name: 'Edit', input: { file_path: spec, old_string: 'b', new_string: 'c' } }])
    .say(315, [sh('npx playwright test e2e/x.spec.ts', { result: '1 passed' })], { dt: 10 })
    .save();
  const sub = new Transcript(path.join(dir, sid, 'subagents', 'agent-a1.jsonl'));
  sub.prompt(155, 'brief')
    .say(160, [rd(A), rd(Z)])
    .say(170, [sh(`cat ${B} ${Z}`)])
    .say(180, [sh(`cat >> subagents/inv-lines.txt ${HERE}\nstep {"step":"S9","result":"pass"}\nevidence {"id":"E9"}\nEOF`)])
    .save();
  fs.writeFileSync(map, 'files: src/a.ts src/b.ts');
  fs.writeFileSync(path.join(dir, sid, 'subagents', 'agent-a1.meta.json'), JSON.stringify({ description: 'investigate the layer', agentType: 'worker' }));
  return { dir, run, sid, main: main.file, map };
}

test('measureSets: every target metric on a synthetic run', opt, () => {
  const f = fixture();
  const out = measureSets([{ label: 'case-1', transcripts: [f.main], run: f.run, map: f.map }]);
  const m = out.sets[0];
  assert.equal(m.label, 'case-1');
  // T2
  assert.equal(m.t2.mainExploreCalls, 5, 'Read A, git grep B, Read A, Read A, Read C');
  assert.equal(m.t2.mainExploreByPhase['before-any-dispatch'], 4);
  assert.equal(m.t2.mainExploreByPhase['after-investigate-dispatch'], 1);
  assert.equal(m.t2.exploreCalls, 5 + 3, 'plus the subagent: Read A, Read Z, cat B Z');
  assert.equal(m.t2.crossAgentCalls, 1, 'the subagent reads A, which main explored; cat B Z has Z only from itself');
  assert.ok(m.t2.fileCalls >= 8);
  assert.equal(m.t2.rereads.total, 2, 'main reads A twice more, the second after its own edit; the subagent reads it once');
  assert.equal(m.t2.rereads.noEdit, 1, 'only the re-read with no edit of the file since the previous read counts');
  assert.deepEqual(m.t2.mapMisses.files, ['src/c.ts', 'src/z.ts']);
  assert.equal(m.t2.mapMisses.count, 2);
  assert.ok(m.t2.exploreResultTokens > 0);
  // T1
  assert.equal(m.t1.appendCalls.main, 1);
  assert.equal(m.t1.appendCalls.sub, 0);
  const call = m.t1.appendCallList[0];
  assert.equal(call.lines, 3);
  assert.equal(call.lead, '', 'a call of its own: nothing runs before the append');
  assert.equal(call.prev.cls, 'explore', 'the call before it, which says why the lines went alone');
  assert.match(call.target, /runs\/r1$/);
  assert.deepEqual(m.t1.linesByKind.step, { main: 1, sub: 1 });
  assert.deepEqual(m.t1.linesByKind.evidence, { main: 1, sub: 1 });
  assert.deepEqual(m.t1.linesByKind.process, { main: 1, sub: 0 });
  assert.equal(m.t1.linesByWriter.main, 3);
  assert.equal(m.t1.linesByWriter.sub, 2);
  assert.equal(m.t1.docWrites, 3, 'report write, report edit, map write');
  assert.equal(m.t1.docReedits, 1);
  assert.ok(m.t1.minutes > 0);
  // T4
  assert.equal(m.t4.checkRuns, 5, 'three jest, two playwright');
  assert.equal(m.t4.failedCheckRuns, 2);
  assert.equal(m.t4.staticRuns, 3);
  assert.equal(m.t4.staticFailed, 1);
  assert.equal(m.t4.rerunNoEdit, 1, 'the second jest, with no edit before it; the third and the second e2e follow an edit');
  // T3
  assert.equal(m.t3.e2eRuns, 2);
  assert.equal(m.t3.specEdits, 2);
  assert.equal(m.t3.specReedits, 1);
});

test('measureSets: active minutes cap an idle gap at 20 minutes, and cost comes from the price table', opt, () => {
  const dir = tmp();
  const t = new Transcript(path.join(dir, 's.jsonl'));
  t.prompt(0).say(10, [rd('C:/w/app/src/a.ts')], { dt: 10 }).say(10 + 60 * 60, [rd('C:/w/app/src/b.ts')], { dt: 10 }).save();
  const { sets: [m] } = measureSets([{ label: 'x', transcripts: [t.file] }]);
  // message 1: gen 10 s + tool 10 s; message 2: gen capped at 1200 s + tool 10 s
  assert.equal(Math.round(m.activeMin * 60), 10 + 10 + 1200 + 10);
  assert.ok(Math.abs(m.cost - 2 * messageCost(MODEL, USAGE)) < 1e-9);
  assert.equal(Math.round(m.idleCappedMin * 60), 3590 - 1200, 'the rest of the gap is reported');
});

test('measureSets: a window leaves out messages before and after it', opt, () => {
  const dir = tmp();
  const t = new Transcript(path.join(dir, 's.jsonl'));
  t.prompt(0).say(10, [rd('C:/w/app/src/a.ts')]).say(100, [rd('C:/w/app/src/b.ts')]).say(200, [rd('C:/w/app/src/c.ts')]).save();
  const { sets: [m] } = measureSets([{ label: 'w', transcripts: [t.file], window: [iso(50), iso(150)] }]);
  assert.equal(m.t2.exploreCalls, 1);
});

test('measureSets: totals sum counts and rederive the shares', opt, () => {
  const f = fixture();
  const out = measureSets([{ label: 'a', transcripts: [f.main] }, { label: 'b', transcripts: [f.main] }]);
  assert.equal(out.total.t2.exploreCalls, 2 * out.sets[0].t2.exploreCalls);
  assert.ok(Math.abs(out.total.t2.crossAgentShare - out.sets[0].t2.crossAgentShare) < 1e-9);
});

test('measureSets: dedupeAcross counts a shared message once', opt, () => {
  const f = fixture();
  const sets = [{ label: 'a', transcripts: [f.main] }, { label: 'b', transcripts: [f.main] }];
  const out = measureSets(sets, { dedupeAcross: true });
  assert.equal(out.sets[1].messages, 0);
  assert.equal(out.total.messages, out.sets[0].messages);
});

test('compareTotals: the change per metric in percent', opt, () => {
  const a = { total: { activeMin: 100, t2: { mainExploreCalls: 50 }, t4: { rerunNoEdit: 0 } } };
  const b = { total: { activeMin: 80, t2: { mainExploreCalls: 10 }, t4: { rerunNoEdit: 0 } } };
  const rows = Object.fromEntries(compareTotals(a, b).map((r) => [r.metric, r]));
  assert.equal(rows['activeMin'].changePct, -20);
  assert.equal(rows['t2.mainExploreCalls'].changePct, -80);
  assert.equal(rows['t4.rerunNoEdit'].changePct, null);
});

test('cli: --label/--transcript sets, --out json, a short table, --sets and --compare', opt, () => {
  const f = fixture();
  const dir = tmp();
  const run = (...a) => spawnSync(process.execPath, [script, ...a], { encoding: 'utf8', windowsHide: true });
  const a = path.join(dir, 'a.json'), b = path.join(dir, 'b.json');
  const r1 = run('--label', 'one', '--transcript', f.main, '--run', f.run, '--map', f.map, '--out', a);
  assert.equal(r1.status, 0, r1.stderr);
  assert.match(r1.stdout, /one/);
  assert.match(r1.stdout, /active min/i);
  assert.equal(JSON.parse(fs.readFileSync(a, 'utf8')).sets[0].label, 'one');
  const sets = path.join(dir, 'sets.json');
  fs.writeFileSync(sets, JSON.stringify([{ label: 'two', transcripts: [f.main] }]));
  const r3 = run('--sets', sets, '--out', b);
  assert.equal(r3.status, 0, r3.stderr);
  const r4 = run('--compare', a, b);
  assert.equal(r4.status, 0, r4.stderr);
  assert.match(r4.stdout, /t2\.mainExploreCalls/);
  assert.notEqual(run('--transcript', path.join(dir, 'missing.jsonl')).status, 0, 'a missing transcript is an error, not an empty result');
});

test('check --same asks and runs nothing: it is no check run, no failure, no rerun; a rerun is compared on the command after --', opt, () => {
  assert.equal(isSameQuery('node "$EOS_CORE/tools/run-state/check.mjs" --same R --tree -- npx jest a'), true);
  assert.equal(isSameQuery('node "$EOS_CORE/tools/run-state/check.mjs" R --id E-1 -- npx jest a'), false);
  assert.equal(isSameQuery('npx jest --same-thing'), false);
  assert.equal(checkCore('node "$EOS_CORE/tools/run-state/check.mjs" R --id E-7 --lines x -- npx jest a'), 'npx jest a');
  assert.equal(checkCore('npx jest a'), 'npx jest a');
  const dir = tmp(); const run = path.join(dir, 'runs', 'r1'); fs.mkdirSync(run, { recursive: true });
  const CK = 'node "C:/core/tools/run-state/check.mjs"';
  const t = new Transcript(path.join(dir, 's.jsonl'));
  t.prompt(0)
    .say(10, [sh(`${CK} --same ${run} --tree -- npx jest src/a.test.ts`, { result: 'none' })])
    .say(20, [sh(`${CK} ${run} --id E-1 -- npx jest src/a.test.ts`, { result: 'exit 1\nTests: 1 failed, 2 passed' })])
    .say(30, [sh(`${CK} --same ${run} --tree -- npx jest src/a.test.ts`, { result: 'none: the newest line did not pass', err: true })])
    .say(40, [ed('C:/w/app/src/a.ts')])
    .say(50, [sh(`${CK} ${run} --id E-2 -- npx jest src/a.test.ts`, { result: 'exit 0\nTests: 3 passed' })])
    .say(60, [sh(`${CK} ${run} --id E-3 -- npx jest src/a.test.ts`, { result: 'exit 0\nTests: 3 passed' })])
    .save();
  const m = measureSets([{ label: 'c', transcripts: [t.file], run }]).sets[0];
  assert.equal(m.t4.checkRuns, 3, 'the two --same calls are not runs');
  assert.equal(m.t4.failedCheckRuns, 1, 'the --same call that exited non-zero is not a failed check');
  assert.equal(m.t4.rerunNoEdit, 1, 'E-3 reran the command of E-2 with no edit between, whatever its --id');
});
