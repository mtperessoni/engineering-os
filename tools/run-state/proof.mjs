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

const DESIGN_FILE = 'verification/design-parity.md';
/** P-DESIGN: { problems, caps (what keeps the outcome below a clean pass), notes, applies }. */
export function designCheck(run, opts = {}) {
  const o = withDefaults(opts);
  const text = readIf(path.join(run, DESIGN_FILE));
  if (text === null) return { problems: [`${DESIGN_FILE} is missing: write \`Design source: <role>: <where>\` with one row per touched screen, state and breakpoint and its parity spec, or \`Design source: none\`, or \`User-facing UI: no\` (shared/design-parity.md)`], caps: [], notes: [], applies: true };
  if (/^no\b/i.test(field(text, 'User-facing UI') ?? '')) return { problems: [], caps: [], notes: ['no user-facing UI: no design bar'], applies: false };
  const source = field(text, 'Design source');
  if (!source) return { problems: [`${DESIGN_FILE} has no \`Design source:\` line: name the source by its role (a design tool, design-system tokens, a spec in the ticket, an image the owner supplied) or none`], caps: [], notes: [], applies: true };
  if (/^none\b/i.test(source)) {
    if (textsUnder(path.join(run, 'sheets')).some((t) => /no design source/i.test(t))) return { problems: [], caps: ['a user-facing change with no design source: the owner decides whether that is acceptable'], notes: [], applies: true };
    return { problems: ['no design source: say "no design source" on the plan sheet, so the owner decides whether that is acceptable'], caps: [], notes: [], applies: true };
  }
  const rows = table(text, [/screen/, /spec/]);
  if (!rows?.length) return { problems: [`the design source is set but ${DESIGN_FILE} names no touched screen: one row per touched screen, state and breakpoint, with its parity spec`], caps: [], notes: [], applies: true };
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
      else problems.push(`${label}: not covered without a reason: say why (the design does not draw it, and no design-system tokens are bound to compare it with)`);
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
