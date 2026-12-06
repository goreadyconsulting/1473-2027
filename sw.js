/* Offline player and keeper shell. Game time and commands remain server owned. */
const CACHE="larp-crossing-v13-live-event";
const SHELL=[
  "./",
  "./index.html",
  "./player.js",
  "./player.css",
  "./cinematic.css",
  "./grounded-world.css",
  "./inventory.css",
  "./live-event.css",
  "./live-event.js",
  "./admin/live-event-admin.js",
  "./assets/icons/camera.png",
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
  "./assets/icons/relics.png",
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
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=="GET"||url.origin!==self.location.origin)return;
  event.respondWith(fetch(request).then(response=>{
    if(response.ok&&!request.headers.has("range")){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(request,copy)).catch(()=>{})}
    return response;
  }).catch(()=>caches.match(request).then(cached=>cached||(request.mode==="navigate"?caches.match("./index.html"):Response.error()))));
});

