// ci-suite: the project's CI on the PR as the full-suite proof of P-REGRESSION (plan 085 D2). Opt-in and narrow:
// - the project binds `full_suite: ci:<check>[,<check>]` (or `{ kind: ci, checks: [<check>, ...] }`, per repository too),
//   naming the CI checks that run the full suite;
// - it counts only when the PR already exists with the shipping SHA pushed (pr-feedback, a re-verification after the owner's
//   answered push, a verify-first on an open PR), and only when each named check completed with SUCCESS at that SHA. SKIPPED,
//   NEUTRAL, missing, pending or red is not proven. Before the push (the usual run), the suite runs locally as by default.
// It is the same suite at the same commit, so no bar is lowered. The host is read through the PR-host adapter: GitHub through
// the `gh` CLI, Bitbucket Cloud through its API with the credential `bindings.pr_api` names, only on https://api.bitbucket.org/.
// `verify.mjs suite ci` writes the row.
import { execFileSync } from 'node:child_process';
import { hostOf } from '../pr-sync/sync.mjs';

const SPEC_KEYS = ['cmd', 'skill', 'recipe', 'kind'];
const BB_API = 'https://api.bitbucket.org/';
const TIMEOUT_MS = 60000;
const BB_PAGES = 5;

/** The repository's full_suite binding when it is CI: { checks: [names] } (empty when none is named), else null. */
export function ciSpec(bindings, repo) {
  let v = bindings?.full_suite;
  if (v && typeof v === 'object' && !Array.isArray(v) && !SPEC_KEYS.some((k) => k in v)) v = v[repo];
  const names = (list) => (Array.isArray(list) ? list : String(list ?? '').split(',')).map((s) => String(s).trim()).filter(Boolean);
  if (typeof v === 'string') { const m = /^ci(?::(.*))?$/.exec(v.trim()); return m ? { checks: names(m[1]) } : null; }
  if (v && typeof v === 'object' && v.kind === 'ci') return { checks: names(v.checks) };
  return null;
}
/** Is the full suite of this repository bound as CI? */
export const ciBound = (bindings, repo) => ciSpec(bindings, repo) !== null;

const sameSha = (a, b) => typeof a === 'string' && typeof b === 'string' && a.length >= 7 && b.length >= 7
  && (a.toLowerCase().startsWith(b.toLowerCase()) || b.toLowerCase().startsWith(a.toLowerCase()));
const s12 = (s) => String(s ?? '').slice(0, 12);
const RED = new Set(['FAILURE', 'FAILED', 'STOPPED', 'TIMED_OUT', 'CANCELLED', 'ERROR', 'ACTION_REQUIRED', 'STARTUP_FAILURE']);
const LOCAL = 'the suite runs locally (`verify.mjs suite`, through test_cmd when full_suite is bound as ci)';

/** The verdict on one read of the host. `read` = { head, checks: [{ name, result }], complete }; `checks` the names the binding
 *  requires. { proof: true, status: 'pass', seen } only when each named check is there and every entry of it is SUCCESS at
 *  `sha`; else { proof: false, status: 'fail' (a named check red) | 'pending', why, seen }. `seen`: the named checks as read. */
export function ciProof({ sha, read, checks = [] }) {
  if (!checks.length) return { proof: false, status: 'pending', why: 'full_suite is bound as ci with no check named: bind `ci:<check>` with the checks that run the full suite', seen: '' };
  if (!read?.head) return { proof: false, status: 'pending', why: `the host reports no PR head: ${LOCAL}`, seen: '' };
  if (!sameSha(read.head, sha)) return { proof: false, status: 'pending', why: `the PR is at ${s12(read.head)}, not the shipping SHA ${s12(sha)}: its CI proves another commit; ${LOCAL}`, seen: '' };
  const all = Array.isArray(read.checks) ? read.checks : [];
  const per = checks.map((name) => { const got = all.filter((c) => c?.name === name).map((c) => String(c.result ?? 'PENDING').toUpperCase()); return { name, got }; });
  const seen = per.map(({ name, got }) => `${name} ${got.length ? [...new Set(got)].join('/') : 'missing'}`).join(', ');
  const red = per.filter(({ got }) => got.some((r) => RED.has(r)));
  if (red.length) return { proof: false, status: 'fail', why: `CI check ${red.map((p) => p.name).join(', ')} is red at ${s12(sha)}`, seen };
  const open = per.filter(({ got }) => !got.length || got.some((r) => r !== 'SUCCESS'));
  if (open.length) return { proof: false, status: 'pending', why: `CI check ${open.map((p) => `${p.name} (${p.got.length ? [...new Set(p.got)].join('/') : 'missing'})`).join(', ')} is not SUCCESS at ${s12(sha)}: ${LOCAL}`, seen };
  if (read.complete === false) return { proof: false, status: 'pending', why: `the host has more statuses than were read at ${s12(sha)}: not proven; ${LOCAL}`, seen };
  return { proof: true, status: 'pass', seen };
}

