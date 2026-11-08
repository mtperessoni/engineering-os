// The playbooks board: cards, estimate against real, where the context goes, one playbook's phases. Pure markup, offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../state.js';
import { playbooksBoard } from './playbooks.js';

const T = { timeout: 5000 };
const EVIL = '<img src=x onerror=alert(1)>';
const art = (work, references = 0, contract = 0, skill = 0, records = 0) => ({
  work: { reads: 9, tokens_est: work, reread_est: work }, references: { reads: 2, tokens_est: references, reread_est: references },
  contract: { reads: 1, tokens_est: contract, reread_est: contract }, skill: { reads: 1, tokens_est: skill, reread_est: skill }, records: { reads: 3, tokens_est: records, reread_est: records },
});
const aRun = (o = {}) => ({ id: 'a/OPV-1/bug-resolution-r1', project: 'a', subject: 'OPV-1', folder: 'bug-resolution-r1', status: 'active', started: '2026-11-07T12:00:00Z', estimate_min: 75, elapsed_min: 940, stop_at_min: 126, active_min: 180, new: 2800000, reread: 91000000, calls: 900, reviews: 3, evidence: 46, files_count: 101, disk_bytes: 29300000, over: 'stop', ...o });
const bug = {
  name: 'bug-resolution', runs_count: 2, by_status: { active: 1, done: 1 }, new: 4000000, reread: 120000000, calls: 1200, active_min: 300, elapsed_median: 500, active_median: 150,
  over_estimate: 1, over_stop: 1, review_rounds: 4, disk_bytes: 53000000,
  phases: [{ key: 'P1', title: 'Map', new: 1000000, reread: 30000000, calls: 300, active_min: 60 }, { key: 'P5', title: 'Fix', new: 3000000, reread: 90000000, calls: 900, active_min: 240 }],
  artifacts: art(760, 130, 10, 10, 90), recording: { calls: 120, reread: 30000000 }, weight: { skill_tokens: 2700, files_tokens: 25000, files: 23, declares_reads: true },
  runs: [aRun(), aRun({ id: 'a/OPV-2/bug-resolution-r1', subject: 'OPV-2', status: 'done', elapsed_min: 60, estimate_min: 60, active_min: 58, over: null })],
};
const tester = { ...bug, name: 'ticket-tester', runs_count: 1, by_status: { done: 1 }, over_estimate: 0, over_stop: 0, artifacts: art(0), recording: { calls: 0, reread: 0 }, weight: { skill_tokens: 6000, files_tokens: 19000, files: 10, declares_reads: false }, runs: [aRun({ id: 'a/OPV-3/ticket-tester-r1', folder: 'ticket-tester-r1', subject: 'OPV-3', over: 'estimate', status: 'done' })] };
const DATA = { playbooks: [bug, tester], files: [{ file: '_shared/run-contract.md', cls: 'contract', reads: 8, tokens_est: 7000, reread_est: 18000000 }], never_run: [{ name: 'doc-audit', skill_tokens: 4600, files_tokens: 9000, files: 5, declares_reads: false }], outside: { new: 1000 }, coverage: { runs: 3, sessions: 8, read: 7, missing: 1 } };

S.snap = { projects: [{ id: 'a', name: 'client-app' }], subjects: [], sessions: [], runs: [] };
const page = (data = DATA, playbook) => String(playbooksBoard(data, playbook));
const text = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('one card per playbook links to its own view and says tokens, time and limits', T, () => {
  const h = page();
  assert.equal((h.match(/class="pbcard[ "]/g) ?? []).length, 2);
  assert.match(h, /href="#\/runs\/bug-resolution"/);
  const t = text(h);
  assert.match(t, /4\.0M new tokens/);
  assert.match(t, /120M re-read/);
  assert.match(t, /2 runs/);
  assert.match(t, /1 past its stop limit/);
  assert.match(t, /Most of it in Fix: 75 %/, 'the heaviest phase, in words');
  assert.match(h, /class="pbcard bad"/, 'a run past its stop limit marks the card');
});

test('each run shows real time against its estimate, with what was active and its limit', T, () => {
  const h = page();
  const row = /<div class="pbrun bad"[\s\S]*?(?=<div class="pbrun[ "]|<\/section>)/.exec(h)?.[0] ?? '';
  assert.ok(row, 'a run past its limit is marked');
  assert.match(row, /href="#\/r\/a%2FOPV-1%2Fbug-resolution-r1"/);
  assert.match(row, /class="pbrun-clock"/);
  assert.match(row, /class="pbrun-active"/);
  assert.match(row, /class="pbrun-tick est"/);
  assert.match(row, /class="pbrun-tick stop"/);
  assert.match(text(row), /15 h 40/);
  assert.match(text(row), /3 h 00 active/);
  assert.match(h, /aria-label="[^"]*15 h 40 on the clock[^"]*estimate 1 h 15[^"]*"/);
});

