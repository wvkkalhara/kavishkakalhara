/* Shared extras: broken-picture fallback, offline copy, automatic updates, faster-feeling navigation. Pages work without this file. */
(() => {
  const fallback = img => {
    if (img.dataset.failed) return; img.dataset.failed = '1';
    const label = (img.alt || 'Picture unavailable').replace(/[<>&"']/g, '');
    img.src = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500"><rect width="100%" height="100%" fill="#14110f"/><text x="50%" y="50%" fill="#f1ece3" font-family="sans-serif" font-size="24" text-anchor="middle">' + label + '</text></svg>');
  };
  document.addEventListener('error', e => { if (e.target.tagName === 'IMG') fallback(e.target); }, true);
  /* ---- a small notice at the bottom: new version, offline ---- */
  let pill, pillTimer;
  const notice = (text, label, act, ms) => {
    clearTimeout(pillTimer);
    if (!pill) { pill = document.createElement('div'); pill.className = 'kk-pill'; pill.setAttribute('role', 'status'); document.body.append(pill); }
    const span = document.createElement('span'); span.textContent = text; pill.replaceChildren(span);
    if (label) { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onclick = act; pill.append(b); }
    requestAnimationFrame(() => pill.classList.add('on'));
    if (ms) pillTimer = setTimeout(() => pill.classList.remove('on'), ms);
  };
  const reload = () => location.reload();
  addEventListener('offline', () => notice('You are offline. Pages you opened before still work.', '', null, 5000));

  /* ---- offline copy and automatic updates ---- */
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) {
    const sw = navigator.serviceWorker;
    let had = !!sw.controller;                  // true when an earlier visit already installed it
    const warm = worker => {
      if (!worker || (navigator.connection && navigator.connection.saveData)) return;
      const urls = performance.getEntriesByType('resource').map(r => r.name).filter(n => n.startsWith(location.origin));
      worker.postMessage({ type: 'warm', urls: [...new Set([location.href, ...urls])] });
    };
    sw.addEventListener('controllerchange', () => { if (had) notice('A newer version of the site is ready.', 'Refresh', reload); had = true; });
    sw.addEventListener('message', e => {
      if (e.data && e.data.type === 'updated' && e.data.path === location.pathname) notice('This page was updated.', 'Refresh', reload);
    });
    addEventListener('online', () => { if (pill) pill.classList.remove('on'); sw.getRegistration().then(r => r && r.update()).catch(() => {}); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) warm(sw.controller); });
    addEventListener('load', () => setTimeout(() => {
      sw.register('/sw.js').then(reg => {
        document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
        sw.ready.then(r => warm(r.active));
      }).catch(() => {});
    }, 1200));
  }

  /* ---- the next page is fetched while the finger is still coming down ---- */
  const asked = new Set();
  const ahead = a => {
    if (!a || a.origin !== location.origin || a.target || a.hasAttribute('download') || a.pathname === location.pathname || asked.has(a.pathname)) return;
    if (/\.[a-z0-9]+$/i.test(a.pathname)) return;
    const c = navigator.connection;
    if (c && (c.saveData || /2g/.test(c.effectiveType))) return;
    asked.add(a.pathname);
    fetch(a.pathname, { credentials: 'same-origin' }).catch(() => {});
  };
  const link = e => e.target.closest && e.target.closest('a[href]');
  document.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') ahead(link(e)); }, { passive: true });
  document.addEventListener('touchstart', e => ahead(link(e)), { passive: true });

  /* ---- a thin bar if a page takes more than a blink to open ---- */
  let bar, barTimer;
  document.addEventListener('click', e => {
    const a = link(e);
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target || a.hasAttribute('download') || a.origin !== location.origin || (a.pathname === location.pathname && a.hash)) return;
    barTimer = setTimeout(() => {
      if (e.defaultPrevented) return;            // another script (the design switch) handled the click
      bar = bar || Object.assign(document.createElement('i'), { className: 'kk-bar' });
      bar.className = 'kk-bar'; document.body.append(bar); void bar.offsetWidth; bar.classList.add('go');
      setTimeout(() => bar.remove(), 8000);
    }, 140);
  });
  addEventListener('pageshow', () => { clearTimeout(barTimer); if (bar) bar.remove(); });

  /* ---- pictures that are still on their way show a soft shimmer, then fade in ---- */
  document.querySelectorAll('img[loading="lazy"]').forEach(img => {
    if (img.complete) return;
    img.classList.add('kk-wait');
    const done = () => { img.classList.remove('kk-wait'); img.classList.add('kk-in'); };
    img.addEventListener('load', done, { once: true });
    img.addEventListener('error', done, { once: true });
  });
})();
