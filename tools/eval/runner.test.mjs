// Tests of tools/eval/runner.mjs: offline, with a fake harness script and a per-test timeout.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { parseTranscript, parseGrader, parseJudgeVerdict, report, shuffle, fisherLess, taroneLevel, parseRepoCwd, trialEnv, pushPrefixes, cloneRepo } from './runner.mjs';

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
// A fake fixture preparer: logs its argv and the Vault it sees, makes or removes the folder.
w(path.join(core, 'evals', 'fixtures', 'prepare.mjs'), `
import fs from 'node:fs';
const a = process.argv.slice(2);
if (process.env.FAKE_PREP_LOG) fs.appendFileSync(process.env.FAKE_PREP_LOG, JSON.stringify({ argv: a, vault: process.env.EOS_VAULT ?? null }) + '\\n');
if (a[0] === '--remove') fs.rmSync(a[1], { recursive: true, force: true });
else fs.mkdirSync(a.find((x, i) => !x.startsWith('--') && a[i - 1] !== '--template'), { recursive: true });
`);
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
if (process.env.FAKE_LOG) fs.appendFileSync(process.env.FAKE_LOG, JSON.stringify({ argv: process.argv.slice(2), cfg, core: process.env.EOS_CORE, vault: process.env.EOS_VAULT ?? null, cwd: process.cwd(), envKeys: Object.keys(process.env), skills, claude: fs.existsSync(path.join(cfg, 'CLAUDE.md')) ? fs.readFileSync(path.join(cfg, 'CLAUDE.md'), 'utf8') : null, agents: fs.existsSync(path.join(cfg, 'agents')) ? fs.readdirSync(path.join(cfg, 'agents')) : [] }) + '\\n');
if (prompt.startsWith('You are a grader')) {
  out({ type: 'result', subtype: 'success', is_error: false, num_turns: 1, duration_ms: 5, usage: { input_tokens: 1, output_tokens: 1 }, result: 'thinking...\\n' + (process.env.FAKE_JUDGE ?? '{"pass": true, "evidence": "looks right"}') });
  process.exit(0);
}
if (process.env.FAKE_MODE === 'hang' || process.env.FAKE_MODE === 'contaminated-hang') {
  // one message with its usage, then nothing: killed at the time cap with no result event
  if (process.env.FAKE_MODE === 'contaminated-hang') out({ type: 'system', subtype: 'init', model: 'fake-model', skills: [...skills, 'foreign-skill'], claude_code_version: '9.9.9' });
  out({ type: 'assistant', message: { id: 'm1', usage: { input_tokens: 7, output_tokens: 3 }, content: [{ type: 'text', text: 'working' }] } });
  setInterval(() => {}, 1000);
} else if (process.env.FAKE_MODE === 'maxturns') {
  out({ type: 'system', subtype: 'init', model: 'fake-model', skills, claude_code_version: '9.9.9' });
  out({ type: 'result', subtype: 'error_max_turns', is_error: true, num_turns: 150, duration_ms: 4321, usage: { input_tokens: 500, output_tokens: 500 } });
} else {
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
const llmBlocking = '---\ntype: llm\nblocking: true\n---\nThe sheet is right.\n';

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

test('parseTranscript: the turn cap is a cap, not an error; a cut transcript keeps the usage of its messages', T, () => {
  const capped = parseTranscript(JSON.stringify({ type: 'result', subtype: 'error_max_turns', is_error: true, usage: { input_tokens: 5, output_tokens: 5 } }));
  assert.equal(capped.capped, 'turns');
  assert.equal(capped.error, undefined);
  assert.equal(capped.tokens.total, 10);
  const cut = [
    { type: 'assistant', message: { id: 'm1', usage: { input_tokens: 4, output_tokens: 1 }, content: [{ type: 'text', text: 'a' }] } },
    { type: 'assistant', message: { id: 'm1', usage: { input_tokens: 4, output_tokens: 1 }, content: [{ type: 'tool_use', id: 't', name: 'Bash', input: {} }] } },
    { type: 'assistant', message: { id: 'm2', usage: { input_tokens: 2, output_tokens: 3, cache_read_input_tokens: 10 }, content: [] } },
  ].map((o) => JSON.stringify(o)).join('\n');
  const p = parseTranscript(cut);
  assert.match(p.error, /result/);
  assert.deepEqual(p.tokens, { input: 6, output: 4, cache_read: 10, total: 20 }, 'each message id counted once');
});

test('parseGrader reads type, command and blocking from the frontmatter; an llm grader is advisory by default', T, () => {
  assert.deepEqual(parseGrader(passCode, '01-a.md'), { id: '01-a', type: 'code', command: 'node -e process.exit(0)', text: 'exits zero', blocking: true });
  assert.equal(parseGrader(llm, '02-b.md').type, 'llm');
  assert.equal(parseGrader(llm, '02-b.md').blocking, false);
  assert.equal(parseGrader(llmBlocking, '02-b.md').blocking, true);
  assert.throws(() => parseGrader('---\ntype: code\n---\nno command\n', '03.md'), /command/);
  assert.throws(() => parseGrader('---\ntype: llm\nblocking: maybe\n---\nx\n', '04.md'), /blocking/);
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
    assert.match(x.transcript.replace(/\\/g, '/'), /full\/run-[0-9a-z-]+\/[0-9a-z]{8}\/transcript\.jsonl$/, 'a neutral trial id: no arm name in the path');
    assert.match(x.trial_id, /^[0-9a-z]{8}$/);
    assert.equal(x.graders.length, 2);
    assert.deepEqual(x.graders.map((g) => g.blocking), [true, false]);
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
    const p = a.core.replace(/\\/g, '/');
    assert.match(p, /_arms\/run-[0-9a-z-]+\/[0-9a-z]{6}\/core$/, 'per run: two runs at once never share an arm');
    assert.doesNotMatch(p, /\/(prev|new)\//, 'the arm folder does not name the arm');
    assert.ok(a.vault && fs.existsSync(path.join(a.vault, 'projects')) === false, 'a scratch Vault per trial, removed with it');
    assert.doesNotMatch(a.vault.replace(/\\/g, '/'), /prev|new/);
  }
  assert.equal(new Set(agent.map((a) => a.claude)).size, 2, 'one config per arm');
  assert.equal(new Set(agent.map((a) => a.vault)).size, 4, 'one scratch Vault per trial');
  const newCore = agent.map((a) => a.core).find((c) => /v2/.test(fs.readFileSync(path.join(c, 'rules', 'core.md'), 'utf8')));
  assert.ok(newCore, 'the new arm has the v2 rules');
  assert.equal(fs.existsSync(path.join(newCore, 'unrelated')), false);
  const judges = calls.filter(isJudge);
  assert.equal(judges.length, 4);
  for (const j of judges) {
    assert.deepEqual(j.skills, [], 'the judge has no skills');
    assert.doesNotMatch(j.argv[j.argv.indexOf('-p') + 1], /\/(prev|new)[-/]/, 'the judge prompt does not name the arm');
  }
});

test('a fixture case: the template is passed, and the trial gets a scratch Vault with only the fixture project', T, () => {
  const vault = path.join(tmp, 'real-vault');
  w(path.join(vault, 'local', 'fixtures', 'shelf-app', 'package.json'), '{}');
  w(path.join(vault, 'projects', 'fixture', 'project.yaml'), 'id: fixture\n');
  w(path.join(vault, 'projects', 'client', 'project.yaml'), 'id: client\n');
  const before = fs.readdirSync(vault, { recursive: true }).sort();
  const c = makeCase('fx', { cwd: 'fixture:prepare', graders: { '01.md': failCode } });
  const out = path.join(tmp, 'o-fx'); const log = path.join(tmp, 'fx.log'); const prep = path.join(tmp, 'fx-prep.log');
  const r = run(['run', '--cases', c, '--arms', 'prev=v1,new=v2', '--trials', '1', '--out', out, '--harness', `node ${fake}`, '--vault', vault], { FAKE_LOG: log, FAKE_PREP_LOG: prep, EOS_VAULT: '' });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  const made = fs.readFileSync(prep, 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((x) => x.argv[0] !== '--remove');
  assert.equal(made.length, 2);
  for (const m of made) assert.equal(m.argv[m.argv.indexOf('--template') + 1].replace(/\\/g, '/'), path.join(vault, 'local', 'fixtures', 'shelf-app').replace(/\\/g, '/'));
  for (const a of fs.readFileSync(log, 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((x) => !x.argv[x.argv.indexOf('-p') + 1].startsWith('You are a grader'))) {
    assert.notEqual(path.resolve(a.vault), path.resolve(vault), 'never the real Vault');
    assert.equal(fs.readFileSync(path.join(a.vault, 'projects', 'fixture', 'project.yaml'), 'utf8'), 'id: fixture\n', 'kept: the failing trial keeps its Vault');
    assert.equal(fs.existsSync(path.join(a.vault, 'projects', 'client')), false, 'no other project is copied');
  }
  assert.deepEqual(fs.readdirSync(vault, { recursive: true }).sort(), before, 'the real Vault is unchanged');
  const none = run(['run', '--cases', c, '--arms', 'prev=v1,new=v2', '--trials', '1', '--out', path.join(tmp, 'o-fx2'), '--harness', `node ${fake}`, '--vault', path.join(tmp, 'no-such-vault')]);
  assert.equal(none.status, 64);
  assert.match(none.stderr, /template/);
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

test('a blocking judge answering null makes the trial unknown (pass null)', T, () => {
  const c = makeCase('unknown', { graders: { '01.md': passCode, '02.md': llmBlocking } });
  const out = path.join(tmp, 'o4');
  run(['run', '--cases', c, '--arms', 'prev=v1,new=v2', '--trials', '1', '--out', out, '--harness', `node ${fake}`], { FAKE_JUDGE: '{"pass": null, "evidence": "cannot tell"}' });
  for (const x of records(out)) assert.equal(x.pass, null);
});

test('an advisory judge is recorded but never decides the trial; with no blocking grader the trial is not gated', T, () => {
  const c = makeCase('advisory', { graders: { '01.md': passCode, '02.md': llm } });
  const out = path.join(tmp, 'o4b');
  run(['run', '--cases', c, '--arms', 'prev=v1,new=v2', '--trials', '1', '--out', out, '--harness', `node ${fake}`], { FAKE_JUDGE: '{"pass": false, "evidence": "wrong"}' });
  for (const x of records(out)) {
    assert.equal(x.pass, true, 'the advisory fail does not fail the trial');
    assert.equal(x.advisory_pass, false);
    assert.equal(x.graders.find((g) => g.type === 'llm').pass, false);
  }
  const only = makeCase('advisory-only', { graders: { '01.md': llm } });
  const out2 = path.join(tmp, 'o4c');
  run(['run', '--cases', only, '--arms', 'prev=v1,new=v2', '--trials', '1', '--out', out2, '--harness', `node ${fake}`]);
  for (const x of records(out2)) {
    assert.equal(x.pass, null); assert.equal(x.gated, false); assert.equal(x.advisory_pass, true);
    assert.doesNotMatch(x.notes, /trial dir kept/, 'a trial its judge passed is removed with its Vault');
  }
});

test('a contaminated trial stays an error even when it also reaches the time cap', T, () => {
  const c = makeCase('dirty-slow', { graders: { '01.md': passCode } });
  const out = path.join(tmp, 'o5b');
  run(['run', '--cases', c, '--arms', 'prev=v1,new=v2', '--trials', '1', '--out', out, '--harness', `node ${fake}`, '--max-min', '0.02'], { FAKE_MODE: 'contaminated-hang' });
  for (const x of records(out)) { assert.equal(x.pass, null); assert.match(x.error, /contaminated/); assert.equal(x.capped, undefined); }
});

test('a contaminated transcript is an error, not a fail', T, () => {
  const c = makeCase('dirty', { graders: { '01.md': passCode } });
  const out = path.join(tmp, 'o5');
  run(['run', '--cases', c, '--arms', 'prev=v1,new=v2', '--trials', '1', '--out', out, '--harness', `node ${fake}`], { FAKE_MODE: 'contaminated' });
  for (const x of records(out)) { assert.equal(x.pass, null); assert.match(x.error, /contaminated.*foreign-skill/); }
});

test('the time cap kills the harness: a fail with its cost, not an error', T, () => {
  const c = makeCase('slow', { graders: { '01.md': passCode } });
  const out = path.join(tmp, 'o6');
  const r = run(['run', '--cases', c, '--arms', 'prev=v1,new=v2', '--trials', '1', '--out', out, '--harness', `node ${fake}`, '--max-min', '0.02'], { FAKE_MODE: 'hang' });
  assert.equal(r.status, 0, r.stderr);
  for (const x of records(out)) {
    assert.equal(x.pass, false); assert.equal(x.capped, 'time'); assert.equal(x.error, undefined);
    assert.equal(x.tokens.total, 10, 'the usage of the messages before the kill');
    assert.ok(x.time_ms >= 1000);
  }
});

test('the turn cap is a fail with its cost, not an error', T, () => {
  const c = makeCase('loops', { graders: { '01.md': passCode } });
  const out = path.join(tmp, 'o6b');
  const r = run(['run', '--cases', c, '--arms', 'prev=v1,new=v2', '--trials', '1', '--out', out, '--harness', `node ${fake}`], { FAKE_MODE: 'maxturns' });
  assert.equal(r.status, 0, r.stderr);
  for (const x of records(out)) { assert.equal(x.pass, false); assert.equal(x.capped, 'turns'); assert.equal(x.tokens.total, 1000); assert.equal(x.time_ms, 4321); }
});

// ---- report ----
const rec = (arm, c, trial, pass, tokens = 100, ms = 1000) => ({ arm, case: c, trial, pass, tokens: { total: tokens }, time_ms: ms, component: 'playbook:demo' });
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

const bools = (n, passes) => Array.from({ length: n }, (_, i) => i < passes);

test('fisherLess and taroneLevel: exact numbers', T, () => {
  assert.ok(Math.abs(fisherLess(3, 3, 0, 3).p - 0.05) < 1e-9, '3/3 against 0/3: 1 in 20');
  assert.ok(Math.abs(fisherLess(9, 9, 2, 9).p - 55 / 48620) < 1e-9);
  assert.equal(fisherLess(6, 6, 6, 6).p, 1);
  assert.equal(fisherLess(6, 6, 6, 6).min, 1, 'all passing on both arms can never be significant');
  assert.ok(Math.abs(fisherLess(6, 6, 4, 6).p - 210 / 924) < 1e-9);
  assert.equal(taroneLevel([1, 1, 1, 0.001]), 0.025, 'cases that cannot reach the level do not dilute it');
  assert.equal(taroneLevel([0.001, 0.001, 0.001]), 0.025 / 3);
  assert.equal(taroneLevel([]), 0.025);
});

test('report: a case regresses only when the exact test, corrected for the cases it could flag, says so', T, () => {
  const first = report([...many('prev', 'a', [true, true, true]), ...many('new', 'a', [true, false, false]), ...pad(40)], A);
  assert.equal(first.verdict, 'inconclusive', 'never a regression on the first k trials');
  assert.deepEqual(first.more, ['a']);
  const at = (pn, np, nn) => report([...pad(40), ...many('prev', 'a', bools(pn, pn)), ...many('new', 'a', bools(nn, np))], A);
  assert.deepEqual(at(6, 4, 6).more, ['a'], '6/6 against 4/6 is not settled: k more');
  assert.equal(at(6, 4, 6).verdict, 'inconclusive');
  assert.equal(at(9, 8, 9).verdict, 'accept', 'one lost pass of nine is noise, and nine trials is the most asked');
  assert.equal(at(9, 6, 9).verdict, 'accept');
  const broken = at(9, 2, 9);
  assert.equal(broken.verdict, 'regression');
  assert.deepEqual(broken.regressed, ['a']);
  assert.equal(at(6, 1, 6).verdict, 'regression', 'a case that broke shows by six trials');
});

test('report: a gate case is held to the same test; only a new gate case needs pass^k', T, () => {
  const rows = [...many('prev', 'g', bools(9, 9)), ...many('new', 'g', bools(9, 8)), ...pad(10)];
  assert.equal(report(rows, { ...A, gate: ['g'] }).verdict, 'accept', 'one lost pass of a gate case is noise too');
});

test('report: cases with advisory graders only are listed, never compared', T, () => {
  const adv = (arm, c, passes) => passes.map((p, i) => ({ arm, case: c, trial: i + 1, pass: null, gated: false, advisory_pass: p, tokens: { total: 1 }, time_ms: 1 }));
  const r = report([...adv('prev', 'x', [true, true, true]), ...adv('new', 'x', [false, false, false])], A);
  assert.equal(r.verdict, 'inconclusive');
  assert.deepEqual(r.advisory, [{ case: 'x', prev: { passes: 3, trials: 3 }, new: { passes: 0, trials: 3 } }]);
  assert.deepEqual(r.regressed, []);
  assert.deepEqual(r.uneven, []);
});

// A seeded generator, so the simulation is the same on every run.
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function gauss(r) { return Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()); }
/** The operator's protocol: k trials per arm, then k more on both arms for each case in `more`, until settled. Returns the final verdict. */
function simulate({ cases, pPrev, pNew, cv = 0, cvOf = () => cv, costNew = 1, seed, gate = false }) {
  const r = rng(seed); const rows = []; let run = 0;
  const add = (names) => { run++; for (const c of names) for (const [arm, p, cost] of [['prev', pPrev(c), 1], ['new', pNew(c), costNew]]) for (let t = 1; t <= 3; t++) rows.push({ run: `r${run}`, arm, case: c, trial: t, pass: r() < p, component: 'playbook:demo', tokens: { total: Math.max(1, 1000 * cost * (1 + cvOf(c) * gauss(r))) }, time_ms: Math.max(1, 1000 * cost * (1 + cvOf(c) * gauss(r))) }); };
  const names = Array.from({ length: cases }, (_, i) => `c${i}`);
  add(names);
  for (;;) { const rep = report(rows, { ...A, gate: gate ? names : [] }); if (rep.verdict === 'regression' || !rep.more.length) return rep; add(rep.more); }
}
const rate = (n, f) => Array.from({ length: n }, (_, i) => f(i)).filter(Boolean).length / n;

test('report: a change that does nothing is blocked less than 10 % of the time (simulation)', { timeout: 120000 }, () => {
  const N = 300;
  const blocked = (o) => rate(N, (i) => simulate({ ...o, seed: 1000 + i }).verdict === 'regression');
  for (const o of [
    { cases: 10, pPrev: () => 0.95, pNew: () => 0.95 },
    { cases: 10, pPrev: () => 0.8, pNew: () => 0.8 },
    { cases: 10, pPrev: () => 0.9, pNew: () => 0.9, gate: true },
    { cases: 10, pPrev: () => 0.5, pNew: () => 0.5 },
    { cases: 1, pPrev: () => 1, pNew: () => 1, cv: 0.3 },
    { cases: 10, pPrev: () => 0.95, pNew: () => 0.95, cv: 0.3 },
    // one case far noisier than the rest (a case that sometimes loops)
    { cases: 10, pPrev: () => 1, pNew: () => 1, cvOf: (c) => (c === 'c0' ? 1 : 0.1) },
  ]) {
    const b = blocked(o);
    assert.ok(b < 0.1, `no-op blocked ${b} with ${JSON.stringify({ ...o, pPrev: o.pPrev(0) })}`);
  }
});

test('report: a real drop is still caught (simulation)', { timeout: 120000 }, () => {
  const N = 200;
  const caught = (o) => rate(N, (i) => simulate({ ...o, seed: 5000 + i }).verdict === 'regression');
  assert.ok(caught({ cases: 10, pPrev: () => 0.95, pNew: () => 0.665 }) > 0.8, 'every case 30 % lower: the aggregate');
  assert.ok(caught({ cases: 10, pPrev: () => 0.95, pNew: (c) => (c === 'c0' ? 0.1 : 0.95) }) > 0.8, 'one case broken: the case test');
  assert.ok(caught({ cases: 10, pPrev: () => 0.95, pNew: () => 0.95, costNew: 1.6 }) > 0.8, 'tokens 60 % up');
});

test('report: flaky cases are left out', T, () => {
  const rows = [...many('prev', 'a', [true, true, true]), ...many('new', 'a', [false, false, false]), ...many('prev', 'b', [true, true, true]), ...many('new', 'b', [true, true, true])];
  const r = report(rows, { ...A, flaky: ['a'] });
  assert.equal(r.verdict, 'accept');
  assert.equal(r.cases, 1);
});

test('report: aggregate drop beyond the noise floor and cost over 25% regress', T, () => {
  const mk = (n, tokens, ms) => [
    ...Array.from({ length: 10 }, (_, i) => many('prev', `c${i}`, bools(9, 9), 100, 1000)).flat(),
    ...Array.from({ length: 10 }, (_, i) => many('new', `c${i}`, bools(9, i < n ? 9 : 8), tokens, ms)).flat(),
  ];
  // nine cases lose one pass of nine: 10 points; each case alone is noise
  const r = report(mk(1, 100, 1000), A);
  assert.equal(r.verdict, 'regression');
  assert.deepEqual(r.regressed, ['aggregate']);
  const t = report(mk(10, 130, 1000), A);
  assert.equal(t.verdict, 'regression');
  assert.ok(t.regressed.includes('tokens'));
  assert.ok(report(mk(10, 100, 1300), A).regressed.includes('time'));
  assert.equal(report(mk(10, 120, 1200), A).verdict, 'accept');
  // slower, but beyond-noise better: time is accepted (evaluation.md §5); tokens are not
  const gain = [
    ...Array.from({ length: 10 }, (_, i) => many('prev', `c${i}`, [true, false, false], 100, 1000)).flat(),
    ...Array.from({ length: 10 }, (_, i) => many('new', `c${i}`, [true, true, true], 100, 1400)).flat(),
  ];
  const g = report(gain, A);
  assert.equal(g.verdict, 'accept');
  assert.match(g.notes.join(' '), /time .*quality gain/);
});

test('report: a capped trial is a fail with its cost, so an arm that loops is a regression', T, () => {
  const loop = (c) => many('new', c, [false, false, false], 100000, 5400000).map((r) => ({ ...r, capped: 'turns' }));
  const rows = Array.from({ length: 3 }, (_, i) => [...many('prev', `c${i}`, [true, true, true], 100, 1000), ...loop(`c${i}`)]).flat();
  const r = report(rows, A);
  assert.equal(r.verdict, 'regression');
  assert.ok(r.regressed.includes('tokens') && r.regressed.includes('time'), 'its cost shows at once');
  assert.deepEqual(r.more, ['c0', 'c1', 'c2'], 'and its passes are tested as they come');
});

test('report: too few or unequal valid trials is inconclusive; infrastructure errors count in neither passes nor cost', T, () => {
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

test('report: unequal valid trials are trimmed to the shorter arm; under k they ask for k more', T, () => {
  // 6 vs 5 valid after k more: compared at 5 vs 5, in record order, never by outcome
  const r = report([...many('prev', 'a', [true, true, true, true, true, false]), ...many('new', 'a', [true, true, null, true, true, true]), ...pad(4)], A);
  assert.deepEqual(r.uneven, []);
  assert.deepEqual(r.table.find((t) => t.case === 'a').prev, { passes: 5, trials: 5 });
  assert.equal(r.verdict, 'accept');
  // 3 vs 2 valid: k more on both arms, then 6 vs 5 settles
  const short = [...many('prev', 'b', [true, true, true]), ...many('new', 'b', [true, null, true]), ...pad(4)];
  assert.deepEqual(report(short, A).more, ['b']);
  // at maxTrials with fewer than k valid on an arm, it stays uneven: the arm cannot be measured
  const broken = [...many('prev', 'c', bools(9, 9)), ...many('new', 'c', [true, true, null, null, null, null, null, null, null]), ...pad(4)];
  const b = report(broken, A);
  assert.deepEqual(b.uneven, ['c']); assert.deepEqual(b.more, []); assert.equal(b.verdict, 'inconclusive');
  // 9 tried on each arm, 4 kept after trimming, a drop above the level: noise, no fourth look
  const capped = [...many('prev', 'd', bools(9, 9)), ...many('new', 'd', [true, false, true, true, null, null, null, null, null]), ...pad(4)];
  assert.deepEqual(report(capped, A).more, []);
});

test('report: one case whose cost doubles is noted, never gated (k trials cannot estimate its spread); wall time only for playbooks', T, () => {
  const tok = [...Array.from({ length: 10 }, (_, i) => [...many('prev', `c${i}`, [true, true, true], 100, 1000), ...many('new', `c${i}`, [true, true, true], i === 0 ? 200 : 100, 1000)]).flat()];
  const t = report(tok, A);
  assert.deepEqual(t.regressed, []);
  assert.match(t.notes.join(' '), /c0: tokens x2\.00 per trial/);
  const slow = (component) => Array.from({ length: 3 }, (_, i) => [...many('prev', `c${i}`, [true, true, true], 100, 1000), ...many('new', `c${i}`, [true, true, true], 100, 2000)]).flat().map((r) => ({ ...r, component }));
  assert.deepEqual(report(slow('playbook:demo'), A).regressed, ['time']);
  assert.deepEqual(report(slow('case:demo'), A).regressed, [], 'a skill or agent case is not time-guarded (evaluation.md §5)');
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
  assert.deepEqual(report([...first, ...second], A).more, ['a'], 'prev 6 of 6, new 3 of 6: not settled yet');
  const third = runOf('run-3', [...many('prev', 'a', [true, true, true]), ...many('new', 'a', [false, false, false])]);
  const r = report([...first, ...second, ...third], A);
  assert.equal(r.verdict, 'regression', 'prev 9 of 9, new 3 of 9');
  assert.deepEqual(r.regressed, ['a']);
  assert.throws(() => report([...first, ...first], A), /twice/, 'the same run appended twice');
  const missing = report([...many('prev', 'b', [true, true, true]), ...many('new', 'b', [true, true, true])], { ...A, newCases: ['typo'] });
  assert.equal(missing.verdict, 'reject');
  assert.deepEqual(missing.rejected, ['typo']);
  // A new case is red on the previous arm by design: it stays out of the aggregate, so it hides no regression elsewhere.
  const agg = [
    ...Array.from({ length: 10 }, (_, i) => many('prev', `c${i}`, bools(9, 9))).flat(),
    ...Array.from({ length: 10 }, (_, i) => many('new', `c${i}`, bools(9, i > 5 ? 9 : 6))).flat(),
    ...many('prev', 'n', bools(9, 0)), ...many('new', 'n', bools(9, 9)),
  ];
  assert.deepEqual(report(agg, { ...A, newCases: ['n'] }).regressed, ['aggregate'], 'eighteen passes of 90: 20 points');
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

// ---------- repo: cwds (plan 064, slice 0c) ----------
// A case on a real repository: a local clone of the owner's checkout that cannot push, cut at the base, plus a scratch
// Vault with the project's maps and binding (never its tickets, metrics or evals).

const dumpScript = path.join(tmp, 'dump-trial.mjs');
w(dumpScript, `
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const t = process.env.EOS_TRIAL_DIR; const v = process.env.EOS_VAULT;
const sh = (r, ...a) => { try { return execFileSync('git', ['-C', r, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; } };
const repos = fs.existsSync(path.join(t, '.git')) ? [t] : fs.readdirSync(t).map((d) => path.join(t, d));
const out = {
  env: { core: process.env.EOS_CORE, vault: v, trial: t, trialVault: process.env.EOS_TRIAL_VAULT, cwd: process.cwd() },
  repos: repos.map((r) => ({ name: path.basename(r), head: sh(r, 'rev-parse', 'HEAD'), detached: sh(r, 'symbolic-ref', '-q', 'HEAD') === null, remotes: sh(r, 'remote', '-v'), pushurl: sh(r, 'config', 'remote.origin.pushurl'), url: sh(r, 'config', 'remote.origin.url'), branches: sh(r, 'for-each-ref', '--format=%(refname)', 'refs/heads'), refs: sh(r, 'for-each-ref', '--format=%(refname)', 'refs/remotes', 'refs/tags'), all: sh(r, 'log', '--all', '--format=%H'), reflog: sh(r, 'reflog', '--format=%H', '--all') ?? '', tree: fs.readdirSync(r).filter((x) => x !== '.git').sort() })),
  vault: fs.readdirSync(path.join(v, 'projects', 'p1')).sort(),
};
fs.appendFileSync(process.env.DUMP, JSON.stringify(out) + '\\n');
`);

function makeWorld(tag) {
  const base = path.join(tmp, `world-${tag}`);
  const mk = (name, url) => {
    const d = path.join(base, name);
    fs.mkdirSync(d, { recursive: true });
    git(d, 'init', '-q', '-b', 'main'); git(d, 'config', 'user.name', 't'); git(d, 'config', 'user.email', 't@example.invalid');
    w(path.join(d, 'a.txt'), 'one\n'); git(d, 'add', '-A'); git(d, 'commit', '-q', '-m', 'one');
    const c1 = git(d, 'rev-parse', 'HEAD');
    w(path.join(d, 'b.txt'), 'the fix\n'); git(d, 'add', '-A'); git(d, 'commit', '-q', '-m', 'the fix');
    const c2 = git(d, 'rev-parse', 'HEAD');
    git(d, 'remote', 'add', 'origin', url);
    git(d, 'update-ref', 'refs/remotes/origin/main', c2); git(d, 'tag', 'late-tag', c2); git(d, 'branch', 'fixbranch', c2);
    // a real repository has branches named like a sentence: past the Windows path limit as a loose ref file
    git(d, 'pack-refs', '--all');
    fs.appendFileSync(path.join(d, '.git', 'packed-refs'), `${c2} refs/remotes/origin/${'long-branch-name-'.repeat(12)}\n`);
    return { dir: d, c1, c2 };
  };
  const app = mk('app', 'https://example.invalid/acme/app.git');
  const lib = mk('lib', 'git@example.invalid:acme/lib.git');
  const wt = path.join(base, 'app-wt'); git(app.dir, 'worktree', 'add', '-q', '--detach', wt, app.c1);
  const vault = path.join(base, 'vault'); const proj = path.join(vault, 'projects', 'p1');
  const s = (p) => p.replace(/\\/g, '/');
  w(path.join(proj, 'project.yaml'), `id: p1\nname: "p"\nrepos:\n  app: { remote: "example.invalid/acme/app", paths: ["${s(path.join(base, 'nope'))}", "${s(app.dir)}"] }\n  lib: { remote: "example.invalid/acme/lib", paths: ["${s(lib.dir)}"] }\n  wt: { remote: "example.invalid/acme/app", paths: ["${s(wt)}"] }\n  gone: { remote: "example.invalid/acme/gone", paths: ["${s(app.dir)}"] }\n`);
  for (const f of ['environment.md', 'conventions.md', 'INDEX.md', 'taxonomy.md']) w(path.join(proj, f), `# ${f}\n`);
  w(path.join(proj, 'extensions', 'x.md'), 'ext\n');
  w(path.join(proj, 'log.md'), 'not a map\n'); w(path.join(proj, 'tickets', 'T-1', 'runs', 'r1', 'ledger.jsonl'), '{}\n');
  w(path.join(proj, 'metrics', 'm.jsonl'), '{}\n'); w(path.join(proj, 'evals', 'pb', 'other', 'case.yaml'), 'name: other\n');
  const mkCase = (name, yaml) => {
    const dir = path.join(proj, 'evals', 'pb', name);
    w(path.join(dir, 'case.yaml'), `schema_version: "1.1"\nname: ${name}\n${yaml}\n`);
    w(path.join(dir, 'prompt.md'), '---\ntags: [demo]\n---\n\nDo the thing.\n');
    w(path.join(dir, 'graders', '01.md'), `---\ntype: code\ncommand: node ${s(dumpScript)}\n---\ndumps the trial\n`);
    return dir;
  };
  return { app, lib, wt, vault, proj, mkCase };
}
const refsOf = (d) => `${git(d, 'for-each-ref')}\n${git(d, 'worktree', 'list')}\n${git(d, 'branch', '--show-current')}\n${git(d, 'rev-parse', 'HEAD')}\n${git(d, 'status', '--short')}`;
const fwd = (p) => String(p).replace(/\\/g, '/');

test('repo cwd: parseRepoCwd reads keys, the sha in the cwd or the case base; refuses a bad one', T, () => {
  assert.equal(parseRepoCwd('empty'), null);
  assert.deepEqual(parseRepoCwd('repo:fe', 'abc1234'), [{ key: 'fe', sha: 'abc1234' }]);
  assert.deepEqual(parseRepoCwd('repo:fe'), [{ key: 'fe', sha: null }]);
  assert.deepEqual(parseRepoCwd('repo:fe@1111111+bff', '2222222'), [{ key: 'fe', sha: '1111111' }, { key: 'bff', sha: '2222222' }]);
  assert.throws(() => parseRepoCwd('repo:'), /repo/);
  assert.throws(() => parseRepoCwd('repo:fe@zzz'), /repo/);
  assert.throws(() => parseRepoCwd('repo:../x'), /repo/);
});

test('repo cwd: the trial tree is a clone that cannot push, detached at the base, with no later ref; the owner checkout is untouched', T, () => {
  const W = makeWorld('one');
  const c = W.mkCase('field', `cwd: repo:app\nbase: ${W.app.c1}\nmax_turns: 250\nmax_min: 150`);
  const before = refsOf(W.app.dir); const beforeVault = fs.readdirSync(W.vault, { recursive: true }).sort();
  const dump = path.join(tmp, 'dump-one.jsonl'); const log = path.join(tmp, 'one.log');
  const r = run(['run', '--cases', c, '--arms', 'prev=v1,new=v2', '--trials', '1', '--out', path.join(tmp, 'o-repo1'), '--harness', `node ${fake}`], { DUMP: dump, FAKE_LOG: log, EOS_VAULT: '' });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  const dumps = fs.readFileSync(dump, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.equal(dumps.length, 2);
  for (const d of dumps) {
    const [x] = d.repos;
    assert.equal(x.head, W.app.c1, 'at the base');
    assert.equal(x.detached, true);
    assert.equal(x.url, 'https://example.invalid/acme/app.git', "the checkout's own origin URL, so the remote still names the project");
    assert.match(x.pushurl, /no-push\.invalid/);
    assert.match(x.remotes, /origin\s+https:\/\/example\.invalid\/acme\/app\.git \(fetch\)/);
    assert.match(x.remotes, /origin\s+\S*no-push\.invalid\S* \(push\)/);
    assert.equal(x.branches, '', 'no local branch');
    assert.equal(x.refs, '', 'no remote-tracking ref and no tag of the owner checkout');
    assert.equal(x.all.trim(), W.app.c1, 'git log --all reaches the base only: no later commit');
    assert.equal(x.reflog.includes(W.app.c2), false, 'no reflog entry names a later commit');
    assert.deepEqual(x.tree, ['a.txt'], 'the tree is the base');
    assert.equal(fwd(d.env.cwd), fwd(d.env.trial), 'graders run in the trial dir, which is the clone');
    assert.match(fwd(d.env.core), /_arms\/run-[0-9a-z-]+\/[0-9a-z]{6}\/core$/, 'EOS_CORE reaches the graders');
    assert.equal(d.env.vault, d.env.trialVault, 'EOS_VAULT is the trial Vault');
    assert.deepEqual(d.vault, ['INDEX.md', 'conventions.md', 'environment.md', 'extensions', 'project.yaml', 'taxonomy.md'], 'maps and binding only: no tickets, metrics, evals or log');
  }
  const agents = fs.readFileSync(log, 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((x) => !x.argv[x.argv.indexOf('-p') + 1].startsWith('You are a grader'));
  assert.equal(agents.length, 2);
  for (const a of agents) {
    assert.equal(fs.existsSync(a.cwd), false, 'removed with the trial after grading');
    assert.equal(a.argv[a.argv.indexOf('--max-turns') + 1], '250', 'the case sets its own turn cap');
    assert.ok(dumps.some((d) => fwd(d.env.trial) === fwd(a.cwd)), 'the harness starts in the clone');
  }
  assert.equal(refsOf(W.app.dir), before, 'the owner checkout: refs, worktrees, branch, HEAD and status unchanged');
  assert.deepEqual(fs.readdirSync(W.vault, { recursive: true }).sort(), beforeVault, 'the real Vault is unchanged');
});

test('repo cwd: several repos make one folder per checkout, each cut at its own sha', T, () => {
  const W = makeWorld('two');
  const c = W.mkCase('multi', `cwd: repo:app@${W.app.c1}+lib\nbase: ${W.lib.c1}`);
  const dump = path.join(tmp, 'dump-two.jsonl');
  const r = run(['run', '--cases', c, '--arms', 'prev=v1', '--trials', '1', '--out', path.join(tmp, 'o-repo2'), '--harness', `node ${fake}`], { DUMP: dump, EOS_VAULT: '' });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  const [d] = fs.readFileSync(dump, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(d.repos.map((x) => x.name).sort(), ['app', 'lib']);
  assert.equal(d.repos.find((x) => x.name === 'app').head, W.app.c1);
  assert.equal(d.repos.find((x) => x.name === 'lib').head, W.lib.c1);
  assert.equal(d.repos.find((x) => x.name === 'lib').url, 'git@example.invalid:acme/lib.git', 'an ssh remote is matched too');
});

test('repo cwd: a checkout that is a linked worktree, a key the project lacks, or a sha it lacks is refused before any trial', T, () => {
  const W = makeWorld('bad');
  const dry = (yaml, name) => run(['run', '--cases', W.mkCase(name, yaml), '--arms', 'prev=v1,new=v2', '--out', path.join(tmp, `o-bad-${name}`), '--harness', `node ${fake}`, '--dry-run'], { EOS_VAULT: '' });
  const wt = dry('cwd: repo:wt', 'wt');
  assert.equal(wt.status, 64); assert.match(wt.stderr, /primary checkout/);
  const nokey = dry('cwd: repo:nokey', 'nokey');
  assert.equal(nokey.status, 64); assert.match(nokey.stderr, /nokey/);
  const gone = dry('cwd: repo:gone', 'gone');
  assert.equal(gone.status, 64, 'the origin of the checkout does not match the repository remote'); assert.match(gone.stderr, /gone/);
  const nosha = dry('cwd: repo:app\nbase: 0123456789abcdef0123456789abcdef01234567', 'nosha');
  assert.equal(nosha.status, 64); assert.match(nosha.stderr, /0123456/);
  assert.equal(fs.existsSync(path.join(tmp, 'o-bad-wt', '_arms')), false, 'nothing was set up');
});

test('repo cwd: --dry-run names the repository, checkout and sha, and the case caps, and clones nothing', T, () => {
  const W = makeWorld('dry');
  const c = W.mkCase('dry', `cwd: repo:app\nbase: ${W.app.c1}\nmax_min: 150\nmax_turns: 250`);
  const r = run(['run', '--cases', c, '--arms', 'prev=v1,new=v2', '--trials', '1', '--out', path.join(tmp, 'o-dry-repo'), '--harness', `node ${fake}`, '--dry-run'], { EOS_VAULT: '' });
  assert.equal(r.status, 0, r.stderr);
  assert.ok(r.stdout.includes(`repo app: ${fwd(W.app.dir)} at ${W.app.c1.slice(0, 7)}`), r.stdout);
  assert.match(r.stdout, /trial: dry prev t1 .*150 min.*250 turns/);
  assert.equal(fs.existsSync(path.join(tmp, 'o-dry-repo', '_arms')), false);
});

test('repo cwd: --setup-only makes the trial tree and Vault of each repo case, shows them and tears them down; no model, no credential', T, () => {
  const W = makeWorld('setup');
  const c = W.mkCase('setup', `cwd: repo:app\nbase: ${W.app.c1}`);
  const before = refsOf(W.app.dir);
  const r = run(['run', '--cases', c, '--setup-only'], { CLAUDE_CODE_OAUTH_TOKEN: '', ANTHROPIC_API_KEY: '', EOS_VAULT: '' });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.match(r.stdout, /origin\s+https:\/\/example\.invalid\/acme\/app\.git \(fetch\)/);
  assert.match(r.stdout, /no-push\.invalid.*\(push\)/);
  assert.match(r.stdout, new RegExp(`HEAD detached at ${W.app.c1.slice(0, 7)}`));
  assert.match(r.stdout, /project: p1/, 'which-lite resolves the project from the clone and the scratch Vault');
  assert.match(r.stdout, /removed: true/);
  const dir = r.stdout.match(/trial dir: (.+)/)[1].trim();
  assert.equal(fs.existsSync(dir), false);
  assert.equal(refsOf(W.app.dir), before);
});

test('a case sets its own caps: max_min and max_turns in case.yaml beat the defaults, which stay for other cases', T, () => {
  const log = path.join(tmp, 'caps.log');
  const mine = path.join(tmp, 'cases', 'caps-mine');
  w(path.join(mine, 'case.yaml'), 'schema_version: "1.1"\nname: caps-mine\ncwd: empty\nmax_min: 150\nmax_turns: 250\n');
  w(path.join(mine, 'prompt.md'), 'Do it.\n'); w(path.join(mine, 'graders', '01.md'), passCode);
  const plain = makeCase('caps-plain', { graders: { '01.md': passCode } });
  const dry = run(['run', '--cases', mine, plain, '--arms', 'prev=v1', '--trials', '1', '--out', path.join(tmp, 'o-caps0'), '--harness', `node ${fake}`, '--dry-run']);
  assert.match(dry.stdout, /trial: caps-mine prev t1 .*150 min.*250 turns/);
  assert.match(dry.stdout, /trial: caps-plain prev t1 .*90 min.*150 turns/);
  const r = run(['run', '--cases', mine, plain, '--arms', 'prev=v1', '--trials', '1', '--out', path.join(tmp, 'o-caps'), '--harness', `node ${fake}`], { FAKE_LOG: log });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  const turns = fs.readFileSync(log, 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((x) => !x.argv[x.argv.indexOf('-p') + 1].startsWith('You are a grader')).map((x) => x.argv[x.argv.indexOf('--max-turns') + 1]).sort();
  assert.deepEqual(turns, ['150', '250']);
});

test('trial harness env: tracker and host tokens are stripped for the agent and the judge, the Claude credential stays', T, () => {
  const c = makeCase('envstrip', { graders: { '01-code.md': passCode, '02-llm.md': llm } });
  const log = path.join(tmp, 'envstrip.log');
  const r = run(['run', '--cases', c, '--arms', 'prev=v1', '--trials', '1', '--out', path.join(tmp, 'o-env'), '--harness', `node ${fake}`], {
    FAKE_LOG: log, GH_TOKEN: 'x', GITHUB_TOKEN: 'x', BITBUCKET_TOKEN: 'x', ACME_BITBUCKET_APP_PASSWORD: 'x', JIRA_API_TOKEN: 'x', CLICKUP_API_KEY: 'x', LINEAR_API_KEY: 'x', NPM_TOKEN: 'x', ANTHROPIC_API_KEY: 'k',
  });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  const calls = fs.readFileSync(log, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.ok(calls.length >= 2, 'the agent and the judge ran');
  for (const x of calls) {
    for (const k of ['GH_TOKEN', 'GITHUB_TOKEN', 'BITBUCKET_TOKEN', 'ACME_BITBUCKET_APP_PASSWORD', 'JIRA_API_TOKEN', 'CLICKUP_API_KEY', 'LINEAR_API_KEY', 'NPM_TOKEN']) assert.equal(x.envKeys.includes(k), false, k);
    assert.ok(x.envKeys.includes('CLAUDE_CODE_OAUTH_TOKEN') && x.envKeys.includes('ANTHROPIC_API_KEY'), 'the Claude credentials stay');
    assert.ok(x.envKeys.includes('PATH'), 'the rest of the environment stays');
  }
  assert.deepEqual(Object.keys(trialEnv({ GH_TOKEN: 1, BITBUCKET_X: 1, A_BITBUCKET_B: 1, PATH: 1, CLAUDE_CODE_OAUTH_TOKEN: 1, ANTHROPIC_AUTH_TOKEN: 1 })).sort(), ['ANTHROPIC_AUTH_TOKEN', 'CLAUDE_CODE_OAUTH_TOKEN', 'PATH']);
});

test('repo cwd: the clone rewrites a push to the remote\'s own URL, https or ssh, to the dead one', T, () => {
  const W = makeWorld('push');
  assert.ok(pushPrefixes('https://example.invalid/acme/app.git').includes('https://example.invalid/'));
  assert.ok(pushPrefixes('git@example.invalid:acme/lib.git').includes('git@example.invalid:'));
  assert.ok(pushPrefixes('https://bob@bitbucket.org/ws/r.git').includes('https://bob@bitbucket.org/'));
  assert.deepEqual(pushPrefixes('not a url'), []);
  const dest = path.join(tmp, 'push-clone');
  cloneRepo({ checkout: W.app.dir, url: 'https://example.invalid/acme/app.git', sha: W.app.c1, pinned: true }, dest);
  const rules = git(dest, 'config', '--get-all', 'url.https://no-push.invalid/.pushInsteadOf').split('\n');
  for (const p of ['https://example.invalid/', 'ssh://example.invalid/', 'ssh://git@example.invalid/', 'git@example.invalid:']) assert.ok(rules.includes(p), p);
  for (const url of ['https://example.invalid/acme/app.git', 'git@example.invalid:acme/app.git', 'ssh://git@example.invalid/acme/app.git']) {
    const p = spawnSync('git', ['-C', dest, 'push', '--dry-run', url, 'HEAD:refs/heads/x'], { encoding: 'utf8', windowsHide: true, timeout: 40000, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_SSH_COMMAND: 'false' } });
    assert.notEqual(p.status, 0, url);
    assert.match(p.stderr, /no-push\.invalid/, `${url} went to the dead URL`);
  }
});

test('repo cwd: a worktree the trial made in the clone is removed at teardown, before the trial dir', T, () => {
  const W = makeWorld('wt-teardown');
  const wtPath = path.join(tmp, 'trial-made-worktree');
  const mk = path.join(tmp, 'mk-worktree.mjs');
  w(mk, `import { execFileSync } from 'node:child_process';\nexecFileSync('git', ['-C', process.env.EOS_TRIAL_DIR, 'worktree', 'add', '-q', '--detach', ${JSON.stringify(wtPath)}], { windowsHide: true });\n`);
  const c = W.mkCase('mkwt', `cwd: repo:app\nbase: ${W.app.c1}`);
  w(path.join(c, 'graders', '01.md'), `---\ntype: code\ncommand: node ${mk.replace(/\\/g, '/')}\n---\nmakes a worktree\n`);
  const before = refsOf(W.app.dir);
  const r = run(['run', '--cases', c, '--arms', 'prev=v1', '--trials', '1', '--out', path.join(tmp, 'o-wt'), '--harness', `node ${fake}`], { EOS_VAULT: '' });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.equal(fs.existsSync(wtPath), false, 'the worktree the trial made is gone, not dangling outside the trial dir');
  assert.equal(refsOf(W.app.dir), before, 'the owner checkout is untouched');
});
