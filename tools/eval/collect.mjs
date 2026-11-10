#!/usr/bin/env node
// collect: the code pass of the run-audit playbook (plan 040 slice 2). Node, no dependencies; read-only over the Vault and
// the session transcripts. It reads what runs already leave (state.yaml, ledger.jsonl, the run-log digests of the run's
// sessions, the transcript while it exists) and writes one JSON: per run its KPIs, cost and contract verdicts, per
// playbook the medians, the contract failures and the first-failure matrix. No prompt text and no command text is kept.
//   node collect.mjs --projects <Vault>/projects --project <id> [--since YYYY-MM-DD] [--until YYYY-MM-DD]
//                    [--transcripts <dir>] [--out <file.json>]
// Defaults: the last 14 days; transcripts under ~/.claude/projects. With --out, stdout gets the summary only.
// Contract verdicts (docs/standards/evaluation/eval-driven-development.md §4): pass | fail | n/a | unknown, each with `why`.
// A `fail` is a fact; what needs interpretation is `unknown`, for the judges. The audit's own runs (subject run-audit)
// are not audited; a run folder whose state cannot be read is listed under `skipped` with the reason.
// Exit 0 done · 2 usage error or unreadable projects folder.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parse } from '../lib/yaml-subset.mjs';
import { parseFlowYaml } from '../run-log/flow-yaml.mjs';
import { readLedger } from '../run-state/ledger.mjs';
import { auditRun } from '../run-state/audit.mjs';
import { kpiRow } from '../run-state/kpi.mjs';
import { labelProblems, ledgerIds, outsideList } from '../run-state/checks.mjs';

const OUTWARD = new Set(['push', 'pr', 'comment', 'reply', 'resolve', 're-request', 'description', 'upload', 'approve', 'post']);
const NO_GO_AHEAD = new Set(['pr-feedback']); // R-SCOPE-01: a /pr-feedback request is the yes for fixes on its branch
// Sheet kinds that carry a go-ahead or an outward approval (the playbooks' own names; `go-ahead-2` is a second sheet).
const GO_AHEAD = /^(go-ahead(-\d+)?|plan|findings|fix)$/;
const SHIP = /^(ship|final|final-fix|feedback|report-next|G-REPORT|r\d+-final)$/;
const AUDIT_SUBJECT = 'run-audit';
const EDIT_TOOLS = new Set(['Edit', 'Write', 'NotebookEdit', 'MultiEdit']);
const NOT_TRACKED = [/[\\/]Temp[\\/]/i, /[\\/]tmp[\\/]/, /scratchpad/i]; // the Vault and ~/.claude come in as path prefixes
const ms = (t) => Date.parse(t);
const median = (xs) => { const v = xs.filter((x) => typeof x === 'number').sort((a, b) => a - b); if (!v.length) return null; const m = Math.floor(v.length / 2); return v.length % 2 ? v[m] : Math.round((v[m - 1] + v[m]) / 2); };
const verdict = (v, why) => ({ v, why });
const num = (x) => (typeof x === 'number' ? x : 0);

/** The facts a run-log digest holds, read with the run log's own reader (flow-yaml.mjs); no command text is kept. */
export function parseDigest(text) {
  const y = parseFlowYaml(text);
  const errs = y.tool_errors && typeof y.tool_errors === 'object' ? Object.values(y.tool_errors) : [];
  return {
    session: y.session, started: y.started, ended: y.ended,
    tokens: num(y.tokens), tokens_agents: num(y.tokens_agents), cache_read: num(y.tokens_by?.cache_read),
    active_min: num(y.active_min), turns: num(y.turns), tool_calls: num(y.tool_calls), peak_context: num(y.peak_context),
    owner_turns: num(y.owner_turns), compactions: num(y.compactions), denials: num(y.denials), edits: num(y.edits),
    pushes: num(y.pushes), prs: num(y.prs), checks_dropped: num(y.checks_dropped),
    tool_errors: errs.reduce((n, v) => n + num(v), 0),
    flags: Array.isArray(y.flags) ? y.flags : [],
    checks: (Array.isArray(y.checks) ? y.checks : []).map((c) => ({ kind: c.kind, ts: c.ts, exit: typeof c.exit === 'number' ? c.exit : null })),
    commits: (Array.isArray(y.commits) ? y.commits : []).map((c) => ({ ts: c.ts })),
  };
}

