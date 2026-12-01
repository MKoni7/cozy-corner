/* Offline cache. Bump VERSION when shipping so phones pick up the new files. */
const VERSION = "cozy-v28";
const SHELL = ["./", "index.html", "css/app.css", "js/app.js", "js/sync.js", "js/shared.js", "js/photos.js", "js/pet.js", "js/pet-sprites.js", "js/seasonal.js",
  "fonts/death-note.ttf", "manifest.webmanifest", "icons/icon-192.png", "icons/apple-touch-icon.png"];
const NEVER = ["supabase.co", "spotify.com", "spotifycdn.com", "open-meteo.com", "brickset.com"];

self.addEventListener("install", e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || NEVER.some(h => req.url.includes(h))) return;
  // pages: network first so updates show up, fall back to cache offline
  if (req.mode === "navigate") {
    // cache each page under its own name (frame.html / pets.html must not overwrite the app's offline copy)
    const m = new URL(req.url).pathname.match(/\/([\w-]+\.html)$/), key = m ? m[1] : "index.html";
    e.respondWith(fetch(req).then(r => { if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(key, copy)); } return r; }).catch(() => caches.match(key).then(hit => hit || caches.match("index.html"))));
    return;
  }
  // our own files: network first (fresh after every deploy), cache only as offline fallback
  if (new URL(req.url).origin === location.origin) {
    e.respondWith(fetch(req, { cache: "no-cache" }).then(r => { if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(req, copy)); } return r; }).catch(() => caches.match(req, { ignoreSearch: true })));
    return;
  }
  // third-party (fonts, CDNs): cached copy first, refresh in background
  e.respondWith(caches.match(req).then(hit => {
    const net = fetch(req).then(r => { if (r.ok || r.type === "opaque") { const copy = r.clone(); caches.open(VERSION).then(c => c.put(req, copy)); } return r; }).catch(() => hit);
    return hit || net;
  }));
});
