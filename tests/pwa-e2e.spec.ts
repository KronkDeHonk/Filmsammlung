import { test, expect, Page } from '@playwright/test';

const BASES = ['', '/test'];

async function seedOnboardedApp(page: Page, extraLocalStorage: Record<string, string> = {}) {
    await page.addInitScript((entries) => {
        if (!window.sessionStorage.getItem('__e2e_seeded')) {
            window.localStorage.setItem('filmsammlung_lang', 'de-CH');
            window.localStorage.setItem('filmsammlung_tutorial_done_v1', '1');
            for (const [key, value] of Object.entries(entries)) {
                window.localStorage.setItem(key, value);
            }
            window.sessionStorage.setItem('__e2e_seeded', '1');
        }
    }, extraLocalStorage);
}

async function mockCameraUnavailable(page: Page) {
    await page.addInitScript(() => {
        const fakeDevices = {
            enumerateDevices: async () => [],
            getUserMedia: async () => {
                const err = new Error('No camera available');
                err.name = 'NotFoundError';
                throw err;
            },
            addEventListener: () => {},
            removeEventListener: () => {}
        };
        Object.defineProperty(navigator, 'mediaDevices', {
            configurable: true,
            get: () => fakeDevices
        });
    });
}

async function ensureSettingsOpen(page: Page) {
    const content = page.locator('#settings-content');
    const isVisible = await content.isVisible().catch(() => false);
    if (!isVisible) {
        await page.locator('.settings-section h2').click();
        await expect(content).toBeVisible();
    }
}

test.describe('Dual-PWA scope isolation, manifests, WASM MIME & offline reload', () => {
    for (const base of BASES) {
        const label = base || '/';

        test(`[${label}] blocks root PWA hijack, validates manifests & serves zxing_reader.wasm`, async ({ request }) => {
            // Ensure no root-level manifest or sw.js exists (prevents claiming scope: /)
            for (const forbidden of ['manifest.webmanifest', 'portal-manifest.webmanifest', 'sw.js', 'portal-sw.js']) {
                const res = await request.get(`${base}/${forbidden}`);
                expect(res.status(), `${base}/${forbidden} must not exist`).toBe(404);
            }

            // /app/ manifest contract
            const appManifestRes = await request.get(`${base}/app/manifest.webmanifest`);
            expect(appManifestRes.status()).toBe(200);
            const appManifest = await appManifestRes.json();
            expect(appManifest.id).toBe('/app/');
            expect(appManifest.start_url).toBe('/app/');
            expect(appManifest.scope).toBe('/app/');
            expect(appManifest.display).toBe('standalone');
            expect(appManifest.prefer_related_applications).toBe(false);

            // /portal/ manifest contract
            const portalManifestRes = await request.get(`${base}/portal/manifest.webmanifest`);
            expect(portalManifestRes.status()).toBe(200);
            const portalManifest = await portalManifestRes.json();
            expect(portalManifest.id).toBe('/portal/');
            expect(portalManifest.start_url).toBe('/portal/');
            expect(portalManifest.scope).toBe('/portal/');
            expect(portalManifest.display).toBe('standalone');
            expect(portalManifest.prefer_related_applications).toBe(false);

            // Offline ZXing WASM binary served with application/wasm
            const wasmRes = await request.get(`${base}/app/js/vendor/zxing_reader.wasm`);
            expect(wasmRes.status()).toBe(200);
            expect((wasmRes.headers()['content-type'] || '').toLowerCase()).toContain('application/wasm');
            const wasmBytes = await wasmRes.body();
            expect(wasmBytes.byteLength).toBeGreaterThan(500_000);
        });

        test(`[${label}] /app/ Service Worker scopes strictly to ${base}/app/ and survives offline reload`, async ({ page, context }) => {
            await seedOnboardedApp(page);
            await page.goto(`${base}/app/`, { waitUntil: 'domcontentloaded' });

            const swInfo = await page.evaluate(async () => {
                const reg = await navigator.serviceWorker.ready;
                const regs = await navigator.serviceWorker.getRegistrations();
                return {
                    readyScopePath: new URL(reg.scope).pathname,
                    allScopePaths: regs.map((r) => new URL(r.scope).pathname)
                };
            });

            expect(swInfo.readyScopePath).toBe(`${base}/app/`);
            expect(swInfo.allScopePaths).not.toContain('/');
            expect(swInfo.allScopePaths).not.toContain(`${base}/`);

            // Reload once so the active Service Worker controls the page
            await page.reload({ waitUntil: 'domcontentloaded' });
            const hasController = await page.evaluate(() => Boolean(navigator.serviceWorker.controller));
            expect(hasController).toBe(true);

            // Go offline and verify /app/ reloads from APP_CACHE with offline banner
            await context.setOffline(true);
            try {
                await page.reload({ waitUntil: 'domcontentloaded' });
                await expect(page.locator('#btn-add-movies')).toBeVisible();
                await expect(page.locator('#pwa-offline-banner')).toBeVisible();
                const offlineWasmCached = await page.evaluate(async () => {
                    const hit = await caches.match('./js/vendor/zxing_reader.wasm');
                    return Boolean(hit);
                });
                expect(offlineWasmCached).toBe(true);
            } finally {
                await context.setOffline(false);
            }
        });

        test(`[${label}] /portal/ Service Worker scopes strictly to ${base}/portal/ and survives offline reload`, async ({ page, context }) => {
            await page.goto(`${base}/portal/`, { waitUntil: 'domcontentloaded' });

            const swInfo = await page.evaluate(async () => {
                const reg = await navigator.serviceWorker.ready;
                const regs = await navigator.serviceWorker.getRegistrations();
                return {
                    readyScopePath: new URL(reg.scope).pathname,
                    allScopePaths: regs.map((r) => new URL(r.scope).pathname)
                };
            });

            expect(swInfo.readyScopePath).toBe(`${base}/portal/`);
            expect(swInfo.allScopePaths).not.toContain('/');
            expect(swInfo.allScopePaths).not.toContain(`${base}/`);
            expect(swInfo.allScopePaths).not.toContain(`${base}/app/`);

            await page.reload({ waitUntil: 'domcontentloaded' });
            const hasController = await page.evaluate(() => Boolean(navigator.serviceWorker.controller));
            expect(hasController).toBe(true);

            await context.setOffline(true);
            try {
                await page.reload({ waitUntil: 'domcontentloaded' });
                await expect(page.locator('h1')).toContainText('Filmsammlung Portal');
            } finally {
                await context.setOffline(false);
            }
        });
    }
});

