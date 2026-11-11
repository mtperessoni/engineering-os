// Plan 047 D6: the owner's link of a subject to a ticket, written into the subject's own folder. Offline.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { writeLinkMark } from './link-mark.mjs';
import { TASK_KEY } from './shared/tasks.mjs';
import { LINK_FILE, readLinkMark } from './sources/vault.mjs';

const T = { timeout: 5000 };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'link-mark-'));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const vault = path.join(tmp, 'v');
const dir = path.join(vault, 'projects', 'a', 'tickets', 'pr-fe-99');
fs.mkdirSync(dir, { recursive: true });
const NOW = new Date('2026-11-11T12:00:00Z');
const cache = () => ({ map: new Map(), parses: 0 });

test('a link is written into the subject\'s own folder and read back, its key in capitals', T, () => {
  assert.deepEqual(writeLinkMark({ vault, body: { project: 'a', subject: 'pr-fe-99', ticket: 'abc-12' }, now: NOW }), { ok: true });
  assert.deepEqual(readLinkMark(dir, cache()), { ticket: 'ABC-12', at: NOW.toISOString() });
  assert.deepEqual(writeLinkMark({ vault, body: { project: 'a', subject: 'pr-fe-99', ticket: 'plan-047' }, now: NOW }), { ok: true });
  assert.equal(readLinkMark(dir, cache()).ticket, 'plan-047', 'a plan keeps its own spelling');
});

test('clear removes the link; clearing none is fine', T, () => {
  assert.deepEqual(writeLinkMark({ vault, body: { project: 'a', subject: 'pr-fe-99', clear: true }, now: NOW }), { ok: true });
  assert.equal(fs.existsSync(path.join(dir, LINK_FILE)), false);
  assert.deepEqual(writeLinkMark({ vault, body: { project: 'a', subject: 'pr-fe-99', clear: true }, now: NOW }), { ok: true });
  assert.equal(readLinkMark(dir, cache()), null);
});

test('only a known subject folder and a ticket key: never a path made from the request, never a link to itself', T, () => {
  for (const body of [{ project: 'a', subject: '../../x', ticket: 'ABC-1' }, { project: '..', subject: 'pr-fe-99', ticket: 'ABC-1' }, { project: 'a', subject: 'NOPE-1', ticket: 'ABC-1' }]) {
    assert.equal(writeLinkMark({ vault, body, now: NOW }).code, 404, JSON.stringify(body));
  }
  for (const ticket of ['../x', 'ABC', 'ABC-1; rm', '', null, 'pr-fe-99']) {
    assert.equal(writeLinkMark({ vault, body: { project: 'a', subject: 'pr-fe-99', ticket }, now: NOW }).code, 400, String(ticket));
  }
  assert.deepEqual(fs.readdirSync(path.join(vault, 'projects', 'a', 'tickets')), ['pr-fe-99'], 'nothing created');
  fs.writeFileSync(path.join(dir, LINK_FILE), 'ticket: "../../etc"\n');
  assert.equal(readLinkMark(dir, cache()), null, 'a file with no key in it links nothing');
  fs.rmSync(path.join(dir, LINK_FILE));
});

test('plan 047 review: a ClickUp task with no custom id (CU-86c1abcde) is a ticket key too', T, () => {
  assert.deepEqual(writeLinkMark({ vault, body: { project: 'a', subject: 'pr-fe-99', ticket: 'CU-86c1abcde' }, now: NOW }), { ok: true });
  assert.equal(readLinkMark(dir, cache())?.ticket, 'CU-86C1ABCDE');
  fs.rmSync(path.join(dir, LINK_FILE));
  for (const word of ['cockpit-redesign', 'run-audit', 'pr-fe-99']) assert.ok(!TASK_KEY.test(word), word);
  // A ticket or a plan is its own task: it is never linked away (the board never offers it).
  for (const subject of ['ABC-7', 'plan-003']) {
    fs.mkdirSync(path.join(vault, 'projects', 'a', 'tickets', subject), { recursive: true });
    assert.equal(writeLinkMark({ vault, body: { project: 'a', subject, ticket: 'ABC-1' }, now: NOW }).code, 400, subject);
    fs.rmSync(path.join(vault, 'projects', 'a', 'tickets', subject), { recursive: true });
  }
});
