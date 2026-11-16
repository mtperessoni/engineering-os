// @ts-check
// When a task leaves the board for History (owner, 2026-11-11): the board keeps live work and what finished lately, and
// History (the page's chip) keeps the rest. Nothing is deleted. Pure and isomorphic: the model and the page read it.
//   BOARD    the cutoffs (History's two, and idleHours of plan 053), the single place they live (progress.mjs's horizonDays reads it)
//   settled  whether one task has left the board

const DAY = 86400000;

export const BOARD = {
  horizonDays: 4, // a task with no activity for this long is history, whatever it waits on
  doneDays: 2, // a done task with no activity for this long is history
  idleHours: 48, // plan 053: a task with no real work for this long is paused (Tickets view), a quiet tracker "doing" says so
};

const time = (t) => (typeof t === 'number' ? t : Date.parse(t ?? ''));

/** Whether a task has left the board: done and quiet for doneDays, or quiet for horizonDays whatever it waits on (a
 *  question or a gate nobody touched for that long is history too). An agent at work and an open or draft PR stay: they
 *  move without the owner. Quiet since the latest of `moved` (when the work really happened: the row's state.moved,
 *  else its last), `since` (when its stage changed) and its PR's merge, close or update, so a PR merged today shows in
 *  Done however old its last session is. A task with no time at all is history. */
export function settled({ workState = null, pr = null, moved = null, since = null } = {}, { now = Date.now(), horizonDays = BOARD.horizonDays, doneDays = BOARD.doneDays } = {}) {
  if (workState === 'working') return false;
  if (pr?.state === 'open' || pr?.state === 'draft') return false;
  const times = [moved, since, pr?.merged, pr?.closed, pr?.updated].map(time).filter(Number.isFinite);
  if (!times.length) return true;
  return now - Math.max(...times) > (workState === 'done' ? doneDays : horizonDays) * DAY;
}
