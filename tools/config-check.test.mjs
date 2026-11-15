import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { checkConfig, readProjects, credentialNames, mcpServerNames } from './config-check.mjs';

const T = { timeout: 20000 };
const SCRIPT = path.join(import.meta.dirname, 'config-check.mjs');

// Fictional companies only: acme and globex, on .example hosts.
const MAP = {
  contexts: {
    acme: { remotes: ['bitbucket.example/acme/'], paths: ['C:/Acme/'], gitEmail: 'dev@acme.example', claudeAccount: 'dev@acme.example', mcpServers: ['atlassian-acme', 'claude_ai_ClickUp'] },
    globex: { remotes: ['github.example/globex/'], paths: [], gitEmail: 'dev@globex.example', claudeAccount: 'dev@globex.example', mcpServers: ['datadog-globex'] },
  },
};
const acme = (over = {}) => ({
  id: 'acme-app', account: 'acme', egress: ['model', 'mcp:atlassian'],
  repos: [{ key: 'fe', remote: 'bitbucket.example/acme/app', paths: ['C:/Acme/app', 'C:/Acme/app-*'] }],
  creds: ['ACME_JIRA_USER', 'ACME_JIRA_TOKEN'], ...over,
});
const globex = (over = {}) => ({
  id: 'globex-web', account: 'globex', egress: ['model'],
  repos: [{ key: 'web', remote: 'github.example/globex/web', paths: ['C:/Globex/web'] }], creds: ['GLOBEX_GITHUB_TOKEN'], ...over,
});
const ENV = new Set(['ACME_JIRA_USER', 'ACME_JIRA_TOKEN', 'GLOBEX_GITHUB_TOKEN']);
const run = (projects, opts = {}) => checkConfig({ projects, map: MAP, envNames: ENV, gitEmailOf: () => null, ...opts });
const codes = (r) => r.map((f) => `${f.level}:${f.project}:${f.code}`).sort();

test('a clean configuration has no finding', T, () => {
  assert.deepEqual(run([acme(), globex()]), []);
});

test('a project with repositories names its account context, and the context exists', T, () => {
  assert.deepEqual(codes(run([acme({ account: undefined })])), ['fail:acme-app:account-missing']);
  assert.deepEqual(codes(run([acme({ account: 'initech' })])), ['fail:acme-app:account-unknown']);
  // No repositories (personal knowledge): no account needed.
  assert.deepEqual(run([{ id: 'notes', repos: [], creds: [], egress: ['model'] }]), []);
});

test('account none: fictional remotes pass, a company remote does not', T, () => {
  const fixture = { id: 'fixture', account: 'none', repos: [{ key: 'app', remote: 'example.invalid/eos/app', paths: [] }], creds: [], egress: ['model'] };
  assert.deepEqual(run([fixture]), []);
  const wrong = { ...fixture, repos: [{ key: 'app', remote: 'github.example/globex/web', paths: [] }] };
  assert.deepEqual(codes(run([wrong])), ['fail:fixture:repo-outside']);
});

test('a repository outside its context, or inside another context, fails', T, () => {
  assert.deepEqual(codes(run([acme({ repos: [{ key: 'fe', remote: 'github.example/globex/app', paths: [] }] })])), ['fail:acme-app:repo-outside']);
  assert.deepEqual(codes(run([acme({ repos: [{ key: 'fe', remote: 'gitlab.example/nobody/app', paths: [] }] })])), ['fail:acme-app:repo-outside']);
  // A folder with no remote is judged by its path; a path under another context's folders fails.
  const g = globex({ repos: [{ key: 'web', remote: '', paths: ['C:/Acme/web'] }] });
  assert.deepEqual(codes(run([g])), ['fail:globex-web:repo-outside']);
  // A path matched by the context's remote is fine wherever it lives (the guard decides by remote first).
  assert.deepEqual(run([globex()]), []);
});

test('two projects that claim the same remote or folder fail, each', T, () => {
  const twin = acme({ id: 'acme-two', creds: [] });
  assert.deepEqual(codes(run([acme(), twin])), ['fail:acme-app:repo-shared', 'fail:acme-two:repo-shared']);
});

test('a credential variable named by two projects fails; one not set warns', T, () => {
  const shared = globex({ creds: ['ACME_JIRA_TOKEN'] });
  assert.deepEqual(codes(run([acme(), shared])), ['fail:acme-app:credential-shared', 'fail:globex-web:credential-shared']);
  const unset = acme({ creds: ['ACME_JIRA_USER', 'ACME_BITBUCKET_TOKEN'] });
  assert.deepEqual(codes(run([unset])), ['warn:acme-app:credential-unset']);
});

