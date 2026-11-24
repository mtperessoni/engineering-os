// @ts-check
// Plan 063 S5: the Projects screen (#projects): each registered project's task source (which, where, connected or the
// steps left, its board's columns) and its repositories, with a button that tests both connections for real, dry
// (POST /api/v2/projects/test: the tracker sync and the PR sync for that project only; ok or a redacted reason each).
// Pure; main.js owns the DOM and the POST.
import { html } from '../js/html.js';
import { dur } from '../../shared/format.mjs';
import { minutesBetween } from '../../shared/time.mjs';

const SOURCE_NAME = { jira: 'Jira', clickup: 'ClickUp', plans: 'Plans' };

/** One check's answer: ok, failed, or nothing to check. */
const check = (label, c) => html`<li class="v2-check ${c.ok === true ? 'v2-check-ok' : c.ok === false ? 'v2-check-bad' : 'v2-check-none'}"><span class="v2-dot ${c.ok === true ? 'v2-dot-ok' : c.ok === false ? 'v2-dot-bad' : ''}" aria-hidden="true"></span><b>${label}</b> ${c.text}</li>`;

function source(src, now) {
  if (!src || src.state === 'none' || !src.source) return html`<p class="v2-muted">No task source is bound (project.yaml bindings.tracker or bindings.tasks).</p>`;
  const name = SOURCE_NAME[src.source] ?? src.source;
  const where = src.where ? html` · ${src.where}` : '';
  if (src.state === 'not_connected') {
    return html`<p><span class="v2-dot v2-dot-bad" aria-hidden="true"></span>${name}${where} · not connected</p>
      <p class="v2-muted">${src.error ?? ''}</p>
      <ol class="v2-steps">${(src.steps ?? []).map((s) => html`<li class="${s.done ? 'v2-step-done' : ''}">${s.done ? '✓ ' : ''}${s.text}</li>`)}</ol>`;
  }
  const ago = src.synced ? `synced ${dur(Math.max(0, minutesBetween(src.synced, now)))} ago` : 'read live';
  const cols = src.columns?.length ? ` · ${src.columns.length} board column(s)` : '';
  return html`<p><span class="v2-dot ${src.state === 'ok' ? 'v2-dot-ok' : 'v2-dot-bad'}" aria-hidden="true"></span>${name}${where} · ${ago} · ${src.tasks?.length ?? 0} task(s)${cols}</p>
    ${src.state === 'failed' ? html`<p class="v2-warn">Last read failed: ${src.error ?? ''}</p>` : ''}
    ${src.columns_error ? html`<p class="v2-warn">Board columns: ${src.columns_error}</p>` : ''}`;
}

/** @param {{snap: any, tests: Object<string, any>, busy: string|null, now: number}} a */
export function viewProjects({ snap, tests, busy, now }) {
  const list = (snap.projects ?? []).filter((p) => p.registered);
  return html`<header class="v2-top">
    <a class="v2-brand" href="/">Cockpit</a>
    <h1 class="v2-page-title">Projects</h1>
    <a class="v2-link" href="#">Board</a>
    <a class="v2-link" href="/v1" title="The cockpit as it was">v1</a>
  </header>
  <main class="v2-main v2-projects" id="main">${list.length ? list.map((p) => {
    const t = tests[p.id];
    const running = busy === p.id;
    return html`<section class="v2-project" aria-labelledby="v2-p-${p.id}">
      <header class="v2-project-head"><h2 id="v2-p-${p.id}">${p.name ?? p.slug}</h2><span class="v2-muted">${p.id}</span>
        <button type="button" class="v2-btn" data-v2-test="${p.id}" ${busy ? html`disabled` : ''}>${running ? 'Testing…' : 'Test connection'}</button></header>
      <div class="v2-project-body">
        <div><h3>Tasks</h3>${source((snap.sources ?? []).find((s) => s.project === p.id), now)}</div>
        <div><h3>Repositories</h3>${p.repos?.length ? html`<ul class="v2-repos">${p.repos.map((r) => html`<li>${r.name}${r.host ? html`<span class="v2-muted"> · ${r.host}</span>` : ''}</li>`)}</ul>` : html`<p class="v2-muted">None registered (project.yaml repos).</p>`}</div>
      </div>
      ${t?.error ? html`<p class="v2-warn" role="alert">${t.error}</p>` : ''}
      ${t?.tracker ? html`<ul class="v2-checks" aria-label="Last connection test">${check('Tracker', t.tracker)}${check('Pull requests', t.review)}<li class="v2-muted">tested ${dur(Math.max(0, minutesBetween(t.at, now)))} ago, dry: nothing written</li></ul>` : ''}
    </section>`;
  }) : html`<p class="v2-muted">No project is registered in the Vault.</p>`}</main>`;
}
