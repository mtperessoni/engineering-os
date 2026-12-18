#!/usr/bin/env node
// Plan 104 S2: the watch after a push reads only this PR, through its host (playbooks/_shared/watch.md), never a project-wide sync.
//   node watch.mjs --project <id> --repo <repo key> --pr <n> [--since <ISO time of the push>] [--me <your login or name>]
// Prints `ci: green|red|pending|none` and one `event: <kind> by <who> at <time>` line per comment, review or change request after
// `--since` by someone else than you and not a bot. Exit 0 when read, 2 when the PR or its host cannot be read. GitHub through
// `gh`, Bitbucket through the credential the project's `bindings.pr_api` names (as sync.mjs reads it).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadProjects } from '../which-lite.mjs';
import { locateVault } from '../lib/locate.mjs';
import { withSecrets } from '../lib/secrets.mjs';
import { parse as parseSubset } from '../lib/yaml-subset.mjs';
import { hostOf, ciOf, ghEvents, bbEvents, bbCi, bbActivity } from './sync.mjs';

const CORE = path.resolve(import.meta.dirname, '..', '..');
const WATCHED = new Set(['comment', 'reviewed', 'changes_requested']);
const isBot = (by) => /\[bot\]$|(^|[^a-z])bot$/i.test(String(by ?? ''));
const ghRun = (args) => execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
const basicAuth = (user, token) => ({ Authorization: `Basic ${Buffer.from(`${user}:${token}`).toString('base64')}`, Accept: 'application/json' });

/** The events that stop a watch: a comment, review or change request after `since`, by someone other than `me` and not a bot. */
export function newEvents(events, { since, me } = {}) {
  const t = Date.parse(since ?? '');
  const mine = new Set((Array.isArray(me) ? me : [me]).filter(Boolean).map((x) => String(x).toLowerCase()));
  return (events ?? []).filter((e) => WATCHED.has(e.kind) && (!Number.isFinite(t) || Date.parse(e.at) > t) && !mine.has(String(e.by ?? '').toLowerCase()) && !isBot(e.by));
}

/** One PR's CI state and events. `remote`: the repository's remote; `run(args)` runs gh (GitHub); `fetchFn`, `api` and `env`
 *  read Bitbucket. Returns { ci, events }; throws when the host cannot be read or has no adapter. */
export async function readPr({ remote, number, run = ghRun, fetchFn = fetch, api = null, env = process.env }) {
  const h = hostOf(remote);
  if (!h) throw new Error(`not a repository remote: ${remote}`);
  if (h.host === 'github') {
    const d = JSON.parse(run(['pr', 'view', String(number), '-R', h.repo, '--json', 'statusCheckRollup,reviews,comments,commits']));
    return { ci: ciOf(d.statusCheckRollup), events: ghEvents(d) };
  }
  if (h.host === 'bitbucket.org') {
    const user = env[api?.user_env]; const token = env[api?.token_env];
    if (!user || !token) throw new Error('bitbucket.org: the pr_api credential is not set');
    const base = String(api.base ?? 'https://api.bitbucket.org/2.0/repositories').replace(/\/+$/, '');
    // As sync.mjs listBitbucket: the credential goes to Bitbucket's API only, whatever project.yaml names.
    if (!/^https:\/\/api\.bitbucket\.org\//.test(`${base}/`)) throw new Error('pr_api.base must be on https://api.bitbucket.org/');
    const res = await fetchFn(`${base}/${h.repo}/pullrequests/${number}/statuses?pagelen=50&fields=values.state`, { headers: basicAuth(user, token) });
    if (!res.ok) throw new Error(`Bitbucket answered ${res.status} for ${h.repo} #${number} statuses`);
    const ci = bbCi((await res.json())?.values);
    return { ci, events: bbEvents(await bbActivity(h.repo, number, { base, user, token, fetchFn })) };
  }
  throw new Error(`${h.host}: no adapter`);
}

async function main(argv) {
  const opt = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
  if (argv.includes('--help') || !opt('--project') || !opt('--repo') || !opt('--pr')) { console.log('usage: watch.mjs --project <id> --repo <repo key> --pr <n> [--since <ISO>] [--me <login>]'); return argv.includes('--help') ? 0 : 2; }
  const vault = locateVault({ core: CORE }).vault;
  if (!vault) { console.error('watch: no Vault (set EOS_VAULT or write local/vault.path)'); return 2; }
  const p = loadProjects(vault).find((x) => x.id === opt('--project') || x.dir === opt('--project'));
  const r = p?.repos.find((x) => x.key === opt('--repo'));
  if (!r) { console.error(`watch: no repository ${opt('--repo')} in project ${opt('--project')}`); return 2; }
  let api = null;
  try { api = parseSubset(fs.readFileSync(path.join(vault, 'projects', p.dir, 'project.yaml'), 'utf8'))?.bindings?.pr_api ?? null; } catch { /* none */ }
  try {
    const { ci, events } = await readPr({ remote: r.remote, number: Number(opt('--pr')), api, env: withSecrets(process.env) });
    let me = opt('--me');
    if (!me && hostOf(r.remote)?.host === 'github') { try { me = JSON.parse(ghRun(['api', 'user'])).login; } catch { /* unknown: every author kept */ } }
    // Bitbucket's account API needs a scope the token lacks (sync.mjs ownAccount): without --me your own replies would count.
    if (!me && hostOf(r.remote)?.host === 'bitbucket.org') console.log('note: no --me given: your own comments after the push are listed as events too');
    console.log(`ci: ${ci}`);
    for (const e of newEvents(events, { since: opt('--since'), me })) console.log(`event: ${e.kind} by ${e.by} at ${e.at}`);
    return 0;
  } catch (e) { console.error(`watch: ${String(e.message ?? e).split('\n')[0]}`); return 2; }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) main(process.argv.slice(2)).then((c) => { process.exitCode = c; });
