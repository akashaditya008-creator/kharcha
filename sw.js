// Kharcha app shell (2.16).
// · Opens instantly from the saved copy, then refreshes that copy from the network in the background.
// · Every downloaded copy of the app page is checked (size + a marker) before it is saved, so an empty or
//   cut-off file from the server can never replace a working app: the last good copy keeps being served.
// · With no saved copy, the network gets 7 s; after that a small "couldn't open" page with Try again is shown
//   instead of leaving the phone on the launch splash (the download carries on and is saved when it lands).
// · "?fresh" requests (used by Update now) go straight to the network.
const C="kharcha-v26", F=["./","index.html","manifest.webmanifest","icon-192.png","icon-512.png"];
const MIN={"./":40000,"index.html":40000}, MARK="APP_VERSION";
const keyOf=u=>u.pathname.endsWith("/")?"./":u.pathname.replace(/^.*\//,"");
/* resolves to the Response only if it looks like a real copy of that file */
function good(key,r){ if(!r||!r.ok) return Promise.resolve(null); if(!MIN[key]) return Promise.resolve(r);
  return r.clone().text().then(t=>t.length>=MIN[key]&&t.indexOf(MARK)>=0?r:null,()=>null); }
self.addEventListener("install",e=>{ e.waitUntil(caches.open(C).then(c=>Promise.all(F.map(k=>fetch(new Request(k,{cache:"reload"})).then(r=>good(k,r)).then(r=>r?c.put(k,r):null).catch(()=>null)))).then(()=>self.skipWaiting())); });
/* older Kharcha caches are removed only once this one holds a good copy of the app page */
self.addEventListener("activate",e=>{ e.waitUntil(caches.open(C).then(c=>c.match("index.html")).then(ok=>ok?caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith("kharcha-")&&k!==C).map(k=>caches.delete(k)))):null).then(()=>self.clients.claim())); });
self.addEventListener("fetch",e=>{ const u=new URL(e.request.url);
  if(e.request.method!=="GET"||u.origin!==location.origin||u.pathname.endsWith("version.json")||u.pathname.endsWith("sw.js")||u.searchParams.has("fresh")) return;
  const key=keyOf(u); if(F.indexOf(key)<0) return;
  const saved=()=>caches.match(key,{ignoreSearch:true}).then(m=>m||(key==="./"?caches.match("index.html",{ignoreSearch:true}):null));
  e.respondWith(saved().then(m=>{
    const net=fetch(u.href,{cache:"no-cache"}).then(r=>good(key,r)).then(r=>{ if(r){ const cp=r.clone(); caches.open(C).then(c=>c.put(key,cp)); } return r; }).catch(()=>null);
    if(m){ e.waitUntil(net); return m; }
    const full=net.then(r=>r||fetch(u.href));
    if(key!=="./"&&key!=="index.html") return full;
    e.waitUntil(full.catch(()=>null));
    return Promise.race([full.catch(()=>OOPS()),new Promise(ok=>setTimeout(()=>ok(OOPS()),7000))]); })); });
const OOPS=()=>new Response('<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kharcha</title><body style="margin:0;height:100vh;display:grid;place-items:center;font:16px system-ui,sans-serif;background:#F2F2F7;color:#1c1c1e;text-align:center"><div><p style="font-size:19px;font-weight:600;margin:0 0 6px">Kharcha couldn\'t open</p><p style="margin:0 0 20px;color:#6b6b70">The internet is slow or off right now.</p><a href="./" style="display:inline-block;padding:12px 28px;border-radius:12px;background:#0F7A6B;color:#fff;text-decoration:none;font-weight:600">Try again</a></div>',{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}});
