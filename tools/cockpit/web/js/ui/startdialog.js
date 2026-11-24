// @ts-check
// Start a task from its card (owner, 2026-11-11): its play button, or a drag into In progress, opens this dialog. It asks
// which playbook and what to say, and starts "/<playbook> <ticket url> - <prompt>" (shared/launch.mjs launchPrompt) in a
// folder of a connected VS Code window: Run here drives it from the cockpit and follows it in Live, In VS Code opens a
// tab there. Nothing is written to the tracker: the card moves when the work does. Its state outlives a redraw; only
// main.js touches the DOM.
// Plan 063 S7 (owner, 2026-11-24): a tracker ticket starts as v2's play (shared/play.mjs): its story is the unit of work,
// its subtasks are the scope (a subtask's card checks only itself), the prompt is the extra context, the project's
// registered folders join the windows' (the one its types map to suggested), and Run here posts the parts, so the
// server builds the text and the driven session carries its ticket: its card wears the run's ring.
import { START_PLAYBOOK, folderChoices, launchPrompt, playbookChoices, windowForCwd } from '../../../shared/launch.mjs';

import { PLAY_CONTEXT_MAX, playArgs, repoFor, scopeOf, storyOf } from '../../../shared/play.mjs';
import { TASK_KEY, foldSubtasks } from '../../../shared/tasks.mjs';

const REVIEW_PLAYBOOK = 'pr-review';
import { SOURCE_WORDS } from '../../../shared/vocab.mjs';
import { launchOptions } from '../api.js';
import { html } from '../html.js';
import { S } from '../state.js';
import { driveStart } from './drive.js';
import { postJson } from './reply.js';
import { safeUrl } from './stage.js';

const STARTING = 'Starting…';
const WHY = { last: 'its last session', ticket: 'worktree of this ticket', repo: 'repository', registered: 'registered repository' };
const key = (f) => String(f ?? '').replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();

/** @type {{open: boolean, project: string, id: string, title: string, url: string, source: string|null, status: string|null,
 *  playbook: string, prompt: string, folder: string|null, more: boolean, others: boolean, result: string|null,
 *  windows: {id: number, folders: string[]}[], playbooks: {name: string, summary: string, more: boolean}[], error: string|null,
 *  folders: ReturnType<typeof folderChoices>, play: boolean, pr: string|null, ticket: string|null,
 *  scope: {id: string, title: string|null, type: string|null, status: string|null, checked: boolean}[]}} */
const st = {
  open: false, project: '', id: '', title: '', url: '', source: null, status: null, playbook: START_PLAYBOOK, prompt: '', folder: null,
  more: false, others: false, result: null, windows: [], playbooks: [], error: null, folders: { choices: [], others: [], pick: null },
  play: false, pr: null, ticket: null, scope: [],
};

let busy = false; // a start is on its way to the server
let opened = 0;

export const dialogState = () => st;

/** The status line, kept apart from the form so a redraw does not rebuild the live region. */
export const dialogStatus = () => st.result ?? '';

/** What the session is told about the task: its address in its source, else its key. */
const target = () => st.url || st.id;

/** S7: a play's parts, as the server joins them again (shared/play.mjs). */
const parts = () => playArgs({ playbook: st.playbook, story: st.pr ? st.ticket : st.id, scope: st.scope.filter((x) => x.checked).map((x) => x.id), context: st.prompt, pr: st.pr });

/** The text the session receives, as the preview shows it. */
export const dialogText = () => launchPrompt(st.play ? parts() : { playbook: st.playbook, target: target(), prompt: st.prompt });

/**
 * Open the dialog for a card. `key` is "<project>|<task id>"; `cwd` the folder its last session worked in, when any.
 * The task's facts come from its source's list, else from the work the cockpit knows.
 * @param {{key: string, cwd?: string|null}} card
 */
