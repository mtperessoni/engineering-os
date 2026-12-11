// @ts-check
// cockpit: the playbooks view's model, what each playbook cost and where. From the transcripts of the sessions surely
// linked to its runs (transcript.mjs). A session can carry several runs, so summing its totals counts it several times;
// here every message goes to one run, by time, and what falls outside every run's window is said apart. Sizes in tokens
// are estimates (characters / 4), and what a read costs is its size times the calls that re-read it until a compaction.
// Pure but for playbookWeights and the default sizeOf, which read files; writes nothing.
import fs from 'node:fs';
import path from 'node:path';
import { IDLE_CAP_MIN } from '../scan/usecases.mjs';
import { stats } from './analytics.mjs';
import { ms } from './shared/time.mjs';
import { CLOSED } from './shared/vocab.mjs';
import { recordsOnly } from './transcript.mjs';
import { readsTable } from '../playbooks/phase.mjs';

export const PLAYBOOK_LIMITS = {
  charsPerToken: 4,
  imageTokens: 1500, // what a screenshot costs, about: a model is not billed for its base64 length
  activeGapMin: IDLE_CAP_MIN, // a gap between two messages counts as active up to this long, as in a session; longer is a wait
  topFiles: 10,
};
const CLASSES = ['work', 'references', 'contract', 'skill', 'records'];
const fwd = (p) => String(p ?? '').replace(/\\/g, '/');
const at = (t) => { const v = ms(t); return Number.isFinite(v) && v > 0 ? v : null; };
const fresh = (m) => m.in + m.out + m.cw;

/** A file of a playbook, one name however it was reached (Core or the installed skill); null for any other file. */
export function fileLabel(target) {
  const m = /\/(?:playbooks|\.claude\/skills)\/([^/]+)\/(.+)$/.exec(fwd(target));
  if (!m) return null;
  const [, name, rest] = m;
  if (name === '_shared') return `_shared/${rest}`;
  return rest.startsWith('shared/') ? `_shared/${rest.slice(7)}` : `${name}/${rest}`;
}

/** A shell call that only records: a record riding on real work costs no call of its own (EFF-06). The scan decided over
 *  the whole command (`records_only`); `target` is clipped and on one line, so it is only for a call with no such mark. */
export function isRecording(call) {
  if (call?.name !== 'Bash' && call?.name !== 'PowerShell') return false;
  return call.records_only ?? recordsOnly(call.target);
}

/** A tool result's size in tokens: its text by characters, each image at what a model pays for it. */
export const resultTokens = (c) => Math.round(((c.chars ?? 0) - (c.image_chars ?? 0)) / PLAYBOOK_LIMITS.charsPerToken) + (c.images ?? 0) * PLAYBOOK_LIMITS.imageTokens;

/** What a tool result brought into the context: the playbook's files, the run's own records, or the work itself. */
export function artifactClass(call) {
  if (isRecording(call)) return 'records';
  if (call?.name === 'Skill') return 'skill';
  if (call?.name !== 'Read') return 'work';
  const label = fileLabel(call.target);
  if (label) return label.startsWith('_shared/') ? 'contract' : /\/SKILL\.md$/i.test(label) ? 'skill' : 'references';
  return /\/runs\/[^/]+-(?:r\d+|\d{8}-[0-9a-f]{4})\//.test(fwd(call.target)) ? 'records' : 'work';
}

/** What each playbook weighs on disk, in tokens, and whether its SKILL.md declares its reads per phase. */
export function playbookWeights(core) {
  const dir = path.join(core, 'playbooks');
  const out = {};
  let names = [];
  try { names = fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith('_')).map((d) => d.name).sort(); } catch { return out; }
  for (const name of names) {
    try {
      const skill = fs.readFileSync(path.join(dir, name, 'SKILL.md'), 'utf8');
      const files = fs.readdirSync(path.join(dir, name), { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name));
      const chars = files.reduce((n, f) => n + fs.readFileSync(f, 'utf8').length, 0);
      out[name] = { skill_tokens: Math.round(skill.length / PLAYBOOK_LIMITS.charsPerToken), files_tokens: Math.round(chars / PLAYBOOK_LIMITS.charsPerToken), files: files.length, declares_reads: Boolean(readsTable(skill)) };
    } catch { /* a folder without a skill is no playbook */ }
  }
  return out;
}

