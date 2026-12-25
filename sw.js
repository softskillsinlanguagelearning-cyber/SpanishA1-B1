// Service worker: keeps a copy of the app so it works offline.
// Bump VERSION whenever any file changes.
const VERSION = "v5";
const PREFIX = "spanish-a1-b1-";
const CACHE = PREFIX + VERSION;
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./logo.webp",
  "./js/content-start.js",
  "./js/content-r1.js",
  "./js/content-r2.js",
  "./js/content-r3.js",
  "./js/content-r4.js",
  "./js/content-extra.js",
  "./js/words.js",
  "./js/weeks-a.js",
  "./js/weeks-b.js",
  "./js/convs.js",
  "./js/guess.js",
  "./js/app.js",
  "./js/year.js",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png",
  "./icons/favicon-32.png"
];

// "reload": always fetch fresh files for a new version, never the browser's own older copies
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});

// Clean up. All SKILLS apps share one web address, so they can see each other's storage:
// remove our own older versions, and only OUR files from storage with another name
// (the first version of this app was saved under the name of the Holiday Spanish app).
async function cleanUp() {
  const scope = self.registration.scope;
  for (const name of await caches.keys()) {
    if (name === CACHE) continue;
    if (name.startsWith(PREFIX)) { await caches.delete(name); continue; }
    const c = await caches.open(name);
    for (const r of await c.keys()) if (r.url.startsWith(scope)) await c.delete(r);
  }
}
self.addEventListener("activate", e => { e.waitUntil(cleanUp().then(() => self.clients.claim())); });

const saved = key => caches.open(CACHE).then(c => c.match(key));   // only ever look in our own storage
function keep(key, res) {
  if (res.ok || res.type === "opaque") { const copy = res.clone(); caches.open(CACHE).then(c => c.put(key, copy)); }
  return res;
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // the flag font comes from another site: keep a copy so flags also show offline
  if (url.origin !== self.location.origin) {
    if (url.hostname === "cdn.jsdelivr.net") e.respondWith(saved(req).then(hit => hit || fetch(req).then(res => keep(req, res))));
    return;
  }

  // the page, the program and the app's name: always the newest when online, the saved copy when offline
  const home = url.href.split(/[?#]/)[0] === self.registration.scope || url.pathname.endsWith("/index.html");
  if (home || req.mode === "navigate" || /\.(js|webmanifest|html)$/.test(url.pathname)) {
    const key = home ? "./index.html" : req;
    e.respondWith(fetch(req, { cache: "no-cache" }).then(res => keep(key, res)).catch(() => saved(key).then(hit => hit || (req.mode === "navigate" ? saved("./index.html") : Response.error()))));
    return;
  }

  // pictures: the saved copy first
  e.respondWith(saved(req).then(hit => hit || fetch(req).then(res => keep(req, res))));
});
