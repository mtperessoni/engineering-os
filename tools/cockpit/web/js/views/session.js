// A session: what it expects, what it did, activity, tokens, subagents, checks and commits.
import { cut, dur, pct, plural, tok } from '../../../shared/format.mjs';
import { detail, lastMessage } from '../api.js';
import { ring, spark, splitBar } from '../charts/bars.js';
import { clock } from '../clock.js';
import { projName, sesLabel, sessionRun, sessionSays, sessionState, storyOf, subjectTitle, termName } from '../derive.js';
import { html } from '../html.js';
import { S, shown } from '../state.js';
import { driveJob } from '../ui/drive.js';
import { card, empty, href, link, openBtn, pageOf, pill, reveal, tech } from '../ui/parts.js';
import { remember, replyCard } from '../ui/reply.js';
import { askBlock, ranChips } from '../ui/session.js';
import { STORY_FROM, msChip } from '../ui/task.js';
import { decisionsOf } from '../../../shared/reply.mjs';
import { auditCard } from '../ui/usage.js';

export async function viewSession(id) {
  const lite = S.snap.sessions.find((x) => x.id === id);
  if (!lite) return empty('This session is not in the snapshot.');
  const x = { ...lite, ...((await detail('session', id)) ?? {}) };
  const row = S.snap.subjects.find((r) => r.project === x.project && r.subject === x.subject);
  const st = sessionState(x);
  remember(x, { decisions: decisionsOf(x, S.snap.runs) }); // plan 023 slice 6: a run's structured ask first
  const reply = await replyCard(x);
  const msg = x.live && (x.ask || x.last_text) ? await lastMessage(x.id, x.last) : null;
  const agPage = pageOf('agents', x.agents);
  const agents = x.agents.length ? html`<div class="table-wrap"><table><thead><tr><th>Subagent</th><th>Result</th><th class="num">Minutes</th><th class="num">Tokens</th></tr></thead><tbody>${agPage.items.map((a) => html`<tr><td><b>${a.type}</b><div class="sub">${a.desc ?? ''}${a.by ? tech(` · launched by ${a.by}`) : ''}</div></td><td>${pill(a.result)}</td><td class="num">${a.active_min ?? '—'}</td><td class="num">${a.tokens != null ? tok(a.tokens) : '—'}</td></tr>`)}</tbody></table></div>${agPage.pager}` : empty('No subagents.');
  const checks = x.checks ?? [];
  const red = checks.filter((c) => c.exit && c.exit !== 0).length;
  const ckPage = pageOf('checks', checks.slice().reverse());
  const checkList = html`${ckPage.pager}<div class="list">${
    ckPage.items.map((c) => html`<div class="row"><div class="main"><div class="title mono cmd">${c.cmd}</div><div class="meta"><span>${c.kind}</span><span class="sep">${clock(c.ts)}</span>${c.by ? html`<span class="sep">${c.by}</span>` : ''}</div></div><div class="side">${c.exit === 0 ? pill('ok', 'green') : c.exit == null ? pill('unknown', 'no exit code') : pill('fail', `red · exit ${c.exit}`)}</div></div>`)}</div>`;
  const runLinks = x.runs.length ? x.runs.map((r) => html`<a class="row" href="${
    href.run(r.run)}"><div class="main">${r.run}</div><span class="pill link-${r.link}">${r.link}</span></a>`) : empty('Not linked to a playbook run.');
  return html`
    <div><div class="crumbs">${link(href.project(x.project), projName(x.project))} / ${x.subject ? link(href.ticket(x.project, x.subject),
      subjectTitle(row ?? x)) : 'unfiled'} / session</div>
    <div class="hero"><div class="flex-1"><span class="kind">Session</span><h1>${sesLabel(x)}</h1><div class="status-text">${pill(st)}<span>${sessionSays(x)}</span></div>
      <div class="meta">${termName(x)} · ${clock(x.started)} → ${x.live ? 'still open' : (clock(x.ended ?? x.last))} · ${dur(x.active_min)} active · ${
        plural(x.owner_turns, 'message')} from you${tech(html` · <span class="mono">${x.id}</span>`)}</div>
      ${(() => { const on = sessionRun(x); return on ? html`<div class="meta">Works on ${link(href.run(on.run.id), on.text)}${on.link === 'probable'
        ? html` <span class="muted">(probable: same subject and time)</span>`
          : html` <span class="muted">(its tool calls wrote to this run)</span>`}</div>` : ''; })()}</div>
      <div class="actions">${ring(x.peak_context, x.context_window, 76)}${openBtn(x, { primary: true })}${x.live || driveJob(x.id) ? html`<a class="btn ghost" href="#/live/${encodeURIComponent(x.id)}" title="Follow its conversation as it is written">◍ Follow live</a>` : ''}<button class="btn ghost" data-copy="${
        html`claude --resume ${x.id}`}" title="Copy a command that resumes this session">Copy resume command</button></div></div></div>
    ${x.live && (x.ask || x.asking?.length || x.last_text) ? card(st === 'busy' ? 'What it said last' : 'What it expects from you', askBlock(x, msg)) : ''}
    ${reply}
    ${card('What this session did', html`${x.story ? html`<div class="tl-h fs-15">${x.story.headline}<span class="tl-src">${
      STORY_FROM[x.story.from] ?? ''}</span></div>${x.story.body ? html`<div class="tl-b">${x.story.body}</div>` : ''}` : html`<div class="say">${
        storyOf(x) || sessionSays(x)}</div>`}${(() => { const evs = (row?.milestones?.events ?? []).filter((e) => e.session === x.id); return evs.length
          ? html`<div class="tl-ms">${evs.map(msChip)}</div>` : ''; })()}${!x.live && x.last_text
            ? html`<blockquote class="tl-q"><span class="tl-ql">Its last message</span>${cut(x.last_text, 400)}</blockquote>` : ''}${x.areas?.length
              ? html`<div class="meta mt-8"><span>Edited in ${x.areas.map((a) => `${a.path} (${a.edits})`).join(', ')}</span></div>` : ''}${
                x.relation === 'mentioned' ? html`<p class="muted m-0 mt-8 fs-12-5">Filed under ${x.subject}, but it only mentioned that ticket: ${
                  x.relation_why ?? ''}.</p>` : ''}<div class="fold">${reveal(`ran-${x.id}`, 'skills, subagents and checks')}${shown(`ran-${x.id}`)
                    ? ranChips(x.ran) : ''}</div>`)}
    ${x.live && x.activity ? card('Activity', html`<div class="activity"><div class="doing ${st === 'idle' ? 'wait' : ''} wide">${st === 'busy'
      ? html`<span class="spin"></span>` : '⏸'}<span>${sessionSays(x)}</span></div>${spark(x.activity.buckets)}</div>`) : ''}
    ${card('Tokens', html`<div class="facts mb-14"><div class="fact"><b>${tok(x.tokens_new)}</b>new work</div><div class="fact"><b>${
      tok(x.tokens_by?.cache_read)}</b>context re-read</div><div class="fact"><b>${tok(x.tokens_total)}</b>total recorded</div><div class="fact"><b>${
        pct(x.tokens_agents, x.tokens_total)} %</b>by subagents</div></div>${splitBar(x.tokens_by)}${x.tokens_by?.source === 'transcript'
          ? tech(html`<p class="muted m-0 mt-10 fs-12">Split read from the transcript: this session's digest was written before the split existed.</p>`) : ''}`)}
    ${auditCard(x)}
    <div class="grid g-2">
      ${card('Subagents', agents, { flush: true, hint: plural(x.agents.length, 'subagent') })}
      <div class="grid">${card('Playbook runs', html`<div class="list">${runLinks}</div>`, { flush: true })}${card('Checks and commits',
        html`<div class="facts pb-10"><div class="fact"><b>${
          checks.length - red}</b>green checks</div><div class="fact"><b>${red}</b>red checks</div><div class="fact"><b>${
            x.commits.length}</b>commits</div><div class="fact"><b>${x.edits}</b>file edits</div></div>${checks.length ? html`${shown('checks') ? checkList
              : ''}${reveal('checks', `${checks.length} check commands`)}` : ''}${x.commits.length || x.pr_titles?.length ? html`<div class="list mt-10">${
                x.commits.map((c) => html`<div class="row"><div class="main">${c.subject ? html`<div class="title ws-normal">${c.subject}</div>`
                  : ''}<div class="meta">${tech(html`<span class="mono">${c.sha}</span>`)}<span>${c.branch ?? ''}</span></div></div><div class="side">${clock(c.ts)}</div></div>`)}${(x.pr_titles ?? []).map((t) => html`<div class="row"><div class="main"><div class="title ws-normal">⇪ PR: ${t}</div></div></div>`)}</div>` : ''}`)}</div>
    </div>
    <div class="tech">${card('Technical details', html`<dl class="kv"><dt>Folder</dt><dd class="mono">${x.cwd ?? '—'}</dd><dt>Models</dt><dd class="mono">${
      x.models.join(', ') || '—'}</dd><dt>Branches</dt><dd class="mono">${x.branches.join(', ') || '—'}</dd><dt>Subject from</dt><dd>${
        x.subject_from ?? '—'}</dd><dt>Flags</dt><dd>${x.flags.map((f) => f.replaceAll('_', ' ')).join(', ') || 'none'}</dd><dt>Tool errors</dt><dd>${
          Object.entries(x.tool_errors ?? {}).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}</dd><dt>Turns</dt><dd>${x.turns} turns · ${x.tool_calls} tool calls · ${x.compactions} compactions · ${x.interrupts} interrupts · ${x.denials} denials</dd></dl>`)}</div>`;
}
