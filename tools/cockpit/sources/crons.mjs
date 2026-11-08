// Scheduled jobs (plan 021): every \Claude Crons\ task with its job file, state and latest runs, read from the
// repository the task points at (<repo>/.claude/crons/). Read-only. The task list comes from Core's cron tool;
// schtasks is slow, so the server keeps the answer for a while (serve.mjs, /api/crons).
import fs from 'node:fs';
import path from 'node:path';
import { list as listTasks } from '../../cron/cron.mjs';

const RUNS = 10; // run records summarised per job

/** One entry per task: schedule, check, posting mode, the newest run in full and a summary of the recent ones. */
export function cronsOf({ tasks = listTasks(), read = (f) => fs.readFileSync(f, 'utf8'), dir = (d) => fs.readdirSync(d) } = {}) {
  const json = (f) => { try { return JSON.parse(read(f)); } catch { return null; } };
  return tasks.map((t) => {
    const crons = t.runner ? path.dirname(t.runner) : null;
    const job = crons ? json(path.join(crons, `${t.job}.json`)) : null;
    const runsDir = crons ? path.join(crons, 'runs', t.job) : null;
    let files = [];
    try { files = dir(runsDir).filter((f) => /^\d{4}-.*\.json$/.test(f)).sort().reverse().slice(0, RUNS); } catch { /* no run yet */ }
    const runs = files.map((f) => json(path.join(runsDir, f))).filter(Boolean);
    return {
      task: t.task, project: t.project, job: t.job, status: t.status, next: t.next, cwd: t.cwd,
      repo: crons ? path.resolve(crons, '..', '..') : null,
      schedule: job ? { every: job.every, from: job.from, to: job.to, days: job.days } : null,
      check: job?.check?.repo ?? null,
      publishes: !!job?.publishes,
      error: job ? null : 'job file missing',
      last: runs[0] ?? null,
      runs: runs.map((r) => ({
        started: r.started, ended: r.ended ?? null, outcome: r.outcome, reason: r.reason ?? null,
        prs: (r.prs ?? []).length, reviewed: (r.items ?? []).length,
        cost: (r.items ?? []).reduce((s, i) => s + (Number(i.cost) || 0), 0),
      })),
    };
  });
}
