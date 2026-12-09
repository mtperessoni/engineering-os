// Use-case scan over Claude Code session transcripts (read-only).
// Classifies each session into one work kind, groups sessions by ticket and maps kinds to playbook designs.
// Output: per-session JSONL, an aggregate JSON, and a generated Markdown report. All three hold client data
// and go to the Vault's project-keyed paths; Core receives only hand-written, letter-only counts.
// Node >= 24, no dependencies (0.0 D1).
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { readMachineList, absentNote } from '../lib/machine-lists.mjs';

const KEY_RE = /\b([A-Z][A-Z0-9]{1,9})-(\d{1,6})\b/g;
// Prefixes that look like ticket keys but are standards, encodings or this plan's own ids.
const KEY_DENY = new Set(['UTF', 'ISO', 'SHA', 'RFC', 'ES', 'TLS', 'HTTP', 'GMT', 'UTC', 'CVE', 'MD', 'AES', 'RSA', 'PR', 'ID',
  'WCAG', 'OD', 'LC', 'ADR', 'RD4', 'CS4', 'DG4', 'REQ', 'ADP', 'LL', 'GP', 'PB', 'SK', 'IW', 'NM', 'DS', 'SW', 'AG', 'OA', 'TS',
  'ECMA', 'IEEE', 'X', 'V', 'P', 'R', 'D', 'F', 'N', 'M', 'S', 'AC', 'DOD', 'PBD', 'B', 'CWE', 'GHSA', 'NODE', 'ERR', 'E']);
export const IDLE_CAP_MIN = 15;
const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);

const KW = {
  tooling: /engineering[- ]os|claude\.md|settings\.json|statusline|skill-creator/i,
  admin: /\bworklog\b|semana passada|last week|what did i work|timesheet|prs? mergead|merged prs|pr aberto|open prs?\b|status (of|do|da) (the )?pr/i,
  review: /\breview\b|\brevis(ar|e|ão|ao)\b|code[- ]review/i,
  prFeedback: /(pr|review)\s+comments?|coment[áa]rios?|address (the )?(review |pr )?comments|reply to|respond(er)? (to |aos? )?coment|feedback (on|from) (the )?pr/i,
  security: /vulnerab|security|\bcve\b|\baudit\b/i,
  bug: /\bbugs?\b|\bfix(es|ed|ing)?\b|\bbroken\b|\berrors?\b|\berro\b|\bcrash|regress|reproduc|reproduz|not working|n[ãa]o funciona|quebr|\bfalh|wrong|incorrect|should not|shouldn't|causa raiz|root cause|diagn[óo]stic|diagnos|\bproblema\b|corrig/gi,
  feature: /implement|\bfeature\b|\bdesign\b|\bstory\b|new (screen|page|component|drawer|modal|field|column|button|tab)|\bcriar\b|\bnov[oa]s?\b|\badd (a|an|the|new)\b|build (the|a)|planejamento|planning/gi,
  tests: /\btests?\b|\bspecs?\b|coverage|cobertura|unit test/gi,
  env: /pipeline|\bci\b|\bbuild\b|deploy|container|\binstall\b|dependenc|\blint\b|type[- ]check|codegen/gi,
  investigation: /\bwhy\b|explain|how does|what is|investigat|analy[sz]e|por ?que|como funciona|entender|understand|feasib|estimate|spike|impacto|impact/gi,
};
// A person's own skills are a machine fact: their kind and category are rows of <Vault>/local/skill-kinds.txt
// (`<skill><TAB><kind><TAB><category>`, kind feature|review|grooming|tests, either may be empty). Core knows no skill by name.
// The same list adds a machine's own words to the kind keywords: `@kw<TAB><kind><TAB><regex>`.
const SKILL_KIND = {};
export const SKILL_CATEGORY = {};
const KW_BASE = { ...KW };
// A machine's tracker tool names (matched on a call's tool name) and e2e runner commands: `@tool<TAB>tracker|e2e<TAB><regex>`.
const TOOLS = { tracker: [], e2e: [] };
let SKILLS_ABSENT = null;
/** The machine's rows from the text of its list; a bad row is skipped. No text (null): the list is absent, and the first
 *  classification says `no skill-kinds.txt: generic shapes only` (once, on stderr unless `warn` is given). */
