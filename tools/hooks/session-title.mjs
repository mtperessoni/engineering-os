#!/usr/bin/env node
// session-title: UserPromptSubmit hook. The session's name starts with the code it works on ("ABC-1234: Fix the
// redirect", "plan-042: Hyper mode", "pr-web-12: Review"), so the /resume list and the cockpit read by ticket or plan.
// The code comes from the prompt (a registered ticket key, a PR link, a plan), else from the branch of `cwd`; a session
// with no code keeps the harness's own name. The first code stays: a later prompt naming another one never renames
// (/rename does). The name is set through the hook's `sessionTitle` output, the same as /rename. Prints only that
// JSON, or nothing; any error prints nothing and exits 0.
//   echo '{"prompt":"fix ABC-1","cwd":"C:/repo","transcript_path":"…","session_title":null}' | node tools/hooks/session-title.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadProjects } from '../which-lite.mjs';
import { locateVault } from '../lib/locate.mjs';

const CORE = path.resolve(import.meta.dirname, '..', '..');
const MAX = 80;
const KEY = /\b([A-Za-z][A-Za-z0-9]{1,9}-\d{1,6})\b/g;
const PLAN = /\bplan(?:o)?[\s-]?0*(\d{1,3})(?![\d.])/i;
const PR = /(?:github\.com\/[^/\s]+\/([^/\s]+)\/pull|bitbucket\.org\/[^/\s]+\/([^/\s]+)\/pull-requests)\/(\d+)/i;
const CODE = /^([A-Z][A-Z0-9]{1,9}-\d{1,6}|plan-\d{3}|pr-[a-z0-9-]+-\d+)(?::\s*(.*))?$/;
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);

/** The code a text names: a ticket key, then a PR link, then a plan. In a prompt a key counts only with a registered
 *  prefix (UTF-8 is no ticket); in a branch name any key counts, as the run log reads it. */
export function codeIn(text, prefixes, { branch = false } = {}) {
  const s = String(text ?? '');
  const pre = new Set(prefixes.map((p) => String(p).toLowerCase()));
  for (const m of s.matchAll(KEY)) {
    const p = m[1].split('-')[0].toLowerCase();
    if (p !== 'plan' && (branch || pre.has(p))) return m[1].toUpperCase();
  }
  const pr = branch ? null : PR.exec(s);
  if (pr) return `pr-${slug(pr[1] ?? pr[2])}-${pr[3]}`;
  const plan = PLAN.exec(s);
  return plan ? `plan-${plan[1].padStart(3, '0')}` : null;
}

/** The code a session name starts with and the words after it, or null. */
export function codeOfTitle(title) {
  const m = CODE.exec(String(title ?? '').trim());
  return m ? { code: m[1], rest: (m[2] ?? '').trim() } : null;
}

const cut = (s) => (s.length > MAX ? `${s.slice(0, MAX - 1).trimEnd()}…` : s);
const SEP = String.raw`[\s:\-–—,;]*`;

/** The words of a prompt's first line, without a leading slash command and without the code itself. */
export function promptWords(prompt, code) {
  let s = String(prompt ?? '').split(/\r?\n/).map((l) => l.trim()).find(Boolean) ?? '';
  s = s.replace(/^\/\S+\s*/, '');
  const what = code.startsWith('plan-') ? PLAN.source : code.startsWith('pr-') ? String.raw`(?:https?:\/\/)?` + PR.source + String.raw`\S*` : String.raw`\b${code}\b`;
  s = s.replace(new RegExp(SEP + what + SEP, 'gi'), ' ');
  return s.replace(/\s+/g, ' ').replace(new RegExp(`^${SEP}|${SEP}$`, 'g'), '').trim();
}

/** The new name, or null to leave it: a name that has its code and words stays; a bare code gets the harness title;
 *  a name without a code gets the code in front of it, else of the harness title, else of the prompt's words. The
 *  harness stops titling a session once it has a name, so the prompt's words are what a new session gets. */
export function titleFor({ title = null, code = null, aiTitle = null, prompt = '' }) {
  const has = title ? codeOfTitle(title) : null;
  if (has) return !has.rest && aiTitle ? cut(`${has.code}: ${aiTitle}`) : null;
  if (!code) return null;
  const words = title?.trim() || aiTitle?.trim() || promptWords(prompt, code);
  return cut(words ? `${code}: ${words}` : code);
}

/** The harness's latest title of the session (its `ai-title` record, appended again now and then), from the tail. */
export function lastAiTitle(file, tail = 256 * 1024) {
  try {
    const fd = fs.openSync(file, 'r');
    try {
      const size = fs.fstatSync(fd).size;
      const len = Math.min(size, tail);
      const buf = Buffer.alloc(len);
      fs.readSync(fd, buf, 0, len, size - len);
      let found = null;
      for (const l of buf.toString('utf8').split('\n')) {
        if (!l.includes('"ai-title"')) continue;
        try { const r = JSON.parse(l); if (r.type === 'ai-title' && typeof r.aiTitle === 'string' && r.aiTitle.trim()) found = r.aiTitle.trim(); } catch { /* a cut first line */ }
      }
      return found;
    } finally { fs.closeSync(fd); }
  } catch { return null; }
}

function branchOf(cwd) {
  try { return execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true, timeout: 3000 }).trim(); } catch { return ''; }
}

export function main(input, { env = process.env } = {}) {
  const ev = JSON.parse(input);
  const title = typeof ev.session_title === 'string' && ev.session_title.trim() ? ev.session_title.trim() : null;
  if (title && codeOfTitle(title)?.rest) return null; // named with its code: nothing to read
  const { vault } = locateVault({ env, core: CORE });
  let prefixes = [];
  try { if (vault) prefixes = loadProjects(vault).flatMap((p) => p.prefixes); } catch { /* no projects: keys from the branch only */ }
  const code = codeIn(ev.prompt, prefixes) ?? (ev.cwd && fs.existsSync(ev.cwd) ? codeIn(branchOf(ev.cwd), [], { branch: true }) : null);
  const aiTitle = ev.transcript_path ? lastAiTitle(ev.transcript_path) : null;
  return titleFor({ title, code, aiTitle, prompt: ev.prompt });
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  try {
    const t = main(fs.readFileSync(0, 'utf8'));
    if (t) process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'UserPromptSubmit', sessionTitle: t } }));
  } catch { /* fail open: the harness names the session */ }
  process.exit(0);
}
