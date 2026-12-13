const CACHE='remember-duck-v12';
const ASSETS=['./','./index.html','./manifest.webmanifest','./firebase-config.js','./sync-core.js','./icon-192.png','./icon-512.png','./apple-touch-icon.png','./bg.svg','./bg.jpg','./logo.png','./avatar-girl.png','./avatar-pond.jpg','./stamp.png'];
const SDK=['firebase-app.js','firebase-auth.js','firebase-firestore.js'].map(name=>'https://www.gstatic.com/firebasejs/11.10.0/'+name);
const sdkURL=url=>url.origin==='https://www.gstatic.com'&&url.pathname.startsWith('/firebasejs/11.10.0/')&&url.pathname.endsWith('.js')&&!url.search;
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await cache.addAll(ASSETS);
  await Promise.allSettled(SDK.map(url=>cache.add(new Request(url,{mode:'cors'}))));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>k.startsWith('remember-duck-')&&k!==CACHE).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=='GET')return;
  if(sdkURL(url)){
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE),cached=await cache.match(request);
      if(cached)return cached;
      const response=await fetch(request);
      if(response.ok)try{await cache.put(request,response.clone())}catch(e){console.warn(e)}
      return response;
    })());return;
  }
  if(url.origin!==self.location.origin||!url.href.startsWith(self.registration.scope))return;
  const shell=ASSETS.some(path=>new URL(path,self.registration.scope).href===url.href);
  if(!shell&&request.mode!=='navigate')return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    try{
      const response=await fetch(request);
      if(shell&&response.ok)try{await cache.put(request,response.clone())}catch(e){console.warn(e)}
      return response;
    }catch(e){
      const cached=await cache.match(request);
      if(cached)return cached;
      if(request.mode==='navigate'){
        const page=await cache.match('./index.html');if(page)return page;
      }
      return new Response('Offline',{status:503,statusText:'Offline'});
    }
  })());
});
