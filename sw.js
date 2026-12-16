/* Offline copy and instant loading. build_site.py fills in the version and the file list and writes this to website/sw.js.
   A changed sw.js is what tells browsers to fetch the new version, so the version is a hash of every file on the site. */
const VERSION = 'kk-64fa268626';   // pages, styles and scripts: replaced on every deploy
const MEDIA = 'kk-media';           // fonts, pictures, PDFs: kept between deploys and refreshed whenever they are seen again
const CORE = ["/", "/lcd/", "/about/", "/projects/", "/certificates/", "/cv/", "/contact/", "/offline/", "/projects/english-genius/", "/projects/minute-page/", "/projects/campusflow/", "/projects/kavi-tyre-trading/", "/projects/enerfab/", "/assets/css/fonts.css", "/assets/css/loader.css", "/assets/js/loader.js", "/assets/css/switch.css", "/assets/css/pages.css", "/assets/css/certs.css", "/assets/css/certs-home.css", "/assets/css/footer.css", "/assets/css/mobile.css", "/assets/midnight/styles.css", "/assets/lcd/style.css", "/assets/js/site.js", "/assets/js/switch.js", "/assets/js/pages.js", "/assets/js/certs.js", "/assets/js/footer.js", "/assets/js/mobile.js", "/assets/midnight/main.js", "/assets/lcd/lcd.js", "/assets/lcd/app.js", "/assets/fonts/big-shoulders-display-latin.woff2", "/assets/fonts/schibsted-grotesk-latin.woff2", "/assets/fonts/bricolage-grotesque-latin.woff2", "/assets/img/hero-studio.webp", "/assets/img/portrait-cutout.webp", "/assets/midnight/portrait.webp", "/assets/icons/icon-192.png", "/site.webmanifest", "/assets/img/award.webp", "/assets/img/speaking.webp", "/assets/img/expo1.webp", "/assets/img/announcing.webp", "/assets/img/cv-1.webp", "/assets/img/cv-2.webp", "/assets/img/englishgenius.webp", "/assets/img/minutepage.webp", "/assets/img/campusflow.webp", "/assets/img/kavityre.webp", "/assets/img/enerfab.webp", "/assets/img/englishgenius-960.webp", "/assets/img/minutepage-960.webp", "/assets/img/campusflow-960.webp", "/assets/img/kavityre-960.webp", "/assets/img/enerfab-960.webp", "/assets/certs/idea-expo-2019-t.webp", "/assets/certs/ratak-watina-pothak-2020-t.webp", "/assets/certs/ratak-watina-pothak-zone-t.webp", "/assets/certs/codefest-2020-t.webp", "/assets/certs/codefest-2021-merit-t.webp", "/assets/certs/unesco-society-t.webp", "/assets/certs/unesco-editor-letter-t.webp", "/assets/certs/venturex-2024-t.webp", "/assets/certs/codefest-2024-t.webp", "/assets/certs/best-school-entrepreneur-2025-t.webp", "/assets/certs/venturex-2025-t.webp", "/assets/certs/oratory-divisional-2025-t.webp", "/assets/certs/oratory-zonal-2025-t.webp", "/assets/certs/bizteen-2025-t.webp", "/assets/certs/english-day-2026-oratory-t.webp", "/assets/certs/english-day-2026-writing-t.webp", "/assets/certs/youth-awards-2026-divisional-t.webp", "/assets/certs/youth-awards-2026-district-t.webp"];
const OFFLINE = '/offline/';

const isPage = u => !/\.[a-z0-9]+$/i.test(u.pathname);
const isMedia = u => /\.(?:woff2?|webp|jpe?g|png|gif|avif|svg|ico|pdf|webmanifest|mp4|webm)$/i.test(u.pathname);
const bucket = u => (isMedia(u) ? MEDIA : VERSION);
const key = u => (isPage(u) ? u.origin + (u.pathname.endsWith('/') ? u.pathname : u.pathname + '/') : u.href);   // /?design=lcd and /?utm=x share one saved page
const good = r => !!r && r.status === 200 && !r.redirected && r.type !== 'opaqueredirect';
const tell = async msg => { for (const c of await self.clients.matchAll({ type: 'window' })) c.postMessage(msg); };

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    // One file at a time: a single missing file must never cancel the whole install (a duplicate in a list once did exactly that).
    await Promise.all(CORE.map(async p => {
      const u = new URL(p, location.href);
      let r = await fetch(u, { cache: 'reload' }).catch(() => null);
      if (!good(r)) {                          // a hiccup: keep the copy the previous version saved rather than lose it
        r = null;
        for (const n of await caches.keys()) {
          if (n.startsWith('kk-') && n !== VERSION && n !== MEDIA && (r = await (await caches.open(n)).match(key(u)))) break;
        }
      }
      if (r) try { await (await caches.open(bucket(u))).put(key(u), r); } catch (_) { /* quota */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const n of await caches.keys()) if (n.startsWith('kk-') && n !== VERSION && n !== MEDIA) await caches.delete(n);
    await self.clients.claim();
  })());
});

/* Pages: show the saved copy at once, fetch the newest in the background and tell the page when it changed. */
async function page(e) {
  const u = new URL(e.request.url), k = key(u), cache = await caches.open(VERSION);
  const hit = await cache.match(k);
  const net = fetch(e.request).then(async r => {
    if (good(r)) {
      const before = hit && hit.headers.get('etag'), now = r.headers.get('etag');
      await cache.put(k, r.clone());
      if (before && now && before !== now) tell({ type: 'updated', path: u.pathname });
    }
    return r;
  });
  if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
  try {
    const cap = navigator.onLine === false ? 3000 : 25000;   // a slow link gets time; a dead one fails at once anyway
    return await Promise.race([net, new Promise((_, no) => setTimeout(no, cap))]);
  } catch (_) {
    return (await cache.match(key(new URL(OFFLINE, location.href)))) || Response.error();
  }
}

/* Everything else: answer from the saved copy at once and quietly check for a newer one. */
async function file(e) {
  const u = new URL(e.request.url), cache = await caches.open(bucket(u));
  const hit = await cache.match(e.request, { ignoreVary: true });
  const net = fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (good(r)) cache.put(e.request, r.clone());
    return r;
  });
  if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
  try { return await net; } catch (_) { return Response.error(); }
}

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname === '/sw.js' || u.pathname.startsWith('/cdn-cgi/')) return;
  if (r.headers.has('range')) return;                      // PDF viewers and video ask for slices; the network answers those
  e.respondWith(isPage(u) || (r.mode === 'navigate' && !isMedia(u)) ? page(e) : file(e));
});

/* The page lists what it has loaded; saving that list is what makes the pages you visited work offline. */
self.addEventListener('message', e => {
  const d = e.data || {};
  if (d.type === 'warm') e.waitUntil((async () => {
    const seen = new Set();
    for (const p of (d.urls || []).slice(0, 150)) {
      try {
        const u = new URL(p, location.href);
        if (u.origin !== location.origin || u.pathname === '/sw.js' || u.pathname.startsWith('/cdn-cgi/') || seen.has(key(u))) continue;
        seen.add(key(u));
        const cache = await caches.open(bucket(u));
        if (await cache.match(key(u))) continue;
        const r = await fetch(u, { cache: 'force-cache' }).catch(() => null);   // normally answered by the browser's own cache
        if (good(r)) await cache.put(key(u), r);
      } catch (_) { /* skip this one */ }
    }
  })());
});
