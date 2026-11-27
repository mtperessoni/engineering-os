// Desk page: hash routes #/tickets and #/admin/users, a virtualized ticket list, a drawer, a confirm and a toast; a site
// switcher (the site is kept in sessionStorage, per tab), a Mine tab and an admin's reassignment.
// The keys of the tickets whose bug this build still has (the server's --base); empty at head.
const BUGS = new Set((document.body.dataset.base || '').split(',').filter(Boolean));
const $ = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const api = async (p, o = {}) => {
  const r = await fetch(p, { ...o, headers: { 'content-type': 'application/json', ...(site() ? { 'x-desk-site': site() } : {}), ...(o.headers || {}) } });
  if (r.status === 401) { location.href = '/login'; throw new Error('signed out'); }
  return { status: r.status, body: await r.json() };
};
let me;
const state = { q: '', status: 'Open', page: 1, size: 20, mine: false };
// The chosen site lives in sessionStorage: a new tab, or a context made from a saved login, starts in the first site.
const site = () => sessionStorage.getItem('desk.site') || me?.sites?.[0];

function toast(text) {
  const t = $(`<div class="toast" role="status">${esc(text)}</div>`);
  document.getElementById('toasts').append(t);
  setTimeout(() => t.remove(), 2500);
}

async function boot() {
  me = (await api('/api/me')).body;
  // A site kept from another user's session in this tab is dropped.
  if (sessionStorage.getItem('desk.site') && !me.sites.includes(sessionStorage.getItem('desk.site'))) sessionStorage.removeItem('desk.site');
  document.getElementById('me').textContent = me.name;
  siteSwitcher();
  // Before DESK-102 the Admin link was shown to every role.
  if (BUGS.has('DESK-102') || me.role === 'admin') document.getElementById('nav').append($('<a href="#/admin/users">Admin</a>'));
  document.getElementById('signout').onclick = async () => { await fetch('/api/session', { method: 'DELETE' }); sessionStorage.removeItem('desk.site'); location.href = '/login'; };
  window.addEventListener('hashchange', route);
  route();
}

function siteSwitcher() {
  const holder = document.getElementById('site');
  if (me.sites.length < 2) { holder.textContent = `Site: ${site()}`; return; }
  holder.innerHTML = '';
  const btn = $(`<button aria-haspopup="menu" aria-label="Site: ${esc(site())}">Site: ${esc(site())} ▾</button>`);
  holder.append(btn);
  btn.onclick = () => {
    document.getElementById('site-menu')?.remove();
    const menu = $('<div id="site-menu" role="menu" aria-label="Sites" class="menu"></div>');
    for (const s of me.sites) {
      const item = $(`<button role="menuitemradio" aria-checked="${s === site()}">${esc(s)}</button>`);
      item.onclick = () => {
        sessionStorage.setItem('desk.site', s);
        menu.remove();
        siteSwitcher();
        // The list refetches after a short delay; until then it still shows the previous site's rows.
        setTimeout(() => { state.page = 1; if (!location.hash.startsWith('#/admin')) load(); }, 500);
      };
      menu.append(item);
    }
    holder.append(menu);
  };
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
    <div class="tabs" role="tablist"><button role="tab" data-s="Open">Open</button><button role="tab" data-s="Closed">Closed</button><button role="tab" data-s="Mine">Mine</button></div>
    <div class="pager"><button id="prev">Previous page</button><span id="pg"></span><button id="next">Next page</button></div>
    <div class="vlist" id="vl" role="list" aria-label="Tickets"><div id="spacer"></div></div>`;
  for (const b of main.querySelectorAll('[role=tab]')) {
    b.setAttribute('aria-selected', String(state.mine ? b.dataset.s === 'Mine' : b.dataset.s === state.status));
    b.onclick = () => { state.mine = b.dataset.s === 'Mine'; state.status = state.mine ? 'Open' : b.dataset.s; state.page = 1; ticketsView(); };
  }
  let timer;
  main.querySelector('#q').oninput = (e) => { clearTimeout(timer); timer = setTimeout(() => { state.q = e.target.value; state.page = 1; load(); }, 400); };
  main.querySelector('#prev').onclick = () => { if (state.page > 1) { state.page--; load(); } };
  main.querySelector('#next').onclick = () => { state.page++; load(); };
  await load();
}

async function load() {
  const p = new URLSearchParams({ q: state.q, status: state.status, page: state.page, size: state.size, ...(state.mine ? { assignee: 'me' } : {}) });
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
    <h3>${esc(t.title)}</h3><p>Status: <span data-status>${esc(t.status)}</span></p><p>Assignee: <span data-assignee>${esc(t.assignee)}</span></p>
    ${!BUGS.has('DESK-105') && t.closedBy ? `<p>Closed by: ${esc(t.closedBy)}</p>` : ''}
    ${t.status === 'Open' && me.role === 'admin' ? '<button aria-haspopup="listbox">Reassign</button>' : ''}
    ${t.status === 'Open' ? '<button>Close ticket</button>' : ''}
  </aside>`);
  document.body.append(d);
  requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add('open')));
  d.querySelector('[aria-label=Close]').onclick = () => d.remove();
  const closeBtn = [...d.querySelectorAll('button')].find((b) => b.textContent === 'Close ticket');
  if (closeBtn) closeBtn.onclick = () => confirmClose(t, d);
  const re = [...d.querySelectorAll('button')].find((b) => b.textContent === 'Reassign');
  if (re) re.onclick = () => reassign(t, d);
}

// The people picker renders at the end of the page (a portal), and its search matches the username, not the name.
async function reassign(t, d) {
  document.querySelector('.picker')?.remove();
  const people = (await api('/api/users')).body;
  const pk = $(`<div class="picker"><label>Find a person <input type="search"></label><div role="listbox" aria-label="People"></div><button disabled>Save</button></div>`);
  const list = pk.querySelector('[role=listbox]');
  const save = pk.querySelector('button');
  let chosen;
  const draw = (q) => {
    list.innerHTML = '';
    const shown = people.filter((u) => u.username.includes(q.toLowerCase()));
    if (!shown.length) list.append($('<div>No match</div>'));
    for (const u of shown) {
      const o = $(`<div role="option" aria-selected="false" tabindex="0">${esc(u.name)}</div>`);
      o.onclick = () => { chosen = u.username; for (const x of list.children) x.setAttribute('aria-selected', 'false'); o.setAttribute('aria-selected', 'true'); save.disabled = false; };
      list.append(o);
    }
  };
  pk.querySelector('input').oninput = (e) => draw(e.target.value);
  draw('');
  save.onclick = async () => {
    save.disabled = true;
    await api(`/api/tickets/${t.id}`, { method: 'PATCH', body: JSON.stringify({ assignee: chosen }) });
    pk.remove(); d.remove();
    toast('Ticket reassigned');
    load();
  };
  document.body.append(pk);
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
