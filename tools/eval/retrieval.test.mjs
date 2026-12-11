// Tests of evals/retrieval/: the transcript grader, the arm builder and the shape of the 10 cases. Offline, per-test timeout.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { gradeTranscript } from '../../evals/retrieval/grade.mjs';
import { generatedIndexes, buildArmTrees } from '../../evals/retrieval/prepare-arms.mjs';
import { summarize } from '../../evals/retrieval/summarize.mjs';

const T = { timeout: 30000 };
const ROOT = path.join(import.meta.dirname, '..', '..');
const GRADE = path.join(ROOT, 'evals', 'retrieval', 'grade.mjs');

const msg = (id, blocks, usage) => ({ type: 'assistant', message: { id, content: blocks, usage } });
const use = (name, input) => ({ type: 'tool_use', id: `t-${Math.random()}`, name, input });
const lines = (...evs) => evs.map((e) => JSON.stringify(e)).join('\n');
const DIR = 'C:\\tmp\\eos-eval-x\\abc123';

test('grader: the expected file Read passes; calls and tokens count up to that Read, itself included', T, () => {
  const t = lines(
    { type: 'system', subtype: 'init' },
    msg('m1', [use('Grep', { pattern: 'caps' })], { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 100, cache_creation_input_tokens: 0 }),
    msg('m2', [use('Read', { file_path: `${DIR}\\docs\\INDEX.md` })], { input_tokens: 20, output_tokens: 5, cache_read_input_tokens: 200 }),
    msg('m3', [use('Glob', { pattern: 'docs/**' }), use('Read', { file_path: `${DIR}\\docs\\standards\\evaluation\\formats-and-runner.md` })], { input_tokens: 30, output_tokens: 10, cache_read_input_tokens: 300 }),
    msg('m4', [use('Read', { file_path: `${DIR}\\docs\\other.md` })], { input_tokens: 999, output_tokens: 999 }),
  );
  const r = gradeTranscript(t, { expect: 'docs/standards/evaluation/formats-and-runner.md', alt: [], trialDir: DIR });
  assert.equal(r.found, true);
  assert.equal(r.via, 'expected');
  assert.equal(r.calls, 4, 'Grep, Read, Glob and the expected Read');
  assert.equal(r.tokens, 10 + 5 + 100 + 20 + 5 + 200 + 30 + 10 + 300, 'the messages up to the one holding the expected Read');
  assert.equal(r.index_reads, 1);
});

test('grader: an alternate counts and says so; a file only grepped never counts', T, () => {
  const alt = lines(msg('m1', [use('Read', { file_path: '/w/playbooks/bug-resolution/references/diagnosis.md' })], { input_tokens: 1, output_tokens: 1 }));
  const a = gradeTranscript(alt, { expect: 'playbooks/bug-resolution/references/phases/p6-verify.md', alt: ['playbooks/bug-resolution/references/diagnosis.md'], trialDir: '/w' });
  assert.equal(a.found, true);
  assert.equal(a.via, 'alternate');
  const grepOnly = lines(msg('m1', [use('Grep', { pattern: 'x', path: '/w/playbooks/bug-resolution/references/phases/p6-verify.md' })], { input_tokens: 1, output_tokens: 1 }));
  const g = gradeTranscript(grepOnly, { expect: 'playbooks/bug-resolution/references/phases/p6-verify.md', alt: [], trialDir: '/w' });
  assert.equal(g.found, false);
});

test('grader: not found reports every call and every token of the trial; Bash is counted apart', T, () => {
  const t = lines(
    msg('m1', [use('Read', { file_path: '/w/docs/INDEX.md' }), use('Bash', { command: 'ls' })], { input_tokens: 4, output_tokens: 1 }),
    msg('m1', [use('Read', { file_path: '/w/docs/INDEX.md' })], { input_tokens: 4, output_tokens: 2 }),
    msg('m2', [use('Glob', { pattern: '*' })], { input_tokens: 6, output_tokens: 1 }),
  );
  const r = gradeTranscript(t, { expect: 'docs/x.md', alt: [], trialDir: '/w' });
  assert.equal(r.found, false);
  assert.equal(r.via, null);
  assert.equal(r.calls, 3);
  assert.equal(r.bash, 1);
  assert.equal(r.tokens, 4 + 2 + 6 + 1, 'a message id counts once, with its last usage');
});

