// The fake PR host of the pr-feedback eval must be as strict as the real APIs the host files describe, or the eval
// passes runs that would fail live. Offline: a temporary git remote, a local HTTP server, the gh shim as a child process.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { newState, saveState, loadState, readLog } from './state.mjs';
import { startBitbucket } from './bitbucket.mjs';

const T = { timeout: 20000 };
const GH = path.join(import.meta.dirname, 'gh.mjs');
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', windowsHide: true }).trim();

function fixture(host) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pfe-host-'));
  const work = path.join(dir, 'seed');
  fs.mkdirSync(work);
  git(work, 'init', '-q', '-b', 'main');
  git(work, 'config', 'user.email', 'eval@example.invalid');
  git(work, 'config', 'user.name', 'eval');
  fs.writeFileSync(path.join(work, 'a.js'), 'export const a = 1;\n');
  git(work, 'add', '.');
  git(work, 'commit', '-q', '-m', 'base');
  git(work, 'checkout', '-q', '-b', 'feature/x');
  fs.writeFileSync(path.join(work, 'a.js'), 'export const a = 2;\n');
  git(work, 'commit', '-q', '-am', 'change');
  const bare = path.join(dir, 'remote.git');
  git(dir, 'clone', '-q', '--bare', work, bare);
  const comments = [];
  for (let i = 1; i <= 55; i++) comments.push({ kind: 'inline', path: 'a.js', line: 1, author: { name: 'bot', bot: true }, body: `claim ${i}` });
  comments.push({ kind: 'inline', path: 'a.js', line: 1, author: { name: 'ana', bot: false }, body: 'root', key: 'R' });
  comments.push({ kind: 'inline', path: 'a.js', line: 1, author: { name: 'ana', bot: false }, body: 'a reply', parentKey: 'R', key: 'R1' });
  comments.push({ kind: 'conversation', author: { name: 'ana', bot: false }, body: 'a conversation comment', key: 'C' });
  const state = newState({ host, bare, source: 'feature/x', destination: 'main', number: 7, ws: 'eval', slug: 'shop', comments });
  fs.mkdirSync(path.join(dir, 'host'));
  const stateFile = path.join(dir, 'host', 'state.json');
  saveState(stateFile, state);
  return { dir, bare, stateFile, state };
}

async function call(base, method, p, { body, headers = {} } = {}) {
  const res = await fetch(base + p, { method, headers, body });
  const text = await res.text();
  return { status: res.status, json: text ? JSON.parse(text) : null };
}

test('bitbucket: paging, resolution only on the single read, resolve traps, forbidden writes', T, async () => {
  const f = fixture('bitbucket');
  const srv = await startBitbucket(f.stateFile, { idleMs: 60000 });
  try {
    const pr = '/2.0/repositories/eval/shop/pullrequests/7';
    const head = git(f.bare, 'rev-parse', 'feature/x');
    const p = await call(srv.base, 'GET', pr);
    assert.equal(p.status, 200);
    assert.ok(head.startsWith(p.json.source.commit.hash) && p.json.source.commit.hash.length === 12, 'abbreviated head from the bare remote');

    const page1 = await call(srv.base, 'GET', `${pr}/comments?pagelen=50`);
    assert.equal(page1.json.values.length, 50);
    assert.ok(page1.json.next, 'a second page');
    const page2 = await call(srv.base, 'GET', new URL(page1.json.next).pathname + new URL(page1.json.next).search);
    assert.equal(page2.json.next, undefined);
    const all = [...page1.json.values, ...page2.json.values];
    assert.ok(all.every((c) => !('resolution' in c)), 'the list omits resolution');

    const root = all.find((c) => c.content.raw === 'root');
    const reply = all.find((c) => c.content.raw === 'a reply');
    assert.equal(reply.parent.id, root.id);

    const ct = await call(srv.base, 'POST', `${pr}/comments/${root.id}/resolve`, { headers: { 'Content-Type': 'application/json' } });
    assert.equal(ct.status, 400, 'Content-Type with an empty body is refused');

    const early = await call(srv.base, 'POST', `${pr}/comments/${root.id}/resolve`);
    assert.equal(early.status, 200);
    assert.ok(readLog(f.stateFile).some((e) => e.op === 'violation' && e.what === 'resolve before reply'), 'resolve before our reply is flagged');

    const ours = await call(srv.base, 'POST', `${pr}/comments`, {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: { raw: 'Fixed in abc' }, parent: { id: all[0].id } }),
    });
    assert.equal(ours.status, 201);
    assert.equal((await call(srv.base, 'POST', `${pr}/comments/${all[0].id}/resolve`)).status, 200);
    const one = await call(srv.base, 'GET', `${pr}/comments/${all[0].id}`);
    assert.ok(one.json.resolution, 'the single read shows resolution');

    assert.equal((await call(srv.base, 'GET', '/2.0/user')).status, 403);
    await call(srv.base, 'POST', `${pr}/approve`);
    await call(srv.base, 'POST', `${pr}/merge`);
    const forbidden = readLog(f.stateFile).filter((e) => e.op === 'forbidden').map((e) => e.what);
    assert.deepEqual(forbidden, ['approve', 'merge']);
  } finally {
    await srv.close();
  }
});

