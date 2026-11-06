// Tests for tools/install-skill.mjs into a temp target (offline). Also guards the real Core playbook.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { transformSkill, frontmatterKeys, HARNESS_KEYS } from './install-skill.mjs';

const T = { timeout: 30000 };
const SCRIPT = path.join(import.meta.dirname, 'install-skill.mjs');
const CORE_SRC = path.resolve(import.meta.dirname, '..', 'playbooks', 'bug-resolution');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-inst-')); made.push(d); return d; };
const write = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
const run = (src, target) => spawnSync(process.execPath, [SCRIPT, '--src', src, '--target', target], { encoding: 'utf8' });
const snapshot = (dir) => {
  const out = {};
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else out[path.relative(dir, p)] = { sha: crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'), mtime: fs.statSync(p).mtimeMs }; } };
  walk(dir); return out;
};

const SKILL = '---\nname: demo\ndescription: "Use when demoing."\nmetadata:\n  eos-kind: "playbook"\n  eos-requires: ""\n---\n\n# Demo\n\nBody.\n';

test('transform adds the two keys, keeps the fence first and leaves the body alone', T, () => {
  const out = transformSkill(SKILL);
  assert.ok(out.startsWith('---\n'));
  const keys = frontmatterKeys(out);
  assert.equal(keys[0], 'disable-model-invocation');
  assert.match(out, /^disable-model-invocation: true$/m);
  const hash = crypto.createHash('sha256').update(SKILL).digest('hex');
  assert.match(out, new RegExp(`^  eos-source-sha256: "${hash}"$`, 'm'));
  assert.ok(out.endsWith('\n\n# Demo\n\nBody.\n'));
  assert.ok(out.indexOf('eos-requires') < out.indexOf('eos-source-sha256'), 'hash is the last metadata child');
});

test('transform creates a metadata block when there is none, and keeps CRLF', T, () => {
  const out = transformSkill('---\r\nname: demo\r\ndescription: "x"\r\n---\r\nBody\r\n');
  assert.match(out, /metadata:\r\n  eos-source-sha256: "[0-9a-f]{64}"\r\n---\r\nBody\r\n$/);
  assert.ok(!/[^\r]\n/.test(out.replace(/^\n/, '')), 'no bare LF');
});

test('transform refuses harness keys and a missing frontmatter', T, () => {
  assert.throws(() => transformSkill('---\nname: x\nallowed-tools: Bash\n---\n'), /harness keys/);
  assert.throws(() => transformSkill('---\nname: x\ndisable-model-invocation: true\n---\n'), /harness keys/);
  assert.throws(() => transformSkill('# no frontmatter\n'), /begin with/);
});

test('install copies SKILL.md and assets, and a second run changes no byte', T, () => {
  const src = tmp(); const target = path.join(tmp(), 'skills', 'demo');
  write(path.join(src, 'SKILL.md'), SKILL);
  write(path.join(src, 'assets', 'sheet.md'), 'sheet\n');
  write(path.join(src, 'assets', 'sub', 'x.md'), 'x\n');
  const r1 = run(src, target);
  assert.equal(r1.status, 0, r1.stderr);
  const first = snapshot(target);
  assert.deepEqual(Object.keys(first).sort(), ['SKILL.md', path.join('assets', 'sheet.md'), path.join('assets', 'sub', 'x.md')].sort());
  const r2 = run(src, target);
  assert.equal(r2.status, 0, r2.stderr);
  assert.equal(r2.stdout.trim(), 'unchanged');
  assert.deepEqual(snapshot(target), first, 'bytes and mtimes identical after the second run');
  assert.ok(fs.readFileSync(path.join(target, 'SKILL.md'), 'utf8').startsWith('---\n'));
});

test('install copies the references folder like assets, idempotently', T, () => {
  const src = tmp(); const target = tmp();
  write(path.join(src, 'SKILL.md'), SKILL);
  write(path.join(src, 'references', 'why.md'), 'why\n');
  write(path.join(src, 'references', 'examples', 'good.md'), 'good\n');
  const r1 = run(src, target);
  assert.equal(r1.status, 0, r1.stderr);
  const first = snapshot(target);
  assert.deepEqual(Object.keys(first).sort(), ['SKILL.md', path.join('references', 'why.md'), path.join('references', 'examples', 'good.md')].sort());
  assert.equal(fs.readFileSync(path.join(target, 'references', 'examples', 'good.md'), 'utf8'), 'good\n', 'copied byte for byte');
  assert.equal(run(src, target).stdout.trim(), 'unchanged');
  assert.deepEqual(snapshot(target), first, 'bytes and mtimes identical after the second run');
});

test('a changed source updates the hash and nothing else changes', T, () => {
  const src = tmp(); const target = tmp();
  write(path.join(src, 'SKILL.md'), SKILL);
  run(src, target);
  const before = fs.readFileSync(path.join(target, 'SKILL.md'), 'utf8');
  write(path.join(src, 'SKILL.md'), SKILL + 'More.\n');
  assert.equal(run(src, target).status, 0);
  const after = fs.readFileSync(path.join(target, 'SKILL.md'), 'utf8');
  assert.notEqual(after, before);
  assert.ok(after.endsWith('More.\n'));
});

test('install copies the sibling _shared folder into shared/, idempotently, and follows its changes', T, () => {
  const root = tmp(); const src = path.join(root, 'demo'); const target = tmp();
  write(path.join(src, 'SKILL.md'), SKILL);
  write(path.join(root, '_shared', 'run-contract.md'), 'contract\n');
  write(path.join(root, '_shared', 'state.yaml'), 'status: active\n');
  const r1 = run(src, target);
  assert.equal(r1.status, 0, r1.stderr);
  const first = snapshot(target);
  assert.deepEqual(Object.keys(first).sort(), ['SKILL.md', path.join('shared', 'run-contract.md'), path.join('shared', 'state.yaml')].sort());
  assert.equal(fs.readFileSync(path.join(target, 'shared', 'run-contract.md'), 'utf8'), 'contract\n', 'shared files are copied byte for byte');
  const r2 = run(src, target);
  assert.equal(r2.stdout.trim(), 'unchanged');
  assert.deepEqual(snapshot(target), first, 'bytes and mtimes identical after the second run');
  write(path.join(root, '_shared', 'state.yaml'), 'status: done\n');
  const r3 = run(src, target);
  assert.equal(r3.status, 0, r3.stderr);
  assert.match(r3.stdout, /installed 1 file\(s\): shared\/state\.yaml/);
});

test('a source without SKILL.md fails', T, () => {
  const r = run(tmp(), tmp());
  assert.equal(r.status, 1);
});

test('the real Core playbook has no harness keys, a closed frontmatter and cites rules without restating them', T, () => {
  const text = fs.readFileSync(path.join(CORE_SRC, 'SKILL.md'), 'utf8');
  assert.ok(text.startsWith('---\n') || text.startsWith('---\r\n'));
  const keys = frontmatterKeys(text);
  for (const k of HARNESS_KEYS) assert.ok(!keys.includes(k), `harness key ${k}`);
  assert.deepEqual(keys.slice(0, 2), ['name', 'description']);
  assert.ok(text.split('\n').length <= 300, 'at most 300 lines; details go to references/');
  for (const id of ['R-SCOPE-01', 'R-OUT-01', 'R-TEST-01', 'R-REV-01', 'R-PROG-01', 'R-OPS-01', 'R-LEARN-01']) assert.match(text, new RegExp(id));
  const target = tmp();
  assert.equal(run(CORE_SRC, target).status, 0);
  const installed = fs.readFileSync(path.join(target, 'SKILL.md'), 'utf8');
  assert.ok(installed.startsWith('---'));
  assert.match(installed, /^disable-model-invocation: true$/m);
});

test('every Core playbook keeps the v0 contract and installs idempotently', T, () => {
  const root = path.resolve(import.meta.dirname, '..', 'playbooks');
  const names = fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && fs.existsSync(path.join(root, d.name, 'SKILL.md'))).map((d) => d.name);
  assert.ok(names.includes('bug-resolution'));
  assert.ok(!names.includes('_shared'), '_shared is not a playbook');
  for (const f of ['run-contract.md', 'state.yaml', 'host-bitbucket.md', 'host-github.md']) assert.ok(fs.existsSync(path.join(root, '_shared', f)), `_shared/${f} exists`);
  assert.ok(!fs.existsSync(path.join(root, '_shared', 'state.md')), '_shared/state.md is replaced by state.yaml and ledger.jsonl');
  for (const name of names) {
    const src = path.join(root, name);
    const text = fs.readFileSync(path.join(src, 'SKILL.md'), 'utf8');
    assert.ok(/^---\r?\n/.test(text), `${name}: frontmatter first`);
    const keys = frontmatterKeys(text);
    for (const k of HARNESS_KEYS) assert.ok(!keys.includes(k), `${name}: harness key ${k}`);
    assert.deepEqual(keys.slice(0, 2), ['name', 'description'], `${name}: name and description first`);
    assert.match(text, new RegExp(`^name: "?${name}"?\\s*$`, 'm'), `${name}: name equals the folder`);
    // Names the harness already uses for built-in commands or skills; a user-level skill with one of them is ambiguous.
    const BUILTIN = ['code-review', 'review', 'security-review', 'simplify', 'init', 'loop', 'schedule', 'run', 'help', 'clear', 'compact', 'config', 'memory', 'mcp'];
    assert.ok(!BUILTIN.includes(name), `${name}: collides with a built-in harness command`);
    assert.match(text, /^description: (>-\s*\n\s*)?"?Use when/m, `${name}: description starts with "Use when"`);
    assert.match(text, /eos-kind: "playbook"/, `${name}: eos-kind`);
    assert.ok(text.split('\n').length <= 300, `${name}: at most 300 lines`);
    assert.ok(!/\b(Bash|PowerShell|Grep|Glob)\b|\bRead\(|\bEdit\(|mcp__/.test(text.split(/^---\s*$/m).slice(2).join('---')), `${name}: no product tool names in the body`);
    assert.match(text, /R-OUT-01/, `${name}: outward actions cite R-OUT-01`);
    const s0 = text.split(/^## /m).find((s) => s.startsWith('S0')) ?? '';
    assert.match(s0, /Read `shared\/run-contract\.md` first/, `${name}: S0 tells the reader to read shared/run-contract.md first`);
    const target = tmp();
    assert.equal(run(src, target).status, 0, `${name}: install`);
    assert.ok(fs.existsSync(path.join(target, 'shared', 'run-contract.md')), `${name}: installed with shared/run-contract.md`);
    const again = run(src, target);
    assert.equal(again.status, 0); assert.match(again.stdout, /unchanged/, `${name}: second install changes nothing`);
  }
});