export function useSkillKinds(text, { warn } = {}) {
  for (const k of Object.keys(SKILL_KIND)) delete SKILL_KIND[k];
  for (const k of Object.keys(SKILL_CATEGORY)) delete SKILL_CATEGORY[k];
  Object.assign(KW, KW_BASE);
  TOOLS.tracker = []; TOOLS.e2e = [];
  SKILLS_ABSENT = text === null || text === undefined ? absentNote('skill-kinds.txt', warn) : null;
  for (const l of String(text ?? '').split(/\r?\n/)) {
    const [skill, kind, category] = l.split('\t').map((x) => x?.trim());
    if (!skill || skill.startsWith('#')) continue;
    if (skill === '@tool') {
      if (TOOLS[kind] && category) { try { TOOLS[kind].push(new RegExp(category, 'i')); } catch { /* a bad row is skipped */ } }
      continue;
    }
    if (skill === '@kw') {
      if (KW[kind] && category) { try { KW[kind] = new RegExp(`${KW[kind].source}|${category}`, KW[kind].flags); } catch { /* a bad row is skipped */ } }
      continue;
    }
    if (kind) SKILL_KIND[skill] = kind;
    if (category) SKILL_CATEGORY[skill] = category;
  }
}
useSkillKinds(readMachineList('skill-kinds.txt'));
/** Did the session use a skill (or a slash command of the same name) that the machine's list puts in this kind or category? */
const usedWhere = (skills, pred, cmds = '') => Object.keys(skills ?? {}).some((k) => (skills[k] || 0) > 0 && pred(k)) || [...String(cmds).matchAll(/\/([\w:-]+)/g)].some((m) => pred(m[1]));
const ofKind = (...kinds) => (k) => kinds.includes(SKILL_KIND[k]);
const ofCategory = (...cats) => (k) => cats.includes(SKILL_CATEGORY[k]);
export const PLAYBOOK = {
  bug: 'bug-resolution', feature: 'feature-development', review: 'code-review', security: 'security',
  'pr-feedback': '— (candidate: review feedback loop)', grooming: '— (feature-development intake, or candidate)',
  tests: '— (EP-tests inside bug/feature)', env: '— (candidate: environment and CI repair)',
  investigation: '— (EP-research; candidate: investigation/spike)', tooling: 'out of scope (OS and kit work)',
  admin: 'out of scope (worklog skill, PR housekeeping)', other: '—',
};

export function redact(s) {
  return String(s)
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '<email>')
    .replace(/bearer\s+[\w.~+/=-]+/gi, 'Bearer <token>')
    .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]+/g, '<jwt>')
    .replace(/\+?\d[\d\s().-]{7,}\d/g, '<number>');
}

const textOf = (content) => typeof content === 'string' ? content
  : Array.isArray(content) ? content.filter((b) => b.type === 'text').map((b) => b.text).join('\n') : '';
const resultText = (c) => typeof c === 'string' ? c : Array.isArray(c) ? c.map((b) => b.text ?? '').join('\n') : '';
const count = (re, s) => (s.match(re) || []).length;
const keysIn = (s) => [...String(s).matchAll(KEY_RE)].filter((m) => !KEY_DENY.has(m[1])).map((m) => `${m[1]}-${m[2]}`);
const inc = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };
const STRONG = 3; // weight of a key from a tracker call, a command argument or an edited worktree path
const WEAK = 1;   // weight of a key typed in a prompt or seen in the checkout's branch

/** Collect key -> issue type from any JSON tracker result (get or search, parents included). */
function issueTypesFromResult(text, inputKey, into, all) {
  let parsed = null; try { parsed = JSON.parse(text); } catch { /* not JSON */ }
  if (parsed) {
    const walk = (o) => {
      if (!o || typeof o !== 'object') return;
      if (Array.isArray(o)) { o.forEach(walk); return; }
      const name = o.fields?.issuetype?.name ?? o.issuetype?.name;
      if (typeof o.key === 'string' && name) { if (!into[o.key]) into[o.key] = name; all.add(name); }
      for (const v of Object.values(o)) walk(v);
    };
    walk(parsed);
    return;
  }
  const m = text.match(/"issuetype"\s*:\s*\{[^}]*?"name"\s*:\s*"([^"]+)"/);
  if (m) { all.add(m[1]); if (inputKey && !into[inputKey]) into[inputKey] = m[1]; }
}

