// Reading the stores: the parse cache (once per mtime and size, CKP-NFR-03), folder listings, and the coercion of every
// store value to its type (CKP-NFR-04).
import fs from 'node:fs';
import { ms } from '../shared/time.mjs';

export const FILES_MAX = 400;

/** A parse cache keyed by path, valid while mtime and size are unchanged. `parses` counts real parses (tests). */
export function createCache() { return { map: new Map(), parses: 0 }; }

/** A value derived from Core (phases, plan titles), rebuilt at most once a minute so an edit shows without a restart. */
export function fresh(cache, key, fn) {
  const hit = cache[key];
  if (hit && Date.now() - hit.at < 60000) return hit.value;
  const value = fn();
  cache[key] = { at: Date.now(), value };
  return value;
}

export function cached(cache, file, fn) {
  let st;
  try { st = fs.statSync(file); } catch { return { err: 'missing' }; }
  const key = `${st.mtimeMs}:${st.size}`;
  const hit = cache.map.get(file);
  if (hit && hit.key === key) return hit.res;
  cache.parses++;
  let res;
  try { res = { value: fn(fs.readFileSync(file, 'utf8'), st) }; } catch (e) { res = { err: e.message }; }
  cache.map.set(file, { key, res });
  return res;
}
export const isDir = (p) => { try { return fs.statSync(p).isDirectory(); } catch { return false; } };
export const subdirs = (p) => { try { return fs.readdirSync(p, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort(); } catch { return []; } };
export const filesIn = (p, re) => { try { return fs.readdirSync(p).filter((f) => re.test(f)).sort(); } catch { return []; } };

// Store values are data of any shape: counters become numbers, lists become arrays, texts become strings or null.
export const num = (v) => (Number.isFinite(Number(v)) && v !== null && v !== '' && typeof v !== 'boolean' ? Number(v) : 0);
export const numOrNull = (v) => (v == null ? null : num(v));
export const arr = (v) => (Array.isArray(v) ? v : []);
export const str = (v) => (v == null ? null : typeof v === 'object' ? null : String(v));
export const objOf = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

/** An ISO time, or null for anything that is not a date. */
export const isoOf = (t) => { const m = ms(t); return Number.isFinite(m) ? new Date(m).toISOString() : null; };
