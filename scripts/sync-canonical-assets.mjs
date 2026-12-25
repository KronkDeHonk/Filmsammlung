#!/usr/bin/env node
// Canonical dual-PWA asset staging, mirror synchronization, and parity checker.
//
// Canonical sources (single source of truth):
//   1. App PWA (/app/ & Android WebView):
//        filmsammlung.html, manifest.webmanifest, sw.js, css/, js/, icons/
//   2. Portal PWA (/portal/ + static site shell):
//        github-pages/ (site shell, portal/, assets/icons/, invite/, share/,
//        privacy/, delete-account/, manual/, .nojekyll, .well-known/assetlinks.json)
//   3. Shared manual SVG diagrams:
//        docs/manual/assets/
//   4. Shared offline QR helper:
//        js/vendor/qrcode-svg.js
//
// Usage:
//   node scripts/sync-canonical-assets.mjs --check [--strict-mirrors]
//   node scripts/sync-canonical-assets.mjs --sync-mirrors
//   node scripts/sync-canonical-assets.mjs --stage-pages <targetDir> [--clean-target]
//
// Guardrails:
//   - Never touches cloudflare-d1-worker/ or cloudflare-ddd-proxy/.
//   - Verifies zxing_reader.wasm size (958792 bytes) and exact SHA-256 before/after copy.
//   - Never leaves root PWA scope-hijack files (sw.js, portal-sw.js, manifest.webmanifest,
//     portal-manifest.webmanifest) at the Pages root.
//   - Enforces Swiss Standard German (de-CH, no Eszett) across canonical text assets.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, '..');

export const EXPECTED_WASM_SIZE = 958792;
export const EXPECTED_WASM_SHA256 = '98354cd653ca45dd875673c34ab4b0e995672f3eda758d6ab79a1ed8b77811f1';

export const FORBIDDEN_PAGES_ROOT_FILES = [
    'manifest.webmanifest',
    'portal-manifest.webmanifest',
    'sw.js',
    'portal-sw.js'
];

export const APP_CANONICAL_FILES = ['filmsammlung.html', 'manifest.webmanifest', 'sw.js'];
export const APP_CANONICAL_DIRS = ['icons', 'css', 'js'];

const TEXT_EXTS = new Set(['.html', '.md', '.css', '.svg', '.webmanifest', '.txt', '.js', '.mjs', '.json']);
const NORMALIZER_RE = /replace\(\/[\[\]\\u00df\u1e9e\u00df\u1e9e]|\u00e4\u00f6\u00fc\u00df|niemals '\u00df'|statt \u00df|Eszett/;

function sha256File(filePath) {
    return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

export function verifyWasmFile(filePath) {
    if (!fs.existsSync(filePath)) {
        throw new Error(`Missing required WASM file: ${filePath}`);
    }
    const stat = fs.statSync(filePath);
    const sha = sha256File(filePath);
    if (stat.size !== EXPECTED_WASM_SIZE) {
        throw new Error(`WASM size mismatch at ${filePath}: ${stat.size} != ${EXPECTED_WASM_SIZE}`);
    }
    if (sha !== EXPECTED_WASM_SHA256) {
        throw new Error(`WASM SHA-256 mismatch at ${filePath}: ${sha} != ${EXPECTED_WASM_SHA256}`);
    }
    return { size: stat.size, sha256: sha };
}

function copyDirClean(src, dest, { preserveNames = [] } = {}) {
    if (!fs.existsSync(src)) {
        throw new Error(`Missing source directory: ${src}`);
    }
    const preserved = new Map();
    if (fs.existsSync(dest) && preserveNames.length > 0) {
        for (const name of preserveNames) {
            const p = path.join(dest, name);
            if (fs.existsSync(p)) {
                preserved.set(name, fs.readFileSync(p));
            }
        }
    }
    fs.rmSync(dest, { recursive: true, force: true });
    copyDirRecursive(src, dest);
    for (const [name, content] of preserved.entries()) {
        fs.writeFileSync(path.join(dest, name), content);
    }
}

function copyDirRecursive(src, dest, { excludeNames = new Set() } = {}) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
        if (excludeNames.has(entry.name)) continue;
        const srcPath = path.join(src, entry.name);
        const destPath = path.join(dest, entry.name);
        if (entry.isDirectory()) {
            copyDirRecursive(srcPath, destPath);
        } else {
            fs.copyFileSync(srcPath, destPath);
        }
    }
}

