/* Shared extras: broken-picture fallback and offline copy. Pages work without this file. */
(() => {
  const fallback = img => {
    if (img.dataset.failed) return; img.dataset.failed = '1';
    const label = (img.alt || 'Picture unavailable').replace(/[<>&"']/g, '');
    img.src = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500"><rect width="100%" height="100%" fill="#14110f"/><text x="50%" y="50%" fill="#f1ece3" font-family="sans-serif" font-size="24" text-anchor="middle">' + label + '</text></svg>');
  };
  document.addEventListener('error', e => { if (e.target.tagName === 'IMG') fallback(e.target); }, true);
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) {
    addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
  }
})();
