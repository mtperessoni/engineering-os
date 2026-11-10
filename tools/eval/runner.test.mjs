// Tests of tools/eval/runner.mjs: offline, with a fake harness script and a per-test timeout.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { parseTranscript, parseGrader, parseJudgeVerdict, report, shuffle } from './runner.mjs';

const HERE = import.meta.dirname;
const RUNNER = path.join(HERE, 'runner.mjs');
const INSTALL = path.join(HERE, '..', 'install-skill.mjs');
const T = { timeout: 60000 };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-runner-test-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const git = (dir, ...a) => execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', windowsHide: true }).trim();
const w = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };

// A tiny Core: rules, one playbook, one agent, install-skill.mjs; two commits (refs v1 and v2).
const core = path.join(tmp, 'core');
fs.mkdirSync(core);
git(core, 'init', '-q', '-b', 'main');
git(core, 'config', 'user.name', 't'); git(core, 'config', 'user.email', 't@example.invalid');
for (const r of ['bootstrap', 'core', 'delivery']) w(path.join(core, 'rules', `${r}.md`), `# ${r} v1\n`);
w(path.join(core, 'playbooks', 'demo', 'SKILL.md'), '---\nname: demo\ndescription: d\nmetadata:\n  eos-maturity: "experimental"\n---\nbody\n');
w(path.join(core, 'agents', 'helper.md'), '# helper\n');
w(path.join(core, 'tools', 'install-skill.mjs'), fs.readFileSync(INSTALL, 'utf8'));
w(path.join(core, 'unrelated', 'x.txt'), 'x');
git(core, 'add', '-A'); git(core, 'commit', '-q', '-m', 'v1'); git(core, 'tag', 'v1');
w(path.join(core, 'rules', 'core.md'), '# core v2\n');
git(core, 'add', '-A'); git(core, 'commit', '-q', '-m', 'v2'); git(core, 'tag', 'v2');

// The fake harness: prints a canned stream-json transcript.
const fake = path.join(tmp, 'fake-harness.mjs');
w(fake, `
import fs from 'node:fs'; import path from 'node:path';
const prompt = process.argv[process.argv.indexOf('-p') + 1];
const cfg = process.env.CLAUDE_CONFIG_DIR;
const skills = fs.existsSync(path.join(cfg, 'skills')) ? fs.readdirSync(path.join(cfg, 'skills')) : [];
const out = (o) => console.log(JSON.stringify(o));
if (process.env.FAKE_LOG) fs.appendFileSync(process.env.FAKE_LOG, JSON.stringify({ argv: process.argv.slice(2), cfg, core: process.env.EOS_CORE, cwd: process.cwd(), skills, claude: fs.existsSync(path.join(cfg, 'CLAUDE.md')) ? fs.readFileSync(path.join(cfg, 'CLAUDE.md'), 'utf8') : null, agents: fs.existsSync(path.join(cfg, 'agents')) ? fs.readdirSync(path.join(cfg, 'agents')) : [] }) + '\\n');
if (prompt.startsWith('You are a grader')) {
  out({ type: 'result', subtype: 'success', is_error: false, num_turns: 1, duration_ms: 5, usage: { input_tokens: 1, output_tokens: 1 }, result: 'thinking...\\n' + (process.env.FAKE_JUDGE ?? '{"pass": true, "evidence": "looks right"}') });
  process.exit(0);
}
if (process.env.FAKE_MODE === 'hang') setInterval(() => {}, 1000);
else {
  const listed = process.env.FAKE_MODE === 'contaminated' ? [...skills, 'foreign-skill'] : skills;
  out({ type: 'system', subtype: 'init', model: 'fake-model', skills: listed, claude_code_version: '9.9.9' });
  out({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 'a', name: 'Skill', input: { skill: 'demo' } }] } });
  out({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'a', is_error: false }] } });
  out({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 'b', name: 'Read', input: { file_path: '/x/a.txt' } }, { type: 'tool_use', id: 'c', name: 'Bash', input: { command: 'ls' } }] } });
  out({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'b', is_error: false }, { type: 'tool_result', tool_use_id: 'c', is_error: true }] } });
  out({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 'd', name: 'Read', input: { file_path: '/x/a.txt' } }] } });
  out({ type: 'result', subtype: 'success', is_error: false, num_turns: 3, duration_ms: 1234, total_cost_usd: 0.5, usage: { input_tokens: 10, output_tokens: 20, cache_read_input_tokens: 100, cache_creation_input_tokens: 5 }, result: 'done' });
}
`);

