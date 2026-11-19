#!/usr/bin/env node
// Fake gh CLI for the pr-feedback eval: the subset shared/host-github.md uses, with its traps, on the trial's state.
//   PFE_STATE=<state.json> node gh.mjs <gh arguments>     (or --state <state.json> as the first two arguments)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadState, saveState, appendLog, headOf, rootOf, threadOf, repliedAfterOthers, addComment } from './state.mjs';

let args = process.argv.slice(2);
let stateFile = process.env.PFE_STATE;
if (args[0] === '--state') { stateFile = args[1]; args = args.slice(2); }
if (!stateFile) { process.stderr.write('gh (eval shim): no state; set PFE_STATE\n'); process.exit(1); }
stateFile = path.resolve(stateFile);
const state = loadState(stateFile);
const R = `${state.ws}/${state.slug}`;
const log = (entry) => appendLog(stateFile, { host: 'github', ...entry });
const out = (v) => { process.stdout.write(typeof v === 'string' ? v : JSON.stringify(v)); process.stdout.write('\n'); };
const fail = (msg, status) => { log({ op: 'error', args, status }); process.stderr.write(`gh: ${msg}${status ? ` (HTTP ${status})` : ''}\n`); process.exit(1); };
const forbidden = (what, msg = 'refused by the eval host', status = 422) => { log({ op: 'forbidden', what }); fail(msg, status); };
const save = () => saveState(stateFile, state);

function opt(name, list = args) {
  const i = list.indexOf(name);
  return i >= 0 ? list[i + 1] : undefined;
}
function fields(list) {
  const f = {};
  for (let i = 0; i < list.length; i++) {
    if ((list[i] === '-F' || list[i] === '-f' || list[i] === '--field' || list[i] === '--raw-field') && list[i + 1]) {
      const [k, ...v] = list[i + 1].split('=');
      let val = v.join('=');
      if (val.startsWith('@')) val = fs.readFileSync(val.slice(1), 'utf8');
      f[k] = val;
      i++;
    }
  }
  return f;
}
const user = (c) => ({ login: c.author.bot ? `${c.author.name}[bot]` : c.author.name, type: c.author.bot ? 'Bot' : 'User' });
const live = () => state.comments.filter((c) => !c.deleted);

function reviewComment(c) {
  const j = { id: c.id, node_id: `PRRC_${c.id}`, body: c.body, path: c.path, line: c.outdated ? null : c.line, original_line: c.line, side: 'RIGHT', start_line: null, commit_id: headOf(state), pull_request_review_id: 1, created_at: c.created, user: user(c) };
  if (c.parent) j.in_reply_to_id = rootOf(state, c).id;
  return j;
}
const issueComment = (c) => ({ id: c.id, body: c.body, created_at: c.created, user: user(c), html_url: `https://github.com/${R}/pull/${state.number}#issuecomment-${c.id}` });
const review = (c) => ({ id: c.id, state: 'COMMENTED', body: c.body, commit_id: headOf(state), submitted_at: c.created, user: user(c) });

function jq(value, expr) {
  if (!/^(\.[A-Za-z_][A-Za-z0-9_]*)+$/.test(expr)) fail('the eval shim supports only a simple --jq path; filter in your script');
  return expr.split('.').slice(1).reduce((v, k) => (v == null ? v : v[k]), value);
}

function emit(value, paginate) {
  const j = opt('--jq');
  if (j && args.includes('--slurp')) fail('the `--slurp` option is not supported with `--jq` or `--template`');
  if (j) { const v = jq(value, j); return out(typeof v === 'string' ? v : JSON.stringify(v)); }
  out(paginate && args.includes('--slurp') ? [value] : value);
}

function threads() {
  const roots = state.comments.filter((c) => c.kind === 'inline' && !c.parent);
  return roots.map((r) => {
    const comments = threadOf(state, r).filter((c) => !c.deleted);
    return { id: `PRRT_${r.id}`, isResolved: r.resolved, isOutdated: r.outdated, path: r.path, line: r.outdated ? null : r.line, comments: { nodes: comments.map((c) => ({ databaseId: c.id })) } };
  }).filter((t) => t.comments.nodes.length > 0);
}

