// Tests for tools/tracker-sync/sync.mjs (plan 027 slice 1). Offline: a fake HTTP and a temporary Vault, no network.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { TRACKER_FILE, citedIds, clickupRecord, jiraBaseRefusal, jiraFacetFields, readClickup, readClickupAll, readJira, syncVault, taskRecord, withSecrets } from './sync.mjs';
import { parseFlowYaml } from '../run-log/flow-yaml.mjs';
import { subjectDirs } from '../cockpit/sources/vault.mjs';

const T = { timeout: 10000 };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tracker-sync-'));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const SITE = 'https://acme.atlassian.net';
const GATEWAY = 'https://api.atlassian.com/ex/jira/185f258d-8292-4ec0-b413-ab47f28324fd';
const ENV = { J_USER: 'me@acme.test', J_TOKEN: 'sekret-token-value' };
const CRED = { user: ENV.J_USER, token: ENV.J_TOKEN };
const NOW = new Date('2026-11-08T12:00:00Z');
const LATER = new Date('2026-11-08T13:00:00Z');

/** One issue as Jira's search answers it, with the fields the file must never keep. */
const issue = (key, over = {}) => ({
  id: key.replace(/\D/g, ''), key, self: `${SITE}/rest/api/3/issue/1`,
  fields: {
    summary: `Fix ${key}`,
    status: { name: 'Dev In-Progress', statusCategory: { key: 'indeterminate', name: 'In Progress' } },
    priority: { name: 'Medium' }, issuetype: { name: 'Bug' }, duedate: null,
    fixVersions: [{ name: '3.32.0', description: 'secret release note' }],
    parent: { key: 'SHOP-1', fields: { summary: 'The parent epic text' } },
    updated: '2026-11-06T08:58:06.460-0600',
    description: 'DESCRIPTION-MUST-NOT-LEAK', comment: { comments: [{ body: 'COMMENT-MUST-NOT-LEAK' }] },
    assignee: { displayName: 'PERSON-MUST-NOT-LEAK', emailAddress: 'person@acme.test' },
    reporter: { displayName: 'PERSON-MUST-NOT-LEAK' },
    ...over,
  },
});

/** A fake Jira: `pages` keyed by the page token ('' is the first), or `search`/`myself` overrides. Records every call. */
function fakeJira({ pages = { '': { issues: [issue('SHOP-12')] } }, myself = { status: 200, body: { accountId: 'acc-1' } }, search, fields = [], favourites = [], quick = null, config = null, statuses = null } = {}) {
  const calls = [];
  const answer = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
  const fetchFn = async (url, opts) => {
    calls.push({ url: String(url), opts });
    const u = new URL(url);
    if (u.pathname.endsWith('/rest/api/3/myself')) return answer(myself.status, myself.body);
    // Plan 063 S1: a board's columns and the project's status names.
    if (/\/rest\/agile\/1\.0\/board\/\d+\/configuration$/.test(u.pathname)) return config ? answer(200, config) : answer(404, {});
    if (/\/rest\/api\/3\/project\/[^/]+\/statuses$/.test(u.pathname)) return statuses ? answer(200, statuses) : answer(404, {});
    if (u.pathname.endsWith('/rest/api/3/field')) return answer(200, fields);
    if (u.pathname.endsWith('/rest/api/3/filter/favourite')) return Array.isArray(favourites) ? answer(200, favourites) : answer(favourites.status, {});
    if (/\/rest\/agile\/1\.0\/board\/\d+\/quickfilter$/.test(u.pathname)) return quick ? answer(200, { values: quick, isLast: true }) : answer(404, {});
    if (search) return search(u);
    const page = pages[u.searchParams.get('nextPageToken') ?? ''];
    return page ? answer(200, page) : answer(400, { errorMessages: ['bad token'] });
  };
  return { fetchFn, calls, searches: () => calls.filter((c) => c.url.includes('/search/jql')) };
}

let vaults = 0;
const jiraYaml = ({ tracker = `{ kind: jira, key: SHOP, key_prefix: SHOP, site: "${SITE}", user_env: J_USER, token_env: J_TOKEN }`, egress = '[model, "tracker:jira-api"]', id = 'shop' } = {}) => (
  `id: ${id}\nname: "Shop"\nrepos: {}\negress: ${egress}\nbindings:\n  tracker: ${tracker}\n`);
function vault(projects) {
  const v = path.join(tmp, `v${++vaults}`);
  for (const [id, yaml] of Object.entries(projects)) {
    fs.mkdirSync(path.join(v, 'projects', id), { recursive: true });
    fs.writeFileSync(path.join(v, 'projects', id, 'project.yaml'), yaml);
  }
  return v;
}
const fileOf = (v, id = 'shop') => path.join(v, 'projects', id, 'tickets', TRACKER_FILE);
const readBack = (v, id) => parseFlowYaml(fs.readFileSync(fileOf(v, id), 'utf8'));

test('taskRecord keeps only the named facts: no description, comment or person', T, () => {
  const r = taskRecord(issue('SHOP-12'), { site: SITE });
  assert.deepEqual(r, {
    id: 'SHOP-12', title: 'Fix SHOP-12', status: 'Dev In-Progress', category: 'doing', priority: 'Medium', type: 'Bug',
    due: null, version: '3.32.0', parent: 'SHOP-1', updated: '2026-11-06T14:58:06.460Z', url: `${SITE}/browse/SHOP-12`,
    subtask: false, parent_title: 'The parent epic text', parent_status: null, parent_category: null, subtasks: [], sprint: null,
  });
});

test('plan 048 D5: a story keeps its subtasks\' keys only, so the board can count the ones not on the owner\'s list', T, async () => {
  const subs = [{ key: 'SHOP-6', fields: { summary: 'SUBTASK-TEXT-MUST-NOT-LEAK', status: { name: 'Done' } } }, { key: 'SHOP-8' }, { nokey: true }];
  const r = taskRecord(issue('SHOP-5', { subtasks: subs }), { site: SITE });
  assert.deepEqual(r.subtasks, ['SHOP-6', 'SHOP-8']);
  assert.ok(!JSON.stringify(r).includes('SUBTASK-TEXT-MUST-NOT-LEAK'));
  const f = fakeJira();
  await readJira({ base: SITE, site: SITE, ...CRED, fetchFn: f.fetchFn });
  assert.match(decodeURIComponent(f.searches()[0].url), /subtasks/, 'the search asks for the field');
});

test('plan 048 D3: a subtask keeps that it is one, and its parent\'s title, status and category; nothing else of the parent', T, () => {
  const parent = { key: 'SHOP-5', fields: { summary: 'The story', status: { name: 'Waiting PR Review', statusCategory: { key: 'indeterminate' } }, issuetype: { name: 'Story', subtask: false }, description: 'PARENT-MUST-NOT-LEAK' } };
  const r = taskRecord(issue('SHOP-6', { issuetype: { name: 'FE Task', subtask: true }, parent }), { site: SITE });
  assert.equal(r.subtask, true);
  assert.equal(r.parent, 'SHOP-5');
  assert.equal(r.parent_title, 'The story');
  assert.equal(r.parent_status, 'Waiting PR Review');
  assert.equal(r.parent_category, 'doing');
  assert.ok(!JSON.stringify(r).includes('PARENT-MUST-NOT-LEAK'));
  const story = taskRecord(issue('SHOP-5', { issuetype: { name: 'Story', subtask: false } }), { site: SITE });
  assert.equal(story.subtask, false);
  const none = taskRecord(issue('SHOP-7', { parent: undefined }), { site: SITE });
  assert.deepEqual([none.parent, none.parent_title, none.parent_status, none.parent_category], [null, null, null, null]);
  const secret = taskRecord(issue('SHOP-6', { parent: { key: 'SHOP-5', fields: { summary: 'leak password=hunter2 here' } } }), { site: SITE });
  assert.ok(!secret.parent_title.includes('hunter2'));
});

test('taskRecord: the status category, never the status name, says todo, doing or done', T, () => {
  const of = (key, name) => taskRecord(issue('SHOP-1', { status: { name, statusCategory: { key } } }), { site: SITE }).category;
  assert.equal(of('new', 'Dev Review'), 'todo');
  assert.equal(of('indeterminate', 'Triage'), 'doing');
  assert.equal(of('done', 'Closed'), 'done');
  assert.equal(of('undefined', 'Odd'), 'todo');
});

test('taskRecord: several versions, none, no parent, and a secret in a title', T, () => {
  const two = taskRecord(issue('SHOP-1', { fixVersions: [{ name: '1.0' }, { name: '2.0' }], parent: undefined }), { site: SITE });
  assert.equal(two.version, '1.0, 2.0');
  assert.equal(two.parent, null);
  assert.equal(taskRecord(issue('SHOP-1', { fixVersions: [] }), { site: SITE }).version, null);
  const secret = taskRecord(issue('SHOP-1', { summary: 'leak password=hunter2 here' }), { site: SITE });
  assert.ok(!secret.title.includes('hunter2'));
  assert.ok(taskRecord(issue('SHOP-1', { summary: 'x'.repeat(400) }), { site: SITE }).title.length <= 160);
});