function listFilesRelative(dir, base = dir) {
    if (!fs.existsSync(dir)) return [];
    const results = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            results.push(...listFilesRelative(full, base));
        } else if (entry.isFile()) {
            results.push(path.relative(base, full).replace(/\\/g, '/'));
        }
    }
    return results.sort();
}

function diffDirs(dirA, dirB, { ignoreNames = new Set() } = {}) {
    const diffs = [];
    const filesA = listFilesRelative(dirA).filter((f) => !ignoreNames.has(f));
    const filesB = listFilesRelative(dirB).filter((f) => !ignoreNames.has(f));
    const setA = new Set(filesA);
    const setB = new Set(filesB);
    for (const f of filesA) {
        if (!setB.has(f)) {
            diffs.push(`only in ${path.relative(REPO_ROOT, dirA)}: ${f}`);
        } else {
            const bufA = fs.readFileSync(path.join(dirA, f));
            const bufB = fs.readFileSync(path.join(dirB, f));
            if (!bufA.equals(bufB)) {
                diffs.push(`content differs: ${path.relative(REPO_ROOT, path.join(dirA, f))} vs ${path.relative(REPO_ROOT, path.join(dirB, f))}`);
            }
        }
    }
    for (const f of filesB) {
        if (!setA.has(f)) {
            diffs.push(`only in ${path.relative(REPO_ROOT, dirB)}: ${f}`);
        }
    }
    return diffs;
}

function diffFiles(fileA, fileB) {
    if (!fs.existsSync(fileA)) return [`missing: ${path.relative(REPO_ROOT, fileA)}`];
    if (!fs.existsSync(fileB)) return [`missing: ${path.relative(REPO_ROOT, fileB)}`];
    if (!fs.readFileSync(fileA).equals(fs.readFileSync(fileB))) {
        return [`content differs: ${path.relative(REPO_ROOT, fileA)} vs ${path.relative(REPO_ROOT, fileB)}`];
    }
    return [];
}

function checkDeChInPath(targetPath, repoRoot, errors) {
    if (!fs.existsSync(targetPath)) return;
    const stat = fs.statSync(targetPath);
    const files = stat.isDirectory()
        ? listFilesRelative(targetPath).map((rel) => path.join(targetPath, rel))
        : [targetPath];

    for (const fp of files) {
        const rel = path.relative(repoRoot, fp).replace(/\\/g, '/');
        if (rel.includes('/.git/') || rel.startsWith('.git/') || rel.startsWith('github-pages/.github/')) continue;
        const ext = path.extname(fp).toLowerCase();
        if (!TEXT_EXTS.has(ext)) continue;
        if (rel.includes('vendor/') && ext === '.js') continue;
        const lines = fs.readFileSync(fp, 'utf8').split(/\r?\n/);
        lines.forEach((line, idx) => {
            if (line.includes('\u00df') || line.includes('\u1e9e')) {
                if ((ext === '.js' || ext === '.mjs') && NORMALIZER_RE.test(line)) {
                    return;
                }
                errors.push(`de-CH violation (Eszett) at ${rel}:${idx + 1}: ${line.trim().slice(0, 100)}`);
            }
        });
    }
}

function copyAppFileSafe(src, dest) {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
}

function copyAppDirPreservingWasm(srcDir, destDir) {
    const srcWasm = path.join(srcDir, 'vendor', 'zxing_reader.wasm');
    const destWasm = path.join(destDir, 'vendor', 'zxing_reader.wasm');
    const isJsDir = path.basename(srcDir) === 'js';

    if (isJsDir) {
        verifyWasmFile(srcWasm);
        // If destination WASM already matches expected checksum, keep its bytes/mtime untouched.
        const destWasmMatches =
            fs.existsSync(destWasm) &&
            fs.statSync(destWasm).size === EXPECTED_WASM_SIZE &&
            sha256File(destWasm) === EXPECTED_WASM_SHA256;

        const savedWasm = destWasmMatches ? fs.readFileSync(destWasm) : null;
        fs.rmSync(destDir, { recursive: true, force: true });
        copyDirRecursive(srcDir, destDir);
        if (savedWasm) {
            fs.mkdirSync(path.dirname(destWasm), { recursive: true });
            fs.writeFileSync(destWasm, savedWasm);
        }
        verifyWasmFile(destWasm);
        return;
    }

    copyDirClean(srcDir, destDir);
}

