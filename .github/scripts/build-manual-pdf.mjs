import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

function loadChromium() {
  const req = createRequire(import.meta.url);
  const candidates = [];
  if (process.env.PLAYWRIGHT_MODULE_PATH) {
    candidates.push(process.env.PLAYWRIGHT_MODULE_PATH);
  }
  if (process.env.NODE_PATH) {
    for (const dir of process.env.NODE_PATH.split(path.delimiter).filter(Boolean)) {
      candidates.push(path.join(dir, 'playwright'));
    }
  }
  candidates.push('playwright');

  let lastErr;
  for (const candidate of candidates) {
    try {
      const pw = req(candidate);
      if (pw && pw.chromium) return pw.chromium;
    } catch (err) {
      lastErr = err;
    }
  }
  throw new Error(
    `Could not load 'playwright' from [${candidates.join(', ')}]. Last error: ${lastErr?.message || lastErr}`
  );
}

const chromium = loadChromium();

// Parse CLI args: <siteRoot> <outPath> [manifestPath] [--lang both|de|en]
const args = process.argv.slice(2);
let lang = 'both';
const positional = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--lang' && args[i + 1]) {
    lang = args[++i].toLowerCase();
  } else {
    positional.push(args[i]);
  }
}
if (!['both', 'de', 'en'].includes(lang)) {
  throw new Error(`Invalid --lang value: ${lang} (expected both, de, or en)`);
}

const siteRoot = path.resolve(positional[0] || 'github-pages');
const outPath = path.resolve(
  positional[1] ||
    (lang === 'de'
      ? 'github-pages/manual/filmsammlung-user-manual-de.pdf'
      : lang === 'en'
        ? 'github-pages/manual/filmsammlung-user-manual-en.pdf'
        : 'github-pages/manual/filmsammlung-user-manual-de-en.pdf')
);
const manifestPath = positional[2] ? path.resolve(positional[2]) : `${outPath}.headings.json`;

const FOOTER_LABELS = {
  both: 'Filmsammlung — Benutzerhandbuch / User Manual (DE-CH &amp; EN)',
  de: 'Filmsammlung — Benutzerhandbuch (Deutsch · de-CH)',
  en: 'Filmsammlung — User Manual (English · en)',
};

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

  await page.evaluate(async (targetLang) => {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
    if (typeof window.__setManualViewMode === 'function') {
      window.__setManualViewMode(targetLang);
    } else {
      document.body.setAttribute('data-view-lang', targetLang);
    }
    if (typeof window.__prepareManualForPrint === 'function') {
      window.__prepareManualForPrint(targetLang);
    } else {
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      document.querySelectorAll('[data-diag-panel]').forEach((p) => { p.hidden = false; });
    }
  }, lang);

  await page.emulateMedia({ media: 'print', colorScheme: 'light' });

  // Extract visible-language heading text AFTER applying print media & data-view-lang
  const headings = await page.evaluate((targetLang) => {
    function visibleText(el) {
      const clone = el.cloneNode(true);
      if (targetLang === 'de') {
        clone.querySelectorAll('.bi-en, .bi-sep, [data-col="en"]').forEach((n) => n.remove());
      } else if (targetLang === 'en') {
        clone.querySelectorAll('.bi-de, .bi-sep, [data-col="de"]').forEach((n) => n.remove());
      }
      return (clone.textContent || '').replace(/\s+/g, ' ').trim();
    }

    const items = [];
    document.querySelectorAll('details.m-section').forEach((sec) => {
      const secId = sec.id || '';
      const h2 = sec.querySelector('h2.m-sec-title');
      if (!secId || !h2) return;
      const children = [];
      sec.querySelectorAll('article.m-sub[id]').forEach((sub) => {
        const h3 = sub.querySelector('.m-sub-head h3');
        if (!h3) return;
        children.push({
          id: sub.id,
          level: 2,
          title: visibleText(h3),
        });
      });
      items.push({
        id: secId,
        level: 1,
        title: visibleText(h2),
        children,
      });
    });
    return items;
  }, lang);

  if (!headings.length) {
    throw new Error('No manual section headings (details.m-section > h2.m-sec-title) found.');
  }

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
      `<span>${FOOTER_LABELS[lang]}</span>` +
      '<span><span class="pageNumber"></span> / <span class="totalPages"></span></span>' +
      '</div>',
    margin: {
      top: '12mm',
      right: '11mm',
      bottom: '15mm',
      left: '11mm',
    },
  });

  fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
  fs.writeFileSync(manifestPath, JSON.stringify({ lang, sections: headings }, null, 2), 'utf8');

  const stats = fs.statSync(outPath);
  const subCount = headings.reduce((acc, s) => acc + s.children.length, 0);
  console.log(`Generated [${lang}] ${outPath} (${stats.size} bytes)`);
  console.log(`Wrote headings manifest [${lang}] ${manifestPath} (${headings.length} sections, ${subCount} subsections)`);
} finally {
  if (browser) await browser.close();
  server.close();
}
