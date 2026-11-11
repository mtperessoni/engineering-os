// Offline tests for the derived term list and the term check (plan 0.0 D4-D7, F2, F17).
// Every fixture is synthetic and lives in a temporary folder.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { derive } from '../terms-derive.mjs';
import { loadTerms, FailClosed, findHits, maskTerms } from './terms.mjs';

const T = { timeout: 20000 };
const CHECK = path.resolve(import.meta.dirname, '../hooks/term-check.mjs');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-terms-')); made.push(d); return d; };
const write = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
const project = (id, extra = '') => `id: ${id}\nname: "Project ${id}"\nsensitivity: confidential\nconfidential_terms: [zorblat, zorblat-web, qx]\nremote: local-only\nrelated: []\nbindings:\n  tracker: { kind: jira, key: ZRB }\noverrides: {}\n${extra}`;

function vaultWith(projects) {
  const v = tmp();
  for (const [id, text] of Object.entries(projects)) write(path.join(v, 'projects', id, 'project.yaml'), text);
  return v;
}
function age(file, seconds) { const t = new Date(Date.now() - seconds * 1000); fs.utimesSync(file, t, t); }
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
function repo() {
  const r = tmp(); git(r, 'init', '-q'); git(r, 'config', 'user.email', 't@t'); git(r, 'config', 'user.name', 't'); return r;
}
const check = (repoDir, vault) => spawnSync(process.execPath, [CHECK, '--repo', repoDir, '--vault', vault], { encoding: 'utf8' });

test('derive writes term, key and selftest rows with project ids', T, () => {
  const v = vaultWith({ a: project('a') });
  const { rows } = derive({ vault: v });
  const kinds = rows.map((r) => `${r.id}/${r.kind}`).sort();
  assert.deepEqual(kinds, ['*/selftest', 'a/key', 'a/term', 'a/term', 'a/term']);
  const text = fs.readFileSync(path.join(v, 'local', 'terms.txt'), 'utf8');
  assert.ok(!text.includes('\r'));
  assert.match(text, /^a\tkey\tZRB$/m);
});

test('plan 045: a confidential project named after its client registers its id and the id\'s variable form as terms', T, () => {
  const v = vaultWith({ 'zorblat-web': project('zorblat-web'), engineering: project('engineering').replace('confidential\n', 'internal\n').replace('zorblat, zorblat-web, qx', '').replace('key: ZRB', 'key: ENG') });
  const rows = derive({ vault: v }).rows;
  const own = rows.filter((r) => r.id === 'zorblat-web' && r.kind === 'term').map((r) => r.value);
  assert.ok(own.includes('zorblat-web') && own.includes('zorblat_web'), own.join());
  assert.ok(!rows.some((r) => r.value === 'engineering'), 'an internal project\'s id is no term');
  // Found inside a variable name, where a short word would not be (LONG).
  const t = loadTerms(v);
  assert.ok(findHits('x.md', 'set ZORBLAT_WEB_JIRA_TOKEN first', t).length > 0);
});

test('derive fails closed: an id that is another project\'s term, a short id naming a term, restricted but allowed, missing file, parser error', T, () => {
  assert.throws(() => derive({ vault: vaultWith({ a: project('a'), zorblat: project('zorblat').replace('zorblat, zorblat-web, qx', 'other-client') }) }), /another project/);
  assert.throws(() => derive({ vault: vaultWith({ qx: project('qx') }) }), /at least 6/);
  // Review: an id inside another project's term, or another's term inside the id's variable form, is refused too;
  // a term both projects register (a shared org name) is no overlap.
  const other = (id, terms) => project(id).replace('zorblat, zorblat-web, qx', terms).replace('key: ZRB', 'key: OTH');
  assert.throws(() => derive({ vault: vaultWith({ 'acme-web': other('acme-web', 'acmeco'), b: other('b', 'acme-web-bff') }) }), /overlaps/);
  assert.throws(() => derive({ vault: vaultWith({ 'acme-web-store': other('acme-web-store', 'acmeco'), b: other('b', 'web_store') }) }), /overlaps/);
  assert.doesNotThrow(() => derive({ vault: vaultWith({ 'acme-web': other('acme-web', 'acme, acmeco'), b: other('b', 'acme') }) }));
  assert.throws(() => derive({ vault: vaultWith({ a: project('a').replace('confidential\n', 'restricted\n').replace('local-only', 'allowed') }) }), /restricted/);
  const v = vaultWith({ a: project('a') }); fs.mkdirSync(path.join(v, 'projects', 'b'));
  assert.throws(() => derive({ vault: v }), /project\.yaml/);
  assert.throws(() => derive({ vault: vaultWith({ a: project('a', 'x: &y 1\n') }) }), /anchors/);
});

