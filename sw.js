/* Offline app shell for the GitHub Pages portfolio. */
'use strict';
const CACHE_NAME='jt-portfolio-shell-v3';
const APP_SHELL=["./","./index.html","./about.html","./projects.html","./nexa-machine.html","./storyspace.html","./mac-os.html","./journey.html","./focus.html","./notebook.html","./contact.html","./404.html","./style.css","./home.css","./showcase.css","./home-polish.css","./mindset.css","./finish.css","./interest.css","./aura.css","./depth.css","./homepage-3d-signature.css","./homepage-atelier.css","./homepage-aurora.css","./homepage-couture.css","./homepage-finale.css","./homepage-gallery.css","./homepage-luxe.css","./homepage-masterpiece.css","./homepage-nocturne.css","./homepage-observatory.css","./homepage-refinement.css","./homepage-renaissance.css","./homepage-signature-motion.css","./homepage-signature.css","./homepage-ultimate.css","./script.js","./favicon.svg","./icon-192.png","./icon-512.png","./manifest.webmanifest","./pwa.js","./pwa.css","./dashboard.html","./dashboard.css","./dashboard.js"];
self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE_NAME);await cache.addAll(APP_SHELL);await self.skipWaiting();})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{const keys=await caches.keys();await Promise.all(keys.filter(key=>key.startsWith('jt-portfolio-shell-')&&key!==CACHE_NAME).map(key=>caches.delete(key)));await self.clients.claim();})()));
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==self.location.origin)return;
  if(request.mode==='navigate'){
    event.respondWith((async()=>{const cache=await caches.open(CACHE_NAME);try{const response=await fetch(request);if(response.ok)await cache.put(request,response.clone());return response;}catch{return (await cache.match(request,{ignoreSearch:true}))||(await cache.match(new URL('./index.html',self.registration.scope)))||Response.error();}})());
    return;
  }
  event.respondWith((async()=>{const cache=await caches.open(CACHE_NAME);const cached=await cache.match(request,{ignoreSearch:true});if(cached)return cached;try{const response=await fetch(request);if(response.ok)await cache.put(request,response.clone());return response;}catch{return Response.error();}})());
});
