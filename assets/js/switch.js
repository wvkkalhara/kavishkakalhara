/* Design choice: Midnight (default) or LCD. Links work without this file; with it the choice is
   remembered, and the plain pages (About, Projects, CV, Certificates, Contact) restyle in place. */
(() => {
  const root = document.documentElement;
  const PATHS = { midnight: '/', lcd: '/lcd/' };
  const save = d => { try { localStorage.setItem('design', d); } catch (e) { /* private mode */ } };
  const isHome = root.hasAttribute('data-home');
  const current = () => root.dataset.design || 'midnight';
  const mark = () => document.querySelectorAll('[data-set-design]').forEach(a => {
    if (a.dataset.setDesign === current()) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
  });
  function choose(design) {
    if (!PATHS[design]) return;
    save(design);
    if (design === current()) return;
    if (isHome) { location.assign(PATHS[design] + (design === 'midnight' ? '?design=midnight' : '') + location.hash); return; }
    const apply = () => { root.dataset.design = design; mark(); };
    if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(apply); else apply();
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-set-design]');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button > 0) return;
    e.preventDefault(); choose(a.dataset.setDesign);
  });
  addEventListener('storage', e => { if (e.key === 'design' && !isHome && PATHS[e.newValue]) { root.dataset.design = e.newValue; mark(); } });
  addEventListener('pageshow', () => { if (isHome) { mark(); return; } try { const s = localStorage.getItem('design'); if (PATHS[s]) root.dataset.design = s; } catch (e) { /* none */ } mark(); });
  mark();
})();