export async function openStart({ key, cwd = null }, { read = launchOptions, snap = S.snap } = {}) {
  // A start under way keeps its dialog: closing it never lets a second session start, and its failure still shows.
  if (busy) { st.open = true; return; }
  const seq = ++opened; // a slower answer for an earlier click is dropped
  const i = key.indexOf('|');
  const project = key.slice(0, i);
  const id = key.slice(i + 1);
  const src = snap?.sources?.find((s) => s.project === project);
  const all = src?.tasks ?? [];
  // Plan 048: a story made from its subtasks is on the folded list only. S7: a subtask plays through its story.
  const own = all.find((t) => t.id === id);
  const story = own?.subtask ? storyOf(own, all) : null;
  const folded = foldSubtasks(all);
  const sid = story?.id ?? id;
  const task = folded.find((t) => t.id === sid) ?? story ?? undefined;
  const row = snap?.subjects?.find((r) => r.project === project && r.subject === id);
  // Plan 048 D8: a PR that waits for your review is started by pr-review on its PR.
  const review = snap?.reviews?.find((x) => x.project === project)?.prs.find((p) => p.subject === id) ?? null;
  const o = await read();
  if (seq !== opened || busy) return;
  const windows = o?.windows ?? [];
  const proj = snap?.projects?.find((p) => p.id === project);
  const repos = (proj?.repos ?? []).map((r) => r.name);
  const folders = folderChoices(windows, { id: sid, repos, cwd });
  // A tracker key (a plan is none) or a review with its link; anything else keeps the plain start.
  const play = review ? Boolean(review.url) : TASK_KEY.test(sid) && !/^plan-/i.test(sid);
  const scope = play && !review ? scopeOf({ id: sid }, all, own?.subtask ? id : null) : [];
  if (play) withRegistered(folders, proj?.launch, scope, task);
  Object.assign(st, {
    play, pr: review?.url ?? null, scope, ticket: review?.ticket && TASK_KEY.test(review.ticket) ? review.ticket : null,
    open: true, project, id: sid, title: task?.title ?? row?.title ?? review?.title ?? sid, url: safeUrl(task?.url ?? review?.url), source: src?.source ?? null, status: task?.status ?? null,
    playbook: review && (o?.playbooks ?? []).some((p) => p.name === REVIEW_PLAYBOOK) ? REVIEW_PLAYBOOK : START_PLAYBOOK, prompt: '', folder: folders.pick, more: Boolean(review), others: false, result: null,
    windows, playbooks: playbookChoices(o?.playbooks ?? []), error: o?.error ?? null, folders,
  });
}

/** S7: the project's registered folders join the choices; with no pick yet, the one the scope's types map to. */
function withRegistered(folders, launch, scope, task) {
  const list = launch?.repos ?? [];
  const seen = new Set([...folders.choices, ...folders.others].map((c) => key(c.folder)));
  for (const r of list) if (r.path && !seen.has(key(r.path))) folders.choices.push({ folder: r.path, window: null, why: 'registered' });
  // Its last session's folder and the ticket's own worktree stay; a lone repository window yields to the type's map.
  const kept = [...folders.choices, ...folders.others].find((c) => c.folder === folders.pick);
  if (kept && (kept.why === 'last' || kept.why === 'ticket')) return;
  const checked = scope.filter((x) => x.checked);
  const types = (checked.length ? checked.map((x) => x.type) : [task?.type]).filter(Boolean);
  const pick = repoFor({ types, launch, repos: list }).pick;
  const path = list.find((r) => r.key === pick)?.path;
  const hit = [...folders.choices, ...folders.others].find((c) => key(c.folder) === key(path));
  if (!hit) return;
  // The pick is never hidden behind the closed Other folders.
  if (folders.others.includes(hit)) { folders.others.splice(folders.others.indexOf(hit), 1); folders.choices.push({ ...hit, why: 'registered' }); }
  folders.pick = hit.folder;
}

/** A choice in the dialog: the playbook, the folder, a subtask in or out of scope, or a fold opened. */
export function dialogPick(field, value) {
  if (field === 'playbook') st.playbook = value;
  else if (field === 'scope') { const x = st.scope.find((s) => s.id === value); if (x) x.checked = !x.checked; }
  else if (field === 'folder') st.folder = value;
  else if (field === 'more') st.more = !st.more;
  else if (field === 'others') st.others = !st.others;
  st.result = null;
}

export const dialogInput = (text) => { st.prompt = String(text ?? ''); };
export const dialogClose = () => { st.open = false; };

const followLive = (id) => { if (globalThis.location) globalThis.location.hash = `#/live/${encodeURIComponent(id)}`; };

/** Run here: the cockpit drives the session in the folder picked and the page follows it in Live. */
export async function dialogRun({ start = driveStart, go = followLive } = {}) {
  if (busy) return; // a second click would start a second session
  if (!st.folder) { st.result = 'Pick a folder to run it in.'; return; }
  busy = true;
  st.result = STARTING;
  try {
    const scope = st.scope.filter((x) => x.checked).map((x) => x.id);
    const body = !st.play ? { cwd: st.folder, playbook: st.playbook, target: target(), prompt: st.prompt }
      : st.pr ? { project: st.project, cwd: st.folder, playbook: st.playbook, ticket: st.ticket, pr: st.pr, scope, context: st.prompt }
        : { project: st.project, cwd: st.folder, playbook: st.playbook, ticket: st.id, scope, context: st.prompt };
    const j = await start(body);
    st.open = false;
    st.result = null;
    if (j?.id) go(j.id);
  } catch (e) { st.result = `Not started: ${e.message}`; } finally { busy = false; }
}

/** In VS Code: a new chat tab in the window that holds the folder, with the text in its box; the owner presses Enter. */
export async function dialogVscode({ post = postJson } = {}) {
  if (busy) return;
  const w = st.folder ? windowForCwd(st.windows, st.folder) : st.windows.length === 1 ? st.windows[0] : null;
  if (!w) { st.result = 'Pick a folder: its VS Code window gets the tab.'; return; }
  busy = true;
  st.result = STARTING;
  try {
    await post('/api/launch', { window: w.id, ...(st.play ? parts() : { playbook: st.playbook, target: target(), prompt: st.prompt }) });
    st.open = false;
    st.result = null;
  } catch (e) { st.result = `Not opened: ${e.message}`; } finally { busy = false; }
}

