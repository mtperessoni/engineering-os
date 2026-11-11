// Plan 043 slice 3: whose work each card is, on the Work board. Offline, over the fixture snapshot plus a Jira project
// whose sync cited someone else's ticket, a review folder of someone else's PR, and a project bound to its plans.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { toYaml } from '../../../../run-log/log.mjs';
import { NOW, fixture, iso } from '../../../test/fixture.mjs';
import { buildSnapshot } from '../../../model.mjs';
import { lite } from '../../../serve.mjs';
import { route } from '../routes.js';
import { S } from '../state.js';
import { ownerBar, ownerMark, ownerMine, ownerPick, ownerReload, ownerReset, ownerRole } from './ownership.js';

const T = { timeout: 20000 };
const f = fixture();
const EVIL = '<img src=x onerror=alert(1)>';
const repo = path.join(f.vault, 'repo-o2').replaceAll('\\', '/');
const note = (title) => `- {ts: "${iso(40)}", result: partial, title: "${title}"}\n`;
const files = {
  'projects/o3/project.yaml': 'id: o3\nname: "shop"\nrepos:\n  web: { remote: "https://example.invalid/acme/shop-web.git" }\nbindings:\n  tracker: { kind: jira, key: SHOP }\n',
  'projects/o3/tickets/_tracker.yaml': `project: o3\nsource: jira\nsynced: "${iso(5)}"\nfailed_at: null\nerror: null\ntasks:\n  - {id: SHOP-1, title: "Mine to do", status: "To Do", category: todo, url: "https://acme.atlassian.net/browse/SHOP-1"}\ncited:\n  - {id: SHOP-30, title: "Ana's", status: "In Progress", category: doing, assignee: other, owner: "Ana Souza", url: "https://acme.atlassian.net/browse/SHOP-30"}\n  - {id: SHOP-31, title: "Evil", status: "In Progress", category: doing, assignee: other, owner: "${EVIL}", url: null}\n`,
  'projects/o3/tickets/SHOP-30/logs/notes.yaml': note('Helped on it'),
  'projects/o3/tickets/SHOP-31/logs/notes.yaml': note('Looked at it'),
  'projects/o3/tickets/pr-shop-web-40/logs/notes.yaml': note('Reviewed it'),
  'projects/o3/tickets/pr-shop-web-40/remote.yaml': toYaml({ synced: iso(5), source: 'github', prs: [{ repo: 'acme/shop-web', number: 40, title: 'Their change', url: '', state: 'open', ci: 'green', review: 'none', branch: 'feat/x', created: iso(900), updated: iso(800), merged: null, closed: null, author: 'Bea Lima', mine: false, role: 'reviewer' }] }),
  'projects/o2/project.yaml': `id: o2\nname: "plans"\nrepos:\n  app: { remote: "https://example.invalid/acme/plans.git", paths: ["${repo}"] }\nbindings:\n  tracker: { kind: none }\n  tasks: { source: plans, repo: app, dirs: [changes] }\n`,
  'projects/o2/tickets/plan-001/logs/notes.yaml': note('Slice'),
  'repo-o2/changes/001-local/plan.md': '# 001 A local plan\n\nStatus: approved\n',
};
for (const [rel, text] of Object.entries(files)) {
  const file = path.join(f.vault, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}
const snap = () => { const { generated, ...rest } = lite(buildSnapshot(f.opts)); return { version: 'v1', generated, ...rest, error: null }; };
let P = snap();

const realNow = Date.now;
const at = async (hash, o = {}) => {
  Object.assign(S, { snap: P, version: 'v1', details: false, page: {}, show: new Set(), q: '', adhoc: false, older: false, view: 'tickets', filtersOpen: false, group: 'status', project: 'all', repo: 'all', resolved: new Map(), recent: false, ...o });
  Date.now = () => NOW;
  try { return String(await route(hash)); } finally { Date.now = realNow; }
};
/** The card that shows a key, by its markup. */
const card = (page, key) => page.split('<article class="wcard').find((c) => c.includes(key)) ?? '';
const chipOf = (c) => /class="fowner [^"]*"[^>]*>([^<]*)</.exec(c)?.[1] ?? null;

