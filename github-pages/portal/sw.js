// Service Worker for /portal/ PWA (scope: <BASE>/portal/)
const PORTAL_IMAGE_CACHE = 'filmsammlung-portal-images-v2';
const PORTAL_APP_CACHE = 'filmsammlung-portal-v26';
const PORTAL_IMAGE_MAX_ENTRIES = 200;
const PORTAL_APP_SHELL = [
    './',
    './index.html',
    './manifest.webmanifest',
    './assets/icons/icon-192.png',
    './assets/icons/icon-512.png',
    './assets/icons/icon-192-maskable.png',
    './assets/icons/icon-512-maskable.png',
    './assets/icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(PORTAL_APP_CACHE)
            .then((cache) => Promise.all(
                PORTAL_APP_SHELL.map((url) =>
                    fetch(new Request(url, { cache: 'no-store' }))
                        .then((res) => (res.ok ? cache.put(url, res) : null))
                        .catch(() => null)
                )
            ))
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(
                keys
                    .filter((key) =>
                        (key.startsWith('filmsammlung-portal-v') && key !== PORTAL_APP_CACHE)
                        || (key.startsWith('filmsammlung-portal-images-') && key !== PORTAL_IMAGE_CACHE)
                    )
                    .map((key) => caches.delete(key))
            ))
            .then(() => caches.open(PORTAL_APP_CACHE))
            .then(async (cache) => {
                const expectedPaths = new Set(
                    PORTAL_APP_SHELL.map((p) => new URL(p, self.registration.scope).pathname)
                );
                const cachedReqs = await cache.keys();
                await Promise.all(
                    cachedReqs
                        .filter((req) => !expectedPaths.has(new URL(req.url).pathname))
                        .map((req) => cache.delete(req))
                );
            })
            .then(() => self.clients.claim())
    );
});

self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;

    const url = new URL(req.url);
    if (url.origin !== self.location.origin) return;

    const scopePath = new URL(self.registration.scope).pathname;
    if (url.pathname.endsWith('/sw.js')) {
        return;
    }
    if (scopePath.endsWith('/portal/')) {
        const base = scopePath.slice(0, -'/portal/'.length);
        if (url.pathname === base + '/app' || url.pathname.startsWith(base + '/app/')) {
            return;
        }
    }
    if (!url.pathname.startsWith(scopePath)) {
        return;
    }

    if (req.destination === 'image') {
        event.respondWith(cacheFirstImage(req));
    } else {
        event.respondWith(networkFirst(req));
    }
});

async function cacheFirstImage(req) {
    const cache = await caches.open(PORTAL_IMAGE_CACHE);
    const hit = await cache.match(req);
    if (hit) return hit;
    try {
        const res = await fetch(req);
        if (res.ok || res.type === 'opaque') {
            cache.put(req, res.clone());
            trimCache(cache, PORTAL_IMAGE_MAX_ENTRIES);
        }
        return res;
    } catch (err) {
        return Response.error();
    }
}

async function networkFirst(req) {
    const cache = await caches.open(PORTAL_APP_CACHE);
    try {
        const res = await fetch(req, { cache: 'no-store' });
        if (res.ok && res.type === 'basic') {
            cache.put(req, res.clone());
        }
        return res;
    } catch (err) {
        const hit = await cache.match(req)
            || (req.mode === 'navigate' ? await cache.match('./index.html') : null);
        return hit || Response.error();
    }
}

async function trimCache(cache, max) {
    const keys = await cache.keys();
    for (let i = 0; i < keys.length - max; i++) {
        await cache.delete(keys[i]);
    }
}