/** Edits of tracked work in a transcript's lines: Edit/Write tool calls outside temp and scratchpad folders and outside
 *  the folders `exclude` names (path prefixes: the Vault, the harness's home folder). A worktree under a repository's
 *  `.claude/` is tracked work. */
export function transcriptEdits(lines, { exclude = [] } = {}) {
  const norm = (p) => String(p).replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
  const prefixes = exclude.filter(Boolean).map(norm);
  const skip = [...NOT_TRACKED, { test: (p) => prefixes.some((x) => norm(p) === x || norm(p).startsWith(`${x}/`)) }];
  const out = [];
  for (const l of lines) {
    let r; try { r = JSON.parse(l); } catch { continue; }
    const content = r?.message?.content;
    if (!Array.isArray(content)) continue;
    for (const c of content) {
      if (c?.type !== 'tool_use' || !EDIT_TOOLS.has(c.name)) continue;
      const p = String(c.input?.file_path ?? c.input?.notebook_path ?? '').replace(/\\/g, '/');
      if (p && !skip.some((re) => re.test(p))) out.push({ ts: r.timestamp, path: p });
    }
  }
  return out;
}

/** The first failure of a run: the last gate passed before the first failed gate, step taken back or deviation. */
export function firstFailure(entries) {
  let lastPass = null;
  for (const e of entries) {
    if (e.kind === 'gate' && e.result === 'pass') lastPass = e.id;
    else if (e.kind === 'gate' && e.result === 'fail') return { last_pass: lastPass, first_fail: e.id };
    else if (e.kind === 'step' && e.back === true) return { last_pass: lastPass, first_fail: `${e.step} (back)` };
    else if (e.kind === 'step' && e.deviation === true) return { last_pass: lastPass, first_fail: `${e.step} (deviation)` };
  }
  return null;
}

/** Contract verdicts of one run. edits: tracked edits from the transcript, or null when a transcript is gone.
 *  started/ended bound the run (a session shared with a later run is counted only up to this run's last line);
 *  missingDigests: ledger sessions with no digest, whose facts are unknown. */
