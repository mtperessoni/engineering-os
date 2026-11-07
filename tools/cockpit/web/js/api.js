// Detail fetchers: a session, a run, the analytics of a range; cached per snapshot version.
import { S } from './state.js';

export async function detail(kind, id) {
  const m = kind === 'run' ? S.runs : S.sessions;
  if (m.has(id)) return m.get(id);
  const r = await fetch(`/api/${kind}?id=${encodeURIComponent(id)}`, { cache: 'no-store' });
  const v = r.ok ? await r.json() : null;
  m.set(id, v);
  return v;
}

export async function analytics(days) {
  const key = `${S.version}:${days}`;
  if (S.ana?.key === key) return S.ana.data;
  const r = await fetch(`/api/analytics?days=${days}`, { cache: 'no-store' });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error ?? `analytics failed (${r.status})`);
  S.ana = { key, data };
  return data;
}