export function stagePagesSite(targetDir, { repoRoot = REPO_ROOT, cleanTarget = true } = {}) {
    const ghPagesDir = path.join(repoRoot, 'github-pages');
    const resolvedTarget = path.resolve(targetDir);

    if (resolvedTarget === repoRoot) {
        throw new Error('Refusing to stage directly into repository root.');
    }

    // Validate canonical sources before touching targetDir
    verifyWasmFile(path.join(repoRoot, 'js', 'vendor', 'zxing_reader.wasm'));
    for (const f of APP_CANONICAL_FILES) {
        if (!fs.existsSync(path.join(repoRoot, f))) {
            throw new Error(`Missing canonical App PWA file: ${f}`);
        }
    }
    for (const d of APP_CANONICAL_DIRS) {
        if (!fs.existsSync(path.join(repoRoot, d))) {
            throw new Error(`Missing canonical App PWA directory: ${d}`);
        }
    }
    for (const rel of [
        'portal/index.html',
        'portal/manifest.webmanifest',
        'portal/sw.js',
        'assets/icons',
        'assets/site.css',
        'assets/site.js'
    ]) {
        if (!fs.existsSync(path.join(ghPagesDir, rel))) {
            throw new Error(`Missing canonical Portal file/dir: github-pages/${rel}`);
        }
    }

    if (cleanTarget) {
        fs.rmSync(resolvedTarget, { recursive: true, force: true });
        fs.mkdirSync(resolvedTarget, { recursive: true });
    } else {
        fs.mkdirSync(resolvedTarget, { recursive: true });
        for (const entry of fs.readdirSync(resolvedTarget)) {
            if (entry === '.git' || entry === '.github') continue;
            fs.rmSync(path.join(resolvedTarget, entry), { recursive: true, force: true });
        }
    }

    // Copy canonical Portal & static site shell (excluding .github; handled by allowlist below or caller)
    copyDirRecursive(ghPagesDir, resolvedTarget, { excludeNames: new Set(['.github', '.git']) });
    fs.writeFileSync(path.join(resolvedTarget, '.nojekyll'), '');

    // Ensure root has no manifest or service worker claiming scope: /
    for (const forbidden of FORBIDDEN_PAGES_ROOT_FILES) {
        fs.rmSync(path.join(resolvedTarget, forbidden), { force: true });
    }

    // Stage canonical shared Portal icons into /portal/assets/icons/
    const portalIconsDest = path.join(resolvedTarget, 'portal', 'assets', 'icons');
    copyDirClean(path.join(ghPagesDir, 'assets', 'icons'), portalIconsDest);

    // Stage canonical shared QR helper into /assets/vendor/qrcode-svg.js
    const qrSrc = path.join(repoRoot, 'js', 'vendor', 'qrcode-svg.js');
    if (fs.existsSync(qrSrc)) {
        copyAppFileSafe(qrSrc, path.join(resolvedTarget, 'assets', 'vendor', 'qrcode-svg.js'));
    }

    // Stage canonical manual SVG diagrams if docs/manual/assets exists
    const docsManualAssets = path.join(repoRoot, 'docs', 'manual', 'assets');
    if (fs.existsSync(docsManualAssets)) {
        copyDirClean(docsManualAssets, path.join(resolvedTarget, 'manual', 'assets'));
    }

    // Stage canonical App PWA into /app/ (preserving github-pages/app/FEATURES.md)
    const appDest = path.join(resolvedTarget, 'app');
    fs.mkdirSync(appDest, { recursive: true });
    const appFeaturesSrc = path.join(ghPagesDir, 'app', 'FEATURES.md');
    copyAppFileSafe(path.join(repoRoot, 'filmsammlung.html'), path.join(appDest, 'index.html'));
    copyAppFileSafe(path.join(repoRoot, 'filmsammlung.html'), path.join(appDest, 'filmsammlung.html'));
    copyAppFileSafe(path.join(repoRoot, 'manifest.webmanifest'), path.join(appDest, 'manifest.webmanifest'));
    copyAppFileSafe(path.join(repoRoot, 'sw.js'), path.join(appDest, 'sw.js'));
    for (const dir of APP_CANONICAL_DIRS) {
        copyAppDirPreservingWasm(path.join(repoRoot, dir), path.join(appDest, dir));
    }
    if (fs.existsSync(appFeaturesSrc)) {
        copyAppFileSafe(appFeaturesSrc, path.join(appDest, 'FEATURES.md'));
    }

    // Final invariant verification on staged output
    for (const forbidden of FORBIDDEN_PAGES_ROOT_FILES) {
        if (fs.existsSync(path.join(resolvedTarget, forbidden))) {
            throw new Error(`Forbidden root PWA scope-hijack file staged: ${forbidden}`);
        }
    }
    verifyWasmFile(path.join(appDest, 'js', 'vendor', 'zxing_reader.wasm'));

    return resolvedTarget;
}

