// Playbook PRD site: filters. Copied by tools/prd/build.mjs to <out>/assets/prd.js.
(function () {
  'use strict';
  const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  function wire(input, select, selector, countEl) {
    const items = () => Array.from(document.querySelectorAll(selector));
    const apply = () => {
      const q = input ? norm(input.value.trim()) : '';
      const g = select ? select.value : '';
      let shown = 0;
      const all = items();
      for (const el of all) {
        const ok = (!q || norm(el.textContent).includes(q)) && (!g || el.dataset.group === g);
        el.hidden = !ok;
        if (ok) shown++;
      }
      if (countEl) countEl.textContent = `${shown} of ${all.length}`;
    };
    if (input) input.addEventListener('input', apply);
    if (select) select.addEventListener('change', apply);
    apply();
  }

  // The all-rules page.
  const input = document.querySelector('[data-filter]');
  if (input) {
    const sel = input.getAttribute('data-filter');
    wire(input, document.querySelector(`[data-group-filter="${sel}"]`), sel, document.querySelector(`[data-count="${sel}"]`));
  }

  // Light or dark theme, remembered per browser when storage is available.
  const toggle = document.querySelector('[data-theme-toggle]');
  if (toggle) {
    toggle.addEventListener('click', () => {
      const root = document.documentElement;
      const dark = root.dataset.theme ? root.dataset.theme === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
      root.dataset.theme = dark ? 'light' : 'dark';
      try { localStorage.setItem('prd-theme', root.dataset.theme); } catch (e) { /* storage unavailable */ }
    });
  }

  // Any page with several rule or gate cards gets a filter above the first group of cards.
  const cards = document.querySelectorAll('.rule, .gate');
  const first = document.querySelector('.rules, .gates');
  if (!input && cards.length >= 6 && first) {
    const box = document.createElement('div');
    box.className = 'filters';
    box.innerHTML = '<input type="search" placeholder="Filter the rules on this page" aria-label="Filter rules"><span class="count"></span>';
    first.parentNode.insertBefore(box, first);
    wire(box.querySelector('input'), null, '.rule, .gate', box.querySelector('.count'));
  }
})();