export function kindOfIssueType(t) {
  if (!t) return null;
  if (/bug|defeito|incident/i.test(t)) return 'bug';
  if (/\bqa\b/i.test(t)) return 'tests';
  if (/hist[óo]ria|story|tarefa|task|feature|improvement|melhoria|epic|sub-?task/i.test(t)) return 'feature';
  return null;
}

/** Scan one session's JSONL lines (strings). Pure: no I/O. */
export function scanLines(lines, sessionId) {
  const r = { sessionId, ownerTurns: 0, edits: 0, e2eRuns: 0, pushes: 0, prCreated: false, tokens: 0, spanMin: 0, activeMin: 0,
    issueTypes: [], ticketKeys: [], strongKeys: [], commands: [], skills: {}, agents: {}, branches: [], titles: [], firstPrompt: '', text: '' };
  const stamps = []; const seenMsg = new Set(); const jiraCalls = new Map(); const issueTypes = new Set(); const typeByKey = {};
  const weight = {}; const confirmed = new Set(); const raw = {}; const branches = new Set(); const prompts = [];
  // Only tracker calls and branch names confirm that a prefix is a ticket prefix. Edited paths and command
  // arguments weigh in the choice of ticket, but a document id there (OQ-2.md) confirms nothing.
  const strongKey = (k, confirms = false) => { inc(weight, k, STRONG); if (confirms) confirmed.add(k); };
  for (const line of lines) {
    let rec; try { rec = JSON.parse(line); } catch { continue; }
    if (rec.timestamp) { const t = Date.parse(rec.timestamp); if (!Number.isNaN(t)) stamps.push(t); }
    if (rec.gitBranch && rec.gitBranch !== 'HEAD') branches.add(rec.gitBranch);
    if (rec.type === 'ai-title' && rec.aiTitle) r.titles.push(rec.aiTitle);
    if (rec.attributionSkill) inc(r.skills, rec.attributionSkill);
    const msg = rec.message; const content = msg?.content;
    if (rec.type === 'assistant' && msg) {
      if (msg.usage && msg.id && !seenMsg.has(msg.id)) {
        seenMsg.add(msg.id); const u = msg.usage;
        r.tokens += (u.input_tokens || 0) + (u.output_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0);
      }
      if (Array.isArray(content)) for (const b of content) {
        if (b.type !== 'tool_use') continue;
        const inp = b.input || {};
        if (EDIT_TOOLS.has(b.name)) { r.edits++; for (const k of keysIn(inp.file_path || inp.notebook_path || '')) strongKey(k); }
        if (b.name === 'Bash' || b.name === 'PowerShell') for (const k of keysIn(String(inp.command || '').match(/\bgit\s+(checkout|switch|worktree add)\b.*/)?.[0] || '')) strongKey(k, true);
        if (b.name === 'Skill' && inp.skill) inc(r.skills, inp.skill);
        if ((b.name === 'Agent' || b.name === 'Task') && inp.subagent_type) inc(r.agents, inp.subagent_type);
        if (TOOLS.tracker.some((re) => re.test(b.name))) {
          // Key fields only: a comment or description body may quote ids that are not tickets.
          const ks = keysIn([inp.issueIdOrKey, inp.issueKey, inp.key, inp.jql, inp.parentKey].filter(Boolean).join(' '));
          ks.forEach((k) => strongKey(k, true));
          jiraCalls.set(b.id, inp.issueIdOrKey || inp.issueKey || ks[0] || null);
        }
        if (b.name === 'Bash' || b.name === 'PowerShell') {
          const cmd = String(inp.command || '');
          if (TOOLS.e2e.some((re) => re.test(cmd))) r.e2eRuns++;
          if (/\bgit\s+push\b/.test(cmd)) r.pushes++;
          if (/gh\s+pr\s+create|pullrequests/i.test(cmd) && /post|create/i.test(cmd)) r.prCreated = true;
        }
      }
    }
    if (rec.type === 'user' && Array.isArray(content)) for (const b of content) {
      if (b.type === 'tool_result' && jiraCalls.has(b.tool_use_id)) {
        issueTypesFromResult(resultText(b.content), jiraCalls.get(b.tool_use_id), typeByKey, issueTypes);
      }
    }
    // An SDK-driven session (turnOrigin sdk) types its owner turns with no origin kind; a task notification is never one.
    const isHuman = rec.type === 'user' && !rec.isMeta && rec.origin?.kind !== 'task-notification' && (rec.origin?.kind === 'human' || rec.turnOrigin === 'human' || rec.turnOrigin === 'sdk');
    if (isHuman) {
      const t = textOf(content);
      if (!t || t.startsWith('[Request interrupted') || t.startsWith('This session is being continued from a previous conversation')) continue;
      r.ownerTurns++;
      for (const m of t.matchAll(/<command-name>(\/[^<\s]+)<\/command-name>/g)) r.commands.push(m[1]);
      for (const m of t.matchAll(/<command-args>([^<]*)<\/command-args>/g)) keysIn(m[1]).forEach((k) => strongKey(k));
      const plain = t.replace(/<command-(name|message)>[^<]*<\/command-(name|message)>/g, ' ').replace(/<\/?command-args>/g, ' ');
      for (const k of keysIn(plain)) { inc(raw, k); inc(weight, k, WEAK); }
      prompts.push(plain);
    }
  }
  // The checkout's branch confirms a key prefix but never picks the session's ticket: sessions often open in the
  // main checkout, which sits on one ticket's branch for weeks while the work happens in other worktrees.
  for (const b of branches) for (const k of keysIn(b)) confirmed.add(k);
  if (usedWhere(r.skills, ofCategory('PR creation'))) r.prCreated = true;
  stamps.sort((a, b) => a - b);
  if (stamps.length > 1) {
    r.spanMin = Math.round((stamps.at(-1) - stamps[0]) / 60000);
    let active = 0; for (let i = 1; i < stamps.length; i++) active += Math.min((stamps[i] - stamps[i - 1]) / 60000, IDLE_CAP_MIN);
    r.activeMin = Math.round(active);
  }
  r.issueTypes = [...issueTypes];
  r.typeByKey = typeByKey;
  r.strongKeys = [...confirmed];
  r.ticketKeys = Object.keys(weight);
  r.keyWeight = weight;
  r.primaryKey = Object.entries(weight).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  r.primaryType = (r.primaryKey && typeByKey[r.primaryKey]) || (issueTypes.size === 1 ? [...issueTypes][0] : null);
  r.branches = [...branches];
  r.commands = [...new Set(r.commands)];
  // Opening intent: the first prompt with at least three words of plain text, plus the session title.
  const opening = prompts.find((p) => p.trim().split(/\s+/).length >= 3) || prompts[0] || '';
  r.firstPrompt = redact(opening.replace(/\s+/g, ' ').trim()).slice(0, 160);
  r.intent = [opening, r.titles[0] || ''].join('\n');
  r.text = [...prompts, ...r.titles].join('\n');
  r.tags = tagsOf(r);
  return r;
}

