// A session: what it expects, what it did, activity, tokens, subagents, checks and commits.
import { cut, dur, pct, plural, tok } from '../../../shared/format.mjs';
import { detail } from '../api.js';
import { ring, spark, splitBar } from '../charts/bars.js';
import { clock } from '../clock.js';
import { projName, sesName, sessionRun, sessionSays, sessionState, storyOf, subjectTitle, termName } from '../derive.js';
import { esc } from '../html.js';
import { S, shown } from '../state.js';
import { card, empty, href, link, openBtn, pageOf, pill, reveal, tech } from '../ui/parts.js';
import { askBlock, ranChips } from '../ui/session.js';
import { STORY_FROM, msChip } from '../ui/task.js';

export async function viewSession(id) {
  const lite = S.snap.sessions.find((x) => x.id === id);
  if (!lite) return empty('This session is not in the snapshot.');
  const x = { ...lite, ...((await detail('session', id)) ?? {}) };
  const row = S.snap.subjects.find((r) => r.project === x.project && r.subject === x.subject);
  const st = sessionState(x);
  const agPage = pageOf('agents', x.agents);
  const agents = x.agents.length ? `<div class="table-wrap"><table><thead><tr><th>Subagent</th><th>Result</th><th class="num">Minutes</th><th class="num">Tokens</th></tr></thead><tbody>${agPage.items.map((a) => `<tr><td><b>${esc(a.type)}</b><div class="sub">${esc(a.desc ?? '')}${a.by ? tech(` · launched by ${esc(a.by)}`) : ''}</div></td><td>${pill(a.result)}</td><td class="num">${esc(a.active_min ?? '—')}</td><td class="num">${esc(a.tokens != null ? tok(a.tokens) : '—')}</td></tr>`).join('')}</tbody></table></div>${agPage.pager}` : empty('No subagents.');
  const checks = x.checks ?? [];
  const red = checks.filter((c) => c.exit && c.exit !== 0).length;
  const ckPage = pageOf('checks', checks.slice().reverse());
  const checkList = `${ckPage.pager}<div class="list">${ckPage.items.map((c) => `<div class="row"><div class="main"><div class="title mono" style="white-space:normal;font-weight:400">${esc(c.cmd)}</div><div class="meta"><span>${esc(c.kind)}</span><span class="sep">${esc(clock(c.ts))}</span>${c.by ? `<span class="sep">${esc(c.by)}</span>` : ''}</div></div><div class="side">${c.exit === 0 ? pill('ok', 'green') : c.exit == null ? pill('unknown', 'no exit code') : pill('fail', `red · exit ${c.exit}`)}</div></div>`).join('')}</div>`;
  const runLinks = x.runs.length ? x.runs.map((r) => `<a class="row" href="${esc(href.run(r.run))}"><div class="main">${esc(r.run)}</div><span class="pill link-${r.link}">${esc(r.link)}</span></a>`).join('') : empty('Not linked to a playbook run.');
  return `
    <div><div class="crumbs">${link(href.project(x.project), projName(x.project))} / ${x.subject ? link(href.ticket(x.project, x.subject), subjectTitle(row ?? x)) : 'unfiled'} / session</div>
    <div class="hero"><div style="flex:1;min-width:0"><span class="kind">Session</span><h1>${esc(sesName(x))}</h1><div class="status-text">${pill(st)}<span>${esc(sessionSays(x))}</span></div>
      <div class="meta">${esc(termName(x))} · ${esc(clock(x.started))} → ${x.live ? 'still open' : esc(clock(x.ended ?? x.last))} · ${esc(dur(x.active_min))} active · ${esc(plural(x.owner_turns, 'message'))} from you${tech(` · <span class="mono">${esc(x.id)}</span>`)}</div>
      ${(() => { const on = sessionRun(x); return on ? `<div class="meta">Works on ${link(href.run(on.run.id), on.text)}${on.link === 'probable' ? ' <span class="muted">(probable: same subject and time)</span>' : ' <span class="muted">(its tool calls wrote to this run)</span>'}</div>` : ''; })()}</div>
      <div class="actions">${ring(x.peak_context, x.context_window, 76)}${openBtn(x)}<button class="chip" data-copy="${esc(`claude --resume ${x.id}`)}" title="Copy a command that resumes this session">Copy resume command</button></div></div></div>
    ${x.live && (x.ask || x.asking?.length || x.last_text) ? card(st === 'busy' ? 'What it said last' : 'What it expects from you', askBlock(x)) : ''}
    ${card('What this session did', `${x.story ? `<div class="tl-h" style="font-size:15px">${esc(x.story.headline)}<span class="tl-src">${esc(STORY_FROM[x.story.from] ?? '')}</span></div>${x.story.body ? `<div class="tl-b">${esc(x.story.body)}</div>` : ''}` : `<div class="say">${esc(storyOf(x) || sessionSays(x))}</div>`}${(() => { const evs = (row?.milestones?.events ?? []).filter((e) => e.session === x.id); return evs.length ? `<div class="tl-ms">${evs.map(msChip).join('')}</div>` : ''; })()}${!x.live && x.last_text ? `<blockquote class="tl-q"><span class="tl-ql">Its last message</span>${esc(cut(x.last_text, 400))}</blockquote>` : ''}${x.areas?.length ? `<div class="meta" style="margin-top:8px"><span>Edited in ${esc(x.areas.map((a) => `${a.path} (${a.edits})`).join(', '))}</span></div>` : ''}${x.relation === 'mentioned' ? `<p class="muted" style="margin:8px 0 0;font-size:12.5px">Filed under ${esc(x.subject)}, but it only mentioned that ticket: ${esc(x.relation_why ?? '')}.</p>` : ''}<div class="fold">${reveal(`ran-${x.id}`, 'skills, subagents and checks')}${shown(`ran-${x.id}`) ? ranChips(x.ran) : ''}</div>`)}
    ${x.live && x.activity ? card('Activity', `<div style="display:flex;gap:24px;align-items:flex-end;flex-wrap:wrap"><div class="doing ${st === 'idle' ? 'wait' : ''}" style="flex:1;min-width:240px">${st === 'busy' ? '<span class="spin"></span>' : '⏸'}<span>${esc(sessionSays(x))}</span></div>${spark(x.activity.buckets)}</div>`) : ''}
    ${card('Tokens', `<div class="facts" style="margin-bottom:14px"><div class="fact"><b>${esc(tok(x.tokens_new))}</b>new work</div><div class="fact"><b>${esc(tok(x.tokens_by?.cache_read))}</b>context re-read</div><div class="fact"><b>${esc(tok(x.tokens_total))}</b>total recorded</div><div class="fact"><b>${pct(x.tokens_agents, x.tokens_total)} %</b>by subagents</div></div>${splitBar(x.tokens_by)}${x.tokens_by?.source === 'transcript' ? tech('<p class="muted" style="margin:10px 0 0;font-size:12px">Split read from the transcript: this session\'s digest was written before the split existed.</p>') : ''}`)}
    <div class="grid g-2">
      ${card('Subagents', agents, { flush: true, hint: plural(x.agents.length, 'subagent') })}
      <div class="grid">${card('Playbook runs', `<div class="list">${runLinks}</div>`, { flush: true })}${card('Checks and commits', `<div class="facts" style="padding:0 0 10px"><div class="fact"><b>${checks.length - red}</b>green checks</div><div class="fact"><b>${red}</b>red checks</div><div class="fact"><b>${x.commits.length}</b>commits</div><div class="fact"><b>${x.edits}</b>file edits</div></div>${checks.length ? `${shown('checks') ? checkList : ''}${reveal('checks', `${checks.length} check commands`)}` : ''}${x.commits.length || x.pr_titles?.length ? `<div class="list" style="margin-top:10px">${x.commits.map((c) => `<div class="row"><div class="main">${c.subject ? `<div class="title" style="white-space:normal">${esc(c.subject)}</div>` : ''}<div class="meta">${tech(`<span class="mono">${esc(c.sha)}</span>`)}<span>${esc(c.branch ?? '')}</span></div></div><div class="side">${esc(clock(c.ts))}</div></div>`).join('')}${(x.pr_titles ?? []).map((t) => `<div class="row"><div class="main"><div class="title" style="white-space:normal">⇪ PR: ${esc(t)}</div></div></div>`).join('')}</div>` : ''}`)}</div>
    </div>
    <div class="tech">${card('Technical details', `<dl class="kv"><dt>Folder</dt><dd class="mono">${esc(x.cwd ?? '—')}</dd><dt>Models</dt><dd class="mono">${esc(x.models.join(', ') || '—')}</dd><dt>Branches</dt><dd class="mono">${esc(x.branches.join(', ') || '—')}</dd><dt>Subject from</dt><dd>${esc(x.subject_from ?? '—')}</dd><dt>Flags</dt><dd>${esc(x.flags.map((f) => f.replaceAll('_', ' ')).join(', ') || 'none')}</dd><dt>Tool errors</dt><dd>${esc(Object.entries(x.tool_errors ?? {}).map(([k, v]) => `${k} ${v}`).join(', ') || 'none')}</dd><dt>Turns</dt><dd>${x.turns} turns · ${x.tool_calls} tool calls · ${x.compactions} compactions · ${x.interrupts} interrupts · ${x.denials} denials</dd></dl>`)}</div>`;
}
