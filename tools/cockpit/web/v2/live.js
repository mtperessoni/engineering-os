// @ts-check
// Plan 063 S2: the live panel of a running agent. Its conversation comes from Claude's own transcript (/api/live, the
// v1 Live tab's reader): the owner's messages, Claude's text, each tool call (a skill, a file read, a command) and its
// result. While the cockpit drives the session, the owner can answer, interrupt, stop, or take it over in VS Code.
// Pure; main.js polls and owns the DOM.
import { html } from '../js/html.js';
import { dur, usd } from '../../shared/format.mjs';
import { minutesBetween } from '../../shared/time.mjs';
import { playbookLabel } from './play.js';

const STATE = { working: 'Working', idle: 'Waiting for you', handing: 'Handing to VS Code', vscode: 'In VS Code', ended: 'Ended', failed: 'Failed', stopped: 'Stopped' };

/** A slash command as the owner typed it: the CLI records its expansion (<command-name>, <command-args>). */
export function commandText(text) {
  const t = String(text ?? '');
  const name = /<command-name>([\s\S]*?)<\/command-name>/.exec(t)?.[1]?.trim();
  if (!name) return t;
  const args = /<command-args>([\s\S]*?)<\/command-args>/.exec(t)?.[1]?.trim() ?? '';
  return args ? `${name} ${args}` : name;
}

/** What the owner sent from this panel that the transcript does not show yet: a message sent during a turn reaches the
 *  session (the drive's own steps say so) but the transcript records it in another form, or only at the next turn. */
export const unseen = (items, sent) => sent.filter((s) => !items.some((i) => i.kind === 'you' && commandText(i.text).trim() === s.text.trim()));

/** The conversation's items, oldest first; then the owner's messages it does not show yet. */
export function liveItemsHtml(items, sent = []) {
  const echo = unseen(items, sent).map((s) => html`<li class="v2-li v2-li-you v2-li-sent"><span class="v2-li-who">You · sent</span><p>${s.text}</p></li>`);
  if (!items.length && !echo.length) return html`<li class="v2-li v2-muted">Nothing yet: the session is starting.</li>`;
  return [...liveItemsOf(items), ...echo];
}

function liveItemsOf(items) {
  return items.map((i) => {
    if (i.kind === 'you') return html`<li class="v2-li v2-li-you"><span class="v2-li-who">You</span><p>${commandText(i.text)}</p></li>`;
    if (i.kind === 'text') return html`<li class="v2-li v2-li-text"><span class="v2-li-who">Claude</span><p>${i.text}</p></li>`;
    if (i.kind === 'tool') return html`<li class="v2-li v2-li-tool"><span class="v2-li-tool-name">${i.name}</span> <span class="v2-li-sum">${i.summary ?? ''}</span></li>`;
    if (i.kind === 'result') return html`<li class="v2-li v2-li-result ${i.ok ? 'v2-li-ok' : 'v2-li-bad'}"><span aria-hidden="true">${i.ok ? '✓' : '✗'}</span> <span class="v2-li-sum">${i.text ?? ''}</span></li>`;
    return html`<li class="v2-li v2-li-interrupted">Interrupted</li>`;
  });
}

/** orca: 'can' when Orca is on this machine, 'open' once a tab follows the session there (plan 063 S2b), else null.
 *  @param {{agent: any, job: any, items: any[], now: number, sent?: {text: string}[], orca?: 'can' | 'open' | null}} a */
export function viewLive({ agent, job, items, now, sent = [], orca = null }) {
  const driven = Boolean(agent.driven && job);
  const state = job?.state ?? 'working';
  const running = ['working', 'idle'].includes(state);
  const started = job?.started ?? agent.started;
  const head = html`<span class="v2-key">${agent.ticket}</span> ${playbookLabel(agent.playbook ?? job?.meta?.playbook ?? '') || 'Session'}`;
  const facts = [STATE[state] ?? state, started ? dur(Math.max(0, minutesBetween(started, now))) : null, job?.cost_usd != null ? usd(job.cost_usd) : null].filter(Boolean).join(' · ');
  return html`<aside class="v2-live" aria-label="Live session">
    <header class="v2-live-head"><div><h2>${head}</h2><p class="v2-muted">${facts}</p></div>
      <div class="v2-live-actions">${orca ? html`<button type="button" class="v2-btn" data-v2-orca ${orca === 'open' ? html`disabled` : ''} title="A tab in Orca, in this session's workspace, prints the conversation; it only reads">${orca === 'open' ? 'Following in Orca' : 'Follow in Orca'}</button>` : ''}
      <button type="button" class="v2-btn" data-v2-close-live aria-label="Close the live panel">✕</button></div></header>
    ${job?.error ? html`<p class="v2-warn">${job.error}</p>` : ''}
    <ol class="v2-live-items" id="v2-live-items">${liveItemsHtml(items, sent)}</ol>
    ${driven ? html`<footer class="v2-live-foot">
      <textarea data-v2-say rows="2" placeholder="Answer or add an instruction…" ${running ? '' : html`disabled`}></textarea>
      <div class="v2-live-actions">
        <button type="button" class="v2-btn v2-btn-go" data-v2-send ${running ? '' : html`disabled`}>Send</button>
        <button type="button" class="v2-btn" data-v2-interrupt ${state === 'working' ? '' : html`disabled`}>Interrupt</button>
        <button type="button" class="v2-btn" data-v2-takeover ${state === 'idle' ? '' : html`disabled`} title="Between turns: the session continues in a VS Code tab">Open in VS Code</button>
        <button type="button" class="v2-btn v2-btn-stop" data-v2-stop ${running ? '' : html`disabled`}>Stop</button>
      </div></footer>`
    : html`<p class="v2-note v2-live-foot">This session runs in VS Code: it is watched here, answered there.</p>`}
  </aside>`;
}
