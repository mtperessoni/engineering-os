// cockpit read model (plan 010, PRD changes/010-orchestrator-cockpit/prd.md). Node >= 24, no dependencies.
// Pure projection: reads the live session registry, the live transcripts, the run-log digests and notes, the run
// state and ledger, the project registry, the lesson inbox and the SKILL.md phase headings, and returns one JSON snapshot.
// It writes nothing anywhere (CKP-PRIN-01). Every file is parsed once per mtime and size (CKP-NFR-03); an unreadable
// file is listed under `skipped` and never fails the snapshot (CKP-NFR-04).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseFlowYaml } from '../run-log/flow-yaml.mjs';
import { loadProjects } from '../which-lite.mjs';
import { alertsOf } from './alerts.mjs';
import { lastCronRuns } from './sources/crons.mjs';
import { quotaOf } from './quota.mjs';
import { LIMITS } from './limits.mjs';
import { BOARD } from './shared/settle.mjs';
import { PROGRESS, alertLifecycle, aliasOf, closingOf, conclusionOf, decidingMembers, noteOf, prSubjectNames, prTicketKey, runInUse, sessionMilestones, sessionStory, sessionWaits, sharedOutcome, taskMilestones, taskState } from './progress.mjs';
import { newWork, openLinks, relationOf, sessionRecord } from './records.mjs';
import { ms } from './shared/time.mjs';
import { CLOSED } from './shared/vocab.mjs';
import { phasesOf, planTitles } from './sources/core.mjs';
import { cached, createCache, fresh, isoOf, num, str } from './sources/read.mjs';
import { pidAlive, readRegistry } from './sources/registry.mjs';
import { readRun, runDirs } from './sources/runs.mjs';
import { findTranscript, liveDigest, transcriptFacts } from './sources/transcripts.mjs';
import { defaultProjectOf, digestFiles, projectMeta, readLinkMark, readOpenPrs, readOwnerMark, readRemote, readReviews, subjectDirs, subjectKind, taskSource } from './sources/vault.mjs';
import { reviewedIn } from './shared/ownership.mjs';
import { emptyTab, lightOf } from './shared/orchestrate.mjs';
import { taskProblems, taskStage, workAtOf, workState } from './shared/stages.mjs';
import { deliveryOf } from './shared/delivery.mjs';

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

/** A commit is made once. The run log reads a SHA from a commit command's output, and a later `git log` in that command
 *  can print another session's: each SHA stays with the first that reported it, by the time of the call. Short and
 *  full SHAs match on their first 7 characters; a row with no SHA is a commit whose output named none, and stays. */