test('derive skips the run log\'s _ buckets (no project.yaml) but still reads a _ folder that has one', T, () => {
  const v = vaultWith({ a: project('a') });
  fs.mkdirSync(path.join(v, 'projects', '_unregistered', 'tickets', 'plan-001', 'logs'), { recursive: true });
  fs.mkdirSync(path.join(v, 'projects', '_ambiguous'));
  assert.deepEqual(derive({ vault: v }).rows.map((r) => `${r.id}/${r.kind}`).sort(), ['*/selftest', 'a/key', 'a/term', 'a/term', 'a/term']);
  // A _ folder with a registry is read and validated like any project, never skipped (here its id is refused).
  write(path.join(v, 'projects', '_x', 'project.yaml'), project('_x'));
  assert.throws(() => derive({ vault: v }), /projects\/_x\/project\.yaml/);
});

test('load normalises CRLF and blank lines, and fails closed when missing, stale or without selftest', T, () => {
  const v = vaultWith({ a: project('a') });
  assert.throws(() => loadTerms(v), FailClosed);
  derive({ vault: v });
  const f = path.join(v, 'local', 'terms.txt');
  fs.writeFileSync(f, '\r\n' + fs.readFileSync(f, 'utf8').replace(/\n/g, '\r\n') + '\r\n\r\n');
  const t = loadTerms(v);
  assert.ok(t.selftest.length >= 12);
  assert.equal(t.rows.filter((r) => r.kind === 'term').length, 3);
  age(f, 60);
  assert.throws(() => loadTerms(v), /older than/);
  derive({ vault: v });
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').split('\n').filter((l) => !l.includes('selftest')).join('\n'));
  age(path.join(v, 'projects', 'a', 'project.yaml'), 120);
  assert.throws(() => loadTerms(v), /self-test/);
});

test('allowlist rows are path-scoped, and the selftest cannot be allowed', T, () => {
  const v = vaultWith({ a: project('a') }); derive({ vault: v });
  const t = loadTerms(v);
  const hits = findHits('docs/x.md', 'about Zorblat here', t);
  assert.equal(hits.length, 1);
  write(path.join(v, 'local', 'terms-allow.txt'), 'docs/x.md\tzorblat\n');
  assert.equal(findHits('docs/x.md', 'about Zorblat here', loadTerms(v)).length, 0);
  assert.equal(findHits('docs/y.md', 'about Zorblat here', loadTerms(v)).length, 1);
  write(path.join(v, 'local', 'terms-allow.txt'), `**\t${t.selftest}\n`);
  assert.throws(() => loadTerms(v), /self-test/);
});

test('word and substring passes; short terms match whole words only', T, () => {
  const v = vaultWith({ a: project('a') }); derive({ vault: v }); const t = loadTerms(v);
  assert.equal(findHits('f', 'the zorblat_web module', t).length, 1);
  assert.equal(findHits('f', 'ZorblatWeb', t).length, 1);
  assert.equal(findHits('f', 'see ZRB-12 now', t).length, 1);
  assert.equal(findHits('f', 'qx', t).length, 1);
  assert.equal(findHits('f', 'qxz and aqx', t).length, 0);
});