test('each card says whose work it is: your list, the tracker\'s answer, the code host, or Local', T, async () => {
  ownerReset();
  const page = await at('#/work');
  assert.equal(chipOf(card(page, 'SHOP-1')), 'You');
  assert.equal(chipOf(card(page, 'SHOP-30')), 'Ana Souza · support');
  // Plan 047 D3: a PR on no ticket is the Sessions view's card.
  assert.equal(chipOf(card(await at('#/work', { view: 'sessions' }), 'pr-shop-web-40')), 'Bea Lima · reviewer');
  assert.equal(chipOf(card(page, 'plan-001')), 'Local');
  assert.ok(!page.includes(EVIL), 'a name from a source is escaped');
  // A chip cut short still reads in full: its tooltip carries the whole words, then where they came from.
  assert.match(card(page, 'SHOP-30'), /class="fowner [^"]*" title="Ana Souza · support\. From Jira"/);
});

test('the Responsible group lists the people on the board with counts; Mine is You and Local', T, async () => {
  ownerReset();
  // Plan 047 D5: the group sits in the Filters panel; Sessions, where the PR has its card, counts every person.
  const page = await at('#/work', { filtersOpen: true, view: 'sessions' });
  const bar = page.split('class="tfbar owners"')[1] ?? '';
  assert.match(bar, /data-owner-pick="other:ana souza"[^>]*>Ana Souza <span class="muted">1</);
  assert.match(bar, /data-owner-pick="other:bea lima"[^>]*>Bea Lima <span class="muted">1</);
  assert.match(page.split('class="fpanel"')[0], /data-owner-mine="1"/, 'Mine sits on the row of controls (plan 047 D5)');
  assert.match(bar, /data-owner-role="reviewer"/);

  ownerPick('other:ana souza');
  let only = await at('#/work');
  assert.ok(card(only, 'SHOP-30') && !card(only, 'SHOP-1') && !card(only, 'pr-shop-web-40'), 'one person');
  ownerReset();
  ownerMine();
  only = await at('#/work');
  assert.ok(card(only, 'SHOP-1') && card(only, 'plan-001') && !card(only, 'SHOP-30') && !card(only, 'pr-shop-web-40'), 'Mine');
  ownerReset();
  ownerRole('reviewer');
  only = await at('#/work', { view: 'sessions' });
  assert.ok(card(only, 'pr-shop-web-40') && !card(only, 'SHOP-30'), 'the reviews');
  ownerReset();
});

test('the picks survive a reload of the page; a picked role with no card left still shows, at 0', T, async () => {
  const kept = new Map();
  globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)) };
  try {
    ownerReset();
    ownerPick('other:ana souza');
    ownerRole('support');
    ownerReset();
    assert.deepEqual(ownerReload(), { who: ['other:ana souza'], role: ['support'] });
    const page = await at('#/work');
    assert.ok(card(page, 'SHOP-30') && !card(page, 'SHOP-1'), 'the reloaded picks filter the board');
    ownerRole('reviewer');
    assert.match(String(ownerBar([{ who: 'you', role: 'owner' }])), /data-owner-role="reviewer" aria-pressed="true">Reviewer <span class="muted">0</, 'so it can be let go');
  } finally { delete globalThis.localStorage; ownerReset(); }
});

test('your mark wins: it goes to the server, and the next snapshot shows it on the card', T, async () => {
  ownerReset();
  const sent = [];
  await ownerMark('o3', 'SHOP-30', 'you', { post: async (url, body) => { sent.push([url, body]); return { ok: true }; } });
  assert.deepEqual(sent, [['/api/owner', { project: 'o3', subject: 'SHOP-30', who: 'you' }]]);
  fs.writeFileSync(path.join(f.vault, 'projects/o3/tickets/SHOP-30/owner.yaml'), 'who: you\nat: "2026-11-11T12:00:00.000Z"\n');
  P = snap();
  const page = await at('#/work');
  assert.match(card(page, 'SHOP-30'), /class="fowner you marked"/);
  assert.match(card(page, 'SHOP-30'), /data-owner-mark="clear"/, 'and it can go back to the source');
  await assert.rejects(ownerMark('o3', 'SHOP-30', 'other|reviewer', { post: async () => { throw new Error('no such task folder'); } }));
  assert.match(await at('#/work'), /role="alert">SHOP-30: not marked: no such task folder/);
});