test('jiraBaseRefusal: only https on an Atlassian site or the gateway may receive the credential', T, () => {
  for (const ok of [SITE, `${SITE}/`, GATEWAY]) assert.equal(jiraBaseRefusal(ok), null, ok);
  for (const no of ['http://acme.atlassian.net', 'https://acme.atlassian.net.evil.test', 'https://evil.test/acme.atlassian.net',
    'https://api.atlassian.com/ex/jira/not-a-cloud-id', 'https://api.atlassian.com/', 'https://user@acme.atlassian.net', '', undefined]) {
    assert.ok(jiraBaseRefusal(no), String(no));
  }
});

test('readJira proves the identity, then reads every page of the owner\'s open tasks in the project', T, async () => {
  const f = fakeJira({ pages: {
    '': { issues: [issue('SHOP-1')], nextPageToken: 'p2', isLast: false },
    p2: { issues: [issue('SHOP-2')] }, // no token ends it, whatever isLast says: the field is reported unreliable
  } });
  const out = await readJira({ base: SITE, site: SITE, key: 'SHOP', ...CRED, fetchFn: f.fetchFn });
  assert.deepEqual(out.map((t) => t.id), ['SHOP-1', 'SHOP-2']);
  assert.ok(f.calls[0].url.endsWith('/rest/api/3/myself'));
  const u = new URL(f.searches()[0].url);
  assert.equal(u.pathname, '/rest/api/3/search/jql');
  assert.equal(u.searchParams.get('jql'), 'project = "SHOP" AND assignee = currentUser() AND statusCategory != Done ORDER BY updated DESC');
  const asked = u.searchParams.get('fields').split(',');
  for (const never of ['description', 'comment', 'assignee', 'reporter']) assert.ok(!asked.includes(never), never);
  for (const c of f.calls) {
    assert.equal(c.opts.headers.Authorization, `Basic ${Buffer.from(`${CRED.user}:${CRED.token}`).toString('base64')}`);
    assert.equal(c.opts.redirect, 'error'); // a redirect never carries the credential anywhere
    assert.ok(c.opts.signal, 'every call has a timeout');
  }
});

test('readJira: no key means every project of the site; a key that could change the query is refused', T, async () => {
  const f = fakeJira();
  await readJira({ base: SITE, site: SITE, ...CRED, fetchFn: f.fetchFn });
  assert.ok(new URL(f.searches()[0].url).searchParams.get('jql').startsWith('assignee = currentUser()'));
  const bad = fakeJira();
  await assert.rejects(readJira({ base: SITE, site: SITE, key: 'X" OR project != "Y', ...CRED, fetchFn: bad.fetchFn }), /tracker key/);
  assert.equal(bad.calls.length, 0);
});

test('readJira: a repeated token, a repeated page or too many pages is a failure, never a partial list', T, async () => {
  const same = fakeJira({ pages: { '': { issues: [issue('SHOP-1')], nextPageToken: 'p2' }, p2: { issues: [issue('SHOP-2')], nextPageToken: 'p2' } } });
  await assert.rejects(readJira({ base: SITE, site: SITE, ...CRED, fetchFn: same.fetchFn }), /page/);
  const stuck = fakeJira({ pages: { '': { issues: [issue('SHOP-1')], nextPageToken: 'p2' }, p2: { issues: [issue('SHOP-1')], nextPageToken: 'p3' } } });
  await assert.rejects(readJira({ base: SITE, site: SITE, ...CRED, fetchFn: stuck.fetchFn }), /page/);
  const blank = fakeJira({ pages: { '': { issues: [], nextPageToken: 'p2' }, p2: { issues: [], nextPageToken: 'p2' } } });
  await assert.rejects(readJira({ base: SITE, site: SITE, ...CRED, fetchFn: blank.fetchFn }), /page token/);
  let n = 0;
  const endless = fakeJira({ search: () => { n += 1; return { ok: true, status: 200, json: async () => ({ issues: [issue(`SHOP-${n}`)], nextPageToken: `t${n}` }) }; } });
  await assert.rejects(readJira({ base: SITE, site: SITE, ...CRED, fetchFn: endless.fetchFn, pages: 3 }), /more than/);
  assert.equal(n, 3);
});

test('readJira: a refused identity stops before any search, so an anonymous empty answer cannot empty the list', T, async () => {
  const f = fakeJira({ myself: { status: 401, body: {} } });
  await assert.rejects(readJira({ base: SITE, site: SITE, ...CRED, fetchFn: f.fetchFn }), /401/);
  assert.equal(f.searches().length, 0);
});

test('readJira: an answer that is not a list of issues is a failure', T, async () => {
  const f = fakeJira({ search: () => ({ ok: true, status: 200, json: async () => ({ errorMessages: ['nope'] }) }) });
  await assert.rejects(readJira({ base: SITE, site: SITE, ...CRED, fetchFn: f.fetchFn }), /issues/);
});

test('syncVault writes the project\'s list, which reads back, holds no private field, and is not a subject', T, async () => {
  const v = vault({ shop: jiraYaml() });
  const r = await syncVault({ vault: v, env: ENV, fetchFn: fakeJira().fetchFn, now: NOW });
  assert.deepEqual(r, { written: [{ project: 'shop', tasks: 1 }], failed: [], skipped: [] });
  const text = fs.readFileSync(fileOf(v), 'utf8');
  for (const never of ['MUST-NOT-LEAK', 'person@acme.test', 'secret release note', ENV.J_TOKEN, ENV.J_USER]) assert.ok(!text.includes(never), never);
  // Plan 048 D3: the parent's summary is kept as its title, like a task's own, and only there.
  assert.equal(text.split('The parent epic text').length - 1, 1);
  assert.ok(text.includes('parent_title: "The parent epic text"'));
  const y = parseFlowYaml(text);
  assert.equal(y.project, 'shop');
  assert.equal(y.source, 'jira');
  assert.equal(y.synced, NOW.toISOString());
  assert.equal(y.error, null);
  assert.equal(y.failed_at, null);
  assert.equal(y.tasks.length, 1);
  assert.equal(y.tasks[0].id, 'SHOP-12');
  assert.equal(y.tasks[0].url, `${SITE}/browse/SHOP-12`);
  assert.deepEqual(subjectDirs(v).map((s) => s.subject), []);
  assert.deepEqual(fs.readdirSync(path.dirname(fileOf(v))), [TRACKER_FILE]); // no folder per task, no temporary left
});

test('syncVault: no open task is a true empty list, written and readable', T, async () => {
  const v = vault({ shop: jiraYaml() });
  await syncVault({ vault: v, env: ENV, fetchFn: fakeJira({ pages: { '': { issues: [] } } }).fetchFn, now: NOW });
  assert.deepEqual(readBack(v).tasks, []);
});

test('syncVault: a gateway base receives the calls while the links stay on the site', T, async () => {
  const v = vault({ shop: jiraYaml({ tracker: `{ kind: jira, key: SHOP, site: "${SITE}", base: "${GATEWAY}", user_env: J_USER, token_env: J_TOKEN }` }) });
  const f = fakeJira();
  await syncVault({ vault: v, env: ENV, fetchFn: f.fetchFn, now: NOW });
  assert.ok(f.calls.every((c) => c.url.startsWith(`${GATEWAY}/rest/api/3/`)));
  assert.equal(readBack(v).tasks[0].url, `${SITE}/browse/SHOP-12`);
});

test('syncVault: a failed read keeps the last list and says so; the next good read clears it', T, async () => {
  const v = vault({ shop: jiraYaml() });
  await syncVault({ vault: v, env: ENV, fetchFn: fakeJira().fetchFn, now: NOW });
  const bad = await syncVault({ vault: v, env: ENV, fetchFn: fakeJira({ myself: { status: 500, body: {} } }).fetchFn, now: LATER });
  assert.deepEqual(bad.written, []);
  assert.equal(bad.failed[0].project, 'shop');
  let y = readBack(v);
  assert.equal(y.tasks[0].id, 'SHOP-12');
  assert.equal(y.synced, NOW.toISOString());
  assert.equal(y.failed_at, LATER.toISOString());
  assert.match(y.error, /500/);
  await syncVault({ vault: v, env: ENV, fetchFn: fakeJira().fetchFn, now: LATER });
  y = readBack(v);
  assert.equal(y.error, null);
  assert.equal(y.failed_at, null);
  assert.equal(y.synced, LATER.toISOString());
});

test('syncVault: a network failure never writes the credential', T, async () => {
  const v = vault({ shop: jiraYaml() });
  const fetchFn = async () => { throw new Error(`connect failed with ${ENV.J_TOKEN}`); };
  const r = await syncVault({ vault: v, env: ENV, fetchFn, now: NOW });
  assert.ok(!r.failed[0].reason.includes(ENV.J_TOKEN));
  assert.ok(!fs.readFileSync(fileOf(v), 'utf8').includes(ENV.J_TOKEN));
});

const secretsFile = (text) => { const f = path.join(tmp, `secrets-${++vaults}.env`); fs.writeFileSync(f, text); return f; };