/** Activity tags: what happened inside a session, independent of its kind. */
export function tagsOf(r) {
  const i = r.intent || ''; const s = r.skills || {}; const tags = [];
  if (r.e2eRuns > 0 || /\be2e\b/i.test(i)) tags.push('e2e');
  if (/causa raiz|root cause|diagn[óo]stic|diagnos/i.test(i)) tags.push('root-cause');
  if (/planejamento|planning|grooming|refinement|refinamento/i.test(i) || usedWhere(s, ofCategory('grooming'))) tags.push('planning');
  if (/\bACs?\b|acceptance criteria|crit[ée]rios? de aceit/i.test(i) || usedWhere(s, ofCategory('AC verification'))) tags.push('ac-verify');
  if (/impacto|impact/i.test(i)) tags.push('impact');
  if (/paralel|parallel/i.test(i)) tags.push('parallel');
  if (r.prCreated) tags.push('pr-create');
  if (usedWhere(s, ofCategory('worktree setup'))) tags.push('worktree');
  return tags;
}

/** Assign one kind with the evidence that decided it. */
export function classify(r) {
  const t = r.text || ''; const intent = r.intent ?? t; const s = r.skills || {}; const cmds = (r.commands || []).join(' ');
  SKILLS_ABSENT?.();
  const hasKind = (...kinds) => usedWhere(s, ofKind(...kinds), cmds);
  const score = { bug: count(KW.bug, t), feature: count(KW.feature, t), tests: count(KW.tests, t), env: count(KW.env, t), inv: count(KW.investigation, t) };
  const opening = { bug: count(KW.bug, intent), feature: count(KW.feature, intent) };
  const out = (kind, why) => ({ kind, why, scores: score });
  const feedback = KW.prFeedback.test(intent);
  const prRef = /\bPRs?\b|pull requests?|#\d{3,}/i.test(intent);
  if (KW.admin.test(intent) && r.edits === 0) return out('admin', 'worklog or PR housekeeping');
  if (hasKind('review')) return out('review', 'review skill');
  if (prRef && r.edits <= 2 && !feedback) return out('review', 'opening names PRs, no edits');
  if (KW.tooling.test(intent) && !r.primaryKey) return out('tooling', 'OS or kit work, no ticket');
  if (feedback) return out('pr-feedback', 'opening asks to address PR comments');
  if (hasKind('grooming') && r.edits === 0) return out('grooming', 'grooming or AC skill, no edits');
  if (KW.security.test(intent)) return out('security', 'opening names security work');
  const typeKind = kindOfIssueType(r.primaryType);
  if (typeKind === 'bug') return out('bug', `ticket type ${r.primaryType}`);
  if (typeKind === 'feature') {
    if (opening.bug >= 2 && opening.bug > opening.feature) return out('bug', `${r.primaryType} ticket, opening describes a defect`);
    return out('feature', `ticket type ${r.primaryType}`);
  }
  if (typeKind === 'tests') return out('tests', `ticket type ${r.primaryType}`);
  const ownBranch = (r.branches || []).find((b) => r.primaryKey && b.includes(r.primaryKey)) || '';
  if (/^(bug|bugfix|hotfix|fix)\//i.test(ownBranch)) return out('bug', 'the ticket\'s own fix branch');
  if (/^(feat|feature)\//i.test(ownBranch)) return out('feature', 'the ticket\'s own feature branch');
  if (Object.keys(s).some((k) => SKILL_KIND[k] === 'feature')) return out('feature', 'feature scaffolding skill');
  if (opening.bug > 0 && opening.bug >= opening.feature) return out('bug', `opening describes a defect (${opening.bug})`);
  if (opening.feature > 0) return out('feature', `opening asks for new behaviour (${opening.feature})`);
  if (score.bug > 0 && score.bug >= score.feature) return out('bug', `defect keywords (${score.bug})`);
  if (score.feature > 0) return out('feature', `feature keywords (${score.feature})`);
  if (hasKind('tests') || (score.tests > 0 && r.edits > 0)) return out('tests', 'test writing');
  if (score.env > 0 && score.env >= score.inv) return out('env', `environment or CI keywords (${score.env})`);
  if (r.edits === 0 && (score.inv > 0 || r.ownerTurns > 0)) return out('investigation', 'questions without edits');
  if (prRef && (KW.review.test(intent) || /paralel|parallel/i.test(intent))) return out('review', 'opening names PRs to review, with edits');
  if (prRef && r.edits > 0) return out('pr-feedback', 'opening names a PR, with edits');
  return out('other', 'no rule matched');
}

/**
 * Corpus-level pass, in place: keep ticket keys whose prefix a tracker call or a branch confirmed in some session,
 * re-pick the primary key among them by weight, spread a ticket's known type to all its sessions, then classify.
 */
export function finalize(sessions) {
  const prefixes = new Set(sessions.flatMap((s) => s.strongKeys.map((k) => k.split('-')[0])));
  const typeOf = {}; for (const s of sessions) for (const [k, v] of Object.entries(s.typeByKey || {})) typeOf[k] ??= v;
  for (const s of sessions) {
    const ok = (k) => prefixes.has(k.split('-')[0]);
    s.ticketKeys = s.ticketKeys.filter(ok);
    if (s.primaryKey && !ok(s.primaryKey)) {
      s.primaryKey = Object.entries(s.keyWeight || {}).filter(([k]) => ok(k)).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
      s.primaryType = (s.primaryKey && (s.typeByKey || {})[s.primaryKey]) || null;
    }
    if (s.primaryKey && typeOf[s.primaryKey]) s.primaryType = typeOf[s.primaryKey];
    Object.assign(s, classify(s));
  }
  return sessions;
}

/** Group classified sessions by ticket and by kind. */
export function aggregate(sessions) {
  const tickets = new Map(); const unticketed = []; const byKind = new Map();
  for (const r of sessions) {
    const k = byKind.get(r.kind) || { sessions: 0, turns: [], activeMin: [], tokens: [] };
    k.sessions++; k.turns.push(r.ownerTurns); k.activeMin.push(r.activeMin); k.tokens.push(r.tokens); byKind.set(r.kind, k);
    if (!r.primaryKey) { unticketed.push(r); continue; }
    const t = tickets.get(r.primaryKey) || { key: r.primaryKey, sessions: [], kinds: {}, issueTypes: new Set(), skills: {}, turns: 0, activeMin: 0, tokens: 0 };
    t.sessions.push(r); inc(t.kinds, r.kind); if (r.primaryType) t.issueTypes.add(r.primaryType);
    for (const [sk, n] of Object.entries(r.skills)) inc(t.skills, sk, n);
    t.turns += r.ownerTurns; t.activeMin += r.activeMin; t.tokens += r.tokens; tickets.set(r.primaryKey, t);
  }
  return { tickets, unticketed, byKind };
}

export const median = (a) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); };
const KIND_ORDER = ['bug', 'feature', 'review', 'pr-feedback', 'grooming', 'security', 'tests', 'env', 'investigation', 'admin', 'tooling', 'other'];
const ticketKind = (t) => KIND_ORDER.find((k) => t.kinds[k] && t.kinds[k] === Math.max(...Object.values(t.kinds))) || 'other';

