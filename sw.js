const CACHE = 'remember-duck-v3';
const ASSETS = ['./','./index.html','./manifest.webmanifest','./firebase-config.js','./icon-192.png','./icon-512.png','./apple-touch-icon.png','./bg.svg','./bg.jpg','./logo.png','./avatar-girl.png','./avatar-pond.jpg','./stamp.png'];
self.addEventListener('install', event => event.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch', event => {
 if(event.request.method!=='GET' || new URL(event.request.url).origin!==self.location.origin) return;
 event.respondWith(fetch(event.request).then(response=>{ if(response.ok){const copy=response.clone();caches.open(CACHE).then(c=>c.put(event.request,copy));}return response;}).catch(()=>caches.match(event.request).then(c=>c||caches.match('./index.html'))));
});
