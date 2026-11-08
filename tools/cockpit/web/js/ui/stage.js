// A task's stage as the owner reads it (plan 015): the four-stage stepper, who holds it, the next move, its pull
// requests, its moves back, and the command that closes it. Markup only: the decision is shared/stages.mjs taskStage,
// the words are in shared/vocab.mjs.
import { BACKFLOW_WORDS, HOLDER_WORDS, NEXT_WORDS, PR_WORDS, STAGE_WORDS } from '../../../shared/vocab.mjs';
import { ago, clock } from '../clock.js';
import { html } from '../html.js';
import { card } from './parts.js';

const prWord = (k) => PR_WORDS[k] ?? ['', k ?? ''];
const prPill = (k) => { const [c, w] = prWord(k); return html`<span class="pill ${c}">${w}</span>`; };

/** What the PR step says while it is current: the CI or review state that decides the next move. */
function prState(pr) {
  if (!pr) return '';
  if (pr.state === 'draft') return prWord('draft')[1];
  if (pr.ci === 'red' || pr.ci === 'pending') return prWord(pr.ci)[1];
  if (pr.review && pr.review !== 'none') return prWord(pr.review)[1];
  return prWord(pr.ci)[1];
}

/** The four stages, done / current / to do; `mini` is a row of dots for a card. */
export function stageStepper(st, { mini = false, thin = false } = {}) {
  if (!st?.stepper) return '';
  if (mini) {
    return html`<span class="stg-mini" role="img" aria-label="${`Stage: ${STAGE_WORDS[st.stage]?.[0] ?? st.stage}`}">${st.stepper.map((x) => html`<i class="stg-dot ${
      x.state}" title="${STAGE_WORDS[x.key]?.[0] ?? x.key}"></i>`)}</span>`;
  }
  return html`<ol class="stg${thin ? ' thin' : ''}">${st.stepper.map((x) => {
    const [label, help] = STAGE_WORDS[x.key] ?? [x.key, ''];
    const sub = x.state === 'current' && x.key === 'pr' ? prState(st.pr) : '';
    return html`<li class="stg-step ${x.state}" title="${help}"${x.state === 'current' ? html` aria-current="step"` : ''}><span class="stg-label">${
      label}</span>${sub ? html`<span class="stg-sub">${sub}</span>` : ''}</li>`;
  })}</ol>`;
}

/** Whose move it is, as a pill; nothing once the task is closed. */
export function holderPill(st) {
  if (!st?.holder) return '';
  const [c, w] = HOLDER_WORDS[st.holder] ?? ['', st.holder];
  return html`<span class="pill holder ${c}">${w}</span>`;
}

/** The next move in words, with the PR's number. */
export function nextText(st) {
  if (!st?.next) return '';
  const n = st.pr?.number;
  return (NEXT_WORDS[st.next] ?? st.next).replace(/PR #\{pr\}/g, n != null ? `PR #${n}` : 'its PR');
}

/** The next move in one sentence; a stage only the sessions suggest says so. */
export function nextLine(st) {
  if (!st?.next) return '';
  return html`<p class="stg-next">${nextText(st)}${st.confidence === 'probable' && st.stage !== 'doing'
    ? html` <span class="hint">(probable: from its sessions, no code host facts)</span>` : ''}</p>`;
}

export const safeUrl = (u) => (/^https?:\/\//i.test(String(u ?? '')) ? String(u) : '');

/** The task's pull requests, newest first: number (a link to the host), title, state, CI, review and times. */
export function prList(prs) {
  const list = (Array.isArray(prs) ? prs : []).filter(Boolean)
    .sort((a, b) => String(b.created ?? '').localeCompare(String(a.created ?? '')) || (Number(b.number) || 0) - (Number(a.number) || 0));
  if (!list.length) return html`<div class="empty">No pull request found for this task.</div>`;
  return html`<ul class="pr-list">${list.map((p) => {
    const url = safeUrl(p.url);
    const num = html`#${p.number}`;
    return html`<li class="pr-row"><span class="pr-num">${url ? html`<a href="${url}" target="_blank" rel="noopener noreferrer">${num}</a>` : num}</span><span class="pr-title">${
      p.title ?? ''}</span><span class="pr-pills">${prPill(p.state)}${p.ci && p.ci !== 'none' ? prPill(p.ci) : ''}${p.review && p.review !== 'none' && (p.state === 'open' || p.state === 'draft')
      ? prPill(p.review) : ''}</span><span class="hint">${p.repo ?? ''} · opened ${clock(p.created)}${p.merged ? html` · merged ${clock(p.merged)}` : ''}</span></li>`;
  })}</ul>`;
}

/** How often the task went back, with the reasons; nothing when it never did. */
export function backflowLine(st) {
  const b = st?.backflows;
  if (!b?.count) return '';
  const why = [...new Set(b.reasons.map((r) => BACKFLOW_WORDS[r.kind] ?? r.kind))].join(', ');
  return html`<p class="stg-back">↺ ${b.count} ${b.count === 1 ? 'move' : 'moves'} back: ${why}</p>`;
}

// A value as the run log names its folders (log.mjs `safe`: word characters, dot and hyphen), in double quotes: the
// same in PowerShell and bash, and no quote, $ or backtick can reach the shell.
const q = (v) => `"${String(v ?? '').replace(/[^\w.-]+/g, '-').replace(/^\.+/, '')}"`;

/** The run log command that records the task's closing note, run from the Core folder (the cockpit itself never
 *  writes, CKP-PRIN-01). */
export const closeCommand = ({ project, subject }) => `node tools/run-log/log.mjs note --project ${q(project)} --subject ${
  q(subject)} --result ok --title "…"`;

/** The ticket's pull requests and how often the task went back (plan 030: the stages are in the page's head, the next
 *  move in ui/move.js). Nothing for a task with no stage. */
export function prCard(row) {
  const st = row?.stage;
  if (!st) return '';
  const body = row.remote ? html`${prList(row.remote.prs)}${backflowLine(st)}<p class="hint">as the code host reported them, synced ${ago(row.remote.synced)}.${st.since ? html` In this stage since ${clock(st.since)}.` : ''}</p>`
    : html`${backflowLine(st)}<p class="hint">No pull request facts for this task: <span class="mono">node tools/pr-sync/sync.mjs</span> reads them from GitHub.</p>`;
  return card(row.remote?.prs?.length === 1 ? 'Pull request' : 'Pull requests', body, { cls: 'tk-pr' });
}

/** The ticket's "..." menu (plan 030, the vendored kit): commands to copy, read by main.js from data-menu-copy on the
 *  kit's wa-select event, the one event a click and the keyboard both raise. The cockpit itself never writes. */
export const ticketMenu = (task) => html`<wa-dropdown class="tk-menu" placement="bottom-end"><button slot="trigger" class="chip tk-more" aria-label="More actions" title="More actions">⋯</button>${
  task.stage && task.stage.stage !== 'closed' ? html`<wa-dropdown-item tabindex="0" data-menu-copy="${closeCommand(task)}" title="Copies the command that records how this task ended; run it in a terminal in the engineering-os folder, then edit the result and title">Close: copy the command</wa-dropdown-item>` : ''}<wa-dropdown-item tabindex="0" data-menu-copy="node tools/pr-sync/sync.mjs" title="Copies the command that reads the pull requests from the code host">Refresh PR facts: copy the command</wa-dropdown-item><wa-dropdown-item tabindex="0" data-menu-copy="${task.subject}">Copy the key</wa-dropdown-item></wa-dropdown>`;
