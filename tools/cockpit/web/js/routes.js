// Routes: the first segment of the page's hash → its view; anything else is Now. A new view is one entry here and a
// link in views/rail.js. A view returns markup (or a promise of it) and touches no DOM.
import { table } from '../../shared/vocab.mjs';
import { viewAlerts } from './views/alerts.js';
import { viewAnalytics } from './views/analytics.js';
import { viewCost } from './views/cost.js';
import { viewCrons } from './views/crons.js';
import { viewNew } from './views/new.js';
import { viewNow } from './views/now.js';
import { viewProject } from './views/project.js';
import { viewRuns } from './views/runs.js';
import { viewSession } from './views/session.js';
import { viewFocus } from './views/focus.js';
import { viewTicket } from './views/ticket.js';
import { viewTokens } from './views/tokens.js';
import { viewTopics } from './views/topics.js';
import { viewWork } from './views/work.js';

export const ROUTES = table({
  p: ([id]) => id && viewProject(id), // #/p/<project>
  t: ([project, ...subject]) => project && viewTicket(project, subject.join('/')), // #/t/<project>/<subject>
  c: ([project, ...subject]) => project && viewCost(project, subject.join('/')), // #/c/<project>/<subject>: its cost and effort
  r: (rest) => { const [project, subject] = rest.join('/').split('/'); return project && viewTicket(project, subject, rest.join('/')); }, // #/r/<run id>
  s: ([id]) => id && viewSession(id), // #/s/<session>
  new: () => viewNew(), // #/new: a new session in VS Code (plan 025)
  runs: ([playbook]) => viewRuns(playbook), // #/runs, #/runs/<playbook>: every playbook run (plan 026 slice 5)
  focus: () => viewFocus(), // #/focus: one pending item at a time (plan 026 slice 3)
  compact: () => viewNow({ compact: true }), // #/compact: Now as a narrow side panel (plan 016)
  // Plan 023 slice 7 (D6): Topics is a view of Work, Tokens a tab of Insights (Analytics); the old routes redirect.
  work: ([sub]) => (sub === 'topics' ? viewTopics() : viewWork()), // #/work, #/work/topics: active now, on standby, resolved
  alerts: () => viewAlerts(),
  crons: () => viewCrons(), // #/crons: each project's scheduled jobs (plan 021)
  insights: ([tab = '', project = '']) => (tab === 'tokens' ? viewTokens() : viewAnalytics(tab === 'overview' ? '' : tab, project)), // #/insights[/overview|/projects|/sessions|/tasks|/eos[/<project>]|/tokens]
});

/** Where an old route lives now (plan 023 slice 7), or null: #/topics → #/work/topics, #/tokens → #/insights/tokens,
 *  #/analytics… → #/insights…. main.js replaces the address with it; route() renders it. */
export function redirectOf(hash) {
  const h = hash || '#/';
  if (h === '#/topics' || h.startsWith('#/topics/')) return '#/work/topics';
  if (h === '#/tokens' || h.startsWith('#/tokens/')) return '#/insights/tokens';
  if (h === '#/analytics' || h.startsWith('#/analytics/')) return `#/insights${h.slice('#/analytics'.length)}`;
  return null;
}

/** The markup of the view a hash names. */
export async function route(hash) {
  const [head, ...rest] = (redirectOf(hash) ?? hash ?? '#/').slice(2).split('/').map(decodeURIComponent);
  return (await ROUTES[head]?.(rest)) || viewNow();
}
