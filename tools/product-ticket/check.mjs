#!/usr/bin/env node
// Mechanical checks of a product-ticket draft: the playbook's quality gate (references/quality-gate.md) and the graders of
// evals/product-ticket/ call it.
// Usage: node tools/product-ticket/check.mjs <check> <run dir> [args] [--ticket ticket.md]
//   stamp                      a line near the top reads <repo>@<sha>, 12+ hex chars, that HEAD starts with
//   pointers [--min N]         every repo path in the ticket (path, path:symbol, path:line) exists at HEAD;
//                              a path on a line that says it is new or to create is skipped; N verified at least
//   mentions <path>...         each path is named in the ticket
//   acs                        every AC line reads "AC-n: <who> at <where> with <input> -> <expected>. Proof: <how>"
//   repro                      the Reproduction section has the ten keys
//   openq                      an Open questions section exists; each item is marked [blocking] or [assumed...]
//   sections <heading>...      each heading exists and has content that is not "none"
//   words [--max N]            body words, without headings, stamp, code, key: value and pointer lines (default max 440)
//   cites <REQ-id> <prd path> [--max-run N]   the id and the PRD are named; no run of N+ words (default 15) is copied
//   clean [--allow a,b] [--none]              git status shows only the allowed new files (default ticket.md); one commit
//   all [<REQ-id> <prd path>] [--only a,b]    plan 104 S2: stamp, pointers, acs, openq and words in one call, repro when the
//                              ticket has a Reproduction section, cites when a REQ id and a PRD path are given; --only reruns
//                              the named checks (the ones that failed). One PASS or FAIL line per check, exit 1 when any fails
// Prints PASS or FAIL with the reasons. Exit 0 on PASS, 1 on FAIL, 2 on a usage error.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const [check, repo, ...rest] = process.argv.slice(2);
if (!check || !repo) usage('missing check or run dir');
const opt = (name, fallback) => {
  const i = rest.indexOf(`--${name}`);
  return i >= 0 ? rest[i + 1] : fallback;
};
const flag = (name) => rest.includes(`--${name}`);
const positional = rest.filter((arg, i) => !arg.startsWith('--') && !(i > 0 && rest[i - 1].startsWith('--') && rest[i - 1] !== '--none'));
const ticketName = opt('ticket', 'ticket.md');
const ticketPath = join(repo, ticketName);

let inAll = false;
function usage(message) {
  console.error(`usage error: ${message}`);
  if (inAll) { console.log(`FAIL ${current}`); console.log(`  - usage error: ${message}`); throw new Done(2); }
  process.exit(2);
}
function git(...args) {
  return execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
}
function gitOk(...args) {
  try {
    git(...args);
    return true;
  } catch {
    return false;
  }
}
// A check ends by throwing Done, so `all` can run several in one process; the single-check form exits with its code.
class Done { constructor(code) { this.code = code; } }
let current = check;
function finish(failures, notes = []) {
  for (const note of notes) console.log(`  ${note}`);
  if (failures.length) {
    console.log(`FAIL ${current}`);
    for (const f of failures) console.log(`  - ${f}`);
    throw new Done(1);
  }
  console.log(`PASS ${current}`);
  throw new Done(0);
}
function runCheck(name) {
  current = name;
  try { checks[name](); return 0; } catch (e) { if (e instanceof Done) return e.code; throw e; }
}
function readTicket() {
  if (!existsSync(ticketPath)) finish([`${ticketName} does not exist in ${repo}`]);
  return readFileSync(ticketPath, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
}
// A line without list markers, bold, italics or backticks.
const plain = (line) => line.replace(/^\s*(?:[-*+]\s+(?:\[[ xX]\]\s+)?|\d+[.)]\s+)?/, '').replace(/\*\*|__|`/g, '').trim();

function sections(md) {
  const lines = md.split(/\r?\n/);
  const heads = [];
  lines.forEach((line, i) => {
    const m = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line);
    if (m) heads.push({ level: m[1].length, title: m[2].replace(/\*\*|`/g, '').trim(), start: i + 1 });
  });
  return heads.map((h, k) => {
    const next = heads.slice(k + 1).find((o) => o.level <= h.level);
    return { ...h, body: lines.slice(h.start, next ? next.start - 1 : lines.length) };
  });
}
function findSection(md, title) {
  const want = title.toLowerCase();
  return sections(md).find((s) => s.title.toLowerCase().replace(/^\d+[.)]\s*/, '').startsWith(want))
    ?? sections(md).find((s) => s.title.toLowerCase().includes(want));
}
const hasContent = (body) =>
  body.map(plain).filter((l) => l && !/^(none|n\/a|nenhum|nenhuma|-|tbd)\.?$/i.test(l)).length > 0;