test.describe('Scanner capability fallback, consecutive mode & disabled setting', () => {
    test('falls back to photo upload + manual entry when live camera is unavailable', async ({ page }) => {
        await mockCameraUnavailable(page);
        await seedOnboardedApp(page);
        await page.goto('/app/', { waitUntil: 'domcontentloaded' });

        await page.locator('#btn-scan-barcode').click();
        await expect(page.locator('#web-scanner-dialog')).toHaveClass(/open/);
        await expect(page.locator('#web-scanner-capability-notice')).toBeVisible();
        await expect(page.locator('#web-scanner-camera-controls')).toBeHidden();

        const fileInput = page.locator('#web-scanner-file-input');
        await expect(fileInput).toHaveAttribute('accept', 'image/*');
        await expect(fileInput).toHaveAttribute('capture', 'environment');

        // Manual code entry remains active and transitions to barcode dialog
        await page.locator('#web-scanner-manual-input').fill('4006381333931');
        await page.locator('#web-scanner-manual-submit-btn').click();
        await expect(page.locator('#barcode-dialog')).toHaveClass(/open/);
        await expect(page.locator('#barcode-result-code')).toContainText('4006381333931');
    });

    test('consecutive scan toggle handles duplicate cooldown and undo-last', async ({ page }) => {
        await mockCameraUnavailable(page);
        await seedOnboardedApp(page);
        await page.goto('/app/', { waitUntil: 'domcontentloaded' });

        await page.locator('#btn-scan-barcode').click();
        await expect(page.locator('#web-scanner-dialog')).toHaveClass(/open/);

        const toggle = page.locator('#web-scanner-consecutive-toggle');
        await toggle.check();
        await expect(toggle).toBeChecked();

        // First code accepted
        await page.locator('#web-scanner-manual-input').fill('4006381333931');
        await page.locator('#web-scanner-manual-submit-btn').click();
        await expect(page.locator('#web-scanner-session-pill')).toHaveText('1');

        // Immediate duplicate skipped by cooldown
        await page.locator('#web-scanner-manual-input').fill('4006381333931');
        await page.locator('#web-scanner-manual-submit-btn').click();
        await expect(page.locator('#web-scanner-session-pill')).toHaveText('1');
        await expect(page.locator('#web-scanner-status')).toContainText('Doppel-Scan');

        // Second distinct code accepted
        await page.locator('#web-scanner-manual-input').fill('4006381333932');
        await page.locator('#web-scanner-manual-submit-btn').click();
        await expect(page.locator('#web-scanner-session-pill')).toHaveText('2');

        // Undo removes last entry
        await page.locator('#web-scanner-undo-last-btn').click();
        await expect(page.locator('#web-scanner-session-pill')).toHaveText('1');
    });

    test('barcodeScannerEnabled=false hides scanner controls and persists across reload', async ({ page }) => {
        await seedOnboardedApp(page);
        await page.goto('/app/', { waitUntil: 'domcontentloaded' });

        await ensureSettingsOpen(page);
        const enabledCheck = page.locator('#barcode-scanner-enabled-check');
        await expect(enabledCheck).toBeChecked();
        await enabledCheck.uncheck();

        await expect(page.locator('#btn-scan-barcode')).toBeHidden();
        await expect(page.locator('#barcode-consecutive-setting-wrap')).toBeHidden();
        await expect(page.locator('#search-input')).toBeVisible();
        await expect(page.locator('#btn-add-movies')).toBeVisible();

        await page.reload({ waitUntil: 'domcontentloaded' });
        await expect(page.locator('#btn-scan-barcode')).toBeHidden();
    });
});

