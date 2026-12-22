#!/usr/bin/env node
// Local static server serving the staged dual-PWA site at both root (/) and subpath (/test/).
// Sets exact MIME types (notably application/wasm) without overriding Service Worker scope.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { DIST_DIR, stageSite } from './stage-e2e-site.mjs';

const PORT = Number(process.env.E2E_PORT || 4173);
const HOST = process.env.E2E_HOST || '127.0.0.1';
const SUBPATH_PREFIX = '/test';

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.webmanifest': 'application/manifest+json; charset=utf-8',
    '.wasm': 'application/wasm',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.webp': 'image/webp',
    '.ico': 'image/x-icon',
    '.txt': 'text/plain; charset=utf-8',
    '.pdf': 'application/pdf'
};

if (!fs.existsSync(DIST_DIR) || process.env.E2E_RESTAGE !== '0') {
    stageSite(DIST_DIR);
}

function safeResolve(relPath) {
    const normalized = path.posix.normalize('/' + relPath).replace(/^\/+/, '');
    const candidate = path.resolve(DIST_DIR, normalized);
    if (candidate !== DIST_DIR && !candidate.startsWith(DIST_DIR + path.sep)) {
        return null;
    }
    return candidate;
}

const server = http.createServer((req, res) => {
    const method = req.method || 'GET';
    if (method !== 'GET' && method !== 'HEAD') {
        res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Method Not Allowed');
        return;
    }

    const reqUrl = new URL(req.url || '/', `http://${HOST}:${PORT}`);
    let pathname = decodeURIComponent(reqUrl.pathname);

    // Strip optional subpath prefix (/test or /test/...) so both root and subpath serve the site
    let mountPrefix = '';
    if (pathname === SUBPATH_PREFIX) {
        res.writeHead(302, { Location: `${SUBPATH_PREFIX}/${reqUrl.search}` });
        res.end();
        return;
    }
    if (pathname.startsWith(`${SUBPATH_PREFIX}/`)) {
        mountPrefix = SUBPATH_PREFIX;
        pathname = pathname.slice(SUBPATH_PREFIX.length);
    }

    let filePath = safeResolve(pathname);
    if (!filePath) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Forbidden');
        return;
    }

    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        if (!pathname.endsWith('/')) {
            res.writeHead(302, { Location: `${mountPrefix}${pathname}/${reqUrl.search}` });
            res.end();
            return;
        }
        filePath = path.join(filePath, 'index.html');
    }

    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not Found');
        return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const stat = fs.statSync(filePath);
    const headers = {
        'Content-Type': contentType,
        'Content-Length': String(stat.size),
        'Cache-Control': 'no-store'
    };

    res.writeHead(200, headers);
    if (method === 'HEAD') {
        res.end();
        return;
    }
    fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, HOST, () => {
    console.log(`Filmsammlung E2E server listening at http://${HOST}:${PORT}/ and http://${HOST}:${PORT}${SUBPATH_PREFIX}/`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => {
        server.close(() => process.exit(0));
    });
}
