// Plan 047 D6: the owner links work the code host could not place (a PR, a branch, ad hoc work) to a ticket of the
// project's list, from its card in the Sessions view; the ticket's page lists what the owner linked, each with Unlink.
// Offline, over the fixture snapshot plus a Jira project and one PR on no ticket.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { toYaml } from '../../../../run-log/log.mjs';
import { NOW, fixture, iso } from '../../../test/fixture.mjs';
import { buildSnapshot } from '../../../model.mjs';
import { lite } from '../../../serve.mjs';
import { href } from './parts.js';
import { route } from '../routes.js';
import { S } from '../state.js';
import { linkMark, linkReset } from './linking.js';

const T = { timeout: 20000 };
const f = fixture();
const note = (title) => `- {ts: "${iso(40)}", result: partial, title: "${title}"}\n`;
const files = {
  'projects/o4/project.yaml': 'id: o4\nname: "shop"\nrepos:\n  web: { remote: "https://example.invalid/acme/shop-web.git" }\nbindings:\n  tracker: { kind: jira, key: SHOP }\n',
  'projects/o4/tickets/_tracker.yaml': `project: o4\nsource: jira\nsynced: "${iso(5)}"\nfailed_at: null\nerror: null\ntasks:\n  - {id: SHOP-1, title: "Mine to do", status: "To Do", category: todo}\n  - {id: SHOP-5, title: "<b>Bold</b> one", status: "In Progress", category: doing}\n`,
  'projects/o4/tickets/SHOP-5/logs/notes.yaml': note('Started'),
  'projects/o4/tickets/pr-shop-web-40/logs/notes.yaml': note('Worked on it'),
  'projects/o4/tickets/pr-shop-web-40/remote.yaml': toYaml({ synced: iso(5), source: 'github', prs: [{ repo: 'acme/shop-web', number: 40, title: 'A change', url: '', state: 'open', ci: 'green', review: 'none', branch: 'feat/x', created: iso(900), updated: iso(800), merged: null, closed: null, author: 'me', mine: true, role: 'owner' }] }),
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
  Object.assign(S, { snap: P, version: 'v1', details: false, page: {}, show: new Set(), q: '', adhoc: true, older: true, view: 'sessions', filtersOpen: false, group: 'status', project: 'all', repo: 'all', resolved: new Map(), recent: false, ...o });
  Date.now = () => NOW;
  try { return String(await route(hash)); } finally { Date.now = realNow; }
};
const card = (page, key) => page.split('<article class="wcard').find((c) => c.includes(key)) ?? '';

test('a PR card in the Sessions view offers the project\'s tickets to link it to; a ticket\'s card does not', T, async () => {
  linkReset();
  const page = await at('#/work');
  // Plan 047 review: one small chip per card; the pick opens only on the card asked, so a board of many stays calm.
  assert.match(card(page, 'pr-shop-web-40'), /<button class="chip ghost link-open" data-show="link-o4\/pr-shop-web-40"[^>]*>Link to a ticket<\/button>/);
  assert.doesNotMatch(card(page, 'pr-shop-web-40'), /<select/);
  const pr = card(await at('#/work', { show: new Set(['link-o4/pr-shop-web-40']) }), 'pr-shop-web-40');
  assert.match(pr, /<select class="link-pick" data-link-project="o4" data-link-subject="pr-shop-web-40" aria-label="Link to a ticket">/);
  assert.match(pr, /<option value="SHOP-1">SHOP-1 · Mine to do<\/option>/);
  assert.match(pr, /<option value="SHOP-5">SHOP-5 · &lt;b&gt;Bold&lt;\/b&gt; one<\/option>/, 'a title from the tracker is escaped');
  assert.doesNotMatch(card(page, 'SHOP-5'), /link-pick/, 'a ticket is its own');
  assert.match(await at(href.ticket('o4', 'pr-shop-web-40')), /class="link-pick"/, 'and on its own page');
  assert.doesNotMatch(await at(href.ticket('o4', 'SHOP-5')), /class="link-pick"/);
});

test('a link goes to the server; a refusal is said on the board', T, async () => {
  linkReset();
  const sent = [];
  const post = async (url, body) => { sent.push([url, body]); return { ok: true }; };
  await linkMark('o4', 'pr-shop-web-40', 'SHOP-1', { post });
  await linkMark('o4', 'pr-shop-web-40', 'clear', { post });
  assert.deepEqual(sent, [['/api/link', { project: 'o4', subject: 'pr-shop-web-40', ticket: 'SHOP-1' }], ['/api/link', { project: 'o4', subject: 'pr-shop-web-40', clear: true }]]);
  await assert.rejects(linkMark('o4', 'pr-shop-web-40', 'SHOP-1', { post: async () => { throw new Error('no such task folder'); } }));
  assert.match(await at('#/work'), /role="alert">pr-shop-web-40: not linked: no such task folder/);
  assert.match(await at(href.ticket('o4', 'pr-shop-web-40')), /role="alert">pr-shop-web-40: not linked/, 'and on the page it was made from');
  linkReset();
});

test('before the link, the PR is counted as work Jira does not list', T, async () => {
  assert.match(await at('#/work', { view: 'tickets' }), /shop<\/b> 1 topic from sessions that Jira does not list/);
});

test('once linked, the PR folds into its ticket, whose page lists it with Unlink', T, async () => {
  fs.writeFileSync(path.join(f.vault, 'projects/o4/tickets/pr-shop-web-40/link.yaml'), 'ticket: SHOP-1\nat: "2026-11-11T12:00:00.000Z"\n');
  P = snap();
  const outside = (page) => /shop<\/b> (\d+) topics? from sessions/.exec(page)?.[1] ?? '0';
  try {
    assert.equal(card(await at('#/work'), 'pr-shop-web-40'), '', 'no card of its own in the Sessions view');
    assert.equal(outside(await at('#/work', { view: 'tickets' })), '0', 'nor in the count of work Jira does not list');
    const page = await at(href.ticket('o4', 'SHOP-1'));
    assert.match(page, /Linked by you/);
    assert.match(page, /<button class="chip" data-link-clear="pr-shop-web-40" data-link-project="o4"[^>]*>Unlink<\/button>/);
    assert.doesNotMatch(await at(href.ticket('o4', 'SHOP-5')), /Linked by you/, 'only on the ticket it was linked to');
    const own = await at(href.ticket('o4', 'pr-shop-web-40'));
    assert.match(own, /Linked by you to <a [^>]*>SHOP-1<\/a>/, 'its own page says where it went');
    assert.match(own, /data-link-clear="pr-shop-web-40"/);
    assert.doesNotMatch(own, /class="link-pick"/);
  } finally { fs.rmSync(path.join(f.vault, 'projects/o4/tickets/pr-shop-web-40/link.yaml'), { force: true }); P = snap(); }
});

test('plan 047 review: work a session named in words is no ticket of its own: it can be linked', T, async () => {
  const file = path.join(f.vault, 'projects/o4/tickets/cockpit-redesign/logs/notes.yaml');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, note('Redesigned'));
  P = snap();
  try {
    assert.match(await at('#/work', { project: 'o4' }), /data-show="link-o4\/cockpit-redesign"/);
  } finally { fs.rmSync(path.dirname(path.dirname(file)), { recursive: true, force: true }); P = snap(); }
});
