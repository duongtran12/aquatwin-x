// Only a generic offline page. No credentials, operational data or API replies.
const cacheName = "aquatwin-offline-v1";
self.addEventListener("install", e => e.waitUntil(
  caches.open(cacheName).then(c => c.add("/offline.html"))
));
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || req.mode !== "navigate" ||
      url.origin !== self.location.origin || url.pathname !== "/") return;
  e.respondWith(fetch(req).catch(() => caches.match("/offline.html")));
});