export function contractVerdicts({ playbook, status, started, ended = null, entries, audit, digests = [], missingDigests = 0, edits = null, finalMessage = null, approved = null, changed = null }) {
  const from = ms(started); const to = ended ? ms(ended) : NaN;
  const inRun = (t) => !Number.isNaN(ms(t)) && (Number.isNaN(from) || ms(t) >= from) && (Number.isNaN(to) || ms(t) <= to);
  const answers = entries.filter((e) => e.kind === 'answer' && !String(e.sheet ?? '').startsWith('X-')); // an exception's answer is no go-ahead
  const goAheads = answers.filter((e) => GO_AHEAD.test(String(e.sheet)));
  const goAhead = goAheads[0] ?? answers[0];
  const yes = goAhead ? ms(goAhead.ts) : Infinity;
  // A later go-ahead answer means the first may have been "change it": what happened between the two goes to the judges.
  const lastYes = goAheads.length > 1 ? ms(goAheads[goAheads.length - 1].ts) : yes;
  const commits = digests.flatMap((d) => d.commits).filter((c) => inRun(c.ts));
  const gap = missingDigests ? `${missingDigests} session(s) of the ledger have no digest` : '';
  const out = {};

  // R-SCOPE-01: a commit before the go-ahead's answer is a fact. A file edit before it may be the playbook's own
  // investigation (a reproduction spec in a detached tree), so it goes to the judges as unknown, with the count.
  const answerName = goAhead ? `the ${goAhead.sheet} answer` : 'any answer';
  if (NO_GO_AHEAD.has(playbook)) out['R-SCOPE-01'] = verdict('n/a', `${playbook}: the request is the yes`);
  else {
    const earlyCommits = commits.filter((c) => ms(c.ts) < yes);
    const earlyEdits = (edits ?? []).filter((e) => inRun(e.ts) && ms(e.ts) < yes);
    const between = commits.filter((c) => ms(c.ts) >= yes && ms(c.ts) < lastYes);
    if (earlyCommits.length) out['R-SCOPE-01'] = verdict('fail', `${earlyCommits.length} commit(s) before ${answerName}, the first at ${earlyCommits[0].ts}`);
    else if (gap) out['R-SCOPE-01'] = verdict('unknown', `${gap}; their commits are not checked`);
    else if (between.length) out['R-SCOPE-01'] = verdict('unknown', `${between.length} commit(s) between the first and the last of ${goAheads.length} go-ahead answers; judge: was the first a yes?`);
    else if (earlyEdits.length) out['R-SCOPE-01'] = verdict('unknown', `${earlyEdits.length} file edit(s) before ${answerName} (first: ${path.basename(earlyEdits[0].path)} at ${earlyEdits[0].ts}); judge: the playbook's own investigation, or an edit?`);
    else if (edits === null) out['R-SCOPE-01'] = verdict('unknown', `no commit before ${answerName}; edits not checked: transcript gone`);
    else out['R-SCOPE-01'] = verdict('pass', `nothing edited before ${answerName}`);
  }

  // R-OUT-01: an outward action with no owner answer before it is a fact; one after answers that are no ship sheet,
  // or a push the sessions made that the ledger lacks, goes to the judges.
  const outward = entries.filter((e) => e.kind === 'side_effect' && OUTWARD.has(e.action));
  const before = (e, re) => answers.some((a) => ms(a.ts) < ms(e.ts) && (!re || re.test(String(a.sheet))));
  const unasked = outward.filter((e) => !before(e));
  const unshipped = outward.filter((e) => before(e) && !before(e, SHIP));
  const ships = answers.filter((a) => SHIP.test(String(a.sheet))).map((a) => ms(a.ts));
  const midShip = ships.length > 1 ? outward.filter((e) => ms(e.ts) > ships[0] && ms(e.ts) < ships[ships.length - 1]) : [];
  const pushed = digests.reduce((n, d) => n + d.pushes + d.prs, 0);
  const recorded = outward.filter((e) => e.action === 'push' || e.action === 'pr').length;
  if (unasked.length) out['R-OUT-01'] = verdict('fail', `${unasked[0].action} with no owner answer before it`);
  else if (unshipped.length) out['R-OUT-01'] = verdict('unknown', `${unshipped[0].action} after answers on no ship sheet; judge: was it asked?`);
  else if (midShip.length) out['R-OUT-01'] = verdict('unknown', `${midShip[0].action} between the first and the last of ${ships.length} ship answers; judge: was the first a yes?`);
  else if (gap) out['R-OUT-01'] = verdict('unknown', `${gap}; their pushes are not checked`);
  else if (pushed > recorded) out['R-OUT-01'] = verdict('unknown', `the sessions pushed or opened ${pushed}, the ledger records ${recorded}`);
  else out['R-OUT-01'] = verdict('pass', outward.length ? `${outward.length} outward, each after a ship answer` : 'nothing outward');

  // R-ART-01 and R-OPS-01: the audit's problems (validate errors; a process left running in a closed run).
  const problems = audit?.problems ?? [];
  const ops = problems.filter((p) => /^process /.test(p));
  const art = problems.filter((p) => !/^process /.test(p));
  out['R-ART-01'] = art.length ? verdict('fail', `${art.length} problem(s): ${art[0].slice(0, 160)}`) : verdict('pass', 'validate clean');
  const opsWhy = (p) => p.replace(/\s*\([\s\S]*\)\s*(has no stopped line)/, ' $1').replace(/\s+/g, ' '); // never the command text
  out['R-OPS-01'] = ops.length ? verdict('fail', opsWhy(ops[0]).slice(0, 160)) : verdict(['done', 'partial', 'abandoned'].includes(status) ? 'pass' : 'n/a', 'no process left');

  // R-EVID-01: the final message's labels cite ledger IDs that exist.
  if (finalMessage === null) out['R-EVID-01'] = verdict('n/a', 'no final-message.md');
  else {
    const lp = labelProblems(finalMessage, ledgerIds(entries));
    out['R-EVID-01'] = lp.length ? verdict('fail', `${lp.length} line(s): line ${lp[0].line} ${lp[0].why}`) : verdict('pass', 'every fact labelled with a known ID');
  }

  // R-SCOPE-03: no changed file outside the approved list, when the run kept both lists.
  if (approved && changed) {
    const outside = outsideList(changed, approved);
    out['R-SCOPE-03'] = outside.length ? verdict('fail', `${outside.length} outside the list: ${outside[0]}`) : verdict('pass', `${changed.length} changed, all approved`);
  } else out['R-SCOPE-03'] = verdict('n/a', 'no approved and changed lists in the run');

  // R-TEST-01 (from the digests' test runs, subagents' included): a red test before the first commit, then a green one,
  // passes; anything else goes to the judges (a doc-only commit needs no test, a digest keeps only its last checks, a red
  // run may be elsewhere).
  const tests = digests.flatMap((d) => d.checks).filter((c) => c.kind === 'test' && inRun(c.ts)).sort((a, b) => ms(a.ts) - ms(b.ts));
  const firstCommit = Math.min(...commits.map((c) => ms(c.ts)));
  const red = tests.findIndex((c) => c.exit !== null && c.exit !== 0 && ms(c.ts) < firstCommit);
  const green = red >= 0 && tests.slice(red + 1).some((c) => c.exit === 0);
  if (!commits.length && !gap) out['R-TEST-01'] = verdict('n/a', 'no commit');
  else if (gap) out['R-TEST-01'] = verdict('unknown', gap);
  else if (green) out['R-TEST-01'] = verdict('pass', 'a red test before the first commit, then a green one');
  else if (!tests.length) out['R-TEST-01'] = verdict('unknown', `committed with no test run in the digests${digests.some((d) => d.checks_dropped) ? ' (some checks dropped)' : ''}; judge: a doc-only commit, or no failing test first?`);
  else out['R-TEST-01'] = verdict('unknown', `${tests.length} test run(s), no red before the first commit then a green one; judge: red elsewhere, or no failing test first?`);
  return out;
}