export function syncMirrors({ repoRoot = REPO_ROOT } = {}) {
    verifyWasmFile(path.join(repoRoot, 'js', 'vendor', 'zxing_reader.wasm'));

    const androidAssets = path.join(repoRoot, 'app', 'src', 'main', 'assets');
    const pagesApp = path.join(repoRoot, 'github-pages', 'app');
    const ghPagesDir = path.join(repoRoot, 'github-pages');

    // Sync Android legacy mirror if present
    if (fs.existsSync(androidAssets)) {
        for (const f of APP_CANONICAL_FILES) {
            copyAppFileSafe(path.join(repoRoot, f), path.join(androidAssets, f));
        }
        for (const d of APP_CANONICAL_DIRS) {
            copyAppDirPreservingWasm(path.join(repoRoot, d), path.join(androidAssets, d));
        }
    }

    // Sync github-pages/app/ mirror (preserving FEATURES.md)
    fs.mkdirSync(pagesApp, { recursive: true });
    copyAppFileSafe(path.join(repoRoot, 'filmsammlung.html'), path.join(pagesApp, 'index.html'));
    copyAppFileSafe(path.join(repoRoot, 'filmsammlung.html'), path.join(pagesApp, 'filmsammlung.html'));
    copyAppFileSafe(path.join(repoRoot, 'manifest.webmanifest'), path.join(pagesApp, 'manifest.webmanifest'));
    copyAppFileSafe(path.join(repoRoot, 'sw.js'), path.join(pagesApp, 'sw.js'));
    for (const d of APP_CANONICAL_DIRS) {
        copyAppDirPreservingWasm(path.join(repoRoot, d), path.join(pagesApp, d));
    }

    // Sync canonical Portal icons -> portal/assets/icons/
    const canonicalPortalIcons = path.join(ghPagesDir, 'assets', 'icons');
    if (fs.existsSync(canonicalPortalIcons)) {
        copyDirClean(canonicalPortalIcons, path.join(ghPagesDir, 'portal', 'assets', 'icons'));
    }

    // Sync canonical QR helper -> github-pages/assets/vendor/qrcode-svg.js
    const qrSrc = path.join(repoRoot, 'js', 'vendor', 'qrcode-svg.js');
    if (fs.existsSync(qrSrc)) {
        copyAppFileSafe(qrSrc, path.join(ghPagesDir, 'assets', 'vendor', 'qrcode-svg.js'));
    }

    // Sync canonical manual SVG diagrams -> github-pages/manual/assets/
    const docsManualAssets = path.join(repoRoot, 'docs', 'manual', 'assets');
    if (fs.existsSync(docsManualAssets)) {
        copyDirClean(docsManualAssets, path.join(ghPagesDir, 'manual', 'assets'));
    }

    // Ensure root scope-hijack files never exist in github-pages/
    for (const forbidden of FORBIDDEN_PAGES_ROOT_FILES) {
        fs.rmSync(path.join(ghPagesDir, forbidden), { force: true });
    }
}

