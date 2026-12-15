/* Design choice: Midnight (default) or LCD. The links work without this file; with it the choice is
   remembered, and pages other than the two home pages change in place. */
(() => {
  const root = document.documentElement;
  const DESIGNS = ['midnight', 'lcd'];
  const save = d => { try { localStorage.setItem('design', d); } catch (e) { /* private mode */ } };
  const saved = () => { try { return localStorage.getItem('design'); } catch (e) { return null; } };
  const isHome = root.hasAttribute('data-home');
  const current = () => root.dataset.design || 'midnight';

  const mark = () => document.querySelectorAll('[data-set-design]').forEach(a => {
    if (a.dataset.setDesign === current()) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  });

  function choose(design) {
    if (!DESIGNS.includes(design)) return;
    save(design);
    if (design === current()) return;
    if (isHome) { location.assign(design === 'lcd' ? '/lcd/' + location.hash : '/?design=midnight' + location.hash); return; }
    const apply = () => { root.dataset.design = design; mark(); dispatchEvent(new CustomEvent('designchange', { detail: design })); };
    if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(apply);
    else apply();
  }

  document.addEventListener('click', e => {
    const a = e.target.closest('[data-set-design]');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button > 0) return;
    e.preventDefault();
    choose(a.dataset.setDesign);
  });
  addEventListener('storage', e => { if (e.key === 'design' && !isHome && DESIGNS.includes(e.newValue)) { root.dataset.design = e.newValue; mark(); } });
  addEventListener('pageshow', () => { const s = saved(); if (!isHome && DESIGNS.includes(s)) root.dataset.design = s; mark(); });
  mark();
  window.Design = { choose, current };
})();
