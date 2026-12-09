#!/usr/bin/env node
// prune: take run and eval leftovers out of the Vault, keeping what holds value (plan 039). Node >= 24, no dependencies.
// Manual only: no hook or schedule runs it; /housekeeping offers it as items C6 (.tmp) and C8 to C10.
//   node prune.mjs scan [--out <map.json>]   list what would be reduced or deleted, per class; changes nothing
//   node prune.mjs apply --map <map.json> [--dest <dir>]   act on the listed entries, each checked again first; refuses
//                                                         (exit 1) without a Vault snapshot newer than the map
// Classes:
//   raw      (C8)  a closed run's command output over 20 KB, or browser trace, under evidence/ or work/: reduced in place to its failure,
//                  error and count lines when a record cites it (so the citation still resolves), deleted when none does
//   scratch  (C8)  a closed run's uncited small output, superseded draft (-v1.md beside a -v2.md) or empty file under
//                  evidence/ or work/: deleted
//   merged   (C9)  every run of a ticket whose PRs are all merged or closed (one merged at least) and whose runs are all
//                  closed: the core files, verification/ac-matrix.md, sheets/, ship/, evidence/G1.md, evidence/repro/, the audit
//                  records (subagents/*-brief.md and review-r*.txt, evidence/F<n>.md, Q<n>.md and final.md,
//                  verification/design-parity.md, refusals.jsonl) and pinned files stay (what validate and the audit check);
//                  state gets `pruned`
//   evals    (C10) an eval workspace with a benchmark.json and nothing changed for 3 days: its review.html and outputs/ go
//   tmp      (C6)  a *.tmp older than a day whose writer's PID (in its name) is gone
// Never touched: open runs, runs already pruned, legacy runs (no state.yaml), a file an `artifact` line pins by sha256,
// reasoning (context-map, hypotheses, diagnosis/, impact-map, handoff, plans), findings (F<n>.md), code and specs.
import fs from 'node:fs';
import path from 'node:path';
import { locateVault } from '../lib/locate.mjs';
import { parseFlowYaml } from '../run-log/flow-yaml.mjs';
import { CORE_FILES } from '../run-state/layout.mjs';
import { resolveDest, status as backupStatus } from '../vault/backup.mjs';

const CORE = path.resolve(import.meta.dirname, '..', '..');
const DAY = 86400000;
const RAW_MIN = 20 * 1024;
const SUMMARY_MAX = 18 * 1024;
const CLOSED = new Set(['done', 'partial', 'abandoned']);
const PRUNABLE = new Set(['done', 'abandoned']);
// What a merged ticket's run keeps: the decisions and what went out, so validate and the audit still pass on it, and the
// reproduction (G1.md, repro/): the coverage citations and the fidelity judge's calibration input (plan 056).
// Plan 077 (M11): and what an audit of the run reads after the merge: the briefs and review rounds, the findings (F<n>, Q<n>),
// the final verification record, the design record and the tool-written refusals.
const AUDIT_RECORDS = /^(subagents\/([^/]+-brief\.md|review-r[^/]*\.txt)|evidence\/([FQ]\d+\.md|final\.md)|verification\/design-parity\.md|refusals\.jsonl)$/;
const keptAfterMerge = (rel, pins) => CORE_FILES.includes(rel) || rel === 'verification/ac-matrix.md' || rel === 'evidence/G1.md' || /^(sheets|ship|evidence\/repro)\//.test(rel) || AUDIT_RECORDS.test(rel) || pins.has(rel);
const OUTPUT = /\.(txt|log|out|err|json|jsonl|html|xml|csv)$/i;
const VALUE = /(^|\/)(context-map|hypothes[^/]*|impact-map|handoff[^/]*|test-plan|plan)\.md$|(^|\/)diagnosis\/|(^|\/)F\d+\.md$|\.(ts|tsx|js|mjs|cjs|yml|yaml|png|jpe?g|webp|gif|patch|diff|spec)$/i;
// A browser trace (Playwright's .trace, .network and resources/ blobs, a .har, a video): raw, and nothing to reduce.
const TRACE = /\.(trace|network|har|webm|zip)$|(^|\/)trace[^/]*\/resources\//i;
const SIGNAL = /\b(FAIL|failed|failing|error|errors|TS\d{4}|Tests:|Test Suites:|Snapshots:|Time:|exit( code)?:? ?\d+|not ok|passed)\b|✕|✖|●/i;
const NOISE = /^\s+at |^\s*\d+ \|/;

