/* Certificate wall: filters and a viewer with download. Without this file every picture is a plain link. */
(() => {
  const $$ = (s, p = document) => [...p.querySelectorAll(s)];
  const grid = document.querySelector('.cert-years') || document.querySelector('.cert-grid'); if (!grid || !window.HTMLDialogElement) return;
  const items = $$('.cert', grid);
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), fine = matchMedia('(hover: hover) and (pointer: fine)');
  const bar = document.querySelector('.cert-filters');
  if (bar) { bar.hidden = false; bar.addEventListener('click', e => {
    const b = e.target.closest('button[data-f]'); if (!b) return;
    $$('button', bar).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    items.forEach(li => { li.hidden = b.dataset.f !== 'all' && li.dataset.g !== b.dataset.f; });
    $$('.cert-year').forEach(y => { y.hidden = !$$('.cert', y).some(li => !li.hidden); });
  }); }
  const dlg = document.createElement('dialog'); dlg.className = 'cert-view'; dlg.setAttribute('aria-label', 'Certificate');
  dlg.innerHTML = '<div class="cv-body"><img alt=""><div class="cv-info"><h3></h3><p class="cv-issuer"></p><p class="cv-detail"></p><div class="cv-actions"><a class="dl" download>Download picture</a><a class="all" href="/assets/Kavishka_Kalhara_Certificates.pdf" download>All certificates (PDF)</a><button type="button" data-prev>Previous</button><button type="button" data-next>Next</button><button type="button" data-close>Close</button></div></div></div>';
  document.body.append(dlg);
  const q = s => dlg.querySelector(s); let cur = 0;
  const visible = () => items.filter(li => !li.hidden);
  function show(i) {
    const list = visible(); cur = (i + list.length) % list.length; const a = list[cur].querySelector('a[data-cert]');
    q('img').src = a.href; q('img').alt = 'Certificate: ' + a.dataset.title; q('h3').textContent = a.dataset.title;
    q('.cv-issuer').textContent = a.dataset.year + ', ' + a.dataset.issuer; q('.cv-detail').textContent = a.dataset.detail;
    const d = q('.dl'); d.href = a.href; d.setAttribute('download', 'Kavishka_Kalhara_' + a.dataset.cert + '.jpg');
  }
  grid.addEventListener('click', e => { const a = e.target.closest('a[data-cert]'); if (!a || e.ctrlKey || e.metaKey) return; e.preventDefault(); show(visible().indexOf(a.closest('.cert'))); if (!dlg.open) { dlg.showModal(); document.documentElement.classList.add('dlg-open'); } });
  dlg.addEventListener('close', () => document.documentElement.classList.remove('dlg-open'));
  dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); if (e.target.closest('[data-prev]')) show(cur - 1); if (e.target.closest('[data-next]')) show(cur + 1); });
  dlg.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') show(cur - 1); if (e.key === 'ArrowRight') show(cur + 1); });

  /* flashlight (Midnight) and tilt (both): only with a mouse and when motion is welcome */
  const sec = grid.closest('.certs-s');
  if (sec && fine.matches && !calm.matches) {
    const mid = document.documentElement.dataset.design === 'midnight';
    let raf = 0, px = 0, py = 0;
    const paint = () => { raf = 0; items.forEach(li => { if (li.hidden) return; const r = li.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return; li.firstElementChild.style.setProperty('--x', (px - r.left) + 'px'); li.firstElementChild.style.setProperty('--y', (py - r.top) + 'px'); }); };
    if (mid) { sec.classList.add('spot'); sec.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; px = e.clientX; py = e.clientY; if (!raf) raf = requestAnimationFrame(paint); }, { passive: true }); }
    if (mid) items.forEach(li => {
      li.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const r = li.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; li.classList.add('tilt'); li.style.transform = `perspective(700px) rotateY(${(x * 9).toFixed(1)}deg) rotateX(${(-y * 9).toFixed(1)}deg) translateY(-5px)`; });
      li.addEventListener('pointerleave', () => { li.classList.remove('tilt'); li.style.transform = ''; });
    });
  }

  const design = document.documentElement.dataset.design;

  /* Midnight: an evidence board. Every certificate is pinned, and one red thread runs through the years. */
  if (sec && design === 'midnight') {
    const wrap = $$('.cert-years', sec)[0], NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path');
    svg.setAttribute('class', 'thread'); svg.setAttribute('aria-hidden', 'true'); svg.append(path); wrap.prepend(svg);
    const wide = matchMedia('(min-width: 900px)'); let shown = false, timer = 0;
    const draw = () => {
      sec.classList.toggle('board', wide.matches);
      if (!wide.matches) { path.setAttribute('d', ''); return; }
      const wr = wrap.getBoundingClientRect();
      const list = items.filter(li => !li.hidden).sort((a, b) => +a.firstElementChild.dataset.year - +b.firstElementChild.dataset.year);
      const pts = list.map(li => { const r = li.getBoundingClientRect(); return [r.left + r.width / 2 - wr.left, r.top - wr.top + 6]; });
      svg.setAttribute('width', wr.width); svg.setAttribute('height', wr.height); svg.setAttribute('viewBox', `0 0 ${wr.width} ${wr.height}`);
      let d = '';
      pts.forEach((p, i) => { if (!i) { d += `M${p[0].toFixed(1)} ${p[1].toFixed(1)}`; return; } const q = pts[i - 1]; d += ` Q${((p[0] + q[0]) / 2).toFixed(1)} ${(Math.max(p[1], q[1]) + Math.min(110, Math.abs(p[0] - q[0]) * .16 + 36)).toFixed(1)} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`; });
      path.setAttribute('d', d);
      const len = path.getTotalLength(); path.style.strokeDasharray = len;
      if (!shown) path.style.strokeDashoffset = calm.matches ? 0 : len; else path.style.strokeDashoffset = 0;
    };
    const later = () => { clearTimeout(timer); timer = setTimeout(draw, 80); };
    items.forEach((li, i) => li.style.setProperty('--r', ['-1.6deg', '1.2deg', '-.6deg', '1.7deg', '-1deg'][i % 5]));
    draw(); addEventListener('resize', later); addEventListener('load', later); bar && bar.addEventListener('click', () => setTimeout(draw, 60));
    if (window.ResizeObserver) new ResizeObserver(later).observe(wrap);
    if ('IntersectionObserver' in window) { const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { o.disconnect(); shown = true; path.style.strokeDashoffset = 0; } }, { threshold: .08 }); o.observe(wrap); }
  }

  /* LCD: a live display reads out each certificate under the pointer, and the wall hangs on jumper wires. */
  if (sec && design === 'lcd') {
    const start = () => {
      if (!window.LCD || !window.LCD.create) return;
      const box = document.createElement('div'); box.className = 'module cert-lcd';
      const lcd = window.LCD.create(16, 2); box.append(lcd.svg);
      const first = bar || wrapFirst(); (first.parentNode).insertBefore(box, first);
      const idle = [String(items.length) + ' CERTIFICATES', '2019 TO 2026'];
      let timer = 0, line = idle, off = 0;
      const pad = s => (s + ' '.repeat(16)).slice(0, 16);
      const paint = () => { lcd.write([pad(line[0]), pad(line[1].length > 16 ? (line[1] + '   ' + line[1]).slice(off, off + 16) : line[1])]); };
      const set = (a, b) => { clearTimeout(timer); line = [a, b]; off = 0; paint(); if (b.length > 16 && !calm.matches) { const tick = () => { off = (off + 1) % (b.length + 3); paint(); timer = setTimeout(tick, 260); }; timer = setTimeout(tick, 700); } };
      paint();
      items.forEach(li => {
        const a = li.firstElementChild, on = () => set(a.dataset.year + ' ' + li.dataset.g.toUpperCase(), a.dataset.title.replace(/[^\x20-\x7e]/g, ''));
        li.addEventListener('pointerenter', on); li.addEventListener('focusin', on);
        const out = () => set(idle[0], idle[1]); li.addEventListener('pointerleave', out); li.addEventListener('focusout', out);
      });
    };
    const wrapFirst = () => $$('.cert-years', sec)[0];
    if (document.readyState === 'complete') start(); else addEventListener('load', start);
  }
})();
