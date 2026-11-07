// The page's UI state (what is shown, filters, pages, the snapshot) and the per-browser store.

export const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* storage blocked: per-viewer convenience only */ } },
};

export const S = {
  snap: null, version: null, runs: new Map(), sessions: new Map(), pending: false, connected: false, loadedAt: 0,
  details: store.get('cockpit.details', '0') === '1', range: 14, sev: 'top', pickRun: null,
  group: store.get('cockpit.group', 'status'), project: 'all', q: '', adhoc: false, older: false,
  show: new Set(), page: {},
  ana: null, anaDays: 7, anaBy: 'group', anaSort: 'tokens', anaOutcome: 'all', anaOutliers: false, anaReasons: false,
  // Where the tokens went (plan 010 slices 7-9): read on request, kept for the page's life.
  audits: new Map(), taskTok: new Map(), eos: null, eosKind: 'all',
};

/** A "show more" switch kept across live re-renders. */
export const shown = (key) => S.show.has(key);