const fwd = (p) => p.split(path.sep).join('/');
const isDir = (p) => { try { return fs.statSync(p).isDirectory(); } catch { return false; } };
const list = (d) => { try { return fs.readdirSync(d, { withFileTypes: true }); } catch { return []; } };
const statOf = (f) => { try { return fs.statSync(f); } catch { return null; } };

/** Every regular file under dir, as paths relative to it; links never followed. */
function files(dir, rel = '') {
  const out = [];
  for (const e of list(path.join(dir, rel))) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isSymbolicLink()) continue;
    if (e.isDirectory()) out.push(...files(dir, r)); else if (e.isFile()) out.push(r);
  }
  return out;
}

function stateOf(run) {
  try {
    const t = fs.readFileSync(path.join(run, 'state.yaml'), 'utf8');
    return { status: /^status:\s*"?([a-z-]+)/m.exec(t)?.[1] ?? null, pruned: /^pruned:/m.test(t) };
  } catch { return null; }
}

/** The text every citation of a run lives in: ledger, state, its Markdown, and its subagents' reports. */
function citingText(run, all) {
  const parts = [];
  for (const rel of all) {
    if (rel === 'ledger.jsonl' || rel === 'state.yaml' || rel.endsWith('.md') || (rel.startsWith('subagents/') && rel.endsWith('.txt'))) {
      try { parts.push(fs.readFileSync(path.join(run, rel), 'utf8')); } catch { /* unreadable: cites nothing */ }
    }
  }
  return parts.join('\n').replace(/\\\\/g, '/').replace(/\\/g, '/');
}

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Cited when its path, its name, or a folder below the run's top folders that holds it is named in a record, as a
 *  folder: work/fix/options.md names a file, not work/fix. */
function cited(text, rel) {
  if (text.includes(rel) || text.includes(path.posix.basename(rel))) return true;
  const parts = rel.split('/');
  for (let i = 2; i < parts.length; i++) if (new RegExp(`${esc(parts.slice(0, i).join('/'))}/?(?![\\w/-]|\\.\\w)`).test(text)) return true;
  return false;
}

/** A file an earlier apply reduced: summarizing it again would lose lines and misstate its size. */
function wasReduced(abs) {
  try {
    const fd = fs.openSync(abs, 'r'); const b = Buffer.alloc(64); const n = fs.readSync(fd, b, 0, 64, 0); fs.closeSync(fd);
    return /^(\{\s*"pruned": ")?pruned \d{4}-\d{2}-\d{2} \(plan 039\)/.test(b.toString('utf8', 0, n));
  } catch { return false; }
}

function pinned(run) {
  const out = new Set();
  try {
    for (const l of fs.readFileSync(path.join(run, 'ledger.jsonl'), 'utf8').split('\n')) {
      if (!l.includes('"artifact"')) continue;
      try { const e = JSON.parse(l); if (e.kind === 'artifact' && typeof e.path === 'string') out.add(e.path); } catch { /* not JSON */ }
    }
  } catch { /* no ledger */ }
  return out;
}

/** A ticket is done and merged: every PR merged or closed, one merged at least, and every run of it closed. */
function mergedTicket(subjectDir, runs) {
  let prs;
  try { prs = parseFlowYaml(fs.readFileSync(path.join(subjectDir, 'remote.yaml'), 'utf8')).prs; } catch { return false; }
  if (!Array.isArray(prs) || !prs.length) return false;
  if (!prs.every((p) => p.state === 'merged' || p.state === 'closed') || !prs.some((p) => p.state === 'merged')) return false;
  return runs.length > 0 && runs.every((r) => r.state && PRUNABLE.has(r.state.status));
}

function subjects(vault) {
  const out = [];
  for (const p of list(path.join(vault, 'projects'))) {
    if (!p.isDirectory()) continue;
    const td = path.join(vault, 'projects', p.name, 'tickets');
    for (const s of list(td)) if (s.isDirectory()) out.push(path.join(td, s.name));
  }
  return out;
}

const item = (vault, abs, o) => { const st = statOf(abs); return { path: fwd(path.relative(vault, abs)), size: st?.size ?? 0, mtime: st ? Math.round(st.mtimeMs) : 0, ...o }; };

function runItems(vault, now) {
  const items = [];
  for (const sd of subjects(vault)) {
    const runs = list(path.join(sd, 'runs')).filter((e) => e.isDirectory()).map((e) => { const dir = path.join(sd, 'runs', e.name); return { dir, state: stateOf(dir) }; });
    const merged = mergedTicket(sd, runs);
    for (const r of runs) {
      if (!r.state || r.state.pruned || !CLOSED.has(r.state.status)) continue;
      const all = files(r.dir);
      const pins = pinned(r.dir);
      if (merged) {
        const gone = all.filter((f) => !keptAfterMerge(f, pins));
        const bytes = gone.reduce((s, f) => s + (statOf(path.join(r.dir, f))?.size ?? 0), 0);
        items.push({ class: 'merged', action: 'prune-run', path: fwd(path.relative(vault, r.dir)), files: gone.length, size: bytes });
        continue;
      }
      const text = citingText(r.dir, all);
      const names = new Set(all);
      for (const rel of all) {
        const draft = superseded(rel, names); // a draft a later version replaced is never value, whatever its name
        if (!/^(evidence|work)\//.test(rel) || (VALUE.test(rel) && !draft && !TRACE.test(rel)) || pins.has(rel)) continue;
        const abs = path.join(r.dir, rel);
        const size = statOf(abs)?.size ?? 0;
        const isCited = cited(text, rel);
        if (TRACE.test(rel)) { if (!isCited) items.push(item(vault, abs, { class: 'raw', action: 'delete' })); }
        else if (size > RAW_MIN && OUTPUT.test(rel) && !(isCited && wasReduced(abs))) items.push(item(vault, abs, { class: 'raw', action: isCited ? 'reduce' : 'delete' }));
        else if (!isCited && !rel.startsWith('evidence/repro/') && (size === 0 || OUTPUT.test(rel) || draft)) items.push(item(vault, abs, { class: 'scratch', action: 'delete' }));
      }
    }
  }
  return items;
}

/** x-v1.md when x-v2.md (or a later one) or x.md sits beside it; a draft with no later version is the only copy. */
function superseded(rel, names) {
  const m = /^(.*)-v(\d+)\.md$/.exec(rel);
  if (!m) return false;
  if (names.has(`${m[1]}.md`)) return true;
  for (const n of names) { const k = /^(.*)-v(\d+)\.md$/.exec(n); if (k && k[1] === m[1] && Number(k[2]) > Number(m[2])) return true; }
  return false;
}

function newest(dir) { return files(dir).reduce((m, f) => Math.max(m, statOf(path.join(dir, f))?.mtimeMs ?? 0), 0); }

function evalItems(vault, now) {
  const items = [];
  const root = path.join(vault, 'metrics', 'evals');
  for (const suite of list(root)) {
    if (!suite.isDirectory()) continue;
    for (const ws of list(path.join(root, suite.name))) {
      if (!ws.isDirectory()) continue;
      const dir = path.join(root, suite.name, ws.name);
      const all = files(dir);
      if (!all.some((f) => path.posix.basename(f) === 'benchmark.json') || newest(dir) > now - 3 * DAY) continue;
      const outs = new Set();
      for (const f of all) {
        const parts = f.split('/');
        const at = parts.indexOf('outputs');
        if (at > 0) outs.add(parts.slice(0, at + 1).join('/'));
        else if (path.posix.basename(f) === 'review.html') items.push(item(vault, path.join(dir, f), { class: 'evals', action: 'delete' }));
      }
      for (const o of outs) {
        const abs = path.join(dir, o);
        const size = files(abs).reduce((s, f) => s + (statOf(path.join(abs, f))?.size ?? 0), 0);
        items.push({ class: 'evals', action: 'delete-dir', path: fwd(path.relative(vault, abs)), size, newest: Math.round(newest(abs)) });
      }
    }
  }
  return items;
}

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const writerOf = (name) => { const m = /\.(\d+)(?:\.[0-9a-f]{8})?\.tmp$/.exec(name); return m ? Number(m[1]) : null; };

function tmpItems(vault, now) {
  const items = [];
  const walk = (rel) => {
    for (const e of list(path.join(vault, rel))) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) { if (e.name !== '.git') walk(r); continue; }
      if (!e.isFile() || !e.name.endsWith('.tmp')) continue;
      const st = statOf(path.join(vault, r));
      const pid = writerOf(e.name);
      if (st && st.mtimeMs < now - DAY && !(pid && alive(pid))) items.push(item(vault, path.join(vault, r), { class: 'tmp', action: 'delete' }));
    }
  };
  walk('');
  return items;
}

/** List what would be reduced or deleted; changes nothing. */
export function scan({ vault, now = Date.now() }) {
  const items = [...runItems(vault, now), ...evalItems(vault, now), ...tmpItems(vault, now)];
  const totals = {};
  for (const i of items) { const t = (totals[i.class] ??= { count: 0, bytes: 0 }); t.count += 1; t.bytes += i.size; }
  return { vault: fwd(vault), made: new Date(now).toISOString(), totals, items };
}

/** A raw output reduced to its failure, error and count lines and its last lines, under a header that says so. */
export function summarize(text, { size, today }) {
  const lines = text.split(/\r?\n/);
  const head = `pruned ${today} (plan 039): raw output of ${size} bytes, reduced to its failure, error and count lines; the full output is in the Vault snapshot made before this cleanup.`;
  const out = [head, ''];
  let bytes = Buffer.byteLength(head) + 2;
  let last = null;
  const add = (l) => {
    const line = l.length > 300 ? `${l.slice(0, 299)}…` : l;
    if (line === last) return true;
    const b = Buffer.byteLength(line) + 1;
    if (bytes + b > SUMMARY_MAX) return false;
    out.push(line); bytes += b; last = line; return true;
  };
  for (const l of lines) if (SIGNAL.test(l) && !NOISE.test(l) && !add(l)) break;
  const tail = lines.filter((l) => l.trim() && !NOISE.test(l)).slice(-5);
  if (tail.length) { add('…'); for (const l of tail) add(l); }
  return `${out.join('\n')}\n`;
}

function markPruned(run, today) {
  const f = path.join(run, 'state.yaml');
  const t = fs.readFileSync(f, 'utf8');
  const line = `pruned: "${today}"`;
  fs.writeFileSync(f, /^pruned:.*$/m.test(t) ? t.replace(/^pruned:.*$/m, line) : `${t.replace(/\s*$/, '')}\n${line}\n`);
}

/** A reduced file keeps its type: a .json stays one object, a .jsonl one JSON line per summary line. */
function reduced(rel, text) {
  const lines = text.replace(/\n$/, '').split('\n');
  if (/\.json$/i.test(rel)) return `${JSON.stringify({ pruned: lines[0], lines: lines.slice(2) }, null, 1)}\n`;
  if (/\.jsonl$/i.test(rel)) return lines.filter((l) => l !== '').map((l) => `${JSON.stringify({ pruned: l })}\n`).join('');
  return text;
}

// Fresh (plan 078 decision 3): the newest complete snapshot in the backup destination was taken at or after the map's
// scan, which in /housekeeping means by this run, after its map. Why: that snapshot is the only copy of what apply
// deletes or reduces (no hook or schedule backs up the Vault), and apply acts only on entries unchanged since the scan,
// so a snapshot taken after the scan holds every byte of the record of work apply removes; an older one can miss a file
// written after it. The `evals` and `tmp` classes are regenerable output the backup leaves out on purpose
// (tools/vault/backup.mjs DIRS and SKIP_FILE): no snapshot copies them, and deleting them loses no record.
// Snapshot stamps have whole seconds, so the scan time is compared at the same precision.
const stampMs = (s) => Date.parse(s.replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/, '$1-$2-$3T$4:$5:$6Z'));
/** Why apply must refuse this map, or null when a fresh snapshot exists. */
export function snapshotRefusal({ map, dest }) {
  const made = Date.parse(map?.made ?? '');
  if (!Number.isFinite(made)) return 'the map has no scan time: run prune.mjs scan again';
  const latest = backupStatus({ dest }).latest;
  if (!latest) return `no snapshot in ${dest}: run tools/vault/backup.mjs run first`;
  if (stampMs(latest.stamp) < Math.floor(made / 1000) * 1000) return `the newest snapshot (${latest.stamp}) is older than the map (${map.made}): run tools/vault/backup.mjs run first`;
  return null;
}

/** Act on the map's entries, each checked again first: unchanged since the scan, still in its class, same action.
 *  Throws, touching nothing, when no fresh snapshot exists (snapshotRefusal). */
export function apply({ map, vault, today = new Date().toISOString().slice(0, 10), now = Date.now(), dest = resolveDest() }) {
  const refusal = snapshotRefusal({ map, dest });
  if (refusal) throw new Error(`apply refused: ${refusal}`);
  const done = []; const skipped = [];
  const fresh = new Map(scan({ vault, now }).items.map((i) => [`${i.class}|${i.path}`, i]));
  for (const it of map.items) {
    const now2 = fresh.get(`${it.class}|${it.path}`);
    const abs = path.join(vault, ...it.path.split('/'));
    if (!now2) { skipped.push({ path: it.path, reason: 'no longer in its class' }); continue; }
    if (now2.action !== it.action) { skipped.push({ path: it.path, reason: `now ${now2.action}, scanned as ${it.action}` }); continue; }
    if ((it.action === 'reduce' || it.action === 'delete') && (now2.size !== it.size || now2.mtime !== it.mtime)) { skipped.push({ path: it.path, reason: 'changed since the scan' }); continue; }
    if (it.action === 'delete-dir' && now2.newest !== it.newest) { skipped.push({ path: it.path, reason: 'changed since the scan' }); continue; }
    try {
      if (it.action === 'reduce') fs.writeFileSync(abs, reduced(it.path, summarize(fs.readFileSync(abs, 'utf8'), { size: it.size, today })));
      else if (it.action === 'delete') fs.rmSync(abs, { force: true });
      else if (it.action === 'delete-dir') fs.rmSync(abs, { recursive: true, force: true });
      else if (it.action === 'prune-run') {
        markPruned(abs, today); // first: a delete that fails partway leaves a run validate already reads as pruned
        const pins = pinned(abs);
        for (const f of files(abs)) if (!keptAfterMerge(f, pins)) fs.rmSync(path.join(abs, f), { force: true });
        const empty = (d) => { for (const e of list(d)) if (e.isDirectory()) empty(path.join(d, e.name)); if (d !== abs && !list(d).length) fs.rmdirSync(d); };
        empty(abs);
      }
      done.push(it);
    } catch (e) { skipped.push({ path: it.path, reason: e.message }); }
  }
  return { done, skipped, bytes: done.reduce((s, i) => s + i.size, 0) };
}

const mb = (b) => `${(b / 1e6).toFixed(1)} MB`;

function main(argv) {
  const [cmd, ...rest] = argv;
  const opt = (name) => { const i = rest.indexOf(name); return i >= 0 ? rest[i + 1] : undefined; };
  const vault = locateVault({ core: CORE }).vault;
  if (!vault || !isDir(path.join(vault, 'projects'))) { console.error(`prune: no Vault at ${vault}`); return 1; }
  if (cmd === 'scan') {
    const r = scan({ vault });
    for (const [c, t] of Object.entries(r.totals).sort()) console.log(`${c}: ${t.count} entries, ${mb(t.bytes)}`);
    if (!r.items.length) console.log('nothing to prune');
    const out = opt('--out');
    if (out) { fs.writeFileSync(out, JSON.stringify(r)); console.log(`map: ${path.resolve(out)}`); }
    return 0;
  }
  if (cmd === 'apply') {
    const m = opt('--map');
    if (!m) { console.error('prune: apply needs --map <map.json> from scan'); return 2; }
    const dest = opt('--dest');
    const r = apply({ map: JSON.parse(fs.readFileSync(m, 'utf8')), vault, ...(dest ? { dest } : {}) });
    console.log(`done ${r.done.length} entries (${mb(r.bytes)}), skipped ${r.skipped.length}`);
    for (const s of r.skipped) console.log(`skipped ${s.path}: ${s.reason}`);
    return 0;
  }
  console.error('usage: prune.mjs scan [--out <map.json>] | apply --map <map.json> [--dest <dir>]');
  return 2;
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  try { process.exitCode = main(process.argv.slice(2)); } catch (e) { console.error(`prune: ${e.message}`); process.exitCode = 1; }
}
