// cockpit read model (plan 010, PRD changes/010-orchestrator-cockpit/prd.md). Node >= 24, no dependencies.
// Pure projection: reads the live session registry, the live transcripts, the run-log digests and notes, the run
// state and ledger, the project registry, the lesson inbox and the PRD phase names, and returns one JSON snapshot.
// It writes nothing anywhere (CKP-PRIN-01). Every file is parsed once per mtime and size (CKP-NFR-03); an unreadable
// file is listed under `skipped` and never fails the snapshot (CKP-NFR-04).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseFlowYaml } from '../run-log/flow-yaml.mjs';
import { loadProjects } from '../which-lite.mjs';
import { alertsOf } from './alerts.mjs';
import { LIMITS } from './limits.mjs';
import { PROGRESS, alertLifecycle, aliasOf, closingOf, noteOf, sessionMilestones, sessionStory, sessionWaits, taskMilestones, taskState } from './progress.mjs';
import { newWork, openLinks, relationOf, sessionRecord } from './records.mjs';
import { dayOf, ms } from './shared/time.mjs';
import { CLOSED, WAITING } from './shared/vocab.mjs';
import { phasesOf, planTitles } from './sources/core.mjs';
import { cached, createCache, filesIn, fresh, isoOf, num, str } from './sources/read.mjs';
import { pidAlive, readRegistry } from './sources/registry.mjs';
import { readRun, runDirs } from './sources/runs.mjs';
import { findTranscript, liveDigest, transcriptFacts } from './sources/transcripts.mjs';
import { defaultProjectOf, digestFiles, projectMeta, readRemote, subjectDirs, subjectKind } from './sources/vault.mjs';
import { lightOf } from './shared/orchestrate.mjs';
import { taskStage } from './shared/stages.mjs';

// The read model's public API; each name lives in the module that owns it (README, Files).
export { parseFlowYaml } from '../run-log/flow-yaml.mjs';
export { alertsOf } from './alerts.mjs';
export { CONTEXT_WINDOW, LIMITS } from './limits.mjs';
export { openLinks, ranOf, relationOf } from './records.mjs';
export { laneOf, phasesOf, planTitles } from './sources/core.mjs';
export { createCache } from './sources/read.mjs';
export { pidAlive } from './sources/registry.mjs';
export { askOf, transcriptSlug, usageOf } from './sources/transcripts.mjs';
export { subjectDirs, subjectKind } from './sources/vault.mjs';

/**
 * Build the snapshot. Options: vault, core, sessionsDir (~/.claude/sessions), projectsDir (~/.claude/projects), now (ms),
 * isAlive(pid), projectOf(vault, cwd, hint, cache), cache (createCache()), pathExists(p).
 */