test('a credential variable that does not name its project warns: the next project of that service would share it', T, () => {
  const generic = acme({ creds: ['ACME_JIRA_USER', 'BITBUCKET_TOKEN'] });
  const r = run([generic], { envNames: new Set(['ACME_JIRA_USER', 'BITBUCKET_TOKEN']) });
  assert.deepEqual(codes(r), ['warn:acme-app:credential-generic']);
  assert.match(r[0].text, /BITBUCKET_TOKEN/);
  // The project's name in any case or spacing counts: Acme-App, ACME_APP, acmeapp.
  assert.deepEqual(run([acme({ id: 'acme-app', creds: ['ACME_APP_TOKEN'] })], { envNames: new Set(['ACME_APP_TOKEN']) }), []);
  // An opaque id (p7) with a readable name: a word of the name counts too (the guide's example).
  assert.deepEqual(run([acme({ id: 'p7', name: 'Acme web (front end + BFF)', creds: ['ACME_JIRA_USER'] })], { envNames: new Set(['ACME_JIRA_USER']) }), []);
});

test('a short id is no word: BITBUCKET_USER does not name project b, JIRA_A_USER does not name project a', T, () => {
  const b = acme({ id: 'b', name: 'Acme web', creds: ['BITBUCKET_USER'] });
  assert.deepEqual(codes(run([b], { envNames: new Set(['BITBUCKET_USER']) })), ['warn:b:credential-generic']);
  const a = acme({ id: 'a', name: null, creds: ['JIRA_A_USER'] });
  assert.deepEqual(codes(run([a], { envNames: new Set(['JIRA_A_USER']) })), ['warn:a:credential-generic']);
  // A word must be a whole part of the variable: ACMEX_TOKEN does not name acme.
  assert.deepEqual(codes(run([acme({ creds: ['ACMEX_TOKEN'] })], { envNames: new Set(['ACMEX_TOKEN']) })), ['warn:acme-app:credential-generic']);
});

test('a map remote written with a scheme, a user or a colon fails: the guard matches the host/org/ form', T, () => {
  const map = { contexts: { ...MAP.contexts, acme: { ...MAP.contexts.acme, remotes: ['https://bitbucket.example/acme/', 'git@bitbucket.example:acme/'] } } };
  const r = run([acme()], { map });
  assert.ok(codes(r).includes('fail:*:map-remote'), codes(r).join());
  assert.doesNotMatch(r.find((f) => f.code === 'map-remote').text, /@/);
});

test('only: findings of one project, after every cross-project check ran over all of them', T, () => {
  const shared = globex({ creds: ['ACME_JIRA_TOKEN'] });
  assert.deepEqual(codes(run([acme(), shared], { only: 'acme-app' })), ['fail:acme-app:credential-shared']);
});

test('an MCP tool in egress needs a server of that tool in the context', T, () => {
  assert.deepEqual(codes(run([acme({ egress: ['model', 'mcp:clickup'] })])), []); // claude_ai_ClickUp
  assert.deepEqual(codes(run([globex({ egress: ['model', 'mcp:clickup'] })])), ['fail:globex-web:mcp-outside']);
  assert.deepEqual(codes(run([globex({ egress: ['mcp:datadog'] })])), []);
});

test('a configured MCP server in no context warns (the guard leaves it free everywhere); in two contexts it fails', T, () => {
  const servers = ['atlassian-acme', 'playwright', 'datadog-globex'];
  assert.deepEqual(codes(run([acme()], { servers })), ['warn:*:mcp-unmapped']);
  assert.match(run([acme()], { servers })[0].text, /playwright/);
  const twice = { contexts: { ...MAP.contexts, globex: { ...MAP.contexts.globex, mcpServers: ['datadog-globex', 'atlassian-acme'] } } };
  assert.deepEqual(codes(run([acme()], { map: twice, servers: ['atlassian-acme'] })), ['fail:*:mcp-shared']);
  assert.deepEqual(run([acme()], { servers: ['atlassian-acme'], shared: ['playwright'] }), [], 'a server the map lists as shared is no finding');
  // R-ACCT-01 (owner, 2026-11-15): a claude.ai connector acts as each context's own login, so two contexts may list it.
  const connector = { contexts: { ...MAP.contexts, globex: { ...MAP.contexts.globex, mcpServers: ['datadog-globex', 'claude_ai_ClickUp'] } } };
  assert.deepEqual(codes(run([acme()], { map: connector, servers: ['atlassian-acme'] })), []);
});

test('mcpServerNames reads the user and per-folder servers of a Claude config', T, () => {
  const cfg = { mcpServers: { playwright: {}, 'atlassian-acme': {} }, projects: { 'C:/Acme/app': { mcpServers: { 'figma-acme': {} } }, 'C:/x': {} } };
  assert.deepEqual(mcpServerNames(cfg).sort(), ['atlassian-acme', 'figma-acme', 'playwright']);
  assert.deepEqual(mcpServerNames(null), []);
});