const gh = (args) => execFileSync('gh', args, { encoding: 'utf8', windowsHide: true, timeout: TIMEOUT_MS, stdio: ['ignore', 'pipe', 'pipe'] });

/** GitHub: the PR's head commit and each check on it by name (a check run: its conclusion once completed, else PENDING; a
 *  commit status: its state). `run` is a fake in tests. */
export function readGithub({ repo, pr, run = gh }) {
  const j = JSON.parse(run(['pr', 'view', String(pr), '--repo', repo, '--json', 'headRefOid,statusCheckRollup']));
  const checks = (Array.isArray(j?.statusCheckRollup) ? j.statusCheckRollup : []).map((c) => (c?.__typename === 'StatusContext' || (c?.state && !c?.status)
    ? { name: c.context ?? c.name, result: c.state }
    : { name: c?.name, result: c?.status === 'COMPLETED' ? c.conclusion : 'PENDING' }));
  return { head: j?.headRefOid ?? null, checks, complete: true };
}

/** Bitbucket Cloud: the PR's head commit, then that commit's build statuses by key (SUCCESSFUL reads as SUCCESS), up to
 *  BB_PAGES pages; a page left unread makes the result incomplete. Only an https://api.bitbucket.org/ base and next link get
 *  the credential; each call times out after 60 s. (verify on the first field run) */
export async function readBitbucket({ repo, pr, base = 'https://api.bitbucket.org/2.0/repositories', user, token, fetchFn = fetch }) {
  if (!String(base).startsWith(BB_API)) throw new Error('pr_api.base must be on https://api.bitbucket.org/');
  const root = String(base).replace(/\/+$/, '');
  const headers = { Authorization: `Basic ${Buffer.from(`${user}:${token}`).toString('base64')}`, Accept: 'application/json' };
  const get = async (url) => {
    const res = await fetchFn(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) throw new Error(`bitbucket: ${res.status} on ${url.split('?')[0]}`);
    return res.json();
  };
  const p = await get(`${root}/${repo}/pullrequests/${pr}?fields=source.commit.hash`);
  const head = p?.source?.commit?.hash ?? null;
  if (!head) return { head: null, checks: [], complete: true };
  const checks = [];
  let url = `${root}/${repo}/commit/${head}/statuses?pagelen=50&fields=next,values.state,values.key,values.name`;
  for (let i = 0; url && i < BB_PAGES; i += 1) {
    const s = await get(url);
    for (const v of Array.isArray(s?.values) ? s.values : []) checks.push({ name: v?.key ?? v?.name, result: v?.state === 'SUCCESSFUL' ? 'SUCCESS' : v?.state === 'INPROGRESS' ? 'PENDING' : v?.state });
    url = typeof s?.next === 'string' && s.next.startsWith(BB_API) ? s.next : null;
    if (typeof s?.next === 'string' && !url) return { head, checks, complete: false };
  }
  return { head, checks, complete: !url };
}

/** The host adapter for one repository of a project file (`bindings.pr_host`, `repos.<key>.remote`, `bindings.pr_api`):
 *  ({ pr }) => Promise<read>. A host with no adapter, or a credential not set, throws: no CI fact is guessed. */
export function hostReader(project, repoKey, { env = process.env, run = gh, fetchFn = fetch } = {}) {
  const h = hostOf(project?.repos?.[repoKey]?.remote);
  const host = String(project?.bindings?.pr_host ?? h?.host ?? '').toLowerCase();
  if (!h) throw new Error(`project.yaml: repos.${repoKey}.remote is not a host URL: the CI cannot be read`);
  if (host === 'github') return async ({ pr }) => readGithub({ repo: h.repo, pr, run });
  if (host === 'bitbucket' || h.host === 'bitbucket.org') {
    const api = project?.bindings?.pr_api ?? {};
    const user = env[api.user_env]; const token = env[api.token_env];
    if (!user || !token) throw new Error(`bitbucket: ${api.user_env ?? 'pr_api.user_env'} or ${api.token_env ?? 'pr_api.token_env'} is not set`);
    return async ({ pr }) => readBitbucket({ repo: h.repo, pr, base: api.base, user, token, fetchFn });
  }
  throw new Error(`${host || h.host}: no PR-host adapter reads its CI`);
}