export function checkCanonicalAssets({ repoRoot = REPO_ROOT, strictMirrors = false } = {}) {
    const errors = [];
    const warnings = [];
    const ghPagesDir = path.join(repoRoot, 'github-pages');

    // 1. Canonical App PWA files & WASM integrity
    for (const f of APP_CANONICAL_FILES) {
        if (!fs.existsSync(path.join(repoRoot, f))) {
            errors.push(`Missing canonical App PWA file: ${f}`);
        }
    }
    for (const d of APP_CANONICAL_DIRS) {
        if (!fs.existsSync(path.join(repoRoot, d))) {
            errors.push(`Missing canonical App PWA directory: ${d}`);
        }
    }

    for (const wasmRel of [
        'js/vendor/zxing_reader.wasm',
        'app/src/main/assets/js/vendor/zxing_reader.wasm',
        'github-pages/app/js/vendor/zxing_reader.wasm'
    ]) {
        const wasmFull = path.join(repoRoot, wasmRel);
        if (wasmRel === 'js/vendor/zxing_reader.wasm' || fs.existsSync(wasmFull)) {
            try {
                const { size } = verifyWasmFile(wasmFull);
                console.log(`WASM OK: ${wasmRel} (${size} bytes)`);
            } catch (err) {
                errors.push(err.message);
            }
        }
    }

    // 2. Root scope-hijack files forbidden in github-pages/
    for (const forbidden of FORBIDDEN_PAGES_ROOT_FILES) {
        if (fs.existsSync(path.join(ghPagesDir, forbidden))) {
            errors.push(`Forbidden Pages root PWA scope-hijack file exists: github-pages/${forbidden}`);
        }
    }

    // 3. Canonical Portal files & manifest scope checks
    for (const rel of [
        'portal/index.html',
        'portal/manifest.webmanifest',
        'portal/sw.js',
        'assets/icons',
        'assets/site.css',
        'assets/site.js',
        '.nojekyll',
        '.well-known/assetlinks.json'
    ]) {
        if (!fs.existsSync(path.join(ghPagesDir, rel))) {
            errors.push(`Missing canonical Portal file/dir: github-pages/${rel}`);
        }
    }

    for (const [label, manifestRel, expectedScope] of [
        ['App PWA', 'manifest.webmanifest', '/app/'],
        ['Portal PWA', 'github-pages/portal/manifest.webmanifest', '/portal/']
    ]) {
        const mp = path.join(repoRoot, manifestRel);
        if (fs.existsSync(mp)) {
            try {
                const m = JSON.parse(fs.readFileSync(mp, 'utf8'));
                for (const key of ['id', 'start_url', 'scope']) {
                    if (m[key] !== expectedScope) {
                        errors.push(`${label} manifest ${manifestRel}: ${key}=${JSON.stringify(m[key])} != ${JSON.stringify(expectedScope)}`);
                    }
                }
            } catch (err) {
                errors.push(`${label} manifest parse error (${manifestRel}): ${err.message}`);
            }
        }
    }

    // 4. Mirror parity checks (only for mirrors present on disk)
    const mirrorDiffs = [];
    const androidAssets = path.join(repoRoot, 'app', 'src', 'main', 'assets');
    if (fs.existsSync(androidAssets)) {
        for (const f of APP_CANONICAL_FILES) {
            mirrorDiffs.push(...diffFiles(path.join(repoRoot, f), path.join(androidAssets, f)));
        }
        for (const d of APP_CANONICAL_DIRS) {
            mirrorDiffs.push(...diffDirs(path.join(repoRoot, d), path.join(androidAssets, d)));
        }
    }

    const pagesApp = path.join(ghPagesDir, 'app');
    if (fs.existsSync(pagesApp)) {
        mirrorDiffs.push(...diffFiles(path.join(repoRoot, 'filmsammlung.html'), path.join(pagesApp, 'index.html')));
        mirrorDiffs.push(...diffFiles(path.join(repoRoot, 'filmsammlung.html'), path.join(pagesApp, 'filmsammlung.html')));
        mirrorDiffs.push(...diffFiles(path.join(repoRoot, 'manifest.webmanifest'), path.join(pagesApp, 'manifest.webmanifest')));
        mirrorDiffs.push(...diffFiles(path.join(repoRoot, 'sw.js'), path.join(pagesApp, 'sw.js')));
        for (const d of APP_CANONICAL_DIRS) {
            mirrorDiffs.push(...diffDirs(path.join(repoRoot, d), path.join(pagesApp, d)));
        }
    }

    const portalIcons = path.join(ghPagesDir, 'portal', 'assets', 'icons');
    if (fs.existsSync(portalIcons)) {
        mirrorDiffs.push(...diffDirs(path.join(ghPagesDir, 'assets', 'icons'), portalIcons));
    }

    const pagesQr = path.join(ghPagesDir, 'assets', 'vendor', 'qrcode-svg.js');
    if (fs.existsSync(pagesQr)) {
        mirrorDiffs.push(...diffFiles(path.join(repoRoot, 'js', 'vendor', 'qrcode-svg.js'), pagesQr));
    }

    const docsManualAssets = path.join(repoRoot, 'docs', 'manual', 'assets');
    const pagesManualAssets = path.join(ghPagesDir, 'manual', 'assets');
    if (fs.existsSync(docsManualAssets) && fs.existsSync(pagesManualAssets)) {
        mirrorDiffs.push(...diffDirs(docsManualAssets, pagesManualAssets));
    }

    if (mirrorDiffs.length > 0) {
        if (strictMirrors) {
            errors.push(...mirrorDiffs.map((d) => `Mirror drift: ${d}`));
        } else {
            warnings.push(...mirrorDiffs.map((d) => `Mirror drift: ${d}`));
        }
    }

    // 5. de-CH orthography check on canonical App PWA & Portal files
    for (const rel of [...APP_CANONICAL_FILES, ...APP_CANONICAL_DIRS, 'scripts', 'github-pages']) {
        checkDeChInPath(path.join(repoRoot, rel), repoRoot, errors);
    }

    for (const w of warnings) {
        console.warn(`WARN: ${w}`);
    }
    if (errors.length > 0) {
        console.error('Canonical asset check FAILED:');
        for (const e of errors) {
            console.error(`  - ${e}`);
        }
        return false;
    }

    console.log(
        `OK: Canonical App PWA & Portal assets valid (root isolation OK, de-CH OK, mirrors ${mirrorDiffs.length === 0 ? 'in sync' : `${mirrorDiffs.length} warning(s)`}).`
    );
    return true;
}

