/* Offline player and keeper shell. Game time and commands remain server owned. */
const CACHE="larp-crossing-v15-performance";
const SHELL=[
  "./",
  "./index.html",
  "./journey.css",
  "./assets/story-venues/iron-1.webp",
  "./assets/story-venues/iron-2.webp",
  "./assets/story-venues/iron-3.webp",
  "./assets/story-venues/glasswind-3.webp",
  "./assets/story-venues/glasswind-1.webp",
  "./assets/story-venues/glasswind-2.webp",
  "./assets/story-venues/emberfall-1.webp",
  "./assets/story-venues/emberfall-2.webp",
  "./assets/story-venues/emberfall-3.webp",
  "./assets/story-venues/sanctum-2.webp",
  "./assets/story-venues/sanctum-1.webp",
  "./assets/story-venues/sanctum-3.webp",
  "./assets/story-venues/verdant-2.webp",
  "./assets/story-venues/verdant-1.webp",
  "./assets/story-venues/verdant-3.webp",
  "./assets/story-venues/bleakwater-1.webp",
  "./assets/story-venues/bleakwater-2.webp",
  "./assets/story-venues/bleakwater-3.webp",
  "./assets/story-venues/stormglass-1.webp",
  "./assets/story-venues/stormglass-2.webp",
  "./assets/story-venues/stormglass-3.webp",
  "./assets/story-venues/pharmacy.jpg",
  "./assets/story-venues/outdoors.jpg",
  "./assets/story-venues/garden.jpg",
  "./assets/story-venues/studio.jpg",
  "./player.js",
  "./player.css",
  "./cinematic.css",
  "./grounded-world.css",
  "./inventory.css",
  "./live-event.css",
  "./live-event.js",
  "./admin/live-event-admin.js",
  "./assets/icons/camera.webp",
  "./assets/locations/studio.svg",
  "./assets/locations/relic.svg",
  "./crossing-ui.js",
  "./crossing-ui.css",
  "./world3d.js",
  "./vendor/three.module.js",
  "./admin/",
  "./admin/index.html",
  "./admin/admin.js",
  "./admin/admin.css",
  "./assets/icons/relics.webp",
  "./assets/cinematics/portal-gate.webp",
  "./assets/cinematics/void-walk.webp",
  "./assets/cinematics/runestone.webp",
  "./assets/textures/stone-masonry.webp",
  "./assets/textures/stone-height.webp",
  "./assets/world/void-landscape.svg",
  "./icon.svg",
  "./manifest.webmanifest",
  "./assets/locations/iron.svg",
  "./assets/locations/glasswind.svg",
  "./assets/locations/emberfall.svg",
  "./assets/locations/sanctum.svg",
  "./assets/locations/verdant.svg",
  "./assets/locations/bleakwater.svg",
  "./assets/locations/stormglass.svg",
  "./assets/locations/pharmacy.svg",
  "./assets/locations/outdoors.svg",
  "./assets/locations/garden.svg"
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