test.describe('Onboarding tutorial, trailer attributes & de-CH copy', () => {
    test('click-the-target tutorial advances, skips via Escape, and restarts from Settings', async ({ page }) => {
        await page.goto('/app/', { waitUntil: 'domcontentloaded' });

        // First-run language onboarding appears
        await expect(page.locator('#language-onboarding-dialog')).toHaveClass(/open/);
        await page.locator('#onboarding-lang-de-ch').click();
        await page.locator('#onboarding-lang-confirm').click();

        // Spotlight tutorial auto-starts on first run
        const overlay = page.locator('#spotlight-tutorial-overlay');
        await expect(overlay).toBeVisible();
        await expect(page.locator('#spotlight-tutorial-badge')).toContainText('1');

        const tutorialText = await overlay.innerText();
        expect(tutorialText).not.toMatch(/[ßẞ]/);

        // Clicking highlighted target (#btn-add-movies) advances to step 2
        await page.locator('#btn-add-movies').click();
        await expect(page.locator('#spotlight-tutorial-badge')).toContainText('2');

        // Escape exits and persists completion
        await page.keyboard.press('Escape');
        await expect(overlay).toBeHidden();
        const savedFlag = await page.evaluate(() => localStorage.getItem('filmsammlung_tutorial_done_v1'));
        expect(savedFlag).toBe('1');

        // Restart from Settings and exit via Skip button
        await ensureSettingsOpen(page);
        await page.locator('#btn-restart-tutorial').click();
        await expect(overlay).toBeVisible();
        await expect(page.locator('#spotlight-tutorial-badge')).toContainText('1');
        await page.locator('#spotlight-tutorial-skip').click();
        await expect(overlay).toBeHidden();
    });

    test('de-CH UI copy contains zero Eszett (ß/ẞ) across /app/, /portal/, and /manual/', async ({ page }) => {
        await seedOnboardedApp(page);
        for (const path of ['/app/', '/portal/', '/manual/']) {
            await page.goto(path, { waitUntil: 'domcontentloaded' });
            const bodyText = await page.evaluate(() => document.body.innerText || '');
            expect(bodyText, `Forbidden Eszett found on ${path}`).not.toMatch(/[ßẞ]/);
        }
    });

    test('trailer opt-in modal loads youtube-nocookie iframe with fullscreen attributes and YouTube fallback only after click', async ({ page }) => {
        const seededMovie = [{
            id: 27205,
            mediaType: 'movie',
            title: 'Inception',
            originalTitle: 'Inception',
            year: 2010,
            fsk: 12,
            genres: ['Action', 'Science Fiction'],
            director: 'Christopher Nolan',
            runtime: 148,
            voteAverage: 8.4,
            overviewDe: 'Ein Dieb dringt in Träume ein.',
            trailerDe: { key: 'dQw4w9WgXcQ', name: 'Official Trailer' },
            dtddTriggers: [],
            customTriggers: [],
            triggersChecked: true
        }];
        await seedOnboardedApp(page, {
            filmsammlung_movies_v1: JSON.stringify(seededMovie)
        });
        await page.goto('/app/', { waitUntil: 'domcontentloaded' });

        await page.locator('#movie-tbody .movie-title-btn').first().click();
        await expect(page.locator('#movie-description-dialog')).toHaveClass(/open/);
        await expect(page.locator('#movie-trailer-play-btn')).toBeVisible();
        await expect(page.locator('#movie-description-dialog iframe.movie-trailer-iframe')).toHaveCount(0);

        await page.locator('#movie-trailer-play-btn').click();
        const iframe = page.locator('#movie-description-dialog iframe.movie-trailer-iframe');
        await expect(iframe).toBeVisible();
        await expect(iframe).toHaveAttribute('src', /https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ/);
        await expect(iframe).toHaveAttribute('allow', 'fullscreen; encrypted-media; picture-in-picture; autoplay');
        await expect(iframe).toHaveAttribute('allowfullscreen', '');
        await expect(iframe).toHaveAttribute('playsinline', '');
        await expect(page.locator('#movie-trailer-section a[href*="youtube.com/watch?v=dQw4w9WgXcQ"]')).toBeVisible();
        await expect(page.locator('#movie-trailer-section .movie-trailer-fallback-hint')).toBeVisible();
    });
});

