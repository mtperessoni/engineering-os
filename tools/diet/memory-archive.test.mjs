// Offline tests for the memory archive (slice 0.7). Synthetic notes in a temp folder; gitleaks is replaced by a fake scanner.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { archiveProject, isPerTicket, ticketTokens, isActive, redactText, trimIndex, redactFindings } from './memory-archive.mjs';

const T = { timeout: 15000 };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-diet-mem-'));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const DAY = 86400000;

test('per-ticket means a project note with a 3-5 digit token that is not a year', T, () => {
  assert.deepEqual(ticketTokens('project_pr_5808_review.md'), ['5808']);
  assert.deepEqual(ticketTokens('project_013_runaway.md'), ['013']);
  assert.ok(isPerTicket('project_x_5481_y.md'));
  assert.ok(!isPerTicket('project_node_oct_2026_security_pin.md'));
  assert.ok(!isPerTicket('project_openai_spend_audit_2026_10_16.md'));
  assert.ok(!isPerTicket('feedback_x_5808.md'), 'feedback and reference notes are never per-ticket');
});

test('active: recent edit or a ticket token with an open worktree', T, () => {
  const now = Date.UTC(2026, 10, 6);
  assert.ok(isActive({ name: 'project_x_5808.md', mtimeMs: now - 3 * DAY }, { now }));
  assert.ok(!isActive({ name: 'project_x_5808.md', mtimeMs: now - 40 * DAY }, { now }));
  assert.ok(isActive({ name: 'project_x_5808.md', mtimeMs: now - 40 * DAY }, { now, activeTokens: new Set(['5808']) }));
});

test('redaction: keyword values, URL credentials and bearer tokens go; env-var names, placeholders and prose stay', T, () => {
  const src = [
    'login: the QA password is `Qa-pass-2026x` for the account',
    'password: Hunter2abc9',
    'QA_PASS = $env:QA_PASS and password: <your password>',
    'token: process.env.TOKEN, tokens: 5',
    'clone https://user:S3cretPw9@host.example/repo.git',
    'Authorization: Bearer abcdefghijklmnopqrstuvwxyz0123',
    'Never write the values into a repo; password handling is in the vault.',
  ].join('\n');
  const r = redactText(src);
  assert.ok(!/Qa-pass-2026x|Hunter2abc9|S3cretPw9|abcdefghijklmnopqrstuvwxyz0123/.test(r.text));
  for (const keep of ['QA_PASS = $env:QA_PASS', '<your password>', 'process.env.TOKEN', 'tokens: 5', 'Never write the values into a repo']) assert.ok(r.text.includes(keep), keep);
  assert.equal(r.count, 4);
});

test('trimIndex drops lines of archived notes and the headings they leave empty, keeps the rest', T, () => {
  const idx = '# Memory\n\n## Feedback\n- [A](feedback_a.md) — keep\n\n## Tickets\n- [T1](project_t_5001.md) — gone\n- [T2](project_t_5002.md) — gone\n\n## Project\nprose line without a link\n- [T3](project_t_5003.md) — kept (active)\n';
  const t = trimIndex(idx, new Set(['project_t_5001.md', 'project_t_5002.md']));
  assert.ok(!t.includes('Tickets') && !t.includes('5001') && !t.includes('5002'));
  assert.ok(t.includes('feedback_a.md') && t.includes('prose line') && t.includes('project_t_5003.md'));
});