test('withSecrets: reads KEY=value lines, skipping comments, blanks, a BOM and quotes', T, () => {
  const f = secretsFile('﻿# a comment\r\n\r\nJ_USER=me@acme.test\r\nJ_TOKEN = "abc=def"\nnot a line\nEMPTY=\n');
  const env = withSecrets({}, f);
  assert.equal(env.J_USER, 'me@acme.test');
  assert.equal(env.J_TOKEN, 'abc=def');
  assert.equal(env.EMPTY, undefined);
  assert.equal(Object.keys(env).length, 2);
});

test('withSecrets: a variable that is set wins over the file, an empty one does not, and no file changes nothing', T, () => {
  const f = secretsFile('J_USER=file-user\nJ_TOKEN=file-token\n');
  assert.deepEqual(withSecrets({ J_TOKEN: 'var-token', J_USER: '' }, f), { J_USER: 'file-user', J_TOKEN: 'var-token' });
  assert.deepEqual(withSecrets({ OTHER: '1' }, path.join(tmp, 'no-such-file.env')), { OTHER: '1' });
});

test('syncVault: the credential in the secrets file reaches Jira, and never a failure message', T, async () => {
  const env = withSecrets({}, secretsFile('J_USER=me@acme.test\nJ_TOKEN=file-token-value\n'));
  const v = vault({ shop: jiraYaml() });
  const good = fakeJira();
  assert.equal((await syncVault({ vault: v, fetchFn: good.fetchFn, env, now: NOW })).written[0].tasks, 1);
  assert.equal(good.calls[0].opts.headers.Authorization, `Basic ${Buffer.from('me@acme.test:file-token-value').toString('base64')}`);
  const r = await syncVault({ vault: v, fetchFn: async () => { throw new Error('refused file-token-value'); }, env, now: LATER });
  assert.doesNotMatch(r.failed[0].reason, /file-token-value/);
  assert.doesNotMatch(fs.readFileSync(path.join(v, 'projects', 'shop', 'tickets', TRACKER_FILE), 'utf8'), /file-token-value/);
});

test('syncVault: a missing variable is "not connected", calls nothing and keeps the list', T, async () => {
  const v = vault({ shop: jiraYaml() });
  await syncVault({ vault: v, env: ENV, fetchFn: fakeJira().fetchFn, now: NOW });
  const f = fakeJira();
  const r = await syncVault({ vault: v, env: { J_USER: ENV.J_USER }, fetchFn: f.fetchFn, now: LATER });
  assert.equal(f.calls.length, 0);
  assert.match(r.failed[0].reason, /not connected.*J_TOKEN/);
  const y = readBack(v);
  assert.match(y.error, /not connected.*J_TOKEN/);
  assert.match(y.error, /secrets\.env/); // says where it goes; the file is read at each run, so no restart is asked for
  assert.equal(y.tasks[0].id, 'SHOP-12');
});

test('syncVault: without the egress the project accepts, no call goes out, whatever the credential', T, async () => {
  for (const egress of ['[model, "mcp:atlassian"]', '[]']) {
    const v = vault({ shop: jiraYaml({ egress }) });
    const f = fakeJira();
    const r = await syncVault({ vault: v, env: ENV, fetchFn: f.fetchFn, now: NOW });
    assert.equal(f.calls.length, 0);
    assert.match(r.failed[0].reason, /not connected.*egress.*tracker:jira-api/);
  }
});

test('syncVault: an incomplete binding or a refused base calls nothing', T, async () => {
  for (const tracker of ['{ kind: jira, key: SHOP }', `{ kind: jira, site: "${SITE}", user_env: J_USER }`,
    `{ kind: jira, site: "https://evil.test", user_env: J_USER, token_env: J_TOKEN }`,
    `{ kind: jira, site: "${GATEWAY}", user_env: J_USER, token_env: J_TOKEN }`,
    `{ kind: jira, site: "${SITE}", base: "https://evil.test", user_env: J_USER, token_env: J_TOKEN }`]) {
    const v = vault({ shop: jiraYaml({ tracker }) });
    const f = fakeJira();
    const r = await syncVault({ vault: v, env: ENV, fetchFn: f.fetchFn, now: NOW });
    assert.equal(f.calls.length, 0, tracker);
    assert.match(r.failed[0].reason, /not connected/, tracker);
  }
});

test('syncVault: no tracker is left alone, a kind with no adapter is named, and neither writes a file', T, async () => {
  const v = vault({
    none: jiraYaml({ id: 'none', tracker: '{ kind: none }' }),
    cu: jiraYaml({ id: 'cu', tracker: '{ kind: trello }' }),
    bare: 'id: bare\nname: "Bare"\nrepos: {}\nbindings: {}\n',
  });
  const f = fakeJira();
  const r = await syncVault({ vault: v, env: ENV, fetchFn: f.fetchFn, now: NOW });
  assert.deepEqual(r, { written: [], failed: [], skipped: [{ project: 'cu', reason: 'trello: no adapter' }] });
  assert.equal(f.calls.length, 0);
  for (const id of ['none', 'cu', 'bare']) assert.ok(!fs.existsSync(fileOf(v, id)), id);
});

test('syncVault: --project reads that one, and a dry run reads but writes nothing', T, async () => {
  // Each project its own key: a shared one across unmapped projects is refused (the credential tests below).
  const own = `{ kind: jira, key: SHOP, site: "${SITE}", user_env: O_USER, token_env: O_TOKEN }`;
  const v = vault({ shop: jiraYaml(), other: jiraYaml({ id: 'other', tracker: own }) });
  const f = fakeJira();
  const r = await syncVault({ vault: v, env: { ...ENV, O_USER: 'o@acme.test', O_TOKEN: 'other-token' }, fetchFn: f.fetchFn, now: NOW, project: 'other', dryRun: true });
  assert.deepEqual(r.written, [{ project: 'other', tasks: 1 }]);
  assert.ok(!fs.existsSync(fileOf(v, 'other')));
  assert.ok(!fs.existsSync(fileOf(v, 'shop')));
});

test('syncVault: a broken last file does not stop a good read, and a failure over it starts a clean one', T, async () => {
  const v = vault({ shop: jiraYaml() });
  fs.mkdirSync(path.dirname(fileOf(v)), { recursive: true });
  fs.writeFileSync(fileOf(v), 'tasks: [unbalanced\n');
  await syncVault({ vault: v, env: {}, fetchFn: fakeJira().fetchFn, now: NOW });
  let y = readBack(v);
  assert.deepEqual(y.tasks, []);
  assert.equal(y.synced, null);
  assert.match(y.error, /not connected/);
  await syncVault({ vault: v, env: ENV, fetchFn: fakeJira().fetchFn, now: NOW });
  y = readBack(v);
  assert.equal(y.tasks.length, 1);
});

// --- ClickUp (plan 032 slice 5) -----------------------------------------------------------------------------------------
const cuTask = (id, over = {}) => ({
  id, custom_id: null, name: `Do ${id}`, url: `https://app.clickup.com/t/${id}`, date_updated: '1793000000000', due_date: '1793100000000', parent: null,
  status: { status: 'em progresso', type: 'custom', color: '#000' }, priority: { priority: 'high', color: '#f00' },
  description: 'DESCRIPTION-MUST-NOT-LEAK', text_content: 'DESCRIPTION-MUST-NOT-LEAK', assignees: [{ username: 'PERSON-MUST-NOT-LEAK', email: 'person@acme.test' }], creator: { username: 'PERSON-MUST-NOT-LEAK' }, watchers: [{ username: 'PERSON-MUST-NOT-LEAK' }],
  ...over,
});
function fakeClickup({ pages = [{ tasks: [cuTask('86abc1')] }], user = { status: 200, body: { user: { id: 77, username: 'PERSON-MUST-NOT-LEAK' } } }, views = [], viewTasks = {}, lists = {} } = {}) {
  const calls = [];
  const answer = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
  const fetchFn = async (url, opts) => {
    calls.push({ url: String(url), opts });
    const u = new URL(url);
    const list = /^\/api\/v2\/list\/([^/]+)$/.exec(u.pathname)?.[1];
    if (list) return lists[list] ? answer(200, lists[list]) : answer(404, {});
    if (u.pathname === '/api/v2/user') return answer(user.status, user.body);
    if (/^\/api\/v2\/team\/\d+\/view$/.test(u.pathname)) return answer(200, { views });
    const view = /^\/api\/v2\/view\/([^/]+)\/task$/.exec(u.pathname)?.[1];
    if (view && viewTasks[view]?.pages) {
      const n = Number(u.searchParams.get('page'));
      const all = viewTasks[view].pages;
      return answer(200, { tasks: (all[n] ?? []).map((id) => ({ id })), last_page: n >= all.length - 1 });
    }
    if (view) return viewTasks[view] ? answer(200, { tasks: viewTasks[view].map((id) => ({ id })), last_page: true }) : answer(500, {});
    return answer(200, pages[Number(u.searchParams.get('page'))] ?? { tasks: [] });
  };
  return { fetchFn, calls };
}
const cuYaml = ({ tracker = '{ kind: clickup, team: 123, token_env: CU_TOKEN }', egress = '[model, "tracker:clickup-api"]', id = 'cu' } = {}) => `id: ${id}\nname: "Cu"\nrepos: {}\negress: ${egress}\nbindings:\n  tracker: ${tracker}\n`;
const CU_ENV = { CU_TOKEN: 'pk_sekret-token-value' };

