// Start work (plan 044 slice 3, D10, #/new; New session of plan 025): the one place to start work. One window picker,
// then the short box (plan 029: a session reads the text with the router skill and says which playbook fits), or a
// playbook, a target and a prompt. Run here (plan 038) starts the session in one of the window's folders, driven by the
// cockpit; Open in VS Code puts the text in the box of a new chat tab in that window, and the owner presses Enter there.
// The form's state is in ui/launch.js. A card's ▶ Start opens its own dialog for that task (ui/startdialog.js).
import { launchOptions } from '../api.js';
import { html } from '../html.js';
import { launchState, launchText, runFolder, windowName } from '../ui/launch.js';
import { card } from '../ui/parts.js';

const head = html`<div class="page-head"><div><h1 tabindex="-1">Start work</h1><div class="sub">Say what to do and a session picks the playbook, or pick one yourself. Run it here and follow it in Live, or open it in a VS Code chat tab; a session run here can be taken over in VS Code at any time between turns. To start one task of the board in its own folder, use ▶ Start on its card.</div></div></div>`;
const base = (p) => String(p).split(/[\\/]/).filter(Boolean).at(-1) ?? p;

/** The short box (plan 029): the owner's text goes to a session with the router skill, in the window picked above. */
function quickBox(st, folder) {
  return card('Say what to do', html`<div class="start-box">
      <input id="start-text" class="launch-input" data-key="start-text" data-launch-field="start" value="${st.start}" placeholder="Ticket, PR URL or what to do" aria-label="Ticket, PR URL or what to do" autocomplete="off">
      <button class="btn primary" data-start-run="1" title="${folder ? `Runs in ${folder}, driven from the cockpit; follow it in Live` : 'Pick the window and the folder first'}">▶ Run here</button>
      <button class="btn ghost" data-start-go="1" title="A new chat tab with the text in its box; press Enter there">↗ In VS Code</button>
    </div>
    <div class="start-note" role="status">${st.startResult ?? 'A session reads it, says which playbook fits and why, and follows that playbook. Tickets nobody started show on the board once the tracker is connected.'}</div>`);
}

export async function viewNew({ read = launchOptions } = {}) {
  let data;
  try { data = await read(); } catch (e) { data = { error: e.message }; }
  if (data?.error) return html`${head}${card('Where', html`<div class="sub">The VS Code windows could not be read: ${data.error}</div>`)}`;
  const windows = data?.windows ?? [];
  if (!windows.length) {
    return html`${head}${card('Where', html`<div class="sub">No VS Code window is connected. Open VS Code: its Engineering OS cockpit extension connects by itself. Without it, run node tools/cockpit/vscode-bridge/install.mjs.</div>`)}`;
  }
  const st = launchState(windows);
  const chosen = (on) => (on ? 'true' : 'false');
  const where = windows.map((w) => html`<button class="chip${st.window === w.id ? ' on' : ''}" data-launch-window="${w.id}" aria-pressed="${chosen(st.window === w.id)}" title="${w.folders.join('\n')}">${windowName(w)}</button>`);
  const picked = windows.find((w) => w.id === st.window);
  const folder = runFolder(windows);
  const folders = picked && picked.folders.length > 1 ? html`<div class="filters mt-6"><span class="muted fs-12">Run in</span>${picked.folders.map((f) => html`<button class="chip${
    folder === f ? ' on' : ''}" data-launch-folder="${f}" aria-pressed="${chosen(folder === f)}" title="${f}">${base(f)}</button>`)}</div>` : '';
  const none = { name: '', summary: 'A plain session, with only your prompt.' };
  const playbooks = [none, ...(data.playbooks ?? [])].map((p) => html`<button class="launch-pb${st.playbook === p.name ? ' on' : ''}" data-launch-playbook="${p.name}" aria-pressed="${chosen(st.playbook === p.name)}"><b>${
    p.name ? `/${p.name}` : 'No playbook'}</b><span>${p.summary}</span></button>`);
  return html`${head}
    ${card('Where', html`<div class="filters">${where}</div>${folders}`)}
    ${quickBox(st, folder)}
    ${card('Or pick a playbook', html`<div class="launch-grid">${playbooks}</div>`)}
    ${card('What to do', html`<label class="launch-label" for="launch-target">Ticket, PR or plan</label>
      <input id="launch-target" class="launch-input" data-launch-field="target" value="${st.target}" placeholder="ABC-1234" autocomplete="off">
      <label class="launch-label" for="launch-prompt">Your prompt</label>
      <textarea id="launch-prompt" class="reply-box launch-prompt" data-launch-field="prompt" rows="4" maxlength="4000" placeholder="What the session should do">${st.prompt}</textarea>
      <div class="launch-label">What the session gets</div>
      <pre id="launch-preview" class="launch-preview">${launchText() || ' '}</pre>
      <div class="reply-go"><button class="btn primary" data-launch-run="1" title="${folder ? `Runs in ${folder}, driven from the cockpit` : 'Pick a folder first'}">▶ Run here</button><button class="btn ghost" data-launch-go="1" title="A new chat tab with the text in its box; press Enter there">↗ Open in VS Code</button><span class="muted fs-12" role="status">${st.result ?? ''}</span></div>`)}`;
}
