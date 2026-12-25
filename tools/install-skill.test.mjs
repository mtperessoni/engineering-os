// Tests for tools/install-skill.mjs into a temp target (offline). Also guards the real Core playbook.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { transformSkill, frontmatterKeys, expected, HARNESS_KEYS } from './install-skill.mjs';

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

test('install never copies a stray debug.log, and removes one an earlier install copied (plan 086 S1)', T, () => {
  const root = tmp(); const src = path.join(root, 'demo'); const target = tmp();
  write(path.join(src, 'SKILL.md'), SKILL);
  write(path.join(src, 'assets', 'sheet.md'), 'sheet\n');
  for (const where of [path.join(src, 'assets'), path.join(src, 'references'), path.join(root, '_shared')]) write(path.join(where, 'debug.log'), '[1:1:ERROR] headless browser output\n');
  write(path.join(src, 'references', 'method.md'), 'method: `shared/run-contract.md`\n');
  write(path.join(root, '_shared', 'run-contract.md'), 'contract\n');
  const r1 = run(src, target);
  assert.equal(r1.status, 0, r1.stderr);
  assert.deepEqual(Object.keys(snapshot(target)).sort(), ['SKILL.md', path.join('assets', 'sheet.md'), path.join('references', 'method.md'), path.join('shared', 'run-contract.md')].sort());
  write(path.join(target, 'assets', 'debug.log'), 'left by an older install\n');
  const r2 = run(src, target);
  assert.equal(r2.status, 0, r2.stderr);
  assert.equal(fs.existsSync(path.join(target, 'assets', 'debug.log')), false, 'a stale debug.log in the managed folders is pruned');
});

// Plan 105: a run lists its shared/ folder and opens what it sees, so the folder holds what the skill reaches and nothing else.
test('install copies only the shared files the skill reaches, through other shared files and placeholders too', T, () => {
  const root = tmp(); const src = path.join(root, 'demo'); const target = tmp();
  write(path.join(src, 'SKILL.md'), SKILL + 'Read `shared/a.md §2a`.\n');
  write(path.join(src, 'references', 'r.md'), 'Before a push: {skill}/shared/host-<pr_host>.md.\n');
  write(path.join(root, '_shared', 'a.md'), 'then `shared/b.md`\n');
  for (const f of ['b.md', 'host-one.md', 'host-two.md', 'c.md', 'INDEX.md', 'hosted.md']) write(path.join(root, '_shared', f), `${f}\n`);
  write(path.join(root, '_shared', 'state.yaml'), '# see shared/c.md\n');
  const r = run(src, target);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(fs.readdirSync(path.join(target, 'shared')).sort(), ['a.md', 'b.md', 'host-one.md', 'host-two.md', 'state.yaml']);
  write(path.join(src, 'SKILL.md'), SKILL + 'Read `shared/b.md`.\n');
  assert.match(run(src, target).stdout, /removed 1 file\(s\): shared\/a\.md/, 'a file no longer reached is pruned');
});

test('the three delivery skills install no file of the old run contract (plan 105)', T, () => {
  const root = path.resolve(import.meta.dirname, '..', 'playbooks');
  const old = ['run-contract.md', 'run-records.md', 'run-setup.md', 'run-clock.md', 'sheets.md', 'dod.md', 'gates.md', 'exceptions.md', 'subagents.md', 'resume.md', 'knowledge.md', 'final-message.md', 'closer-brief.md', 'brief-common.md', 'review-contract.md', 'INDEX.md'];
  for (const name of ['bug-resolution', 'feature-development', 'ticket-tester']) {
    const files = [...expected(path.join(root, name)).keys()].filter((f) => f.startsWith('shared/')).map((f) => f.slice(7));
    assert.deepEqual(files.filter((f) => old.includes(f)), [], `${name}: points at a file plan 099 replaced`);
    for (const f of ['delivery-contract.md', 'browser-testing.md', 'workspace.md', 'outward.md', 'hyper.md']) assert.ok(files.includes(f), `${name}: ${f}`);
  }
});

