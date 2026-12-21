// Baselines from session transcripts (slice 0.2). Read-only over transcripts; no network, no gate.
// (a) First turn per session: chars/4 per on-disk source, the measured total from the usage fields and one
//     residual bucket "unattributed (harness)".
// (b) Per-ticket baseline for the last bug sessions of a project: owner turns including resumes, "what is
//     left?" pings, environment-fact re-asks, wall time, tokens and their median.
// Outputs hold counts, minutes, tokens and session ids, never prompt text. A restricted project gets counts only.
// Node >= 24, no dependencies.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { parse } from '../lib/yaml-subset.mjs';
import { locateVault } from '../lib/locate.mjs';
import { workProjects } from '../lib/projects.mjs';
import { scanLines, finalize, median } from '../scan/usecases.mjs';

export const ESTIMATOR = 'chars/4';
export const UNATTRIBUTED = 'unattributed (harness)';
export const SOURCES = ['global_bootstrap', 'global_imports', 'project_bootstrap', 'project_imports', 'memory_index',
  'os_skills', 'team_skills', 'personal_skills', 'workspace_duplicates', 'other_instruction_files'];
export const SOURCE_LABEL = {
  global_bootstrap: 'global bootstrap (user CLAUDE.md)', global_imports: 'global imports (other user-level instruction files)',
  project_bootstrap: 'project bootstrap (project CLAUDE.md / AGENTS.md)', project_imports: 'project imports (other project instruction files)',
  memory_index: 'memory index (auto-memory MEMORY.md)', os_skills: 'OS-installed skill listing', team_skills: 'team skill listing (project skills)',
  personal_skills: 'personal skill listing (user skills)', workspace_duplicates: 'workspace-duplicate skill entries (worktree copies)',
  other_instruction_files: 'other instruction files',
};
export const HARNESS_PARTS = ['harness_skills', 'deferred_tools', 'agent_listing', 'mcp_instructions'];
export const BUDGET = { global_bootstrap: 'l0_bootstrap', memory_index: 'l0_memory', os_skills: 'l1_listing' };
export const MIN_SESSIONS = 5;

export const tokensOf = (chars) => Math.round(chars / 4);
const base = (p) => String(p).split(/[\\/]/).pop();
const encodeDir = (p) => String(p).replace(/[^A-Za-z0-9]/g, '-');

/** Transcript folders of a project: repository paths of its project.yaml mapped to the harness folder names. */
export function transcriptDirs(project, names) {
  const out = new Set();
  for (const repo of Object.values(project.repos || {})) for (const p of repo.paths || []) {
    if (p.endsWith('*')) { const pre = encodeDir(p.slice(0, -1)).toLowerCase(); for (const n of names) if (n.toLowerCase().startsWith(pre)) out.add(n); }
    else { const want = encodeDir(p).toLowerCase(); for (const n of names) if (n.toLowerCase() === want) out.add(n); }
  }
  return [...out].sort();
}

/** Skill name sets found on disk. `home` is the user's .claude folder; `cwds` are working directories of the sessions. */
export function diskSkills(home, cwds, fsx = fs) {
  const list = (dir) => { try { return fsx.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== '.trash').map((d) => d.name); } catch { return []; } };
  const isOs = (dir, name) => { try { return /eos-source-sha256/.test(fsx.readFileSync(path.join(dir, name, 'SKILL.md'), 'utf8')); } catch { return false; } };
  const userDir = path.join(home, 'skills');
  const os_ = new Set(); const personal = new Set(); const team = new Set();
  for (const n of list(userDir)) (isOs(userDir, n) ? os_ : personal).add(n);
  for (const cwd of cwds) { const d = path.join(cwd, '.claude', 'skills'); for (const n of list(d)) (isOs(d, n) ? os_ : team).add(n); }
  return { os: os_, personal, team };
}

