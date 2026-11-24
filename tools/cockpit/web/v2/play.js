// @ts-check
// Plan 063 S2: the play dialog. A story is the unit of work (owner, 2026-11-24): a subtask's button opens its story's
// dialog with that subtask checked. The dialog shows the playbook, the repository, the subtasks in scope, the owner's
// extra context and the prompt it will send. Pure; main.js owns the DOM and posts playBody to /api/drive/start.
import { html } from '../js/html.js';
import { PLAY_CONTEXT_MAX, playbookFor, playPrompt, repoFor, scopeOf, storyOf } from '../../shared/play.mjs';
import { playbookChoices } from '../../shared/launch.mjs';

/** "bug-resolution" → "Bug Resolution". */
export const playbookLabel = (/** @type {string} */ n) => String(n ?? '').split('-').map((w) => (w === 'pr' ? 'PR' : w ? w[0].toUpperCase() + w.slice(1) : w)).join(' ');

/**
 * The dialog's first state for a card: its story, the scope, the suggested playbook and repository.
 * Plan 063 S3: with a PR (Resolve), the card's own task and that PR, no scope, the playbook given.
 * @param {{id: string, tasks: any[], project: any, playbook?: string|null, pr?: string|null}} a
 */
export function playState({ id, tasks, project, playbook = null, pr = null }) {
  const task = tasks.find((t) => t.id === id) ?? { id };
  const story = pr ? task : storyOf(task, tasks);
  const scope = pr ? [] : scopeOf(story, tasks, task.subtask ? task.id : null);
  const st = { asked: id, story: { id: story.id, title: story.title ?? null, type: story.type ?? null }, scope, playbook: playbook ?? playbookFor(story), pr, repo: null, mixed: false, context: '', error: null, busy: false };
  return pr ? withPrRepo(st, project, pr) : withRepo(st, project);
}

/** Plan 063 S3: a review request's dialog: pr-review on that PR, its ticket when its branch or title names one. */
export function reviewState({ pr, project }) {
  const st = { asked: pr.url, story: { id: pr.ticket ?? null, title: pr.title ?? null, type: null }, scope: [], playbook: 'pr-review', pr: pr.url, repo: null, mixed: false, context: '', error: null, busy: false };
  return withPrRepo(st, project, pr.url);
}

/** The repository a PR belongs to: the registered one of the same name, else the project's default. */
function withPrRepo(st, project, url) {
  const name = String(url).split('/')[4] ?? '';
  const repos = project.launch?.repos ?? [];
  const hit = repos.find((r) => String(r.name).toLowerCase() === name.toLowerCase());
  return { ...st, repo: hit?.key ?? project.launch?.default_repo ?? repos[0]?.key ?? null };
}

/** The repository the scope's types map to (the story's type with no subtask checked). */
export function withRepo(st, project) {
  const checked = st.scope.filter((x) => x.checked);
  const types = checked.length ? checked.map((x) => x.type).filter(Boolean) : [st.story.type].filter(Boolean);
  const r = repoFor({ types, launch: project.launch, repos: project.launch?.repos ?? [] });
  return { ...st, repo: r.pick, mixed: r.mixed };
}

/** The prompt the server will build from the same parts (shared/play.mjs). */
export const promptOf = (st) => playPrompt({ playbook: st.playbook, story: st.story.id, scope: st.scope.filter((x) => x.checked).map((x) => x.id), context: st.context, pr: st.pr ?? null });

/** What the dialog posts to /api/drive/start. */
export function playBody(st, project) {
  return { project: project.id, cwd: project.launch?.repos?.find((r) => r.key === st.repo)?.path ?? '', playbook: st.playbook, ticket: st.story.id,
    scope: st.scope.filter((x) => x.checked).map((x) => x.id), context: st.context, ...(st.pr ? { pr: st.pr } : {}) };
}

/** @param {{st: any, playbooks: {name: string}[], project: any}} a */
export function viewPlay({ st, playbooks, project }) {
  const choices = playbookChoices(playbooks.length ? playbooks : [{ name: st.playbook }]);
  const option = (p) => html`<option value="${p.name}" ${p.name === st.playbook ? html`selected` : ''}>${playbookLabel(p.name)}</option>`;
  const repos = project.launch?.repos ?? [];
  return html`<div class="v2-modal-back" data-v2-close-play></div>
  <div class="v2-modal" role="dialog" aria-modal="true" aria-labelledby="v2-play-title">
    <h2 id="v2-play-title" class="v2-modal-title">Run ${st.story.id ? html`<span class="v2-key">${st.story.id}</span> ` : ''}${st.story.title ?? ''}</h2>
    ${st.pr ? html`<p class="v2-muted">On <a href="${st.pr}" target="_blank" rel="noopener noreferrer">PR #${String(st.pr).split('/').at(-1)}</a></p>` : ''}
    <div class="v2-form">
      <label class="v2-field"><span>Playbook</span><select data-v2-playbook>${choices.filter((p) => !p.more).map(option)}${choices.some((p) => p.more) ? html`<optgroup label="More">${choices.filter((p) => p.more).map(option)}</optgroup>` : ''}</select></label>
      <label class="v2-field"><span>Repository</span>${repos.length
        ? html`<select data-v2-repo>${repos.map((r) => html`<option value="${r.key}" ${r.key === st.repo ? html`selected` : ''}>${r.name}</option>`)}</select>`
        : html`<span class="v2-warn">This project has no registered folder (project.yaml repos.*.paths).</span>`}</label>
      ${st.mixed ? html`<p class="v2-note">The subtasks in scope belong to more than one repository: the session starts in the one picked and can be told about the other.</p>` : ''}
      ${st.scope.length ? html`<fieldset class="v2-scope"><legend>Scope <span class="v2-muted">(none checked: the whole story)</span></legend>
        ${st.scope.map((x) => html`<label class="v2-scope-row"><input type="checkbox" data-v2-scope="${x.id}" ${x.checked ? html`checked` : ''}><span class="v2-key">${x.id}</span><span class="v2-chip">${x.type ?? ''}</span><span class="v2-scope-title">${x.title ?? ''}</span><span class="v2-status">${x.status ?? ''}</span></label>`)}
      </fieldset>` : ''}
      <label class="v2-field v2-field-wide"><span>Extra context <span class="v2-muted">(optional)</span></span>
        <textarea data-v2-context rows="3" maxlength="${PLAY_CONTEXT_MAX}" placeholder="e.g. the layout is approved in Figma; do not touch the API">${st.context}</textarea></label>
      <div class="v2-field v2-field-wide"><span>Prompt it will send</span><pre class="v2-preview" id="v2-preview">${promptOf(st)}</pre></div>
    </div>
    ${st.error ? html`<p class="v2-warn" role="alert">${st.error}</p>` : ''}
    <div class="v2-modal-foot">
      <button type="button" class="v2-btn" data-v2-close-play>Cancel</button>
      <button type="button" class="v2-btn v2-btn-go" data-v2-run ${st.busy || !st.repo ? html`disabled` : ''}>${st.busy ? 'Starting…' : '▶ Run'}</button>
    </div>
  </div>`;
}