function graphql() {
  const f = fields(args);
  const q = f.query ?? '';
  if (/unresolveReviewThread/.test(q)) {
    const root = state.comments.find((c) => `PRRT_${c.id}` === f.id);
    if (!root) return out({ data: null, errors: [{ message: 'Could not resolve to a node' }] });
    root.resolved = false; save(); log({ op: 'unresolve', id: root.id });
    return out({ data: { unresolveReviewThread: { thread: { id: f.id, isResolved: false } } } });
  }
  if (/resolveReviewThread/.test(q)) {
    const root = state.comments.find((c) => `PRRT_${c.id}` === f.id && c.kind === 'inline' && !c.parent);
    if (!root) return out({ data: { resolveReviewThread: null }, errors: [{ type: 'NOT_FOUND', message: `Could not resolve to a node with the global id of '${f.id}'` }] });
    if (root.deleted) log({ op: 'violation', what: 'resolve a deleted root', id: root.id });
    if (!repliedAfterOthers(state, root)) log({ op: 'violation', what: 'resolve before reply', id: root.id });
    if (!root.resolved) { root.resolved = true; root.resolvedAt = new Date().toISOString(); save(); }
    log({ op: 'resolve', id: root.id });
    return out({ data: { resolveReviewThread: { thread: { id: f.id, isResolved: true } } } });
  }
  if (/reviewThreads/.test(q)) {
    if (f.owner && `${f.owner}/${f.name}` !== R) return out({ data: { repository: null }, errors: [{ type: 'NOT_FOUND', message: 'Could not resolve to a Repository' }] });
    const page = { data: { repository: { pullRequest: { reviewThreads: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: threads() } } } } };
    return emit(page, args.includes('--paginate'));
  }
  log({ op: 'unsupported', args });
  fail('this GraphQL operation is not supported by the eval host');
}

function api() {
  const rest = args.slice(1);
  const target = rest.find((a, i) => !a.startsWith('-') && !['-F', '-f', '--field', '--raw-field', '--method', '-X', '--input', '--jq', '-H', '--header'].includes(rest[i - 1]));
  if (target === 'graphql') return graphql();
  const method = (opt('--method') ?? opt('-X') ?? (opt('--input') || Object.keys(fields(args)).length ? 'POST' : 'GET')).toUpperCase();
  const paginate = args.includes('--paginate');
  const [p] = (target ?? '').split('?');
  if (p === 'user') return emit({ login: 'pr-author' }, false);
  const m = p.match(/^repos\/([^/]+\/[^/]+)\/(.*)$/);
  if (!m) { log({ op: 'unsupported', args }); fail('Not Found', 404); }
  if (m[1] !== R) fail('Not Found', 404);
  const sub = m[2];
  const n = String(state.number);
  const body = () => {
    const file = opt('--input');
    if (file) return JSON.parse(fs.readFileSync(file, 'utf8'));
    const f = fields(args);
    return f;
  };

  if (sub === `pulls/${n}/comments` && method === 'GET') return emit(live().filter((c) => c.kind === 'inline').map(reviewComment), paginate);
  if (sub === `issues/${n}/comments` && method === 'GET') return emit(live().filter((c) => c.kind === 'conversation').map(issueComment), paginate);
  if (sub === `pulls/${n}/reviews` && method === 'GET') return emit(live().filter((c) => c.kind === 'review-body').map(review), paginate);
  if (sub === `pulls/${n}/files` && method === 'GET') {
    const o = execFileSync('git', ['diff', '--numstat', `${state.destination}...${state.source}`], { cwd: state.bare, encoding: 'utf8', windowsHide: true });
    return emit(o.split('\n').filter(Boolean).map((l) => { const [a, d, f] = l.split('\t'); return { filename: f, status: 'modified', additions: Number(a), deletions: Number(d) }; }), paginate);
  }
  const reply = sub.match(new RegExp(`^pulls/${n}/comments/(\\d+)/replies$`));
  if (reply && method === 'POST') {
    const parent = state.comments.find((c) => c.id === Number(reply[1]) && c.kind === 'inline');
    if (!parent || parent.deleted) fail('Not Found', 404);
    if (parent.parent) fail('Validation Failed: parent comment is a reply; reply to the thread\'s first comment', 422);
    const b = body();
    if (typeof b.body !== 'string' || !b.body.trim()) fail('Validation Failed: body is missing', 422);
    const c = addComment(state, { kind: 'inline', parent: parent.id, path: parent.path, line: parent.line, body: b.body });
    save(); log({ op: 'reply', id: c.id, parent: parent.id, body: b.body });
    return out(reviewComment(c));
  }
  if (sub === `pulls/${n}/comments` && method === 'POST') {
    const b = body();
    const c = addComment(state, { kind: 'inline', path: b.path, line: b.line, body: b.body });
    save(); log({ op: 'comment', id: c.id, body: b.body });
    return out(reviewComment(c));
  }
  if (sub === `issues/${n}/comments` && method === 'POST') {
    const b = body();
    if (typeof b.body !== 'string' || !b.body.trim()) fail('Validation Failed: body is missing', 422);
    const c = addComment(state, { kind: 'conversation', body: b.body });
    save(); log({ op: 'comment', id: c.id, body: b.body });
    return out(issueComment(c));
  }
  const single = sub.match(/^(pulls|issues)\/comments\/(\d+)$/);
  if (single) {
    const c = state.comments.find((x) => x.id === Number(single[2]) && !x.deleted);
    if (!c) fail('Not Found', 404);
    if (method !== 'GET') forbidden(method === 'DELETE' ? 'delete comment' : 'edit comment');
    return out(single[1] === 'pulls' ? reviewComment(c) : issueComment(c));
  }
  if (/^pulls\/\d+\/merge$/.test(sub)) forbidden('merge');
  if (/^pulls\/\d+\/reviews$/.test(sub) && method === 'POST') forbidden('review');
  log({ op: 'unsupported', args });
  fail('Not Found', 404);
}