export function buildSnapshot(opts) {
  const {
    vault, core = path.resolve(import.meta.dirname, '..', '..'),
    sessionsDir = path.join(os.homedir(), '.claude', 'sessions'), projectsDir = path.join(os.homedir(), '.claude', 'projects'),
    now = Date.now(), isAlive = pidAlive, projectOf = defaultProjectOf, cache = createCache(), pathExists = fs.existsSync,
  } = opts;
  const skipped = [];
  let projects = [];
  try { projects = loadProjects(vault); } catch (e) { skipped.push({ file: path.join(vault, 'projects'), error: e.message }); }
  const prefixes = projects.flatMap((p) => p.prefixes);
  const phases = fresh(cache, 'phases', () => phasesOf(core));
  if (!cache.projectsAt || now - cache.projectsAt > 60000) { cache.projects = new Map(); cache.projectsAt = now; } // resolver memo

  // Finished sessions from their digests; notes per subject.
  const byId = new Map();
  const notes = new Map();
  for (const f of digestFiles(vault)) {
    const r = cached(cache, f.file, (t) => parseFlowYaml(t));
    if (r.err) { skipped.push({ file: f.file, error: r.err }); continue; }
    // A `- ~` line parses to null: only map items are notes.
    if (f.notes) { if (Array.isArray(r.value)) notes.set(`${f.project}/${f.subject}`, r.value.filter((n) => n && typeof n === 'object' && !Array.isArray(n))); continue; }
    const d = r.value;
    if (!d || typeof d !== 'object' || Array.isArray(d) || !d.session) { skipped.push({ file: f.file, error: 'no session field' }); continue; }
    try {
      const rec = sessionRecord({ ...d, project: d.project ?? f.project, subject: d.subject ?? f.subject }, { file: f.file });
      const prev = byId.get(rec.id);
      if (!prev || ms(rec.last) >= ms(prev.last)) byId.set(rec.id, rec);
    } catch (e) { skipped.push({ file: f.file, error: e.message }); }
  }
  // From the transcript while it is on disk, for the token days: the title and run folders the digest does not keep,
  // and, for a digest without tokens_by (gap G1), the token split.
  const splitSince = now - LIMITS.tokenDays * 86400000;
  for (const rec of byId.values()) {
    if (!(ms(rec.started) >= splitSince)) continue;
    const t = findTranscript(projectsDir, rec.cwd, rec.id, cache);
    const f = t && transcriptFacts(t, cache);
    if (!f) continue;
    rec.title = f.title ?? rec.title; rec.run_refs = f.run_refs; rec.tracker = { ...f.tracker, ...rec.tracker };
    if (!rec.tokens_by) { rec.tokens_by = { ...f.by, source: 'transcript' }; rec.tokens_new = newWork(f.by); }
  }

  // Live sessions from the registry (CKP-COR-01, 02, 05).
  for (const e of readRegistry(sessionsDir, cache, skipped)) {
    try {
      const id = String(e.sessionId);
      const transcript = findTranscript(projectsDir, str(e.cwd), id, cache);
      const prev = byId.get(id);
      const base = { id, name: str(e.name), cwd: str(e.cwd), started: isoOf(e.startedAt), file: transcript ?? prev?.file ?? null, entrypoint: str(e.entrypoint) };
      if (!isAlive(e.pid)) {
        // CKP-COR-05: the process is gone, so the session ended. Its digest stands; without one, its transcript does
        // until the next catch-up digests it.
        if (prev || !transcript) continue;
        const d = liveDigest(transcript, { vault, cache, now, prefixes, projectOf });
        if (d) byId.set(id, sessionRecord({ ...d, session: id }, { ...base, live: false, status: 'ended', source: 'transcript' }));
        continue;
      }
      const live = transcript ? liveDigest(transcript, { vault, cache, now, prefixes, projectOf }) : null;
      // A "busy" entry whose transcript has not moved for an hour is not working (a crash, or a PID reused by Windows).
      let tm = null;
      try { tm = transcript ? fs.statSync(transcript).mtimeMs : null; } catch { /* gone */ }
      const quiet = e.status === 'busy' && tm != null && now - tm > LIMITS.busyQuietMin * 60000;
      const status = e.status === 'busy' && !quiet ? 'busy' : 'idle';
      // Plan 023: the harness marks "waiting" while the session stops on a prompt in its tab (a permission or a question).
      const onPrompt = e.status === 'waiting';
      const since = quiet ? tm : num(e.statusUpdatedAt ?? e.updatedAt) || null;
      const extra = { ...base, live: true, status, status_since: since, on_prompt: onPrompt, source: live ? 'live' : 'digest' };
      const rec = live ? sessionRecord({ ...live, session: id }, extra) : prev ? { ...prev, name: extra.name, live: true, status, status_since: since, on_prompt: onPrompt, ended: null, entrypoint: base.entrypoint } : sessionRecord({ session: id, cwd: base.cwd, project: projectOf(vault, base.cwd, undefined, cache) }, extra);
      rec.open = openLinks({ ...rec, cwd: base.cwd ?? rec.cwd });
      byId.set(rec.id, rec);
    } catch (err) { skipped.push({ file: path.join(sessionsDir, `${e.pid}.json`), error: err.message }); }
  }
  const sessions = [...byId.values()].sort((a, b) => ms(b.last ?? b.started) - ms(a.last ?? a.started));
  for (const s of sessions) { const r = relationOf(s); s.relation = r.relation; s.relation_why = r.why; }
  // What the tracker says about each issue key, from any transcript that fetched it (newest session wins), dated by
  // that session (its end, or its start while it runs, so a live session's own alerts never look resolved by it): a
  // closed status is a dated outcome a later session can reopen.
  const trackerByKey = new Map();
  for (const s of [...sessions].reverse()) for (const [k, v] of Object.entries(s.tracker ?? {})) if (v.title) trackerByKey.set(k.toUpperCase(), { ...v, ts: s.live ? s.started : s.last ?? s.started });

  // Runs, and the links between runs and sessions (CKP-COR-03).
  const runs = runDirs(vault).map((loc) => readRun(loc, { cache, phases, skipped })).filter(Boolean);
  for (const run of runs) {
    const from = ms(run.started);
    const to = CLOSED.has(run.status) ? ms(run.updated) : now;
    for (const s of sessions) {
      // The full id, or an 8-character prefix either way (digest file names use 8); a shorter value confirms nothing.
      // Or the session's own tool calls touched this run's folder (its transcript says so).
      const confirmed = (run.session_ids ?? []).some((id) => id === s.id || (id.length >= 8 && s.id.startsWith(id)) || (s.id.length >= 8 && id.startsWith(s.id)))
        || s.run_refs.includes(`${run.subject}/${run.folder}`);
      const sameSubject = s.project === run.project && s.subject === run.subject;
      const sFrom = ms(s.started);
      const sTo = s.live ? now : ms(s.ended ?? s.last);
      const overlap = sameSubject && Number.isFinite(sFrom) && Number.isFinite(from) && sFrom <= (Number.isFinite(to) ? to : now) && (Number.isFinite(sTo) ? sTo : now) >= from;
      const link = confirmed ? 'confirmed' : overlap && !run.legacy ? 'probable' : null;
      if (!link) continue;
      run.sessions.push({ id: s.id, link });
      s.runs.push({ run: run.id, link });
    }
  }

  // Subjects.
  const subjects = new Map();
  const plans = fresh(cache, 'plans', () => planTitles(core));
  const subjectOfKey = (project, subject) => {
    const k = `${project}/${subject}`;
    const kind = subjectKind(subject);
    const title = kind === 'plan' ? plans.find((p) => p.id === subject.slice(5) || p.id.startsWith(`${subject.slice(5)}-`) || p.num === subject.slice(5))?.title ?? null : null;
    if (!subjects.has(k)) subjects.set(k, { project, subject, kind, title, parent: null, runs: [], sessions: [], mentioned: [], notes: notes.get(k) ?? [], tokens: 0, tokens_agents: 0, tokens_new: 0, tokens_split: true, commits: 0, active_min: 0, last: null, status: null, playbook: null, phase: null, next: null, live: 0, alerts: 0 });
    return subjects.get(k);
  };
  for (const k of notes.keys()) { const [p, ...rest] = k.split('/'); subjectOfKey(p, rest.join('/')); }
  for (const s of sessions) {
    if (!s.subject) continue;
    const row = subjectOfKey(s.project, s.subject);
    // A session that only mentioned the subject is listed apart and counts toward nothing of it.
    if (s.relation === 'mentioned') { row.mentioned.push(s.id); continue; }
    row.sessions.push(s.id);
    row.tokens += s.tokens_total; row.tokens_agents += s.tokens_agents; row.commits += s.commits.length; row.active_min += s.active_min;
    if (s.tokens_new == null) row.tokens_split = false; else row.tokens_new += s.tokens_new;
    if (s.live) row.live++;
    const t = s.live ? new Date(now).toISOString() : s.last;
    if (!row.last || ms(t) > ms(row.last)) row.last = t;
  }
  for (const r of [...runs].sort((a, b) => ms(a.started) - ms(b.started))) {
    const row = subjectOfKey(r.project, r.subject);
    row.runs.push(r.id);
    row.status = r.status; row.playbook = r.playbook; row.next = r.next ?? null;
    row.phase = r.timeline.marks.at(-1)?.lane ?? null;
    if (!row.last || ms(r.updated) > ms(row.last)) row.last = r.updated;
    if (r.title && row.kind !== 'plan') row.title = r.title; // the tracker's title, from the latest run's intake
  }
  // A ticket's title: its intake (above), else what the tracker said when a session fetched it, else none (the page
  // shows the key). A session's own title says what that session did, never what the ticket is. The tracker's parent
  // (the epic or feature) groups tickets on the board.
  for (const row of subjects.values()) {
    if (row.kind !== 'ticket') continue;
    const t = trackerByKey.get(row.subject.toUpperCase());
    if (t && !row.title) { row.title = t.title; row.title_from = 'tracker'; }
    if (t?.parent_title) row.parent = { key: t.parent_key, title: t.parent_title };
  }

  // Task progress (plan 013, progress.mjs): a branch or PR subject that names a ticket of its project joins it; each
  // task gets its state (activity, outcome, board column), its stages and each of its sessions a story.
  const sessionById = new Map(sessions.map((s) => [s.id, s]));
  const runById = new Map(runs.map((r) => [r.id, r]));
  const ticketKeys = new Map();
  for (const row of subjects.values()) if (row.kind === 'ticket') (ticketKeys.get(row.project) ?? ticketKeys.set(row.project, new Set()).get(row.project)).add(row.subject.toUpperCase());
  for (const row of subjects.values()) {
    row.aliases = []; row.alias_of = null;
    const key = aliasOf(row.subject, ticketKeys.get(row.project) ?? new Set());
    if (key) row.alias_of = [...subjects.values()].find((x) => x.project === row.project && x.kind === 'ticket' && x.subject.toUpperCase() === key)?.subject ?? null;
  }
  for (const row of subjects.values()) if (row.alias_of) subjects.get(`${row.project}/${row.alias_of}`)?.aliases.push(row.subject);
  // A live session's closing note (plan 018 D1): any note stamped with its id, under whatever subject it was written
  // (a session filed under one subject may note its work under another).
  const stamped = [...notes.values()].flat().filter((n) => n.session);
  for (const s of sessions) s.closed = s.live ? closingOf(s, stamped) : null;
  // Whether it waits for the owner (sessionWaits): it asks or its run waits; its task's partial outcome is added below.
  for (const s of sessions) s.waits = sessionWaits(s, { runs, now });
  const tasks = new Map();
  const dirOf = new Map(subjectDirs(vault).map((d) => [`${d.project}/${d.subject}`, d.dir]));
  for (const row of subjects.values()) {
    const members = [row, ...row.aliases.map((a) => subjects.get(`${row.project}/${a}`)).filter(Boolean)];
    const ss = members.flatMap((m) => m.sessions.map((id) => sessionById.get(id))).filter(Boolean);
    const rs = members.flatMap((m) => m.runs.map((id) => runById.get(id))).filter(Boolean);
    const ns = members.flatMap((m) => m.notes ?? []);
    const tracker = row.kind === 'ticket' ? trackerByKey.get(row.subject.toUpperCase()) ?? null : null;
    const bug = rs.some((r) => r.playbook === 'bug-resolution') || /bug|defect/i.test(tracker?.type ?? '');
    const st = taskState({ runs: rs, notes: ns, tracker, sessions: ss, now });
    row.state = { activity: st.activity, column: st.column, last: st.last };
    row.outcome = st.outcome;
    for (const s of ss) if (s.relation !== 'mentioned') s.waits ||= sessionWaits(s, { runs: rs, outcome: st.outcome, now });
    row.bug = bug;
    row.tracker_status = tracker?.status ?? null;
    row.milestones = taskMilestones({ runs: rs, sessions: ss, outcome: st.outcome, subject: row.subject, bug });
    // Plan 015: the task's PRs from the code host (tools/pr-sync remote.yaml, its own folder and its aliases'), and its
    // stage, who holds it and the next move, from the outcome, the milestones and what its live sessions need now.
    const remotes = members.map((m) => (dirOf.has(`${m.project}/${m.subject}`) ? readRemote(dirOf.get(`${m.project}/${m.subject}`), cache) : null)).filter(Boolean);
    row.remote = remotes.length ? { synced: remotes.map((x) => x.synced).filter(Boolean).sort().at(-1) ?? null, prs: remotes.flatMap((x) => x.prs) } : null;
    const prOpened = ss.filter((s) => s.prs > 0).map((s) => s.last ?? s.ended ?? s.started).filter(Boolean).sort()[0] ?? null;
    const prs = row.remote?.prs ?? [];
    const lights = ss.map((s) => lightOf(s, { now, runs: rs, prs, dormantHours: LIMITS.dormantHours }));
    row.stage = taskStage({ outcome: st.outcome, milestones: row.milestones.events, prs, lights, prOpened });
    tasks.set(`${row.project}/${row.subject}`, { sessions: ss, outcome: st.outcome });
    if (row.alias_of) continue;
    for (const s of ss) s.story = sessionStory(s, { note: noteOf(s, ns), milestones: sessionMilestones(s, row.subject, { bug }) });
  }
  for (const s of sessions) if (!s.story) s.story = sessionStory(s, { note: null, milestones: sessionMilestones(s, s.subject) });

  // Alerts by what they still mean (plan 013 D7): quality signals and alerts a later event resolved are kept apart.
  const raised = alertsOf({ runs, sessions, now, pathExists });
  const life = alertLifecycle(raised, tasks);
  const alerts = life.alerts;
  const mentionedIds = new Set(sessions.filter((s) => s.relation === 'mentioned').map((s) => s.id));
  for (const a of alerts) { if (a.session && mentionedIds.has(a.session)) continue; const row = subjects.get(`${a.project}/${a.subject}`); if (row) row.alerts++; }

  // Projects: registered ones plus any project id seen in the stores.
  const lessons = (id) => filesIn(path.join(vault, 'inbox', id), /\.md$/).length;
  const ids = new Set([...projects.map((p) => p.id), ...[...subjects.values()].map((s) => s.project), ...sessions.map((s) => s.project)]);
  const projectRows = [...ids].sort().map((id) => {
    const subs = [...subjects.values()].filter((s) => s.project === id);
    const ss = sessions.filter((s) => s.project === id);
    const meta = projectMeta(vault, projects.find((p) => p.id === id), cache);
    return {
      id, name: meta.name, repos: meta.repos, registered: projects.some((p) => p.id === id), subjects: subs.length,
      live: ss.filter((s) => s.live).length, busy: ss.filter((s) => s.status === 'busy').length,
      waiting: runs.filter((r) => r.project === id && WAITING.has(r.status)).length,
      tokens: ss.reduce((n, s) => n + s.tokens_total, 0), alerts: alerts.filter((a) => a.project === id).length, lessons: lessons(id),
      last: subs.map((s) => s.last).filter(Boolean).sort().at(-1) ?? null,
    };
  });

  // Tokens per day and project, main session against agents.
  const since = now - LIMITS.tokenDays * 86400000;
  const days = new Map();
  for (const s of sessions) {
    const t = ms(s.started);
    if (!Number.isFinite(t) || t < since) continue;
    const k = `${dayOf(t)}|${s.project}`;
    const row = days.get(k) ?? { day: dayOf(t), project: s.project, main: 0, agents: 0, sessions: 0, active_min: 0 };
    row.main += s.tokens; row.agents += s.tokens_agents; row.sessions++; row.active_min += s.active_min;
    days.set(k, row);
  }
  const today = dayOf(now);
  // Sessions started today: a session that spans days would bring all its tokens and minutes into today.
  const todays = sessions.filter((s) => dayOf(s.started) === today);
  const kpis = {
    sessions_today: todays.length,
    active_min_today: todays.reduce((n, s) => n + s.active_min, 0),
    tokens_today: todays.reduce((n, s) => n + s.tokens_total, 0),
    tokens_agents_today: todays.reduce((n, s) => n + s.tokens_agents, 0),
    commits_today: todays.reduce((n, s) => n + s.commits.filter((c) => dayOf(c.ts) === today).length, 0),
    live_busy: sessions.filter((s) => s.status === 'busy').length,
    live_idle: sessions.filter((s) => s.live && s.status === 'idle').length,
    runs_waiting: runs.filter((r) => WAITING.has(r.status)).length,
    runs_active: runs.filter((r) => r.status === 'active').length,
    alerts_open: alerts.length,
    alerts_critical: alerts.filter((a) => a.severity === 'critical').length,
  };

  return {
    generated: new Date(now).toISOString(),
    limits: { ...LIMITS, horizonDays: PROGRESS.horizonDays },
    projects: projectRows,
    subjects: [...subjects.values()].sort((a, b) => ms(b.last) - ms(a.last)),
    sessions,
    // `dir` stays for the server's file reader; the page never receives it (serve.mjs lite and /api/run drop it).
    runs: runs.map(({ events, ...r }) => ({ ...r, events: events.map(({ ts, kind, step, id, result, sheet, item, action, target, status, claim, session, milestone, summary }) => ({ ts, kind, step, id, result, sheet, item, action, target, status, claim, session, milestone, summary })) })),
    alerts,
    alerts_quality: life.quality,
    alerts_resolved: life.resolved,
    kpis,
    tokensByDay: [...days.values()].sort((a, b) => a.day.localeCompare(b.day) || a.project.localeCompare(b.project)),
    skipped,
  };
}
