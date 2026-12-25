const CACHE_NAME = 'hoopslot-pwa-v174-clean-ninja-menu';
const PUSH_DEVICE_CACHE = 'hoopslot-push-device-v1';
const DESIGN_FILES = [
  "./assets/coaches/mia.webp",
  "./assets/coaches/iman.webp",
  "./assets/coaches/mia-rest.webp",
  "./assets/coaches/iman-rest.webp",
  "./assets/themes/basketball.webp",
  "./assets/themes/court-header.svg",
  "./assets/fonts/barlow.ttf"
];
const designURLs = new Set(DESIGN_FILES.map(f=>new URL(f,self.registration.scope).href));
const APP_SHELL = [
  ...DESIGN_FILES,
  './',
  './index.html',
  './notifications.js?v=102',
  './manifest.webmanifest',
  './assets/hoopslot-app-icon-32.png',
  './assets/art-giants-logo.png',
  './assets/hoopslot-logo.png',
  './assets/hoopslot-logo-white.png',
  './assets/hoopslot-app-icon-180.png',
  './assets/hoopslot-app-icon-192.png',
  './assets/hoopslot-app-icon-512.png',
  './assets/hoopslot-app-icon-maskable-512.png',



  './assets/training-basketball-blue.png',
  './assets/training-hero-background.webp',
  './assets/team-suedwest-baskets.png',
  './assets/team-osterather-tv.jpg',
  './assets/team-art-giants.png',
  './assets/team-djk-tusa.svg',
  './assets/team-tg-duesseldorf.png',
  './assets/team-isd-sportverein.png',
  './assets/team-art-duesseldorf.webp',
  './assets/team-tsv-norf.jpg',
  './assets/team-tsv-bayer-dormagen.png',
  './assets/team-tsv-urdenbach.png',
  './assets/team-bg-shots-kaarst-buettgen.webp',
  './assets/team-sg-rot-weiss-gierath.webp',
  './assets/team-fsv-juechen.webp',
  './apple-touch-icon.png',
  './apple-touch-icon-precomposed.png'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(key => key.startsWith('hoopslot-pwa-') && key !== CACHE_NAME).map(key => caches.delete(key))
    ))
  );
  self.clients.claim();
});

function eventLink(kind,id) {
  if (!['training','game','notice'].includes(kind) || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id||'')) return null;
  const url=new URL('./',self.registration.scope);
  url.searchParams.set('pushEvent',kind);
  url.searchParams.set('pushId',id);
  return url;
}

self.addEventListener('push',event=>{
  event.waitUntil((async()=>{
    if(!event.data)return;
    let data;
    try{data=event.data.json()}catch{return}
    if(!data || !eventLink(data.eventKind,data.eventId) || typeof data.title!=='string' || typeof data.body!=='string')return;
    const cache=await caches.open(PUSH_DEVICE_CACHE);
    const binding=await cache.match(new URL('./.push-device',self.registration.scope).href);
    if(!binding || await binding.text()!==data.device)return;
    await self.registration.showNotification(data.title,{
      body:data.body,tag:data.tag,
      icon:new URL('./assets/hoopslot-app-icon-192.png',self.registration.scope).href,
      data:{eventKind:data.eventKind,eventId:data.eventId},
    });
  })());
});

self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil((async()=>{
    const {eventKind,eventId}=event.notification.data||{};
    const url=eventLink(eventKind,eventId);
    if(!url)return;
    const clients=await self.clients.matchAll({type:'window',includeUncontrolled:false});
    const client=clients.find(item=>item.url.startsWith(self.registration.scope));
    if(client){
      await client.focus();
      client.postMessage({type:'HOOPSLOT_NOTIFICATION',eventKind,eventId});
    }else{
      await self.clients.openWindow(url.href);
    }
  })());
});

// Lazy-load tutorial MP4s only when someone enters the course. iOS media
// playback often requests byte ranges; serve proper 206 replies from a cached
// full file rather than returning a mismatched 200/partial cache entry.
const tutorialLoads=new Map();
async function tutorialResponse(request,url){
 const store=await caches.open(CACHE_NAME),key=new Request(url.href);
 let full=await store.match(key);
 if(!full){
  if(!tutorialLoads.has(url.href))tutorialLoads.set(url.href,(async()=>{
   const r=await fetch(key);if(!r.ok||r.status!==200)return r;
   if(!/video\/|audio\/|application\/octet-stream/i.test(r.headers.get('content-type')||''))return r;
   try{await store.put(key,r.clone())}catch{}
   return r
  })().finally(()=>tutorialLoads.delete(url.href)));
  full=(await tutorialLoads.get(url.href)).clone();
 }
 const range=request.headers.get('range');
 if(!range||!full.ok||full.status!==200)return full;
 const data=await full.arrayBuffer(),size=data.byteLength,match=/^bytes=(\d*)-(\d*)$/i.exec(range);
 const invalid=()=>new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size,'Accept-Ranges':'bytes'}});
 if(!match||(!match[1]&&!match[2])||!size)return invalid();
 let start=match[1]?Number(match[1]):Math.max(0,size-Number(match[2])),end=match[1]&&match[2]?Math.min(size-1,Number(match[2])):size-1;
 if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>=size||start<0||end<start)return invalid();
 return new Response(data.slice(start,end+1),{status:206,headers:{'Content-Type':full.headers.get('content-type')||(url.pathname.endsWith('.mp3')?'audio/mpeg':'video/mp4'),'Content-Range':`bytes ${start}-${end}/${size}`,'Content-Length':String(end-start+1),'Accept-Ranges':'bytes'}});
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Supabase and other third-party traffic must always bypass the PWA cache.
  if (url.origin !== self.location.origin) return;

if(designURLs.has(url.href)){
    event.respondWith((async()=>{
      const store=await caches.open(CACHE_NAME)
      const controller=new AbortController()
      const timer=setTimeout(()=>controller.abort(),5000)
      try{
        const result=await fetch(request,{cache:'no-cache',signal:controller.signal})
        if(result.ok && !/text\/html/i.test(result.headers.get('content-type')||'')){
          clearTimeout(timer)
          try{await store.put(request,result.clone())}catch{}
          return result
        }
        return await store.match(request)||result
      }catch{
        return await store.match(request)||Response.error()
      }finally{clearTimeout(timer)}
    })())
    return
  }

  if(/\/assets\/academy\/(?:fruit-tutorial-(?:v(?:152|157|160|161|163|164|165)-)?(?:play|calibrate)\.mp4|fruit-ninja-intro-v166\.mp4|fruit-intro(?:-v152)?\.mp3)$/.test(url.pathname)){
    event.respondWith(tutorialResponse(request,url).catch(()=>fetch(request)));return;
  }

  if(url.pathname.includes('/assets/academy/')){
    event.respondWith((async()=>{const store=await caches.open(CACHE_NAME);const hit=await store.match(request);if(hit)return hit;const response=await fetch(request);if(response.ok&&!/text\/html/i.test(response.headers.get('content-type')||''))try{await store.put(request,response.clone())}catch{}return response})());return;
  }

  const networkFirst = request.mode === 'navigate'
    || url.pathname.endsWith('/index.html')
    || url.pathname.endsWith('/config.js')
    || url.pathname.endsWith('/manifest.webmanifest');

  if (networkFirst) {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request).then(response => response || caches.match('./index.html')))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => {
      const refresh = fetch(request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      }).catch(() => cached);
      return cached || refresh;
    })
  );
});