export const countsAsRun = (r) => Boolean(r?.playbook) && !r.legacy;
export const confirmed = (r) => (r.sessions ?? []).filter((l) => l?.link === 'confirmed').map((l) => l.id);

/** The session ids to read for the view: those surely linked to a run of a playbook. */
export const linkedSessions = (runs) => [...new Set((runs ?? []).filter(countsAsRun).flatMap(confirmed))];

/** Minutes active over a list of epoch ms: the gaps between them, each up to PLAYBOOK_LIMITS.activeGapMin. */
function activeMin(times) {
  const list = [...times].sort((a, b) => a - b);
  let total = 0;
  for (let i = 1; i < list.length; i++) total += Math.min(list[i] - list[i - 1], PLAYBOOK_LIMITS.activeGapMin * 60000);
  return Math.round(total / 60000);
}
const median = (list) => { const m = stats(list).median; return m == null ? null : Math.round(m); }; // whole minutes, as `dur` prints them
const emptyArtifacts = () => Object.fromEntries(CLASSES.map((c) => [c, { reads: 0, tokens_est: 0, reread_est: 0 }]));
const overOf = (r) => (r.elapsed_min == null ? null : r.stop_at_min != null && r.elapsed_min >= r.stop_at_min ? 'stop' : r.estimate_min != null && r.elapsed_min > r.estimate_min ? 'estimate' : null);

/** When a run ran, in epoch ms: its clock and all its timeline recorded, which can fall outside that clock. An open run
 *  runs until now; a run with no time recorded has no start. */
export function runWindow(run, now) {
  const phases = run.timeline?.phases ?? [];
  const marks = (run.timeline?.marks ?? []).map((m) => at(m.ts));
  const known = (list) => list.filter((v) => v != null);
  const starts = known([at(run.started), ...phases.map((p) => at(p.start)), ...marks]);
  const ends = known([at(run.updated), ...phases.map((p) => at(p.end)), ...marks]);
  return { from: starts.length ? Math.min(...starts) : null, to: CLOSED.has(run.status) && ends.length ? Math.max(...ends) : now };
}

/** A run's window and its phases, oldest first. */
function stateOf(run, now) {
  return {
    run, ...runWindow(run, now),
    phases: (run.timeline?.phases ?? []).filter((p) => at(p.start) != null).map((p) => ({ key: p.key, title: p.title ?? p.key, from: at(p.start) })).sort((a, b) => a.from - b.from),
    new: 0, reread: 0, calls: 0, times: [], artifacts: emptyArtifacts(), recording: { calls: 0, reread: 0 }, byPhase: new Map(), files: new Map(),
  };
}

function addFile(map, row) {
  const f = map.get(row.file) ?? { ...row, reads: 0, tokens_est: 0, reread_est: 0 };
  f.reads += row.reads; f.tokens_est = Math.max(f.tokens_est, row.tokens_est); f.reread_est += row.reread_est;
  map.set(row.file, f);
}
const topFiles = (map) => [...map.values()].sort((a, b) => b.reread_est - a.reread_est || a.file.localeCompare(b.file)).slice(0, PLAYBOOK_LIMITS.topFiles);

