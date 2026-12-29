/* Offline app shell for the GitHub Pages portfolio. */
'use strict';
const CACHE_NAME='jt-portfolio-shell-v162';
const APP_SHELL=["./","./index.html","./about.html","./about.css","./projects.html","./project-explorer.css","./case-study.css","./project-explorer.js","./nexa-machine.html","./storyspace.html","./mac-os.html","./metro-dash.html","./journey.html","./journey.css","./journey.js","./focus.html","./focus.css","./notebook.html","./notebook.css","./contact.html","./contact.css","./contact.js","./resume.html","./resume.css","./404.html","./not-found.css","./not-found.js","./offline.html","./offline.js","./style.css","./site-nav.css","./site-nav.js","./command-center.css","./signature-motion.css","./homepage.css","./homepage-premium.css","./homepage-redesign.css","./script.js","./cpu-core.js","./homepage.js","./favicon.svg","./icon-192.png","./icon-512.png","./manifest.webmanifest","./pwa.js","./pwa.css","./dashboard.html","./dashboard.css","./dashboard.js","./analytics.html","./analytics.css","./analytics.js","./data/lighthouse-history.json","./architecture.html","./architecture.css","./architecture.js","./cache-sim.js","./technologies.html","./technologies.css","./technologies.js","./playground.html","./playground.css","./playground.js","./algorithms.html","./algorithms.css","./algorithms.js","./sorting-race.js","./data-structures.html","./data-structures.css","./data-structures.js","./hash-table.js","./timeline.html","./timeline.css","./timeline.js","./contrast.html","./contrast.css","./contrast.js","./ml-lab.html","./ml-lab.css","./ml-lab-3d.css","./ml-lab.js","./ml-train.js","./neural-lab.html","./neural-lab.css","./neural-lab.js","./xor-train.js","./workbench.html","./workbench.css","./workbench.js","./workbench-data.js","./labs.html","./labs.css","./labs.js","./deep-dives.html","./deep-dives.css","./deep-dives.js","./deep-dives-3d.css","./changelog.html","./changelog.css","./changelog.js","./changelog-3d.css","./gallery.html","./gallery.css","./gallery.js","./gallery-3d.css","./dimension.html","./dimension.css","./dimension.js","./home-depth.css","./home-depth.js","./flagship.css","./flagship.js","./projects-3d.css","./projects-3d.js","./case-3d.css","./case-3d.js","./motion.css","./motion.js","./labs-3d.css","./labs-3d.js","./timeline-3d.css","./timeline-3d.js","./technologies-3d.css","./technologies-3d.js","./briefing.css","./briefing.js","./offer.css","./offer.js","./about-3d.css","./about-3d.js","./contact-3d.css","./contact-3d.js","./journey-3d.css","./journey-3d.js","./resume-3d.css","./resume-3d.js","./notebook-3d.css","./notebook-3d.js","./focus-3d.css","./focus-3d.js","./dashboard-3d.css","./dashboard-3d.js","./analytics-3d.css","./algorithms-3d.css","./data-structures-3d.css","./neural-lab-3d.css","./architecture-3d.css","./contrast-3d.css","./dimension-3d.css","./playground-3d.css","./workbench-3d.css","./not-found-3d.css","./offline-3d.css","./live.html","./live.css","./live-3d.css","./live.js","./repo.html","./repo.js","./data/github-snapshot.json"];
self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE_NAME);await cache.addAll([...new Set(APP_SHELL)]);
    // Apply updates immediately: a waiting worker left phones on stale JS.
    await self.skipWaiting();
  })()));
self.addEventListener('message',event=>{
  if(event.data?.type==='SKIP_WAITING')self.skipWaiting();
});
self.addEventListener('activate',event=>event.waitUntil((async()=>{const keys=await caches.keys();await Promise.all(keys.filter(key=>key.startsWith('jt-portfolio-shell-')&&key!==CACHE_NAME).map(key=>caches.delete(key)));await self.clients.claim();})()));
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==self.location.origin)return;
  if(request.mode==='navigate'){
    event.respondWith((async()=>{const cache=await caches.open(CACHE_NAME);try{const response=await fetch(request);if(response.ok)await cache.put(request,response.clone());return response;}catch{return (await cache.match(request,{ignoreSearch:true}))||(await cache.match(new URL('./offline.html',self.registration.scope)))||Response.error();}})());
    return;
  }
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE_NAME);
    try{
      // Prefer the network so versioned HTML never receives stale cached JS or CSS.
      const response=await fetch(request);
      if(response.ok)await cache.put(request,response.clone());
      return response;
    }catch{
      // Match the exact version first, then the unversioned precached app-shell asset.
      return (await cache.match(request))||
        (await cache.match(request,{ignoreSearch:true}))||
        Response.error();
    }
  })());
});
