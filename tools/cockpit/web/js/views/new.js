// New session (plan 025, #/new): pick a VS Code window, a playbook or none, a target and a prompt; the text lands in the
// box of a new chat tab in that window, and the owner presses Enter there. The form's state is in ui/launch.js.
import { launchOptions } from '../api.js';
import { html } from '../html.js';
import { launchState, launchText, windowName } from '../ui/launch.js';
import { card } from '../ui/parts.js';

const head = html`<div class="page-head"><div><h1 tabindex="-1">New session</h1><div class="sub">Starts a chat tab in VS Code with your text in its box. Press Enter there to send it.</div></div></div>`;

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
  const none = { name: '', summary: 'A plain session, with only your prompt.' };
  const playbooks = [none, ...(data.playbooks ?? [])].map((p) => html`<button class="launch-pb${st.playbook === p.name ? ' on' : ''}" data-launch-playbook="${p.name}" aria-pressed="${chosen(st.playbook === p.name)}"><b>${
    p.name ? `/${p.name}` : 'No playbook'}</b><span>${p.summary}</span></button>`);
  return html`${head}
    ${card('Where', html`<div class="filters">${where}</div>`)}
    ${card('Playbook', html`<div class="launch-grid">${playbooks}</div>`)}
    ${card('What to do', html`<label class="launch-label" for="launch-target">Ticket, PR or plan</label>
      <input id="launch-target" class="launch-input" data-launch-field="target" value="${st.target}" placeholder="ABC-1234" autocomplete="off">
      <label class="launch-label" for="launch-prompt">Your prompt</label>
      <textarea id="launch-prompt" class="reply-box launch-prompt" data-launch-field="prompt" rows="4" maxlength="4000" placeholder="What the session should do">${st.prompt}</textarea>
      <div class="launch-label">What goes into the box</div>
      <pre id="launch-preview" class="launch-preview">${launchText() || ' '}</pre>
      <div class="reply-go"><button class="btn primary" data-launch-go="1">↗ Open in VS Code</button><span class="muted fs-12" role="status">${st.result ?? ''}</span></div>`)}`;
}
