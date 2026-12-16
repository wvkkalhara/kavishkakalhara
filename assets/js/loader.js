/* Opening screen controller. If anything here fails the screen is removed, so nobody is ever stuck on it. */
(() => {
  const el = document.getElementById('kk-loader'), root = document.documentElement;
  if (!el) return;
  if (!root.classList.contains('kk-load')) { el.remove(); return; }
  const lcd = el.classList.contains('kk-lcd');
  const fill = el.querySelector('.kkl-fill'), num = el.querySelector('[data-n]'), row = el.querySelector('[data-bar]');
  const cells = row ? [...row.children] : [], NAME = [...el.querySelectorAll('[data-name] b')];
  const t0 = performance.now(), MIN = lcd ? 1900 : 1700, MAX = 4400;
  let ready = document.readyState === 'complete', done = false, p = 0, shown = -1;
  if (!ready) addEventListener('load', () => { ready = true; });

  const draw = v => {
    if (fill) fill.style.transform = 'scaleX(' + v.toFixed(3) + ')';
    const pct = Math.round(v * 100);
    if (num) num.textContent = String(pct).padStart(3, '0');
    if (lcd) {
      const n = Math.round(v * 8), word = 'LOADING ';
      if (n !== shown) {
        shown = n;
        cells.forEach((c, i) => { c.textContent = i < 8 ? word[i] : (i - 8 < n ? '█' : '·'); c.className = 'on'; });
      }
    }
  };
  const finish = () => {
    if (done) return; done = true;
    el.classList.add('kk-out');
    root.classList.add('kk-go');
    window.dispatchEvent(new Event('kk-loader-out'));
    setTimeout(() => {
      el.remove(); root.classList.remove('kk-load');
      try { sessionStorage.setItem('kk-seen', '1'); } catch (e) { /* private window */ }
      window.dispatchEvent(new Event('kk-loader-done'));
    }, 950);
  };
  /* the name types in on the LCD, letter by letter */
  if (lcd) NAME.forEach((c, i) => setTimeout(() => { c.className = 'on'; if (NAME[i + 1]) NAME[i + 1].classList.add('cur'); }, 250 + i * 70));

  const tick = now => {
    try {
      const t = now - t0, k = Math.min(1, t / MIN), eased = 1 - Math.pow(1 - k, 3);
      const cap = ready ? 1 : 0.9 + Math.min(0.09, Math.max(0, t - MIN) / 40000);
      p = Math.max(p, Math.min(cap, eased));
      draw(p);
      if (ready && t >= MIN && p >= 0.999) { draw(1); setTimeout(finish, 220); return; }
      if (t > MAX) { finish(); return; }
      requestAnimationFrame(tick);
    } catch (e) { finish(); }
  };
  requestAnimationFrame(tick);
  /* keyboard: Tab must not wander into the hidden page; Enter, Space or Escape skips */
  addEventListener('keydown', e => {
    if (done || !root.classList.contains('kk-load')) return;
    if (e.key === 'Tab') e.preventDefault();
    else if ((e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') && performance.now() - t0 > 900) { e.preventDefault(); finish(); }
  }, true);
  el.addEventListener('click', () => { if (performance.now() - t0 > 900) finish(); });
  setTimeout(finish, MAX + 800);   // last resort
})();