test('clickupRecord keeps only the named facts: no description, comment or person', T, () => {
  const r = clickupRecord(cuTask('86abc1', { parent: '86abc0' }));
  assert.deepEqual(Object.keys(r), ['id', 'title', 'status', 'category', 'priority', 'type', 'due', 'version', 'parent', 'updated', 'url']);
  assert.equal(r.id, 'CU-86abc1');
  assert.equal(r.parent, 'CU-86abc0');
  assert.equal(r.due, new Date(1793100000000).toISOString().slice(0, 10));
  assert.doesNotMatch(JSON.stringify(r), /MUST-NOT-LEAK|person@/);
  assert.equal(clickupRecord(cuTask('x', { custom_id: 'AG-12' })).id, 'AG-12', 'its custom id when it has one');
  assert.equal(clickupRecord(cuTask('x', { priority: null, due_date: null })).priority, null);
});

test('clickupRecord: the status type says todo, doing or done, and a link off ClickUp is dropped', T, () => {
  const cat = (type) => clickupRecord(cuTask('x', { status: { status: 'whatever', type } })).category;
  assert.deepEqual(['open', 'custom', 'closed', 'done'].map(cat), ['todo', 'doing', 'done', 'done']);
  assert.equal(clickupRecord(cuTask('x', { url: 'https://evil.example/t/x' })).url, null);
});

test('readClickup proves the identity, asks only for that user\'s tasks, and only ever calls the ClickUp API', T, async () => {
  const f = fakeClickup();
  const out = await readClickup({ team: 123, token: 'pk_t', fetchFn: f.fetchFn });
  assert.equal(out.length, 1);
  assert.match(f.calls[0].url, /\/api\/v2\/user$/);
  const u = new URL(f.calls[1].url);
  assert.equal(u.pathname, '/api/v2/team/123/task');
  assert.equal(u.searchParams.get('assignees[]'), '77');
  for (const c of f.calls) {
    assert.equal(new URL(c.url).origin, 'https://api.clickup.com');
    assert.equal(c.opts.redirect, 'error', 'a redirect cannot carry the token elsewhere');
    assert.equal(c.opts.headers.Authorization, 'pk_t');
  }
});

test('readClickup reads every page, leaves done tasks out, and fails rather than go short', T, async () => {
  const full = Array.from({ length: 100 }, (_, i) => cuTask(`a${i}`));
  const two = await readClickup({ team: 1, token: 't', fetchFn: fakeClickup({ pages: [{ tasks: full }, { tasks: [cuTask('b1'), cuTask('b2', { status: { status: 'ok', type: 'done' } })], last_page: true }] }).fetchFn });
  assert.equal(two.length, 101);
  await assert.rejects(readClickup({ team: 1, token: 't', fetchFn: fakeClickup({ pages: [{ tasks: full }, { tasks: full }] }).fetchFn }), /repeated a page/);
  await assert.rejects(readClickup({ team: 1, token: 't', pages: 1, fetchFn: fakeClickup({ pages: [{ tasks: full }] }).fetchFn }), /would be partial/);
  await assert.rejects(readClickup({ team: 1, token: 't', fetchFn: fakeClickup({ pages: [{}] }).fetchFn }), /without a list/);
});

test('readClickup: a refused identity, or none, stops before any list; a team that could change the address is refused', T, async () => {
  for (const user of [{ status: 401, body: {} }, { status: 200, body: {} }]) {
    const f = fakeClickup({ user });
    await assert.rejects(readClickup({ team: 1, token: 't', fetchFn: f.fetchFn }));
    assert.equal(f.calls.length, 1);
  }
  const f = fakeClickup();
  await assert.rejects(readClickup({ team: '1/../../evil', token: 't', fetchFn: f.fetchFn }), /not a ClickUp workspace/);
  assert.equal(f.calls.length, 0);
});

test('syncVault over ClickUp writes a list that reads back and holds nothing private', T, async () => {
  const v = vault({ cu: cuYaml() });
  const r = await syncVault({ vault: v, env: CU_ENV, fetchFn: fakeClickup().fetchFn, now: NOW });
  assert.deepEqual(r.written, [{ project: 'cu', tasks: 1 }]);
  const text = fs.readFileSync(fileOf(v, 'cu'), 'utf8');
  assert.doesNotMatch(text, /MUST-NOT-LEAK|person@|pk_sekret/);
  const back = readBack(v, 'cu');
  assert.equal(back.source, 'clickup');
  assert.equal(back.tasks[0].id, 'CU-86abc1');
});

test('syncVault over ClickUp: no egress, no team or no credential calls nothing and says why; a failure never writes the token', T, async () => {
  const cases = [
    [cuYaml({ egress: '[model, "mcp:clickup"]' }), CU_ENV, /egress does not allow tracker:clickup-api/],
    [cuYaml({ tracker: '{ kind: clickup }' }), CU_ENV, /needs team and token_env/],
    [cuYaml(), {}, /set CU_TOKEN/],
  ];
  for (const [yaml, env, why] of cases) {
    const f = fakeClickup();
    const r = await syncVault({ vault: vault({ cu: yaml }), env, fetchFn: f.fetchFn, now: NOW });
    assert.match(r.failed[0].reason, why);
    assert.match(r.failed[0].reason, /^not connected/);
    assert.equal(f.calls.length, 0);
  }
  const v = vault({ cu: cuYaml() });
  const bad = await syncVault({ vault: v, env: CU_ENV, now: NOW, fetchFn: async () => { throw new Error(`boom ${CU_ENV.CU_TOKEN}`); } });
  assert.doesNotMatch(bad.failed[0].reason, /pk_sekret/);
  assert.doesNotMatch(fs.readFileSync(fileOf(v, 'cu'), 'utf8'), /pk_sekret/);
});

// Two companies, one machine (owner, 2026-11-11): a credential key is one company's. Contexts come from the user-level
// account map (R-ACCT-01), matched on each project's repository remotes.
const ACCOUNTS = { contexts: { acme: { remotes: ['example.invalid/acme/'] }, other: { remotes: ['example.invalid/other/'] } } };
const inContext = (org, id) => jiraYaml({ id }).replace('name: "Shop"', `name: "${id}"`).replace('repos: {}', `repos:\n  app: { remote: "https://example.invalid/${org}/${id}.git" }`);

test('syncVault: a credential key bound by projects of two work contexts reads neither, and says which key and why', T, async () => {
  const v = vault({ shop: inContext('acme', 'shop'), crm: inContext('other', 'crm') });
  const f = fakeJira();
  const r = await syncVault({ vault: v, env: ENV, fetchFn: f.fetchFn, now: NOW, accounts: ACCOUNTS });
  assert.equal(f.calls.length, 0, 'no credential leaves for either project');
  assert.deepEqual(r.failed.map((x) => x.project).sort(), ['crm', 'shop']);
  for (const x of r.failed) assert.match(x.reason, /^not connected: J_USER, J_TOKEN (is|are) also bound by .* another work context/);
  assert.match(readBack(v, 'shop').error, /crm/);
});

test('syncVault: the clash holds when only one project is asked for, and with no account map it is refused too', T, async () => {
  const v = vault({ shop: inContext('acme', 'shop'), crm: inContext('other', 'crm') });
  const one = await syncVault({ vault: v, env: ENV, fetchFn: fakeJira().fetchFn, now: NOW, accounts: ACCOUNTS, project: 'shop' });
  assert.match(one.failed[0].reason, /also bound by/);
  const unmapped = await syncVault({ vault: vault({ shop: jiraYaml(), crm: jiraYaml({ id: 'crm' }) }), env: ENV, fetchFn: fakeJira().fetchFn, now: NOW });
  assert.equal(unmapped.failed.length, 2, 'a work context nobody mapped is never assumed to be the same');
});

test('syncVault: projects of one work context may share a key', T, async () => {
  const v = vault({ shop: inContext('acme', 'shop'), crm: inContext('acme', 'crm') });
  const r = await syncVault({ vault: v, env: ENV, fetchFn: fakeJira().fetchFn, now: NOW, accounts: ACCOUNTS });
  assert.deepEqual(r.failed, []);
  assert.equal(r.written.length, 2);
});

test('review 1: a clash empties the list a shared key read before, so another company\'s tasks never stay on the board', T, async () => {
  const v = vault({ shop: inContext('acme', 'shop') });
  await syncVault({ vault: v, env: ENV, fetchFn: fakeJira().fetchFn, now: NOW, accounts: ACCOUNTS });
  assert.equal(readBack(v, 'shop').tasks.length, 1);
  fs.mkdirSync(path.join(v, 'projects', 'crm'), { recursive: true });
  fs.writeFileSync(path.join(v, 'projects', 'crm', 'project.yaml'), inContext('other', 'crm'));
  await syncVault({ vault: v, env: ENV, fetchFn: fakeJira().fetchFn, now: LATER, accounts: ACCOUNTS });
  assert.deepEqual(readBack(v, 'shop').tasks, []);
  assert.equal(readBack(v, 'shop').synced, null, 'no list is from that key any more');
});