test('term check over a repository: rejects without printing the term, passes clean, rejects the selftest with a CRLF list', T, () => {
  const v = vaultWith({ a: project('a') }); derive({ vault: v });
  const r = repo();
  write(path.join(r, 'clean.md'), 'nothing to see\n'); git(r, 'add', '.');
  assert.equal(check(r, v).status, 0, check(r, v).stderr);
  write(path.join(r, 'leak.md'), 'line one\nwe use ZorblatWeb here\n'); git(r, 'add', '.');
  const res = check(r, v);
  assert.equal(res.status, 1);
  assert.match(res.stderr, /leak\.md:2: registered term$/m);
  assert.ok(!/zorblat/i.test(res.stderr + res.stdout), 'the term itself is never printed');
  git(r, 'rm', '-q', '--cached', 'leak.md');
  const f = path.join(v, 'local', 'terms.txt');
  const token = loadTerms(v).selftest;
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/\n/g, '\r\n') + '\r\n');
  write(path.join(r, 'probe.md'), `x ${token} y\n`); git(r, 'add', 'probe.md');
  const p = check(r, v);
  assert.equal(p.status, 1, p.stderr);
  assert.match(p.stderr, /selftest/);
});

test('plan 045 review: the message check reads # lines too (git -F keeps them); the mask hides overlapping values whole', T, () => {
  const v = vaultWith({ a: project('a').replace('zorblat, zorblat-web, qx', 'zorblat, blatcorp, qx') }); derive({ vault: v });
  const f = path.join(tmp(), 'msg.txt'); fs.writeFileSync(f, 'Ship the notes\n\n# zorblat rollout\n');
  const r = spawnSync(process.execPath, [CHECK, '--repo', repo(), '--vault', v, '--message', f], { encoding: 'utf8' });
  assert.equal(r.status, 1, r.stderr); assert.match(r.stderr, /commit message:3: registered term/); assert.ok(!/zorblat/i.test(r.stderr));
  fs.writeFileSync(f, 'Ship the notes\n# ------------------------ >8 ------------------------\ndiff: zorblat\n');
  const v2 = spawnSync(process.execPath, [CHECK, '--repo', repo(), '--vault', v, '--message', f], { encoding: 'utf8' });
  assert.equal(v2.status, 0, 'the diff below the scissors line never enters the commit');
  const t = loadTerms(v);
  assert.equal(maskTerms('docs/zorblatcorp-x.md', t), 'docs/***-x.md');
  assert.equal(maskTerms('aqx and qx', t), 'aqx and ***', 'a short value is masked only as a whole word');
});

test('term check leaves no temporary folder behind, also when it rejects', T, () => {
  const v = vaultWith({ a: project('a') }); derive({ vault: v });
  const r = repo(); write(path.join(r, 'leak.md'), 'zorblat\n'); git(r, 'add', '.');
  const own = tmp();
  const res = spawnSync(process.execPath, [CHECK, '--repo', r, '--vault', v], { encoding: 'utf8', env: { ...process.env, TEMP: own, TMP: own, TMPDIR: own } });
  assert.equal(res.status, 1, res.stderr);
  assert.deepEqual(fs.readdirSync(own), []);
});

test('term check fails closed without the list, and rejects a store-level Vault file with a key prefix', T, () => {
  const v = vaultWith({ a: project('a') });
  const r = repo(); write(path.join(r, 'a.md'), 'x\n'); git(r, 'add', '.');
  const miss = check(r, v);
  assert.equal(miss.status, 2);
  assert.match(miss.stderr, /terms-derive/);
  derive({ vault: v });
  git(v, 'init', '-q'); write(path.join(v, 'knowledge', 'note.md'), 'ticket ZRB-7 taught us\n'); git(v, 'add', 'knowledge');
  const res = check(v, v);
  assert.equal(res.status, 1);
  assert.match(res.stderr, /knowledge\/note\.md:1: registered key$/m);
});
