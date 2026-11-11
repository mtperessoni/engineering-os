// The page's UI state (what is shown, filters, pages, the snapshot) and the per-browser store.

export const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* storage blocked: per-viewer convenience only */ } },
};

/** A set kept in the per-browser store as a JSON list (seen marks); empty when the store is blocked or garbled. */
export const readSet = (k) => { try { const v = JSON.parse(store.get(k, '[]')); return new Set(Array.isArray(v) ? v.map(String) : []); } catch { return new Set(); } };
export const saveSet = (k, set) => store.set(k, JSON.stringify([...set]));
/** A map kept in the per-browser store as a JSON object of epoch ms (resolved marks); empty when blocked or garbled. */
export const readMarks = (k) => { try { const v = JSON.parse(store.get(k, '{}')); return new Map(v && typeof v === 'object' && !Array.isArray(v)
  ? Object.entries(v).filter(([, t]) => Number.isFinite(t)) : []); } catch { return new Map(); } };
export const saveMarks = (k, map) => store.set(k, JSON.stringify(Object.fromEntries(map)));

export const S = {
  // The focus mode (plan 026 slice 3): the item on screen and its place, the items skipped to the end, the way back; for
  // this page only.
  focusId: null, focusAt: 0, focusSkip: new Set(), focusFrom: '#/',
  // Now (plan 016): the browser's seen marks; notifications when a session
  // starts needing the owner; the last orchestration, to tell which sessions are new.
  seenMarks: readSet('cockpit.seenMarks'),
  notify: store.get('cockpit.notify', '0') === '1', orch: null, moveBox: null,
  // Recent only (owner request, 2026-11-08): on by default, on Now and the boards; topics the owner marked resolved.
  recent: store.get('cockpit.recent', '1') === '1', resolved: readMarks('cockpit.resolved'),
  snap: null, version: null, runs: new Map(), sessions: new Map(), pending: false, connected: false, loadedAt: 0,
  details: store.get('cockpit.details', '0') === '1', range: 14, sev: 'top',
  pipeResult: 'all', pipeProject: 'all', group: store.get('cockpit.group', 'status'), project: 'all', repo: 'all', q: '', adhoc: false, older: false,
  // Plan 047: Work's view (tickets | sessions), kept per browser, and whether its Filters panel is open.
  view: store.get('cockpit.workview', 'tickets') === 'sessions' ? 'sessions' : 'tickets', filtersOpen: false,
  show: new Set(), page: {},
  // Plan 037: the pipeline station a click opened, as '<project>/<subject>|<station>'; one at a time.
  station: null,
  // Plan 037: #/pipeline's filters: which work (active, open, all), type, who holds it, project.
  dlScope: 'active', dlType: 'all', dlHolder: 'all', dlProject: 'all',
  ana: null, anaLast: new Map(), anaDays: 7, anaBy: 'group', anaSort: 'tokens', anaOutcome: 'all', anaOutliers: false, anaReasons: false,
  // Where the tokens went (plan 010 slices 7-9): read on request, kept for the page's life.
  audits: new Map(), taskTok: new Map(), eos: null, eosKind: 'all',
  // Set by main.js: draws again when an answer read behind the page lands (api.js).
  redraw: null,
};

/** A "show more" switch kept across live re-renders. */
export const shown = (key) => S.show.has(key);
