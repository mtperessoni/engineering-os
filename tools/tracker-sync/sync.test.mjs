// Tests for tools/tracker-sync/sync.mjs (plan 027 slice 1). Offline: a fake HTTP and a temporary Vault, no network.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { TRACKER_FILE, clickupRecord, jiraBaseRefusal, readClickup, readJira, syncVault, taskRecord, withSecrets } from './sync.mjs';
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
function fakeJira({ pages = { '': { issues: [issue('SHOP-12')] } }, myself = { status: 200, body: { accountId: 'acc-1' } }, search } = {}) {
  const calls = [];
  const answer = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
  const fetchFn = async (url, opts) => {
    calls.push({ url: String(url), opts });
    const u = new URL(url);
    if (u.pathname.endsWith('/rest/api/3/myself')) return answer(myself.status, myself.body);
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
  });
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
  for (const never of ['MUST-NOT-LEAK', 'person@acme.test', 'secret release note', 'The parent epic text', ENV.J_TOKEN, ENV.J_USER]) assert.ok(!text.includes(never), never);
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
  const v = vault({ shop: jiraYaml(), other: jiraYaml({ id: 'other' }) });
  const f = fakeJira();
  const r = await syncVault({ vault: v, env: ENV, fetchFn: f.fetchFn, now: NOW, project: 'other', dryRun: true });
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
function fakeClickup({ pages = [{ tasks: [cuTask('86abc1')] }], user = { status: 200, body: { user: { id: 77, username: 'PERSON-MUST-NOT-LEAK' } } } } = {}) {
  const calls = [];
  const answer = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
  const fetchFn = async (url, opts) => {
    calls.push({ url: String(url), opts });
    const u = new URL(url);
    if (u.pathname === '/api/v2/user') return answer(user.status, user.body);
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