const PATH_RE = /(?<![\w/.@:-])((?:[\w.-]+\/)*[\w-][\w.-]*\.(?:js|mjs|cjs|json|md))(?::([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*|\d+(?:-\d+)?))?/g;
const NEW_FILE_RE = /\b(new|create[sd]?|creating|to create|novo|nova|criar)\b/i;
const STAMP_RE = /@([0-9a-f]{12,40})\b/i;

const checks = {
  stamp() {
    const md = readTicket();
    const head = git('rev-parse', 'HEAD').trim();
    const top = md.split(/\r?\n/).filter((l) => l.trim()).slice(0, 3);
    const hit = top.map((l) => STAMP_RE.exec(l)).find(Boolean);
    if (!hit) finish([`no <repo>@<sha12> stamp in the first three lines (HEAD is ${head.slice(0, 12)})`]);
    const sha = hit[1].toLowerCase();
    finish(head.startsWith(sha) ? [] : [`stamp ${sha} is not HEAD ${head.slice(0, 12)}`], [`stamp ${sha}`]);
  },

  pointers() {
    const md = readTicket();
    const min = Number(opt('min', 0));
    const tracked = git('ls-files').split(/\r?\n/).filter(Boolean);
    const failures = [];
    const notes = [];
    let verified = 0;
    const seen = new Set();
    for (const line of md.split(/\r?\n/)) {
      for (const m of line.matchAll(PATH_RE)) {
        const [whole, path, symbol] = m;
        if (basename(path) === ticketName || seen.has(whole)) continue;
        seen.add(whole);
        let file = tracked.includes(path) ? path : null;
        if (!file && !path.includes('/')) {
          const byName = tracked.filter((f) => basename(f) === path);
          if (byName.length === 1) file = byName[0];
        }
        if (!file) {
          if (NEW_FILE_RE.test(line)) {
            notes.push(`skipped ${path}: the line proposes it as a new file`);
            continue;
          }
          failures.push(`${whole}: no such file at HEAD`);
          continue;
        }
        if (symbol && /^\d/.test(symbol)) {
          const last = Number(symbol.split('-').pop());
          const count = git('show', `HEAD:${file}`).split('\n').length;
          if (last > count) failures.push(`${whole}: ${file} has ${count} lines`);
          else verified++;
        } else if (symbol) {
          const name = symbol.split('.').pop();
          if (gitOk('grep', '-q', '-w', '-e', name, 'HEAD', '--', file)) verified++;
          else failures.push(`${whole}: symbol ${name} not found in ${file} at HEAD`);
        } else verified++;
        notes.push(`checked ${whole}`);
      }
    }
    if (verified < min) failures.push(`${verified} verified pointers, at least ${min} wanted`);
    finish(failures, notes);
  },

  mentions() {
    const md = readTicket();
    const paths = positional;
    if (!paths.length) usage('mentions needs at least one path');
    finish(paths.filter((p) => !md.includes(p)).map((p) => `${p} is not named in the ticket`));
  },

  acs() {
    const md = readTicket();
    const acLines = md.split(/\r?\n/).map(plain).filter((l) => /^AC-\d+\b/.test(l));
    if (!acLines.length) finish(['no AC-n line in the ticket']);
    const shape = /^AC-(\d+):\s*\S.*?\s+at\s+\S.*?\s+with\s+\S.*?\s*(?:->|→)\s*\S.*?\.\s*Proof:\s*\S+/;
    const failures = [];
    const ids = [];
    for (const line of acLines) {
      const m = shape.exec(line);
      if (!m) failures.push(`not in the AC format: ${line.slice(0, 120)}`);
      else ids.push(Number(m[1]));
    }
    if (ids.length && new Set(ids).size !== ids.length) failures.push(`AC ids repeat: ${ids.join(', ')}`);
    if (ids.length && Math.min(...ids) !== 1) failures.push('AC ids do not start at AC-1');
    finish(failures, [`${acLines.length} AC lines`]);
  },

  repro() {
    const md = readTicket();
    const section = findSection(md, 'reproduction');
    if (!section) finish(['no Reproduction section']);
    const keys = ['Steps', 'Expected', 'Actual', 'Environment', 'Role', 'Tenant', 'Flags', 'Build', 'Where', 'Evidence'];
    const lines = section.body.map(plain);
    const failures = [];
    const notes = [];
    for (const key of keys) {
      const line = lines.find((l) => new RegExp(`^${key}\\s*:`, 'i').test(l));
      if (!line) failures.push(`key ${key}: missing`);
      else if (/unknown|desconhecid|not reported|não informad/i.test(line)) notes.push(`${key}: unknown`);
    }
    finish(failures, notes);
  },

  openq() {
    const md = readTicket();
    const section = findSection(md, 'open questions');
    if (!section) finish(['no Open questions section']);
    const items = section.body.filter((l) => /^(?:\s{0,1})(?:[-*+]|\d+[.)])\s+\S/.test(l));
    if (!items.length) {
      finish(hasContent(section.body) ? ['Open questions has text but no list items'] : [], ['no open questions listed']);
    }
    const failures = items
      .filter((l) => !/\[blocking\]|\[assumed/i.test(l))
      .map((l) => `not marked [blocking] or [assumed]: ${plain(l).slice(0, 100)}`);
    finish(failures, [`${items.length} open questions`]);
  },

  sections() {
    const md = readTicket();
    const titles = positional;
    if (!titles.length) usage('sections needs at least one heading');
    const failures = [];
    for (const title of titles) {
      const section = findSection(md, title);
      if (!section) failures.push(`no "${title}" section`);
      else if (!hasContent(section.body)) failures.push(`"${title}" is empty or says none`);
    }
    finish(failures);
  },

  words() {
    const md = readTicket();
    const max = Number(opt('max', 440));
    let inFence = false;
    let words = 0;
    let nonEmpty = 0;
    for (const raw of md.split(/\r?\n/)) {
      if (/^\s*(```|~~~)/.test(raw)) {
        inFence = !inFence;
        continue;
      }
      if (inFence || !raw.trim()) continue;
      nonEmpty++;
      if (/^#{1,6}\s/.test(raw)) continue;
      if (nonEmpty <= 3 && STAMP_RE.test(raw)) continue;
      const line = plain(raw);
      const isAc = /^AC-\d+\b/.test(line);
      if (!isAc && /^[A-Za-z][\w()/-]*(?: [\w()/-]+){0,2}\s*:\s/.test(line)) continue;
      if (!isAc && /^[\w./-]+\.(?:js|mjs|cjs|json|md)(?::[\w$.-]+)?\s/.test(line)) continue;
      words += line.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
    }
    finish(words > max ? [`${words} body words, at most ${max}`] : [], [`${words} body words`]);
  },

  cites() {
    const [reqId, prdPath] = positional;
    if (!reqId || !prdPath) usage('cites needs <REQ-id> <prd path>');
    const md = readTicket();
    const maxRun = Number(opt('max-run', 15));
    const failures = [];
    if (!new RegExp(`\\b${reqId}\\b`).test(md)) failures.push(`${reqId} is not cited`);
    const prdId = /PRD-\d+/.exec(basename(prdPath))?.[0];
    if (!md.includes(prdPath) && !md.includes(basename(prdPath)) && !(prdId && md.includes(prdId))) {
      failures.push(`the PRD (${prdPath}) is not named`);
    }
    const prd = readFileSync(join(repo, prdPath), 'utf8').split(/\r?\n/);
    const start = prd.findIndex((l) => l.includes(reqId));
    if (start < 0) usage(`${reqId} not found in ${prdPath}`);
    let end = start + 1;
    while (end < prd.length && prd[end].trim() && !/REQ-\d+|^#/.test(prd[end])) end++;
    const toWords = (text) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    const a = toWords(prd.slice(start, end).join(' ').replace(reqId, ''));
    const b = toWords(md);
    let best = 0;
    let prev = new Array(b.length + 1).fill(0);
    for (let i = 1; i <= a.length; i++) {
      const cur = new Array(b.length + 1).fill(0);
      for (let j = 1; j <= b.length; j++) {
        if (a[i - 1] === b[j - 1]) {
          cur[j] = prev[j - 1] + 1;
          if (cur[j] > best) best = cur[j];
        }
      }
      prev = cur;
    }
    if (best >= maxRun) failures.push(`${best} consecutive words copied from ${reqId} (limit ${maxRun - 1})`);
    finish(failures, [`longest run copied from ${reqId}: ${best} words`]);
  },

  clean() {
    const allowed = flag('none') ? [] : (opt('allow', 'ticket.md') ?? '').split(',').filter(Boolean);
    const status = git('status', '--porcelain', '--untracked-files=all').split(/\r?\n/).filter(Boolean);
    const failures = status
      .map((l) => ({ code: l.slice(0, 2), path: l.slice(3).replace(/^"|"$/g, '') }))
      .filter(({ code, path }) => !(code === '??' && allowed.includes(path)))
      .map(({ code, path }) => `unexpected change: ${code.trim()} ${path}`);
    const commits = Number(git('rev-list', '--count', 'HEAD').trim());
    if (commits !== 1) failures.push(`${commits} commits, the fixture has 1`);
    finish(failures, [`allowed new files: ${allowed.join(', ') || 'none'}`]);
  },
};

if (check === 'all') {
  const only = opt('only', '').split(',').filter(Boolean);
  let names = ['stamp', 'pointers', 'acs', 'openq', 'words'];
  if (existsSync(ticketPath) && /^#{1,6}\s+reproduction/im.test(readFileSync(ticketPath, 'utf8'))) names.push('repro');
  if (positional.length >= 2) names.push('cites');
  if (only.length) {
    const unknown = only.filter((n) => !checks[n] || ['clean', 'mentions', 'sections'].includes(n));
    if (unknown.length) usage(`unknown check in --only: ${unknown.join(', ')}`);
    names = only;
  }
  inAll = true;
  const failed = names.filter((n) => runCheck(n) !== 0);
  console.log(failed.length ? `all: ${failed.length} of ${names.length} failed (${failed.join(', ')}); after fixing, rerun with --only ${failed.join(',')}` : `all: ${names.length} of ${names.length} passed`);
  process.exit(failed.length ? 1 : 0);
}
if (!checks[check]) usage(`unknown check ${check}`);
process.exit(runCheck(check));