/** Each message of one transcript stream to the newest run open at its time; what it read to that run's artifacts. */
function addStream(stream, candidates, { files, outside, weights }) {
  const runAt = (t) => candidates.filter((c) => c.from != null && c.from <= t && t <= c.to).reduce((best, c) => (!best || c.from > best.from ? c : best), null);
  const calls = new Map((stream.calls ?? []).map((c) => [c.id, c]));
  const msgs = stream.messages ?? [];
  // Each read is re-read by the calls after it, until the next compaction clears it.
  const left = new Array(msgs.length).fill(0);
  for (let i = msgs.length - 2; i >= 0; i--) left[i] = msgs[i + 1].compacted ? 0 : left[i + 1] + 1;
  const addRead = (owner, cls, tokens, rereads, label) => {
    const a = owner.artifacts[cls];
    a.reads += 1; a.tokens_est += tokens; a.reread_est += tokens * rereads;
    if (!label || cls === 'work' || cls === 'records') return;
    addFile(files, { file: label, cls, reads: 1, tokens_est: tokens, reread_est: tokens * rereads });
    addFile(owner.files, { file: label, cls, reads: 1, tokens_est: tokens, reread_est: tokens * rereads });
  };
  msgs.forEach((m, i) => {
    const t = at(m.ts);
    const owner = t == null ? null : runAt(t);
    if (!owner) { outside.new += t == null ? 0 : fresh(m); return; }
    owner.new += fresh(m); owner.reread += m.cr; owner.calls += 1; owner.times.push(t);
    const phase = [...owner.phases].reverse().find((p) => p.from <= t) ?? { key: '_start', title: 'Before the first phase' };
    const row = owner.byPhase.get(phase.key) ?? { key: phase.key, title: phase.title, new: 0, reread: 0, calls: 0, times: [] };
    row.new += fresh(m); row.reread += m.cr; row.calls += 1; row.times.push(t);
    owner.byPhase.set(phase.key, row);
    const got = (m.after ?? []).map((id) => calls.get(id)).filter(Boolean);
    if (got.length && got.every(isRecording)) { owner.recording.calls += 1; owner.recording.reread += m.cr; }
    for (const c of got) {
      if (c.name === 'Skill') continue; // its body is the skills loop below; the tool's own answer is a line
      const label = c.name === 'Read' ? fileLabel(c.target) : null;
      addRead(owner, artifactClass(c), resultTokens(c), left[i], label);
    }
  });
  // A skill's body comes in with the turn, in no tool result: its SKILL.md counts from the first call after it. It loads
  // before its run starts, so it goes to the run of that playbook open then, or else the next one; any other run last.
  for (const k of stream.skills ?? []) {
    const w = weights[k.name];
    const t = at(k.ts);
    if (!w || t == null) continue;
    const i = msgs.findIndex((m) => (at(m.ts) ?? -1) >= t);
    if (i < 0) continue;
    const open = runAt(at(msgs[i].ts));
    const next = candidates.filter((c) => c.run.playbook === k.name && c.from != null && c.from >= t).sort((a, b) => a.from - b.from)[0];
    const owner = open?.run.playbook === k.name ? open : next ?? open;
    if (owner) addRead(owner, 'skill', w.skill_tokens, left[i], `${k.name}/SKILL.md`);
  }
}

const sumArtifacts = (rows) => {
  const out = emptyArtifacts();
  for (const a of rows) for (const c of CLASSES) { out[c].reads += a[c].reads; out[c].tokens_est += a[c].tokens_est; out[c].reread_est += a[c].reread_est; }
  return out;
};

/**
 * The playbooks view over a full snapshot. opts: scanOf(id) → a scan or null, weights (playbookWeights), now, sizeOf(file).
 * Playbooks by name and runs newest first, so a live update never moves them; files are a ranking, largest cost first.
 * Only a playbook's own files are named: the files of the work may say what no page needs to show.
 * @returns {{generated: string, playbooks: object[], never_run: object[], files: object[], outside: {new: number}, coverage: {runs: number, sessions: number, read: number, missing: number}}}
 */
