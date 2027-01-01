// Phase 10 Scorer offline cache. Bump VERSION whenever any app file changes.
const VERSION = "p10s-v78";
const FILES = ["./", "index.html", "friends.html", "live.html", "app.css", "app.js", "lines.js", "manifest.webmanifest", "friends.webmanifest", "logo.webp", "logo-180.png", "logo-192.png", "logo-512.png", "logo-tab.png"];
self.addEventListener("install", e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys()
  .then(k => Promise.all(k.filter(x => x.startsWith("p10s-") && x !== VERSION).map(x => caches.delete(x)))).then(() => self.clients.claim())));
// Network first so updates show up; the saved copy when offline.
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(fetch(new Request(e.request.url, {cache: "no-cache"})).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, {ignoreSearch: true}).then(r => r || caches.match("index.html"))));
});
