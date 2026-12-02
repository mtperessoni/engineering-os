// Alerts (PRD §7): raised from what the stores say now, most severe first.
import fs from 'node:fs';
import path from 'node:path';
import { agentTiers as readAgentTiers, mainTiers as readMainTiers, tierOf } from '../eval/tiers.mjs';
import { LIMITS, contextLimit } from './limits.mjs';
import { cut, dur, tok } from './shared/format.mjs';
import { minutesBetween, ms } from './shared/time.mjs';
import { CLOSED, SEVERITY } from './shared/vocab.mjs';

/** A check's command after the setup in front of it (cd, variables); null when the record cut it inside that setup. */
const SETUP = /^\s*(?:(?:cd|Set-Location)\s+(?:"[^"]*"|'[^']*'|[^\s;&]+)|\$?\w+=(?:"[^"]*"|'[^']*'|[^\s;&"']*))\s*(?:;|&&|\n)\s*/i;
function commandOf(cmd) {
  let c = String(cmd ?? '');
  for (let m = SETUP.exec(c); m; m = SETUP.exec(c)) c = c.slice(m[0].length);
  return !c.trim() || /^\s*(?:(?:cd|Set-Location)\s|\$?\w+=)/i.test(c) ? null : c;
}

/** A scheduled job's run outcomes that ask for the owner (shared/vocab.mjs CRON_OUTCOME): it could not run, a review
 *  failed, or a comment was posted outside draft mode (breach; the runner exits 1 on it, tools/cron). */
const CRON_FAILED = new Set(['error', 'failed', 'breach']);

// R-AGT-03's tiers, read once from Core: agent type -> tier (agents/eos-*.md), playbook -> main-thread tier (SKILL.md).
const CORE = path.resolve(import.meta.dirname, '..', '..');
let TIERS;
const coreTiers = () => (TIERS ??= { agents: readAgentTiers(path.join(CORE, 'agents')), main: readMainTiers(path.join(CORE, 'playbooks')) });
const MODEL_OF = { deep: 'opus', balanced: 'sonnet', light: 'haiku' };
const family = (m) => /opus|sonnet|haiku|fable|mythos/i.exec(String(m))?.[0].toLowerCase() ?? String(m);

/** What ran off its tier in a session: subagents of an eos type on another model, and a playbook's main thread on no
 *  model of its `eos-main-tier`. An alert to read, never a block (the owner, 2026-12-02). */
export function offTier(s, agentTiers, mainTiers) {
  const out = [];
  for (const a of s.agents ?? []) {
    const want = agentTiers[a?.type];
    const got = tierOf(a?.model);
    if (want && got && got !== want) out.push(`${a.type} "${a.desc ?? ''}" ran ${family(a.model)}, its type sets ${MODEL_OF[want]}`);
  }
  // The last playbook the main thread ran: start-work hands over to the real one in the same session.
  const playbook = (s.skills ?? []).filter((k) => !k?.by && mainTiers[k?.name]).at(-1)?.name;
  const models = (s.models ?? []).filter((m) => tierOf(m));
  if (playbook && models.length && !models.some((m) => tierOf(m) === mainTiers[playbook])) {
    out.unshift(`main thread ran ${[...new Set(models.map(family))].join('/')}, ${playbook} sets ${MODEL_OF[mainTiers[playbook]]}`);
  }
  return out;
}

