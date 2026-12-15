/* Footer and numbers strip: the Sri Lanka clock, count-up numbers, the Midnight name light and the LCD voice.
   Without this file the footer is complete; the clock simply shows a dash. */
(() => {
  const $$ = (s, p = document) => [...p.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), fine = matchMedia('(hover: hover) and (pointer: fine)');
  const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Colombo', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  const now = () => fmt.format(new Date());
  const clocks = $$('[data-foot-clock]');
  const tick = () => { const t = now(); clocks.forEach(c => { c.textContent = t; }); };
  if (clocks.length) { tick(); setInterval(tick, 1000); }

  /* numbers count up once when they come into view */
  const nums = $$('.glance [data-count]');
  if (nums.length && 'IntersectionObserver' in window && !calm.matches) {
    const run = el => {
      const end = parseFloat(el.dataset.count), dec = (el.dataset.count.split('.')[1] || '').length, t0 = performance.now();
      const step = n => { const p = Math.min((n - t0) / 1100, 1), k = 1 - Math.pow(1 - p, 3); el.textContent = (end * k).toFixed(dec); if (p < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    };
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); run(e.target); } }), { threshold: .6 });
    nums.forEach(n => io.observe(n));
  }

  /* Midnight: the pointer lights the giant name */
  const mark = document.querySelector('.sf-mark');
  if (mark && fine.matches && !calm.matches) {
    const foot = mark.closest('.site-foot'); let raf = 0, x = 0, y = 0;
    foot.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const r = mark.getBoundingClientRect(); x = e.clientX - r.left; y = e.clientY - r.top;
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; mark.style.setProperty('--mx', x + 'px'); mark.style.setProperty('--my', y + 'px'); });
    }, { passive: true });
    foot.addEventListener('pointerleave', () => { mark.style.removeProperty('--mx'); mark.style.removeProperty('--my'); });
  }

  /* LCD: the footer display talks */
  const box = document.querySelector('[data-foot-lcd]');
  if (box) {
    const start = () => {
      if (!window.LCD || !window.LCD.create) return;
      const lcd = window.LCD.create(16, 2); box.append(lcd.svg); box.hidden = false;
      const pad = s => (s + ' '.repeat(16)).slice(0, 16);
      const msgs = [['THANK YOU FOR', 'VISITING'], ['OPEN TO', 'INTERNSHIPS'], ['REMOTE WORK', 'WELCOME'], ['SRI LANKA TIME', null], ['LETS BUILD', 'SOMETHING']];
      let i = 0;
      const paint = () => { const m = msgs[i]; lcd.write([pad(m[0]), pad(m[1] === null ? now() : m[1])]); };
      paint();
      if (!calm.matches) { setInterval(() => { i = (i + 1) % msgs.length; paint(); }, 2800); setInterval(() => { if (msgs[i][1] === null) paint(); }, 1000); }
    };
    if (document.readyState === 'complete') start(); else addEventListener('load', start);
  }
})();
