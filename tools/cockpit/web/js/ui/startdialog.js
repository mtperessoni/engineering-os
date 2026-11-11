// @ts-check
// Start a task from its card (owner, 2026-11-11): its play button, or a drag into In progress, opens this dialog. It asks
// which playbook and what to say, and starts "/<playbook> <ticket url> - <prompt>" (shared/launch.mjs launchPrompt) in a
// folder of a connected VS Code window: Run here drives it from the cockpit and follows it in Live, In VS Code opens a
// tab there. Nothing is written to the tracker: the card moves when the work does. Its state outlives a redraw; only
// main.js touches the DOM.
import { START_PLAYBOOK, folderChoices, launchPrompt, playbookChoices, windowForCwd } from '../../../shared/launch.mjs';

import { foldSubtasks } from '../../../shared/tasks.mjs';

const REVIEW_PLAYBOOK = 'pr-review';
import { SOURCE_WORDS } from '../../../shared/vocab.mjs';
import { launchOptions } from '../api.js';
import { html } from '../html.js';
import { S } from '../state.js';
import { driveStart } from './drive.js';
import { postJson } from './reply.js';
import { safeUrl } from './stage.js';

const STARTING = 'Starting…';
const WHY = { last: 'its last session', ticket: 'worktree of this ticket', repo: 'repository' };

/** @type {{open: boolean, project: string, id: string, title: string, url: string, source: string|null, status: string|null,
 *  playbook: string, prompt: string, folder: string|null, more: boolean, others: boolean, result: string|null,
 *  windows: {id: number, folders: string[]}[], playbooks: {name: string, summary: string, more: boolean}[], error: string|null,
 *  folders: ReturnType<typeof folderChoices>}} */
const st = {
  open: false, project: '', id: '', title: '', url: '', source: null, status: null, playbook: START_PLAYBOOK, prompt: '', folder: null,
  more: false, others: false, result: null, windows: [], playbooks: [], error: null, folders: { choices: [], others: [], pick: null },
};

let busy = false; // a start is on its way to the server
let opened = 0;

export const dialogState = () => st;

/** The status line, kept apart from the form so a redraw does not rebuild the live region. */
export const dialogStatus = () => st.result ?? '';

/** What the session is told about the task: its address in its source, else its key. */
const target = () => st.url || st.id;

/** The text the session receives, as the preview shows it. */
export const dialogText = () => launchPrompt({ playbook: st.playbook, target: target(), prompt: st.prompt });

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
  // Plan 048: a story made from its subtasks is on the folded list only.
  const task = foldSubtasks(src?.tasks ?? []).find((t) => t.id === id);
  const row = snap?.subjects?.find((r) => r.project === project && r.subject === id);
  // Plan 048 D8: a PR that waits for your review is started by pr-review on its PR.
  const review = snap?.reviews?.find((x) => x.project === project)?.prs.find((p) => p.subject === id) ?? null;
  const o = await read();
  if (seq !== opened || busy) return;
  const windows = o?.windows ?? [];
  const repos = (snap?.projects?.find((p) => p.id === project)?.repos ?? []).map((r) => r.name);
  const folders = folderChoices(windows, { id, repos, cwd });
  Object.assign(st, {
    open: true, project, id, title: task?.title ?? row?.title ?? review?.title ?? id, url: safeUrl(task?.url ?? review?.url), source: src?.source ?? null, status: task?.status ?? null,
    playbook: review && (o?.playbooks ?? []).some((p) => p.name === REVIEW_PLAYBOOK) ? REVIEW_PLAYBOOK : START_PLAYBOOK, prompt: '', folder: folders.pick, more: Boolean(review), others: false, result: null,
    windows, playbooks: playbookChoices(o?.playbooks ?? []), error: o?.error ?? null, folders,
  });
}

/** A choice in the dialog: the playbook, the folder, or a fold opened. */
export function dialogPick(field, value) {
  if (field === 'playbook') st.playbook = value;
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
    const j = await start({ cwd: st.folder, playbook: st.playbook, target: target(), prompt: st.prompt });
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
    await post('/api/launch', { window: w.id, playbook: st.playbook, target: target(), prompt: st.prompt });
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
  const where = st.error ? html`<p class="sdlg-note">The VS Code windows could not be read: ${st.error}</p>`
    : !st.windows.length ? html`<p class="sdlg-note">No VS Code window is connected. Open VS Code: its Engineering OS cockpit extension connects by itself.</p>`
      : html`<div class="filters">${(choices.length ? choices : others).map(folderChip)}${choices.length && others.length ? html`<button type="button" class="chip ghost" data-dlg-others="1" aria-expanded="${on(st.others)}">${st.others ? 'Fewer folders' : `Other folders (${others.length})`}</button>` : ''}</div>${
        st.others && choices.length ? html`<div class="filters">${others.map(folderChip)}</div>` : ''}`;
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
    <label class="sdlg-label" for="sdlg-prompt">Prompt <span class="muted">(optional)</span></label>
    <textarea id="sdlg-prompt" class="launch-input" rows="4" data-dlg-prompt="1" placeholder="What to focus on, what you already know, what to leave out">${st.prompt}</textarea>
    <div class="sdlg-preview mono" id="sdlg-preview" aria-label="What the session receives">${dialogText()}</div>
    <div class="sdlg-actions">
      <button type="button" class="btn ghost" data-dlg-close="1">Cancel</button>
      <button type="button" class="btn ghost" data-dlg-vscode="1" title="A new chat tab in the folder's window with the text in its box; press Enter there">↗ In VS Code</button>
      <button type="button" class="btn primary" data-dlg-run="1" title="Runs in the folder, driven from the cockpit; follow it in Live">▶ Run here</button>
    </div>
  </form>`;
}
