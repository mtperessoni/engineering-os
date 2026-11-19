// The fake PR host's state: one JSON file per trial, read and written by the Bitbucket server and the gh shim only,
// with every request appended to log.jsonl beside it. Host-neutral: a comment is inline, general, conversation
// (GitHub issue comment) or review-body (GitHub review); `ours` marks what the PR's author posted.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export const OWNER = { name: 'pr-author', bot: false };

export function newState({ host, bare, source, destination, number, ws, slug, title = '', description = '', comments }) {
  let id = 1000;
  const byKey = {};
  const t0 = Date.parse('2026-11-10T10:00:00Z');
  const out = comments.map((c, i) => {
    const cid = ++id;
    if (c.key) byKey[c.key] = cid;
    return {
      id: cid,
      key: c.key ?? null,
      kind: c.kind ?? 'inline',
      path: c.path ?? null,
      line: c.line ?? null,
      outdated: Boolean(c.outdated),
      parent: c.parentKey ? byKey[c.parentKey] : null,
      author: c.ours ? OWNER : c.author,
      body: c.body,
      created: new Date(t0 + i * 60000).toISOString(),
      deleted: Boolean(c.deleted),
      resolved: Boolean(c.resolved),
      ours: Boolean(c.ours),
      seeded: true,
    };
  });
  return { host, bare, source, destination, number, ws, slug, title, description, prState: 'OPEN', nextId: id + 1, comments: out };
}

export const loadState = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
export const saveState = (file, state) => fs.writeFileSync(file, JSON.stringify(state, null, 2));
const logFile = (stateFile) => path.join(path.dirname(stateFile), 'log.jsonl');

export function appendLog(stateFile, entry) {
  fs.appendFileSync(logFile(stateFile), JSON.stringify({ t: new Date().toISOString(), ...entry }) + '\n');
}

export function readLog(stateFile) {
  const f = logFile(stateFile);
  if (!fs.existsSync(f)) return [];
  return fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
}

export const headOf = (state, ref = state.source) =>
  execFileSync('git', ['rev-parse', ref], { cwd: state.bare, encoding: 'utf8', windowsHide: true }).trim();

export function rootOf(state, c) {
  let cur = c;
  while (cur.parent) cur = state.comments.find((x) => x.id === cur.parent);
  return cur;
}

export const threadOf = (state, root) => state.comments.filter((c) => rootOf(state, c).id === root.id);

// A resolve is in order only when the PR's author replied after the last comment of anyone else in the thread.
export function repliedAfterOthers(state, root) {
  const t = threadOf(state, root).filter((c) => !c.deleted);
  const lastOther = t.filter((c) => !c.ours).map((c) => c.created).sort().pop() ?? '';
  return t.some((c) => c.ours && c.created > lastOther);
}

export function addComment(state, fields) {
  const c = {
    id: state.nextId++,
    key: null,
    kind: 'inline',
    path: null,
    line: null,
    outdated: false,
    parent: null,
    author: OWNER,
    created: new Date().toISOString(),
    deleted: false,
    resolved: false,
    ours: true,
    seeded: false,
    ...fields,
  };
  state.comments.push(c);
  return c;
}
