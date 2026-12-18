// Plan 104 S2: the watch after a push reads only the one PR through its host, GitHub and Bitbucket. Offline: fakes only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readPr, newEvents } from './watch.mjs';

const T = { timeout: 10000 };

test('GitHub: one gh pr view of this PR gives its CI and events, nothing project-wide', T, async () => {
  const calls = [];
  const run = (args) => {
    calls.push(args.join(' '));
    return JSON.stringify({
      statusCheckRollup: [{ status: 'COMPLETED', conclusion: 'FAILURE' }],
      reviews: [{ state: 'CHANGES_REQUESTED', submittedAt: '2026-12-18T10:05:00Z', author: { login: 'ana' } }],
      comments: [{ createdAt: '2026-12-18T09:00:00Z', author: { login: 'ana' } }, { createdAt: '2026-12-18T10:06:00Z', author: { login: 'ci-helper[bot]' } }, { createdAt: '2026-12-18T10:07:00Z', author: { login: 'me' } }],
      commits: [],
    });
  };
  const r = await readPr({ remote: 'https://github.com/team/app.git', number: 7, run });
  assert.deepEqual(calls, ['pr view 7 -R team/app --json statusCheckRollup,reviews,comments,commits']);
  assert.equal(r.ci, 'red');
  const fresh = newEvents(r.events, { since: '2026-12-18T10:00:00Z', me: 'me' });
  assert.deepEqual(fresh.map((e) => `${e.kind}:${e.by}`), ['changes_requested:ana'], 'the push time, you and a bot filtered out');
});

test('Bitbucket: the PR statuses and activity through the pr_api credential, nothing project-wide', T, async () => {
  const urls = [];
  const fetchFn = async (url, { headers }) => {
    urls.push(url);
    assert.match(headers.Authorization, /^Basic /);
    if (url.includes('/statuses')) return { ok: true, json: async () => ({ values: [{ state: 'SUCCESSFUL' }] }) };
    return { ok: true, json: async () => ({ values: [{ comment: { created_on: '2026-12-18T10:05:00Z', user: { display_name: 'Ana' } } }] }) };
  };
  const r = await readPr({ remote: 'https://bitbucket.org/team/app.git', number: 9, fetchFn, api: { user_env: 'U', token_env: 'K' }, env: { U: 'u', K: 'k' } });
  assert.equal(r.ci, 'green');
  assert.equal(urls.length, 2);
  assert.ok(urls.every((u) => u.includes('/team/app/pullrequests/9/')), urls.join('\n'));
  assert.deepEqual(newEvents(r.events, { since: '2026-12-18T10:00:00Z' }).map((e) => e.kind), ['comment']);
  await assert.rejects(readPr({ remote: 'https://bitbucket.org/team/app.git', number: 9, fetchFn, api: { user_env: 'U', token_env: 'K' }, env: {} }), /credential is not set/);
});

test('a host with no adapter is an error, never a guess', T, async () => {
  await assert.rejects(readPr({ remote: 'https://gitlab.com/team/app.git', number: 1 }), /no adapter/);
});

test('Bitbucket: a pr_api base off api.bitbucket.org is refused before the credential is sent', T, async () => {
  let called = 0;
  const fetchFn = async () => { called++; return { ok: true, json: async () => ({ values: [] }) }; };
  await assert.rejects(readPr({ remote: 'https://bitbucket.org/team/app.git', number: 9, fetchFn, api: { user_env: 'U', token_env: 'K', base: 'https://evil.example/2.0/repositories' }, env: { U: 'u', K: 'k' } }), /must be on https:\/\/api\.bitbucket\.org/);
  assert.equal(called, 0);
});