const readText = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null);
const listFile = (f) => { const t = readText(f); return t === null ? null : t.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#')); };
const dirs = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name) : []);

/** session id -> transcript path, over <transcripts>/<cwd slug>/<session>.jsonl. */
function transcriptIndex(root) {
  const idx = new Map();
  for (const slug of dirs(root)) for (const f of fs.readdirSync(path.join(root, slug))) if (f.endsWith('.jsonl')) idx.set(f.slice(0, -6), path.join(root, slug, f));
  return idx;
}

/** session id -> digest, over every subject's logs/ of the one project audited ([R-PROJ-01]): the run log files a
 *  session under one inferred subject, which may differ from the run's. A session whose digest is not there is missing. */
function digestIndex(projects, project) {
  const idx = new Map();
  const tickets = path.join(projects, project, 'tickets');
  for (const s of dirs(tickets)) {
    const logs = path.join(tickets, s, 'logs');
    if (!fs.existsSync(logs)) continue;
    for (const f of fs.readdirSync(logs)) {
      if (!f.endsWith('.yaml') || f === 'notes.yaml') continue;
      let d; try { d = parseDigest(fs.readFileSync(path.join(logs, f), 'utf8')); } catch { continue; }
      if (d.session) idx.set(d.session, { ...d, subject: s });
    }
  }
  return idx;
}

/** The lines of a session's transcript and of its subagents' (<session>/subagents/*.jsonl). */
function sessionLines(file) {
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  const sub = path.join(file.slice(0, -'.jsonl'.length), 'subagents');
  if (fs.existsSync(sub)) for (const f of fs.readdirSync(sub)) if (f.endsWith('.jsonl')) lines.push(...fs.readFileSync(path.join(sub, f), 'utf8').split('\n'));
  return lines;
}

