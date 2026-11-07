// Times relative to now, as the owner reads them: "5 min ago", "Nov 7, 14:05".
import { dur } from '../../shared/format.mjs';
import { ms } from '../../shared/time.mjs';

export const minsSince = (t) => Math.round((Date.now() - ms(t)) / 60000);
export const ago = (t) => { const m = minsSince(t); return !Number.isFinite(m) ? '—' : m < 1 ? 'just now' : `${dur(m)} ago`; };
export const secs = (t) => { const s = Math.round((Date.now() - ms(t)) / 1000); return !Number.isFinite(s) ? '' : s < 60 ? `${s} s`
  : dur(Math.round(s / 60)); };
export const clock = (t) => { const d = new Date(ms(t)); return Number.isFinite(d.getTime()) ? d.toLocaleString(undefined, { month: 'short', day: 'numeric',
  hour: '2-digit', minute: '2-digit' }) : '—'; };
