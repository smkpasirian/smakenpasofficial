const CACHE_NAME = "websmakenpas-v89";
const SHELL_ASSETS = [
    "/",
    "/assets/app.css?v=87",
    "/assets/app.js?v=87",
    "/manifest.webmanifest",
    "/Logo_SMKNPasirian.png"
];

self.addEventListener("install", (event) => {
    event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)));
    self.skipWaiting();
});

self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
        )
    );
    self.clients.claim();
});

self.addEventListener("fetch", (event) => {
    const {request} = event;
    if (request.method !== "GET") return;
    const url = new URL(request.url);

    if (url.pathname.startsWith("/api/")) {
        event.respondWith(fetch(request));
        return;
    }

    event.respondWith(
        caches.match(request).then((cached) => {
            if (cached) return cached;
            return fetch(request)
                .then((response) => {
                    if (!response || response.status !== 200) return response;
                    const cloned = response.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(request, cloned));
                    return response;
                })
                .catch(() => caches.match("/"));
        })
    );
});
