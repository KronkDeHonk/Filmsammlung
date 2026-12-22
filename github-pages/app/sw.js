// Service Worker for /app/ PWA (scope: /app/)
// Never caches sw.js itself. Keeps image cache separate from versioned app-shell cache.
const IMAGE_CACHE = 'filmsammlung-images-v2';
const APP_CACHE = 'filmsammlung-app-v26';
const IMAGE_MAX_ENTRIES = 600;
const APP_SHELL = [
    './',
    './index.html',
    './filmsammlung.html',
    './manifest.webmanifest',
    './icons/icon-192.png',
    './icons/icon-512.png',
    './icons/icon-192-maskable.png',
    './icons/icon-512-maskable.png',
    './icons/apple-touch-icon.png',
    './css/style.css',
    './js/vendor/xlsx.full.min.js',
    './js/vendor/qrcode-svg.js',
    './js/vendor/zxing-reader.js',
    './js/vendor/zxing_reader.wasm',
    './js/config.js',
    './js/i18n.js',
    './js/pwa.js',
    './js/api.js',
    './js/xlsx-handler.js',
    './js/invite.js',
    './js/sync.js',
    './js/barcode-scan.js',
    './js/app.js'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(APP_CACHE)
            .then((cache) => Promise.all(
                APP_SHELL.map((url) =>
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
                        (key.startsWith('filmsammlung-app-') && key !== APP_CACHE)
                        || (key.startsWith('filmsammlung-images-') && key !== IMAGE_CACHE)
                    )
                    .map((key) => caches.delete(key))
            ))
            .then(() => caches.open(APP_CACHE))
            .then(async (cache) => {
                const expectedPaths = new Set(
                    APP_SHELL.map((p) => new URL(p, self.registration.scope).pathname)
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
    const scopePath = new URL(self.registration.scope).pathname;
    if (url.origin === self.location.origin) {
        // Never cache or intercept the Service Worker script itself or sibling /portal/ paths
        if (url.pathname.endsWith('/sw.js') || url.pathname === '/sw.js') {
            return;
        }
        if (scopePath.endsWith('/app/')) {
            const base = scopePath.slice(0, -'/app/'.length);
            if (url.pathname === base + '/portal' || url.pathname.startsWith(base + '/portal/')) {
                return;
            }
        }
        if (!url.pathname.startsWith(scopePath)) {
            return;
        }
    }

    const isSameOriginIcon = url.origin === self.location.origin && url.pathname.includes('/icons/');
    const isWasmAsset = url.origin === self.location.origin && url.pathname.endsWith('.wasm');
    if (!isSameOriginIcon && (req.destination === 'image' || url.hostname === 'image.tmdb.org')) {
        event.respondWith(cacheFirstImage(req));
    } else if (isWasmAsset) {
        event.respondWith(cacheFirstAppAsset(req));
    } else if (url.origin === self.location.origin) {
        event.respondWith(networkFirst(req));
    }
});

// Images: cache-first with bounded LRU trimming
async function cacheFirstImage(req) {
    const cache = await caches.open(IMAGE_CACHE);
    const hit = await cache.match(req);
    if (hit) return hit;
    try {
        const res = await fetch(req);
        if (res.ok || res.type === 'opaque') {
            cache.put(req, res.clone());
            trimCache(cache, IMAGE_MAX_ENTRIES);
        }
        return res;
    } catch (err) {
        return Response.error();
    }
}

// Versioned app-shell binary assets (e.g. zxing_reader.wasm): cache-first from APP_CACHE
async function cacheFirstAppAsset(req) {
    const cache = await caches.open(APP_CACHE);
    const hit = await cache.match(req);
    if (hit) return hit;
    try {
        const res = await fetch(req);
        if (res.ok && res.type === 'basic') {
            cache.put(req, res.clone());
        }
        return res;
    } catch (err) {
        return Response.error();
    }
}

// App shell: network-first (bypassing HTTP cache), offline fallback to cached shell
async function networkFirst(req) {
    const cache = await caches.open(APP_CACHE);
    try {
        const fetchOpts = (req.cache === 'only-if-cached' && req.mode !== 'same-origin')
            ? {}
            : { cache: 'no-store' };
        const res = await fetch(req, fetchOpts);
        if (res.ok && res.type === 'basic') {
            cache.put(req, res.clone());
        }
        return res;
    } catch (err) {
        const hit = await cache.match(req)
            || (req.mode === 'navigate'
                ? ((await cache.match('./index.html')) || (await cache.match('./filmsammlung.html')))
                : null);
        return hit || Response.error();
    }
}

async function trimCache(cache, max) {
    const keys = await cache.keys();
    for (let i = 0; i < keys.length - max; i++) {
        await cache.delete(keys[i]);
    }
}
