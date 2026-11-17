/* product-html page script: theme, filters and search, deep links, copy, keys, print, page age. No network, no dependency. */
(function () {
  'use strict';
  var root = document.documentElement;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var norm = function (s) { return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Theme: follows the system until the toggle is used; the choice is kept when storage is available. */
  try { var saved = localStorage.getItem('product-html-theme'); if (saved) root.dataset.theme = saved; } catch (e) { /* no storage */ }
  $$('[data-theme-toggle]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var dark = root.dataset.theme ? root.dataset.theme === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
      root.dataset.theme = dark ? 'light' : 'dark';
      try { localStorage.setItem('product-html-theme', root.dataset.theme); } catch (e) { /* no storage */ }
    });
  });

  /* Page age, appended to the provenance line. */
  var prov = $('[data-generated]');
  var age = $('[data-age]');
  if (prov && age) {
    var d = Math.floor((Date.now() - Date.parse(prov.dataset.generated)) / 86400000);
    if (d >= 0) age.textContent = ' · ' + (d === 0 ? 'today' : d === 1 ? '1 day ago' : d + ' days ago');
  }

  /* Copy: the clipboard when it works (it may not over file), else select the text so Ctrl+C does it. */
  function copy(text, el, done) {
    var fallback = function () {
      var r = document.createRange(); r.selectNodeContents(el);
      var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { fallback(); done(); });
    else { fallback(); done(); }
  }
  $$('[data-copy-link]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var html = btn.innerHTML;
      copy(location.href.split('#')[0] + '#' + btn.dataset.copyLink, btn, function () {
        btn.textContent = 'copied';
        setTimeout(function () { btn.innerHTML = html; }, 1200);
      });
    });
  });
  function copyCmd(el) {
    copy(el.textContent.replace(/`/g, ''), el, function () {
      el.classList.add('copied');
      setTimeout(function () { el.classList.remove('copied'); }, 1200);
    });
  }
  document.addEventListener('click', function (e) { var c = e.target.closest && e.target.closest('code.cmd'); if (c) copyCmd(c); });

  /* Filters and search over the rules of a PRD page. */
  var rules = $$('.rule');
  var q = $('#q');
  var state = { phase: [], step: [], flag: [] };
  function unmark(el) {
    $$('mark', el).forEach(function (m) { m.replaceWith(document.createTextNode(m.textContent)); });
    el.normalize();
  }
  function mark(el, needle) {
    $$('.trig, .resp, .subj, .plain', el).forEach(function (part) {
      var nodes = [];
      var w = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) nodes.push(w.currentNode);
      nodes.forEach(function (n) {
        var t = n.nodeValue; var low = norm(t);
        if (low.length !== t.length) return;
        var i = low.indexOf(needle);
        if (i < 0) return;
        var m = document.createElement('mark');
        var after = n.splitText(i);
        after.splitText(needle.length);
        m.textContent = after.nodeValue;
        after.replaceWith(m);
      });
    });
  }
  function apply() {
    var needle = q ? norm(q.value.trim()) : '';
    var shown = 0;
    rules.forEach(function (r) {
      var ok = (!state.phase.length || state.phase.indexOf(r.dataset.phase) >= 0) &&
        (!state.step.length || state.step.indexOf(r.dataset.step) >= 0) &&
        state.flag.every(function (f) { return f === 'assumed' ? r.dataset.assumed : r.dataset.q; }) &&
        (!needle || norm(r.textContent).indexOf(needle) >= 0);
      r.hidden = !ok;
      if (ok) shown++;
      unmark(r);
      if (ok && needle) mark(r, needle);
    });
    $$('.step').forEach(function (s) {
      var all = $$('.rule', s).length;
      s.hidden = all > 0 && !$$('.rule:not([hidden])', s).length;
    });
    var active = needle || state.phase.length || state.step.length || state.flag.length;
    var count = $('#count'); if (count) count.textContent = shown + ' of ' + rules.length + ' rules';
    var empty = $('#empty'); if (empty) empty.hidden = shown > 0 || !rules.length;
    var clear = $('#clear'); if (clear) clear.hidden = !active;
  }
  function clearAll() {
    state = { phase: [], step: [], flag: [] };
    if (q) q.value = '';
    $$('.fbtn').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
    apply();
  }
  $$('.fbtn').forEach(function (b) {
    b.addEventListener('click', function () {
      var list = state[b.dataset.filter]; var v = b.dataset.value; var i = list.indexOf(v);
      if (i >= 0) list.splice(i, 1); else list.push(v);
      b.setAttribute('aria-pressed', i < 0 ? 'true' : 'false');
      apply();
    });
  });
  if (q) q.addEventListener('input', apply);
  var clear = $('#clear'); if (clear) clear.addEventListener('click', clearAll);
  $$('[data-clear]').forEach(function (b) { b.addEventListener('click', clearAll); });
  var jump = $('#stepjump'); if (jump) jump.addEventListener('change', function () { if (jump.value) location.hash = jump.value; });
  if (window.matchMedia('(max-width: 720px)').matches) { var f = $('#filters'); if (f) f.open = false; }
  apply();

  /* A station focuses its step: the other steps fade. */
  function dim(n) { $$('.step').forEach(function (s) { s.classList.toggle('dim', n !== null && s.dataset.step !== n && s.dataset.step !== ''); }); }
  $$('.station').forEach(function (s) {
    s.addEventListener('mouseenter', function () { dim(s.dataset.step); });
    s.addEventListener('focus', function () { dim(s.dataset.step); });
    s.addEventListener('mouseleave', function () { dim(null); });
    s.addEventListener('blur', function () { dim(null); });
  });

  /* A deep link to a rule opens its details. */
  function openHash() {
    var id = decodeURIComponent(location.hash.slice(1));
    var el = id ? document.getElementById(id) : null;
    if (!el || !el.classList.contains('rule')) return;
    if (el.hidden) clearAll();
    var det = $('details.verify', el); if (det) det.open = true;
    el.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
  }
  window.addEventListener('hashchange', openHash);
  openHash();

  /* The hub: search over every rule, from the embedded index. */
  var hubq = $('#hubq'); var reqs = $('#reqs'); var res = $('#hubres');
  if (hubq && reqs && res) {
    var index = []; try { index = JSON.parse(reqs.textContent); } catch (e) { index = []; }
    hubq.addEventListener('input', function () {
      var needle = norm(hubq.value.trim());
      res.textContent = '';
      res.hidden = !needle;
      if (!needle) return;
      var hits = index.filter(function (r) { return norm(r.id + ' ' + r.text).indexOf(needle) >= 0; });
      hits.slice(0, 30).forEach(function (r) {
        var li = document.createElement('li');
        var head = document.createElement(r.page ? 'a' : 'span');
        if (r.page) head.href = r.page + '#' + r.anchor;
        head.textContent = r.id + '  ' + r.text;
        var where = document.createElement('span'); where.className = 'where';
        where.textContent = r.prd + (r.step ? ' · ' + r.step : '') + (r.phase ? ' · ' + r.phase : '') + (r.page ? '' : ' · not rendered');
        li.appendChild(head); li.appendChild(where); res.appendChild(li);
      });
      if (!hits.length) { var none = document.createElement('li'); none.textContent = 'No rule matches.'; res.appendChild(none); }
      else if (hits.length > 30) { var more = document.createElement('li'); more.textContent = (hits.length - 30) + ' more: narrow the search.'; res.appendChild(more); }
    });
  }

  /* Keys. */
  var keys = $('#keys');
  $$('[data-keys]').forEach(function (b) { b.addEventListener('click', function () { if (keys && keys.showModal) keys.showModal(); }); });
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target;
    if (t.matches && t.matches('input, textarea, select')) {
      if (e.key === 'Escape') { t.value = ''; t.dispatchEvent(new Event('input')); t.blur(); }
      return;
    }
    if (e.key === '/') { var box = q || hubq; if (box) { e.preventDefault(); box.focus(); } }
    else if (e.key === '?') { if (keys && keys.showModal && !keys.open) keys.showModal(); }
    else if (e.key === 'Enter' && t.matches && t.matches('code.cmd')) copyCmd(t);
    else if (e.key === 'j' || e.key === 'k') {
      var vis = rules.filter(function (r) { return !r.hidden && !r.closest('[hidden]'); });
      if (!vis.length) return;
      var cur = t.closest ? t.closest('.rule') : null;
      var at = vis.indexOf(cur);
      var next = vis[e.key === 'j' ? Math.min(at + 1, vis.length - 1) : Math.max(at < 0 ? 0 : at - 1, 0)];
      next.focus({ preventScroll: true });
      next.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
    }
  });

  /* Print: every details open, restored afterwards. */
  var opened = [];
  window.addEventListener('beforeprint', function () { $$('details').forEach(function (d) { if (!d.open) { d.open = true; opened.push(d); } }); });
  window.addEventListener('afterprint', function () { opened.forEach(function (d) { d.open = false; }); opened = []; });
})();
