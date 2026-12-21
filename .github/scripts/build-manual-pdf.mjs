import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const siteRoot = path.resolve(process.argv[2] || 'github-pages');
const outPath = path.resolve(process.argv[3] || 'github-pages/manual/filmsammlung-user-manual-de-en.pdf');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
  '.woff2': 'font/woff2',
};

const server = http.createServer((req, res) => {
  const reqPath = decodeURIComponent((req.url || '/').split('?')[0]);
  let filePath = path.join(siteRoot, reqPath);
  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, 'index.html');
  }
  if (!filePath.startsWith(siteRoot) || !fs.existsSync(filePath)) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const url = `http://127.0.0.1:${port}/manual/`;

let browser;
try {
  browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    colorScheme: 'light',
  });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(async () => {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
    if (typeof window.__prepareManualForPrint === 'function') {
      window.__prepareManualForPrint();
    } else {
      document.body.setAttribute('data-view-lang', 'both');
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      document.querySelectorAll('[data-diag-panel]').forEach((p) => { p.hidden = false; });
    }
  });
  await page.emulateMedia({ media: 'print', colorScheme: 'light' });

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await page.pdf({
    path: outPath,
    format: 'A4',
    printBackground: true,
    preferCSSPageSize: true,
    outline: true,
    tagged: true,
    displayHeaderFooter: true,
    headerTemplate: '<div></div>',
    footerTemplate:
      '<div style="width:100%;font-size:7.5px;color:#64748b;padding:0 11mm;display:flex;justify-content:space-between;font-family:system-ui,-apple-system,sans-serif;">' +
      '<span>Filmsammlung — Benutzerhandbuch / User Manual (DE-CH &amp; EN)</span>' +
      '<span><span class="pageNumber"></span> / <span class="totalPages"></span></span>' +
      '</div>',
    margin: {
      top: '12mm',
      right: '11mm',
      bottom: '15mm',
      left: '11mm',
    },
  });

  const stats = fs.statSync(outPath);
  console.log(`Generated ${outPath} (${stats.size} bytes)`);
} finally {
  if (browser) await browser.close();
  server.close();
}