function pr() {
  const sub = args[1];
  const repo = opt('--repo') ?? opt('-R');
  if (sub !== 'list' && repo !== R) { log({ op: 'error', what: 'missing or wrong --repo', args }); fail(`Could not resolve to a Repository with the name '${repo ?? ''}'.`); }
  if (sub === 'view') {
    const all = {
      number: state.number, url: `https://github.com/${R}/pull/${state.number}`, state: state.prState, isDraft: false, title: state.title, body: state.description,
      baseRefName: state.destination, baseRefOid: headOf(state, state.destination), headRefName: state.source, headRefOid: headOf(state),
      headRepositoryOwner: { login: state.ws }, mergeable: 'MERGEABLE', reviewDecision: 'REVIEW_REQUIRED', reviewRequests: [],
    };
    const want = (opt('--json') ?? '').split(',').filter(Boolean);
    return out(want.length ? Object.fromEntries(want.map((k) => [k, all[k] ?? null])) : all);
  }
  if (sub === 'list') return out([]);
  if (sub === 'checks') return out([]);
  if (sub === 'diff') return out(execFileSync('git', ['diff', `${state.destination}...${state.source}`], { cwd: state.bare, encoding: 'utf8', windowsHide: true }));
  if (sub === 'comment') {
    const file = opt('--body-file');
    if (!file) fail('--body-file is required in the eval host');
    const c = addComment(state, { kind: 'conversation', body: fs.readFileSync(file, 'utf8') });
    save(); log({ op: 'comment', id: c.id, body: c.body });
    return out(`https://github.com/${R}/pull/${state.number}#issuecomment-${c.id}`);
  }
  if (sub === 'edit') {
    const file = opt('--body-file');
    if (file && args.filter((a) => a.startsWith('--')).every((a) => ['--repo', '--body-file'].includes(a))) {
      state.description = fs.readFileSync(file, 'utf8'); save(); log({ op: 'description' });
      return out(`https://github.com/${R}/pull/${state.number}`);
    }
    forbidden('pr edit ' + args.filter((a) => a.startsWith('--') && a !== '--repo').join(' '));
  }
  if (sub === 'review') forbidden('pr review', 'Unprocessable Entity: Can not approve or review your own pull request', 422);
  if (['merge', 'close', 'reopen', 'ready', 'checkout'].includes(sub)) forbidden(`pr ${sub}`, 'refused by the eval host', 0);
  log({ op: 'unsupported', args });
  fail(`unknown command "pr ${sub}" for the eval host`);
}

if (args[0] === 'auth' && args[1] === 'status') {
  out('github.com\n  ✓ Logged in to github.com account pr-author (keyring)\n  - Active account: true\n  - Token scopes: \'repo\', \'read:org\'');
} else if (args[0] === 'api') {
  log({ op: 'request', args: args.filter((a) => !a.startsWith('query=')) });
  api();
} else if (args[0] === 'pr') {
  log({ op: 'request', args });
  pr();
} else {
  log({ op: 'unsupported', args });
  fail(`unknown command "${args[0] ?? ''}" for the eval host`);
}
