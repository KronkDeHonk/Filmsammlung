// Filmsammlung Web-App (/app/) — Scoped PWA Install, Safari Guide, Offline & Update Banner
// Privacy-by-design: no analytics, no ad SDKs, no mandatory account, no external CDNs.
// Respects existing de-CH / en language selector and syncs <html lang="...">.
(function () {
    'use strict';

    // Skip inside the native Android WebView wrapper
    if (window.AndroidDownloadBridge) return;

    const PWA_I18N = {
        'de-CH': {
            installBtn: 'Web-App installieren',
            installBannerText: 'Installiere die Filmsammlung Web-App für schnelleren Start und Offline-Nutzung.',
            safariGuideBtn: 'Anleitung (Safari)',
            dismissBtn: 'Schliessen',
            safariTitle: 'Auf Safari installieren',
            safariIosSteps: [
                'Tippe unten oder oben in Safari auf das Teilen-Symbol (Quadrat mit Pfeil nach oben).',
                'Wähle «Zum Home-Bildschirm».',
                'Bestätige oben rechts mit «Hinzufügen».'
            ],
            safariMacSteps: [
                'Öffne oben in der Menüleiste «Ablage» (File).',
                'Wähle «Zum Dock hinzufügen…» (Add to Dock…).',
                'Bestätige mit «Hinzufügen».'
            ],
            safariNote: 'Deine Sammlung bleibt direkt im Gerät gespeichert – ganz ohne Konto oder Werbung.',
            offlineBanner: 'Du bist offline – deine gespeicherte Filmsammlung und zwischengespeicherte Poster bleiben verfügbar.',
            updateBanner: 'Eine neue Version der Filmsammlung Web-App ist verfügbar.',
            updateBtn: 'Jetzt aktualisieren'
        },
        en: {
            installBtn: 'Install Web App',
            installBannerText: 'Install the Filmsammlung Web App for quicker launch and offline access.',
            safariGuideBtn: 'Safari guide',
            dismissBtn: 'Dismiss',
            safariTitle: 'Install with Safari',
            safariIosSteps: [
                'Tap the Share button (square with upward arrow) in Safari.',
                'Choose “Add to Home Screen”.',
                'Tap “Add” in the top-right corner.'
            ],
            safariMacSteps: [
                'Open “File” in the Safari menu bar.',
                'Choose “Add to Dock…”.',
                'Confirm by clicking “Add”.'
            ],
            safariNote: 'Your collection stays stored directly on your device — no account or ads required.',
            offlineBanner: 'You are offline — your saved Filmsammlung and cached posters remain available.',
            updateBanner: 'A new version of the Filmsammlung Web App is available.',
            updateBtn: 'Update now'
        }
    };

    const DISMISS_KEY = 'filmsammlung_app_pwa_dismissed';
    let deferredPrompt = null;
    let waitingWorker = null;
    let swRefreshing = false;

    function getLang() {
        const fromFn = (typeof window.getAppLanguage === 'function') ? window.getAppLanguage() : '';
        const fromAttr = (document.documentElement && document.documentElement.getAttribute('lang')) || '';
        let fromStorage = '';
        try { fromStorage = localStorage.getItem('filmsammlung_lang') || ''; } catch (e) {}
        const raw = String(fromFn || fromAttr || fromStorage || 'de-CH').trim().toLowerCase();
        return (raw === 'en' || raw.startsWith('en-')) ? 'en' : 'de-CH';
    }

    function t(key) {
        const lang = getLang();
        return (PWA_I18N[lang] && PWA_I18N[lang][key]) || PWA_I18N['de-CH'][key] || key;
    }

    function isStandalone() {
        try {
            return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches)
                || Boolean(window.navigator.standalone);
        } catch (e) {
            return false;
        }
    }

    function detectSafariPlatform() {
        const ua = navigator.userAgent || '';
        const isIos = /iPad|iPhone|iPod/.test(ua)
            || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        const isSafari = /Safari/.test(ua) && !/Chrome|Chromium|CriOS|FxiOS|EdgiOS|Edg\/|OPR\//.test(ua);
        if (isIos) return 'ios';
        const isMac = /Macintosh/.test(ua);
        if (isMac && isSafari) return 'mac';
        return '';
    }

    function ensureContainers() {
        let host = document.getElementById('pwa-banners-host');
        if (!host) {
            host = document.createElement('div');
            host.id = 'pwa-banners-host';
            host.className = 'pwa-banners-host';
            document.body.prepend(host);
        }
        return host;
    }

    function renderOfflineBanner() {
        const host = ensureContainers();
        let el = document.getElementById('pwa-offline-banner');
        const offline = (navigator.onLine === false);
        if (!offline) {
            if (el) el.remove();
            return;
        }
        if (!el) {
            el = document.createElement('div');
            el.id = 'pwa-offline-banner';
            el.className = 'pwa-banner pwa-banner-offline';
            el.setAttribute('role', 'status');
            el.setAttribute('aria-live', 'polite');
            host.appendChild(el);
        }
        el.textContent = t('offlineBanner');
    }

    function renderUpdateBanner() {
        const host = ensureContainers();
        let el = document.getElementById('pwa-update-banner');
        if (!waitingWorker) {
            if (el) el.remove();
            return;
        }
        if (!el) {
            el = document.createElement('div');
            el.id = 'pwa-update-banner';
            el.className = 'pwa-banner pwa-banner-update';
            el.setAttribute('role', 'status');
            el.setAttribute('aria-live', 'polite');
            host.appendChild(el);
        }
        el.innerHTML = '';
        const msg = document.createElement('span');
        msg.textContent = t('updateBanner');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pwa-banner-btn';
        btn.textContent = t('updateBtn');
        btn.addEventListener('click', () => {
            if (waitingWorker) {
                waitingWorker.postMessage({ type: 'SKIP_WAITING' });
            }
        });
        el.appendChild(msg);
        el.appendChild(btn);
    }

    function openSafariModal(platform) {
        let modal = document.getElementById('pwa-safari-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'pwa-safari-modal';
            modal.className = 'pwa-modal-overlay';
            modal.setAttribute('role', 'dialog');
            modal.setAttribute('aria-modal', 'true');
            modal.addEventListener('click', (e) => {
                if (e.target === modal) modal.remove();
            });
            document.body.appendChild(modal);
        }
        const steps = platform === 'mac' ? t('safariMacSteps') : t('safariIosSteps');
        modal.innerHTML = '';
        const card = document.createElement('div');
        card.className = 'pwa-modal-card';
        const title = document.createElement('h3');
        title.textContent = t('safariTitle');
        const list = document.createElement('ol');
        steps.forEach((s) => {
            const li = document.createElement('li');
            li.textContent = s;
            list.appendChild(li);
        });
        const note = document.createElement('p');
        note.className = 'pwa-modal-note';
        note.textContent = t('safariNote');
        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'pwa-banner-btn';
        closeBtn.textContent = t('dismissBtn');
        closeBtn.addEventListener('click', () => modal.remove());
        card.appendChild(title);
        card.appendChild(list);
        card.appendChild(note);
        card.appendChild(closeBtn);
        modal.appendChild(card);
    }

    function renderInstallBanner() {
        const host = ensureContainers();
        let el = document.getElementById('pwa-install-banner');
        const safariPlatform = detectSafariPlatform();
        let dismissed = false;
        try { dismissed = sessionStorage.getItem(DISMISS_KEY) === '1'; } catch (e) {}

        const canShow = !isStandalone() && !dismissed && (Boolean(deferredPrompt) || Boolean(safariPlatform));
        if (!canShow) {
            if (el) el.remove();
            return;
        }
        if (!el) {
            el = document.createElement('div');
            el.id = 'pwa-install-banner';
            el.className = 'pwa-banner pwa-banner-install';
            el.setAttribute('role', 'region');
            host.appendChild(el);
        }
        el.innerHTML = '';
        const text = document.createElement('span');
        text.textContent = t('installBannerText');
        const actions = document.createElement('div');
        actions.className = 'pwa-banner-actions';

        const actionBtn = document.createElement('button');
        actionBtn.type = 'button';
        actionBtn.className = 'pwa-banner-btn';
        actionBtn.textContent = deferredPrompt ? t('installBtn') : t('safariGuideBtn');
        actionBtn.addEventListener('click', async () => {
            if (deferredPrompt) {
                const promptEvent = deferredPrompt;
                deferredPrompt = null;
                try {
                    promptEvent.prompt();
                    await promptEvent.userChoice;
                } catch (e) {}
                renderInstallBanner();
            } else if (safariPlatform) {
                openSafariModal(safariPlatform);
            }
        });

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'pwa-banner-dismiss';
        closeBtn.setAttribute('aria-label', t('dismissBtn'));
        closeBtn.textContent = '×';
        closeBtn.addEventListener('click', () => {
            try { sessionStorage.setItem(DISMISS_KEY, '1'); } catch (e) {}
            el.remove();
        });

        actions.appendChild(actionBtn);
        actions.appendChild(closeBtn);
        el.appendChild(text);
        el.appendChild(actions);
    }

    function refreshAllUi() {
        const lang = getLang();
        if (document.documentElement && document.documentElement.getAttribute('lang') !== lang) {
            document.documentElement.setAttribute('lang', lang);
        }
        renderOfflineBanner();
        renderUpdateBanner();
        renderInstallBanner();
        const modal = document.getElementById('pwa-safari-modal');
        if (modal) {
            const p = detectSafariPlatform() || 'ios';
            openSafariModal(p);
        }
    }

    window.addEventListener('beforeinstallprompt', (event) => {
        event.preventDefault();
        deferredPrompt = event;
        renderInstallBanner();
    });

    window.addEventListener('appinstalled', () => {
        deferredPrompt = null;
        renderInstallBanner();
    });

    window.addEventListener('online', renderOfflineBanner);
    window.addEventListener('offline', renderOfflineBanner);

    document.addEventListener('filmsammlung:langchange', refreshAllUi);
    document.addEventListener('fsite:langchange', refreshAllUi);
    window.addEventListener('storage', (e) => {
        if (e.key === 'filmsammlung_lang') refreshAllUi();
    });

    if (typeof MutationObserver !== 'undefined' && document.documentElement) {
        new MutationObserver(() => refreshAllUi()).observe(document.documentElement, {
            attributes: true,
            attributeFilter: ['lang']
        });
    }

    // Scoped Service Worker registration for <BASE>/app/ (never claims root /)
    function registerAppServiceWorker() {
        if (!('serviceWorker' in navigator) || !('caches' in window) || !location.protocol.startsWith('http')) {
            return;
        }
        let appScope = './';
        try {
            const resolvedScope = new URL('./', window.location.href).pathname;
            if (!resolvedScope || resolvedScope === '/') {
                return;
            }
            appScope = resolvedScope;
        } catch (e) {}
        const hadSwController = Boolean(navigator.serviceWorker.controller);
        navigator.serviceWorker.addEventListener('controllerchange', () => {
            if (!hadSwController || swRefreshing) return;
            swRefreshing = true;
            window.location.reload();
        });
        navigator.serviceWorker.register('./sw.js', { scope: appScope, updateViaCache: 'none' })
            .then((reg) => {
                if (reg.waiting && navigator.serviceWorker.controller) {
                    waitingWorker = reg.waiting;
                    renderUpdateBanner();
                }
                reg.addEventListener('updatefound', () => {
                    const installing = reg.installing;
                    if (!installing) return;
                    installing.addEventListener('statechange', () => {
                        if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                            waitingWorker = installing;
                            renderUpdateBanner();
                        }
                    });
                });
                reg.update().catch(() => {});
                document.addEventListener('visibilitychange', () => {
                    if (document.visibilityState === 'visible') {
                        reg.update().catch(() => {});
                    }
                });
            })
            .catch((err) => console.warn('Service Worker unavailable:', err));
    }

    // Hidden read-only PWA diagnostics drawer (?diag=1 or 5x tap on header title)
    async function collectDiagnosticsData() {
        let siteBase = '/';
        try {
            const p = new URL('./', window.location.href).pathname;
            siteBase = p.endsWith('/app/') ? p.slice(0, -4) : p;
        } catch (e) {}

        let swScope = 'none';
        let swState = 'unavailable';
        if ('serviceWorker' in navigator) {
            try {
                const regs = await navigator.serviceWorker.getRegistrations();
                if (regs.length) {
                    const active = regs.find((r) => window.location.href.startsWith(r.scope)) || regs[0];
                    swScope = active.scope || 'unknown';
                    swState = active.active ? active.active.state : (active.installing ? 'installing' : (active.waiting ? 'waiting' : 'registered'));
                } else {
                    swState = 'not registered';
                }
            } catch (e) {
                swState = 'error';
            }
        }

        let cacheNames = 'unavailable';
        let wasmCached = 'no';
        if ('caches' in window) {
            try {
                const keys = await caches.keys();
                cacheNames = keys.length ? keys.join(', ') : '(empty)';
                const hit = await caches.match('./js/vendor/zxing_reader.wasm');
                wasmCached = hit ? 'yes (cached)' : 'no';
            } catch (e) {
                cacheNames = 'error';
            }
        }

        let wasmReachable = 'unchecked';
        try {
            const res = await fetch('./js/vendor/zxing_reader.wasm', { method: 'HEAD', cache: 'no-store' });
            wasmReachable = res.ok ? `yes (HTTP ${res.status})` : `no (HTTP ${res.status})`;
        } catch (e) {
            wasmReachable = 'offline / error';
        }

        return [
            ['SITE_BASE', siteBase || '/'],
            ['SW Scope', swScope],
            ['SW State', swState],
            ['Cache Version(s)', cacheNames],
            ['zxing_reader.wasm (cache)', wasmCached],
            ['zxing_reader.wasm (network)', wasmReachable]
        ];
    }

    async function showPwaDiagnosticsDrawer() {
        let drawer = document.getElementById('pwa-diag-drawer');
        if (!drawer) {
            drawer = document.createElement('aside');
            drawer.id = 'pwa-diag-drawer';
            drawer.className = 'pwa-diag-drawer';
            drawer.setAttribute('role', 'region');
            drawer.setAttribute('aria-label', 'PWA Diagnostics');
            document.body.appendChild(drawer);
        }
        drawer.hidden = false;
        drawer.innerHTML = '';

        const header = document.createElement('div');
        header.className = 'pwa-diag-header';
        const title = document.createElement('strong');
        title.textContent = 'PWA Diagnostics (read-only)';
        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'btn btn-small btn-outline';
        closeBtn.textContent = '×';
        closeBtn.setAttribute('aria-label', 'Close diagnostics');
        closeBtn.addEventListener('click', () => { drawer.hidden = true; });
        header.appendChild(title);
        header.appendChild(closeBtn);
        drawer.appendChild(header);

        const dl = document.createElement('dl');
        dl.className = 'pwa-diag-grid';
        const rows = await collectDiagnosticsData();
        rows.forEach(([k, v]) => {
            const dt = document.createElement('dt');
            dt.textContent = k;
            const dd = document.createElement('dd');
            dd.textContent = String(v);
            dl.appendChild(dt);
            dl.appendChild(dd);
        });
        drawer.appendChild(dl);
    }

    function bindDiagnosticsTrigger() {
        try {
            const params = new URLSearchParams(window.location.search);
            if (params.get('diag') === '1') {
                showPwaDiagnosticsDrawer();
            }
        } catch (e) {}

        const tapTarget = document.querySelector('header h1') || document.querySelector('.brand');
        if (tapTarget) {
            let taps = 0;
            let timer = 0;
            tapTarget.addEventListener('click', () => {
                taps++;
                clearTimeout(timer);
                timer = setTimeout(() => { taps = 0; }, 1600);
                if (taps >= 5) {
                    taps = 0;
                    showPwaDiagnosticsDrawer();
                }
            });
        }
        window.showPwaDiagnosticsDrawer = showPwaDiagnosticsDrawer;
    }

    function init() {
        refreshAllUi();
        registerAppServiceWorker();
        bindDiagnosticsTrigger();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