const TAGS = ['root-cause', 'e2e', 'ac-verify', 'planning', 'impact', 'parallel', 'pr-create', 'worktree'];
function tagsByKind(sessions) {
  const out = {};
  for (const k of KIND_ORDER) for (const s of sessions) if (s.kind === k) { out[k] ??= {}; for (const t of s.tags) inc(out[k], t); }
  return out;
}

async function readLines(file) {
  const out = []; const rl = readline.createInterface({ input: fs.createReadStream(file), crlfDelay: Infinity });
  for await (const l of rl) out.push(l); return out;
}

function report(agg, sessions, meta) {
  const L = [];
  L.push(`<!-- GENERATED by Core tools/scan/usecases.mjs on ${meta.date}; do not edit. Client data: Vault-only. -->`);
  L.push(`# Use cases of project ${meta.project} (${sessions.length} sessions, ${meta.from} to ${meta.to})`, '');
  L.push('## Sessions by kind', '', '| Kind | Playbook | Sessions | Median owner turns | Median active min | Median tokens |', '|---|---|---|---|---|---|');
  for (const k of KIND_ORDER) { const v = agg.byKind.get(k); if (!v) continue;
    L.push(`| ${k} | ${PLAYBOOK[k]} | ${v.sessions} | ${median(v.turns)} | ${median(v.activeMin)} | ${median(v.tokens)} |`); }
  L.push('', '## Activity tags by kind (sessions)', '', '| Kind | ' + TAGS.join(' | ') + ' |', '|---|' + TAGS.map(() => '---').join('|') + '|');
  for (const [k, row] of Object.entries(tagsByKind(sessions))) L.push(`| ${k} | ${TAGS.map((t) => row[t] || 0).join(' | ')} |`);
  L.push('', '## Tickets', '', '| Ticket | Kind | Issue type | Sessions | Owner turns | Active min | Skills used | Title (first session) |', '|---|---|---|---|---|---|---|---|');
  const rows = [...agg.tickets.values()].sort((a, b) => b.activeMin - a.activeMin);
  for (const t of rows) {
    const skills = Object.entries(t.skills).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([s]) => s).join(', ');
    const title = redact(t.sessions.find((s) => s.titles.length)?.titles[0] || t.sessions[0].firstPrompt).replace(/\|/g, '/').slice(0, 80);
    L.push(`| ${t.key} | ${ticketKind(t)} | ${[...t.issueTypes].join(', ') || '—'} | ${t.sessions.length} | ${t.turns} | ${t.activeMin} | ${skills || '—'} | ${title} |`);
  }
  L.push('', '## Sessions without a ticket', '', '| Session | Kind | Why | Owner turns | Active min | Title |', '|---|---|---|---|---|---|');
  for (const s of agg.unticketed) L.push(`| ${s.sessionId.slice(0, 8)} | ${s.kind} | ${s.why} | ${s.ownerTurns} | ${s.activeMin} | ${redact(s.titles[0] || s.firstPrompt).replace(/\|/g, '/').slice(0, 80)} |`);
  return L.join('\n') + '\n';
}