/** Pure: the first turn of a session, from its transcript lines. Returns null when the first turn is not recoverable. */
export function firstTurn(lines, resolveSkills) {
  let instr = null; let listing = null; let env = null; let deferred = null; let agents = null; let mcp = null; let usage = null;
  for (const line of lines) {
    let rec; try { rec = JSON.parse(line); } catch { continue; }
    if (usage) break;
    if (rec.type === 'attachment' && rec.attachment) {
      const a = rec.attachment;
      if (a.type === 'instructions') instr ??= a;
      else if (a.type === 'skill_listing') listing ??= a;
      else if (a.type === 'environment') env ??= a;
      else if (a.type === 'deferred_tools_delta') deferred ??= a;
      else if (a.type === 'agent_listing_delta') agents ??= a;
      else if (a.type === 'mcp_instructions_delta') mcp ??= a;
    }
    if (rec.type === 'assistant' && !rec.isSidechain && rec.message?.usage && rec.message.model !== '<synthetic>') {
      const u = rec.message.usage; const total = (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0);
      if (total > 0) usage = { total, input: u.input_tokens || 0, cacheCreate: u.cache_creation_input_tokens || 0, cacheRead: u.cache_read_input_tokens || 0 };
    }
  }
  if (!instr || !usage) return null;
  const src = Object.fromEntries(SOURCES.map((s) => [s, { files: 0, chars: 0, paths: [] }]));
  const add = (k, chars, p) => { src[k].files++; src[k].chars += chars; if (p) src[k].paths.push(p); };
  for (const f of instr.files || []) {
    const chars = String(f.content ?? '').length; const name = base(f.path || '').toLowerCase(); const isBoot = name === 'claude.md' || name === 'agents.md' || name === 'claude.local.md';
    if (f.type === 'User') add(isBoot ? 'global_bootstrap' : 'global_imports', chars, f.path);
    else if (f.type === 'Project' || f.type === 'Local') add(isBoot ? 'project_bootstrap' : 'project_imports', chars, f.path);
    else if (f.type === 'AutoMem') add('memory_index', chars, f.path);
    else add('other_instruction_files', chars, f.path);
  }
  const snap = env?.snapshot || {};
  const dirs = [snap.workingDirectory, ...(snap.additionalWorkingDirectories || [])].filter(Boolean);
  const wsNames = new Set(dirs.map((d) => base(d).toLowerCase()));
  const disk = resolveSkills(snap.workingDirectory ? [snap.workingDirectory] : []);
  const harness = { harness_skills: 0, deferred_tools: 0, agent_listing: 0, mcp_instructions: 0 };
  const lineChars = (l) => String(l).length + 1;
  const entries = []; // one entry per listing line: name and its chars
  for (const l of String(listing?.content ?? '').split('\n')) {
    if (!l) continue;
    const m = l.match(/^- (\S+)/);
    if (m) entries.push({ name: m[1].replace(/:$/, ''), chars: lineChars(l) });
    else if (entries.length) entries.at(-1).chars += lineChars(l);
  }
  // For the skill sources, `files` counts listing entries.
  for (const e of entries) {
    const pre = e.name.includes(':') ? e.name.split(':')[0].toLowerCase() : null;
    if (pre) { if (wsNames.has(pre)) add('workspace_duplicates', e.chars); else harness.harness_skills += e.chars; }
    else if (disk.os.has(e.name)) add('os_skills', e.chars);
    else if (disk.team.has(e.name)) add('team_skills', e.chars);
    else if (disk.personal.has(e.name)) add('personal_skills', e.chars);
    else harness.harness_skills += e.chars;
  }
  harness.deferred_tools = (deferred?.addedLines || []).reduce((n, l) => n + lineChars(l), 0);
  harness.agent_listing = (agents?.addedLines || []).reduce((n, l) => n + lineChars(l), 0);
  harness.mcp_instructions = (mcp?.addedBlocks || []).reduce((n, l) => n + lineChars(l), 0);
  const sources = {}; let attributed = 0;
  for (const s of SOURCES) { sources[s] = { files: src[s].files, chars: src[s].chars, tokens: tokensOf(src[s].chars), paths: src[s].paths }; attributed += sources[s].tokens; }
  const harnessTokens = Object.fromEntries(HARNESS_PARTS.map((k) => [k, tokensOf(harness[k])]));
  return { measured: usage.total, usage, sources, attributed, unattributed: usage.total - attributed, harnessEstimate: harnessTokens, skillListingEntries: entries.length };
}