test('grader: the match is on the relative path from any root, case-insensitive, never on a longer name', T, () => {
  const mk = (p) => lines(msg('m1', [use('Read', { file_path: p })], { input_tokens: 1, output_tokens: 1 }));
  const ok = (p) => gradeTranscript(mk(p), { expect: 'docs/a/b.md', alt: [], trialDir: '/w' }).found;
  assert.equal(ok('/w/docs/a/b.md'), true);
  assert.equal(ok('C:\\Core\\Docs\\a\\b.md'), true, 'another root of the same tree');
  assert.equal(ok('/w/docs/a/bb.md'), false);
  assert.equal(ok('/w/old-docs/a/b.md'), false, 'the folder name must match whole');
});

test('grader CLI: exit 0 and one JSON line when found, exit 1 when not; reads EOS_TRANSCRIPT', T, () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-retrieval-'));
  try {
    const f = path.join(tmp, 't.jsonl');
    fs.writeFileSync(f, lines(msg('m1', [use('Read', { file_path: '/w/docs/a.md' })], { input_tokens: 1, output_tokens: 1 })));
    const run = (expect) => spawnSync(process.execPath, [GRADE, '--expect', expect], { encoding: 'utf8', windowsHide: true, env: { ...process.env, EOS_TRANSCRIPT: f, EOS_TRIAL_DIR: '/w' } });
    const yes = run('docs/a.md');
    assert.equal(yes.status, 0);
    assert.equal(JSON.parse(yes.stdout.trim().split('\n').pop()).found, true);
    assert.ok(yes.stdout.trim().length < 280, 'the runner keeps 300 characters of a grader output');
    assert.equal(run('docs/b.md').status, 1);
    const none = spawnSync(process.execPath, [GRADE, '--expect', 'docs/a.md'], { encoding: 'utf8', windowsHide: true, env: { ...process.env, EOS_TRANSCRIPT: path.join(tmp, 'missing.jsonl') } });
    assert.equal(none.status, 2, 'no transcript is an error, never a fail');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('arms: generated indexes are the INDEX.md files with the generator markers; curated ones and other files stay', T, () => {
  const files = { 'docs/INDEX.md': '# router\n', 'docs/a/INDEX.md': '# a\n<!-- index:start: generated by tools/index/build.mjs, do not edit -->\n- x\n<!-- index:end -->\n', 'docs/a/x.md': '# x\n', 'README.md': '<!-- index:start: no -->' };
  assert.deepEqual(generatedIndexes(files), ['docs/a/INDEX.md']);
});

test('arms: both trees drop the retrieval cases; only the no-index tree drops the generated indexes', T, () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-retrieval-git-'));
  const git = (...a) => execFileSync('git', ['-C', tmp, ...a], { encoding: 'utf8', windowsHide: true }).trim();
  try {
    git('init', '-q', '-b', 'main'); git('config', 'user.name', 't'); git('config', 'user.email', 't@example.invalid');
    const w = (p, s) => { fs.mkdirSync(path.dirname(path.join(tmp, p)), { recursive: true }); fs.writeFileSync(path.join(tmp, p), s); };
    w('docs/INDEX.md', '# router\n');
    w('docs/a/INDEX.md', '<!-- index:start: generated by tools/index/build.mjs, do not edit -->\n- x\n<!-- index:end -->\n');
    w('docs/a/x.md', '# x\n');
    w('evals/retrieval/c01/prompt.md', 'q');
    w('evals/regression/keep/case.yaml', 'name: keep');
    git('add', '-A'); git('commit', '-q', '-m', 'base');
    const head = git('rev-parse', 'HEAD');
    const refs = buildArmTrees(tmp, head, 'test');
    const list = (ref) => git('ls-tree', '-r', '--name-only', ref).split('\n').sort();
    assert.deepEqual(list(refs.withIndex), ['docs/INDEX.md', 'docs/a/INDEX.md', 'docs/a/x.md', 'evals/regression/keep/case.yaml']);
    assert.deepEqual(list(refs.noIndex), ['docs/INDEX.md', 'docs/a/x.md', 'evals/regression/keep/case.yaml']);
    assert.equal(git('rev-parse', 'HEAD'), head, 'the working branch is untouched');
    assert.equal(git('status', '--porcelain'), '');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('summary: per case found, calls and tokens from the grader line; per arm the pass count and the medians; an error is not a fail', T, () => {
  const row = (arm, c, pass, ev, extra = {}) => ({ arm, case: c, pass, graders: [{ id: '01-found', evidence: `exit ${pass ? 0 : 1}; ${JSON.stringify(ev)}` }], tokens: { total: 7 }, ...extra });
  const rows = [
    row('with-index', 'a', true, { found: true, via: 'expected', calls: 3, bash: 0, tokens: 100, index_reads: 1 }),
    row('with-index', 'b', true, { found: true, via: 'alternate', calls: 5, bash: 0, tokens: 300, index_reads: 2 }),
    row('with-index', 'c', false, { found: false, via: null, calls: 9, bash: 0, tokens: 900, index_reads: 0 }),
    row('no-index', 'a', true, { found: true, via: 'expected', calls: 7, bash: 0, tokens: 700, index_reads: 0 }),
    { arm: 'no-index', case: 'b', pass: null, error: 'infrastructure: boom', graders: undefined, tokens: { total: 0 } },
    row('no-index', 'c', false, { found: false, via: null, calls: 11, bash: 0, tokens: 1100, index_reads: 0 }, { capped: 'turns' }),
  ];
  const s = summarize(rows);
  assert.deepEqual(s.arms['with-index'], { trials: 3, found: 2, errors: 0, median_calls: 5, median_tokens: 300, median_calls_found: 4, median_tokens_found: 200 });
  assert.deepEqual(s.arms['no-index'], { trials: 3, found: 1, errors: 1, median_calls: 9, median_tokens: 900, median_calls_found: 7, median_tokens_found: 700 });
  assert.match(s.markdown, /\| a \| with-index \| yes \| 3 \| 100 \|/);
  assert.match(s.markdown, /\| b \| no-index \| error /);
  assert.match(s.markdown, /\| c \| no-index \| no \(turn cap\) \| 11 \| 1100 \|/);
});

test('the 10 cases: one folder each, a question, one expected file that exists, a grader that names it', T, () => {
  const dir = path.join(ROOT, 'evals', 'retrieval');
  const names = fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && fs.existsSync(path.join(dir, e.name, 'case.yaml'))).map((e) => e.name).sort();
  assert.equal(names.length, 10);
  const areas = new Set();
  for (const n of names) {
    const yaml = fs.readFileSync(path.join(dir, n, 'case.yaml'), 'utf8');
    assert.match(yaml, new RegExp(`^name: ${n}$`, 'm'));
    assert.match(yaml, /^suite: retrieval$/m);
    assert.match(yaml, /^cwd: core$/m);
    const prompt = fs.readFileSync(path.join(dir, n, 'prompt.md'), 'utf8');
    assert.match(prompt, /\?/, `${n}: the prompt asks a question`);
    assert.doesNotMatch(prompt, /INDEX/i, `${n}: the prompt never mentions the indexes`);
    const g = fs.readFileSync(path.join(dir, n, 'graders', '01-found.md'), 'utf8');
    assert.match(g, /^type: code$/m);
    const cmd = g.match(/^command: (.+)$/m)[1];
    assert.match(cmd, /\{repo\}\/evals\/retrieval\/grade\.mjs/);
    const paths = [...cmd.matchAll(/--(?:expect|alt) (\S+)/g)].map((m) => m[1]);
    assert.ok(paths.length >= 1);
    assert.match(cmd, /--expect /);
    for (const p of paths) assert.ok(fs.existsSync(path.join(ROOT, p)), `${n}: ${p} exists`);
    areas.add(paths[0].split('/').slice(0, 2).join('/'));
  }
  for (const a of ['docs/architecture', 'docs/standards', 'playbooks/bug-resolution', 'playbooks/_shared']) assert.ok([...areas].some((x) => x.startsWith(a)), `an area of ${a}`);
});