async function main() {
  const args = Object.fromEntries(process.argv.slice(2).map((a, i, all) => a.startsWith('--') ? [a.slice(2), all[i + 1]] : null).filter(Boolean));
  for (const k of ['dirs', 'project', 'out']) if (!args[k]) { console.error(`missing --${k}`); process.exit(2); }
  const dirs = args.dirs.split(';'); const sessions = [];
  for (const d of dirs) for (const f of fs.readdirSync(d).filter((x) => x.endsWith('.jsonl'))) {
    sessions.push(scanLines(await readLines(path.join(d, f)), path.basename(f, '.jsonl')));
  }
  finalize(sessions);
  const agg = aggregate(sessions);
  const stamps = sessions.map((s) => s.sessionId);
  const date = new Date().toISOString().slice(0, 10);
  fs.mkdirSync(args.out, { recursive: true });
  const jsonl = sessions.map(({ text, ...s }) => JSON.stringify(s)).join('\n') + '\n';
  fs.writeFileSync(path.join(args.out, `use-cases-${date}.jsonl`), jsonl);
  const files = dirs.flatMap((d) => fs.readdirSync(d).filter((x) => x.endsWith('.jsonl')).map((x) => fs.statSync(path.join(d, x)).mtime.toISOString().slice(0, 10))).sort();
  const md = report(agg, sessions, { project: args.project, date, from: files[0], to: files.at(-1) });
  fs.writeFileSync(path.join(args.out, `use-cases-${date}.md`), md);
  const summary = { sessions: sessions.length, tickets: agg.tickets.size, unticketed: agg.unticketed.length, from: files[0], to: files.at(-1),
    byKind: Object.fromEntries([...agg.byKind].map(([k, v]) => [k, { sessions: v.sessions, medTurns: median(v.turns), medActiveMin: median(v.activeMin), sumActiveMin: v.activeMin.reduce((a, b) => a + b, 0), medTokens: median(v.tokens) }])),
    ticketKinds: [...agg.tickets.values()].reduce((o, t) => (inc(o, ticketKind(t)), o), {}),
    tagsByKind: tagsByKind(sessions),
    sessionsPerTicket: { median: median([...agg.tickets.values()].map((t) => t.sessions.length)), max: Math.max(...[...agg.tickets.values()].map((t) => t.sessions.length)) },
    skillCategories: sessions.reduce((o, s) => { for (const [k, n] of Object.entries(s.skills)) if (n) inc(o, SKILL_CATEGORY[k] || 'other'); return o; }, {}),
    sessionsWithE2E: sessions.filter((s) => s.e2eRuns > 0).length, sessionsWithPR: sessions.filter((s) => s.prCreated).length,
    multiSessionTickets: [...agg.tickets.values()].filter((t) => t.sessions.length > 1).length, ids: stamps.length };
  fs.writeFileSync(path.join(args.out, `use-cases-${date}.summary.json`), JSON.stringify(summary, null, 1));
  console.log(JSON.stringify(summary));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
