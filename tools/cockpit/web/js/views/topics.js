// Topics (owner request, 2026-11-08): what moved in the last days, sorted for operating: active now, on standby
// (quiet for a while, often after many sessions), and what the owner resolved. The buckets are shared/topics.mjs.
import { plural } from '../../../shared/format.mjs';
import { ago } from '../clock.js';
import { limitsOf } from '../../../shared/topics.mjs';
import { projName, topicBuckets } from '../derive.js';
import { html } from '../html.js';
import { S, shown } from '../state.js';
import { card, empty, href, kindChip, link, pageOf, reveal } from '../ui/parts.js';
import { lightPill, resolveButton, topicTitle } from '../ui/orchestrate.js';
import { holderPill, stageStepper } from '../ui/stage.js';
import { workTabs } from '../ui/work.js';

/** One topic: kind, title, project, what it needs, its stage, its numbers and when it last moved, Resolve/Reopen. */
function topicRow(t, { resolved = false } = {}) {
  const title = topicTitle(t);
  const nums = [plural(t.sessions, 'session'), t.open ? `${t.open} open` : '', t.runs ? plural(t.runs, 'run') : ''].filter(Boolean).join(' · ');
  return html`<div class="topic-row${t.many ? ' many' : ''}">
    <div class="topic-main">
      <div class="topic-head">${kindChip(t.kind ?? 'ticket')}<span class="topic-title">${t.subject ? link(href.ticket(t.project, t.subject), title) : link(href.project(t.project), title)}</span>
        <span class="count">${projName(t.project)}</span></div>
      <div class="meta"><span>${resolved ? `resolved ${ago(t.resolvedAt)}` : `last moved ${ago(t.last)}`}</span><span class="sep">${nums}</span>${t.many && !resolved
        ? html`<span class="sep"><b>many sessions</b></span>` : ''}</div>
    </div>
    <div class="topic-side">${resolved ? '' : lightPill(t.light)}${t.stage ? html`<span class="ogroup-stage">${stageStepper(t.stage, { mini: true })}${holderPill(t.stage)}</span>` : ''}
      ${resolveButton(t.key, resolved)}</div>
  </div>`;
}

/** A bucket: its title and hint, then its topics, ten at a time. */
function bucket(id, title, hint, list, empt, opts) {
  const p = pageOf(`topics-${id}`, list, 10);
  return html`<div class="section-title" id="${id}"><h2>${title}</h2><span class="count">${list.length}</span><span class="hint">${hint}</span></div>
    ${card('', list.length ? html`<div class="topic-list">${p.items.map((t) => topicRow(t, opts))}</div>${p.pager}` : empty(empt), { flush: true, cls: 'no-head' })}`;
}

export function viewTopics() {
  const L = limitsOf(S.snap);
  const t = topicBuckets();
  return html`
    <div class="page-head"><div><h1>Topics</h1><div class="sub">What moved in the last ${L.topicWindowDays} days, sorted for operating. Resolve a topic you are done with:
      it leaves Now and the boards under "Recent only" until a session works on it again.</div>
      <div class="summary-line mt-6"><span><b>${t.active.length}</b> active now</span><span><b>${t.standby.length}</b> on standby</span><span><b>${
        t.resolved.length}</b> resolved</span>${t.older ? html`<span class="muted">${plural(t.older, 'quiet topic')} with few sessions not shown</span>` : ''}</div></div></div>
    ${workTabs('topics')}
    ${bucket('active', 'Active now', `at work, asking you, or moved in the last ${L.activeHours} h`, t.active, 'Nothing is moving right now.')}
    ${bucket('standby', 'On standby', `quiet for ${L.activeHours} h or more: moved in the last ${L.recentHours} h, or ${L.standbyMinSessions}+ sessions this week`, t.standby,
      'Nothing waits on standby.')}
    ${t.resolved.length ? html`<div>${reveal('topics-resolved', `${plural(t.resolved.length, 'topic')} you resolved`)}</div>${shown('topics-resolved')
      ? bucket('resolved', 'Resolved', 'hidden from the recent views until a session works on them again', t.resolved, '', { resolved: true }) : ''}` : ''}`;
}
