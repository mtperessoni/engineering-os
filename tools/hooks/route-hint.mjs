#!/usr/bin/env node
// route-hint: UserPromptSubmit hook (plan 003 W3.3). Reads the hook JSON on stdin and, when the prompt carries a
// ticket key, a tracker URL or a PR URL, prints one line naming the playbook that fits. It never loads a skill and never
// blocks: any error prints nothing and exits 0 (fail open). Silent for slash commands and prompts with no signal.
//   echo '{"prompt":"..."}' | node tools/hooks/route-hint.mjs
import fs from 'node:fs';
import path from 'node:path';

const PR_URL = /https?:\/\/[^\s]*(?:\/pull-requests\/\d+|\/pull\/\d+|\/-\/merge_requests\/\d+)/i;
const TICKET_KEY = /(?<![\w-])([A-Z][A-Z0-9]{1,9})-\d{1,6}\b/g;
const TRACKER_URL = /https?:\/\/[^\s]*(?:atlassian\.net\/browse\/|app\.clickup\.com\/t\/)[^\s]*/;
// Prefixes that look like ticket keys but are this system's own IDs or common standards (rules, ADRs, decisions, encodings).
const NOT_TICKETS = new Set(['R', 'ADR', 'OD', 'DOD', 'GT', 'EV', 'LL', 'CR', 'H', 'X', 'UTF', 'SHA', 'ISO', 'RFC', 'CVE', 'TLS', 'MD', 'AES', 'RSA', 'HTTP']);
const hasTicket = (p) => TRACKER_URL.test(p) || [...p.matchAll(TICKET_KEY)].some((m) => !NOT_TICKETS.has(m[1]) && !/^R-[A-Z]+-\d/.test(p.slice(m.index)));
const FEEDBACK = /\b(address|answer|reply|respond|responder|resolver|resolve)\b.{0,40}\b(comments?|coment[aá]rios?|feedback|threads?)\b|\b(comments?|coment[aá]rios?)\b.{0,30}\b(do|no|on|of)\b.{0,20}\b(meu|my|own)\b/i;
// \p{L} instead of \w: Portuguese words carry accents ("diagnóstico", "exceção").
const DEFECT = /(?<![\p{L}\d])(bug|defect|defeito|erro|error|crash|quebr\p{L}*|broke\p{L}*|regress\p{L}*|n[aã]o funciona|not working|fails?|falha\p{L}*|diagn\p{L}*|reproduz\p{L}*|reproduce|500|exception|exce[cç][aã]o|incident|problema?)(?![\p{L}\d])/iu;
const FEATURE = /\b(feature|implement\w*|nova funcionalidade|new behaviou?r|criar|create|adicionar|add|plano|plan)\b/i;

/** The playbook a prompt points at, or null. */
export function route(prompt) {
  const p = String(prompt ?? '').trim();
  if (!p || p.startsWith('/')) return null;
  if (PR_URL.test(p)) return FEEDBACK.test(p) ? 'pr-feedback' : 'pr-review';
  if (hasTicket(p)) {
    if (DEFECT.test(p)) return 'bug-resolution';
    if (FEATURE.test(p)) return 'feature-development';
    return 'bug-resolution or feature-development';
  }
  return null;
}

export function hint(prompt) {
  const r = route(prompt);
  if (!r) return '';
  const cmds = r.split(' or ').map((n) => `/${n}`).join(' or ');
  return `Routing hint (engineering-os): this request matches ${cmds}. The playbook is a draft, so suggest that command to the owner instead of loading it; follow it only when the owner invokes it.`;
}

function main() {
  try {
    const input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}');
    const line = hint(input.prompt);
    if (line) process.stdout.write(line + '\n');
  } catch { /* fail open: a routing hint is never worth blocking a prompt */ }
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) process.exitCode = main();