export function playbookUsageOf(snap, { scanOf, weights = {}, now = Date.now(), sizeOf = (f) => { try { return fs.statSync(f).size; } catch { return 0; } } } = {}) {
  const runs = (snap?.runs ?? []).filter(countsAsRun);
  const states = runs.map((r) => stateOf(r, now)).sort((a, b) => (a.from ?? 0) - (b.from ?? 0));
  const files = new Map();
  const outside = { new: 0 };
  const ids = linkedSessions(runs);
  let read = 0;
  for (const id of ids) {
    const scan = scanOf?.(id);
    if (!scan) continue;
    read += 1;
    const candidates = states.filter((s) => confirmed(s.run).includes(id));
    for (const stream of [scan.main, ...(scan.agents ?? []).map((a) => a.scan)]) if (stream) addStream(stream, candidates, { files, outside, weights });
  }
  const names = [...new Set(states.map((s) => s.run.playbook))].sort((a, b) => a.localeCompare(b));
  const playbooks = names.map((name) => {
    const own = states.filter((s) => s.run.playbook === name);
    const rows = own.map((s) => ({
      id: s.run.id, project: s.run.project, subject: s.run.subject, folder: s.run.folder, status: s.run.status, started: s.run.started ?? null,
      estimate_min: s.run.estimate_min ?? null, elapsed_min: s.run.elapsed_min ?? null, stop_at_min: s.run.stop_at_min ?? null, over: overOf(s.run),
      active_min: s.times.length ? activeMin(s.times) : null, new: s.new, reread: s.reread, calls: s.calls, sessions: confirmed(s.run).length, reviews: (s.run.reviews ?? []).length,
      evidence: (s.run.evidence ?? []).length, files_count: (s.run.files ?? []).length,
      disk_bytes: s.run.dir ? (s.run.files ?? []).reduce((n, f) => n + sizeOf(path.join(s.run.dir, f)), 0) : 0,
    }));
    const phases = new Map();
    for (const s of own) for (const [k, p] of s.byPhase) {
      const row = phases.get(k) ?? { key: p.key, title: p.title, new: 0, reread: 0, calls: 0, active_min: 0 };
      row.new += p.new; row.reread += p.reread; row.calls += p.calls; row.active_min += activeMin(p.times);
      phases.set(k, row);
    }
    const byStatus = {};
    for (const st of rows.map((r) => r.status).sort()) byStatus[st] = (byStatus[st] ?? 0) + 1;
    const ownFiles = new Map();
    for (const s of own) for (const f of s.files.values()) addFile(ownFiles, f);
    const total = (k) => rows.reduce((n, r) => n + r[k], 0);
    return {
      name, runs_count: rows.length, by_status: byStatus, new: total('new'), reread: total('reread'), calls: total('calls'), active_min: total('active_min'), disk_bytes: total('disk_bytes'),
      review_rounds: total('reviews'), elapsed_median: median(rows.map((r) => r.elapsed_min)), active_median: median(rows.map((r) => r.active_min)),
      over_estimate: rows.filter((r) => r.over).length, over_stop: rows.filter((r) => r.over === 'stop').length,
      phases: [...phases.values()].sort((a, b) => (b.key === '_start') - (a.key === '_start')),
      artifacts: sumArtifacts(own.map((s) => s.artifacts)),
      recording: { calls: own.reduce((n, s) => n + s.recording.calls, 0), reread: own.reduce((n, s) => n + s.recording.reread, 0) },
      weight: weights[name] ?? null, files: topFiles(ownFiles),
      runs: rows.slice().sort((a, b) => (at(b.started) ?? 0) - (at(a.started) ?? 0)),
    };
  });
  const ran = new Set(names);
  return {
    generated: new Date(now).toISOString(), playbooks,
    never_run: Object.entries(weights).filter(([k]) => !ran.has(k)).map(([k, w]) => ({ name: k, ...w })),
    files: topFiles(files),
    outside, coverage: { runs: runs.length, sessions: ids.length, read, missing: ids.length - read },
  };
}