// --- Filters (owner, 2026-11-11): each tracker says what its tasks can be filtered by; nothing is hard-coded per company.
const FIELDS = [
  { id: 'fixVersions', name: 'Fix versions', custom: false, schema: { type: 'array', items: 'version', system: 'fixVersions' } },
  { id: 'customfield_10020', name: 'Sprint', custom: true, schema: { type: 'array', items: 'json', custom: 'com.pyxis.greenhopper.jira:gh-sprint' } },
  { id: 'customfield_10100', name: 'Team', custom: true, schema: { type: 'option', custom: 'com.atlassian.jira.plugin.system.customfieldtypes:select' } },
  { id: 'customfield_10101', name: 'Areas', custom: true, schema: { type: 'array', items: 'option', custom: 'com.atlassian.jira.plugin.system.customfieldtypes:multiselect' } },
  { id: 'customfield_10102', name: 'Reviewer', custom: true, schema: { type: 'user', custom: 'com.atlassian.jira.plugin.system.customfieldtypes:userpicker' } },
  { id: 'customfield_10103', name: 'Notes', custom: true, schema: { type: 'string', custom: 'com.atlassian.jira.plugin.system.customfieldtypes:textarea' } },
  { id: 'customfield_10104', name: 'Client', custom: true, schema: { type: 'option-with-child', custom: 'com.atlassian.jira.plugin.system.customfieldtypes:cascadingselect' } },
  { id: 'customfield_10105', name: 'Tags', custom: true, schema: { type: 'array', items: 'string', custom: 'com.atlassian.jira.plugin.system.customfieldtypes:labels' } },
  { id: 'customfield_10106', name: 'Unused select', custom: true, schema: { type: 'option', custom: 'com.atlassian.jira.plugin.system.customfieldtypes:select' } },
];
const RICH = {
  customfield_10020: [{ name: 'Sprint 5', state: 'active', goal: 'GOAL-MUST-NOT-LEAK' }], customfield_10100: { value: 'Core' },
  customfield_10101: [{ value: 'Billing' }, { value: 'Auth' }], customfield_10102: { displayName: 'PERSON-MUST-NOT-LEAK' },
  customfield_10103: 'NOTE-MUST-NOT-LEAK', customfield_10104: { value: 'Acme', child: { value: 'EU' } }, customfield_10105: ['urgent'], labels: ['ui'],
};

test('Jira: the site\'s fields say what can be filtered (versions, sprints, options, labels), never a person or free text', T, async () => {
  const ff = jiraFacetFields(FIELDS);
  const keys = ff.map((f) => f.key);
  for (const k of ['fixVersions', 'customfield_10020', 'customfield_10100', 'customfield_10101', 'customfield_10104', 'customfield_10105', 'status', 'issuetype', 'priority', 'labels', 'components', 'parent']) assert.ok(keys.includes(k), k);
  for (const k of ['customfield_10102', 'customfield_10103']) assert.ok(!keys.includes(k), k);
  assert.equal(ff[0].key, 'fixVersions', 'the fix version first');
  const r = taskRecord(issue('SHOP-12', RICH), { site: SITE, facetFields: ff });
  assert.deepEqual(r.facets.fixVersions, ['3.32.0']);
  assert.deepEqual(r.facets.customfield_10020, ['Sprint 5']);
  assert.deepEqual(r.facets.customfield_10100, ['Core']);
  assert.deepEqual(r.facets.customfield_10101, ['Billing', 'Auth']);
  assert.deepEqual(r.facets.customfield_10104, ['Acme / EU']);
  assert.deepEqual(r.facets.customfield_10105, ['urgent']);
  assert.deepEqual(r.facets.labels, ['ui']);
  assert.deepEqual(r.facets.status, ['Dev In-Progress']);
  assert.deepEqual(r.facets.parent, ['SHOP-1']);
  assert.doesNotMatch(JSON.stringify(r), /MUST-NOT-LEAK/);
  assert.equal(taskRecord(issue('SHOP-12'), { site: SITE }).facets, undefined, 'no fields asked, no facets');
  const f = fakeJira();
  await readJira({ base: SITE, site: SITE, key: 'SHOP', ...CRED, fetchFn: f.fetchFn, facetFields: ff });
  const asked = new URL(f.searches()[0].url).searchParams.get('fields').split(',');
  assert.ok(asked.includes('customfield_10100') && asked.includes('fixVersions') && asked.includes('labels'));
  assert.ok(!asked.includes('customfield_10102') && !asked.includes('customfield_10103'), 'a field it would not keep is not asked for');
});

test('syncVault over Jira: the file declares the facets its tasks use, Fix versions first; the project may pick and order them', T, async () => {
  const pages = { '': { issues: [issue('SHOP-12', { customfield_10100: { value: 'Core' } }), issue('SHOP-13', { fixVersions: [{ name: '3.33.0' }] })] } };
  const v = vault({ shop: jiraYaml() });
  await syncVault({ vault: v, env: ENV, fetchFn: fakeJira({ pages, fields: FIELDS }).fetchFn, now: NOW });
  const y = readBack(v);
  assert.equal(y.facets[0].key, 'fixVersions');
  assert.equal(y.facets[0].label, 'Fix versions');
  const keys = y.facets.map((x) => x.key);
  assert.ok(keys.includes('customfield_10100'));
  assert.ok(!keys.includes('customfield_10106'), 'a field no task of the owner uses is no filter');
  assert.ok(!keys.includes('customfield_10102'));
  assert.deepEqual(y.tasks.find((t) => t.id === 'SHOP-13').facets.fixVersions, ['3.33.0']);
  assert.deepEqual(y.filters, []);
  const picked = vault({ shop: jiraYaml({ tracker: `{ kind: jira, key: SHOP, site: "${SITE}", user_env: J_USER, token_env: J_TOKEN, facets: [Team, fixVersions] }` }) });
  await syncVault({ vault: picked, env: ENV, fetchFn: fakeJira({ pages, fields: FIELDS }).fetchFn, now: NOW });
  assert.deepEqual(readBack(picked).facets.map((x) => x.key), ['customfield_10100', 'fixVersions'], 'by label or key, in that order');
});

test('Jira saved filters: the account\'s favourites, each run with the owner\'s open tasks; a broken one is dropped and said', T, async () => {
  const sent = [];
  const search = (u) => {
    const jql = u.searchParams.get('jql');
    sent.push(jql);
    const ok = (issues) => ({ ok: true, status: 200, json: async () => ({ issues }) });
    if (jql.includes('labels = ui')) return { ok: false, status: 400, json: async () => ({}) };
    if (jql.includes('(issuetype = Bug)')) return ok([issue('SHOP-12')]);
    return ok([issue('SHOP-12'), issue('SHOP-13')]);
  };
  const favourites = [{ id: '1', name: 'My bugs', jql: 'issuetype = Bug ORDER BY created DESC' }, { id: '2', name: 'UI', jql: 'labels = ui' }];
  const v = vault({ shop: jiraYaml() });
  const f = fakeJira({ search, favourites });
  await syncVault({ vault: v, env: ENV, fetchFn: f.fetchFn, now: NOW });
  const y = readBack(v);
  assert.equal(y.tasks.length, 2, 'the list stands whatever a filter does');
  assert.deepEqual(y.filters, [{ name: 'My bugs', ids: ['SHOP-12'] }]);
  assert.match(y.filter_error, /UI/);
  const bug = sent.find((j) => j.includes('(issuetype = Bug)'));
  assert.match(bug, /assignee = currentUser\(\)/, 'a saved filter only narrows the owner\'s own open tasks');
  assert.doesNotMatch(bug, /ORDER BY created/);
  assert.ok(!JSON.stringify(y).includes('issuetype = Bug'), 'the query itself is not kept');
});

test('Jira saved filters: with a board, its quick filters; a board that is not a number is refused before any call', T, async () => {
  const v = vault({ shop: jiraYaml({ tracker: `{ kind: jira, key: SHOP, site: "${SITE}", user_env: J_USER, token_env: J_TOKEN, board: 7 }` }) });
  const f = fakeJira({ quick: [{ id: 1, name: 'Only mine', jql: 'issuetype = Bug' }] });
  await syncVault({ vault: v, env: ENV, fetchFn: f.fetchFn, now: NOW });
  assert.ok(f.calls.some((c) => c.url.includes('/rest/agile/1.0/board/7/quickfilter')));
  assert.ok(!f.calls.some((c) => c.url.includes('/filter/favourite')));
  assert.deepEqual(readBack(v).filters.map((x) => x.name), ['Only mine']);
  const bad = vault({ shop: jiraYaml({ tracker: `{ kind: jira, key: SHOP, site: "${SITE}", user_env: J_USER, token_env: J_TOKEN, board: "7/../x" }` }) });
  const g = fakeJira();
  const r = await syncVault({ vault: bad, env: ENV, fetchFn: g.fetchFn, now: NOW });
  assert.match(r.failed[0].reason, /board/);
  assert.equal(g.calls.length, 0);
});

