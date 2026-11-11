// The ticket page opens on what happened, where it stands, what ran and what is left; everything on one time axis is a click
// away; one square per criterion; no empty block. Offline, over the fixture snapshot.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { toYaml } from '../../../../run-log/log.mjs';
import { NOW, digest, fixture, iso, ledger, state } from '../../../test/fixture.mjs';
import { buildSnapshot } from '../../../model.mjs';
import { lite } from '../../../serve.mjs';
import { redirectOf, route } from '../routes.js';
import { S } from '../state.js';

const T = { timeout: 20000 };
const f = fixture();
const EVIL = '<img src=x onerror=alert(1)>';
const remote = (number, o = {}) => toYaml({ synced: iso(5), source: 'bitbucket', prs: [{ repo: 'acme/fe', number, title: `PR title ${EVIL}`, url: 'https://example.invalid/pr/1', state: 'open', ci: 'green', review: 'changes_requested', branch: 'x', created: iso(3000), updated: iso(2000), merged: null, closed: null, ...o }] });
const closedRun = (key, report, matrix) => ({
  [`projects/a/tickets/${key}/runs/ticket-tester-r1/state.yaml`]: state({ playbook: 'ticket-tester', subject: key, status: 'done', next: 'END', started: iso(800), updated: iso(200), progress: 'done' }),
  [`projects/a/tickets/${key}/runs/ticket-tester-r1/ledger.jsonl`]: ledger([{ ts: iso(800), kind: 'step', step: 'S0.1', result: 'started' }]),
  [`projects/a/tickets/${key}/runs/ticket-tester-r1/report.md`]: report,
  ...(matrix ? { [`projects/a/tickets/${key}/runs/ticket-tester-r1/verification/ac-matrix.md`]: matrix } : {}),
});
const files = {
  'projects/a/tickets/ABC-50/remote.yaml': remote(5879),
  'projects/a/tickets/ABC-50/logs/notes.yaml': [
    `- {ts: "${iso(900)}", result: partial, title: "First test", did: "Found F1", left: "Fix F1"}`,
    `- {ts: "${iso(100)}", result: ok, title: "Re-test", did: "Fixed F1 and proved it ${EVIL}", left: "Push both branches; 5 Low findings; commit the specs"}`,
  ].join('\n') + '\n',
  'projects/a/tickets/ABC-50/runs/ticket-tester-r1/state.yaml': state({ playbook: 'ticket-tester', subject: 'ABC-50', status: 'done', next: 'END', started: iso(800), updated: iso(200), progress: 'done' }),
  'projects/a/tickets/ABC-50/runs/ticket-tester-r1/ledger.jsonl': ledger([{ ts: iso(800), kind: 'step', step: 'S0.1', result: 'started' }]),
  'projects/a/tickets/ABC-50/runs/ticket-tester-r1/report.md': '# Report\n\n## Outcome\ndone. Verdict PASS WITH NOTES after one fix round. (confirmed, E-1)\n\n## Facts\n- Findings: F1 fixed; open: 5 Low. (confirmed, E-2)\n',
  'projects/a/tickets/ABC-50/runs/ticket-tester-r1/verification/ac-matrix.md': `| ID | Kind | Expected | Status |\n|---|---|---|---|\n| AC-1.1 | ticket | One ${EVIL} | confirmed |\n| AC-1.2 | ticket | Two | confirmed |\n| AC-2.1 | ticket | Three | probable: by interception |\n| AC-2.2 | derived | Four | confirmed |\n`,
  // A note that says nothing is left.
  'projects/a/tickets/ABC-52/logs/notes.yaml': `- {ts: "${iso(100)}", result: partial, title: "Slice", left: "none"}\n`,
  // A report's open items, answered by a newer note that leaves nothing.
  ...closedRun('ABC-53', '# Report\n\n## Outcome\npartial. Stopped.\n\n## Not done\n- Old item one\n- Old item two\n'),
  'projects/a/tickets/ABC-53/logs/notes.yaml': `- {ts: "${iso(50)}", result: ok, title: "Closed it"}\n`,
  // A status nobody counts, and a matrix in a shape nobody can.
  ...closedRun('ABC-54', '# Report\n\n## Outcome\ndone.\n', '| ID | Expected | Status |\n|---|---|---|\n| AC-1 | One | passed |\n| AC-2 | Two | passed |\n'),
  ...closedRun('ABC-55', '# Report\n\n## Outcome\ndone.\n', '| Criterion | Method | Result | Output file | HEAD |\n|---|---|---|---|---|\n| One | unit | ok | a.txt | abc |\n'),
  // Only a mention: Pending on the board, so Pending on its page.
  'projects/a/tickets/ABC-56/logs/2026-11-06-eeeeeeee.yaml': toYaml({ v: 2, session: 'eeeeeeee-0000-0000-0000-000000000056', project: 'a', subject: 'ABC-56', subject_from: 'ticket', title: 'Other work', started: iso(700), ended: iso(650), tokens: 100, tokens_agents: 0, branches: ['main'], commits: [], refs: { keys: [{ key: 'ABC-56', confirmed: false, weight: 1 }], prs: [], plans: [] } }),
  // No note, run, matrix or PR: only a session's commits.
  'projects/a/tickets/ABC-51/logs/2026-11-06-ffffffff.yaml': digest({ session: 'ffffffff-0000-0000-0000-000000000051', subject: 'ABC-51', started: iso(700), ended: iso(650), commits: [{ sha: 'abc1234', branch: 'fix/y', ts: iso(660), subject: 'Add the thing' }] }),
};
for (const [rel, text] of Object.entries(files)) {
  const file = path.join(f.vault, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}
const full = buildSnapshot(f.opts);
const { generated, ...rest } = lite(full);
const P = { version: 'v1', generated, ...rest, error: null };
globalThis.fetch = async (url) => {
  const u = new URL(url, 'http://127.0.0.1');
  const body = u.pathname === '/api/run' ? (({ dir, ...r }) => r)(full.runs.find((x) => x.id === u.searchParams.get('id'))) : null;
  return { ok: Boolean(body), status: body ? 200 : 404, json: async () => body ?? { error: 'none' } };
};
const realNow = Date.now;
const at = async (hash, o = {}) => {
  Object.assign(S, { snap: P, version: 'v1', details: false, page: {}, show: new Set(), q: '', adhoc: false, older: false, group: 'flow', project: 'all', repo: 'all', resolved: new Map(), recent: false, ...o });
  Date.now = () => NOW;
  try { return String(await route(hash)); } finally { Date.now = realNow; }
};
const tile = (page, name) => page.split('class="ov-col').find((p) => p.includes(`class="ov-k">${name}<`)) ?? assert.fail(`no tile ${name}`);
const tags = (page) => Object.fromEntries([...page.split('class="dtags"')[1].split('</div>')[0].matchAll(/class="dtag ([a-z ]+)" data-tag="([a-z]+)"/g)].map((m) => [m[2], m[1]]));
const stations = (page) => Object.fromEntries([...page.split('class="dtrack"')[1].split('</ol>')[0].matchAll(/<li class="dst ([a-z]+)[^"]*"><button class="dst-b" data-station="[^"|]+\|([a-z]+)"/g)].map((m) => [m[2], m[1]]));

test('the pipeline comes first, then what it did, what ran, pending and next', T, async () => {
  const page = await at('#/t/a/ABC-50');
  assert.ok(page.indexOf('class="dtrack"') < page.indexOf('class="ov-grid"'), 'the track above the columns');
  const order = ['Done so far', 'What ran', 'Pending and next'].map((n) => page.indexOf(`class="ov-k">${n}`));
  assert.ok(order.every((x) => x > 0));
  assert.deepEqual([...order].sort((a, b) => a - b), order);
  assert.ok(order[2] < page.indexOf('class="move'), 'above your move and the story');
  assert.doesNotMatch(page, /class="ov-k">What happened</, 'the event list is gone: a station opens its own');
  assert.match(tile(page, 'Done so far'), /<b>2 of 3<\/b> ticket criteria confirmed/);
  assert.match(tile(page, 'Done so far'), /1 probable/);
  assert.match(tile(page, 'Done so far'), /Fixed F1 and proved it/);
  assert.match(tile(page, 'What ran'), /Ticket test r1/);
  const pending = tile(page, 'Pending and next');
  for (const item of ['Push both branches', '5 Low findings', 'commit the specs', 'changes requested on PR #5879']) assert.match(pending, new RegExp(item));
  assert.match(pending, /class="ov-src"/, 'it names where that comes from');
});

test('the track: changes requested on the PR send the ticket back to Build, with an arc and the station failed', T, async () => {
  const page = await at('#/t/a/ABC-50');
  const st = stations(page);
  assert.deepEqual(Object.keys(st), ['understand', 'plan', 'build', 'review', 'test', 'pr', 'done']);
  assert.equal(st.pr, 'failed');
  assert.equal(st.build, 'wait', 'back at Build, and the answer is yours');
  assert.match(page, /class="darc open"/);
  assert.match(page, /↺ the PR sent it back ×1 · open/);
  const track = page.split('class="dtrack"')[1];
  assert.match(track, /Waits for you: answer the review at <b>Build<\/b>/);
  assert.doesNotMatch(track, /class="dst-drawer"/, 'no station open until a click');
  const opened = await at('#/t/a/ABC-50', { station: 'a/ABC-50|pr' });
  assert.match(opened.split('class="dst-drawer"')[1], /Changes requested on #5879 · back to Build/);
});

test('the head says its type and the three tags: where it is, who holds it, how often it went back', T, async () => {
  const page = await at('#/t/a/ABC-50');
  const head = page.split('class="tk-tabs"')[0];
  assert.match(head, /class="wtype unknown"[^>]*>Type not recorded</, 'nothing says bug or feature: it says so');
  const t = tags(head);
  assert.deepEqual(Object.keys(t), ['station', 'holder', 'returns']);
  assert.equal(t.holder, 'wait');
  assert.equal(t.returns, 'rw open');
  assert.ok(head.indexOf('</h1>') < head.indexOf('class="dtags"'), 'under the title');
  assert.doesNotMatch(head, /class="stags"/, 'no status row');
  assert.doesNotMatch(head, /class="pill tk-state/, 'one answer for its state: the tags, no second pill');
});

test('the tabs: Overview, Chat, Timeline, Pull request, Cost and effort; each opens its own address (plan 041: no Criteria tab)', T, async () => {
  const page = await at('#/t/a/ABC-50');
  const tabs = [...page.split('aria-label="Ticket views"')[1].split('</nav>')[0].matchAll(/href="#\/([a-z]+)\/[^"]+"[^>]*>([^<]+)</g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(tabs, [['t', 'Overview'], ['ch', 'Chat'], ['tl', 'Timeline'], ['pr', 'Pull request'], ['c', 'Cost and effort']]);
  assert.doesNotMatch(page, /class="prs"/, 'the PR history has its own tab');
  assert.doesNotMatch(page, /class="card tk-story/, 'the story is on Timeline');
  assert.match(await at('#/pr/a/ABC-50'), /class="prs"/);
  assert.match(page, /class="acgrid"/, 'the criteria are on the Overview');
  assert.equal(redirectOf('#/ac/a/ABC-50'), '#/t/a/ABC-50', 'the old Criteria address opens the Overview');
  assert.match(await at('#/ch/a/ABC-50'), /class="lv-page has-convo tk-chat"|No session worked on this ticket yet/, 'Chat has its own address');
  assert.match(await at('#/pr/a/ABC-50'), /href="#\/pr\/[^"]+"[^>]*aria-current="page"[^>]*>Pull request</);
});

test('Timeline: a row per station on one clock, each event a dot, each return an arrow down to Build', T, async () => {
  const page = await at('#/tl/a/ABC-50');
  const svg = page.split('<svg class="dtl"')[1]?.split('</svg>')[0] ?? assert.fail('no station timeline');
  const rows = [...svg.matchAll(/class="dtl-name(?: at)?"[^>]*>([^<]+)</g)].map((m) => m[1]);
  assert.deepEqual(rows, ['Understand', 'Plan', 'Build', 'Review', 'Test', 'Pull request', 'Done']);
  assert.match(svg, /class="dtl-back"/, 'changes requested on the PR: an arrow back to Build');
  assert.match(svg, /class="dtl-now [a-z]+"/, 'where it is now, up to now');
  assert.match(page, /class="card tk-story/, 'the story is here');
});

test('a station only a session suggests says probable in words', T, async () => {
  const page = await at('#/t/a/ABC-51');
  const probable = [...page.split('class="dtrack"')[1].split('</ol>')[0].matchAll(/<li class="dst [a-z]+ prob[^"]*">.*?<\/li>/g)];
  assert.ok(probable.length, 'the fixture has a probable station');
  for (const [li] of probable) assert.match(li, /· probable</);
});

test('the pull request\'s history: its events on one axis and in a list, newest first, each from where it was recorded', T, async () => {
  const page = await at('#/pr/a/ABC-50');
  const prs = page.split('class="prs"')[1].split('</article>')[0];
  assert.match(prs, /#5879/);
  assert.match(prs, /changes requested/);
  for (const lane of ['Code host', 'Runs', 'Reviews and notes']) assert.match(prs, new RegExp(`class="prs-name">${lane}<`));
  assert.doesNotMatch(prs, /class="prs-name">Commits</, 'no commit, no lane');
  assert.match(prs, /data-jump="run-a\/ABC-50\/ticket-tester-r1"/, 'a run jumps to its row');
  assert.match(prs, /arrive with the next PR sync/, 'no history read yet: it says so');
  const feed = prs.split('class="prs-feed"')[1];
  assert.ok(feed.indexOf('Re-test') < feed.indexOf('First test'), 'newest first');
  assert.ok(!prs.includes('<img src=x'));
  assert.doesNotMatch(await at('#/pr/a/ABC-51'), /class="prs"/, 'no pull request, no card');
});

test('everything on one time axis: one lane per kind of event, and only the lanes with data', T, async () => {
  assert.doesNotMatch(await at('#/tl/a/ABC-50'), /<svg class="lanes"/, 'one click away');
  const page = await at('#/tl/a/ABC-50', { show: new Set(['story-axis']) });
  assert.match(page, /<svg class="lanes"/);
  for (const lane of ['Flow', 'Test runs', 'Pull request', 'Notes']) assert.match(page, new RegExp(`lane-l[^>]*>${lane}<`));
  assert.match(page, /#5879/);
  assert.doesNotMatch(page, /lane-l[^>]*>Commits</, 'no commit, no lane');
});

test('one square per criterion, by group, with a legend; store text never becomes markup', T, async () => {
  const page = await at('#/ac/a/ABC-50');
  const squares = page.split('class="acgrid"')[1].split('class="aclegend"')[0];
  assert.equal((squares.match(/class="ac-sq /g) ?? []).length, 4);
  assert.match(squares, /AC-1/);
  assert.match(squares, /AC-2/);
  assert.match(page, /ac-sq confirmed derived/);
  assert.ok(!page.includes('<img src=x'));
});

test('the report\'s own words on findings show; a card shows its criteria bar', T, async () => {
  const page = await at('#/ac/a/ABC-50');
  assert.match(page, /F1 fixed; open: 5 Low/);
  assert.match(await at('#/p/a'), /2\/3 criteria/);
});

test('a task with commits only draws no empty block, and says "not recorded" where nothing was', T, async () => {
  const page = await at('#/t/a/ABC-51');
  const criteria = await at('#/ac/a/ABC-51');
  assert.doesNotMatch(criteria, /class="acgrid"/);
  assert.doesNotMatch(criteria, /Findings/);
  assert.match(tile(page, 'Done so far'), /not recorded/i);
  assert.match(tile(page, 'Done so far'), /Add the thing/);
  assert.match(tile(page, 'Pending and next'), /not recorded/i);
});

test('a note that says nothing is left is no "1 thing left"', T, async () => {
  const pending = tile(await at('#/t/a/ABC-52'), 'Pending and next');
  assert.match(pending, /Nothing left/);
  assert.doesNotMatch(pending, /class="ov-count"/);
});

test('a report\'s open items do not outlive a newer note', T, async () => {
  const pending = tile(await at('#/t/a/ABC-53'), 'Pending and next');
  assert.doesNotMatch(pending, /Old item/);
});

test('a status nobody counts is named, never "none left open"', T, async () => {
  const asked = tile(await at('#/t/a/ABC-54'), 'Done so far');
  assert.match(asked, /<b>0 of 2<\/b> ticket criteria confirmed/);
  assert.match(asked, /2 with another status/);
  assert.doesNotMatch(asked, /None left open/);
});

test('a matrix this page cannot count points to the run report in plain words (plan 044), and does not read as no matrix', T, async () => {
  const asked = tile(await at('#/t/a/ABC-55'), 'Done so far');
  assert.match(asked, /acceptance criteria are in the run(&#39;|&#x27;|')s report/);
  assert.doesNotMatch(asked, /not recorded/);
});

test('a row that only mentions it is no work: its pipeline has not left Understand and nobody holds it', T, async () => {
  const head = (await at('#/t/a/ABC-56')).split('class="tk-tabs"')[0];
  assert.match(head, /data-tag="station"[^>]*><span class="dtag-i" aria-hidden="true">●<\/span>Understand/);
  assert.equal(tags(head).holder, 'idle');
});