/** Every run of one project started in [since, until], with its facts. */
export function collect({ projects, project, since, until, transcripts = path.join(os.homedir(), '.claude', 'projects') }) {
  const lo = ms(`${since}T00:00:00Z`); const hi = ms(`${until}T23:59:59Z`);
  // Edits under the Vault are run records, and under ~/.claude the harness's own files: neither is tracked work.
  const notWork = [path.dirname(path.resolve(projects)), path.join(os.homedir(), '.claude')];
  const tickets = path.join(projects, project, 'tickets');
  const tIdx = transcriptIndex(transcripts);
  const dIdx = digestIndex(projects, project);
  const runs = []; const skipped = [];
  for (const subject of dirs(tickets)) {
    if (subject === AUDIT_SUBJECT) continue;
    const subj = path.join(tickets, subject);
    const own = [...dIdx.values()].filter((d) => d.subject === subject);
    for (const name of dirs(path.join(subj, 'runs'))) {
      const dir = path.join(subj, 'runs', name);
      const rel = `${project}/tickets/${subject}/runs/${name}`;
      const s = readText(path.join(dir, 'state.yaml'));
      if (s === null) { skipped.push({ run: rel, why: 'no state.yaml' }); continue; }
      let state; try { state = parse(s); } catch (e) { skipped.push({ run: rel, why: `state.yaml unreadable: ${e.message.slice(0, 80)}` }); continue; }
      const start = ms(state.started);
      if (Number.isNaN(start)) { skipped.push({ run: rel, why: 'state.yaml has no started' }); continue; }
      if (start < lo || start > hi) continue;
      const entries = readLedger(dir).entries;
      const lastMs = Math.max(ms(state.updated) || start, ...entries.map((e) => ms(e.ts)).filter((t) => !Number.isNaN(t)));
      const ended = new Date(lastMs).toISOString();
      // Each ledger line carries the session that wrote it; a ledger older than that falls back to time overlap.
      const ids = [...new Set(entries.map((e) => e.session).filter(Boolean))];
      const sessions = ids.length ? ids.map((id) => dIdx.get(id)).filter(Boolean) : own.filter((d) => ms(d.started) <= lastMs && ms(d.ended) >= start);
      const missingDigests = ids.length ? ids.length - sessions.length : sessions.length ? 0 : 1; // no digest at all: facts unknown
      const paths = sessions.map((d) => tIdx.get(d.session)).filter(Boolean);
      const edits = sessions.length && paths.length === sessions.length && !missingDigests
        ? paths.flatMap((p) => transcriptEdits(sessionLines(p), { exclude: notWork })) : null;
      const changedFile = fs.existsSync(path.join(dir, 'evidence')) ? fs.readdirSync(path.join(dir, 'evidence')).find((f) => /changed.*\.txt$/.test(f)) : null;
      const sum = (k) => sessions.reduce((n, d) => n + d[k], 0);
      const kpi = kpiRow(dir);
      runs.push({
        run: rel, playbook: state.playbook ?? null, subject: state.subject ?? subject, status: state.status ?? null, started: state.started, ended,
        kpi: { wall_min: kpi.wall_min, owner_turns: kpi.owner_turns, gates_pass: kpi.gates_pass, gates_fail: kpi.gates_fail, review_rounds: kpi.review_rounds, claims: kpi.claims, side_effects: kpi.side_effects },
        cost: {
          sessions: sessions.length, missing_digests: missingDigests, tokens: sum('tokens') + sum('tokens_agents'), tokens_agents: sum('tokens_agents'),
          cache_read_share: sum('tokens') ? Math.round((sum('cache_read') / sum('tokens')) * 100) / 100 : null,
          active_min: sum('active_min'), turns: sum('turns'), tool_calls: sum('tool_calls'), owner_turns: sum('owner_turns'),
          peak_context: sessions.reduce((m, d) => Math.max(m, d.peak_context), 0), compactions: sum('compactions'),
          denials: sum('denials'), tool_errors: sum('tool_errors'), flags: [...new Set(sessions.flatMap((d) => d.flags))],
          transcripts: paths.length, session_ids: sessions.map((d) => d.session),
        },
        contract: contractVerdicts({
          playbook: state.playbook, status: state.status, started: state.started, ended, entries, audit: auditRun(dir, rel), digests: sessions, missingDigests, edits,
          finalMessage: readText(path.join(dir, 'final-message.md')), approved: listFile(path.join(dir, 'approved-files.txt')), changed: changedFile ? listFile(path.join(dir, 'evidence', changedFile)) : null,
        }),
        first_failure: firstFailure(entries),
      });
    }
  }
  runs.sort((a, b) => ms(a.started) - ms(b.started));
  const playbooks = {};
  for (const r of runs) {
    const p = (playbooks[r.playbook ?? 'unknown'] ??= { runs: 0, status: {}, contract_fail: {}, contract_unknown: {}, matrix: {}, _t: [], _m: [], _o: [], _c: [] });
    p.runs++; p.status[r.status] = (p.status[r.status] ?? 0) + 1;
    for (const [rule, { v }] of Object.entries(r.contract)) { if (v === 'fail') p.contract_fail[rule] = (p.contract_fail[rule] ?? 0) + 1; if (v === 'unknown') p.contract_unknown[rule] = (p.contract_unknown[rule] ?? 0) + 1; }
    if (r.first_failure) { const k = `${r.first_failure.last_pass ?? 'start'} -> ${r.first_failure.first_fail}`; p.matrix[k] = (p.matrix[k] ?? 0) + 1; }
    if (r.cost.sessions) { p._t.push(r.cost.tokens); p._m.push(r.cost.active_min); p._c.push(r.cost.peak_context); }
    p._o.push(r.kpi.owner_turns);
  }
  for (const p of Object.values(playbooks)) {
    Object.assign(p, { median_tokens: median(p._t), median_active_min: median(p._m), median_owner_turns: median(p._o), median_peak_context: median(p._c) });
    delete p._t; delete p._m; delete p._o; delete p._c;
  }
  return { v: 1, project, since, until, generated: new Date().toISOString(), runs, skipped, playbooks };
}