const CU_FIELDS = [
  { id: 'cf1', name: 'Squad', type: 'drop_down', type_config: { options: [{ id: 'o1', name: 'Alpha', orderindex: 0 }, { id: 'o2', name: 'Beta', orderindex: 1 }] }, value: 1 },
  { id: 'cf2', name: 'Areas', type: 'labels', type_config: { options: [{ id: 'l1', label: 'Agenda' }, { id: 'l2', label: 'Pagamento' }] }, value: ['l2'] },
  { id: 'cf3', name: 'Notes', type: 'text', value: 'NOTE-MUST-NOT-LEAK' },
  { id: 'cf4', name: 'Owner', type: 'users', value: [{ username: 'PERSON-MUST-NOT-LEAK' }] },
  { id: 'cf5', name: 'Phase', type: 'drop_down', type_config: { options: [{ id: 'o9', name: 'Gamma', orderindex: 0 }] }, value: 'o9' },
];

test('ClickUp: a task says its list, folder, tags and option fields, the options naming the value; never a person or text', T, () => {
  const t = cuTask('86abc1', { list: { id: '1', name: 'Sprint 12' }, folder: { name: 'Produto', hidden: false }, tags: [{ name: 'front' }], custom_fields: CU_FIELDS });
  const r = clickupRecord(t, { facets: true });
  assert.deepEqual(r.facets.list, ['Sprint 12']);
  assert.deepEqual(r.facets.folder, ['Produto']);
  assert.deepEqual(r.facets.tags, ['front']);
  assert.deepEqual(r.facets['cf:cf1'], ['Beta']);
  assert.deepEqual(r.facets['cf:cf2'], ['Pagamento']);
  assert.deepEqual(r.facets['cf:cf5'], ['Gamma']);
  assert.deepEqual(r.facets.status, ['em progresso']);
  assert.ok(!('cf:cf3' in r.facets) && !('cf:cf4' in r.facets));
  assert.doesNotMatch(JSON.stringify(r), /MUST-NOT-LEAK/);
  assert.equal(clickupRecord(cuTask('x', { folder: { name: 'hidden', hidden: true } }), { facets: true }).facets.folder, undefined, 'a list with no folder');
});

test('syncVault over ClickUp: the facets its tasks use, and the workspace views kept as the ids of the owner\'s tasks in them', T, async () => {
  const pages = [{ tasks: [cuTask('a1', { list: { name: 'L1' }, custom_fields: CU_FIELDS }), cuTask('a2', { list: { name: 'L2' }, custom_id: 'AG-2' })] }];
  const v = vault({ cu: cuYaml() });
  await syncVault({ vault: v, env: CU_ENV, fetchFn: fakeClickup({ pages, views: [{ id: 'v1', name: 'Sprint board' }, { id: 'v2', name: 'Broken' }], viewTasks: { v1: ['a2', 'zz'] } }).fetchFn, now: NOW });
  const y = readBack(v, 'cu');
  const keys = y.facets.map((x) => x.key);
  assert.ok(keys.includes('list') && keys.includes('cf:cf1'));
  assert.equal(y.facets.find((x) => x.key === 'cf:cf1').label, 'Squad');
  assert.deepEqual(y.filters, [{ name: 'Sprint board', ids: ['AG-2'] }], 'only the owner\'s tasks, by the id the board shows');
  assert.match(y.filter_error, /Broken/);
});

