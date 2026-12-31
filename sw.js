/* Offline player and keeper shell. Game time and commands remain server owned. */
const CACHE="larp-crossing-v18-player-pin";
const SHELL=[
  "./",
  "./index.html",
  "./journey.css",
  "./player.js",
  "./player.css",
  "./cinematic.css",
  "./grounded-world.css",
  "./inventory.css",
  "./live-event.css",
  "./live-event.js",
  "./admin/live-event-admin.js",
  "./crossing-ui.js",
  "./crossing-ui.css",
  "./world3d.js",
  "./vendor/three.module.js",
  "./admin/",
  "./admin/index.html",
  "./admin/admin.js",
  "./admin/admin.css",
  "./icon.svg",
  "./manifest.webmanifest"
];
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL.map(path=>new Request(path,{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith("larp-crossing-")&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=="GET"||url.origin!==self.location.origin)return;
  if(request.headers.has("range"))return;
  const versionedMedia=/\/assets\//.test(url.pathname)||url.pathname.endsWith("/vendor/three.module.js");
  // Artwork and the pinned Three.js dependency are immutable inside this
  // cache version. Avoid a network round-trip for every scene and icon.
  event.respondWith(caches.open(CACHE).then(async cache=>{
    if(versionedMedia){const cached=await cache.match(request);if(cached)return cached;}
    try{
      const response=await fetch(request);
      if(response.ok)cache.put(request,response.clone()).catch(()=>{});
      return response;
    }catch{
      return await cache.match(request)||(request.mode==="navigate"?await cache.match("./index.html"):null)||Response.error();
    }
  }));
});

