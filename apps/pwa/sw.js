const CACHE_NAME = "sentinel-pwa-v5";
const APP_SHELL = ["./", "./index.html", "./app.js", "./assets/styles.css", "./assets/installation.css", "./assets/sentinel.svg", "./assets/aditya-raval.jpg", "./manifest.webmanifest", "./installation.html", "./founder.html", "./assets/founder.css", "./runtime/index.js", "./runtime/types.js", "./runtime/policy.js", "./runtime/evaluator.js", "./runtime/compiler.js", "./runtime/evidence.js", "./runtime/crypto.js", "./runtime/local-vault.js"];
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
      }
      return response;
    } catch {
      return request.mode === "navigate" ? (await caches.match("./index.html") ?? Response.error()) : Response.error();
    }
  })());
});