test.describe('Core catalog, metadata, series, exports, JSON dry-run & language switching', () => {
    test('supports manual add/edit/delete, search, FSK/status filters, sorting, categorized triggers & zero loan UI', async ({ page }) => {
        const seededMovies = [
            {
                id: null,
                localId: 'm_seeded_trigger',
                mediaType: 'movie',
                title: 'Trigger Test Movie',
                year: 2020,
                fsk: 16,
                genres: ['Thriller'],
                director: 'Test Director',
                voteAverage: 7.5,
                shelfCategory: 'Regal A',
                dtddTriggers: [
                    { topicId: 1, enName: 'someone dies', deName: 'Jemand stirbt', yesVotes: 12, noVotes: 1, enabled: true },
                    { topicId: 2, enName: 'blood/gore', deName: 'Blut / Gore', yesVotes: 8, noVotes: 2, enabled: true }
                ],
                customTriggers: [],
                triggersChecked: true,
                source: 'manual'
            }
        ];
        await seedOnboardedApp(page, {
            filmsammlung_movies_v1: JSON.stringify(seededMovies)
        });
        await page.goto('/app/', { waitUntil: 'domcontentloaded' });

        // Confirm zero loan / checkout UI anywhere in the app
        const appBodyText = await page.locator('body').innerText();
        expect(appBodyText).not.toMatch(/\b(verleih|ausgeliehen|loan\s+tracker)\b/i);

        // Categorized DoesTheDogDie triggers render badges + grouped detail modal
        await expect(page.locator('#movie-tbody .trigger-badge').first()).toBeVisible();
        await page.locator('#movie-tbody .trigger-open-btn').first().click();
        await expect(page.locator('#trigger-dialog')).toHaveClass(/open/);
        await expect(page.locator('#trigger-dialog .trigger-group-header').first()).toContainText('⚠');
        await page.keyboard.press('Escape');
        await expect(page.locator('#trigger-dialog')).not.toHaveClass(/open/);

        // Manual entry add
        await page.locator('#btn-add-manual').click();
        await expect(page.locator('#manual-entry-dialog')).toHaveClass(/open/);
        await page.locator('#manual-title').fill('Schweizer Film Beispiel');
        await page.locator('#manual-year').fill('2023');
        await page.locator('#manual-fsk').selectOption('12');
        await page.locator('#manual-genres').fill('Drama');
        await page.locator('#manual-save-btn').click();
        await expect(page.locator('#manual-entry-dialog')).not.toHaveClass(/open/);
        await expect(page.locator('#movie-count')).toHaveText('2');

        // Search, FSK chip, status filter & sorting
        await page.locator('#search-input').fill('Schweizer');
        await expect(page.locator('#movie-tbody tr[data-index]')).toHaveCount(1);
        await page.locator('#search-input').fill('');

        await page.locator('#fsk-chips [data-fsk="12"]').click();
        await expect(page.locator('#movie-tbody tr[data-index]')).toHaveCount(1);
        await page.locator('#fsk-chips [data-fsk=""]').click();
        await expect(page.locator('#movie-tbody tr[data-index]')).toHaveCount(2);

        await page.locator('#entry-status-filter').selectOption('manual');
        await expect(page.locator('#movie-tbody tr[data-index]')).toHaveCount(2);
        await page.locator('#entry-status-filter').selectOption('');

        await page.locator('#sort-by').selectOption('year-desc');
        await expect(page.locator('#movie-tbody tr[data-index]').first()).toContainText('Schweizer Film Beispiel');

        // Edit first visible row
        await page.locator('#movie-tbody tr[data-index] .action-btns button').first().click();
        await expect(page.locator('#edit-dialog')).toHaveClass(/open/);
        await page.locator('#edit-title').fill('Schweizer Film Bearbeitet');
        await page.locator('#edit-form button[type="submit"]').click();
        await expect(page.locator('#edit-dialog')).not.toHaveClass(/open/);
        await expect(page.locator('#movie-tbody')).toContainText('Schweizer Film Bearbeitet');

        // Delete row
        await page.locator('#movie-tbody tr[data-index] .action-btns button.btn-danger').first().click();
        await expect(page.locator('#movie-count')).toHaveText('1');

        // Language switch de-CH -> en -> de-CH
        await ensureSettingsOpen(page);
        await page.locator('#language-select').selectOption('en');
        await expect(page.locator('#btn-add-movies')).toContainText(/Search|Add/i);
        await page.locator('#language-select').selectOption('de-CH');
        await expect(page.locator('#btn-add-movies')).toContainText('Suchen');
    });

    test('tracks missing series installments, exports CSV/XLSX & previews JSON restore dry-run without mutating before confirm', async ({ page }) => {
        await page.route('https://tmdb.luca-mathias.workers.dev/**', async (route) => {
            const url = new URL(route.request().url());
            const tmdbPath = url.searchParams.get('path') || '';
            if (tmdbPath.includes('/3/collection/999')) {
                await route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    body: JSON.stringify({
                        id: 999,
                        name: 'Demo Trilogy',
                        parts: [
                            { id: 101, title: 'Demo Part 1', original_title: 'Demo Part 1', release_date: '2018-05-01' },
                            { id: 102, title: 'Demo Part 2', original_title: 'Demo Part 2', release_date: '2020-05-01' }
                        ]
                    })
                });
                return;
            }
            await route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
        });

        const collectionSeed = [{
            id: 101,
            mediaType: 'movie',
            title: 'Demo Part 1',
            year: 2018,
            fsk: 12,
            genres: ['Adventure'],
            collectionId: 999,
            collectionName: 'Demo Trilogy',
            dtddTriggers: [],
            customTriggers: [],
            triggersChecked: true
        }];
        await seedOnboardedApp(page, {
            filmsammlung_movies_v1: JSON.stringify(collectionSeed)
        });
        await page.goto('/app/', { waitUntil: 'domcontentloaded' });

        // Missing series tracking section populates from collection API
        await page.locator('#series-scan-btn').click();
        await expect(page.locator('#series-missing-count')).toHaveText('1');
        await expect(page.locator('#series-list')).toContainText('Demo Part 2');

        // CSV Export download
        await page.locator('[data-i18n="btn_export_csv"]').click();
        await expect(page.locator('#export-dialog')).toHaveClass(/open/);
        const csvDownloadPromise = page.waitForEvent('download');
        await page.locator('#export-submit-btn').click();
        const csvDownload = await csvDownloadPromise;
        expect(csvDownload.suggestedFilename()).toMatch(/\.csv$/i);

        // XLSX Export download
        await page.locator('[data-i18n="btn_export_xlsx"]').click();
        await expect(page.locator('#export-dialog')).toHaveClass(/open/);
        const xlsxDownloadPromise = page.waitForEvent('download');
        await page.locator('#export-submit-btn').click();
        const xlsxDownload = await xlsxDownloadPromise;
        expect(xlsxDownload.suggestedFilename()).toMatch(/\.xlsx$/i);

        // JSON Import / Restore dry-run preview without mutating collection on cancel
        const backupPayload = JSON.stringify({
            version: 2,
            app: 'Filmsammlung',
            movies: [
                {
                    id: 202,
                    mediaType: 'movie',
                    title: 'Restored Film',
                    year: 2022,
                    fsk: 6,
                    genres: ['Comedy'],
                    dtddTriggers: [],
                    customTriggers: []
                }
            ]
        });
        await page.locator('#collection-input').setInputFiles({
            name: 'backup.json',
            mimeType: 'application/json',
            buffer: Buffer.from(backupPayload, 'utf-8')
        });
        await expect(page.locator('#json-import-preview-dialog')).toHaveClass(/open/);
        await expect(page.locator('#json-import-preview-stats')).toContainText('1');
        await page.locator('#json-import-mode-select').selectOption('merge');
        await expect(page.locator('#json-import-preview-stats')).toContainText('1');
        await page.locator('#json-import-preview-dialog button[data-i18n="btn_cancel"]').click();
        await expect(page.locator('#json-import-preview-dialog')).not.toHaveClass(/open/);
        // Original collection preserved until confirmed
        await expect(page.locator('#movie-tbody')).toContainText('Demo Part 1');
        await expect(page.locator('#movie-tbody')).not.toContainText('Restored Film');
    });
});

