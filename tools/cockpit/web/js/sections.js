// @ts-check
// The four sections of the cockpit (plan 044 slice 3, D9): a level above the views, not pages of their own. The rail
// lists the sections; a section's views show as tabs on top of them; a detail page (a ticket, a session, a run) lights
// the section it opens from. Every address keeps rendering its own view (routes.js), so no route moves.

/** @typedef {{ to: string, label: string, heads: string[] }} Tab */
/** @typedef {{ label: string, ico: string, home: string, tabs: Tab[], details: string[], strip?: string[] }} Section */

/** @type {Section[]} */
export const SECTIONS = [
  { label: 'Inbox', ico: '◉', home: '#/', details: ['compact'], tabs: [
    { to: '#/', label: 'Now', heads: [''] }, { to: '#/focus', label: 'Focus', heads: ['focus'] }, { to: '#/alerts', label: 'Alerts', heads: ['alerts'] }] },
  // A project's page is Work filtered to it: its tabs stay on top, with the project lit (D2: projects as a filter).
  { label: 'Work', ico: '▦', home: '#/work', details: ['t', 'tl', 'pr', 'ch', 'c', 'r'], strip: ['p'], tabs: [
    { to: '#/work', label: 'Board', heads: ['work'] }, { to: '#/pipeline', label: 'Pipeline', heads: ['pipeline'] }] },
  // Plan 049: Sessions opens on Agents, the whole fleet; Live follows one of them.
  { label: 'Sessions', ico: '◍', home: '#/agents', details: ['s'], tabs: [
    { to: '#/agents', label: 'Agents', heads: ['agents'] }, { to: '#/live', label: 'Live', heads: ['live'] }, { to: '#/new', label: 'Start work', heads: ['new'] }] },
  { label: 'Insights', ico: '◔', home: '#/insights', details: [], tabs: [
    { to: '#/insights', label: 'Analytics', heads: ['insights'] }, { to: '#/playbook-runs', label: 'Playbooks', heads: ['playbook-runs', 'runs'] },
    { to: '#/crons', label: 'Crons', heads: ['crons'] }] },
];

// Focus is one thing at a time, and the compact panel is narrow: neither shows the tabs.
const BARE = new Set(['focus', 'compact']);

/** Where an address sits: its section, its tab (null on a detail page), and whether the section's tabs show on it. An
 *  address no view knows renders Now (routes.js), so it sits on Now. The hash is the one after redirectOf. */
export function sectionOf(hash) {
  const [raw = '', first = ''] = String(hash || '#/').replace(/^#\/?/, '').split('/');
  let head = raw;
  try { head = decodeURIComponent(raw); } catch { /* a malformed escape is a head no view knows */ }
  for (const section of SECTIONS) {
    const tab = section.tabs.find((t) => t.heads.includes(head)) ?? null;
    if (tab) return { section, tab, strip: !BARE.has(head), head };
    // A detail address with nothing to show (#/p/, #/t/) renders Now (routes.js): it sits on Now (review 3).
    const detail = section.details.includes(head) || section.strip?.includes(head);
    if (detail && (first || head === 'compact')) return { section, tab: null, strip: Boolean(section.strip?.includes(head)), head };
  }
  return { section: SECTIONS[0], tab: SECTIONS[0].tabs[0], strip: true, head: '' };
}