test('ClickUp views: one longer than the pages allowed is dropped and said, never kept short; a doc, chat or form view is not asked', T, async () => {
  const pages = [{ tasks: [cuTask('a1'), cuTask('a2')] }];
  const views = [{ id: 'v1', name: 'Busy', type: 'list' }, { id: 'v2', name: 'Notes', type: 'doc' }, { id: 'v3', name: 'Talk', type: 'conversation' }, { id: 'v4', name: 'Intake', type: 'form' }, { id: 'v5', name: 'Short', type: 'board' }];
  const f = fakeClickup({ pages, views, viewTasks: { v1: { pages: [['zz'], ['a1'], ['a2']] }, v5: { pages: [['a1'], ['a2']] } } });
  const r = await readClickupAll({ team: 123, token: CU_ENV.CU_TOKEN, fetchFn: f.fetchFn, pages: 2, views: true });
  assert.deepEqual(r.filters, [{ name: 'Short', ids: ['CU-a1', 'CU-a2'] }]);
  assert.match(r.error, /Busy/, 'a view cut short would hide the owner\'s tasks on its later pages');
  assert.ok(!f.calls.some((c) => /\/view\/v[234]\//.test(c.url)), 'not a view of tasks');
});

test('a filter error is redacted like any failure: a token in it never reaches the file', T, async () => {
  const v = vault({ cu: cuYaml() });
  const f = fakeClickup({ views: [{ id: 'v1', name: 'Leaky' }] });
  const fetchFn = async (url, opts) => (/\/view\/v1\//.test(String(url)) ? Promise.reject(new Error(`Unexpected token in JSON "${CU_ENV.CU_TOKEN}"`)) : f.fetchFn(url, opts));
  await syncVault({ vault: v, env: CU_ENV, fetchFn, now: NOW });
  const y = readBack(v, 'cu');
  assert.match(y.filter_error, /Leaky/);
  assert.ok(!JSON.stringify(y).includes(CU_ENV.CU_TOKEN));
});

test('Jira: a field the project picks is asked for even when the site has more custom fields than the cap', T, () => {
  const many = Array.from({ length: 60 }, (_, i) => ({ id: `customfield_${20000 + i}`, name: `A${String(i).padStart(2, '0')}`, custom: true, schema: { type: 'option' } }));
  const late = { id: 'customfield_29999', name: 'Zz Squad', custom: true, schema: { type: 'option' } };
  assert.ok(!jiraFacetFields([...many, late]).some((f) => f.key === 'customfield_29999'), 'the cap holds');
  const ff = jiraFacetFields([...many, late], ['zz squad']);
  assert.ok(ff.some((f) => f.key === 'customfield_29999'), 'picked by label');
  assert.ok(jiraFacetFields([...many, late], ['customfield_29999']).some((f) => f.key === 'customfield_29999'), 'picked by key');
});

test('isolation: each project\'s file holds its own source\'s facets and filters, read with its own key', T, async () => {
  const v = vault({ shop: jiraYaml(), cu: cuYaml() });
  const jira = fakeJira({ fields: FIELDS, favourites: [{ id: '1', name: 'Jira only', jql: 'issuetype = Bug' }] });
  const cu = fakeClickup({ pages: [{ tasks: [cuTask('a1', { list: { name: 'L1' } })] }], views: [{ id: 'v1', name: 'ClickUp only' }], viewTasks: { v1: ['a1'] } });
  const fetchFn = (url, opts) => (String(url).startsWith('https://api.clickup.com/') ? cu.fetchFn(url, opts) : jira.fetchFn(url, opts));
  await syncVault({ vault: v, env: { ...ENV, ...CU_ENV }, fetchFn, now: NOW });
  const shop = readBack(v, 'shop');
  const c = readBack(v, 'cu');
  assert.ok(shop.facets.some((x) => x.key === 'fixVersions') && !shop.facets.some((x) => x.key === 'list'));
  assert.ok(c.facets.some((x) => x.key === 'list') && !c.facets.some((x) => x.key === 'fixVersions'));
  assert.deepEqual(shop.filters.map((x) => x.name), ['Jira only']);
  assert.deepEqual(c.filters.map((x) => x.name), ['ClickUp only']);
  for (const call of jira.calls) assert.doesNotMatch(String(call.opts?.headers?.Authorization), /pk_sekret/);
  for (const call of cu.calls) assert.equal(call.opts.headers.Authorization, CU_ENV.CU_TOKEN);
});

// --- Plan 043: the tickets the sessions cite that the owner's list lacks, with whose they are ---------------------------
const tickets = (v, id, names) => { for (const n of names) fs.mkdirSync(path.join(v, 'projects', id, 'tickets', n, 'logs'), { recursive: true }); };

test('plan 043 citedIds: ticket folders of this tracker\'s keys that the list lacks, from every project', T, () => {
  const subjects = ['SHOP-12', 'SHOP-30', 'shop-31', 'pr-shop-app-9', 'plan-043', 'OTHER-5', 'SHOP-30', 'WIP-x', 'adhoc-a-2026-11-01'];
  assert.deepEqual(citedIds(subjects, { kind: 'jira', prefixes: ['shop'], own: new Set(['SHOP-12']) }), ['SHOP-30', 'SHOP-31']);
  assert.deepEqual(citedIds(['CU-86abc', 'CAM-01', 'LEG-1', 'adhoc-x', 'CU-zz!'], { kind: 'clickup', prefixes: ['cam'], own: new Set() }), ['CU-86abc', 'CAM-01']);
  assert.deepEqual(citedIds(subjects, { kind: 'jira', prefixes: [], own: new Set() }), [], 'no key known: nothing is guessed');
});

test('plan 043 syncVault (Jira): each cited ticket says whose it is, by name; a settled one is not read again', T, async () => {
  const v = vault({ shop: jiraYaml(), core: 'id: core\nname: "Core"\nrepos: {}\n' });
  tickets(v, 'shop', ['SHOP-12', 'SHOP-30', 'SHOP-32', 'SHOP-33', 'SHOP-34', 'plan-001']);
  tickets(v, 'core', ['SHOP-31']);
  const done = { name: 'Done', statusCategory: { key: 'done' } };
  const table = {
    'SHOP-30': issue('SHOP-30', { status: done, assignee: { accountId: 'acc-2', displayName: 'Ana Souza', emailAddress: 'ana@acme.test' } }),
    'SHOP-31': issue('SHOP-31', { assignee: { accountId: 'acc-3', displayName: 'Bea Lima' } }),
    'SHOP-32': issue('SHOP-32', { status: done, assignee: { accountId: 'acc-1', displayName: 'Me Person' } }),
    'SHOP-33': issue('SHOP-33', { assignee: null }),
  };
  const make = () => {
    const base = fakeJira();
    const reads = [];
    const fetchFn = async (url, opts) => {
      const m = /\/rest\/api\/3\/issue\/([^/?]+)$/.exec(new URL(url).pathname);
      if (!m) return base.fetchFn(url, opts);
      reads.push(m[1]);
      const body = table[m[1]];
      return { ok: Boolean(body), status: body ? 200 : 404, json: async () => body ?? {} };
    };
    return { fetchFn, reads };
  };
  const first = make();
  await syncVault({ vault: v, env: ENV, fetchFn: first.fetchFn, now: NOW });
  const y = readBack(v);
  const byId = Object.fromEntries((y.cited ?? []).map((c) => [c.id, c]));
  assert.deepEqual(Object.keys(byId).sort(), ['SHOP-30', 'SHOP-31', 'SHOP-32', 'SHOP-33', 'SHOP-34'], 'on the list: not cited');
  assert.deepEqual([byId['SHOP-34'].assignee, byId['SHOP-34'].owner, byId['SHOP-34'].title], [null, null, null], 'unreadable: an id that says nothing, so its turn moves on');
  assert.equal(byId['SHOP-30'].read, NOW.toISOString());
  assert.deepEqual([byId['SHOP-30'].assignee, byId['SHOP-30'].owner, byId['SHOP-30'].category], ['other', 'Ana Souza', 'done']);
  assert.deepEqual([byId['SHOP-31'].assignee, byId['SHOP-31'].owner], ['other', 'Bea Lima'], 'a folder another project holds');
  assert.deepEqual([byId['SHOP-32'].assignee, byId['SHOP-32'].owner], ['me', null], 'yours in Done stays yours');
  assert.deepEqual([byId['SHOP-33'].assignee, byId['SHOP-33'].owner], ['none', null]);
  assert.equal(byId['SHOP-30'].url, `${SITE}/browse/SHOP-30`);
  const text = fs.readFileSync(fileOf(v), 'utf8');
  for (const never of ['ana@acme.test', 'DESCRIPTION-MUST-NOT-LEAK', 'COMMENT-MUST-NOT-LEAK', 'PERSON-MUST-NOT-LEAK']) assert.ok(!text.includes(never), never);
  assert.ok(first.reads.every((k) => /^SHOP-3\d$/.test(k)), 'only cited keys are read');

  const again = make();
  await syncVault({ vault: v, env: ENV, fetchFn: again.fetchFn, now: LATER });
  assert.deepEqual(again.reads.sort(), ['SHOP-31', 'SHOP-33', 'SHOP-34'], 'a settled ticket is kept as held');
  assert.equal(readBack(v).cited.find((c) => c.id === 'SHOP-30').owner, 'Ana Souza');
});

test('plan 043 syncVault (ClickUp): a cited task by its own id or its custom id, mine when one of its assignees is me', T, async () => {
  const v = vault({ cu: cuYaml({ tracker: '{ kind: clickup, team: 123, token_env: CU_TOKEN, key_prefix: CAM }' }) });
  tickets(v, 'cu', ['CU-86abc1', 'CU-b2', 'CAM-01']);
  const base = fakeClickup();
  const asked = [];
  const fetchFn = async (url, opts) => {
    const u = new URL(url);
    const m = /^\/api\/v2\/task\/([^/]+)$/.exec(u.pathname);
    if (!m) return base.fetchFn(url, opts);
    asked.push(`${m[1]}${u.search}`);
    const tasks = {
      b2: cuTask('b2', { assignees: [{ id: 5, username: 'Ana Souza', email: 'ana@acme.test' }] }),
      'CAM-01': cuTask('c3', { custom_id: 'CAM-01', status: { status: 'complete', type: 'closed' }, assignees: [{ id: 5, username: 'Ana Souza' }, { id: 77, username: 'Me' }] }),
    };
    const body = tasks[m[1]];
    return { ok: Boolean(body), status: body ? 200 : 404, json: async () => body ?? {} };
  };
  await syncVault({ vault: v, env: CU_ENV, fetchFn, now: NOW });
  const byId = Object.fromEntries((readBack(v, 'cu').cited ?? []).map((c) => [c.id, c]));
  assert.deepEqual(Object.keys(byId).sort(), ['CAM-01', 'CU-b2'], 'the task on the list is not cited');
  assert.deepEqual([byId['CU-b2'].assignee, byId['CU-b2'].owner], ['other', 'Ana Souza']);
  assert.deepEqual([byId['CAM-01'].assignee, byId['CAM-01'].category], ['me', 'done']);
  assert.ok(asked.includes('CAM-01?custom_task_ids=true&team_id=123') && asked.includes('b2'), asked.join(' '));
  assert.ok(!fs.readFileSync(fileOf(v, 'cu'), 'utf8').includes('ana@acme.test'));
});

test('plan 043 cited reads: at most 40 a sync, the never read and longest unread first; a failed identity keeps the held list', T, async () => {
  const v = vault({ shop: jiraYaml() });
  const keys = Array.from({ length: 45 }, (_, i) => `SHOP-${100 + i}`);
  tickets(v, 'shop', keys);
  let reads = [];
  let myselfOk = true;
  const base = fakeJira();
  const fetchFn = async (url, opts) => {
    const p = new URL(url).pathname;
    if (p.endsWith('/rest/api/3/myself') && !myselfOk) return { ok: false, status: 401, json: async () => ({}) };
    const m = /\/rest\/api\/3\/issue\/([^/?]+)$/.exec(p);
    if (!m) return base.fetchFn(url, opts);
    reads.push(m[1]);
    return { ok: true, status: 200, json: async () => issue(m[1], { assignee: { accountId: 'acc-2', displayName: 'Ana Souza' } }) };
  };
  await syncVault({ vault: v, env: ENV, fetchFn, now: NOW });
  assert.equal(reads.length, 40, 'the budget');
  const first = new Set(reads);
  reads = [];
  await syncVault({ vault: v, env: ENV, fetchFn, now: LATER });
  const left = keys.filter((k) => !first.has(k));
  assert.deepEqual(reads.slice(0, left.length).sort(), left.sort(), 'the five never read come first');
  assert.equal(readBack(v).cited.length, 45);

  myselfOk = false;
  reads = [];
  await syncVault({ vault: v, env: ENV, fetchFn, now: new Date('2026-11-08T14:00:00Z') });
  assert.equal(readBack(v).cited.length, 45, 'the held list stays');
});

test('plan 043 ClickUp: an own id only from this project\'s folders; a task of another workspace is never kept', T, async () => {
  assert.deepEqual(citedIds(['CU-aa', 'CU-bb'], { kind: 'clickup', prefixes: [], home: new Set(['CU-aa']) }), ['CU-aa']);
  const v = vault({ cu: cuYaml(), other: cuYaml({ id: 'other', tracker: '{ kind: clickup, team: 999, token_env: CU_OTHER }' }) });
  tickets(v, 'cu', ['CU-x1', 'CU-86abc1']);
  tickets(v, 'other', ['CU-y2']);
  const base = fakeClickup();
  const asked = [];
  const fetchFn = async (url, opts) => {
    const m = /^\/api\/v2\/task\/([^/]+)$/.exec(new URL(url).pathname);
    if (!m) return base.fetchFn(url, opts);
    asked.push(m[1]);
    return { ok: true, status: 200, json: async () => cuTask(m[1], { team_id: '555', assignees: [{ id: 5, username: 'Ana Souza' }] }) };
  };
  await syncVault({ vault: v, env: CU_ENV, fetchFn, now: NOW, project: 'cu' });
  assert.deepEqual(asked, ['x1'], 'another project\'s own id is not read; the listed task (86abc1) is not cited');
  assert.deepEqual(readBack(v, 'cu').cited.map((c) => [c.id, c.assignee]), [['CU-x1', null]], 'workspace 555 is not 123: nothing of it kept');
});

// --- plan 063 S1: the board's own columns --------------------------------------------------------------------------------
const BOARD_CONFIG = { columnConfig: { columns: [
  { name: 'To Do', statuses: [{ id: '1' }, { id: '2' }] },
  { name: 'In Progress', statuses: [{ id: '3' }] },
  { name: 'Waiting PR Review', statuses: [{ id: '4' }] },
  { name: 'Empty', statuses: [] },
  { name: 'Done', statuses: [{ id: '5' }, { id: '99' }] },
] } };
const PROJECT_STATUSES = [
  { name: 'Bug', statuses: [{ id: '1', name: 'Triage' }, { id: '2', name: 'Tarefas pendentes' }, { id: '3', name: 'Dev In-Progress' }] },
  { name: 'Story', statuses: [{ id: '2', name: 'Tarefas pendentes' }, { id: '4', name: 'Waiting PR Review' }, { id: '5', name: 'Concluído' }] },
];
const boardYaml = (board = 7) => jiraYaml({ tracker: `{ kind: jira, key: SHOP, site: "${SITE}", user_env: J_USER, token_env: J_TOKEN, columns_board: ${board} }` });

test('plan 063 S1: with columns_board, its columns in its order, each with its status names; a status the project lacks is dropped', T, async () => {
  const v = vault({ shop: boardYaml() });
  const f = fakeJira({ config: BOARD_CONFIG, statuses: PROJECT_STATUSES });
  const r = await syncVault({ vault: v, env: ENV, fetchFn: f.fetchFn, now: NOW });
  assert.equal(r.failed.length, 0);
  assert.deepEqual(readBack(v).columns, [
    { name: 'To Do', statuses: ['Triage', 'Tarefas pendentes'] },
    { name: 'In Progress', statuses: ['Dev In-Progress'] },
    { name: 'Waiting PR Review', statuses: ['Waiting PR Review'] },
    { name: 'Empty', statuses: [] },
    { name: 'Done', statuses: ['Concluído'] },
  ]);
  assert.ok(f.calls.some((c) => c.url === `${SITE}/rest/agile/1.0/board/7/configuration`));
  assert.ok(f.calls.some((c) => c.url === `${SITE}/rest/api/3/project/SHOP/statuses`));
});

test('plan 063 S1: no board means no columns and no board call; a failed read of the columns keeps the list and says why', T, async () => {
  const v = vault({ shop: jiraYaml() });
  const f = fakeJira();
  await syncVault({ vault: v, env: ENV, fetchFn: f.fetchFn, now: NOW });
  assert.deepEqual(readBack(v).columns, []);
  assert.ok(!f.calls.some((c) => c.url.includes('/configuration')));

  const b = vault({ shop: boardYaml() });
  const r = await syncVault({ vault: b, env: ENV, fetchFn: fakeJira({ config: null, statuses: PROJECT_STATUSES }).fetchFn, now: NOW });
  assert.equal(r.failed.length, 0, 'the columns never fail the list');
  const y = readBack(b);
  assert.deepEqual(y.columns, []);
  assert.deepEqual(y.tasks.map((t) => t.id), ['SHOP-12']);
  assert.match(y.columns_error, /board columns: Jira answered 404/);
  assert.equal(y.filter_error, null, 'v1\'s filters never report the columns');
});

test('plan 063 S1: an answer without columns is a failure of the columns only, and a failed list keeps the last columns', T, async () => {
  const v = vault({ shop: boardYaml() });
  await syncVault({ vault: v, env: ENV, fetchFn: fakeJira({ config: { columnConfig: {} }, statuses: PROJECT_STATUSES }).fetchFn, now: NOW });
  assert.match(readBack(v).columns_error, /board columns: Jira answered without columns/);

  await syncVault({ vault: v, env: ENV, fetchFn: fakeJira({ config: BOARD_CONFIG, statuses: PROJECT_STATUSES }).fetchFn, now: NOW });
  assert.equal(readBack(v).columns.length, 5);
  await syncVault({ vault: v, env: ENV, fetchFn: fakeJira({ myself: { status: 500, body: {} } }).fetchFn, now: LATER });
  const y = readBack(v);
  assert.ok(y.error, 'the list failed');
  assert.equal(y.columns.length, 5, 'the last columns stay with the last list');
});

test('plan 063 review: columns_board leaves the quick filters to board, and one that is not a number is refused before any call', T, async () => {
  const v = vault({ shop: boardYaml() });
  const f = fakeJira({ config: BOARD_CONFIG, statuses: PROJECT_STATUSES });
  await syncVault({ vault: v, env: ENV, fetchFn: f.fetchFn, now: NOW });
  assert.ok(!f.calls.some((c) => c.url.includes('/quickfilter')), 'no board: the favourite filters, as before');
  assert.ok(f.calls.some((c) => c.url.includes('/filter/favourite')));
  const g = fakeJira();
  const r = await syncVault({ vault: vault({ shop: boardYaml('"7/../x"') }), env: ENV, fetchFn: g.fetchFn, now: NOW });
  assert.match(r.failed[0].reason, /columns_board/);
  assert.equal(g.calls.length, 0);
});

// --- plan 063 S5: a ClickUp list's statuses as the board's columns ----------------------------------------------------------
const LIST_STATUSES = { id: '901', name: 'Sprint list', statuses: [
  { status: 'done', orderindex: 3, type: 'closed', color: '#000' },
  { status: 'to do', orderindex: 0, type: 'open', color: '#000' },
  { status: 'code review', orderindex: 2, type: 'custom', color: '#000' },
  { status: 'in progress', orderindex: 1, type: 'custom', color: '#000' },
  { orderindex: 4, type: 'custom' },
] };
const cuListYaml = (list = 901) => cuYaml({ tracker: `{ kind: clickup, team: 123, token_env: CU_TOKEN, columns_list: ${list} }` });

test('plan 063 S5: with columns_list, the list\'s statuses in their order, one column each; none without one', T, async () => {
  const v = vault({ cu: cuListYaml() });
  const f = fakeClickup({ lists: { 901: LIST_STATUSES } });
  const r = await syncVault({ vault: v, env: CU_ENV, fetchFn: f.fetchFn, now: NOW });
  assert.equal(r.failed.length, 0);
  assert.deepEqual(readBack(v, 'cu').columns, [
    { name: 'to do', statuses: ['to do'] },
    { name: 'in progress', statuses: ['in progress'] },
    { name: 'code review', statuses: ['code review'] },
    { name: 'done', statuses: ['done'] },
  ]);
  assert.ok(f.calls.some((c) => c.url === 'https://api.clickup.com/api/v2/list/901'));
  assert.ok(f.calls.every((c) => c.url.startsWith('https://api.clickup.com/api/v2/')));

  const n = vault({ cu: cuYaml() });
  const g = fakeClickup();
  await syncVault({ vault: n, env: CU_ENV, fetchFn: g.fetchFn, now: NOW });
  assert.deepEqual(readBack(n, 'cu').columns, []);
  assert.ok(!g.calls.some((c) => c.url.includes('/list/')));
});

test('plan 063 S5: a failed list read keeps the tasks and says why; a columns_list that is not a number is refused before any call', T, async () => {
  const v = vault({ cu: cuListYaml() });
  const r = await syncVault({ vault: v, env: CU_ENV, fetchFn: fakeClickup().fetchFn, now: NOW });
  assert.equal(r.failed.length, 0, 'the columns never fail the list');
  const y = readBack(v, 'cu');
  assert.deepEqual(y.columns, []);
  assert.equal(y.tasks.length, 1);
  assert.match(y.columns_error, /list columns: ClickUp answered 404/);
  assert.doesNotMatch(JSON.stringify(y), /sekret/);

  const g = fakeClickup();
  const bad = await syncVault({ vault: vault({ cu: cuListYaml('"9/../x"') }), env: CU_ENV, fetchFn: g.fetchFn, now: NOW });
  assert.match(bad.failed[0].reason, /columns_list/);
  assert.equal(g.calls.length, 0);
});

// --- plan 063 S1b: each task's open sprint ----------------------------------------------------------------------------------
const SPRINT_FIELD = { id: 'customfield_10003', name: 'Sprint', custom: true, schema: { type: 'array', items: 'json', custom: 'com.pyxis.greenhopper.jira:gh-sprint' } };
const sprint = (id, state, name = `Sprint ${id}`) => ({ id, name, state, boardId: 7, goal: 'GOAL-MUST-NOT-LEAK' });

test('plan 063 S1b: a task keeps its active sprint, else its nearest future one, never a closed one or the goal', T, () => {
  const rec = (s) => taskRecord(issue('SHOP-1', { customfield_10003: s }), { site: SITE, sprintField: 'customfield_10003' });
  assert.deepEqual(rec([sprint(6, 'closed'), sprint(7, 'active')]).sprint, { name: 'Sprint 7', state: 'active' });
  assert.deepEqual(rec([sprint(9, 'future'), sprint(8, 'future'), sprint(6, 'closed')]).sprint, { name: 'Sprint 8', state: 'future' });
  assert.equal(rec([sprint(6, 'closed')]).sprint, null);
  assert.equal(rec(null).sprint, null);
  assert.equal(taskRecord(issue('SHOP-1', { customfield_10003: [sprint(7, 'active')] }), { site: SITE }).sprint, null, 'no sprint field known, no sprint');
  assert.ok(!JSON.stringify(rec([sprint(7, 'active')])).includes('GOAL-MUST-NOT-LEAK'));
});

test('plan 063 S1b: the sync finds the site\'s sprint field by its schema, asks for it, and writes each task\'s sprint', T, async () => {
  const v = vault({ shop: jiraYaml() });
  const f = fakeJira({ fields: [SPRINT_FIELD], pages: { '': { issues: [issue('SHOP-1', { customfield_10003: [sprint(7, 'active')] }), issue('SHOP-2', { customfield_10003: [] })] } } });
  await syncVault({ vault: v, env: ENV, fetchFn: f.fetchFn, now: NOW });
  const y = readBack(v);
  assert.deepEqual(y.tasks.map((t) => t.sprint), [{ name: 'Sprint 7', state: 'active' }, null]);
  assert.ok(f.searches().every((c) => new URL(c.url).searchParams.get('fields').split(',').includes('customfield_10003')));
});
