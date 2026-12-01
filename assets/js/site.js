(()=>{
  const root=document.documentElement;
  const btn=document.getElementById('theme');
  if(btn && !document.querySelector('.dock')){
    try{const t=localStorage.getItem('theme'); if(t) root.dataset.theme=t}catch(e){}
    btn.hidden=false;
    btn.addEventListener('click',()=>{
      root.dataset.theme=root.dataset.theme==='dark'?'light':'dark';
      try{localStorage.setItem('theme',root.dataset.theme)}catch(e){}
    });
  }
  // picture fallback: swap a broken image for a labelled placeholder
  const fallback=img=>{
    if(img.dataset.failed) return; img.dataset.failed='1';
    const label=(img.alt||'Image unavailable').replace(/[<>&"']/g,'');
    img.src='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500"><rect width="100%" height="100%" fill="#1a1e29"/><text x="50%" y="50%" fill="#b9bdc9" font-family="sans-serif" font-size="26" text-anchor="middle">'+label+'</text></svg>');
  };
  document.addEventListener('error',e=>{if(e.target.tagName==='IMG') fallback(e.target)},true);
  document.querySelectorAll('img').forEach(i=>{const s=i.getAttribute('src'); if(i.complete&&s&&!s.startsWith('data:')&&!i.naturalWidth) fallback(i)});
  if('serviceWorker' in navigator && (location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1')){
    addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));
  }
})();