test('install copies the reached _shared files into shared/, idempotently, and follows their changes', T, () => {
  const root = tmp(); const src = path.join(root, 'demo'); const target = tmp();
  write(path.join(src, 'SKILL.md'), SKILL + 'Read `shared/run-contract.md`.\n');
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

test('rules, playbooks and docs/standards name no absolute machine path (plan 002 D7)', T, () => {
  // Machine paths live only in git-ignored local files (Core local/, Vault local/); the resolver finds them.
  const core = path.resolve(import.meta.dirname, '..');
  const DRIVE = /(?<![A-Za-z0-9_])[A-Za-z]:[\\/]/;
  const HOME = /(?<![A-Za-z0-9_.-])\/(Users|home)\//;
  const hits = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { walk(p); continue; }
      fs.readFileSync(p, 'utf8').split('\n').forEach((line, i) => {
        if (DRIVE.test(line) || HOME.test(line)) hits.push(`${path.relative(core, p).replace(/\\/g, '/')}:${i + 1}`);
      });
    }
  };
  for (const dir of ['rules', 'playbooks', path.join('docs', 'standards')]) {
    assert.ok(fs.existsSync(path.join(core, dir)), `${dir} exists`);
    walk(path.join(core, dir));
  }
  assert.deepEqual(hits, [], `absolute machine paths: ${hits.join(', ')}`);
  assert.ok(DRIVE.test('see C:/x') && DRIVE.test('`D:\\y`') && !DRIVE.test('https://x') && HOME.test('at /home/u') && !HOME.test('https://e.com/home/'), 'detector self-check');
});

test('a source without SKILL.md fails', T, () => {
  const r = run(tmp(), tmp());
  assert.equal(r.status, 1);
});

test('the real Core playbook has no harness keys and a closed frontmatter, and installs with its harness keys', T, (t) => {
  const text = fs.readFileSync(path.join(CORE_SRC, 'SKILL.md'), 'utf8');
  assert.ok(text.startsWith('---\n') || text.startsWith('---\r\n'));
  const keys = frontmatterKeys(text);
  for (const k of HARNESS_KEYS) assert.ok(!keys.includes(k), `harness key ${k}`);
  assert.deepEqual(keys.slice(0, 2), ['name', 'description']);
  // LC-03's 500 lines is a reported target, never a failure (plan 059, plan 076 slice 6): check.mjs skill-size warns on it.
  const n = text.split('\n').length;
  t.diagnostic(`bug-resolution SKILL.md: ${n} lines${n > 500 ? ' (over the 500-line target of LC-03: move detail to references/)' : ''}`);
  const target = tmp();
  assert.equal(run(CORE_SRC, target).status, 0);
  const installed = fs.readFileSync(path.join(target, 'SKILL.md'), 'utf8');
  assert.ok(installed.startsWith('---'));
  assert.match(installed, /^disable-model-invocation: true$/m);
});

// The description's text: a `>-` block folded the way YAML folds it (lines joined by one space), else the scalar.
function descriptionOf(text) {
  const fm = text.split(/^---\s*$/m)[1] ?? '';
  const lines = fm.split(/\r?\n/);
  const i = lines.findIndex((l) => l.startsWith('description:'));
  if (i < 0) return '';
  const head = lines[i].slice('description:'.length).trim();
  if (head !== '>-' && head !== '>') return head.replace(/^"|"$/g, '');
  const body = [];
  for (const l of lines.slice(i + 1)) { if (!/^\s+\S/.test(l)) break; body.push(l.trim()); }
  return body.join(' ');
}