function makeCase(name, { cwd = 'empty', graders = {} } = {}) {
  const dir = path.join(tmp, 'cases', name);
  w(path.join(dir, 'case.yaml'), `schema_version: "1.1"\nname: ${name}\ncwd: ${cwd}\n`);
  w(path.join(dir, 'prompt.md'), '---\ntags: [demo]\nmax_turns: 250\n---\n\nDo the thing.\n');
  for (const [f, s] of Object.entries(graders)) w(path.join(dir, 'graders', f), s);
  return dir;
}
const passCode = '---\ntype: code\ncommand: node -e process.exit(0)\n---\nexits zero\n';
const failCode = '---\ntype: code\ncommand: node -e process.exit(1)\n---\nexits one\n';
const llm = '---\ntype: llm\n---\nThe sheet is right.\n';

function run(args, env = {}) {
  return spawnSync(process.execPath, [RUNNER, ...args], { encoding: 'utf8', cwd: core, windowsHide: true, env: { ...process.env, CLAUDE_CODE_OAUTH_TOKEN: 'tok', ...env }, timeout: 55000 });
}
const records = (out) => fs.readFileSync(path.join(out, 'results.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));

test('parseTranscript counts tokens, turns, tools, errors, activations, rereads', T, () => {
  const lines = [
    { type: 'system', subtype: 'init', model: 'm', skills: ['demo'] },
    { type: 'assistant', message: { content: [{ type: 'tool_use', id: 'a', name: 'Skill', input: { skill: 'demo' } }, { type: 'tool_use', id: 'r', name: 'Read', input: { file_path: '/p/other/SKILL.md' } }] } },
    { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'a', is_error: true }] } },
    { type: 'assistant', message: { content: [{ type: 'tool_use', id: 'r2', name: 'Read', input: { file_path: '/p/other/SKILL.md' } }] } },
    { type: 'result', subtype: 'success', num_turns: 2, duration_ms: 99, usage: { input_tokens: 1, output_tokens: 2, cache_read_input_tokens: 3, cache_creation_input_tokens: 4 } },
  ].map((o) => JSON.stringify(o)).join('\n');
  const p = parseTranscript(lines);
  assert.deepEqual(p.tokens, { input: 1, output: 2, cache_read: 3, total: 10 });
  assert.equal(p.turns, 2);
  assert.equal(p.time_ms, 99);
  assert.deepEqual(p.tool_calls, { total: 3, errors: 1, rereads: 1 });
  assert.deepEqual(p.activated, ['demo', 'other']);
  assert.equal(p.files_read, 1);
  assert.deepEqual(p.init_skills, ['demo']);
  assert.equal(p.model, 'm');
  assert.equal(p.error, undefined);
});

test('parseTranscript: no result event or garbage is an error', T, () => {
  assert.match(parseTranscript('not json\n').error, /result|parse/i);
  assert.match(parseTranscript('').error, /result|parse/i);
});

test('parseGrader reads type and command from the frontmatter', T, () => {
  assert.deepEqual(parseGrader(passCode, '01-a.md'), { id: '01-a', type: 'code', command: 'node -e process.exit(0)', text: 'exits zero' });
  assert.equal(parseGrader(llm, '02-b.md').type, 'llm');
  assert.throws(() => parseGrader('---\ntype: code\n---\nno command\n', '03.md'), /command/);
});

test('parseJudgeVerdict: last JSON object; null or junk is unknown', T, () => {
  assert.equal(parseJudgeVerdict('x {"pass": true, "evidence": "e"}').pass, true);
  assert.equal(parseJudgeVerdict('{"pass": false, "evidence": "e"}').pass, false);
  assert.equal(parseJudgeVerdict('{"pass": null, "evidence": "e"}').pass, null);
  assert.equal(parseJudgeVerdict('no json here').pass, null);
});

test('shuffle keeps the elements', T, () => {
  assert.deepEqual(shuffle(['a', 'b', 'c']).sort(), ['a', 'b', 'c']);
});