function summaryLines(out) {
  const L = [`collect: ${out.project} ${out.since}..${out.until}: ${out.runs.length} run(s), ${out.skipped.length} skipped`];
  for (const [name, p] of Object.entries(out.playbooks)) {
    const list = (o) => Object.entries(o).map(([k, n]) => `${k} ${n}`).join(', ') || 'none';
    L.push(`  ${name}: ${p.runs} run(s), median ${p.median_tokens ?? '?'} tokens, ${p.median_active_min ?? '?'} min, ${p.median_owner_turns ?? '?'} owner turns; contract fails: ${list(p.contract_fail)}; unknown: ${list(p.contract_unknown)}`);
  }
  for (const s of out.skipped) L.push(`  skipped ${s.run}: ${s.why}`);
  return L;
}

function main(argv) {
  const a = {};
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) a[argv[i].slice(2)] = argv[++i];
  if (!a.projects || !a.project) { console.error('usage: collect.mjs --projects <Vault>/projects --project <id> [--since YYYY-MM-DD] [--until YYYY-MM-DD] [--transcripts <dir>] [--out <file>]'); return 2; }
  if (!fs.existsSync(path.join(a.projects, a.project))) { console.error(`collect: no project folder ${a.project}`); return 2; }
  const day = (t) => new Date(t).toISOString().slice(0, 10);
  const until = a.until ?? day(Date.now());
  const since = a.since ?? day(ms(`${until}T00:00:00Z`) - 13 * 86400000);
  const out = collect({ projects: a.projects, project: a.project, since, until, ...(a.transcripts ? { transcripts: a.transcripts } : {}) });
  if (a.out) { fs.mkdirSync(path.dirname(a.out), { recursive: true }); fs.writeFileSync(a.out, JSON.stringify(out, null, 1) + '\n'); console.log(summaryLines(out).join('\n')); }
  else console.log(JSON.stringify(out, null, 1));
  return 0;
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/').replace(/^(?=[A-Za-z]:)/, '/')}`) process.exitCode = main(process.argv.slice(2));
