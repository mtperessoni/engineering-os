// Routes: the first segment of the page's hash → its view; anything else is Now. A new view is one entry here and a
// link in views/rail.js. A view returns markup (or a promise of it) and touches no DOM.
import { table } from '../../shared/vocab.mjs';
import { viewAlerts } from './views/alerts.js';
import { viewAnalytics } from './views/analytics.js';
import { viewCost } from './views/cost.js';
import { viewCrons } from './views/crons.js';
import { viewNow } from './views/now.js';
import { viewProject } from './views/project.js';
import { viewSession } from './views/session.js';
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
  compact: () => viewNow({ compact: true }), // #/compact: Now as a narrow side panel (plan 016)
  work: () => viewWork(),
  topics: () => viewTopics(), // #/topics: active now, on standby, resolved (owner request, 2026-11-08)
  alerts: () => viewAlerts(),
  tokens: () => viewTokens(),
  crons: () => viewCrons(), // #/crons: each project's scheduled jobs (plan 021)
  analytics: ([tab = '', project = '']) => viewAnalytics(tab === 'overview' ? '' : tab, project), // #/analytics[/overview|/projects|/sessions|/tasks|/eos[/<project>]]
});

/** The markup of the view a hash names. */
export async function route(hash) {
  const [head, ...rest] = (hash || '#/').slice(2).split('/').map(decodeURIComponent);
  return (await ROUTES[head]?.(rest)) || viewNow();
}
