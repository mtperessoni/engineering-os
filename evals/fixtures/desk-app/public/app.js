// Desk page: hash routes #/tickets and #/admin/users, a virtualized ticket list, a drawer, a confirm and a toast.
const BASE = document.body.dataset.base === '1';
const $ = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const api = async (p, o = {}) => {
  const r = await fetch(p, { ...o, headers: { 'content-type': 'application/json', ...(o.headers || {}) } });
  if (r.status === 401) { location.href = '/login'; throw new Error('signed out'); }
  return { status: r.status, body: await r.json() };
};
let me;
const state = { q: '', status: 'Open', page: 1, size: 20 };

function toast(text) {
  const t = $(`<div class="toast" role="status">${esc(text)}</div>`);
  document.getElementById('toasts').append(t);
  setTimeout(() => t.remove(), 2500);
}

async function boot() {
  me = (await api('/api/me')).body;
  document.getElementById('me').textContent = me.name;
  // Before DESK-102 the Admin link was shown to every role.
  if (BASE || me.role === 'admin') document.getElementById('nav').append($('<a href="#/admin/users">Admin</a>'));
  document.getElementById('signout').onclick = async () => { await fetch('/api/session', { method: 'DELETE' }); location.href = '/login'; };
  window.addEventListener('hashchange', route);
  route();
}

function route() {
  if (location.hash.startsWith('#/admin/users')) return users();
  return ticketsView();
}

async function users() {
  const main = document.getElementById('main');
  main.innerHTML = '<h2>Users</h2><p>Loading…</p>';
  const { status, body } = await api('/api/users');
  if (status === 403) { main.innerHTML = '<h2>Users</h2><p role="alert">You do not have access to this page.</p>'; return; }
  main.innerHTML = '<h2>Users</h2>';
  const table = $('<table><thead><tr><th>Name</th><th>Username</th><th>Role</th></tr></thead><tbody></tbody></table>');
  for (const u of body) table.querySelector('tbody').append($(`<tr><td>${esc(u.name)}</td><td>${esc(u.username)}</td><td>${esc(u.role)}</td></tr>`));
  main.append(table);
}

async function ticketsView() {
  const main = document.getElementById('main');
  main.innerHTML = `<h2>Tickets</h2>
    <label>Search tickets <input id="q" type="search" value="${esc(state.q)}"></label>
    <div class="tabs" role="tablist"><button role="tab" data-s="Open">Open</button><button role="tab" data-s="Closed">Closed</button></div>
    <div class="pager"><button id="prev">Previous page</button><span id="pg"></span><button id="next">Next page</button></div>
    <div class="vlist" id="vl" role="list" aria-label="Tickets"><div id="spacer"></div></div>`;
  for (const b of main.querySelectorAll('[role=tab]')) {
    b.setAttribute('aria-selected', String(b.dataset.s === state.status));
    b.onclick = () => { state.status = b.dataset.s; state.page = 1; ticketsView(); };
  }
  let timer;
  main.querySelector('#q').oninput = (e) => { clearTimeout(timer); timer = setTimeout(() => { state.q = e.target.value; state.page = 1; load(); }, 400); };
  main.querySelector('#prev').onclick = () => { if (state.page > 1) { state.page--; load(); } };
  main.querySelector('#next').onclick = () => { state.page++; load(); };
  await load();
}

async function load() {
  const p = new URLSearchParams({ q: state.q, status: state.status, page: state.page, size: state.size });
  const { body } = await api(`/api/tickets?${p}`);
  const pages = Math.max(1, Math.ceil(body.total / state.size));
  if (state.page > pages) { state.page = pages; return load(); }
  document.getElementById('pg').textContent = `Page ${state.page} of ${pages}`;
  document.getElementById('prev').disabled = state.page <= 1;
  document.getElementById('next').disabled = state.page >= pages;
  renderList(body.items);
}

// Only the rows in view (plus two) are in the DOM: a row further down exists only after the list scrolls to it.
function renderList(items) {
  const vl = document.getElementById('vl');
  const spacer = document.getElementById('spacer');
  spacer.style.height = `${items.length * 40}px`;
  const draw = () => {
    for (const r of vl.querySelectorAll('.vrow')) r.remove();
    const first = Math.floor(vl.scrollTop / 40);
    for (let i = Math.max(0, first - 2); i < Math.min(items.length, first + 8); i++) {
      const t = items[i];
      const row = $(`<div class="vrow" role="listitem" style="top:${i * 40}px">${esc(t.title)} · ${esc(t.status)}</div>`);
      row.onclick = () => drawer(t);
      vl.append(row);
    }
    if (!items.length) vl.append($('<div class="vrow" role="listitem">No tickets</div>'));
  };
  vl.scrollTop = 0;
  vl.onscroll = draw;
  draw();
}

function drawer(t) {
  document.querySelector('.drawer')?.remove();
  const d = $(`<aside class="drawer" role="dialog" aria-label="Ticket ${t.id}">
    <button aria-label="Close">×</button>
    <h3>${esc(t.title)}</h3><p>Status: <span data-status>${esc(t.status)}</span></p><p>Assignee: ${esc(t.assignee)}</p>
    ${t.status === 'Open' ? '<button>Close ticket</button>' : ''}
  </aside>`);
  document.body.append(d);
  requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add('open')));
  d.querySelector('[aria-label=Close]').onclick = () => d.remove();
  const closeBtn = [...d.querySelectorAll('button')].find((b) => b.textContent === 'Close ticket');
  if (closeBtn) closeBtn.onclick = () => confirmClose(t, d);
}

function confirmClose(t, d) {
  const m = $(`<div class="modal"><div role="alertdialog" aria-label="Close this ticket?"><p>Close this ticket?</p><button>Cancel</button> <button>Yes, close</button></div></div>`);
  document.body.append(m);
  const [cancel, yes] = m.querySelectorAll('button');
  cancel.onclick = () => m.remove();
  yes.onclick = async () => {
    yes.disabled = true;
    await api(`/api/tickets/${t.id}/close`, { method: 'POST' });
    m.remove(); d.remove();
    toast('Ticket closed');
    load();
  };
}

boot();
