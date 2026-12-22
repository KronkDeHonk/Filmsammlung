#!/usr/bin/env node
// Stages the exact GitHub Pages /app/ and /portal/ dual-PWA layout into .e2e-dist/
// mirroring .github/workflows/sync-pages.yml so Playwright tests production output.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, '..');
export const DIST_DIR = path.join(REPO_ROOT, '.e2e-dist');

function copyDir(src, dest) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
        const srcPath = path.join(src, entry.name);
        const destPath = path.join(dest, entry.name);
        if (entry.isDirectory()) {
            copyDir(srcPath, destPath);
        } else {
            fs.copyFileSync(srcPath, destPath);
        }
    }
}

function writePortalIndexIfMissing(portalDir) {
    const portalIndex = path.join(portalDir, 'index.html');
    if (fs.existsSync(portalIndex)) return;
    fs.writeFileSync(
        portalIndex,
        `<!DOCTYPE html>
<html lang="de-CH">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Filmsammlung Portal</title>
    <meta name="theme-color" content="#dc2626">
    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-status-bar-style" content="default">
    <meta name="apple-mobile-web-app-title" content="Filmsammlung Portal">
    <link rel="manifest" href="./manifest.webmanifest">
    <link rel="apple-touch-icon" sizes="180x180" href="./assets/icons/apple-touch-icon.png">
    <link rel="icon" type="image/png" sizes="192x192" href="./assets/icons/icon-192.png">
    <link rel="stylesheet" href="../assets/site.css?v=3">
    <script src="../assets/site.js?v=4" defer></script>
</head>
<body data-page="home">
    <main class="page-wrap">
        <section class="card">
            <div class="hero-eyebrow" data-i18n="eyebrow">Portal PWA</div>
            <h1 data-i18n="heading">Filmsammlung Portal</h1>
            <p class="lead" data-i18n="lead">Benutzerhandbuch, Gruppen-Einladungen, Cloud-Status und Datenschutz für Filmsammlung.</p>
            <div class="btn-row">
                <a class="btn btn-primary" href="../manual/" data-i18n="ctaManual">Benutzerhandbuch</a>
                <a class="btn btn-secondary" href="../invite/" data-i18n="ctaInvite">Einladung öffnen</a>
                <a class="btn btn-secondary" href="../app/" data-i18n="ctaApp">Web-App öffnen</a>
                <a class="btn btn-secondary" href="../privacy/" data-i18n="ctaPrivacy">Datenschutz</a>
            </div>
        </section>
    </main>
    <script>
        window.PAGE_I18N = {
            'de-CH': {
                pageTitle: 'Filmsammlung Portal',
                eyebrow: 'Portal PWA',
                heading: 'Filmsammlung Portal',
                lead: 'Benutzerhandbuch, Gruppen-Einladungen, Cloud-Status und Datenschutz für Filmsammlung.',
                ctaManual: 'Benutzerhandbuch',
                ctaInvite: 'Einladung öffnen',
                ctaApp: 'Web-App öffnen',
                ctaPrivacy: 'Datenschutz'
            },
            en: {
                pageTitle: 'Filmsammlung Portal',
                eyebrow: 'Portal PWA',
                heading: 'Filmsammlung Portal',
                lead: 'User manual, group invites, cloud status, and privacy for Filmsammlung.',
                ctaManual: 'User Manual',
                ctaInvite: 'Open Invite',
                ctaApp: 'Open Web App',
                ctaPrivacy: 'Privacy'
            }
        };
    </script>
</body>
</html>
`,
        'utf8'
    );
}

export function stageSite(targetDir = DIST_DIR) {
    fs.rmSync(targetDir, { recursive: true, force: true });
    fs.mkdirSync(targetDir, { recursive: true });

    const ghPagesDir = path.join(REPO_ROOT, 'github-pages');
    copyDir(ghPagesDir, targetDir);
    fs.writeFileSync(path.join(targetDir, '.nojekyll'), '');

    // Ensure root has no manifest or sw.js claiming scope: /
    for (const forbidden of [
        'manifest.webmanifest',
        'portal-manifest.webmanifest',
        'sw.js',
        'portal-sw.js'
    ]) {
        fs.rmSync(path.join(targetDir, forbidden), { force: true });
    }

    // 1. /portal/ PWA folder setup
    const portalDir = path.join(targetDir, 'portal');
    fs.mkdirSync(path.join(portalDir, 'assets'), { recursive: true });
    const portalManifestSrc = fs.existsSync(path.join(ghPagesDir, 'portal', 'manifest.webmanifest'))
        ? path.join(ghPagesDir, 'portal', 'manifest.webmanifest')
        : path.join(ghPagesDir, 'portal-manifest.webmanifest');
    const portalSwSrc = fs.existsSync(path.join(ghPagesDir, 'portal', 'sw.js'))
        ? path.join(ghPagesDir, 'portal', 'sw.js')
        : path.join(ghPagesDir, 'portal-sw.js');
    fs.copyFileSync(portalManifestSrc, path.join(portalDir, 'manifest.webmanifest'));
    fs.copyFileSync(portalSwSrc, path.join(portalDir, 'sw.js'));
    const portalIconsSrc = fs.existsSync(path.join(ghPagesDir, 'portal', 'assets', 'icons'))
        ? path.join(ghPagesDir, 'portal', 'assets', 'icons')
        : path.join(ghPagesDir, 'assets', 'icons');
    if (fs.existsSync(portalIconsSrc)) {
        copyDir(portalIconsSrc, path.join(portalDir, 'assets', 'icons'));
    } else {
        copyDir(path.join(REPO_ROOT, 'icons'), path.join(portalDir, 'assets', 'icons'));
    }
    writePortalIndexIfMissing(portalDir);

    // 2. /app/ Main PWA folder setup
    const appDir = path.join(targetDir, 'app');
    fs.mkdirSync(appDir, { recursive: true });
    fs.copyFileSync(path.join(REPO_ROOT, 'filmsammlung.html'), path.join(appDir, 'index.html'));
    fs.copyFileSync(path.join(REPO_ROOT, 'filmsammlung.html'), path.join(appDir, 'filmsammlung.html'));
    fs.copyFileSync(path.join(REPO_ROOT, 'manifest.webmanifest'), path.join(appDir, 'manifest.webmanifest'));
    copyDir(path.join(REPO_ROOT, 'icons'), path.join(appDir, 'icons'));
    copyDir(path.join(REPO_ROOT, 'css'), path.join(appDir, 'css'));
    copyDir(path.join(REPO_ROOT, 'js'), path.join(appDir, 'js'));
    fs.copyFileSync(path.join(REPO_ROOT, 'sw.js'), path.join(appDir, 'sw.js'));

    return targetDir;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const out = stageSite();
    console.log(`Staged dual-PWA site into ${out}`);
}