export function alertsOf({ runs, sessions, crons = [], quota = null, now, pathExists = fs.existsSync, agentTiers = null, mainTiers = null }) {
  const tiers = { agents: agentTiers ?? coreTiers().agents, main: mainTiers ?? coreTiers().main };
  const out = [];
  const add = (id, severity, title, o) => out.push({ id, severity, title, ...o });
  // A session on a run: filed under its subject, or named by it wherever it is filed (plan 029: a joined PR's run has its session elsewhere).
  const isOn = (s, r) => s.live && ((s.project === r.project && s.subject === r.subject) || (s.runs ?? []).some((l) => l?.run === r.id && l.link === 'confirmed'));
  const liveOn = (r) => sessions.some((s) => isOn(s, r));
  // Plan 051: the same join, for a session that has ended. The run's own ledger lines (`events`, sources/runs.mjs) say
  // whether its final verification passed: a `G4` pass line (bug-resolution), the proof that it ended green.
  const ofRun = (s, r) => (s.project === r.project && s.subject === r.subject) || (s.runs ?? []).some((l) => l?.run === r.id && l.link === 'confirmed');
  const passedG4After = (s, t) => runs.some((r) => ofRun(s, r) && (r.events ?? []).some((e) => e?.kind === 'gate' && e.id === 'G4' && e.result === 'pass' && ms(e.ts) > t));
  // An open tab that finished its turn long ago, waits for nobody and runs no job holds no work: it must not hide an abandoned run.
  const heldBy = (r) => sessions.some((s) => isOn(s, r) && !(s.status === 'idle' && s.waits === false && !(s.background ?? []).length && minutesBetween(s.status_since, now) > LIMITS.staleMin));
  for (const r of runs) {
    if (r.legacy) continue;
    const where = { project: r.project, subject: r.subject, run: r.id };
    const closed = CLOSED.has(r.status);
    if (!closed && typeof r.stop_at_min === 'number' && typeof r.elapsed_min === 'number') {
      if (r.elapsed_min >= r.stop_at_min) add('ALR-BUDGET', 'critical', `Over budget: ${r.elapsed_min} of ${r.stop_at_min} min`, { ...where, since: r.updated });
      else if (r.elapsed_min >= LIMITS.budgetWarn * r.stop_at_min) add('ALR-BUDGET', 'medium', `Near the stop point: ${r.elapsed_min} of ${r.stop_at_min} min`, { ...where, since: r.updated });
    }
    if (r.running.length && (closed || !liveOn(r))) add('ALR-PROCESS', 'critical', `${r.running.length} process(es) started and never stopped: ${r.running.map((p) => p.pid ?? p.task_id).join(', ')}`, { ...where, since: r.running[0].ts });
    if (r.problems.length) add('ALR-LEDGER', 'critical', `Run record problem: ${r.problems[0]}${r.problems.length > 1 ? ` (+${r.problems.length - 1})` : ''}`, { ...where, since: r.updated });
    if (r.status === 'active' && !heldBy(r) && minutesBetween(r.updated, now) > LIMITS.staleMin) add('ALR-STALE', 'high', `In progress, but no session has worked on it for ${dur(minutesBetween(r.updated, now))}`, { ...where, since: r.updated });
    if (r.waiting && minutesBetween(r.waiting.since ?? r.updated, now) > LIMITS.waitMin) add('ALR-WAITING', 'medium', `Waiting for your answer at ${r.waiting.gate ?? r.next} for ${dur(minutesBetween(r.waiting.since ?? r.updated, now))}`, { ...where, since: r.waiting.since ?? r.updated });
    if (closed) for (const repo of r.repos) if (repo.worktree && pathExists(repo.worktree)) add('ALR-WORKTREE', 'medium', `Worktree left on disk: ${repo.worktree}`, { ...where, since: r.updated });
  }
  for (const s of sessions) {
    const where = { project: s.project, subject: s.subject, session: s.id };
    // Only a session that waits for the owner (the model's `waits`, progress.mjs sessionWaits): one that finished its turn
    // with a plain report, its tab merely open, waits for nothing (owner, 2026-11-07). A record without it: idle waits.
    if (s.live && s.status === 'idle' && s.waits !== false) {
      const idle = minutesBetween(s.status_since, now);
      if (idle > LIMITS.waitMin && idle <= LIMITS.dormantHours * 60) add('ALR-WAITING', 'medium', `${s.name ?? s.id.slice(0, 8)} has waited for your reply for ${dur(idle)}`,{ ...where, since: new Date(ms(s.status_since)).toISOString() });
    }
    // Plan 029: a job that never reported back. While the session is busy, it is on it.
    if (s.live && s.status === 'idle') for (const j of s.background ?? []) {
      const quiet = minutesBetween(j.since, now);
      if (quiet > LIMITS.processWaitMin) add('ALR-STUCK', 'high', `No news for ${dur(quiet)} from its background job${j.desc ? `: ${j.desc}` : ''}`, { ...where, since: j.since });
    }
    if (s.live && s.peak_context >= contextLimit(s.context_window)) add('ALR-CONTEXT', 'medium', `Context at ${Math.round(s.peak_context / 1000)}k (${Math.round((100 * s.peak_context) / s.context_window)} % of ${s.context_window.toLocaleString('en-US')}): hand off at the next slice end`, { ...where, since: s.last });
    const recent = s.live || (now - ms(s.ended ?? s.last)) / 3600000 <= LIMITS.alertLookbackHours;
    if (!recent) continue;
    const f = new Set(s.flags);
    const known = (s.checks ?? []).filter((c) => c.exit != null);
    const red = known.filter((c) => !c.by).at(-1) ?? known.at(-1); // the one the flag read (run-log)
    if (f.has('last_check_red') && !(Number.isFinite(ms(red?.ts)) && passedG4After(s, ms(red.ts)))) {
      const cmd = commandOf(red?.cmd);
      add('ALR-RED', 'high', `Last check was red${cmd ? `: ${cut(cmd, 90)}` : red?.kind ? ` (${red.kind})` : ''}`, { ...where, since: red?.ts ?? s.last });
    }
    const badAgents = s.agents.filter((a) => a.result === 'error' || (!s.live && a.result === 'unfinished'));
    if (badAgents.length || (!s.live && f.has('agent_unfinished'))) add('ALR-AGENT', 'high', `Agent failed or unfinished: ${badAgents.map((a) => a.desc).join('; ') || 'see session'}`, { ...where, since: s.last });
    const off = offTier(s, tiers.agents, tiers.main);
    if (off.length) add('ALR-TIER', 'medium', `Off its model tier: ${cut(off[0], 110)}${off.length > 1 ? ` (+${off.length - 1})` : ''}`, { ...where, since: s.last });
    // Edits after the last check or commit are normal in a session still working.
    if (!s.live && (f.has('no_check_after_edit') || f.has('edits_after_last_commit'))) add('ALR-NOCHECK', 'low', f.has('no_check_after_edit') ? 'Edits after the last check' : 'Edits after the last commit', { ...where, since: s.last });
    const fr = ['denied', 'interrupted', 'compacted'].filter((x) => f.has(x));
    if (fr.length) add('ALR-FRICTION', 'low', `Friction: ${fr.join(', ')}`, { ...where, since: s.last });
    if ((String(s.project).startsWith('_') || !s.subject) && s.edits > 0) add('ALR-UNFILED', 'low', s.subject ? 'Edited files with no project' : 'Edited files with no subject', { ...where, since: s.last });
  }
  // Plan 044 D4: a scheduled job whose newest run failed, while that run is within the look-back.
  for (const c of crons) {
    const end = ms(c.last?.ended ?? c.last?.started);
    // A record with no readable date says nothing about now, and must never break the snapshot (review 1).
    if (!CRON_FAILED.has(c.last?.outcome) || !Number.isFinite(end) || !end || (now - end) / 3600000 > LIMITS.alertLookbackHours) continue;
    add('ALR-CRON', 'high', `Scheduled job ${c.job} failed${c.last.reason ? `: ${cut(String(c.last.reason), 90)}` : ''}`, { project: c.project, subject: null, job: c.job, since: new Date(end).toISOString() });
  }
  // Plan 052 slice 6: the 5-hour limit stops every project at once. A warning, never blocking, filed under the project
  // that burns the most; the burn is approximate (quota.mjs).
  if (quota?.hit_burn && quota.share != null && quota.share >= LIMITS.quotaWarn) {
    const [top] = Object.entries(quota.by_project ?? {}).sort((a, b) => b[1] - a[1]);
    add('ALR-QUOTA', 'medium', `5-hour usage at ${Math.round(100 * quota.share)} % of the window that hit the limit at ${String(quota.hit_at).slice(0, 16).replace('T', ' ')} (${tok(quota.burn)} of ${tok(quota.hit_burn)} tokens, approximate)`,
      { project: top?.[0] ?? '_unregistered', subject: null, since: quota.from ?? new Date(now).toISOString() });
  }
  return out.sort((a, b) => SEVERITY.indexOf(a.severity) - SEVERITY.indexOf(b.severity) || ms(a.since) - ms(b.since));
}
