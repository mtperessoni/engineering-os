// @ts-check
// Numbers and texts as the owner reads them, shared by the server and the page. Pure.
/** Tokens: "999", "1.2k", "123k", "1.5M", "250M", "1.23B"; "—" for none. */
export const tok = (n) => { if (n == null) return '—'; n = Number(n) || 0; return n >= 1e9 ? `${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e8 ? 0 : 1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(n >= 1e5 ? 0 : 1)}k` : String(Math.round(n)); };
/** A text worth showing as what someone said: "Sim." or "Pode seguir." is shorter than a sentence and tells the owner nothing (plan 024). */
export const sentence = (t) => { const s = String(t ?? '').trim(); return s.split(/\s+/).length >= 3 ? s : ''; };
/** Minutes: "under a minute", "25 min", "13 h 05", "3 days"; "—" for none. */
export const dur = (m) => (m == null || !Number.isFinite(m) ? '—' : m < 1 ? 'under a minute' : m < 60 ? `${m} min` : m < 2880 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${Math.floor(m / 1440)} days`);
/** How long something has been quiet, in hours: "30 h" under two days, then whole days, "4d" (plan 053). */
export const quietFor = (h) => (h == null || !Number.isFinite(h) ? '—' : h < 48 ? `${Math.max(0, Math.floor(h))} h` : `${Math.floor(h / 24)}d`);
/** Whole percent of a in b; 0 when b is 0. */
export const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);
/** Dollars at a glance: "US$ 1.23", "US$ 2,145"; a dash when nothing is known. */
export const usd = (n) => (n == null ? '—' : !n ? 'US$ 0' : n < 0.01 ? 'under US$ 0.01' : n < 100 ? `US$ ${n.toFixed(2)}` : `US$ ${Math.round(n).toLocaleString('en-US')}`);
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** A text cut to n characters with an ellipsis. */
export const cut = (t, n) => { t = String(t ?? ''); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