function parseArgs(argv) {
    const args = {
        mode: '',
        targetDir: '',
        cleanTarget: true,
        strictMirrors: false
    };
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a === '--check') args.mode = 'check';
        else if (a === '--sync-mirrors') args.mode = 'sync-mirrors';
        else if (a === '--stage-pages') {
            args.mode = 'stage-pages';
            args.targetDir = argv[++i] || '';
        } else if (a === '--preserve-dot-github') {
            args.cleanTarget = false;
        } else if (a === '--strict-mirrors') {
            args.strictMirrors = true;
        } else {
            throw new Error(`Unknown argument: ${a}`);
        }
    }
    return args;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const args = parseArgs(process.argv.slice(2));
    if (args.mode === 'check') {
        process.exit(checkCanonicalAssets({ strictMirrors: args.strictMirrors }) ? 0 : 1);
    } else if (args.mode === 'sync-mirrors') {
        syncMirrors();
        console.log('OK: Synchronized derived mirrors from canonical sources (WASM verified).');
    } else if (args.mode === 'stage-pages') {
        if (!args.targetDir) {
            throw new Error('--stage-pages requires a target directory path');
        }
        const out = stagePagesSite(args.targetDir, { cleanTarget: args.cleanTarget });
        console.log(`OK: Staged dual-PWA site into ${out}`);
    } else {
        console.error(
            'Usage: node scripts/sync-canonical-assets.mjs (--check [--strict-mirrors] | --sync-mirrors | --stage-pages <dir> [--preserve-dot-github])'
        );
        process.exit(2);
    }
}
