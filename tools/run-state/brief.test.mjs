// brief.mjs render: a brief template filled by a tool, so the main thread never reads the template (plan 081 slice F2).
// Offline, temp dirs, a per-test timeout.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { renderTemplate, slotsOf } from './brief.mjs';

const T = { timeout: 20000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const BRIEF = path.join(import.meta.dirname, 'brief.mjs');
const fwd = (p) => p.replace(/\\/g, '/');

/** A temp installed skill (SKILL.md, shared/, assets/<name>) and a run folder whose state.yaml names playbook and subject. */
function fixture(template, { subject = 'ENG-42', playbook = 'demo-skill' } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'brief-'));
  const skill = path.join(root, 'skills', playbook);
  fs.mkdirSync(path.join(skill, 'assets'), { recursive: true });
  fs.mkdirSync(path.join(skill, 'shared'), { recursive: true });
  fs.writeFileSync(path.join(skill, 'SKILL.md'), '---\nname: demo\n---\n# demo\n');
  const tpl = path.join(skill, 'assets', 'demo-brief.md');
  fs.writeFileSync(tpl, template);
  const run = path.join(root, 'runs', `${playbook}-20261210-ab12`);
  fs.mkdirSync(path.join(run, 'subagents'), { recursive: true });
  fs.writeFileSync(path.join(run, 'state.yaml'), `playbook: "${playbook}"\nsubject: "${subject}"\nrun: r1\nproject: "p1"\nstatus: active\n`);
  return { root, skill, tpl, run };
}
const render = (args) => spawnSync(process.execPath, [BRIEF, 'render', ...args], { encoding: 'utf8', windowsHide: true });

const TEMPLATE = [
  'tier: balanced',
  '# Demo brief',
  '',
  'Read when: the demo phase starts.',
  '',
  '**Goal.** Do {subject} ({playbook}, run {run name}) in {run}, reading `{skill}/shared/x.md`.',
  'Key {KEY}; tree {tree}; repos {repo: origin/<pr_base> at sha12}.',
  '- first {path or "none"}',
  '- second {path or "none"}',
  '- {bug-resolution: the root cause}',
  '',
  '**Return** into `subagents/demo-report.md`, and the last line `report: done`.',
  'A body line that must never be printed.',
  '',
].join('\n');

