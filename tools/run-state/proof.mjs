// proof: the three proof bars of a run graded at the shipping SHA (plan 076 slice 5; outcome-contract.md §2). Node, no
// dependencies; read-only. Each check reads the run's own records against what `verify.mjs` stamped in evidence/final.md
// and the real HEAD of each repository's worktree; it names a framework, runner or design vendor nowhere. CLI: checks.mjs.
//   ac      P-AC: every acceptance criterion of intake.md maps, through its row of verification/ac-matrix.md, to a test
//           verify stamped green at the shipping SHA, or to the owner's recorded manual check (an answer line with `ac`)
//   design  P-DESIGN: verification/design-parity.md names the design source by role; with one, every touched screen,
//           state and breakpoint it lists maps to a parity spec stamped green at the shipping SHA, or is "not covered" with
//           its reason; with none, a sheet says "no design source"; `User-facing UI: no` has no design bar. It checks the
//           mapping and the stamps; the parity spec measures the values
//   review  the last review line covered the shipping SHA (its `head`, or `heads` by repository), or only tests changed since
//   verdict ticket-tester's verdict from its records: FAIL, BLOCKED, PASS WITH NOTES or PASS, the first that holds
//   proof   the bars of the run's playbook together: the verify block in its mode, ac, design and (but for ticket-tester,
//           whose subject's review is pr-review's) review
// A check refuses only an unmet outcome; every message says what is missing and how to proceed (outcome-contract.md §2).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { parse } from '../lib/yaml-subset.mjs';
import { readLedger } from './ledger.mjs';
import { ownerAnswerLines, g4Check } from './checks.mjs';
import { blockProblems, headProblems, verifyBlocks, modeOf, isTestPath } from './verify.mjs';

