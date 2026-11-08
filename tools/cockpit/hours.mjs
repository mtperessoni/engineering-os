// @ts-check
// cockpit: new tokens hour by hour, today and yesterday (plan 033). From each API message's own time in the transcripts,
// so a session across midnight splits, where a day's totals by session put it all on the day it started. Pure.
import { dayOf, ms } from './shared/time.mjs';

const DAY = 86400000;
const emptyDay = (day) => ({ day, new: 0, reread: 0, peak_hour: null, hours: Array.from({ length: 24 }, (_, hour) => ({ hour, new: 0, reread: 0, by_project: {} })) });

/** The sessions to read: not an eval, moved since yesterday started. */
export function recentSessions(snap, now = Date.now()) {
  const from = new Date(now - DAY).setHours(0, 0, 0, 0);
  return (snap?.sessions ?? []).filter((s) => !s.eval && ms(s.last ?? s.ended ?? s.started) >= from);
}

/**
 * opts: scanOf(id) → a scan or null, now. `today` and `yesterday`: 24 hours each, local time; `yesterday_so_far`: what
 * yesterday had spent by this time of day; `projects` by name; `coverage`: the sessions asked and what could be read.
 * @returns {{generated: string, today: object, yesterday: object, yesterday_so_far: number, so_far_by_project: Record<string, number>, projects: string[], coverage: {sessions: number, read: number, missing: number}}}
 */
export function hoursOf(snap, { scanOf, now = Date.now() } = {}) {
  const today = emptyDay(dayOf(now));
  const yesterday = emptyDay(dayOf(now - DAY));
  const sessions = recentSessions(snap, now);
  const clock = new Date(now);
  const minuteNow = clock.getHours() * 60 + clock.getMinutes();
  const projects = new Set();
  const soFarBy = {};
  let read = 0, soFar = 0;
  for (const s of sessions) {
    const scan = scanOf?.(s.id);
    if (!scan) continue;
    read += 1;
    for (const stream of [scan.main, ...(scan.agents ?? []).map((a) => a.scan)]) {
      for (const m of stream?.messages ?? []) {
        const t = ms(m.ts);
        if (!Number.isFinite(t)) continue;
        const key = dayOf(t);
        const day = key === today.day ? today : key === yesterday.day ? yesterday : null;
        if (!day) continue;
        const d = new Date(t);
        const fresh = m.in + m.out + m.cw;
        const row = day.hours[d.getHours()];
        row.new += fresh; row.reread += m.cr;
        row.by_project[s.project] = (row.by_project[s.project] ?? 0) + fresh;
        day.new += fresh; day.reread += m.cr;
        projects.add(s.project);
        if (day === yesterday && d.getHours() * 60 + d.getMinutes() <= minuteNow) { soFar += fresh; soFarBy[s.project] = (soFarBy[s.project] ?? 0) + fresh; }
      }
    }
  }
  for (const day of [today, yesterday]) day.peak_hour = day.new ? day.hours.reduce((a, b) => (b.new > a.new ? b : a)).hour : null;
  return {
    generated: new Date(now).toISOString(), today, yesterday, yesterday_so_far: soFar, so_far_by_project: soFarBy, projects: [...projects].sort((a, b) => a.localeCompare(b)),
    coverage: { sessions: sessions.length, read, missing: sessions.length - read },
  };
}
