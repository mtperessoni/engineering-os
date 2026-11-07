// @ts-check
// Times as the stores write them (ISO texts or epoch ms), shared by the server and the page. Pure, no clock unless given.
export const ms = (t) => (typeof t === 'number' ? t : Date.parse(t ?? '') || NaN);
/** The local calendar day of a time, "2026-11-07". */
export const dayOf = (t) => { const d = new Date(ms(t)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** Whole minutes from a to b (negative when b is earlier). */
export const minutesBetween = (a, b) => Math.round((ms(b) - ms(a)) / 60000);
/** The last n local days, oldest first, ending with the day of `now`. */
export function lastDays(n, now = Date.now()) { const out = []; for (let i = n - 1; i >= 0; i--) out.push(dayOf(now - i * 86400000)); return out; }