test('every Core playbook keeps the v0 contract and installs idempotently', T, () => {
  const root = path.resolve(import.meta.dirname, '..', 'playbooks');
  const names = fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && fs.existsSync(path.join(root, d.name, 'SKILL.md'))).map((d) => d.name);
  assert.ok(names.includes('bug-resolution'));
  assert.ok(!names.includes('_shared'), '_shared is not a playbook');
  for (const f of ['run-contract.md', 'state.yaml']) assert.ok(fs.existsSync(path.join(root, '_shared', f)), `_shared/${f} exists`);
  // The host procedures present are exactly the ones the shared index lists (read at test time, so no host is named here).
  const hostFiles = fs.readdirSync(path.join(root, '_shared')).filter((f) => /^host-.+\.md$/.test(f)).sort();
  const indexed = [...fs.readFileSync(path.join(root, '_shared', 'INDEX.md'), 'utf8').matchAll(/\]\((host-[^)]+\.md)\)/g)].map((m) => m[1]).sort();
  assert.ok(hostFiles.length >= 1, '_shared holds a host procedure');
  assert.deepEqual(hostFiles, indexed, 'every host procedure is indexed and every indexed one exists');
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
    // The description's wording ("Use when", "Do not use when") is reported by check.mjs frontmatter (warn); the spec limits stay.
    const desc = descriptionOf(text);
    assert.ok(desc.length <= 1024, `${name}: description is ${desc.length} characters, over the skill spec limit of 1024`);
    // The Agent Skills spec forbids XML-like tags in the description (plan 004 §8 item 1): placeholders are written in words.
    assert.doesNotMatch(desc, /<[^<>\s][^<>]*>/, `${name}: description has an XML-like tag; write the placeholder in words`);
    // A skill signs no run contract (docs/architecture/taxonomy.md); it is named here so no playbook slips out by changing its kind.
    const isSkill = ['feature-development', 'pr-feedback', 'start-work', 'product-html', 'product-ticket', 'e2e-kit'].includes(name);
    assert.match(text, isSkill ? /eos-kind: "skill"/ : /eos-kind: "playbook"/, `${name}: eos-kind`);
    assert.ok(!/\b(Bash|PowerShell|Grep|Glob)\b|\bRead\(|\bEdit\(|mcp__/.test(text.split(/^---\s*$/m).slice(2).join('---')), `${name}: no product tool names in the body`);
    // Plan 076 slice 6: a rule cited as text and a fixed S0 order are method, not tested here; R-OUT-01 itself is held by
    // `checks.mjs outward` and `ledger.mjs validate` (an outward side_effect needs the owner's answer).
    const target = tmp();
    assert.equal(run(src, target).status, 0, `${name}: install`);
    // Plan 105: every shared file an installed file names is there (a tool path under _shared/ is Core's own).
    const have = fs.readdirSync(path.join(target, 'shared'));
    for (const rel of Object.keys(snapshot(target)).filter((f) => /\.(md|yaml)$/.test(f)))
      for (const [, f] of fs.readFileSync(path.join(target, rel), 'utf8').matchAll(/(?<![\w.-])shared\/([\w-]+\.md)/g)) assert.ok(have.includes(f), `${name}: ${rel} names shared/${f}, not installed`);
    const again = run(src, target);
    assert.equal(again.status, 0); assert.match(again.stdout, /unchanged/, `${name}: second install changes nothing`);
  }
});

// Plan 003: a reinstall removes what the source dropped, so the installed copy never mixes versions.
test('install removes files the source no longer has, only inside the folders it manages', T, () => {
  const root = tmp(); const src = path.join(root, 'demo'); const target = tmp();
  write(path.join(src, 'SKILL.md'), SKILL);
  write(path.join(src, 'assets', 'keep.md'), 'see shared/state.md\n');
  write(path.join(src, 'references', 'old.md'), 'old\n');
  write(path.join(root, '_shared', 'state.md'), 'old state\n');
  assert.equal(run(src, target).status, 0);
  write(path.join(target, 'notes.txt'), 'owner file\n');
  fs.rmSync(path.join(src, 'references', 'old.md'));
  fs.rmSync(path.join(root, '_shared', 'state.md'));
  write(path.join(root, '_shared', 'state.yaml'), 'status: active\n');
  const r = run(src, target);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /removed 2 file\(s\): references\/old\.md, shared\/state\.md/);
  assert.deepEqual(Object.keys(snapshot(target)).sort(), ['SKILL.md', 'notes.txt', path.join('assets', 'keep.md'), path.join('shared', 'state.yaml')].sort());
  assert.equal(run(src, target).stdout.trim(), 'unchanged');
});

// Plan 003: model invocation follows maturity; a draft is reachable by its command only (OD-6).
test('transform disables model invocation for a draft or unlabelled playbook only', T, () => {
  assert.match(transformSkill(SKILL), /^disable-model-invocation: true$/m, 'no maturity: treated as draft');
  const draft = SKILL.replace('  eos-requires: ""', '  eos-maturity: "draft"\n  eos-requires: ""');
  assert.match(transformSkill(draft), /^disable-model-invocation: true$/m);
  for (const m of ['experimental', 'validated']) {
    const out = transformSkill(SKILL.replace('  eos-requires: ""', `  eos-maturity: "${m}"\n  eos-requires: ""`));
    assert.doesNotMatch(out, /disable-model-invocation/, `${m}: the description routes`);
    assert.match(out, /eos-source-sha256/);
  }
});