test('a checkout whose git identity is not the context one warns', T, () => {
  const gitEmailOf = (p) => (p === 'C:/Acme/app' ? 'someone@globex.example' : null);
  assert.deepEqual(codes(run([acme()], { gitEmailOf })), ['warn:acme-app:git-identity']);
  assert.deepEqual(run([acme()], { gitEmailOf: () => 'DEV@acme.example' }), [], 'case does not matter');
});

test('no finding repeats an address, and no map checks only what needs none', T, () => {
  const gitEmailOf = () => 'someone@globex.example';
  const all = run([acme({ account: 'initech', egress: ['mcp:figma'] }), globex({ creds: ['ACME_JIRA_TOKEN'] })], { gitEmailOf });
  for (const f of all) assert.doesNotMatch(f.text, /@/, f.text);
  const noMap = checkConfig({ projects: [acme(), acme({ id: 'acme-two' })], map: null, envNames: ENV, gitEmailOf });
  assert.deepEqual(codes(noMap), ['fail:acme-app:credential-shared', 'fail:acme-app:repo-shared', 'fail:acme-two:credential-shared', 'fail:acme-two:repo-shared', 'warn:*:no-map']);
});

test('credentialNames finds every *_env value of the bindings', T, () => {
  const b = { tracker: { kind: 'jira', user_env: 'A_USER', token_env: 'A_TOKEN' }, pr_api: { user_env: 'B_USER', token_env: 'B_TOKEN' }, tests: { fe: { cmd: 'x' } }, list: [{ token_env: 'C' }] };
  assert.deepEqual(credentialNames(b).sort(), ['A_TOKEN', 'A_USER', 'B_TOKEN', 'B_USER', 'C']);
});

test('readProjects reads the registry; the CLI exits 1 on a finding and never prints a value', T, () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-cc-'));
  const vault = path.join(d, 'vault');
  const write = (rel, text) => { fs.mkdirSync(path.dirname(path.join(vault, rel)), { recursive: true }); fs.writeFileSync(path.join(vault, rel), text); };
  write('projects/acme-app/project.yaml', 'id: acme-app\nname: "Acme app"\naccount: acme\nrepos:\n  fe: { remote: "https://bitbucket.example/acme/app.git", paths: ["C:/Acme/app"] }\negress: [model, "mcp:atlassian"]\nbindings:\n  tracker: { kind: jira, user_env: ACME_JIRA_USER, token_env: SHARED_TOKEN }\n');
  write('projects/globex-web/project.yaml', 'id: globex-web\naccount: globex\nrepos:\n  web: { remote: "github.example/globex/web" }\negress: [model]\nbindings:\n  pr_api: { token_env: SHARED_TOKEN }\n');
  write('projects/_unregistered/x.txt', 'bucket');
  const ps = readProjects(vault);
  assert.deepEqual(ps.map((p) => p.id), ['acme-app', 'globex-web']);
  assert.equal(ps[0].repos[0].remote, 'bitbucket.example/acme/app');
  assert.equal(ps[0].name, 'Acme app');
  assert.deepEqual(ps[0].creds.sort(), ['ACME_JIRA_USER', 'SHARED_TOKEN']);

  const mapFile = path.join(d, 'map.json');
  fs.writeFileSync(mapFile, JSON.stringify(MAP));
  const secrets = path.join(d, 'secrets.env');
  fs.writeFileSync(secrets, 'ACME_JIRA_USER=top-secret-value\nSHARED_TOKEN=another-secret\n');
  const claudeCfg = path.join(d, 'claude.json');
  fs.writeFileSync(claudeCfg, JSON.stringify({ mcpServers: { 'atlassian-acme': {}, 'scratch-only-server': {} } }));
  const r = spawnSync(process.execPath, [SCRIPT, '--vault', vault, '--map', mapFile, '--secrets', secrets, '--claude-config', claudeCfg], { encoding: 'utf8', windowsHide: true, env: { ...process.env, EOS_ACCOUNT_MAP: '' } });
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stdout, /FAIL acme-app: credential-shared/);
  assert.match(r.stdout, /2 fail/);
  assert.match(r.stdout, /mcp-unmapped: .*scratch-only-server/, 'the servers come from the config it was given');
  const one = spawnSync(process.execPath, [SCRIPT, '--vault', vault, '--map', mapFile, '--secrets', secrets, '--claude-config', claudeCfg, '--project', 'acme-app'], { encoding: 'utf8', windowsHide: true });
  assert.match(one.stdout, /FAIL acme-app: credential-shared/, '--project still compares it with the others');
  assert.doesNotMatch(one.stdout, /FAIL globex-web/, 'only the asked project\'s findings');
  assert.doesNotMatch(r.stdout + r.stderr, /secret-value|another-secret|@/);
  fs.rmSync(d, { recursive: true, force: true });
});
