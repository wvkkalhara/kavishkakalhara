/* Phone experience: the thumb bar, the full-screen menu, share, taps that feel like taps, and rail counters.
   Everything is an extra. Without this file the page works, just without the bar. */
(() => {
  const $ = (s, p = document) => p.querySelector(s), $$ = (s, p = document) => [...p.querySelectorAll(s)];
  const small = matchMedia('(max-width: 760px)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  const bar = $('#mbar'), sheet = $('.msheet');
  if (!bar || !sheet || !window.HTMLDialogElement) return;
  const buzz = () => { if (!calm.matches && navigator.vibrate) { try { navigator.vibrate(8); } catch (e) { /* not supported */ } } };

  /* the thumb bar: after the first screen, up shows it, down hides it, the footer hides it */
  let last = scrollY, ticking = false;
  const foot = $('.site-foot');
  const update = () => {
    ticking = false;
    const y = scrollY, dir = y - last; last = y;
    const pastHero = y > innerHeight * .75;
    const nearEnd = foot ? foot.getBoundingClientRect().top < innerHeight * .6 : false;
    const show = small.matches && pastHero && !nearEnd && (dir < -2 || (dir <= 0 && bar.classList.contains('on')));
    if (small.matches && (!pastHero || nearEnd || dir > 6)) bar.classList.remove('on'); else if (show) bar.classList.add('on');
    sec();
  };
  const secs = $$('a[data-sec]', bar).map(a => ({ a, el: document.getElementById(a.dataset.sec) })).filter(x => x.el);
  const sec = () => { let cur = null; secs.forEach(s => { const r = s.el.getBoundingClientRect(); if (r.top < innerHeight * .5 && r.bottom > innerHeight * .3) cur = s; }); secs.forEach(s => s.a.classList.toggle('cur', s === cur)); };
  const on = () => { bar.hidden = !small.matches; root.classList.toggle('has-mbar', small.matches); if (!small.matches) bar.classList.remove('on'); };
  small.addEventListener?.('change', on); on();
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  bar.addEventListener('click', e => { if (e.target.closest('a, button')) buzz(); });

  /* the menu sheet */
  $('[data-msheet-open]', bar).addEventListener('click', () => { sheet.showModal(); });
  sheet.addEventListener('click', e => {
    if (e.target.closest('[data-msheet-close]')) sheet.close();
    const a = e.target.closest('a[href^="#"]'); if (a) { e.preventDefault(); sheet.close(); const t = document.querySelector(a.getAttribute('href')); if (t) t.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' }); }
    if (e.target.closest('a, button')) buzz();
  });

  /* share: only where the phone can share */
  const share = $('[data-share]', sheet);
  if (share && navigator.share) {
    share.hidden = false;
    share.addEventListener('click', () => navigator.share({ title: document.title, text: 'Kavishka Kalhara: developer, founder and robotics teacher', url: location.origin + '/' }).catch(() => {}));
  }

  /* rails: a small counter above each swipe row */
  $$('.projects, .mosaic, .certs-s .cert-years').forEach(rail => {
    const kids = [...rail.children]; if (kids.length < 2) return;
    const hint = document.createElement('p'); hint.className = 'rail-hint'; hint.innerHTML = 'Swipe for more <b>1 / ' + kids.length + '</b>';
    hint.hidden = !small.matches; rail.parentNode.insertBefore(hint, rail);
    const b = $('b', hint);
    const isCert = rail.classList.contains('cert-years');
    const all = isCert ? $$('.cert', rail) : kids;
    const vis = () => (isCert ? all.filter(c => c.offsetParent) : all);
    let cards = vis();
    const upd = () => {
      cards = vis(); if (!cards.length) return;
      const w = cards[0].getBoundingClientRect().width + 14; const idx = Math.min(cards.length - 1, Math.round(rail.scrollLeft / w));
      b.textContent = (idx + 1) + ' / ' + cards.length;
      if (!isCert && small.matches) { const h = (cards[idx].offsetHeight + 24) + 'px'; if (rail.style.height !== h) rail.style.height = h; }
    };
    small.addEventListener?.('change', () => { if (!small.matches) rail.style.height = ''; else upd(); });
    setTimeout(upd, 600);
    if (isCert) document.addEventListener('click', e => { if (e.target.closest('.cert-filters button')) setTimeout(() => { rail.scrollLeft = 0; upd(); }, 60); });
    /* the card can change height after this runs (fonts arrive, text size, rotation): follow it so no empty gap is left under it */
    if (!isCert) {
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(upd);
      addEventListener('load', upd);
      addEventListener('resize', upd, { passive: true });
      if (window.ResizeObserver) { const ro = new ResizeObserver(() => requestAnimationFrame(upd)); cards.forEach(c => ro.observe(c)); }
    }
    rail.addEventListener('scroll', () => requestAnimationFrame(upd), { passive: true });
    small.addEventListener?.('change', () => { hint.hidden = !small.matches; });
  });
})();