function dedupeCommits(sessions) {
  const key = (c) => (String(c.sha ?? '').length >= 7 ? String(c.sha).slice(0, 7) : null);
  const first = new Map();
  for (const s of sessions) for (const c of s.commits) {
    const k = key(c);
    if (k && (!first.has(k) || ms(c.ts) < ms(first.get(k).ts))) first.set(k, c);
  }
  for (const s of sessions) {
    const kept = s.commits.filter((c) => !key(c) || first.get(key(c)) === c);
    if (kept.length === s.commits.length) continue;
    s.commits = kept;
    s.ran.commits = kept.length;
  }
}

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
    rec.title = f.title ?? rec.title; rec.run_refs = f.run_refs; rec.tracker = { ...f.tracker, ...rec.tracker }; rec.usage_by_day = f.usage_by_day;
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
      // Plan 029: a job started before this process is dead with the old one; a peer's turn does not restart the idle clock.
      const from = num(e.startedAt);
      rec.background = (rec.background ?? []).filter((j) => !from || !(ms(j.since) < from));
      if (status === 'idle' && rec.peer_reply && rec.handback_at) rec.status_since = ms(rec.handback_at);
      rec.open = openLinks({ ...rec, cwd: base.cwd ?? rec.cwd });
      byId.set(rec.id, rec);
    } catch (err) { skipped.push({ file: path.join(sessionsDir, `${e.pid}.json`), error: err.message }); }
  }
  const sessions = [...byId.values()].sort((a, b) => ms(b.last ?? b.started) - ms(a.last ?? a.started));
  dedupeCommits(sessions);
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
      // Or the session's own tool calls touched this run's folder (its transcript says so), from the run's own project:
      // a session of another project that touched it, developing the cockpit say, worked on the record, not on the run.
      // A session no project claims (_unregistered, _ambiguous) may be the one that ran it.
      const confirmed = (run.session_ids ?? []).some((id) => id === s.id || (id.length >= 8 && s.id.startsWith(id)) || (s.id.length >= 8 && id.startsWith(s.id)))
        || ((s.project === run.project || String(s.project ?? '').startsWith('_')) && s.run_refs.includes(`${run.subject}/${run.folder}`));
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
  const sources = fresh(cache, 'sources', () => projects.map((p) => taskSource(vault, p, cache)));
  // Plan 048 D8: the PRs that wait for the owner's review, each with the subject a review of it is filed under
  // (pr-<repo>-<n>, as tools/pr-sync names a review folder) and the ticket its branch, else title, names.
  const reviews = projects.flatMap((p) => {
    const r = readReviews(vault, p.dir, cache);
    if (!r) return [];
    const prs = r.prs.map((pr) => ({ ...pr, subject: `pr-${String(pr.repo ?? '').split('/').at(-1).toLowerCase()}-${pr.number}`, ticket: prTicketKey(pr, p.prefixes ?? []) ?? null }));
    return [{ project: p.id, synced: r.synced, prs }];
  });
  // Plan 063 S3: the owner's open PRs on a ticket with no subject folder yet, by the ticket their branch, else title, names.
  const openPrs = projects.flatMap((p) => {
    const r = readOpenPrs(vault, p.dir, cache);
    if (!r) return [];
    return [{ project: p.id, synced: r.synced, prs: r.prs.map((pr) => ({ ...pr, ticket: prTicketKey(pr, p.prefixes ?? []) ?? null })).filter((pr) => pr.ticket) }];
  });
  // A plan's number means something only inside its project: a registered project's title comes from its own plans,
  // and only work no project claims can be one of Core's (plan 032).
  const planTitle = (project, subject) => {
    const n = subject.slice(5);
    if (!projects.some((p) => p.id === project)) return plans.find((p) => p.id === n || p.id.startsWith(`${n}-`) || p.num === n)?.title ?? null;
    const own = sources.find((s) => s.project === project);
    return (own?.source === 'plans' ? own.tasks.find((t) => t.id === subject || t.id === `plan-${n.split('-')[0]}`)?.title : null) ?? null;
  };
  const subjectOfKey = (project, subject) => {
    const k = `${project}/${subject}`;
    const kind = subjectKind(subject);
    const title = kind === 'plan' ? planTitle(project, subject) : null;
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
  // Plan 047 D7: a PR subject whose branch, else title, names a ticket of its project's tracker joins that ticket; a
  // ticket no session filed is made here, so the PR shows under it. A host or run join below still wins.
  const dirOf = new Map(subjectDirs(vault).map((d) => [`${d.project}/${d.subject}`, d.dir]));
  const prTicket = new Map();
  for (const row of [...subjects.values()]) {
    if (row.kind !== 'pr' || !dirOf.has(`${row.project}/${row.subject}`)) continue;
    const prefixes = projects.find((p) => p.id === row.project)?.prefixes ?? [];
    if (!prefixes.length) continue;
    const prs = readRemote(dirOf.get(`${row.project}/${row.subject}`), cache)?.prs ?? [];
    const n = /-(\d+)$/.exec(row.subject)?.[1];
    const key = prTicketKey(prs.find((p) => String(p.number) === n) ?? prs[0], prefixes);
    if (!key) continue;
    prTicket.set(row, key);
    subjectOfKey(row.project, [...subjects.values()].find((x) => x.project === row.project && x.kind === 'ticket' && x.subject.toUpperCase() === key)?.subject ?? key);
  }
  // Plan 047 D6: the owner's link (link.yaml) names the ticket a subject belongs to; a ticket no session filed is made.
  const sameKey = (project, key) => [...subjects.values()].find((x) => x.project === project && (x.kind === 'ticket' || x.kind === 'plan') && x.subject.toUpperCase() === key.toUpperCase());
  const linkedTo = new Map();
  for (const row of [...subjects.values()]) {
    const k = `${row.project}/${row.subject}`;
    const mark = dirOf.has(k) ? readLinkMark(dirOf.get(k), cache) : null;
    if (!mark || mark.ticket.toUpperCase() === row.subject.toUpperCase()) continue;
    linkedTo.set(row, (sameKey(row.project, mark.ticket) ?? subjectOfKey(row.project, mark.ticket)).subject);
  }
  // Plan 048 D1, D4: a subtask the owner's list holds belongs to its story (the parent its tracker names, with its facts);
  // the story's subject is made when no session filed it, and it takes its title and status from those facts.
  const storyOf = new Map();
  for (const src of sources) {
    if (!src.source || src.source === 'plans') continue;
    for (const t of src.tasks) {
      if (!t.subtask || !t.parent || t.parent.toUpperCase() === t.id.toUpperCase()) continue;
      storyOf.set(`${src.project}/${t.id.toUpperCase()}`, { key: t.parent, title: t.parent_title, status: t.parent_status, category: t.parent_category, ts: src.synced });
    }
  }
  const storyFacts = new Map([...storyOf].map(([k, f]) => [`${k.split('/')[0]}/${f.key.toUpperCase()}`, f]));
  // A ticket key names one ticket everywhere (shared/tasks.mjs tasksOf): work on a subtask filed in another project
  // joins the story there too, its own project's list first.
  const storyByKey = new Map([...storyOf].map(([k, f]) => [k.slice(k.indexOf('/') + 1), f]));
  const storyFactsByKey = new Map([...storyOf.values()].map((f) => [f.key.toUpperCase(), f]));
  const subtaskStory = new Map();
  for (const row of [...subjects.values()]) {
    const key = row.subject.toUpperCase();
    const story = row.kind === 'ticket' ? storyOf.get(`${row.project}/${key}`) ?? storyByKey.get(key) : null;
    if (story) subtaskStory.set(row, (sameKey(row.project, story.key) ?? subjectOfKey(row.project, story.key)).subject);
  }
  // A ticket's title: its intake (above), else what the tracker said when a session fetched it, else none (the page
  // shows the key). A session's own title says what that session did, never what the ticket is. The tracker's parent
  // (the epic or feature) groups tickets on the board.
  for (const row of subjects.values()) {
    if (row.kind !== 'ticket') continue;
    const t = trackerByKey.get(row.subject.toUpperCase());
    const listed = sources.find((x) => x.project === row.project)?.tasks.find((x) => x.id === row.subject);
    if (listed?.title && !row.title) { row.title = listed.title; row.title_from = 'tracker'; }
    if (t && !row.title) { row.title = t.title; row.title_from = 'tracker'; }
    const story = storyFacts.get(`${row.project}/${row.subject.toUpperCase()}`) ?? storyFactsByKey.get(row.subject.toUpperCase());
    if (story?.title && !row.title) { row.title = story.title; row.title_from = 'tracker'; }
    if (t?.parent_title) row.parent = { key: t.parent_key, title: t.parent_title };
  }

  // Task progress (plan 013, progress.mjs): a branch or PR subject that names a ticket of its project joins it; each
  // task gets its state (activity, outcome, board column), its stages and each of its sessions a story.
  const sessionById = new Map(sessions.map((s) => [s.id, s]));
  const runById = new Map(runs.map((r) => [r.id, r]));
  const ticketKeys = new Map();
  for (const row of subjects.values()) if (row.kind === 'ticket') (ticketKeys.get(row.project) ?? ticketKeys.set(row.project, new Set()).get(row.project)).add(row.subject.toUpperCase());
  for (const row of subjects.values()) {
    row.aliases = []; row.alias_of = null; row.alias_how = null;
    const key = aliasOf(row.subject, ticketKeys.get(row.project) ?? new Set());
    const named = key ?? prTicket.get(row) ?? null;
    if (named) row.alias_of = [...subjects.values()].find((x) => x.project === row.project && x.kind === 'ticket' && x.subject.toUpperCase() === named)?.subject ?? null;
    if (row.alias_of) row.alias_how = 'branch';
    if (subtaskStory.has(row)) { row.alias_of = subtaskStory.get(row); row.alias_how = 'parent'; }
  }
  // Plan 028: a PR subject joins its task by a fact, never by its name. The code host says a task holds the PR
  // (confirmed); else its run's sessions all work on one ticket or plan (probable). Otherwise it stands alone.
  const reposOf = new Map();
  const repos = (id) => reposOf.get(id) ?? reposOf.set(id, projectMeta(vault, projects.find((p) => p.id === id), cache).repos).get(id);
  const taskOfPr = new Map();
  for (const row of subjects.values()) {
    if (row.kind !== 'ticket' && row.kind !== 'plan') continue;
    const remote = dirOf.has(`${row.project}/${row.subject}`) ? readRemote(dirOf.get(`${row.project}/${row.subject}`), cache) : null;
    for (const pr of remote?.prs ?? []) for (const name of prSubjectNames(pr, repos(row.project))) taskOfPr.set(`${row.project}/${name}`, row.subject);
  }
  const taskOfSession = (s) => {
    const own = subjects.get(`${s.project}/${s.subject}`);
    const task = own?.alias_of ? subjects.get(`${s.project}/${own.alias_of}`) : own;
    return task && (task.kind === 'ticket' || task.kind === 'plan') && s.relation !== 'mentioned' ? task.subject : null;
  };
  // Decided before any is applied, so that no PR's join depends on the order of the subjects. A session of another
  // project is a vote for no task of this one.
  const joins = [];
  for (const row of subjects.values()) {
    if (row.kind !== 'pr') continue;
    const byHost = taskOfPr.get(`${row.project}/${row.subject.toLowerCase()}`);
    const ids = new Set(row.runs);
    const named = sessions.filter((s) => (s.runs ?? []).some((l) => l.link === 'confirmed' && ids.has(l.run)));
    const tasks = [...new Set(named.map((s) => (s.project === row.project ? taskOfSession(s) : null)))];
    const byRun = ids.size && tasks.length === 1 ? tasks[0] : null;
    if (byHost || byRun) joins.push([row, byHost ?? byRun, byHost ? 'host' : 'run']);
  }
  for (const [row, task, how] of joins) { row.alias_of = task; row.alias_how = how; }
  // The owner's link wins over every join above; a ticket that is itself linked elsewhere never chains.
  for (const [row, task] of linkedTo) { if (!linkedTo.has(subjects.get(`${row.project}/${task}`))) { row.alias_of = task; row.alias_how = 'mark'; } }
  // Plan 048 D2: what joins a subtask joins its story, one step, decided before any is applied.
  const viaStory = [...subjects.values()].map((row) => [row, row.alias_of ? subjects.get(`${row.project}/${row.alias_of}`) : null])
    .filter(([row, to]) => row.alias_how !== 'parent' && to?.alias_how === 'parent');
  for (const [row, to] of viaStory) row.alias_of = to.alias_of;
  // Decided before any is undone, so the result does not depend on the order of the subjects.
  const chained = [...subjects.values()].filter((row) => row.alias_of && subjects.get(`${row.project}/${row.alias_of}`)?.alias_of);
  for (const row of chained) { row.alias_of = null; row.alias_how = null; }
  for (const row of subjects.values()) if (row.alias_of) subjects.get(`${row.project}/${row.alias_of}`)?.aliases.push(row.subject);
  // A live session's closing note (plan 018 D1): any note stamped with its id, under whatever subject it was written
  // (a session filed under one subject may note its work under another).
  const stamped = [...notes.values()].flat().filter((n) => n.session);
  for (const s of sessions) { s.closed = s.live ? closingOf(s, stamped) : null; s.conclusion = conclusionOf(s, stamped); }
  // Plan 047 D8: a session counts on every subject of its project where it wrote a closing note stamped with its id; its
  // tokens, commits and story stay with the subject it is filed under.
  const sessionOfStamp = (id) => sessions.find((s) => s.id === id || (String(id).length >= 8 && s.id.startsWith(id)));
  for (const [k, list] of notes) {
    const row = subjects.get(k);
    if (!row) continue;
    for (const n of list) {
      const s = n?.session ? sessionOfStamp(n.session) : null;
      if (!s || s.project !== row.project || row.sessions.includes(s.id)) continue;
      row.sessions.push(s.id);
      row.mentioned = row.mentioned.filter((x) => x !== s.id);
    }
  }
  // Whether it waits for the owner (sessionWaits): it asks or its run waits; its task's partial outcome is added below.
  for (const s of sessions) s.waits = sessionWaits(s, { runs, now });
  // Plan 047 D9: what the tracker sync read of each ticket (its list at `synced`, a cited ticket at its own `read`); a
  // ticket's status is the newest of that and a session's own fetch, whatever only the fetch knows (its type) kept.
  const readByKey = new Map();
  for (const src of sources) {
    if (!src.source || src.source === 'plans') continue;
    for (const t of src.tasks) readByKey.set(`${src.project}/${String(t.id).toUpperCase()}`, { title: t.title, status: t.status, category: t.category, ts: src.synced });
    for (const c of src.cited ?? []) if (c.status) readByKey.set(`${src.project}/${c.id.toUpperCase()}`, { title: c.title, status: c.status, category: c.category, ts: c.read ?? src.synced });
  }
  // Plan 048 D4: a story the list lacks, as its subtasks' read of it.
  for (const [k, f] of storyFacts) if (f.status && !readByKey.has(k)) readByKey.set(k, { title: f.title, status: f.status, category: f.category, ts: f.ts });
  const trackerOf = (row) => {
    const fetched = trackerByKey.get(row.subject.toUpperCase()) ?? null;
    const read = readByKey.get(`${row.project}/${row.subject.toUpperCase()}`);
    if (!read?.status || !Number.isFinite(ms(read.ts)) || (fetched && ms(fetched.ts) > ms(read.ts))) return fetched;
    return { ...fetched, ...Object.fromEntries(Object.entries(read).filter(([, v]) => v != null)) };
  };
  const tasks = new Map();
  // First every task's outcome and its sessions' waits: the lights below read them, whichever task a session serves.
  const parts = new Map();
  for (const row of subjects.values()) {
    const members = [row, ...row.aliases.map((a) => subjects.get(`${row.project}/${a}`)).filter(Boolean)];
    // Once each: a session filed under one member may also count on another by its stamped note (plan 047 D8).
    const ss = [...new Set(members.flatMap((m) => m.sessions.map((id) => sessionById.get(id))))].filter(Boolean);
    const runsOf = (list) => list.flatMap((m) => m.runs.map((id) => runById.get(id))).filter(Boolean);
    const notesOf = (list) => list.flatMap((m) => m.notes ?? []);
    const rs = runsOf(members);
    const ns = notesOf(members);
    const tracker = row.kind === 'ticket' ? trackerOf(row) : null;
    // Plan 028: a joined PR's run and notes are an activity on the task; only its own, and its branches', say its result.
    const deciding = decidingMembers(row, members);
    // A session a run names (a confirmed link) serves the run's task, wherever the session is filed; its tokens, commits
    // and story stay with its own subject. While the run is in use, it also says what is happening now.
    const namedBy = (ids) => (ids.size ? sessions.filter((s) => !ss.includes(s) && (s.runs ?? []).some((l) => l.link === 'confirmed' && ids.has(l.run))) : []);
    const linked = namedBy(new Set(rs.filter((r) => runInUse(r, now)).map((r) => r.id)));
    row.linked_sessions = namedBy(new Set(rs.map((r) => r.id))).map((s) => s.id);
    row.linked_live = linked.map((s) => s.id);
    const st = taskState({ runs: rs, notes: ns, decides: { runs: runsOf(deciding), notes: notesOf(deciding) }, tracker, sessions: ss, linked, now });
    row.state = { activity: st.activity, column: st.column, last: st.last, moved: st.moved };
    row.outcome = st.outcome;
    for (const s of ss) if (s.relation !== 'mentioned') s.waits ||= sessionWaits(s, { runs: rs, now });
    parts.set(row, { members, ss, rs, ns, tracker, linked, st });
  }
  for (const row of subjects.values()) {
    const { members, ss, rs, ns, tracker, linked, st } = parts.get(row);
    const bug = rs.some((r) => r.playbook === 'bug-resolution') || /bug|defect/i.test(tracker?.type ?? '');
    row.bug = bug;
    row.tracker_status = tracker?.status ?? null;
    row.tracker_type = tracker?.type ?? null;
    row.tracker_category = tracker?.category ?? null; // plan 047: the Tickets view's column for a ticket its list no longer holds
    row.milestones = taskMilestones({ runs: rs, sessions: ss, outcome: st.outcome, subject: row.subject, bug });
    // Plan 015: the task's PRs from the code host (tools/pr-sync remote.yaml, its own folder and its aliases'), and its
    // stage, who holds it and the next move, from the outcome, the milestones and what its live sessions need now.
    const remotes = members.map((m) => (dirOf.has(`${m.project}/${m.subject}`) ? readRemote(dirOf.get(`${m.project}/${m.subject}`), cache) : null)).filter(Boolean);
    row.remote = remotes.length ? { synced: remotes.map((x) => x.synced).filter(Boolean).sort().at(-1) ?? null, prs: remotes.flatMap((x) => x.prs) } : null;
    // Plan 043: whose work it is needs what only the server holds: a review skill in its sessions, and the owner's mark.
    row.reviewed = reviewedIn({ sessions: ss, runs: rs });
    row.markable = dirOf.has(`${row.project}/${row.subject}`);
    row.owner_mark = row.markable ? readOwnerMark(dirOf.get(`${row.project}/${row.subject}`), cache) : null;
    const prOpened = ss.filter((s) => s.prs > 0).map((s) => s.last ?? s.ended ?? s.started).filter(Boolean).sort()[0] ?? null;
    const prs = row.remote?.prs ?? [];
    // A PR's update is a move too: CI gone red lifts a resolve mark set before it.
    const prMoved = prs.map((p) => p.updated).filter((t) => Number.isFinite(Date.parse(t))).sort((a, b) => Date.parse(b) - Date.parse(a))[0];
    if (prMoved && !(Date.parse(row.state.moved) >= Date.parse(prMoved))) row.state.moved = prMoved;
    // A PR subject has no tracker title: the code host's, when no run's intake gave one (plan 028).
    if (!row.title && row.kind === 'pr') {
      const title = prs.find((p) => String(p.number) === /-(\d+)$/.exec(row.subject)?.[1])?.title;
      if (title) { row.title = title; row.title_from = 'host'; }
    }
    // A linked session's `waits` may come from its own task: here, only this task's run or outcome makes it wait.
    const lights = [...ss, ...linked.map((s) => ({ ...s, waits: sessionWaits(s, { runs: rs, now }) }))].filter((s) => !emptyTab(s)).map((s) => lightOf(s, { now, runs: rs, prs, dormantHours: LIMITS.dormantHours, processWaitMin: LIMITS.processWaitMin }));
    const outcomeNow = sharedOutcome(row, ss, st.outcome);
    row.stage = taskStage({ outcome: outcomeNow, milestones: row.milestones.events, prs, lights, prOpened });
    parts.get(row).outcomeNow = outcomeNow;
    row.work_state = workState(row.stage, { outcome: outcomeNow, runs: rs });
    tasks.set(`${row.project}/${row.subject}`, { sessions: ss, outcome: st.outcome });
    if (row.alias_of) continue;
    const home = new Set([row.subject, ...row.aliases]);
    for (const s of ss) if (home.has(s.subject)) s.story = sessionStory(s, { note: noteOf(s, ns), milestones: sessionMilestones(s, row.subject, { bug }) });
  }
  for (const s of sessions) if (!s.story) s.story = sessionStory(s, { note: null, milestones: sessionMilestones(s, s.subject) });

  // Alerts by what they still mean (plan 013 D7): quality signals and alerts a later event resolved are kept apart.
  // Plan 044 D4: the scheduled jobs' newest runs, from the repositories' own folders, read at most once a minute.
  const crons = fresh(cache, 'crons', () => lastCronRuns(projects));
  // Plan 052 slice 6: the rolling 5-hour burn and the last window that hit the usage limit (approximate, quota.mjs).
  const { by_project: burnBy, ...quota } = quotaOf(sessions, now);
  const raised = alertsOf({ runs, sessions, crons, quota: { ...quota, by_project: burnBy }, now, pathExists });
  const life = alertLifecycle(raised, tasks);
  const alerts = life.alerts;
  const mentionedIds = new Set(sessions.filter((s) => s.relation === 'mentioned').map((s) => s.id));
  for (const a of alerts) { if (a.session && mentionedIds.has(a.session)) continue; const row = subjects.get(`${a.project}/${a.subject}`); if (row) row.alerts++; }
  // Plan 029: what is wrong with each task, in words, over its branches and joined PRs too; a critical or high one is its state.
  for (const row of subjects.values()) {
    const names = new Set([row.subject, ...row.aliases]);
    const finished = row.stage.stage === 'closed' || row.stage.stage === 'merged';
    const joined = (a) => a.subject !== row.subject && subjects.get(`${row.project}/${a.subject}`)?.alias_how !== 'branch';
    // What a joined PR's run left behind shows on a finished task, and does not undo it (plan 028: an activity, not its result).
    const own = alerts.filter((a) => a.project === row.project && names.has(a.subject) && !(a.session && mentionedIds.has(a.session)))
      .map((a) => (finished && joined(a) ? { ...a, severity: 'medium' } : a));
    const { outcomeNow, rs, ss, ns } = parts.get(row);
    row.problems = taskProblems({ alerts: own, outcome: outcomeNow, stage: row.stage });
    row.work_state = workState(row.stage, { outcome: outcomeNow, runs: rs, problems: row.problems });
    // Plan 037: its delivery pipeline, one answer for where it stands, who holds it and how often it went back.
    row.delivery = deliveryOf({ kind: row.kind, bug: row.bug, trackerType: row.tracker_type, milestones: row.milestones, runs: rs, stage: row.stage, commits: row.commits ?? 0 });
    // Plan 053: when real work last happened (the Tickets view's In progress and Paused); `state.moved` also counts a session that only read.
    row.work_at = workAtOf({ sessions: ss, runs: rs, notes: ns, milestones: row.milestones, delivery: row.delivery, stage: row.stage, prs: row.remote?.prs ?? [] });
  }

  // Projects: registered ones plus any project id seen in the stores.
  // The Vault inbox holds legacy lessons: archive input (plan 069 D1), counted nowhere for the owner.
  const ids = new Set([...projects.map((p) => p.id), ...[...subjects.values()].map((s) => s.project), ...sessions.map((s) => s.project)]);
  // A project's address is its main repository's folder; one two projects share, or that is another project's id, stays the id.
  const metas = new Map([...ids].map((id) => [id, projectMeta(vault, projects.find((p) => p.id === id), cache)]));
  const folders = [...metas.values()].map((m) => m.folder).filter(Boolean);
  const slugOf = (id) => { const f = metas.get(id).folder; return f && folders.filter((x) => x === f).length === 1 && (f === id || !ids.has(f)) ? f : id; };
  const projectRows = [...ids].sort().map((id) => {
    const subs = [...subjects.values()].filter((s) => s.project === id);
    const ss = sessions.filter((s) => s.project === id);
    const meta = metas.get(id);
    return {
      id, slug: slugOf(id), name: meta.name, repos: meta.repos, launch: meta.launch, registered: projects.some((p) => p.id === id), subjects: subs.length,
      live: ss.filter((s) => s.live).length, busy: ss.filter((s) => s.status === 'busy').length,
      waiting: runs.filter((r) => r.project === id && r.waiting).length,
      tokens: ss.reduce((n, s) => n + (s.eval ? 0 : s.tokens_total), 0), burn_5h: burnBy[id] ?? 0, alerts: alerts.filter((a) => a.project === id).length,
      last: subs.map((s) => s.last).filter(Boolean).sort().at(-1) ?? null,
    };
  });

  const kpis = {
    live_busy: sessions.filter((s) => s.status === 'busy').length,
    live_idle: sessions.filter((s) => s.live && s.status === 'idle' && s.turns !== 0).length,
    runs_waiting: runs.filter((r) => r.waiting).length,
    runs_active: runs.filter((r) => r.status === 'active' && !r.waiting).length,
    alerts_open: alerts.length,
    alerts_critical: alerts.filter((a) => a.severity === 'critical').length,
  };

  return {
    generated: new Date(now).toISOString(),
    limits: { ...LIMITS, horizonDays: PROGRESS.horizonDays, doneDays: BOARD.doneDays, idleHours: BOARD.idleHours },
    projects: projectRows,
    sources,
    reviews,
    open_prs: openPrs,
    subjects: [...subjects.values()].sort((a, b) => ms(b.last) - ms(a.last)),
    sessions,
    // `dir` stays for the server's file reader; the page never receives it (serve.mjs lite and /api/run drop it).
    runs: runs.map(({ events, ...r }) => ({ ...r, events: events.map(({ ts, kind, step, id, result, sheet, item, action, target, status, claim, session, milestone, summary, standing, late }) => ({ ts, kind, step, id, result, sheet, item, action, target, status, claim, session, milestone, summary, standing, late })) })),
    alerts,
    alerts_quality: life.quality,
    alerts_resolved: life.resolved,
    kpis,
    quota,
    skipped,
  };
}