const on = (b) => (b ? 'true' : 'false');
const folderName = (f) => String(f).split(/[\\/]/).filter(Boolean).at(-1) ?? f;

function folderChip(c) {
  return html`<button type="button" class="chip${st.folder === c.folder ? ' on' : ''}" data-dlg-folder="${c.folder}" aria-pressed="${on(st.folder === c.folder)}" title="${c.folder}">${folderName(c.folder)}${
    c.why ? html` <span class="muted">${WHY[c.why]}</span>` : ''}</button>`;
}

/** The dialog's content, drawn into #start-dialog by main.js. */
export function startDialog() {
  if (!st.open) return '';
  const main = st.playbooks.filter((p) => !p.more);
  const rest = st.playbooks.filter((p) => p.more);
  const shown = st.more ? st.playbooks : main;
  const chosen = st.playbooks.find((p) => p.name === st.playbook);
  const { choices, others } = st.folders;
  // S7: a play's registered folders are offered with no window too; In VS Code alone needs one.
  const note = st.error ? html`<p class="sdlg-note">The VS Code windows could not be read: ${st.error}</p>`
    : !st.windows.length ? html`<p class="sdlg-note">No VS Code window is connected. Open VS Code: its Engineering OS cockpit extension connects by itself.${choices.length ? ' Run here can still start in a registered repository.' : ''}</p>` : '';
  const where = html`${note}${!choices.length && !others.length ? '' : html`<div class="filters">${(choices.length ? choices : others).map(folderChip)}${choices.length && others.length ? html`<button type="button" class="chip ghost" data-dlg-others="1" aria-expanded="${on(st.others)}">${st.others ? 'Fewer folders' : `Other folders (${others.length})`}</button>` : ''}</div>${
        st.others && choices.length ? html`<div class="filters">${others.map(folderChip)}</div>` : ''}`}`;
  const facts = [st.source ? SOURCE_WORDS[st.source] ?? st.source : '', st.status ?? ''].filter(Boolean).join(' · ');
  return html`<form method="dialog" class="sdlg-form">
    <header class="sdlg-head">
      <div><span class="sdlg-kind">Start work</span> <span class="count mono">${st.id}</span>${facts ? html` <span class="muted fs-12">${facts}</span>` : ''}</div>
      <h2 id="sdlg-title">${st.title}</h2>
      ${st.url ? html`<a href="${st.url}" target="_blank" rel="noopener noreferrer">Open in ${SOURCE_WORDS[st.source ?? ''] ?? 'its source'}</a>` : ''}
    </header>
    <fieldset><legend>Playbook</legend>
      <div class="filters">${shown.map((p) => html`<button type="button" class="chip${st.playbook === p.name ? ' on' : ''}" data-dlg-playbook="${p.name}" aria-pressed="${on(st.playbook === p.name)}" title="${p.summary}">${p.name === START_PLAYBOOK ? `${p.name} (picks one)` : p.name}</button>`)}${
        rest.length ? html`<button type="button" class="chip ghost" data-dlg-more="1" aria-expanded="${on(st.more)}">${st.more ? 'Fewer' : `More (${rest.length})`}</button>` : ''}</div>
      ${chosen?.summary ? html`<p class="sdlg-note">${chosen.summary}</p>` : ''}
    </fieldset>
    <fieldset><legend>Folder</legend>${where}</fieldset>
    ${st.scope.length ? html`<fieldset class="sdlg-scope"><legend>Scope <span class="muted">(none checked: the whole story)</span></legend>${st.scope.map((x) => html`<label class="sdlg-scope-row"><input type="checkbox" data-dlg-scope="${x.id}" ${x.checked ? html`checked` : ''}><span class="count mono">${x.id}</span>${x.type ? html`<span class="muted fs-12">${x.type}</span>` : ''}<span class="sdlg-scope-t">${x.title ?? ''}</span>${x.status ? html`<span class="muted fs-12">${x.status}</span>` : ''}</label>`)}</fieldset>` : ''}
    <label class="sdlg-label" for="sdlg-prompt">${st.play ? 'Extra context' : 'Prompt'} <span class="muted">(optional)</span></label>
    <textarea id="sdlg-prompt" class="launch-input" rows="4" data-dlg-prompt="1"${st.play ? html` maxlength="${PLAY_CONTEXT_MAX}"` : ''} placeholder="What to focus on, what you already know, what to leave out">${st.prompt}</textarea>
    <div class="sdlg-preview mono" id="sdlg-preview" aria-label="What the session receives">${dialogText()}</div>
    <div class="sdlg-actions">
      <button type="button" class="btn ghost" data-dlg-close="1">Cancel</button>
      <button type="button" class="btn ghost" data-dlg-vscode="1" title="A new chat tab in the folder's window with the text in its box; press Enter there">↗ In VS Code</button>
      <button type="button" class="btn primary" data-dlg-run="1" title="Runs in the folder, driven from the cockpit; follow it in Live">▶ Run here</button>
    </div>
  </form>`;
}