test('archive copies, never moves: sources stay byte-identical, copies are redacted, credential sources are listed without values', T, () => {
  const mem = path.join(tmp, 'harness', 'memory'); const vault = path.join(tmp, 'vault'); fs.mkdirSync(mem, { recursive: true });
  const now = Date.UTC(2026, 10, 6);
  const note = (n, body, ageDays) => { const p = path.join(mem, n); fs.writeFileSync(p, body); const t = new Date(now - ageDays * DAY); fs.utimesSync(p, t, t); return p; };
  const old = note('project_t_5001_old.md', 'diagnosis\npassword: Hunter2abc9\n', 60);
  note('project_t_5002_recent.md', 'recent work\n', 2);
  note('project_conventions_toast.md', 'a convention, not a ticket\n', 60);
  note('feedback_x.md', 'rule\n', 60);
  fs.writeFileSync(path.join(mem, 'MEMORY.md'), '# Index\n\n## Feedback\n- [x](feedback_x.md) — rule\n\n## Tickets\n- [old](project_t_5001_old.md) — old\n- [new](project_t_5002_recent.md) — recent\n- [conv](project_conventions_toast.md) — conv\n');
  const before = fs.readFileSync(old);
  const memBefore = fs.readdirSync(mem).sort();
  let scans = 0;
  const fakeScan = (dir) => { if (!dir.includes('archive')) return [{ file: path.join(dir, 'feedback_x.md'), line: 1, secret: 'rule' }]; scans++; return scans === 1 ? [{ file: path.join(dir, 'project_t_5001_old.md'), line: 1, secret: 'diagnosis' }] : []; };
  const r = archiveProject({ id: 'a', memoryDir: mem, vault, now, scan: fakeScan });
  assert.deepEqual(fs.readdirSync(mem).sort(), memBefore, 'no source added or removed');
  assert.ok(fs.readFileSync(old).equals(before), 'source untouched');
  const copy = fs.readFileSync(path.join(vault, 'projects', 'a', 'archive', 'memory', 'project_t_5001_old.md'), 'utf8');
  assert.ok(!copy.includes('Hunter2abc9') && copy.includes('[REDACTED]'));
  assert.ok(!fs.existsSync(path.join(vault, 'projects', 'a', 'archive', 'memory', 'project_t_5002_recent.md')), 'active note is not archived');
  assert.ok(!fs.existsSync(path.join(vault, 'projects', 'a', 'archive', 'memory', 'feedback_x.md')));
  assert.equal(r.summary.archived, 1); assert.equal(r.summary.keptActive, 1); assert.equal(r.summary.otherProjectNotes, 1);
  assert.ok(r.clean && r.summary.gitleaksPasses === 2);
  const list = fs.readFileSync(path.join(vault, 'projects', 'a', 'archive', 'memory', 'CREDENTIALS-SOURCES.md'), 'utf8');
  assert.ok(list.includes('project_t_5001_old.md') && !list.includes('Hunter2abc9'));
  assert.ok(list.includes('feedback_x.md') && list.includes('not archived'), 'a non-archived source that a scanner flags is listed too');
  assert.equal(r.summary.sourcesWithCredential, 2);
  const prop = fs.readFileSync(path.join(vault, 'projects', 'a', 'archive', 'memory', 'MEMORY.proposed.md'), 'utf8');
  assert.ok(!prop.includes('5001_old') && prop.includes('5002_recent') && prop.includes('feedback_x.md'));
  assert.equal(fs.readFileSync(path.join(mem, 'MEMORY.md'), 'utf8').includes('5001_old'), true, 'the real index is unchanged');
});

test('a scan that stays dirty after three passes is not accepted', T, () => {
  const mem = path.join(tmp, 'h2', 'memory'); const vault = path.join(tmp, 'v2'); fs.mkdirSync(mem, { recursive: true });
  fs.writeFileSync(path.join(mem, 'project_t_6001_x.md'), 'text'); const t = new Date(Date.UTC(2026, 0, 1)); fs.utimesSync(path.join(mem, 'project_t_6001_x.md'), t, t);
  const r = archiveProject({ id: 'b', memoryDir: mem, vault, now: Date.UTC(2026, 10, 6), scan: (d) => (d.includes('archive') ? [{ file: path.join(d, 'project_t_6001_x.md'), line: 1, secret: 'nomatch' }] : []) });
  assert.equal(r.clean, false); assert.equal(r.summary.gitleaksClean, false);
});

test('redactFindings replaces a finding secret in its file', T, () => {
  const f = path.join(tmp, 'f.md'); fs.writeFileSync(f, 'key AbC123xyz here'); redactFindings([{ file: f, secret: 'AbC123xyz' }]);
  assert.equal(fs.readFileSync(f, 'utf8'), 'key [REDACTED] here');
});
