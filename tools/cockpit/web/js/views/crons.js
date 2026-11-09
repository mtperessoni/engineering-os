// Crons (plan 021): each project's scheduled jobs, their next start, and what the latest start did with every PR.
import { CRON_OUTCOME, CRON_REASON } from '../../../shared/vocab.mjs';
import { cronJobs } from '../api.js';
import { ago, clock } from '../clock.js';
import { html } from '../html.js';
import { card, href, link, pill } from '../ui/parts.js';

const usd = (n) => `$${(Number(n) || 0).toFixed(2)}`;
// A job that stopped on a blocker ends its session with it (R-ASK-01), so the last line is what the owner needs.
const lastLine = (s) => String(s).trim().split(/\r?\n/).filter((l) => l.trim()).pop()?.slice(0, 200) ?? '';
const outcome = (o) => { const [st, words] = CRON_OUTCOME[o] ?? ['unknown', o ?? 'unknown']; return pill(st, words); };

function lastRun(r) {
  if (!r) return html`<div class="sub">No start yet.</div>`;
  const prs = r.prs ?? [];
  const items = new Map((r.items ?? []).map((i) => [i.id, i]));
  const row = (p) => {
    const i = items.get(p.id);
    const side = i ? html`${i.session ? link(href.session(i.session), 'session') : ''} ${usd(i.cost)}${i.timedOut ? ' · timed out' : ''}${
      i.breach === true ? ' · posted in draft mode' : i.breach === 'unknown' ? ' · draft check failed' : ''}${i.denials?.length ? ` · ${i.denials.length} denied` : ''}${
      i.drafts?.length ? ` · drafts in .claude/crons/${i.drafts[0].split(/[\\/]/).slice(0, -1).join('/')}` : ''}${i.error ? ` · ${i.error}` : i.final ? ` · ${lastLine(i.final)}` : ''}` : '';
    return html`<div class="row"><div class="main"><div class="title">#${p.id} ${p.title ?? ''}</div><div class="meta"><span>${
      CRON_REASON[p.reason] ?? p.reason}</span></div></div><div class="side">${side}</div></div>`;
  };
  return html`<div class="meta"><span>${outcome(r.outcome)}</span><span class="sep">${ago(r.started)}</span>${
    r.reason ? html`<span class="sep">${r.reason}</span>` : ''}</div>
    ${prs.length ? html`<div class="list">${prs.map(row)}</div>` : html`<div class="sub">No open PR.</div>`}`;
}

function jobCard(j) {
  const s = j.schedule;
  const when = s ? `every ${s.every}, ${s.from} to ${s.to}, ${s.days}` : 'no schedule';
  const recent = j.runs.slice(1).map((r) => html`<span class="chip" title="${r.started}">${CRON_OUTCOME[r.outcome]?.[1] ?? r.outcome} · ${ago(r.started)}${
    r.reviewed ? ` · ${r.reviewed} reviewed, ${usd(r.cost)}` : ''}</span>`);
  const body = html`<div class="sub">${when} · ${j.publishes ? 'posts its comments' : 'draft only, posts nothing'}${j.check ? ` · ${j.check}` : ''} · runs in ${j.cwd ?? '?'}</div>
    ${j.error ? html`<div class="sub">${j.error}</div>` : lastRun(j.last)}
    ${recent.length ? html`<div class="filters">${recent}</div>` : ''}`;
  const state = { Ready: 'on', Running: 'running now', Disabled: 'paused', Queued: 'queued' }[j.status] ?? j.status;
  return card(`${j.project} · ${j.job}`, body, { hint: `${state}${j.next ? ` · next ${clock(j.next)}` : ''}` });
}

export async function viewCrons({ read = cronJobs } = {}) {
  const data = await read();
  const head = html`<div class="page-head"><div><h1>Crons</h1><div class="sub">Scheduled jobs of each project, read from the Task Scheduler and the job's own folder. Add, pause or remove one with /cron in a session of that project.</div></div></div>`;
  if (data?.error) return html`${head}${card('Scheduled jobs', html`<div class="sub">${data.error}</div>`)}`;
  const jobs = data?.jobs ?? [];
  if (!jobs.length) return html`${head}${card('Scheduled jobs', html`<div class="sub">No scheduled job yet. In a session of the project, run /cron add.</div>`)}`;
  return html`${head}${jobs.map(jobCard)}`;
}