test.describe('Sync groups, unlimited invites, /invite/ QR, /share/ chips, /manual/ banner & diagnostics', () => {
    test('manages unlimited invites (creation, Unbegrenzter Zeitraum label, revoke) in /app/ Groups dialog', async ({ page }) => {
        const invitesState = [
            { id: 'inv-1', defaultRole: 'viewer', uses: 1, maxUses: 5, expiresAt: null }
        ];
        await page.route('https://filmsammlung-db.luca-mathias.workers.dev/**', async (route) => {
            const url = new URL(route.request().url());
            const method = route.request().method();
            if (url.pathname === '/auth/me' && method === 'GET') {
                await route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    body: JSON.stringify({ userId: 'u-1', displayName: 'Luca', username: 'luca' })
                });
                return;
            }
            if (url.pathname === '/groups' && method === 'GET') {
                await route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    body: JSON.stringify({ groups: [{ id: 'grp-1', name: 'Familie', role: 'head' }] })
                });
                return;
            }
            if (url.pathname === '/groups/grp-1/members') {
                await route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    body: JSON.stringify({ members: [{ userId: 'u-1', displayName: 'Luca', username: 'luca', role: 'head' }] })
                });
                return;
            }
            if (url.pathname === '/groups/grp-1/shares') {
                await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ shares: [] }) });
                return;
            }
            if (url.pathname === '/groups/grp-1/invites' && method === 'GET') {
                await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ invites: invitesState }) });
                return;
            }
            if (url.pathname === '/groups/grp-1/invites' && method === 'POST') {
                const payload = JSON.parse(route.request().postData() || '{}');
                expect(payload.unlimited).toBe(true);
                expect(payload.maxUses).toBe(5);
                const created = {
                    id: 'inv-2',
                    inviteCode: 'UNLIM123',
                    defaultRole: payload.defaultRole || 'viewer',
                    uses: 0,
                    maxUses: payload.maxUses || null,
                    expiresAt: null
                };
                invitesState.push(created);
                await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(created) });
                return;
            }
            if (url.pathname.startsWith('/groups/grp-1/invites/') && method === 'DELETE') {
                const delId = url.pathname.split('/').pop();
                const idx = invitesState.findIndex((i) => i.id === delId);
                if (idx >= 0) invitesState.splice(idx, 1);
                await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) });
                return;
            }
            await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, movies: [], version: 'v1' }) });
        });

        await seedOnboardedApp(page, {
            filmsammlung_sync_v1: JSON.stringify({
                token: 'demo-jwt',
                user: { userId: 'u-1', displayName: 'Luca', username: 'luca' },
                activeGroupId: 'grp-1',
                activeGroupName: 'Familie',
                activeGroupRole: 'head',
                lastSyncedAt: Date.now()
            })
        });
        await page.goto('/app/', { waitUntil: 'domcontentloaded' });

        await page.locator('#sync-bar h2').click();
        await page.locator('#sync-bar-actions button', { hasText: /Gruppen|Groups/i }).click();
        await expect(page.locator('#groups-dialog')).toHaveClass(/open/);
        await expect(page.locator('#groups-dialog-content')).toContainText('Unbegrenzter Zeitraum');

        await page.locator('#inv-hours').selectOption('unlimited');
        await page.locator('#inv-max').selectOption('5');
        await page.locator('#groups-dialog-content button', { hasText: /Einladungscode generieren/i }).click();
        await expect(page.locator('#groups-dialog-content .recovery-box')).toContainText('UNLIM123');

        // Revoke an invite
        await page.locator('#groups-dialog-content .invite-row button').first().click();
        await expect(page.locator('#groups-dialog-content .invite-row')).toHaveCount(1);
    });

    test('renders offline SVG QR, filmsammlung:// link & unlimited pill on /invite/, and trigger chips on /share/', async ({ page }) => {
        await page.goto('/invite/?code=AB12CD34&expires=unlimited', { waitUntil: 'domcontentloaded' });
        await expect(page.locator('#code-box')).toHaveText('AB12CD34');
        await expect(page.locator('#invite-duration-pill')).toBeVisible();
        await expect(page.locator('#invite-duration-pill')).toContainText('Unbegrenzter Zeitraum');
        await expect(page.locator('#invite-qr-box svg')).toBeVisible();
        await expect(page.locator('#open-scheme-btn')).toHaveAttribute('href', 'filmsammlung://invite?code=AB12CD34');

        await page.route('https://filmsammlung-db.luca-mathias.workers.dev/public/share/demo-token', async (route) => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    label: 'Familienliste',
                    movies: [{
                        title: 'Geteilter Film',
                        year: 2021,
                        fsk: 12,
                        genres: ['Drama'],
                        director: 'Regie Beispiel',
                        hasTriggers: true,
                        triggersChecked: true,
                        triggerCount: 3,
                        triggerCategoryCounts: { Violence: 2, Blood: 1 }
                    }]
                })
            });
        });

        await page.goto('/share/?token=demo-token', { waitUntil: 'domcontentloaded' });
        await expect(page.locator('#share-title')).toHaveText('Familienliste');
        await expect(page.locator('.trigger-chip-row .trigger-chip')).toHaveCount(2);
        await expect(page.locator('.trigger-chip-row')).toContainText('Violence: 2');
    });

    test('displays /manual/ synced sw.js banner and opens hidden PWA diagnostics drawers (?diag=1 & 5x tap)', async ({ page }) => {
        await page.goto('/manual/', { waitUntil: 'domcontentloaded' });
        await expect(page.locator('#sec-changelog .m-summary-meta')).toContainText(/sw\.js v\d+/);
        const manualText = await page.locator('body').innerText();
        expect(manualText).not.toMatch(/[ßẞ]/);

        // /app/ 5x header h1 tap opens #pwa-diag-drawer
        await seedOnboardedApp(page);
        await page.goto('/app/', { waitUntil: 'domcontentloaded' });
        for (let i = 0; i < 5; i++) {
            await page.locator('header h1').click();
        }
        await expect(page.locator('#pwa-diag-drawer')).toBeVisible();
        await expect(page.locator('#pwa-diag-drawer')).toContainText('zxing_reader.wasm');

        // ?diag=1 opens #site-diag-drawer on /portal/
        await page.goto('/portal/?diag=1', { waitUntil: 'domcontentloaded' });
        await expect(page.locator('#site-diag-drawer')).toBeVisible();
        await expect(page.locator('#site-diag-drawer')).toContainText('zxing_reader.wasm');
    });
});
