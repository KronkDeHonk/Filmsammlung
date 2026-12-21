// Service Worker for https://filmsammlung.github.io/ (scope: /)
// Never caches sw.js itself and never intercepts /app/* (owned by /app/sw.js).
const SITE_CACHE = 'filmsammlung-site-v3';
const SITE_SHELL = [
    '/',
    '/index.html',
    '/offline.html',
    '/manifest.webmanifest',
    '/assets/site.css?v=3',
    '/assets/site.js?v=4',
    '/assets/icons/icon-192.png',
    '/assets/icons/icon-512.png',
    '/assets/icons/icon-192-maskable.png',
    '/assets/icons/icon-512-maskable.png',
    '/assets/icons/apple-touch-icon.png',
    '/invite/',
    '/privacy/',
    '/delete-account/',
    '/share/',
    '/manual/'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(SITE_CACHE)
            .then((cache) => Promise.all(
                SITE_SHELL.map((url) =>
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
                    .filter((key) => key.startsWith('filmsammlung-site-') && key !== SITE_CACHE)
                    .map((key) => caches.delete(key))
            ))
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

    // Never intercept or cache Service Worker scripts or the separate /app/ PWA scope
    if (url.pathname.endsWith('/sw.js') || url.pathname === '/sw.js') return;
    if (url.pathname === '/app' || url.pathname.startsWith('/app/')) return;

    event.respondWith(networkFirst(req));
});

async function networkFirst(req) {
    const cache = await caches.open(SITE_CACHE);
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
        const hit = await cache.match(req, { ignoreSearch: false })
            || await cache.match(req, { ignoreSearch: true });
        if (hit) return hit;
        if (req.mode === 'navigate') {
            return (await cache.match('/offline.html'))
                || (await cache.match('/'))
                || Response.error();
        }
        return Response.error();
    }
}
