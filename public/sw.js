self.addEventListener("install", (event) => {
  event.waitUntil(caches.open("eventforge-checkin-v1").then((cache) => cache.addAll(["/check-in", "/manifest.json"])));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    fetch(event.request).catch(async () => {
      const cached = await caches.match(event.request);
      return cached || caches.match("/check-in");
    }),
  );
});
