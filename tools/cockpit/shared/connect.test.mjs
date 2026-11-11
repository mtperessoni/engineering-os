// What the board tells the owner to do to connect a project's tracker (owner, 2026-11-11): each project its own source and
// its own keys, and a guide in steps, never a bare error.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SECRETS_PATH, connectSteps, sourceWhere } from './connect.mjs';

const T = { timeout: 5000 };
const JIRA = { kind: 'jira', key: 'SHOP', site: 'https://acme.atlassian.net', user_env: 'ACME_JIRA_USER', token_env: 'ACME_JIRA_TOKEN' };

test('a source says where it reads and with which keys, never a value', T, () => {
  assert.deepEqual(sourceWhere(JIRA), { where: 'acme.atlassian.net', keys: ['ACME_JIRA_USER', 'ACME_JIRA_TOKEN'] });
  assert.deepEqual(sourceWhere({ kind: 'clickup', team: '9012', token_env: 'AGORA_CLICKUP_TOKEN' }), { where: 'ClickUp workspace 9012', keys: ['AGORA_CLICKUP_TOKEN'] });
  assert.deepEqual(sourceWhere({ kind: 'clickup' }), { where: null, keys: [] });
  assert.deepEqual(sourceWhere({ kind: 'jira', site: 'not a url' }), { where: null, keys: [] });
});

test('Jira: the steps say what is done and what is left, in order, with the file and the line', T, () => {
  const steps = connectSteps({ tracker: JIRA, egress: ['model'], secrets: new Set(['ACME_JIRA_USER', 'ACME_JIRA_TOKEN']), dir: 'shop' });
  assert.deepEqual(steps.map((s) => s.done), [true, true, false, false]);
  assert.match(steps[0].text, /projects\/shop\/project\.yaml/);
  assert.match(steps[1].text, new RegExp(SECRETS_PATH.replace(/[.]/g, '\\.')));
  assert.match(steps[1].text, /never .*chat/i);
  assert.match(steps[2].text, /"tracker:jira-api"/);
  assert.match(steps[2].text, /your yes/);
  assert.match(steps[3].text, /Refresh/);
  const missing = connectSteps({ tracker: { kind: 'jira' }, egress: [], secrets: new Set(), dir: 'shop' });
  assert.deepEqual(missing.map((s) => s.done), [false, false, false, false]);
  assert.match(missing[1].text, /<NAME>_TOKEN/, 'with no key named yet, the step shows the shape');
});

test('ClickUp: the workspace id and one key; an unknown kind says it has no adapter', T, () => {
  const steps = connectSteps({ tracker: { kind: 'clickup' }, egress: ['mcp:clickup'], secrets: new Set(), dir: 'b' });
  assert.equal(steps.length, 4);
  assert.match(steps[0].text, /team: <workspace id>/);
  assert.match(steps[0].text, /app\.clickup\.com/);
  assert.match(steps[2].text, /"tracker:clickup-api"/);
  const done = connectSteps({ tracker: { kind: 'clickup', team: '9', token_env: 'B_CU' }, egress: ['tracker:clickup-api'], secrets: new Set(['B_CU']), dir: 'b' });
  assert.deepEqual(done.map((s) => s.done), [true, true, true, false]);
  const other = connectSteps({ tracker: { kind: 'linear' }, egress: [], secrets: new Set(), dir: 'z' });
  assert.equal(other.length, 1);
  assert.match(other[0].text, /no adapter for linear/);
});

test('a key another company\'s project uses is a step of its own, first', T, () => {
  const error = 'not connected: ACME_JIRA_TOKEN is also bound by project "crm" of another work context';
  const steps = connectSteps({ tracker: JIRA, egress: ['tracker:jira-api'], secrets: new Set(['ACME_JIRA_USER', 'ACME_JIRA_TOKEN']), dir: 'shop', error });
  assert.equal(steps[0].done, false);
  assert.match(steps[0].text, /crm/);
  assert.match(steps[0].text, /own/);
});

test('review 1: a Jira binding with a bad site still shows its key names', T, () => {
  assert.deepEqual(sourceWhere({ kind: 'jira', site: 'not a url', user_env: 'U', token_env: 'K' }), { where: null, keys: ['U', 'K'] });
});
