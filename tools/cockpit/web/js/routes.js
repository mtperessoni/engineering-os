// Routes: the first segment of the page's hash → its view; anything else is Now. A new view is one entry here and a
// link in views/rail.js. A view returns markup (or a promise of it) and touches no DOM.
import { table } from '../../shared/vocab.mjs';
import { projOfSlug as id, projSlug, runAddr } from './derive.js';
import { chatArgs } from './ui/chat.js';
import { viewAlerts } from './views/alerts.js';
import { viewAnalytics } from './views/analytics.js';
import { viewCost } from './views/cost.js';
import { viewCrons } from './views/crons.js';
import { viewNew } from './views/new.js';
import { viewPipeline } from './views/pipeline.js';
import { viewPipelines } from './views/pipelines.js';
import { viewRuns } from './views/runs.js';
import { viewNow } from './views/now.js';
import { viewProject } from './views/project.js';
import { viewSession } from './views/session.js';
import { viewFocus } from './views/focus.js';
import { viewLive } from './views/live.js';
import { viewAgents } from './views/agents.js';
import { viewTicket } from './views/ticket.js';
import { viewTokens } from './views/tokens.js';
import { viewWork } from './views/work.js';
import { sectionTabs } from './views/rail.js';
import { html } from './html.js';

// A project segment is its folder name (derive.js projSlug), or its id from an older address.
export const ROUTES = table({
  p: ([project]) => project && viewProject(id(project)), // #/p/<project>
  t: ([project, ...subject]) => project && viewTicket(id(project), subject.join('/')), // #/t/<project>/<subject>
  tl: ([project, ...subject]) => project && viewTicket(id(project), subject.join('/'), null, 'timeline'), // #/tl/<project>/<subject>: its stations on a clock
  pr: ([project, ...subject]) => project && viewTicket(id(project), subject.join('/'), null, 'pr'), // #/pr/<project>/<subject>: its pull request
  ch: ([project, ...rest]) => { const a = chatArgs(rest); return project && viewTicket(id(project), a.subject, null, 'chat', a.session); }, // #/ch/<project>/<subject>[/~<session>]: its sessions as a chat (plan 041)
  c: ([project, ...subject]) => project && viewCost(id(project), subject.join('/')), // #/c/<project>/<subject>: its cost and effort
  r: (rest) => { const run = runAddr(rest.join('/'), id); const [project, subject] = run.split('/'); return project && viewTicket(project, subject, run); }, // #/r/<project>/<subject>/<run folder>
  s: ([id]) => id && viewSession(id), // #/s/<session>
  focus: () => viewFocus(), // #/focus: one pending item at a time (plan 026 slice 3)
  compact: () => viewNow({ compact: true }), // #/compact: Now as a narrow side panel (plan 016)
  // Plan 023 slice 7 (D6): Tokens is a tab of Insights (Analytics); plan 028: Topics is Work's one list. The old routes redirect.
  work: () => viewWork(), // #/work: every task, one line each
  alerts: () => viewAlerts(),
  new: () => viewNew(), // #/new: a new session in VS Code (plan 025)
  live: ([id]) => viewLive(id ?? ''), // #/live[/<session>]: follow a session as a chat while it works (plan 038)
  agents: () => viewAgents(), // #/agents: every agent on one screen (plan 049)
  pipeline: ([tab = '']) => viewPipeline(tab), // #/pipeline[/lines|/health]: every ticket on the delivery pipeline (plan 037)
  'playbook-runs': ([playbook]) => viewPipelines(playbook), // #/playbook-runs[/<playbook>]: every playbook run, did it succeed (Playbooks' Runs tab)
  runs: ([playbook]) => viewRuns(playbook), // #/runs, #/runs/<playbook>: what each playbook costs and where
  crons: () => viewCrons(), // #/crons: each project's scheduled jobs (plan 021)
  insights: ([tab = '', project = '']) => (tab === 'tokens' ? viewTokens() : viewAnalytics(tab === 'overview' ? '' : tab, project && id(project))), // #/insights[/overview|/projects|/sessions|/tasks|/eos[/<project>]|/tokens]
});

/** Where an old route lives now (plan 023 slice 7), or null: #/topics and #/work/topics → #/work, #/tokens → #/insights/tokens,
 *  #/analytics… → #/insights…. main.js replaces the address with it; route() renders it. */
export function redirectOf(hash) {
  const h = hash || '#/';
  if (h === '#/topics' || h.startsWith('#/topics/') || h === '#/work/topics') return '#/work';
  if (h === '#/tokens' || h.startsWith('#/tokens/')) return '#/insights/tokens';
  // Plan 041: the criteria are on the Overview; the Criteria tab is gone.
  if (h.startsWith('#/ac/')) return `#/t/${h.slice('#/ac/'.length)}`;
  if (h === '#/analytics' || h.startsWith('#/analytics/')) return `#/insights${h.slice('#/analytics'.length)}`;
  // Plan 037: the playbook runs are Playbooks' Runs tab; #/pipeline is the delivery pipeline.
  if (h === '#/pipelines' || h.startsWith('#/pipelines/')) return `#/playbook-runs${h.slice('#/pipelines'.length)}`;
  return byFolder(h);
}

/** An address by a project's id, from before (owner, 2026-11-09), as the one by its folder; null when it already is. */
function byFolder(h) {
  const parts = h.slice(2).split('/');
  const at = { p: 1, t: 1, tl: 1, pr: 1, ch: 1, c: 1, r: 1, insights: 2 }[parts[0]];
  if (!at || parts[at] === undefined) return null;
  const seg = decodeURIComponent(parts[at]);
  const now = parts[0] === 'r' ? runAddr(seg, projSlug) : projSlug(seg);
  return now === seg ? null : `#/${[...parts.slice(0, at), encodeURIComponent(now), ...parts.slice(at + 1)].join('/')}`;
}

/** The markup of the view a hash names, under the tabs of its section (plan 044 slice 3, views/rail.js sectionTabs). */
export async function route(hash) {
  const h = redirectOf(hash) ?? hash ?? '#/';
  const [head, ...rest] = h.slice(2).split('/').map(decodeURIComponent);
  const view = (await ROUTES[head]?.(rest)) || viewNow();
  const tabs = sectionTabs(h);
  return tabs ? html`${tabs}${view}` : view;
}
