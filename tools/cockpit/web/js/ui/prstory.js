// All that happened on a ticket's pull requests: a lane per source on one time axis, long pauses squeezed, and the same
// events as a list, newest first. Pure markup over shared/pr-story.mjs.
import { flowAxis } from '../../../shared/flow.mjs';
import { dur, plural } from '../../../shared/format.mjs';
import { prStory } from '../../../shared/pr-story.mjs';
import { PR_WORDS } from '../../../shared/vocab.mjs';
import { staleRunIds } from '../derive.js';
import { html } from '../html.js';
import { card, href, pageOf } from './parts.js';
import { safeUrl } from './stage.js';
import { whenOf } from './task.js';

const ICON = { opened: '○', merged: '✓', closed: '✕', approved: '✓', changes_requested: '!', comment: '…', reviewed: '◎', push: '↑', commit: '•', run: '▶', review: '◈', action: '↗', note: '✎' };
const LANES = [['Code host', (e) => e.lane === 'host'], ['Commits', (e) => e.kind === 'commit'], ['Runs', (e) => e.kind === 'run'], ['Reviews and notes', (e) => e.lane === 'agents' && e.kind !== 'run']];
const pct = (v) => `${v.toFixed(2)}%`;
const AXIS = { gapMin: 180, gapPct: 2, gapsMaxPct: 24, minSpanMin: 10 };
const iso = (t) => new Date(t).toISOString();
const LABEL_FROM = 11; // a run this wide, in % of the axis, can hold its name
const RUN_ROW = 20; // the height of a run's row, as in css/overview.css

const tipOf = (e) => [e.text, e.by ? `by ${e.by}` : '', whenOf(iso(e.t)), e.sha ? String(e.sha).slice(0, 9) : ''].filter(Boolean).join('\n');

function mark(e, axis) {
  return html`<span class="prs-m ${e.kind} ${e.tone}" style="left:${pct(axis.x(e.t))}" data-tip="${tipOf(e)}" aria-hidden="true">${e.kind === 'commit' ? '' : ICON[e.kind] ?? '•'}</span>`;
}

/** Runs that overlap take a row each. */
function runBars(list, axis) {
  const placed = [];
  const bars = list.map((e) => {
    const a = axis.x(e.t), b = Math.max(axis.x(e.to ?? e.t), a + 0.8);
    let n = 0;
    while (placed.some((p) => p.n === n && a < p.b && b > p.a)) n += 1;
    placed.push({ n, a, b });
    return { e, a, b, n };
  });
  const rows = Math.max(...bars.map((x) => x.n)) + 1;
  return html`<div class="prs-track runs" style="height:${rows * RUN_ROW}px">${bars.map(({ e, a, b, n }) => html`<button class="prs-run ${e.tone}" data-jump="run-${e.run}" style="left:${pct(a)};width:${pct(b - a)};top:${n * RUN_ROW}px" data-tip="${tipOf(e)}" aria-label="${e.text}">${b - a >= LABEL_FROM ? e.text : ''}</button>`)}</div>`;
}

function chart(story) {
  const axis = flowAxis(story.events.map((e) => ({ from: e.t, to: e.to ?? e.t })), AXIS);
  let last = -100;
  const ticks = axis.blocks.filter((b) => { if (b.at - last < 18 || b.at > 70) return false; last = b.at; return true; });
  const end = Math.max(...story.events.map((e) => e.to ?? e.t));
  const lanes = LANES.map(([name, holds]) => {
    const list = story.events.filter(holds);
    if (!list.length) return '';
    return html`<div class="prs-lane"><div class="prs-name">${name}</div>${name === 'Runs' ? runBars(list, axis) : html`<div class="prs-track">${list.map((e) => mark(e, axis))}</div>`}</div>`;
  });
  return html`<div class="prs-chart" role="img" aria-label="${plural(story.events.length, 'event')} on this pull request, over time">
    <div class="prs-lane prs-head"><div class="prs-name"></div><div class="prs-axis">${ticks.map((b) => html`<span style="left:${pct(b.at)}">${whenOf(iso(b.from))}</span>`)}<span class="end">${whenOf(iso(end))}</span></div></div>
    <div class="prs-body">${lanes}<div class="prs-gaps">${axis.gaps.map((g) => html`<span class="flow-gap" style="left:${pct(g.at)};width:${pct(g.width)}" data-tip="${dur(Math.round(g.minutes))} with nothing happening\nsqueezed, so the events stay readable"></span>`)}</div></div></div>`;
}

const LINK = (e) => (e.run ? html`<button class="prs-go" data-jump="run-${e.run}">${e.text}</button>` : e.session ? html`<a href="${href.session(e.session)}">${e.text}</a>` : html`<span>${e.text}</span>`);

function feed(story, key) {
  const { items, pager } = pageOf(`prs-${key}`, [...story.events].reverse(), 6);
  return html`<ol class="prs-feed">${items.map((e) => html`<li class="prs-e ${e.tone}"><span class="prs-dot" aria-hidden="true">${ICON[e.kind] ?? '•'}</span><span class="prs-w">${whenOf(iso(e.t))}</span><span class="prs-t">${LINK(e)}${e.by ? html` <span class="muted">by ${e.by}</span>` : ''}</span></li>`)}</ol>${pager}`;
}

const pillOf = (k) => { const [c, w] = PR_WORDS[k] ?? ['', k]; return html`<span class="pill ${c}">${w}</span>`; };

function onePr(pr, story) {
  const url = safeUrl(pr.url);
  const live = pr.state === 'open' || pr.state === 'draft';
  const c = story.counts;
  const facts = [c.commits ? plural(c.commits, 'commit') : '', c.pushes ? plural(c.pushes, 'push', 'pushes') : '', c.comments ? plural(c.comments, 'comment') : '', c.runs ? plural(c.runs, 'run') : '', c.reviews ? plural(c.reviews, 'review round') : ''].filter(Boolean);
  const num = html`#${pr.number}`;
  return html`<article class="prs">
    <div class="prs-title"><b>${url ? html`<a href="${url}" target="_blank" rel="noopener noreferrer">${num}</a>` : num}</b><span class="prs-name-t">${pr.title ?? ''}</span><span class="prs-pills">${pillOf(pr.state)}${live && pr.ci !== 'none' ? pillOf(pr.ci) : ''}${live && pr.review !== 'none' ? pillOf(pr.review) : ''}</span></div>
    ${facts.length ? html`<div class="prs-facts">${facts.map((f) => html`<span>${f}</span>`)}</div>` : ''}
    ${chart(story)}
    ${story.hostHistory ? '' : html`<p class="hint">The code host's pushes, reviews and comments arrive with the next PR sync.${live && pr.review !== 'none' ? ` Its review now: ${PR_WORDS[pr.review]?.[1] ?? pr.review}.` : ''}</p>`}
    ${feed(story, `${pr.repo}-${pr.number}`)}
  </article>`;
}

/** The card; nothing for a ticket with no pull request. The newest open one first. */
export function prStoryCard(row, { runs, sessions, notes }) {
  const prs = (row.remote?.prs ?? []).filter((p) => p.created).sort((a, b) => Number(b.state === 'open' || b.state === 'draft') - Number(a.state === 'open' || a.state === 'draft') || String(b.created).localeCompare(String(a.created)));
  if (!prs.length) return '';
  const staleRuns = staleRunIds();
  const stories = prs.map((pr) => onePr(pr, prStory({ pr, runs, sessions, notes, sharedRuns: prs.length === 1, staleRuns })));
  return card(prs.length === 1 ? 'What happened on the pull request' : 'What happened on its pull requests', stories, { cls: 'prs-card' });
}