test('a run with no estimate draws no tick and never divides by nothing', T, () => {
  const none = { ...bug, runs: [aRun({ estimate_min: null, stop_at_min: null, elapsed_min: null, active_min: 0, over: null })] };
  const h = page({ ...DATA, playbooks: [none] });
  assert.doesNotMatch(h, /pbrun-tick/);
  assert.doesNotMatch(h, /NaN|Infinity|undefined/);
});

test('where the context goes: the share of playbook files, per playbook, in words and bars', T, () => {
  const h = page();
  const t = text(h);
  assert.match(t, /15 % playbook files/, 'references 13 + contract 1 + skill 1');
  assert.match(t, /9 % run records/);
  assert.match(h, /aria-label="Bug fix: [^"]*76 % the work itself/, 'under the name the page gives it');
  assert.match(t, /No file read recorded/, 'a playbook whose transcripts are gone says so, no 0 % bar');
});

test('the heaviest files, what only records, a heavy skill and the playbooks that never ran', T, () => {
  const t = text(page());
  assert.match(t, /_shared\/run-contract\.md/);
  assert.match(t, /18\.0M/);
  assert.match(t, /120 calls only record/);
  assert.match(t, /no read table/, 'a skill that loads everything at once');
  assert.match(t, /Doc audit|doc-audit/);
  assert.match(t, /No run recorded/);
});

test('review 1: one playbook lists its own heaviest files, not what is left of the overall top ten', T, () => {
  const own = { file: 'bug-resolution/SKILL.md', cls: 'skill', reads: 1, tokens_est: 2700, reread_est: 900000 };
  const data = { ...DATA, playbooks: [{ ...bug, files: [own] }, tester], files: [{ file: 'ticket-tester/SKILL.md', cls: 'skill', reads: 8, tokens_est: 6000, reread_est: 22000000 }] };
  const h = String(playbooksBoard(data, 'bug-resolution'));
  assert.match(h, /bug-resolution\/SKILL\.md/);
  assert.doesNotMatch(h, /ticket-tester\/SKILL\.md/);
});

test('review 1: a run with no transcript says so, instead of "under a minute active"', T, () => {
  const data = { ...DATA, playbooks: [{ ...bug, runs: [aRun({ active_min: null })] }] };
  const t1 = String(playbooksBoard(data)).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  assert.doesNotMatch(t1, /under a minute active|null|NaN/);
});

test('the page says why a run here differs from the same run in the lists', T, () => {
  const t = String(playbooksBoard(DATA)).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  assert.match(t, /each message counts once/i);
  assert.match(t, /the lists count a session whole on every run it touched/i);
});

test('one playbook shows its phases and leaves the others out', T, () => {
  const h = page(DATA, 'bug-resolution');
  assert.equal((h.match(/class="pbcard[ "]/g) ?? []).length, 1);
  assert.match(text(h), /Tokens by phase/);
  assert.match(text(h), /Active time by phase/);
  assert.match(text(h), /Fix/);
  assert.doesNotMatch(h, /ticket-tester/);
  assert.doesNotMatch(text(h), /No run recorded/);
});

test('an unknown playbook, an empty answer and a failed read each say so, without a chart', T, () => {
  assert.match(text(page(DATA, 'nope')), /No usage recorded for nope/);
  assert.equal(page({ ...DATA, playbooks: [], never_run: [] }), '');
  assert.match(text(page({ error: 'The cockpit server is older than this page' })), /older than this page/);
});

test('what is left out is said: sessions without a transcript and tokens out of every run', T, () => {
  const t = text(page());
  assert.match(t, /1 of 8 linked sessions has no transcript/);
  assert.match(t, /1\.0k new tokens? .*outside/);
});

test('names from disk are escaped', T, () => {
  const h = page({ ...DATA, playbooks: [{ ...bug, name: EVIL, phases: [{ key: 'P', title: EVIL, new: 1, reread: 1, calls: 1, active_min: 1 }], runs: [aRun({ subject: EVIL, id: EVIL })] }], files: [{ file: EVIL, cls: 'skill', reads: 1, tokens_est: 1, reread_est: 1 }], never_run: [{ name: EVIL, files_tokens: 1, skill_tokens: 1, files: 1, declares_reads: true }] });
  assert.doesNotMatch(h, /<img/);
});
