// The pipeline's health (plan 037 slice 5), over row.delivery (shared/delivery.mjs): how long a ticket stays at each station,
// which gates send work back, how old the work in progress is, and how many tickets reach Done each week. Pure.
import { STATIONS } from './delivery.mjs';
import { ms } from './time.mjs';

const HOUR = 3600000;
const WEEK = 7 * 24 * HOUR;
const GATES = ['review', 'test', 'pr'];
const TYPES = ['bug', 'feature'];

const median = (/** @type {number[]} */ xs) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return { median: Math.round((s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) * 10) / 10, n: s.length };
};

/** Hours from the pass of the latest station passed before it to its own pass; null when either is missing. */
function stays(/** @type {any[]} */ stations) {
  /** @type {Record<string, number>} */
  const out = {};
  stations.forEach((s, i) => {
    const t = ms(s.passedAt);
    if (!t) return;
    const before = stations.slice(0, i).map((x) => ms(x.passedAt)).filter((x) => x && x <= t);
    if (before.length) out[s.key] = (t - Math.max(...before)) / HOUR;
  });
  return out;
}

/**
 * @param {any[]} rows subjects with their `delivery`
 * @param {number} now
 */
export function healthOf(rows, now = Date.now()) {
  const list = rows.filter((r) => r.delivery && !r.alias_of);
  /** @type {Record<string, Record<string, number[]>>} */
  const times = Object.fromEntries(TYPES.map((t) => [t, Object.fromEntries(STATIONS.map((k) => [k, []]))]));
  for (const r of list) {
    if (!TYPES.includes(r.delivery.type)) continue;
    for (const [k, h] of Object.entries(stays(r.delivery.stations ?? []))) times[r.delivery.type][k]?.push(h);
  }
  const stations = STATIONS.map((key) => ({ key, bug: median(times.bug[key]), feature: median(times.feature[key]) }));

  const returns = GATES.map((from) => {
    const of = list.flatMap((r) => (r.delivery.returns ?? []).filter((x) => x.from === from));
    return { from, count: of.reduce((n, x) => n + x.count, 0), open: of.filter((x) => x.open).length, tickets: of.length };
  });

  const wip = STATIONS.filter((k) => k !== 'done').map((key) => {
    const ages = list.filter((r) => r.delivery.at === key && ms(r.delivery.since)).map((r) => (now - ms(r.delivery.since)) / HOUR);
    const bands = { day: 0, days3: 0, week: 0, older: 0 };
    for (const a of ages) bands[a < 24 ? 'day' : a < 72 ? 'days3' : a < 168 ? 'week' : 'older'] += 1;
    return { key, count: ages.length, bands, oldest: ages.length ? Math.round(Math.max(...ages)) : null };
  });

  const weeks = Array.from({ length: 8 }, (_, i) => ({ end: now - (7 - i) * WEEK, values: { bug: 0, feature: 0, other: 0 } }));
  for (const r of list) {
    const t = ms(r.delivery.since);
    if (r.delivery.at !== 'done' || !t || t > now) continue;
    const back = Math.floor((now - t) / WEEK);
    if (back > 7) continue;
    const w = weeks[7 - back];
    w.values[TYPES.includes(r.delivery.type) ? r.delivery.type : 'other'] += 1;
  }
  return { stations, returns, wip, weeks };
}
