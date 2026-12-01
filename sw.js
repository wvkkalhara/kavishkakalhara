const CACHE='kk-e2e5623021';
const CORE=["/", "/offline.html", "/about/", "/projects/", "/cv/", "/contact/", "/assets/css/pages.css", "/assets/js/site.js", "/assets/photos/hero-studio.jpg", "/assets/icons/icon-192.png", "/site.webmanifest"];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('kk-')&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim()))});
const save=(req,res)=>{if(res.ok&&res.status===200){const copy=res.clone();caches.open(CACHE).then(c=>c.put(req,copy))}return res};
self.addEventListener('fetch',e=>{
  const req=e.request, url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==location.origin||req.headers.has('range')) return;
  if(req.mode==='navigate'){
    // pages: newest from the network, then the saved copy, then the offline page
    e.respondWith(fetch(req).then(r=>save(req,r)).catch(async()=>(await caches.match(req,{ignoreSearch:true}))||caches.match('/offline.html')));
    return;
  }
  // files: answer from the cache at once and refresh it in the background
  e.respondWith(caches.match(req).then(hit=>{
    const net=fetch(req).then(r=>save(req,r)).catch(()=>hit||Response.error());
    return hit||net;
  }));
});