test('refuses to start without a token or key (exit 3)', T, () => {
  const c = makeCase('noauth', { graders: { '01.md': passCode } });
  const r = spawnSync(process.execPath, [RUNNER, 'run', '--cases', c, '--arms', 'prev=v1,new=v2', '--out', path.join(tmp, 'o0'), '--harness', `node ${fake}`], { encoding: 'utf8', cwd: core, windowsHide: true, env: { ...process.env, CLAUDE_CODE_OAUTH_TOKEN: '', ANTHROPIC_API_KEY: '' }, timeout: 30000 });
  assert.equal(r.status, 3);
  assert.match(r.stderr, /claude setup-token/);
  assert.match(r.stderr, /CLAUDE_CODE_OAUTH_TOKEN/);
});

test('--dry-run prints trials and config dirs and spawns nothing', T, () => {
  const c = makeCase('dry', { graders: { '01.md': passCode } });
  const log = path.join(tmp, 'dry.log');
  const out = path.join(tmp, 'o1');
  const r = run(['run', '--cases', c, '--arms', 'prev=v1,new=v2', '--trials', '2', '--out', out, '--harness', `node ${fake}`, '--dry-run'], { FAKE_LOG: log });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /4 trial/);
  assert.match(r.stdout, /dry/);
  assert.match(r.stdout, /config: .*prev/);
  assert.match(r.stdout, /config: .*new/);
  assert.equal(fs.existsSync(log), false);
  assert.equal(fs.existsSync(path.join(out, 'results.jsonl')), false);
});