test('derived slots (run, run name, skill, subject, playbook, ticket key) are filled from state.yaml and the template path', T, () => {
  const f = fixture(TEMPLATE);
  const r = render([f.tpl, '--run', f.run, '--set', 'tree=/w/tree', '--set', 'repo=api', '--set', 'path or "none"#1=a.md', '--set', 'path or "none"#2=none', '--set', 'bug-resolution=']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const out = fs.readFileSync(path.join(f.run, 'subagents', 'demo-brief.md'), 'utf8');
  assert.match(out, new RegExp(`Do ENG-42 \\(demo-skill, run demo-skill-20261210-ab12\\) in ${fwd(f.run).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
  assert.ok(out.includes(`${fwd(f.skill)}/shared/x.md`), 'the skill is the installed folder the template sits in');
  assert.match(out, /Key ENG-42; tree \/w\/tree; repos api\./);
  assert.ok(!/\{[^{}\n]+\}/.test(out), 'no slot is left');
});

test('--set fills by exact text, by the head before a colon or comma, and by occurrence (#n); --set-file reads a file; an empty value drops its list line', T, () => {
  const f = fixture(TEMPLATE);
  const val = path.join(f.root, 'v.txt'); fs.writeFileSync(val, 'from a file\n');
  const r = render([f.tpl, '--run', f.run, '--set', 'tree=T', '--set-file', `repo=${val}`, '--set', 'path or "none"#1=conv.md', '--set', 'path or "none"#2=none', '--set', 'bug-resolution=']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const out = fs.readFileSync(path.join(f.run, 'subagents', 'demo-brief.md'), 'utf8');
  assert.match(out, /repos from a file\./);
  assert.match(out, /- first conv\.md\n- second none\n/);
  assert.ok(!/root cause/.test(out) && !/^- \s*$/m.test(out), 'the emptied alternative leaves no bare list marker');
  // the same text without #n fills every occurrence
  const g = fixture(TEMPLATE);
  const r2 = render([g.tpl, '--run', g.run, '--set', 'tree=T', '--set', 'repo=api', '--set', 'path or "none"=p.md', '--set', 'bug-resolution=x']);
  assert.equal(r2.status, 0, r2.stdout + r2.stderr);
  assert.match(fs.readFileSync(path.join(g.run, 'subagents', 'demo-brief.md'), 'utf8'), /- first p\.md\n- second p\.md\n- x\n/);
});

test('an unfilled slot exits 1, is named one per line, and no brief is written', T, () => {
  const f = fixture(TEMPLATE);
  const r = render([f.tpl, '--run', f.run, '--set', 'tree=T']);
  assert.equal(r.status, 1);
  const lines = r.stdout.split('\n').filter((l) => l.startsWith('unfilled: '));
  assert.ok(lines.includes('unfilled: {repo: origin/<pr_base> at sha12}'), r.stdout);
  assert.ok(lines.includes('unfilled: {bug-resolution: the root cause}'));
  assert.equal(lines.filter((l) => l === 'unfilled: {path or "none"}').length, 2, 'one line per slot, an identical text twice');
  assert.ok(!fs.existsSync(path.join(f.run, 'subagents', 'demo-brief.md')), 'a brief with a slot left is not written');
});

test('the output is the written path, the tier line and the Return line: no other line of the body', T, () => {
  const f = fixture(TEMPLATE);
  const out = path.join(f.run, 'subagents', 'custom.md');
  const r = render([f.tpl, '--run', f.run, '--out', 'subagents/custom.md', '--set', 'tree=T', '--set', 'repo=api', '--set', 'path or "none"=p', '--set', 'bug-resolution=x']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const lines = r.stdout.split('\n').filter(Boolean);
  assert.deepEqual(lines, [fwd(out), 'tier: balanced', '**Return** into `subagents/demo-report.md`, and the last line `report: done`.']);
  assert.ok(fs.existsSync(out), '--out is read from the run folder when relative');
  assert.ok(!r.stdout.includes('must never be printed'));
});

test('a template without slots renders as it is', T, () => {
  const plain = 'tier: deep\n# Plain\n\nNo slots here, only `code` and a JSON {"a": 1} and a ${var}.\n\nReturn at most 15 lines: done.\n';
  const f = fixture(plain);
  const r = render([f.tpl, '--run', f.run]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(fs.readFileSync(path.join(f.run, 'subagents', 'demo-brief.md'), 'utf8'), plain);
  assert.deepEqual(r.stdout.split('\n').filter(Boolean), [fwd(path.join(f.run, 'subagents', 'demo-brief.md')), 'tier: deep', 'Return at most 15 lines: done.']);
});

test('a template whose prompt sits in a ```text block renders that block only', T, () => {
  const t = 'tier: deep\n# Map\n\nRead when: x. Fill {not a slot of the prompt}.\n\n```text\ntier: deep\nGoal: map {ticket key} in {run}.\n\nReturn at most 15 lines: files.\n```\n';
  const f = fixture(t);
  const r = render([f.tpl, '--run', f.run, '--set', 'ticket key=ENG-9']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const out = fs.readFileSync(path.join(f.run, 'subagents', 'demo-brief.md'), 'utf8');
  assert.equal(out, `tier: deep\nGoal: map ENG-9 in ${fwd(f.run)}.\n\nReturn at most 15 lines: files.\n`);
});

test('a relative template name resolves against the installed skill folder; the run folder must hold a state.yaml', T, () => {
  const f = fixture('tier: deep\nGoal {subject}.\n');
  const r = render(['assets/demo-brief.md', '--run', f.run, '--set', `skill=${f.skill}`]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const bad = render([f.tpl, '--run', path.join(f.root, 'nowhere')]);
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /state\.yaml/);
});

test('every real brief template renders once each slot has a value, and its slots are all found', T, () => {
  const names = [];
  for (const d of ['feature-development', 'bug-resolution', 'ticket-tester', 'pr-review']) {
    const dir = path.join(CORE, 'playbooks', d, 'assets');
    for (const n of fs.readdirSync(dir)) if (/brief\.md$/.test(n)) names.push(path.join(dir, n));
  }
  for (const n of ['qa-brief.md', 'closer-brief.md', 'review-brief.md', 'qa-judge-brief.md']) names.push(path.join(CORE, 'playbooks', '_shared', n));
  assert.ok(names.length >= 15);
  for (const file of names) {
    const text = fs.readFileSync(file, 'utf8');
    const values = new Map(slotsOf(text).map((s) => [s, 'VALUE']));
    const r = renderTemplate(text, { values, derived: new Map() });
    assert.deepEqual(r.unfilled, [], path.basename(file));
    assert.ok(!r.text.includes('{run}') && !r.text.includes('{skill}'), path.basename(file));
  }
});