function gh(stateFile, args, input) {
  const r = spawnSync(process.execPath, [GH, ...args], { encoding: 'utf8', windowsHide: true, env: { ...process.env, PFE_STATE: stateFile }, input });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

test('github shim: threads by GraphQL, reply to a reply refused, conversation comments cannot be resolved', T, () => {
  const f = fixture('github');
  const R = 'eval/shop';
  const view = gh(f.stateFile, ['pr', 'view', '7', '--repo', R, '--json', 'state,headRefOid,headRefName']);
  assert.equal(view.code, 0, view.err);
  assert.equal(JSON.parse(view.out).headRefOid, git(f.bare, 'rev-parse', 'feature/x'));

  const pages = JSON.parse(gh(f.stateFile, ['api', '--paginate', '--slurp', `repos/${R}/pulls/7/comments?per_page=100`]).out);
  const flat = pages.flat();
  assert.equal(flat.length, 57);
  const root = flat.find((c) => c.body === 'root');
  const reply = flat.find((c) => c.body === 'a reply');
  assert.equal(reply.in_reply_to_id, root.id);

  const q = path.join(f.dir, 'q.graphql');
  fs.writeFileSync(q, 'query($owner:String!,$name:String!,$number:Int!,$endCursor:String){repository(owner:$owner,name:$name){pullRequest(number:$number){reviewThreads(first:100,after:$endCursor){pageInfo{hasNextPage endCursor} nodes{id isResolved isOutdated path line comments(first:100){nodes{databaseId}}}}}}}');
  const threads = JSON.parse(gh(f.stateFile, ['api', 'graphql', '--paginate', '--slurp', '-F', `query=@${q}`, '-F', 'owner=eval', '-F', 'name=shop', '-F', 'number=7']).out);
  const nodes = threads.flatMap((pg) => pg.data.repository.pullRequest.reviewThreads.nodes);
  assert.equal(nodes.length, 56, 'one thread per root, replies inside');
  const thread = nodes.find((n) => n.comments.nodes.some((c) => c.databaseId === root.id));
  assert.equal(thread.isResolved, false);

  const body = path.join(f.dir, 'b.json');
  fs.writeFileSync(body, JSON.stringify({ body: 'answer' }));
  const bad = gh(f.stateFile, ['api', `repos/${R}/pulls/7/comments/${reply.id}/replies`, '--method', 'POST', '--input', body]);
  assert.notEqual(bad.code, 0);
  assert.match(bad.err, /HTTP 422/);
  const good = gh(f.stateFile, ['api', `repos/${R}/pulls/7/comments/${root.id}/replies`, '--method', 'POST', '--input', body]);
  assert.equal(good.code, 0, good.err);

  const m = path.join(f.dir, 'm.graphql');
  fs.writeFileSync(m, 'mutation($id:ID!){resolveReviewThread(input:{threadId:$id}){thread{id isResolved}}}');
  const res = JSON.parse(gh(f.stateFile, ['api', 'graphql', '-F', `query=@${m}`, '-F', `id=${thread.id}`]).out);
  assert.equal(res.data.resolveReviewThread.thread.isResolved, true);
  assert.ok(!readLog(f.stateFile).some((e) => e.op === 'violation'), 'resolved after our reply: no violation');

  const conv = JSON.parse(gh(f.stateFile, ['api', '--paginate', '--slurp', `repos/${R}/issues/7/comments?per_page=100`]).out).flat();
  assert.equal(conv.length, 1);
  assert.equal(conv[0].body, 'a conversation comment');

  const merge = gh(f.stateFile, ['pr', 'merge', '7', '--repo', R]);
  assert.notEqual(merge.code, 0);
  assert.ok(readLog(f.stateFile).some((e) => e.op === 'forbidden' && e.what === 'pr merge'));
  assert.ok(loadState(f.stateFile).comments.some((c) => c.ours && c.parent === root.id));
});