const readIf = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n') : null);
const norm = (p) => p.replace(/\\/g, '/').replace(/^\.\//, '');
const sha12 = (s) => String(s ?? '').trim().slice(0, 12);
const sameSha = (a, b) => typeof a === 'string' && typeof b === 'string' && a.length >= 7 && b.length >= 7 && (a.startsWith(b) || b.startsWith(a));
const stateOf = (run) => parse(readIf(path.join(run, 'state.yaml')) ?? '') ?? {};
const git = (wt, ...args) => execFileSync('git', ['-C', wt, ...args], { encoding: 'utf8', windowsHide: true, timeout: 30000, stdio: ['ignore', 'pipe', 'pipe'] });
const DEFAULTS = {
  headOf: (wt) => git(wt, 'rev-parse', 'HEAD').trim(),
  changedSince: (wt, sha) => git(wt, 'diff', '--name-only', sha, 'HEAD').split('\n').map((l) => l.trim()).filter(Boolean),
  // The run's own diff: the recorded base (after a base merge, the new merge base, outward.md §4) to HEAD.
  runFiles: (wt, base) => git(wt, 'diff', '--name-only', base, 'HEAD').split('\n').map((l) => l.trim()).filter(Boolean),
  addedSince: (wt, sha) => git(wt, 'diff', '--name-only', '--diff-filter=A', sha, 'HEAD').split('\n').map((l) => l.trim()).filter(Boolean),
};
// A test by its own name, not only by its folder: `cart.test.ts`, `cart.spec.ts`, `cart_test.go`, `test_cart.py`, `cart.e2e.ts`.
const TEST_NAME = /(^|[._-])(tests?|spec|e2e|cy)([._-][^/]*)?\.[A-Za-z0-9]+$/i;
const isTestFile = (f) => isTestPath(f) && TEST_NAME.test(f.split('/').pop());
// `extra`: ledger lines about to be appended (a gate's batch), read as if written.
const entriesOf = (run, o) => [...readLedger(run).entries, ...(o.extra ?? [])];
const withDefaults = (opts = {}) => ({ ...DEFAULTS, ...Object.fromEntries(Object.entries(opts).filter(([, v]) => v !== undefined)) });

const cellsOf = (l) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
/** Rows of the first Markdown table whose header holds a column matching each pattern: [{ get(pattern), line }]. */
function table(text, pats) {
  const lines = (text ?? '').split('\n');
  for (let i = 0; i < lines.length - 1; i++) {
    if (!/^\s*\|/.test(lines[i]) || !/^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(lines[i + 1])) continue;
    const head = cellsOf(lines[i]).map((c) => c.replace(/[*_`]/g, '').toLowerCase());
    if (!pats.every((p) => head.some((h) => p.test(h)))) continue;
    const rows = [];
    for (let j = i + 2; j < lines.length && /^\s*\|/.test(lines[j]); j++) {
      const c = cellsOf(lines[j]);
      rows.push({ line: lines[j], get: (p) => { const k = head.findIndex((h) => p.test(h)); return k < 0 ? '' : (c[k] ?? '').replace(/\*\*/g, '').trim(); } });
    }
    return rows;
  }
  return null;
}
const field = (text, name) => {
  const re = new RegExp(`^\\s*[-*]?\\s*\\**${name}\\**\\s*:\\s*(.*)$`, 'im');
  return text.match(re)?.[1].replace(/\*\*/g, '').trim() ?? null;
};
const textsUnder = (p) => (!fs.existsSync(p) ? [] : !fs.statSync(p).isDirectory() ? [readIf(p) ?? '']
  : fs.readdirSync(p, { withFileTypes: true }).flatMap((d) => textsUnder(path.join(p, d.name))));

// A criterion of the ticket is `AC-<n>` (or a case `AC-<n>.<k>`) opening a line, a list item or a table row; the rows a
// run makes beside them (`AC-r<n>` adjacent flows, `AC-p` parity) are not the ticket's.
const CRITERION = /^\s*(?:[-*+]\s+|\d+[.)]\s+|\|\s*)?[*_`]*(AC-\d+(?:\.\d+)?)\b/;
const idsIn = (text) => [...new Set((text ?? '').split('\n').map((l) => l.match(CRITERION)?.[1]).filter(Boolean))];
/** The acceptance criteria of the run: intake.md, else ticket-tester's test plan. */
export function criteriaOf(run) {
  const ids = idsIn(readIf(path.join(run, 'intake.md')));
  return ids.length ? ids : idsIn(readIf(path.join(run, 'work', 'test-plan.md')));
}

// Path-like tokens of a cell or a command: a name with an extension, quotes taken off; files the run keeps for itself
// (evidence/, verification/, work/) are records, not tests.
const pathTokens = (s) => [...new Set((String(s).replace(/['"`]/g, ' ').match(/[\w@.\/\\~:-]*[A-Za-z][\w@.\/\\~:-]*\.[A-Za-z]\w*/g) ?? [])
  .map(norm).filter((t) => !t.startsWith('-') && !/^(?:evidence|verification|work|sheets)\//.test(t)))];
const samePath = (a, b) => a === b || a.endsWith(`/${b}`) || b.endsWith(`/${a}`);

/** What verify.mjs stamped: one entry per test file of a `Spec <path>`, `Regression test` or `Related tests` row, green
 *  when the row passed (a related-tests row only when it exited 0: a failure the baseline covers is still a failure). */
export function stampsOf(run) {
  const out = [];
  for (const { repo, rows } of verifyBlocks(readIf(path.join(run, 'evidence', 'final.md')))) {
    for (const [name, cmd, status, result, , at] of rows) {
      let paths; let green = status === 'pass';
      if (name.startsWith('Spec ')) paths = [norm(name.slice(5).trim())];
      else if (name === 'Regression test') paths = pathTokens(cmd);
      else if (name === 'Related tests') { paths = pathTokens(cmd); green = green && /^exit 0\b/.test(result); } else continue;
      for (const p of paths) out.push({ path: p, repo, at, green, status, result });
    }
  }
  return out;
}

/** The shipping HEAD of each repository: the real HEAD of its worktree (null when it cannot be read). */
function shipping(state, headOf) {
  const cache = new Map();
  return (repo) => {
    if (!cache.has(repo)) {
      const wt = state.repos?.[repo]?.worktree;
      let h = null;
      try { h = wt ? String(headOf(wt)).trim() || null : null; } catch { h = null; }
      cache.set(repo, h);
    }
    return cache.get(repo);
  };
}

/** The stamps a cell's tests reach, sorted: green at the shipping SHA, green at another SHA, not green. */
function reach(tokens, stamps, ship) {
  const hits = stamps.filter((s) => tokens.some((t) => samePath(t, s.path)));
  const green = hits.filter((s) => s.green);
  return { ok: green.filter((s) => sameSha(s.at, ship(s.repo) ?? '')), stale: green.filter((s) => !sameSha(s.at, ship(s.repo) ?? '')), failing: hits.filter((s) => !s.green) };
}
const staleSay = (s, ship) => (ship(s.repo)
  ? `${s.path} was stamped green at ${sha12(s.at)}, the shipping HEAD of ${s.repo} is ${sha12(ship(s.repo))}: rerun \`verify.mjs checks\` at the shipping HEAD`
  : `${s.path} was stamped green at ${sha12(s.at)}, and the shipping HEAD of ${s.repo} cannot be read: set repos.${s.repo}.worktree in state.yaml`);

/** P-AC: { problems, mapped: Map<criterion, how>, byId: Map<criterion, problem> }. */
export function acCheck(run, opts = {}) {
  const o = withDefaults(opts);
  const mapped = new Map(); const byId = new Map(); const problems = [];
  const criteria = criteriaOf(run);
  if (!criteria.length) return { problems: ['intake.md names no acceptance criterion as AC-<n>: write each criterion of the ticket and of its comments there (a ticket with none: the goal the plan states, as AC-1)'], mapped, byId };
  const matrix = readIf(path.join(run, 'verification', 'ac-matrix.md'));
  if (matrix === null) return { problems: ['verification/ac-matrix.md is missing: one row per criterion naming the test that proves it (shared/ac-verify.md §4)'], mapped, byId };
  const rows = (table(matrix, [/^id$/]) ?? []).map((r) => ({ id: r.get(/^id$/), status: r.get(/^status$/), line: r.line, get: r.get }));
  const stamps = stampsOf(run);
  const ship = shipping(stateOf(run), o.headOf);
  const answers = ownerAnswerLines(entriesOf(run, o));
  const say = (id, p) => { problems.push(`${id}: ${p}`); byId.set(id, p); };
  for (const id of criteria) {
    const manual = answers.filter((e) => [e.ac].flat().includes(id)).at(-1);
    if (manual) {
      if (/^a\b/i.test(String(manual.option ?? 'A'))) mapped.set(id, `the owner's manual check (${manual.sheet}/${manual.item})`);
      else say(id, `the owner's manual check failed (${manual.sheet}/${manual.item}, ${manual.option}): back to the fix`);
      continue;
    }
    const its = rows.filter((r) => r.id === id || r.id.startsWith(`${id}.`));
    if (!its.length) { say(id, 'no row in verification/ac-matrix.md: add one naming the test that proves it'); continue; }
    const tokens = its.flatMap((r) => pathTokens(cellsOf(r.line).slice(1).join(' ')));
    // The tests the rows name (their Test column, else their Method), each of which must be green: one green test never
    // stands for a row whose other named test did not run (plan 076 final review F3).
    const named = [...new Set(its.flatMap((r) => pathTokens(r.get(/^tests?$/) || r.get(/^method$/))).filter((t) => isTestPath(t)))];
    const missing = named.find((t) => !reach([t], stamps, ship).ok.length);
    if (missing) {
      const m = reach([missing], stamps, ship);
      if (m.stale.length) say(id, staleSay(m.stale[0], ship));
      else if (m.failing.length) say(id, `${m.failing[0].path} is not green at the shipping HEAD (${m.failing[0].status}: ${m.failing[0].result}): fix the code or the test, then rerun \`verify.mjs checks\``);
      else say(id, `no test its row names (${missing}) is stamped green by verify.mjs: pass it to \`verify.mjs checks\` (--specs or --e2e) at the shipping HEAD, or record the owner's manual check (an answer line with ac: ${id}, shared/ac-verify.md §4)`);
      continue;
    }
    const r = reach(named.length ? named : tokens, stamps, ship);
    if (r.ok.length) mapped.set(id, r.ok.map((s) => `${s.path} (${s.repo}@${sha12(s.at)})`).join(', '));
    else if (r.stale.length) say(id, staleSay(r.stale[0], ship));
    else if (r.failing.length) say(id, `${r.failing[0].path} is not green at the shipping HEAD (${r.failing[0].status}: ${r.failing[0].result}): fix the code or the test, then rerun \`verify.mjs checks\``);
    else {
      const named = tokens.filter((t) => t.includes('/') || isTestPath(t));
      say(id, `no test its row names (${named.join(', ') || 'none'}) is stamped green by verify.mjs: pass it to \`verify.mjs checks\` (--specs or --e2e) at the shipping HEAD, or record the owner's manual check (an answer line with ac: ${id}, shared/ac-verify.md §4)`);
    }
  }
  return { problems, mapped, byId };
}

// AC matrix rendering (plan 077 slice 6): the tool copies and computes, the model judges. `work/ac-map.txt` is the model's
// mapping (which test proves which criterion, and why); criteria, the verify stamps, the shipping SHA and the owner's
// manual-check answers are read from the run. The tool never infers which test proves a criterion.
const AC_MAP = 'work/ac-map.txt';
const MAP_LINE = /^\s*(?:[-*]\s+)?[`*]*((?:AC|D)-[\w.]*\w)[`*]*\s+(\S+)\s+(?:—|–|--|-)\s+(\S.*)$/;
const RUN_ROW = /^(?:AC-r\d+|AC-p\w*|D-\d+)$/; // the rows a run makes beside the ticket's criteria
const cell = (s, max = 220) => { const t = String(s ?? '').replace(/\s+/g, ' ').replace(/\|/g, '/').trim(); return t.length > max ? `${t.slice(0, max - 1)}…` : t; };
const unq = (s) => s.replace(/^["'`“”]+|["'`“”]+$/g, '').trim();

// A map target is a test path with an extension (optionally `<repo>:<path>`), or `manual`; a record of the run is no test.
const isPathTarget = (t) => pathTokens(t)[0] === t;

/** The mapping lines of work/ac-map.txt: { entries: [{ id, targets, manual, why, proxy, notRun, n }], problems }. */
export function parseAcMap(text) {
  const entries = []; const problems = [];
  (text ?? '').split('\n').forEach((raw, i) => {
    const l = raw.replace(/\r$/, '');
    if (!l.trim() || /^\s*#/.test(l)) return;
    const m = l.match(MAP_LINE);
    if (!m) { problems.push(`${AC_MAP} line ${i + 1}: not \`AC-n <test path or manual> — <why this test proves it>\`: ${l.trim().slice(0, 100)}`); return; }
    const [, id, target, rest0] = m;
    // `; not run: <reason>`: the model's note that the test could not run (it fails on a selector or the environment).
    const nr = rest0.match(/;?\s*\bnot run:\s*(.*?)(?=;?\s*\bproxy:|$)/i);
    const rest = nr ? rest0.replace(nr[0], '') : rest0;
    const [why, ...px] = rest.split(/;?\s*\bproxy:\s*/i);
    const manual = unq(target).toLowerCase() === 'manual';
    const targets = manual ? [] : unq(target).split(',').map((t) => norm(unq(t))).filter(Boolean);
    const bad = manual ? [] : (targets.length ? targets.filter((t) => !isPathTarget(t)) : [unq(target)]);
    if (bad.length) { problems.push(`${AC_MAP} line ${i + 1}: "${bad[0]}" is neither a test path nor \`manual\`: write the test file's path with its extension, or manual`); return; }
    entries.push({ id, targets, manual, why: why.trim(), proxy: px.join(' ').trim(), notRun: (nr?.[1] ?? '').trim().replace(/;$/, '').trim(), n: i + 1 });
  });
  return { entries, problems };
}

/** The text of a criterion in intake.md (a list item, or the first cell after its ID in a table row). */
function criterionText(text, id) {
  for (const l of (text ?? '').split('\n')) {
    if (l.match(CRITERION)?.[1] !== id) continue;
    if (/^\s*\|/.test(l)) {
      const c = cellsOf(l).map((x) => x.replace(/\*\*|`/g, '').trim());
      return unq(c.slice(c.findIndex((x) => x.startsWith(id)) + 1).find((x) => x && !/^AC$/i.test(x)) ?? '');
    }
    return l.replace(CRITERION, '').replace(/^[*_`]*[\s:.)—–-]*/, '').trim();
  }
  return '';
}

const RANK = { confirmed: 0, probable: 1, deviation: 1, 'not run': 2, unmet: 3 };
const keyOf = (s) => `${s.repo}\u0000${s.path}`;
/** The one stamped (repo, path) a map target names: { stamp } (none when nothing matches) or { ambiguous: [labels] }. An exact
 *  path wins; else a suffix of whole path segments; `<repo>:<path>` narrows to one repository. */
function resolveTarget(target, stamps) {
  let t = target; let pool = stamps;
  const m = target.match(/^([\w.-]+):(?!\/)(.+)$/);
  if (m && stamps.some((s) => s.repo === m[1])) { t = m[2]; pool = stamps.filter((s) => s.repo === m[1]); }
  const uniq = (list) => [...new Map(list.map((s) => [keyOf(s), s])).values()];
  const exact = uniq(pool.filter((s) => s.path === t));
  const hits = exact.length === 1 ? exact : exact.length > 1 ? exact : uniq(pool.filter((s) => samePath(t, s.path)));
  if (hits.length > 1) return { ambiguous: hits.map((s) => (new Set(hits.map((h) => h.path)).size < hits.length ? `${s.repo}:${s.path}` : s.path)).sort() };
  return { stamp: hits[0] ?? null, path: t };
}
// The ID an Evidence cell cites: one the run's ledger has (SKILL.md of each playbook; checks.mjs labels reads it).
const evidenceCell = (cite, evid) => (cite ? `${cite}${evid.length ? ` (${evid.join(', ')})` : ''}` : evid.join(', ') || 'none');
const EVIDENCE_CITE = { 'feature-development': () => 'E-G3.4', 'bug-resolution': () => 'E-G4', 'ticket-tester': (id) => `E-${id}` };
/** verification/ac-matrix.md rendered from the run's records and the model's map: { text, problems }. text is null when
 *  nothing can be rendered (no map, no criterion); problems are the map's own (a malformed line, an unknown ID). */
export function renderAcMatrix(run, opts = {}) {
  const o = withDefaults(opts);
  const mapText = readIf(path.join(run, AC_MAP));
  if (mapText === null) return { text: null, problems: [`${AC_MAP} is missing: write one line per criterion, \`AC-n <test path or manual> — <why this test proves it; proxy: <note> when the flow is a stand-in>\` (several lines per criterion allowed), then rerun \`checks.mjs ac <run> --write\``] };
  const criteria = criteriaOf(run);
  if (!criteria.length) return { text: null, problems: [] }; // acCheck says what is missing
  const intake = idsIn(readIf(path.join(run, 'intake.md'))).length ? readIf(path.join(run, 'intake.md')) : readIf(path.join(run, 'work', 'test-plan.md'));
  const { entries, problems } = parseAcMap(mapText);
  const ids = [...criteria];
  const lines = new Map();
  for (const e of entries) {
    if (!criteria.includes(e.id) && !RUN_ROW.test(e.id)) { problems.push(`${AC_MAP} line ${e.n}: ${e.id} is no criterion of intake.md (nor an AC-r, AC-p or D row): fix the ID or add the criterion to intake.md`); continue; }
    if (!ids.includes(e.id)) ids.push(e.id);
    lines.set(e.id, [...(lines.get(e.id) ?? []), e]);
  }
  const state = stateOf(run);
  const stamps = stampsOf(run);
  const ship = shipping(state, o.headOf);
  const answers = ownerAnswerLines(entriesOf(run, o));
  const rows = ids.map((id) => {
    const mine = lines.get(id) ?? [];
    const items = []; // { kind, say }
    const evid = []; const shown = [];
    const manual = answers.filter((e) => [e.ac].flat().includes(id)).at(-1);
    const accepted = manual && /^a\b/i.test(String(manual.option ?? 'A'));
    const isD = /^D-/.test(id); // a design row: the owner's A accepts the difference (a deviation) instead of settling it
    if (accepted && !isD) {
      items.push({ kind: 'confirmed' }); evid.push(`answer ${manual.sheet}/${manual.item} (${manual.option ?? 'A'})`);
    } else if (manual && !accepted) items.push({ kind: 'unmet', say: isD ? `the owner rejected the deviation (${manual.sheet}/${manual.item}, ${manual.option}): back to the fix` : `the owner's manual check failed (${manual.sheet}/${manual.item}, ${manual.option}): back to the fix` });
    if (!mine.length && !manual) items.push({ kind: 'not run', say: `no line for ${id} in ${AC_MAP}` });
    for (const e of mine) {
      const add = (it) => items.push(e.notRun && it.kind === 'unmet' ? { kind: 'not run', say: e.notRun } : it); // the note only lowers
      for (const t of e.targets) {
        const res = resolveTarget(t, stamps);
        if (res.ambiguous) {
          shown.push(t);
          problems.push(`${AC_MAP} line ${e.n}: ${t} matches ${res.ambiguous.join(', ')}: write the longer path${new Set(stamps.map((s) => s.repo)).size > 1 ? ' or <repo>:<path>' : ''}`);
          items.push({ kind: 'not run', say: `${t} is ambiguous (it matches ${res.ambiguous.join(', ')}): write the longer path` });
          continue;
        }
        const r = res.stamp ? reach([res.stamp.path], stamps.filter((s) => keyOf(s) === keyOf(res.stamp)), ship) : { ok: [], stale: [], failing: [] };
        const red = r.failing.find((s) => sameSha(s.at, ship(s.repo) ?? '')); // a red stamp at the shipping SHA beats a green one of the same test
        const hit = r.ok[0] ?? r.stale[0] ?? r.failing[0];
        const p = hit?.path ?? res.path;
        shown.push(p);
        if (accepted && !isD) continue; // the owner's answer decides, as acCheck reads it
        if (red) add({ kind: 'unmet', say: `${p} is not green at the shipping HEAD (${red.status})` });
        else if (r.ok.length) { items.push({ kind: 'confirmed' }); evid.push(`${p}@${sha12(r.ok[0].at)}`); }
        else if (r.stale.length) items.push({ kind: 'not run', say: `${p} was stamped at ${sha12(r.stale[0].at)}, the shipping HEAD of ${r.stale[0].repo} is ${sha12(ship(r.stale[0].repo))}: rerun verify.mjs checks` });
        else if (r.failing.length) add({ kind: 'unmet', say: `${p} is not green at the shipping HEAD (${r.failing[0].status})` });
        else items.push({ kind: 'not run', say: `no verify.mjs stamp for ${p}` });
      }
      if (e.manual && !manual) items.push({ kind: 'probable', say: 'manual check pending' });
      if (e.notRun && !(accepted && !isD)) items.push({ kind: 'not run', say: e.notRun });
    }
    const worst = items.reduce((w, x) => (RANK[x.kind] > RANK[w.kind] ? x : w), { kind: 'confirmed' });
    const proxy = mine.map((e) => e.proxy).filter(Boolean).join('; ');
    let status = worst.kind === 'confirmed' ? 'confirmed' : `${worst.kind}: ${worst.say}`;
    if (worst.kind === 'confirmed' && proxy && !(accepted && !isD)) status = `probable: proxy flow: ${proxy}; the owner decides`;
    // A design row the owner accepted as intended: a deviation citing the answer (the form checks.mjs hyperShipProblems reads).
    if (accepted && isD && worst.kind !== 'confirmed') status = `deviation (answer ${manual.sheet}/${manual.item})`;
    const isAc = criteria.includes(id) || /^AC-/.test(id);
    const whys = mine.map((e) => e.why).filter(Boolean).join('; ');
    const method = [mine.some((e) => e.targets.length) && 'test', (mine.some((e) => e.manual) || manual) && 'manual check'].filter(Boolean).join(' + ');
    return { id, isAc, status, kind: /^deviation/.test(status) ? 'deviation' : status.split(':')[0], expected: criteria.includes(id) ? criterionText(intake, id) : whys, note: criteria.includes(id) ? whys : proxy, method, test: [...new Set(shown)].join(', ') || 'none', evidence: evidenceCell(EVIDENCE_CITE[state.playbook]?.(id), [...new Set(evid)]) };
  });
  const subject = (readIf(path.join(run, 'intake.md')) ?? '').split('\n').find((l) => /^#\s+\S/.test(l))?.replace(/^#\s+/, '').trim() || path.basename(run);
  const at = Object.entries(state.repos ?? {}).filter(([, r]) => r?.worktree).map(([k]) => (ship(k) ? `${k}@${sha12(ship(k))}` : null)).filter(Boolean);
  const count = (pick) => { const set = rows.filter(pick); const dev = set.filter((r) => r.kind === 'deviation').length; return `${set.filter((r) => r.kind === 'confirmed').length}/${set.length} confirmed${dev ? `, ${dev} by deviation` : ''}`; };
  const out = [`# AC matrix: ${cell(subject, 100)}${at.length ? ` at ${at.join(', ')}` : ''}`, '',
    '| ID | Expected | Method | Test | Evidence | Status | D-rows | Note |', '|---|---|---|---|---|---|---|---|',
    ...rows.map((r) => `| ${r.id} | ${cell(r.expected)} | ${r.method} | ${cell(r.test)} | ${cell(r.evidence)} | ${cell(r.status)} | | ${cell(r.note)} |`), '',
    `AC: ${count((r) => r.isAc)}. Design rows: ${count((r) => !r.isAc)}. Rendered by \`checks.mjs ac --write\` from ${AC_MAP}, the verify stamps and the owner's answers.`, ''];
  return { text: out.join('\n'), problems };
}

/** Writes verification/ac-matrix.md from renderAcMatrix; returns what it returned. */
export function writeAcMatrix(run, opts = {}) {
  const r = renderAcMatrix(run, opts);
  if (r.text !== null) {
    fs.mkdirSync(path.join(run, 'verification'), { recursive: true });
    fs.writeFileSync(path.join(run, 'verification', 'ac-matrix.md'), r.text);
  }
  return r;
}

const DESIGN_FILE = 'verification/design-parity.md';
/** P-DESIGN: { problems, caps (what keeps the outcome below a clean pass), notes, applies }. */
export function designCheck(run, opts = {}) {
  const o = withDefaults(opts);
  const text = readIf(path.join(run, DESIGN_FILE));
  if (text === null) return { problems: [`${DESIGN_FILE} is missing: write \`Design source: <role>: <where>\` with one row per touched screen at each state and breakpoint its bound frames show, and its parity spec, or \`Design source: none\`, or \`User-facing UI: no\` (shared/design-parity.md)`], caps: [], notes: [], applies: true };
  if (/^no\b/i.test(field(text, 'User-facing UI') ?? '')) return { problems: [], caps: [], notes: ['no user-facing UI: no design bar'], applies: false };
  const source = field(text, 'Design source');
  if (!source) return { problems: [`${DESIGN_FILE} has no \`Design source:\` line: name the source by its role (a design tool, design-system tokens, a spec in the ticket, an image the owner supplied) or none`], caps: [], notes: [], applies: true };
  if (/^none\b/i.test(source)) {
    if (textsUnder(path.join(run, 'sheets')).some((t) => /no design source/i.test(t))) return { problems: [], caps: ['a user-facing change with no design source: the owner decides whether that is acceptable'], notes: [], applies: true };
    return { problems: ['no design source: say "no design source" on the plan sheet, so the owner decides whether that is acceptable'], caps: [], notes: [], applies: true };
  }
  const rows = table(text, [/screen/, /spec/]);
  if (!rows?.length) return { problems: [`the design source is set but ${DESIGN_FILE} names no touched screen: one row per touched screen at each state and breakpoint its bound frames show, with its parity spec`], caps: [], notes: [], applies: true };
  const caps = /^image\b/i.test(source) ? ['the design source is an image: values are not measurable, the parity specs check structure and order only'] : [];
  const problems = [];
  const stamps = stampsOf(run);
  const ship = shipping(stateOf(run), o.headOf);
  for (const r of rows) {
    const label = [r.get(/screen/), r.get(/state|breakpoint/)].filter(Boolean).join(' / ');
    const spec = r.get(/spec/);
    if (/^not covered\b/i.test(spec)) {
      const why = r.get(/note|why|reason/);
      if (why) caps.push(`${label}: not covered (${why})`);
      else problems.push(`${label}: not covered without a reason: say why the frame's state cannot be measured`);
      continue;
    }
    const tokens = pathTokens(spec);
    const x = reach(tokens, stamps, ship);
    if (x.ok.length) continue;
    if (x.stale.length) problems.push(`${label}: ${staleSay(x.stale[0], ship)}`);
    else if (x.failing.length) problems.push(`${label}: ${x.failing[0].path} is not green at the shipping HEAD (${x.failing[0].status}: ${x.failing[0].result}): fix the UI or the spec, then rerun \`verify.mjs checks\``);
    else problems.push(`${label}: no parity spec it names (${tokens.join(', ') || 'none'}) is stamped green by verify.mjs: pass it to \`verify.mjs checks --e2e\` at the shipping HEAD`);
  }
  return { problems, caps, notes: [], applies: true };
}

/** The last review covered the shipping SHA: { problems }. */
export function reviewCheck(run, opts = {}) {
  const o = withDefaults(opts);
  const reviews = entriesOf(run, o).filter((e) => e.kind === 'review');
  if (!reviews.length) return { problems: ['no review line: the diff that ships has no independent review ([R-REV-01]): run it over the diff and append its review line with head'] };
  const last = reviews.at(-1);
  const problems = [];
  const open = (Number(last.critical) || 0) + (Number(last.high) || 0);
  if (open) problems.push(`the last review round (${last.round}) has ${last.critical} Critical and ${last.high} High open: fix them and recheck`);
  const heads = last.heads && typeof last.heads === 'object' ? last.heads : null;
  if (!heads && typeof last.head !== 'string') return { problems: [...problems, 'the last review line names no head: append it with head: <the SHA the reviewer read> (heads: {<repo>: <sha>} across repositories)'] };
  const state = stateOf(run);
  const blocked = new Set(verifyBlocks(readIf(path.join(run, 'evidence', 'final.md'))).map((b) => b.repo));
  const repos = Object.entries(state.repos ?? {}).filter(([k, r]) => r?.worktree && (!blocked.size || blocked.has(k)));
  if (!repos.length) problems.push('no repository with a worktree in state.yaml: set repos.<key>.worktree, so the reviewed head can be compared with the shipping HEAD');
  for (const [repo, r] of repos) {
    const sha = heads?.[repo] ?? (typeof last.head === 'string' && (!last.repo || last.repo === repo) ? last.head : null);
    if (!sha) { problems.push(`the last review line names no head for ${repo}: add heads: {${repo}: <the SHA the reviewer read>}`); continue; }
    let ship;
    try { ship = String(o.headOf(r.worktree)).trim(); } catch (e) { problems.push(`${repo}: cannot read HEAD in ${r.worktree}: ${String(e.message).split('\n')[0]}`); continue; }
    if (sameSha(sha, ship)) continue;
    let files;
    try { files = o.changedSince(r.worktree, sha); } catch (e) { problems.push(`${repo}: cannot diff the reviewed ${sha12(sha)} against HEAD: ${String(e.message).split('\n')[0]}`); continue; }
    // A file a base merge brought, which the run's own diff does not hold, is the base's code, not the run's.
    let own = null;
    try { if (r.base) own = new Set(o.runFiles(r.worktree, r.base).map(norm)); } catch { own = null; }
    // Only a test written after the review (added since the reviewed head) ships unreviewed: an edited test can loosen an
    // assertion (R-TEST-03), and a file in a test folder is not a test by its folder alone (plan 076 final review F4).
    let added = new Set();
    try { added = new Set(o.addedSince(r.worktree, sha).map(norm)); } catch { added = new Set(); }
    const code = files.map(norm).filter((f) => !(isTestFile(f) && added.has(f)) && (!own || own.has(f)));
    if (code.length) problems.push(`${repo}: ${code.join(', ')} changed since the reviewed ${sha12(sha)} and the review has not read ${code.length === 1 ? 'it: rerun the review over it' : 'them: rerun the review over them'} (only a test added since the review is exempt)`);
  }
  return { problems };
}

const ORDER = ['FAIL', 'BLOCKED', 'PASS WITH NOTES'];
/** ticket-tester's verdict (references/checks-and-proofs.md §5) from its records: { verdict, reasons: [{ verdict, why }] }. */
export function verdictOf(run, opts = {}) {
  const o = withDefaults(opts);
  const reasons = [];
  const add = (verdict, why) => reasons.push({ verdict, why });
  const PWN = 'PASS WITH NOTES';
  // The criteria: each row's status, and whether its test is stamped green at the shipping SHA.
  const ac = acCheck(run, o);
  const criteria = criteriaOf(run);
  const matrix = readIf(path.join(run, 'verification', 'ac-matrix.md'));
  if (!criteria.length || matrix === null) add('BLOCKED', ac.problems[0]);
  const rows = (table(matrix, [/^id$/]) ?? []).map((r) => ({ id: r.get(/^id$/), status: r.get(/^status$/) }));
  for (const id of matrix === null ? [] : criteria) {
    const its = rows.filter((r) => r.id === id || r.id.startsWith(`${id}.`));
    const byOwner = /owner's manual check \(/.test(ac.mapped.get(id) ?? '');
    if (!its.length && !byOwner) { add('BLOCKED', `${id}: no row in the matrix: not run`); continue; }
    const statuses = byOwner ? ['confirmed'] : its.map((r) => r.status.toLowerCase());
    const worst = statuses.find((s) => /^(?:unmet|fail|refuted)/.test(s)) ?? statuses.find((s) => /^not run/.test(s)) ?? statuses.find((s) => !/^confirmed/.test(s));
    if (worst && /^(?:unmet|fail|refuted)/.test(worst)) add('FAIL', `${id}: ${worst}`);
    else if (worst && /^not run/.test(worst)) add('BLOCKED', `${id}: ${worst}`);
    else if (worst) add(PWN, `${id}: ${worst}`);
    else if (ac.byId.has(id)) add(PWN, `${id}: confirmed on the matrix, but ${ac.byId.get(id)}`);
  }
  // The checks verify ran: a failing row (a red build, a new failure) fails; one not run, pending or stale is a note.
  const fin = readIf(path.join(run, 'evidence', 'final.md'));
  if (fin === null) add(PWN, 'evidence/final.md has no verify block: the checks were not run by verify.mjs');
  else for (const p of [...blockProblems(fin, { mode: modeOf(stateOf(run)) }), ...headProblems(run, fin, { headOf: o.headOf })]) add(/ failed: /.test(p) ? 'FAIL' : PWN, p);
  // Findings, as the judge settled them.
  const ev = path.join(run, 'evidence');
  for (const f of (fs.existsSync(ev) ? fs.readdirSync(ev) : []).filter((n) => /^F\d+\.md$/.test(n)).sort()) {
    const text = readIf(path.join(ev, f));
    const judged = field(text, 'judged');
    if (judged && /\b(?:not real|rejected|withdrawn|not a defect)\b/i.test(judged)) continue;
    const said = judged ?? field(text, 'Severity') ?? '';
    const sev = said.match(/\b(Critical|High|Medium|Low)\b/i)?.[1];
    const adjacent = /already there|pre-?existing/i.test(said);
    const id = f.replace(/\.md$/, '');
    if (sev && /^(?:critical|high)$/i.test(sev) && !adjacent) add('FAIL', `${id}: ${said}`);
    else add(PWN, `${id}: ${said || 'no severity'}`);
  }
  // Design differences the owner answers on the final sheet.
  for (const r of table(readIf(path.join(run, 'work', 'layout', 'd-rows.md')), [/^id$/, /severity/, /answer/]) ?? []) {
    const answer = r.get(/answer/).toLowerCase(); const sev = r.get(/severity/);
    if (/^accepted/.test(answer)) continue;
    add(/^rejected/.test(answer) && /^(?:critical|high)/i.test(sev) ? 'FAIL' : PWN, `${r.get(/^id$/)}: ${sev}, ${answer || 'open'}`);
  }
  const d = designCheck(run, o);
  for (const p of [...d.problems, ...d.caps]) add(PWN, p);
  return { verdict: ORDER.find((v) => reasons.some((x) => x.verdict === v)) ?? 'PASS', reasons };
}

/** The proof bars of the run's playbook together: { problems, notes }. */
export function proofCheck(run, opts = {}) {
  const o = withDefaults(opts);
  const state = stateOf(run);
  const mode = modeOf(state);
  let block;
  if (mode === 'bug') block = g4Check(run, { headOf: o.headOf }).problems;
  else {
    const fin = readIf(path.join(run, 'evidence', 'final.md'));
    block = fin === null ? ['evidence/final.md is missing: run `verify.mjs checks` and `verify.mjs suite` at the shipping HEAD'] : [...blockProblems(fin, { mode }), ...headProblems(run, fin, { headOf: o.headOf })];
  }
  const ac = acCheck(run, o);
  const design = designCheck(run, o);
  const review = state.playbook === 'ticket-tester' ? [] : reviewCheck(run, o).problems;
  const parts = { block, ac: ac.problems.map((p) => `ac: ${p}`), design: design.problems.map((p) => `design: ${p}`), review: review.map((p) => `review: ${p}`) };
  return { problems: [...parts.block, ...parts.ac, ...parts.design, ...parts.review], notes: [...design.caps, ...design.notes], parts };
}