// Plan 003 (review finding 2): only experimental, validated and stable are invocable; any other maturity is a draft.
test('transform treats an unknown or misspelt maturity as draft', T, () => {
  const withMaturity = (m) => transformSkill(SKILL.replace('  eos-requires: ""', `  eos-maturity: "${m}"\n  eos-requires: ""`));
  assert.doesNotMatch(withMaturity('stable'), /disable-model-invocation/, 'stable: the description routes');
  for (const m of ['validatd', 'retired', 'beta']) assert.match(withMaturity(m), /^disable-model-invocation: true$/m, m);
});

// Plan 003 (review finding 1): pruning needs a SKILL.md that this script installed, and the target never lies in the source.
test('install prunes only a target whose SKILL.md carries eos-source-sha256', T, () => {
  const src = tmp(); const target = tmp();
  write(path.join(src, 'SKILL.md'), SKILL);
  write(path.join(target, 'references', 'mine.md'), 'owner\n');
  write(path.join(target, 'assets', 'keep.md'), 'owner\n');
  const fresh = run(src, target);
  assert.equal(fresh.status, 0, fresh.stderr);
  assert.doesNotMatch(fresh.stdout, /removed/);
  assert.ok(fs.existsSync(path.join(target, 'references', 'mine.md')), 'no SKILL.md before: nothing pruned');
  const other = tmp();
  write(path.join(other, 'SKILL.md'), '---\nname: hand-made\n---\n');
  write(path.join(other, 'assets', 'mine.md'), 'owner\n');
  assert.equal(run(src, other).status, 0);
  assert.ok(fs.existsSync(path.join(other, 'assets', 'mine.md')), 'a SKILL.md without the hash: nothing pruned');
  const r = run(src, target);
  assert.match(r.stdout, /removed 2 file\(s\): assets\/keep\.md, references\/mine\.md/, 'an installed SKILL.md: stale files pruned');
});

test('install refuses a target equal to the source or inside it', T, () => {
  const src = tmp();
  write(path.join(src, 'SKILL.md'), SKILL);
  write(path.join(src, 'assets', 'a.md'), 'a\n');
  for (const target of [src, path.join(src, 'assets', 'out')]) {
    const r = run(src, target);
    assert.equal(r.status, 1, target);
    assert.match(r.stderr, /target .*source/);
  }
  assert.equal(fs.readFileSync(path.join(src, 'SKILL.md'), 'utf8'), SKILL, 'the source is untouched');
  assert.ok(!fs.existsSync(path.join(src, 'assets', 'out')));
});

// Plan 003: drift between Core and the installed copies is visible in one command.
test('drift lists missing, changed and stale files of an installed playbook, and nothing after a reinstall', T, async () => {
  const { drift } = await import('./install-skill.mjs');
  const root = tmp(); const src = path.join(root, 'demo'); const target = tmp();
  write(path.join(src, 'SKILL.md'), SKILL);
  write(path.join(src, 'references', 'a.md'), 'a: `shared/run-contract.md`\n');
  write(path.join(root, '_shared', 'run-contract.md'), 'c1\n');
  assert.deepEqual(drift(src, target).missing, ['SKILL.md', 'references/a.md', 'shared/run-contract.md'], 'nothing installed yet');
  run(src, target);
  assert.deepEqual(drift(src, target), { missing: [], changed: [], stale: [] });
  write(path.join(root, '_shared', 'run-contract.md'), 'c2\n');
  write(path.join(target, 'shared', 'state.md'), 'old\n');
  assert.deepEqual(drift(src, target), { missing: [], changed: ['shared/run-contract.md'], stale: ['shared/state.md'] });
  const r = spawnSync(process.execPath, [SCRIPT, '--check', '--src', src, '--target', target], { encoding: 'utf8' });
  assert.equal(r.status, 1, 'check exits 1 on drift');
  assert.match(r.stdout, /changed: shared\/run-contract\.md/);
  run(src, target);
  assert.equal(spawnSync(process.execPath, [SCRIPT, '--check', '--src', src, '--target', target], { encoding: 'utf8' }).status, 0);
});
