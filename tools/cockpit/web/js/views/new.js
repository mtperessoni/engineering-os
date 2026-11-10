// New session (plan 025, #/new): pick a VS Code window, a playbook or none, a target and a prompt. Run here (plan 038)
// starts the session in one of the window's folders, driven by the cockpit; Open in VS Code puts the text in the box of a
// new chat tab in that window, and the owner presses Enter there. The form's state is in ui/launch.js.
import { launchOptions } from '../api.js';
import { html } from '../html.js';
import { launchState, launchText, runFolder, windowName } from '../ui/launch.js';
import { card } from '../ui/parts.js';

const head = html`<div class="page-head"><div><h1 tabindex="-1">New session</h1><div class="sub">Run it here and follow it in Now, or open it in a VS Code chat tab. A session run here can be taken over in VS Code at any time between turns.</div></div></div>`;
const base = (p) => String(p).split(/[\\/]/).filter(Boolean).at(-1) ?? p;

export async function viewNew({ read = launchOptions } = {}) {
  const data = await read();
  if (data?.error) return html`${head}${card('New session', html`<div class="sub">${data.error}</div>`)}`;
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
    ${card('Playbook', html`<div class="launch-grid">${playbooks}</div>`)}
    ${card('What to do', html`<label class="launch-label" for="launch-target">Ticket, PR or plan</label>
      <input id="launch-target" class="launch-input" data-launch-field="target" value="${st.target}" placeholder="ABC-1234" autocomplete="off">
      <label class="launch-label" for="launch-prompt">Your prompt</label>
      <textarea id="launch-prompt" class="reply-box launch-prompt" data-launch-field="prompt" rows="4" maxlength="4000" placeholder="What the session should do">${st.prompt}</textarea>
      <div class="launch-label">What the session gets</div>
      <pre id="launch-preview" class="launch-preview">${launchText() || ' '}</pre>
      <div class="reply-go"><button class="btn primary" data-launch-run="1" title="${folder ? `Runs in ${folder}, driven from the cockpit` : 'Pick a folder first'}">▶ Run here</button><button class="btn ghost" data-launch-go="1" title="A new chat tab with the text in its box; press Enter there">↗ Open in VS Code</button><span class="muted fs-12" role="status">${st.result ?? ''}</span></div>`)}`;
}