/** Owner prompts of a session (plain text, in memory only), same human-turn rule as the use-case scan. */
export function ownerPrompts(lines) {
  const out = [];
  for (const line of lines) {
    let rec; try { rec = JSON.parse(line); } catch { continue; }
    if (!(rec.type === 'user' && !rec.isMeta && (rec.origin?.kind === 'human' || rec.turnOrigin === 'human'))) continue;
    const c = rec.message?.content;
    const t = typeof c === 'string' ? c : Array.isArray(c) ? c.filter((b) => b.type === 'text').map((b) => b.text).join('\n') : '';
    if (!t || t.startsWith('[Request interrupted')) continue;
    out.push(t.replace(/<\/?command-(name|message|args)>/g, ' ').replace(/\s+/g, ' ').trim());
  }
  return out;
}

const LEFT_RE = /what('?s| is| else)?( is)? (left|remaining)|what remains|o que (ainda )?(falta|resta)|quanto falta|ainda falta|como (est[áa]|anda)\b|^\W*status( update)?\W*$|any (update|progress)|where (are|were) we|em que p[oe]nto|andamento|^\W*e agora\W*$|\bdone yet\b|j[áa] (terminou|acabou)/i;
const ALREADY_RE = /already (told|said|mentioned|gave|set|have)|j[áa] (te )?(falei|disse|informei|passei|mandei)|como (eu )?(disse|falei)|as i (said|told|mentioned)|i (told|said) you|de novo|\bagain\b|novamente|outra vez|lembra/i;
// Generic words only: a machine's own runner names are `@tool e2e` rows of its skill-kinds list, which the scan holds privately
// (tools/scan/usecases.mjs), so a prompt that names one is counted only when it also says "browser test" or another word here.
const ENVFACT_RE =/\bport[ao]?\b|\burl\b|login|senha|password|credential|credencial|\.env|\bbranch\b|worktree|node_modules|redis|docker|\be2e\b|browser tests?|token|cookie|\bauth|usu[áa]rio|username|ambiente|environment|localhost|\bssh\b|\bvpn\b|node version/i;
const ASK_RE = /reproduc|reproduz|diagnos|diagn[óo]stic|\bfix|corrig|resolv|investig|\bbugs?\b/i;
const KEY_RE = /\b[A-Z][A-Z0-9]{1,9}-\d{1,6}\b/;
const words = (s) => s.trim().split(/\s+/).filter(Boolean).length;

/** Heuristic counts over the owner prompts. Counts only: nothing of the text leaves this function. */
export function promptCounts(prompts) {
  let leftPings = 0; let envReasks = 0;
  for (const p of prompts) {
    if (words(p) <= 15 && LEFT_RE.test(p)) leftPings++;
    if (ALREADY_RE.test(p) && ENVFACT_RE.test(p)) envReasks++;
  }
  return { leftPings, envReasks };
}

/** Does the session's first prompt name a ticket key (confirmed by finalize) and ask to reproduce, diagnose or fix? */
export function isBugSession(r, prompts) {
  const opening = prompts.find((p) => words(p) >= 3) || prompts[0] || '';
  const keys = (opening.match(new RegExp(KEY_RE.source, 'g')) || []).filter((k) => (r.ticketKeys || []).includes(k));
  return keys.length > 0 && ASK_RE.test(opening);
}

async function readLines(file) {
  const out = []; const rl = readline.createInterface({ input: fs.createReadStream(file), crlfDelay: Infinity });
  for await (const l of rl) out.push(l); return out;
}

/** Read every session of a project's transcript folders. `until` (ms) drops sessions that end after it. */
export async function loadSessions(root, dirNames, until, resolveSkills) {
  const sessions = [];
  for (const d of dirNames) {
    const dir = path.join(root, d); let files = [];
    try { files = fs.readdirSync(dir).filter((x) => x.endsWith('.jsonl')).sort(); } catch { continue; }
    for (const f of files) {
      const id = path.basename(f, '.jsonl'); const lines = await readLines(path.join(dir, f));
      const stamps = lines.map((l) => { try { return Date.parse(JSON.parse(l).timestamp); } catch { return NaN; } }).filter((x) => !Number.isNaN(x));
      if (!stamps.length) continue;
      const startMs = Math.min(...stamps); const endMs = Math.max(...stamps);
      if (until && endMs > until) continue;
      sessions.push({ id, scan: scanLines(lines, id), ft: firstTurn(lines, resolveSkills), startMs, endMs, prompts: ownerPrompts(lines) });
    }
  }
  sessions.sort((a, b) => a.startMs - b.startMs || (a.id < b.id ? -1 : 1));
  finalize(sessions.map((s) => s.scan));
  return sessions;
}

/** (a) the last `n` sessions with a recoverable first turn. */
export function pickFirstTurns(sessions, n) {
  return sessions.filter((s) => s.ft).slice(-n);
}

/** (b) the last `n` bug sessions with owner turns, pings, re-asks, wall time and tokens, resumes included. */
export function ticketBaseline(sessions, n) {
  const bug = sessions.filter((s) => isBugSession(s.scan, s.prompts));
  const chosen = bug.slice(-n);
  const rows = chosen.map((s) => ({ s, resumes: [] }));
  const byKey = new Map();
  for (const r of rows) if (r.s.scan.primaryKey) { const a = byKey.get(r.s.scan.primaryKey) || []; a.push(r); byKey.set(r.s.scan.primaryKey, a); }
  const chosenIds = new Set(chosen.map((s) => s.id));
  // A later session of the same ticket is a resume of the latest chosen session that started before it.
  for (const s of sessions) {
    if (chosenIds.has(s.id) || !s.scan.primaryKey) continue;
    const owners = (byKey.get(s.scan.primaryKey) || []).filter((r) => r.s.startMs < s.startMs);
    if (owners.length) owners.at(-1).resumes.push(s);
  }
  const out = rows.map(({ s, resumes }) => {
    const all = [s, ...resumes]; const pc = all.map((x) => promptCounts(x.prompts)); const sum = (f) => all.reduce((t, x) => t + f(x), 0);
    return {
      session: s.id, resumeSessions: resumes.length, classifiedAsBug: s.scan.kind === 'bug',
      ownerTurns: sum((x) => x.scan.ownerTurns), leftPings: pc.reduce((t, c) => t + c.leftPings, 0),
      envReasks: pc.reduce((t, c) => t + c.envReasks, 0), wallMin: sum((x) => x.scan.activeMin), tokens: sum((x) => x.scan.tokens),
    };
  });
  const med = (k) => median(out.map((r) => r[k]));
  return { candidates: bug.length, rows: out, median: { ownerTurns: med('ownerTurns'), leftPings: med('leftPings'), envReasks: med('envReasks'), wallMin: med('wallMin'), tokens: med('tokens') } };
}

const stat = (rows, f) => median(rows.map(f));
/** Per-source medians over first-turn rows. */
export function firstTurnMedians(fts) {
  const bySource = Object.fromEntries(SOURCES.map((s) => [s, { files: stat(fts, (f) => f.sources[s].files), tokens: stat(fts, (f) => f.sources[s].tokens) }]));
  return { sessions: fts.length, measured: stat(fts, (f) => f.measured), attributed: stat(fts, (f) => f.attributed), unattributed: stat(fts, (f) => f.unattributed),
    bySource, harness: Object.fromEntries(HARNESS_PARTS.map((k) => [k, stat(fts, (f) => f.harnessEstimate[k])])) };
}

const iso = (ms) => new Date(ms).toISOString();
const day = (ms) => iso(ms).slice(0, 10);

/** Build the rows of one project's baseline.jsonl. Restricted projects: no session ids, no paths, no dates. */
export function buildRows(project, sessions, opts) {
  const restricted = project.sensitivity === 'restricted';
  const fts = pickFirstTurns(sessions, opts.n);
  const rows = [];
  rows.push({ kind: 'meta', project: project.id, estimator: ESTIMATOR, unattributedBucket: UNATTRIBUTED,
    unattributedDefinition: 'measured total (input + cache creation + cache read of the first assistant turn) minus the sum of the on-disk sources; holds built-in tools and system prompt, MCP instructions, deferred tool names, built-in and plugin skill names, the environment block and the first prompt',
    tokenDefinition: 'session tokens = input + output + cache read + cache creation over the whole session, each assistant message once; first-turn tokens are the measured total',
    wallDefinition: 'active minutes: gaps between records capped at 15 min', until: iso(opts.until), firstTurnSessions: fts.length, minSessions: MIN_SESSIONS, meetsMin: fts.length >= MIN_SESSIONS,
    harnessParts: HARNESS_PARTS, restricted });
  fts.forEach((s, i) => {
    const f = s.ft;
    rows.push({ kind: 'first_turn', ...(restricted ? { n: i + 1 } : { session: s.id, date: day(s.startMs) }),
      measured: f.measured, attributed: f.attributed, unattributed: f.unattributed, skillListingEntries: f.skillListingEntries,
      sources: Object.fromEntries(SOURCES.map((k) => [k, { files: f.sources[k].files, chars: f.sources[k].chars, tokens: f.sources[k].tokens, ...(restricted ? {} : { paths: f.sources[k].paths }) }])),
      harnessEstimate: f.harnessEstimate });
  });
  rows.push({ kind: 'first_turn_median', ...firstTurnMedians(fts.map((s) => s.ft)) });
  if (project.id === opts.ticketProject) {
    const tb = ticketBaseline(sessions, opts.tickets);
    rows.push({ kind: 'ticket_meta', requested: opts.tickets, found: tb.rows.length, candidates: tb.candidates, shortfall: tb.rows.length < opts.tickets,
      definition: 'bug session: first prompt names a confirmed ticket key and asks to reproduce, diagnose or fix; resumes: later sessions of the same ticket; pings and re-asks are heuristic counts over owner prompts (text never stored)' });
    for (const r of tb.rows) rows.push({ kind: 'ticket_session', ...r });
    rows.push({ kind: 'ticket_median', ...tb.median, sessions: tb.rows.length });
    rows.push({ kind: 'ticket_run', run: '0.8a', session: null, ownerTurns: null, leftPings: null, envReasks: null, wallMin: null, tokens: null, status: 'pending: filled from the 0.8a transcript' });
  }
  return rows;
}

const table = (head, rows) => ['| ' + head.join(' | ') + ' |', '|' + head.map(() => '---').join('|') + '|', ...rows.map((r) => '| ' + r.join(' | ') + ' |')].join('\n');

/** Human-readable report of one project (Vault). Restricted: counts only, no ids or paths. */
export function reportMd(rows, budgets) {
  const meta = rows[0]; const fts = rows.filter((r) => r.kind === 'first_turn'); const med = rows.find((r) => r.kind === 'first_turn_median');
  const L = ['<!-- GENERATED by Core tools/baseline/baseline.mjs; do not edit. Field data: Vault-only. -->', `# Baseline of project ${meta.project}`, '',
    `Estimator: **${ESTIMATOR}** (characters of each on-disk source divided by 4, rounded). Bucket **${UNATTRIBUTED}**: ${meta.unattributedDefinition}. Sessions: ${meta.firstTurnSessions} (minimum ${MIN_SESSIONS}${meta.meetsMin ? ', met' : ', NOT met'}); corpus cut at ${meta.until}.`, '',
    '## First turn: median tokens per source', ''];
  L.push(table(['Source', 'Median files or entries', 'Median tokens', 'Budget (tokens)'], [
    ...SOURCES.map((s) => [SOURCE_LABEL[s], med.bySource[s].files, med.bySource[s].tokens, budgets[BUDGET[s]] ?? '-']),
    ['**attributed total**', '', med.attributed, ''], [`**${UNATTRIBUTED}**`, '', med.unattributed, ''], ['**measured total**', '', med.measured, ''],
  ]));
  L.push('', `Inside the unattributed bucket, estimated from attachments (chars/4, medians): ${HARNESS_PARTS.map((k) => `${k.replace('_', ' ')} ${med.harness[k]}`).join(', ')}.`);
  if (!meta.restricted) {
    const paths = {};
    for (const f of fts) for (const s of SOURCES) for (const p of f.sources[s].paths || []) paths[`${s}\t${p}`] = (paths[`${s}\t${p}`] || 0) + 1;
    L.push('', '### On-disk files seen', '', table(['Source', 'File', 'Sessions'], Object.entries(paths).sort().map(([k, n]) => [...k.split('\t'), n])));
    L.push('', '### Sessions', '', table(['Session', 'Date', 'Measured', 'Attributed', 'Unattributed'], fts.map((f) => [f.session, f.date, f.measured, f.attributed, f.unattributed])));
  } else {
    L.push('', 'Restricted project: session ids, dates and file paths are not recorded.');
  }
  const tm = rows.find((r) => r.kind === 'ticket_meta');
  if (tm) {
    L.push('', '## Per-ticket baseline (bug sessions)', '', `Requested ${tm.requested}, found ${tm.found} of ${tm.candidates} candidates${tm.shortfall ? ' (fewer than requested: the corpus has fewer)' : ''}. ${tm.definition}.`, '');
    const ts = rows.filter((r) => r.kind === 'ticket_session'); const m = rows.find((r) => r.kind === 'ticket_median'); const run = rows.find((r) => r.kind === 'ticket_run');
    L.push(table(['Session', 'Resume sessions', 'Owner turns (resumes incl.)', '"What is left?" pings', 'Env-fact re-asks', 'Wall min', 'Tokens'], [
      ...ts.map((r) => [r.session, r.resumeSessions, r.ownerTurns, r.leftPings, r.envReasks, r.wallMin, r.tokens]),
      ['**median**', '', m.ownerTurns, m.leftPings, m.envReasks, m.wallMin, m.tokens],
      [`**${run.run} run**`, '', '(pending)', '(pending)', '(pending)', '(pending)', '(pending)'],
    ]));
  }
  return L.join('\n') + '\n';
}

/** The one aggregate of Core's evals/baselines.md: no project or case ids. */
export function aggregateMd(perProject, ticket, corpusEndMs, budgets) {
  const all = perProject.flatMap((p) => p.fts); const m = firstTurnMedians(all);
  const L = ['<!-- GENERATED by Core tools/baseline/baseline.mjs; do not edit. Aggregate only: no project or case ids (R1-D5). -->', '# Baselines', '',
    `Estimator: **${ESTIMATOR}** (characters of each on-disk source divided by 4, rounded). Bucket **${UNATTRIBUTED}** = measured total minus the sum of the on-disk sources (built-in tools and system prompt, MCP instructions, deferred tool names, built-in and plugin skill names, environment block, first prompt). Measured total = input + cache creation + cache read of the first assistant turn.`, '',
    '## First turn (median over pooled sessions, tokens)', '',
    table(['Corpus through', 'Projects', 'Sessions', 'Measured', 'Attributed', 'Unattributed', ...SOURCES.map((s) => s.replace(/_/g, ' '))],
      [[day(corpusEndMs), perProject.length, m.sessions, m.measured, m.attributed, m.unattributed, ...SOURCES.map((s) => m.bySource[s].tokens)]]), '',
    `Budgets for comparison (tokens): L0 bootstrap ${budgets.l0_bootstrap}, memory index ${budgets.l0_memory}, OS listing ${budgets.l1_listing}, OS-controlled total ${budgets.always_loaded}.`, '',
    '## Per-ticket baseline (median over the last bug sessions)', '',
    table(['Bug sessions', 'Owner turns (resumes incl.)', 'Left pings', 'Env re-asks', 'Wall min', 'Tokens'],
      [[ticket.rows.length, ticket.median.ownerTurns, ticket.median.leftPings, ticket.median.envReasks, ticket.median.wallMin, ticket.median.tokens],
        ['0.8a run', '(pending)', '(pending)', '(pending)', '(pending)', '(pending)']])];
  return L.join('\n') + '\n';
}

/** Run everything. Returns the rows per project and writes the outputs. */
export async function run({ vault, core, claudeProjects, claudeHome, until = Date.now(), n = 10, tickets = 10, projects, ticketProject, write = true, resolveSkills }) {
  // The registry's work projects (plan 045); the ticket baseline comes from the first one with a tracker bound, else the first.
  projects ||= workProjects(vault);
  const reg = (id) => parse(fs.readFileSync(path.join(vault, 'projects', id, 'project.yaml'), 'utf8'));
  ticketProject ||= projects.find((id) => { const k = reg(id).bindings?.tracker?.kind; return k && k !== 'none'; }) || projects[0];
  const eos = parse(fs.readFileSync(path.join(core, 'eos.yaml'), 'utf8')); const budgets = eos.budgets || {};
  const names = fs.readdirSync(claudeProjects, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
  const cache = new Map();
  const resolve = resolveSkills || ((cwds) => { const k = cwds.join('|'); if (!cache.has(k)) cache.set(k, diskSkills(claudeHome, cwds)); return cache.get(k); });
  const result = { projects: {}, budgets };
  const perProject = []; let ticket = null; let corpusEnd = 0;
  for (const id of projects) {
    const project = parse(fs.readFileSync(path.join(vault, 'projects', id, 'project.yaml'), 'utf8'));
    const dirs = transcriptDirs(project, names);
    const sessions = await loadSessions(claudeProjects, dirs, until, resolve);
    const rows = buildRows(project, sessions, { n, tickets, until, ticketProject });
    const fts = pickFirstTurns(sessions, n);
    for (const s of fts) corpusEnd = Math.max(corpusEnd, s.endMs);
    perProject.push({ id, fts: fts.map((s) => s.ft) });
    if (id === ticketProject) ticket = ticketBaseline(sessions, tickets);
    const md = reportMd(rows, budgets);
    result.projects[id] = { rows, md, dirs: dirs.length, sessions: sessions.length };
    if (write) {
      const out = path.join(vault, 'projects', id, 'metrics', 'runs'); fs.mkdirSync(out, { recursive: true }); // plan 011
      fs.writeFileSync(path.join(out, 'baseline.jsonl'), rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
      fs.writeFileSync(path.join(out, 'baseline.md'), md);
    }
  }
  ticket ??= { rows: [], median: { ownerTurns: 0, leftPings: 0, envReasks: 0, wallMin: 0, tokens: 0 } };
  result.aggregate = aggregateMd(perProject, ticket, corpusEnd, budgets);
  if (write) { fs.mkdirSync(path.join(core, 'evals'), { recursive: true }); fs.writeFileSync(path.join(core, 'evals', 'baselines.md'), result.aggregate); }
  return result;
}

async function main() {
  const args = Object.fromEntries(process.argv.slice(2).map((a, i, all) => a.startsWith('--') ? [a.slice(2), all[i + 1]] : null).filter(Boolean));
  const core = args.core || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const eos = parse(fs.readFileSync(path.join(core, 'eos.yaml'), 'utf8'));
  const claudeHome = args.home || path.join(os.homedir(), '.claude');
  const res = await run({ vault: args.vault || locateVault({ env: process.env, core }).vault, core, claudeHome, claudeProjects: args.transcripts || path.join(claudeHome, 'projects'),
    until: args.until ? Date.parse(args.until) : Date.now(), n: Number(args.n || 10), tickets: Number(args.tickets || 10) });
  for (const [id, p] of Object.entries(res.projects)) {
    const m = p.rows[0]; const t = p.rows.find((r) => r.kind === 'ticket_meta');
    console.log(`${id}: folders ${p.dirs}, sessions ${p.sessions}, first-turn ${m.firstTurnSessions}${m.meetsMin ? '' : ' (BELOW MINIMUM)'}${t ? `, bug sessions ${t.found}/${t.requested}` : ''}`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