test('a full run: arms isolated, results recorded, trial dir removed', T, () => {
  const c = makeCase('full', { graders: { '01-code.md': passCode, '02-llm.md': llm } });
  const log = path.join(tmp, 'full.log');
  const out = path.join(tmp, 'o2');
  const r = run(['run', '--cases', c, '--arms', 'prev=v1,new=v2', '--trials', '2', '--out', out, '--harness', `node ${fake}`], { FAKE_LOG: log });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  const recs = records(out);
  assert.equal(recs.length, 4);
  for (const x of recs) {
    assert.equal(x.schema, 1);
    assert.equal(x.pass, true);
    assert.equal(x.score, 1);
    assert.equal(x.case, 'full');
    assert.deepEqual(x.tokens, { input: 10, output: 20, cache_read: 100, total: 135 });
    assert.equal(x.time_ms, 1234);
    assert.deepEqual(x.tool_calls, { total: 4, errors: 1, rereads: 1 });
    assert.deepEqual(x.activated, ['demo']);
    assert.equal(x.model, 'fake-model');
    assert.equal(fs.existsSync(x.transcript), true);
    assert.match(x.transcript.replace(/\\/g, '/'), /full\/run-[0-9a-z-]+\/(prev|new)-t[12]\/transcript\.jsonl$/);
    assert.equal(x.graders.length, 2);
  }
  assert.deepEqual(recs.map((x) => x.arm).sort(), ['new', 'new', 'prev', 'prev']);
  const calls = fs.readFileSync(log, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  const isJudge = (x) => x.argv[x.argv.indexOf('-p') + 1].startsWith('You are a grader');
  const agent = calls.filter((x) => !isJudge(x));
  assert.equal(agent.length, 4);
  for (const a of agent) {
    assert.equal(a.argv[0], '-p');
    assert.ok(a.argv.includes('stream-json') && a.argv.includes('--verbose') && a.argv.includes('--max-turns'));
    assert.deepEqual(a.skills, ['demo']);
    assert.deepEqual(a.agents, ['helper.md']);
    assert.match(a.claude, /@.*rules\/bootstrap\.md/);
    assert.match(a.claude, /@.*rules\/delivery\.md/);
    assert.equal(fs.existsSync(a.cwd), false, 'the trial dir is removed after grading');
    assert.match(a.core.replace(/\\/g, '/'), /_arms\/run-[0-9a-z-]+\/(prev|new)\/core$/, 'per run: two runs at once never share an arm');
  }
  assert.equal(new Set(agent.map((a) => a.claude)).size, 2, 'one config per arm');
  const newCore = agent.find((a) => /_arms\/run-[^/]+\/new\//.test(a.core.replace(/\\/g, '/'))).core;
  assert.match(fs.readFileSync(path.join(newCore, 'rules', 'core.md'), 'utf8'), /v2/);
  assert.equal(fs.existsSync(path.join(newCore, 'unrelated')), false);
  const judges = calls.filter(isJudge);
  assert.equal(judges.length, 4);
  for (const j of judges) assert.deepEqual(j.skills, [], 'the judge has no skills');
});

test('a second run into the same --out keeps the first run transcripts and adds its trials', T, () => {
  const c = makeCase('twice', { graders: { '01-code.md': passCode } });
  const out = path.join(tmp, 'o-twice');
  for (let i = 0; i < 2; i++) {
    const r = run(['run', '--cases', c, '--arms', 'prev=v1,new=v2', '--trials', '1', '--out', out, '--harness', `node ${fake}`]);
    assert.equal(r.status, 0, r.stderr + r.stdout);
  }
  const recs = records(out);
  assert.equal(recs.length, 4);
  assert.equal(new Set(recs.map((x) => x.run)).size, 2, 'one run id per invocation');
  assert.equal(new Set(recs.map((x) => x.transcript)).size, 4, 'no transcript path shared by two trials');
  for (const x of recs) assert.equal(fs.existsSync(x.transcript), true);
});

test('report: an arm whose records of one case carry two versions is not compared', T, () => {
  const v = (rows, version) => rows.map((r) => ({ ...r, version }));
  const rows = [...v(many('prev', 'a', [true, true, true]), 'v1@a'), ...v(many('new', 'a', [true, true, true]), 'v2@b'),
    ...v(many('new', 'a', [true, true, true]).map((r) => ({ ...r, run: 'run-2' })), 'v2@c'), ...v(many('prev', 'a', [true, true, true]).map((r) => ({ ...r, run: 'run-2' })), 'v1@a')];
  const r = report(rows, A);
  assert.equal(r.verdict, 'inconclusive');
  assert.deepEqual(r.uneven, ['a']);
});

test('a failing code grader fails the trial', T, () => {
  const c = makeCase('failing', { graders: { '01.md': passCode, '02.md': failCode } });
  const out = path.join(tmp, 'o3');
  const r = run(['run', '--cases', c, '--arms', 'prev=v1,new=v2', '--trials', '1', '--out', out, '--harness', `node ${fake}`]);
  assert.equal(r.status, 0, r.stderr);
  for (const x of records(out)) { assert.equal(x.pass, false); assert.equal(x.score, 0.5); }
});

test('a judge answering null makes the trial unknown (pass null)', T, () => {
  const c = makeCase('unknown', { graders: { '01.md': passCode, '02.md': llm } });
  const out = path.join(tmp, 'o4');
  run(['run', '--cases', c, '--arms', 'prev=v1,new=v2', '--trials', '1', '--out', out, '--harness', `node ${fake}`], { FAKE_JUDGE: '{"pass": null, "evidence": "cannot tell"}' });
  for (const x of records(out)) assert.equal(x.pass, null);
});

test('a contaminated transcript is an error, not a fail', T, () => {
  const c = makeCase('dirty', { graders: { '01.md': passCode } });
  const out = path.join(tmp, 'o5');
  run(['run', '--cases', c, '--arms', 'prev=v1,new=v2', '--trials', '1', '--out', out, '--harness', `node ${fake}`], { FAKE_MODE: 'contaminated' });
  for (const x of records(out)) { assert.equal(x.pass, null); assert.match(x.error, /contaminated.*foreign-skill/); }
});

test('the time cap kills the harness: error with pass null', T, () => {
  const c = makeCase('slow', { graders: { '01.md': passCode } });
  const out = path.join(tmp, 'o6');
  const r = run(['run', '--cases', c, '--arms', 'prev=v1,new=v2', '--trials', '1', '--out', out, '--harness', `node ${fake}`, '--max-min', '0.02'], { FAKE_MODE: 'hang' });
  assert.equal(r.status, 0, r.stderr);
  for (const x of records(out)) { assert.equal(x.pass, null); assert.match(x.error, /time cap/); }
});

// ---- report ----
const rec = (arm, c, trial, pass, tokens = 100, ms = 1000) => ({ arm, case: c, trial, pass, tokens: { total: tokens }, time_ms: ms });
const many = (arm, c, passes, tokens, ms) => passes.map((p, i) => rec(arm, c, i + 1, p, tokens, ms));
const A = { prev: 'prev', new: 'new' };
// stable cases that dilute the aggregate, so a test can isolate one rule
const pad = (n = 8) => Array.from({ length: n }, (_, i) => [...many('prev', `s${i}`, [true, true, true]), ...many('new', `s${i}`, [true, true, true])]).flat();

test('report: accept when equal', T, () => {
  const rows = [...many('prev', 'a', [true, true, true]), ...many('new', 'a', [true, true, true]), ...many('prev', 'b', [true, false, true]), ...many('new', 'b', [true, true, false])];
  const r = report(rows, A);
  assert.equal(r.verdict, 'accept');
  assert.equal(r.cases, 2);
  assert.equal(r.table.find((x) => x.case === 'a').prev.passes, 3);
  assert.ok(Math.abs(r.arms.prev.mean - (1 + 2 / 3) / 2) < 1e-9);
  assert.ok(r.arms.prev.se >= 0);
});

test('report: fewer passes after k trials asks for k more; over all trials one pass is noise, two a regression', T, () => {
  const base = [...many('prev', 'a', [true, true, true]), ...pad(40)];
  const first = report([...base, ...many('new', 'a', [true, false, false])], A);
  assert.equal(first.verdict, 'inconclusive', 'never a regression on the first k trials');
  assert.deepEqual(first.more, ['a']);
  const six = [...pad(40), ...many('prev', 'a', [true, true, true, true, true, true])];
  assert.equal(report([...six, ...many('new', 'a', [true, true, true, true, true, false])], A).verdict, 'accept');
  const r = report([...six, ...many('new', 'a', [true, true, true, true, false, false])], A);
  assert.equal(r.verdict, 'regression');
  assert.deepEqual(r.regressed, ['a']);
});

test('report: a gate case loses pass^3', T, () => {
  const six = (arm, c, last) => many(arm, c, [true, true, true, true, true, last]);
  const rows = [...six('prev', 'g', true), ...six('new', 'g', false), ...six('prev', 'h', true), ...six('new', 'h', true), ...pad(40)];
  const r = report(rows, { ...A, gate: ['g'] });
  assert.equal(r.verdict, 'regression');
  assert.deepEqual(r.regressed, ['g']);
});

test('report: flaky cases are left out', T, () => {
  const rows = [...many('prev', 'a', [true, true, true]), ...many('new', 'a', [false, false, false]), ...many('prev', 'b', [true, true, true]), ...many('new', 'b', [true, true, true])];
  const r = report(rows, { ...A, flaky: ['a'] });
  assert.equal(r.verdict, 'accept');
  assert.equal(r.cases, 1);
});

test('report: aggregate drop beyond the noise floor and cost over 25% regress', T, () => {
  const mk = (n, tokens, ms) => [
    ...Array.from({ length: 10 }, (_, i) => many('prev', `c${i}`, [true, true, true, true, true, true], 100, 1000)).flat(),
    ...Array.from({ length: 10 }, (_, i) => many('new', `c${i}`, [true, true, true, true, true, i < n], tokens, ms)).flat(),
  ];
  // nine cases lose one pass of six: 15 points; each case alone is noise
  const r = report(mk(1, 100, 1000), A);
  assert.equal(r.verdict, 'regression');
  assert.deepEqual(r.regressed, ['aggregate']);
  const t = report(mk(10, 130, 1000), A);
  assert.equal(t.verdict, 'regression');
  assert.ok(t.regressed.includes('tokens'));
  assert.ok(report(mk(10, 100, 1300), A).regressed.includes('time'));
  assert.equal(report(mk(10, 120, 1200), A).verdict, 'accept');
});

test('report: too few or unequal valid trials is inconclusive; errors count in neither passes nor cost', T, () => {
  assert.equal(report([...many('prev', 'a', [true, true]), ...many('new', 'a', [true, true])], A).verdict, 'inconclusive');
  assert.equal(report([...many('prev', 'a', [true, true, true]), ...many('new', 'a', [true, true, null])], A).verdict, 'inconclusive');
  // prev 3 of 3, new 1 of 1 valid with two errors: not a regression, the arms are not comparable
  const r = report([...many('prev', 'a', [true, true, true]), ...many('new', 'a', [true, null, null])], A);
  assert.equal(r.verdict, 'inconclusive');
  // a trial killed at the cap (pass null, huge cost) does not count in the cost guard
  const cost = [...many('prev', 'b', [true, true, true]), ...many('new', 'b', [true, true, true]), rec('new', 'b', 4, null, 100000, 5400000), ...pad(4)];
  const c = report(cost, A);
  assert.equal(c.verdict, 'accept');
  assert.deepEqual(c.regressed, []);
});

test('report: a new case passes 2 of 3 on the new arm and more than on the previous one (rule 1)', T, () => {
  const red = many('prev', 'n', [false, false, false]);
  assert.equal(report([...red, ...many('new', 'n', [false, false, false]), ...pad(4)], { ...A, newCases: ['n'] }).verdict, 'reject');
  assert.equal(report([...red, ...many('new', 'n', [true, true, false]), ...pad(4)], { ...A, newCases: ['n'] }).verdict, 'accept');
  const g = report([...red, ...many('new', 'n', [true, true, false]), ...pad(4)], { ...A, newCases: ['n'], gate: ['n'] });
  assert.equal(g.verdict, 'reject', 'a new gate case needs pass^3');
  assert.deepEqual(g.rejected, ['n']);
});

test('report: k more trials from a second run add up; a new case listed but never run is rejected', T, () => {
  const runOf = (id, rows) => rows.map((r) => ({ ...r, run: id }));
  const first = runOf('run-1', [...many('prev', 'a', [true, true, true]), ...many('new', 'a', [true, false, true]), ...pad(40)]);
  assert.deepEqual(report(first, A).more, ['a']);
  const second = runOf('run-2', [...many('prev', 'a', [true, true, true]), ...many('new', 'a', [false, true, false])]);
  const r = report([...first, ...second], A);
  assert.equal(r.verdict, 'regression', 'prev 6 of 6, new 3 of 6');
  assert.deepEqual(r.regressed, ['a']);
  assert.throws(() => report([...first, ...first], A), /twice/, 'the same run appended twice');
  const missing = report([...many('prev', 'b', [true, true, true]), ...many('new', 'b', [true, true, true])], { ...A, newCases: ['typo'] });
  assert.equal(missing.verdict, 'reject');
  assert.deepEqual(missing.rejected, ['typo']);
  // A new case is red on the previous arm by design: it stays out of the aggregate, so it hides no regression elsewhere.
  const agg = [
    ...Array.from({ length: 10 }, (_, i) => many('prev', `c${i}`, [true, true, true, true, true, true])).flat(),
    ...Array.from({ length: 10 }, (_, i) => many('new', `c${i}`, [true, true, true, true, true, i > 2])).flat(),
    ...many('prev', 'n', [false, false, false, false, false, false]), ...many('new', 'n', [true, true, true, true, true, true]),
  ];
  assert.deepEqual(report(agg, { ...A, newCases: ['n'] }).regressed, ['aggregate'], 'three passes of 60: 5 points');
});

test('report: a (case, arm, trial) recorded twice is refused', T, () => {
  const rows = [...many('prev', 'a', [true, true, true]), ...many('new', 'a', [true, true, true]), rec('new', 'a', 1, false)];
  assert.throws(() => report(rows, A), /twice/);
});

test('report command prints the table and the verdict', T, () => {
  const rows = [...many('prev', 'a', [true, true, true]), ...many('new', 'a', [true, true, true])];
  const f = path.join(tmp, 'results.jsonl');
  fs.writeFileSync(f, rows.map((x) => JSON.stringify(x)).join('\n') + '\n');
  const r = spawnSync(process.execPath, [RUNNER, 'report', '--results', f, '--prev', 'prev', '--new', 'new'], { encoding: 'utf8', windowsHide: true, timeout: 30000 });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /verdict: accept/);
  assert.match(r.stdout, /a\s*\|\s*3\/3\s*\|\s*3\/3/);
});
