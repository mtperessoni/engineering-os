// Offline tests for tools/hooks/route-hint.mjs (plan 003 W3.3): the 20-prompt routing set and the hook contract.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { route } from './route-hint.mjs';

const T = { timeout: 20000 };
const SCRIPT = path.join(import.meta.dirname, 'route-hint.mjs');

// Phrasings taken from the playbooks' descriptions and the owner's recorded requests (use-case scan).
const SET = [
  ['faça o diagnóstico do problema https://acme.atlassian.net/browse/ABC-5461', 'bug-resolution'],
  ['tente reproduzir com testes e2e ABC-123 e valide comigo, não precisa implementar', 'bug-resolution'],
  ["help me diagnose ABC-77, don't change anything yet: is it the UI, the BFF or the service?", 'bug-resolution'],
  ['ABC-901 esse último PR quebrou os estilos, mapeie e corrija', 'bug-resolution'],
  ['QA reopened ABC-12: the save button throws an exception', 'bug-resolution'],
  ['ABC-5558 crie o plano e valide comigo', 'feature-development'],
  ['implement ABC-300: new filter on the rooms list', 'feature-development'],
  ['ABC-42 adicionar campo de VIP na reserva', 'feature-development'],
  ['https://bitbucket.org/acme/web/pull-requests/5874 review detalhado, teve muitas mudanças', 'pr-review'],
  ['revisa de novo, ele subiu as correções https://github.com/acme/web/pull/12', 'pr-review'],
  ['https://github.com/acme/web/pull/88', 'pr-review'],
  ['address the comments https://bitbucket.org/acme/web/pull-requests/5713', 'pr-feedback'],
  ['responder os comentários do meu PR https://github.com/acme/web/pull/7', 'pr-feedback'],
  ['resolve the review threads on https://github.com/acme/api/pull/31', 'pr-feedback'],
  ['/bug-resolution ABC-1', null],
  ['what does the run contract say about baselines?', null],
  ['refactor the ledger script for readability', null],
  ['explain this error message to me', null],
  ['ABC-77', 'bug-resolution or feature-development'],
  ['', null],
];

test('the routing set: every prompt routed to the expected playbook, none routed when there is no signal', T, () => {
  const wrong = SET.filter(([p, want]) => route(p) !== want).map(([p, want]) => `${want} <- ${p} (got ${route(p)})`);
  assert.deepEqual(wrong, [], 'misrouted');
  for (const [p, want] of SET) if (want === null) assert.equal(route(p), null, `no signal: ${p}`);
});

test('hook contract: prints one hint line for a match, nothing otherwise, and never fails', T, () => {
  const run = (input) => spawnSync(process.execPath, [SCRIPT], { input, encoding: 'utf8' });
  let r = run(JSON.stringify({ prompt: 'address the comments https://github.com/acme/web/pull/7' }));
  assert.equal(r.status, 0);
  assert.match(r.stdout, /^Routing hint \(engineering-os\): this request matches \/pr-feedback\./);
  r = run(JSON.stringify({ prompt: 'hello' }));
  assert.equal(r.status, 0); assert.equal(r.stdout, '');
  r = run('not json');
  assert.equal(r.status, 0, 'fails open'); assert.equal(r.stdout, '');
});

test('rule IDs and encodings are not ticket keys; GitLab merge requests route (review round 1)', T, () => {
  for (const p of ['why does R-OPS-01 fail here', 'is the file UTF-8?', 'compute the SHA-256', 'read ADR-0013', 'apply OD-12 and DOD-5']) assert.equal(route(p), null, p);
  assert.equal(route('https://gitlab.com/acme/web/-/merge_requests/42'), 'pr-review');
});
