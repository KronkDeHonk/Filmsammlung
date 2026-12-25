(function () {
    const WORKER_ORIGIN = 'https://filmsammlung-db.luca-mathias.workers.dev';
    const CONTACT_EMAIL = 'filmsammlung@bluewin.ch';
    const PACKAGE_NAME = 'com.filmsammlung.chvklm';
    const LANG_STORAGE_KEY = 'filmsammlung_lang';

    function detectSiteBase() {
        try {
            const current = document.currentScript || document.querySelector('script[src*="/assets/site.js"], script[src*="assets/site.js"]');
            if (current && current.src) {
                const scriptUrl = new URL(current.src, window.location.href);
                const idx = scriptUrl.pathname.indexOf('/assets/site.js');
                if (idx >= 0) {
                    return scriptUrl.pathname.slice(0, idx).replace(/\/+$/, '');
                }
            }
        } catch (err) {
            // Fall through to root
        }
        return '';
    }

    const SITE_BASE = detectSiteBase();
    const PORTAL_SCOPE = SITE_BASE + '/portal/';

    const ICONS = {
        film: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="3"/><line x1="7" y1="2" x2="7" y2="22"/><line x1="17" y1="2" x2="17" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="2" y1="7" x2="7" y2="7"/><line x1="2" y1="17" x2="7" y2="17"/><line x1="17" y1="17" x2="22" y2="17"/><line x1="17" y1="7" x2="22" y2="7"/></svg>',
        close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
        home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 10v10h14V10"/></svg>',
        invite: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
        status: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>',
        trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>',
        shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
        book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
        download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
        share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>',
        mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><polyline points="22,6 12,13 2,6"/></svg>'
    };

    const SHELL_I18N = {
        'de-CH': {
            menuOpen: 'Menü öffnen',
            menuClose: 'Menü schliessen',
            mainMenuLabel: 'Hauptmenü',
            langGroupLabel: 'Sprache wählen',
            langSection: 'Sprache / Language',
            navSection: 'Navigation',
            legalSection: 'Konto & Rechtliches',
            navHome: 'Start / Übersicht',
            navInvite: 'Einladung öffnen',
            navShare: 'Geteilte Listen',
            navManual: 'Benutzerhandbuch',
            navStatus: 'Cloud-Status prüfen',
            navDelete: 'Konto & Daten löschen',
            navPrivacy: 'Datenschutzerklärung',
            navContact: 'Kontakt & Hilfe',
            footerPackage: 'Paket',
            tmdbAttribution: 'Diese App nutzt die TMDB-API, wird jedoch weder von TMDB unterstützt noch zertifiziert.',
            pwaInstallLabel: 'App installieren',
            pwaInstallBanner: 'Installiere Filmsammlung Portal als App für schnelleren Zugriff und Offline-Nutzung.',
            pwaSafariGuideBtn: 'Anleitung (Safari)',
            pwaDismiss: 'Schliessen',
            pwaSafariTitle: 'Auf Safari installieren',
            pwaSafariNote: 'Alle Seiten sind werbefrei und ohne Pflichtkonto nutzbar.',
            pwaOfflineBanner: 'Du bist offline – gespeicherte Seiten bleiben weiterhin verfügbar.',
            pwaUpdateBanner: 'Eine neue Version von Filmsammlung Portal ist verfügbar.',
            pwaUpdateBtn: 'Jetzt aktualisieren'
        },
        en: {
            menuOpen: 'Open menu',
            menuClose: 'Close menu',
            mainMenuLabel: 'Main menu',
            langGroupLabel: 'Select language',
            langSection: 'Language / Sprache',
            navSection: 'Navigation',
            legalSection: 'Account & Legal',
            navHome: 'Home / Overview',
            navInvite: 'Open Invite',
            navShare: 'Shared Lists',
            navManual: 'User Manual',
            navStatus: 'Check Cloud Status',
            navDelete: 'Delete Account & Data',
            navPrivacy: 'Privacy Policy',
            navContact: 'Contact & Help',
            footerPackage: 'Package',
            tmdbAttribution: 'This app uses the TMDB API but is not endorsed or certified by TMDB.',
            pwaInstallLabel: 'Install app',
            pwaInstallBanner: 'Install Filmsammlung Portal as an app for faster access and offline reading.',
            pwaSafariGuideBtn: 'Safari guide',
            pwaDismiss: 'Dismiss',
            pwaSafariTitle: 'Install with Safari',
            pwaSafariNote: 'All pages are ad-free and require no mandatory account.',
            pwaOfflineBanner: 'You are offline — saved pages remain available.',
            pwaUpdateBanner: 'A new version of Filmsammlung Portal is available.',
            pwaUpdateBtn: 'Update now'
        }
    };

    const IS_EMBEDDED = (() => {
        try {
            const params = new URLSearchParams(window.location.search);
            return params.get('embed') === '1'
                && window.parent
                && window.parent !== window
                && window.parent.location.origin === window.location.origin;
        } catch (err) {
            return false;
        }
    })();

    const PORTAL_ROUTES = {
        home: { navId: 'home', path: null, hash: '' },
        manual: { navId: 'manual', path: SITE_BASE + '/manual/', hash: '' },
        invite: { navId: 'invite', path: SITE_BASE + '/invite/', hash: '' },
        share: { navId: 'share', path: SITE_BASE + '/share/', hash: '' },
        status: { navId: 'status', path: SITE_BASE + '/', hash: '#status' },
        kontakt: { navId: 'contact', path: SITE_BASE + '/', hash: '#kontakt' },
        'delete-account': { navId: 'delete', path: SITE_BASE + '/delete-account/', hash: '' },
        privacy: { navId: 'privacy', path: SITE_BASE + '/privacy/', hash: '' }
    };

    const ROUTE_ALIASES = {
        home: 'home',
        overview: 'home',
        manual: 'manual',
        invite: 'invite',
        share: 'share',
        status: 'status',
        kontakt: 'kontakt',
        contact: 'kontakt',
        'delete-account': 'delete-account',
        delete: 'delete-account',
        privacy: 'privacy'
    };

    const MENU_ITEMS = [
        { sectionKey: 'navSection' },
        { id: 'home', route: 'home', labelKey: 'navHome', href: SITE_BASE + '/', icon: ICONS.home },
        { id: 'invite', route: 'invite', labelKey: 'navInvite', href: SITE_BASE + '/invite/', icon: ICONS.invite },
        { id: 'share', route: 'share', labelKey: 'navShare', href: SITE_BASE + '/share/', icon: ICONS.share },
        { id: 'manual', route: 'manual', labelKey: 'navManual', href: SITE_BASE + '/manual/', icon: ICONS.book },
        { id: 'status', route: 'status', labelKey: 'navStatus', href: SITE_BASE + '/#status', icon: ICONS.status },
        { sectionKey: 'legalSection' },
        { id: 'delete', route: 'delete-account', labelKey: 'navDelete', href: SITE_BASE + '/delete-account/', icon: ICONS.trash },
        { id: 'privacy', route: 'privacy', labelKey: 'navPrivacy', href: SITE_BASE + '/privacy/', icon: ICONS.shield },
        { id: 'contact', route: 'kontakt', labelKey: 'navContact', href: SITE_BASE + '/#kontakt', icon: ICONS.mail }
    ];

    let activePortalRoute = 'home';
    let currentFrameBase = '';
    let portalShellReady = false;
    let portalViewHost = null;
    let portalViewFrame = null;
    let portalHomeView = null;
    let portalBaseTitle = '';

    const langListeners = [];
    let currentLang = detectInitialLang();
    let shellBuilt = false;

    function normalizeLang(raw) {
        const val = String(raw || '').trim().toLowerCase();
        if (val === 'en' || val.startsWith('en-')) return 'en';
        if (val === 'de' || val === 'de-ch' || val.startsWith('de-')) return 'de-CH';
        return '';
    }

    function detectInitialLang() {
        try {
            const params = new URLSearchParams(window.location.search);
            const fromQuery = normalizeLang(params.get('lang'));
            if (fromQuery) {
                try {
                    localStorage.setItem(LANG_STORAGE_KEY, fromQuery);
                } catch (err) {
                    // Ignore storage restrictions
                }
                return fromQuery;
            }
        } catch (err) {
            // Ignore URL parsing errors
        }
        try {
            const saved = normalizeLang(localStorage.getItem(LANG_STORAGE_KEY));
            if (saved) return saved;
        } catch (err) {
            // Ignore storage restrictions
        }
        return 'de-CH';
    }

    // Apply documentElement.lang immediately to avoid flash on data-lang-block pages
    if (document.documentElement) {
        document.documentElement.lang = currentLang;
    }

    function getLang() {
        return currentLang;
    }

    function shellText(key, lang) {
        const code = lang || currentLang;
        const pack = SHELL_I18N[code] || SHELL_I18N['de-CH'];
        return pack[key] || SHELL_I18N['de-CH'][key] || key;
    }

    function formatVars(template, vars) {
        let text = String(template || '');
        if (!vars || typeof vars !== 'object') return text;
        Object.keys(vars).forEach((k) => {
            text = text.replace(new RegExp('\\{' + k + '\\}', 'g'), String(vars[k]));
        });
        return text;
    }

    function t(key, fallback, vars) {
        const pageDict = window.PAGE_I18N || {};
        const langPack = pageDict[currentLang] || {};
        const dePack = pageDict['de-CH'] || {};
        const raw = Object.prototype.hasOwnProperty.call(langPack, key)
            ? langPack[key]
            : (Object.prototype.hasOwnProperty.call(dePack, key) ? dePack[key] : (fallback !== undefined ? fallback : key));
        return formatVars(raw, vars);
    }

    function updateShellTranslations() {
        if (!shellBuilt) return;
        const menuBtn = document.getElementById('site-menu-btn');
        const closeBtn = document.getElementById('site-drawer-close');
        const drawer = document.getElementById('site-drawer');
        const drawerOpen = document.body.classList.contains('drawer-open');

        if (menuBtn) {
            menuBtn.setAttribute('aria-label', shellText(drawerOpen ? 'menuClose' : 'menuOpen'));
        }
        if (closeBtn) {
            closeBtn.setAttribute('aria-label', shellText('menuClose'));
        }
        if (drawer) {
            drawer.setAttribute('aria-label', shellText('mainMenuLabel'));
        }

        document.querySelectorAll('[data-shell-i18n]').forEach((el) => {
            const key = el.getAttribute('data-shell-i18n');
            if (key) el.textContent = shellText(key);
        });

        document.querySelectorAll('.lang-switch').forEach((group) => {
            group.setAttribute('aria-label', shellText('langGroupLabel'));
        });

        document.querySelectorAll('.lang-btn[data-lang-choice]').forEach((btn) => {
            const choice = btn.getAttribute('data-lang-choice');
            const active = choice === currentLang;
            btn.setAttribute('aria-pressed', String(active));
        });
    }

    function applyPageTranslations() {
        if (document.documentElement) {
            document.documentElement.lang = currentLang;
        }
        updateShellTranslations();

        document.querySelectorAll('[data-lang-block]').forEach((el) => {
            const match = el.getAttribute('data-lang-block') === currentLang;
            el.hidden = !match;
        });

        const pageDict = window.PAGE_I18N || {};
        const hasPageDict = Boolean(pageDict['de-CH'] || pageDict.en);

        if (hasPageDict) {
            const title = t('pageTitle', '');
            if (title) {
                document.title = title;
            }
            document.querySelectorAll('[data-i18n]').forEach((el) => {
                const key = el.getAttribute('data-i18n');
                if (key) el.textContent = t(key, el.textContent);
            });
            document.querySelectorAll('[data-i18n-html]').forEach((el) => {
                const key = el.getAttribute('data-i18n-html');
                if (key) el.innerHTML = t(key, el.innerHTML);
            });
            document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
                const key = el.getAttribute('data-i18n-placeholder');
                if (key) el.setAttribute('placeholder', t(key, el.getAttribute('placeholder') || ''));
            });
            document.querySelectorAll('[data-i18n-aria-label]').forEach((el) => {
                const key = el.getAttribute('data-i18n-aria-label');
                if (key) el.setAttribute('aria-label', t(key, el.getAttribute('aria-label') || ''));
            });
            document.querySelectorAll('[data-i18n-title]').forEach((el) => {
                const key = el.getAttribute('data-i18n-title');
                if (key) el.setAttribute('title', t(key, el.getAttribute('title') || ''));
            });
        }

        langListeners.forEach((cb) => {
            try {
                cb(currentLang);
            } catch (err) {
                // Prevent one listener from breaking others
            }
        });

        try {
            document.dispatchEvent(new CustomEvent('fsite:langchange', { detail: { lang: currentLang } }));
        } catch (err) {
            // Ignore CustomEvent issues
        }
    }

    function setLang(rawLang) {
        const next = normalizeLang(rawLang) || 'de-CH';
        currentLang = next;
        try {
            localStorage.setItem(LANG_STORAGE_KEY, next);
        } catch (err) {
            // Ignore storage restrictions
        }
        applyPageTranslations();
        if (portalShellReady && portalViewFrame && portalViewFrame.contentWindow) {
            try {
                portalViewFrame.contentWindow.postMessage({ type: 'fsite:lang', lang: next }, window.location.origin);
            } catch (err) {
                // Ignore cross-window messaging restrictions
            }
        }
        return next;
    }

    function onLangChange(cb) {
        if (typeof cb === 'function') {
            langListeners.push(cb);
        }
    }

    function sanitizeCode(raw) {
        return String(raw || '').trim().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
    }

    function parseInviteCode(input) {
        const text = String(input || '').trim();
        if (!text) return '';
        try {
            const parsed = new URL(text, 'https://filmsammlung.github.io');
            const qCode = parsed.searchParams.get('code') || parsed.searchParams.get('invite');
            if (qCode) return sanitizeCode(qCode);
            const parts = parsed.pathname.split('/').filter(Boolean);
            const idx = parts.indexOf('invite');
            if (idx >= 0 && parts[idx + 1] && parts[idx + 1].toLowerCase() !== 'index.html') {
                return sanitizeCode(parts[idx + 1]);
            }
        } catch (err) {
            // Fall through to plain code sanitization
        }
        return sanitizeCode(text);
    }

    function getInviteCodeFromLocation() {
        const params = new URLSearchParams(window.location.search);
        const parts = window.location.pathname.split('/').filter(Boolean);
        const idx = parts.indexOf('invite');
        const fromPath = idx >= 0 && parts[idx + 1] && parts[idx + 1].toLowerCase() !== 'index.html'
            ? parts[idx + 1]
            : '';
        return sanitizeCode(params.get('code') || params.get('invite') || fromPath || '');
    }

    const WEB_APP_ORIGIN = (typeof window !== 'undefined' && window.location && /^https?:$/i.test(window.location.protocol))
        ? (window.location.origin + SITE_BASE + '/app/')
        : 'https://filmsammlung.github.io/app/';

    function buildWebAppUrl(code) {
        const clean = sanitizeCode(code);
        return WEB_APP_ORIGIN + (clean ? '?code=' + encodeURIComponent(clean) : '');
    }

    function buildAndroidIntentUrl(code) {
        const clean = sanitizeCode(code);
        const fallback = buildWebAppUrl(clean);
        const query = clean ? '?code=' + encodeURIComponent(clean) : '';
        return 'intent://join' + query +
            '#Intent;scheme=filmsammlung;package=' + PACKAGE_NAME +
            ';S.browser_fallback_url=' + encodeURIComponent(fallback) + ';end;';
    }

    function navigateTopLevel(url) {
        try {
            if (window.top && window.top !== window) {
                window.top.location.href = url;
                return;
            }
        } catch (err) {
            // Fall through to current window
        }
        window.location.href = url;
    }

    function openAppWithFallback(code) {
        const clean = sanitizeCode(code);
        const targetUrl = buildWebAppUrl(clean);
        const isAndroid = /android/i.test(navigator.userAgent || '');

        if (isAndroid) {
            const intentUri = buildAndroidIntentUrl(clean);
            let fallbackTriggered = false;

            const doFallback = () => {
                if (!fallbackTriggered && !document.hidden) {
                    fallbackTriggered = true;
                    navigateTopLevel(targetUrl);
                }
            };

            const fallbackTimer = setTimeout(doFallback, 1500);

            const onVisibilityChange = () => {
                if (document.hidden) {
                    clearTimeout(fallbackTimer);
                    document.removeEventListener('visibilitychange', onVisibilityChange);
                }
            };
            document.addEventListener('visibilitychange', onVisibilityChange);

            navigateTopLevel(intentUri);
        } else {
            navigateTopLevel(targetUrl);
        }
    }

    async function copyText(text) {
        const value = String(text || '');
        if (!value) return false;
        try {
            if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                await navigator.clipboard.writeText(value);
                return true;
            }
        } catch (err) {
            // Use fallback textarea
        }
        try {
            const ta = document.createElement('textarea');
            ta.value = value;
            ta.setAttribute('readonly', '');
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            const ok = document.execCommand('copy');
            document.body.removeChild(ta);
            return ok;
        } catch (err) {
            return false;
        }
    }

    async function checkWorkerHealth() {
        const res = await fetch(WORKER_ORIGIN + '/health', {
            method: 'GET',
            mode: 'cors',
            credentials: 'omit',
            cache: 'no-store'
        });
        const data = await res.json().catch(() => ({}));
        return { ok: res.ok && Boolean(data.ok), status: res.status, data };
    }

    function buildLangToggleMarkup(compact) {
        const deLabel = compact ? 'DE' : 'Deutsch (CH)';
        const enLabel = compact ? 'EN' : 'English';
        return '<div class="lang-switch" role="group" aria-label="' + shellText('langGroupLabel') + '">' +
            '<button type="button" class="lang-btn" data-lang-choice="de-CH" aria-pressed="' + String(currentLang === 'de-CH') + '" title="Deutsch (Schweiz)">' + deLabel + '</button>' +
            '<button type="button" class="lang-btn" data-lang-choice="en" aria-pressed="' + String(currentLang === 'en') + '" title="English">' + enLabel + '</button>' +
        '</div>';
    }

    function buildShell() {
        if (shellBuilt) return;
        const isPortalShell = document.body.getAttribute('data-portal-shell') === '1';
        if (IS_EMBEDDED) {
            document.body.classList.add('portal-embedded');
        }
        const activeId = document.body.getAttribute('data-page') || 'home';
        const header = document.createElement('header');
        header.className = 'site-topbar';
        const brandHref = isPortalShell ? '#home' : (SITE_BASE + '/');
        header.innerHTML =
            '<button type="button" id="site-menu-btn" class="menu-btn" aria-label="' + shellText('menuOpen') + '" aria-expanded="false" aria-controls="site-drawer">' +
                '<span class="menu-bar"></span>' +
                '<span class="menu-bar"></span>' +
                '<span class="menu-bar"></span>' +
            '</button>' +
            '<a class="topbar-brand" href="' + brandHref + '"' + (isPortalShell ? ' data-portal-route="home"' : '') + '>' +
                '<span class="brand-mark">' + ICONS.film + '</span>' +
                '<span>Filmsammlung Portal</span>' +
            '</a>' +
            '<span class="topbar-pill">' + PACKAGE_NAME + '</span>' +
            buildLangToggleMarkup(true);

        const backdrop = document.createElement('div');
        backdrop.id = 'drawer-backdrop';
        backdrop.className = 'drawer-backdrop';
        backdrop.setAttribute('aria-hidden', 'true');

        const drawer = document.createElement('aside');
        drawer.id = 'site-drawer';
        drawer.className = 'site-drawer';
        drawer.setAttribute('aria-label', shellText('mainMenuLabel'));
        drawer.setAttribute('aria-hidden', 'true');

        const navHtml = MENU_ITEMS.map((item) => {
            if (item.sectionKey) {
                return '<div class="drawer-section-label" data-shell-i18n="' + item.sectionKey + '">' + shellText(item.sectionKey) + '</div>';
            }
            const currentAttr = item.id === activeId ? ' aria-current="page"' : '';
            const href = isPortalShell ? ('#' + item.route) : item.href;
            const routeAttr = isPortalShell ? (' data-portal-route="' + item.route + '"') : '';
            return '<a class="drawer-link" data-nav-id="' + item.id + '" href="' + href + '"' + routeAttr + currentAttr + '>' +
                item.icon +
                '<span data-shell-i18n="' + item.labelKey + '">' + shellText(item.labelKey) + '</span>' +
            '</a>';
        }).join('');

        drawer.innerHTML =
            '<div class="drawer-header">' +
                '<div class="drawer-title">' +
                    '<span class="brand-mark">' + ICONS.film + '</span>' +
                    '<span>Filmsammlung Portal</span>' +
                '</div>' +
                '<button type="button" id="site-drawer-close" class="drawer-close" aria-label="' + shellText('menuClose') + '">' +
                    ICONS.close +
                '</button>' +
            '</div>' +
            '<nav class="drawer-nav">' +
                '<div class="drawer-section-label" data-shell-i18n="langSection">' + shellText('langSection') + '</div>' +
                '<div class="drawer-lang">' + buildLangToggleMarkup(false) + '</div>' +
                navHtml +
                '<button type="button" id="drawer-pwa-install" class="drawer-link drawer-pwa-btn" hidden>' +
                    ICONS.download +
                    '<span data-shell-i18n="pwaInstallLabel">' + shellText('pwaInstallLabel') + '</span>' +
                '</button>' +
            '</nav>' +
            '<div class="drawer-footer">' +
                '<div><span data-shell-i18n="footerPackage">' + shellText('footerPackage') + '</span>: <code>' + PACKAGE_NAME + '</code></div>' +
                '<div style="margin-top:4px;"><a href="mailto:' + CONTACT_EMAIL + '">' + CONTACT_EMAIL + '</a></div>' +
            '</div>';

        const footer = document.createElement('footer');
        footer.className = 'site-footer';
        footer.innerHTML =
            '<div><a href="https://www.themoviedb.org/" target="_blank" rel="noopener" class="tmdb-badge">TMDB</a>' +
            '<span data-shell-i18n="tmdbAttribution">' + shellText('tmdbAttribution') + '</span></div>';

        document.body.prepend(drawer);
        document.body.prepend(backdrop);
        document.body.prepend(header);
        document.body.appendChild(footer);
        shellBuilt = true;

        const menuBtn = document.getElementById('site-menu-btn');
        const closeBtn = document.getElementById('site-drawer-close');

        function setOpen(open) {
            document.body.classList.toggle('drawer-open', open);
            if (menuBtn) {
                menuBtn.setAttribute('aria-expanded', String(open));
                menuBtn.setAttribute('aria-label', shellText(open ? 'menuClose' : 'menuOpen'));
            }
            drawer.setAttribute('aria-hidden', String(!open));
            backdrop.setAttribute('aria-hidden', String(!open));
            if (open && closeBtn) {
                closeBtn.focus();
            } else if (!open && menuBtn) {
                menuBtn.focus();
            }
        }

        if (menuBtn) {
            menuBtn.addEventListener('click', () => {
                setOpen(!document.body.classList.contains('drawer-open'));
            });
        }
        if (closeBtn) {
            closeBtn.addEventListener('click', () => setOpen(false));
        }
        backdrop.addEventListener('click', () => setOpen(false));

        document.querySelectorAll('.lang-btn[data-lang-choice]').forEach((btn) => {
            btn.addEventListener('click', () => {
                setLang(btn.getAttribute('data-lang-choice'));
            });
        });

        drawer.querySelectorAll('a.drawer-link').forEach((link) => {
            link.addEventListener('click', () => {
                document.body.classList.remove('drawer-open');
                if (menuBtn) {
                    menuBtn.setAttribute('aria-expanded', 'false');
                    menuBtn.setAttribute('aria-label', shellText('menuOpen'));
                }
                drawer.setAttribute('aria-hidden', 'true');
                backdrop.setAttribute('aria-hidden', 'true');
            });
        });

        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && document.body.classList.contains('drawer-open')) {
                setOpen(false);
            }
        });

        window.addEventListener('storage', (event) => {
            if (event.key === LANG_STORAGE_KEY && event.newValue) {
                const next = normalizeLang(event.newValue);
                if (next && next !== currentLang) {
                    currentLang = next;
                    applyPageTranslations();
                }
            }
        });

        window.addEventListener('message', (event) => {
            if (event.origin !== window.location.origin || !event.data || typeof event.data !== 'object') return;
            if (event.data.type === 'fsite:lang') {
                const next = normalizeLang(event.data.lang);
                if (next && next !== currentLang) {
                    currentLang = next;
                    applyPageTranslations();
                }
            } else if (event.data.type === 'fsite:scroll' && IS_EMBEDDED && event.data.target) {
                const targetEl = document.getElementById(String(event.data.target));
                if (targetEl && typeof targetEl.scrollIntoView === 'function') {
                    targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            } else if (event.data.type === 'fsite:navigate' && portalShellReady && event.data.route) {
                navigatePortal(event.data.route, event.data.params || {});
            } else if (event.data.type === 'fsite:title' && portalShellReady && event.data.title) {
                document.title = String(event.data.title);
            }
        });

        if (IS_EMBEDDED) {
            installEmbeddedLinkInterceptor();
            applyPageTranslations();
            notifyParentTitle();
            onLangChange(notifyParentTitle);
            return;
        }

        if (isPortalShell) {
            initPortalShell(setOpen);
        }

        initSitePwa(drawer, setOpen);
        applyPageTranslations();
    }

    function notifyParentTitle() {
        if (!IS_EMBEDDED) return;
        try {
            window.parent.postMessage({ type: 'fsite:title', title: document.title }, window.location.origin);
        } catch (err) {
            // Ignore messaging errors
        }
    }

    function parsePortalHash(rawHash) {
        const cleaned = String(rawHash || '').replace(/^#/, '').trim();
        if (!cleaned) return { route: 'home', params: {} };
        const qIdx = cleaned.indexOf('?');
        const rawRoute = (qIdx >= 0 ? cleaned.slice(0, qIdx) : cleaned).replace(/^\/+|\/+$/g, '').toLowerCase();
        const route = ROUTE_ALIASES[rawRoute];
        if (!route || !PORTAL_ROUTES[route]) {
            return { route: 'home', params: {} };
        }
        const params = {};
        if (qIdx >= 0) {
            const sp = new URLSearchParams(cleaned.slice(qIdx + 1));
            sp.forEach((v, k) => {
                if (k !== 'embed' && k !== 'lang') params[k] = v;
            });
        }
        return { route, params };
    }

    function formatPortalHash(route, params) {
        const canonical = ROUTE_ALIASES[String(route || '').toLowerCase()] || 'home';
        const sp = new URLSearchParams();
        if (params && typeof params === 'object') {
            Object.keys(params).forEach((k) => {
                const v = params[k];
                if (v !== undefined && v !== null && String(v) !== '' && k !== 'embed' && k !== 'lang') {
                    sp.set(k, String(v));
                }
            });
        }
        const qs = sp.toString();
        return '#' + canonical + (qs ? '?' + qs : '');
    }

    function resolvePortalRouteFromAnchor(anchor) {
        if (!anchor || anchor.hasAttribute('download')) return null;
        if (anchor.getAttribute('data-portal-handoff') === 'app') return null;
        const explicitRoute = anchor.getAttribute('data-portal-route');
        if (explicitRoute && ROUTE_ALIASES[explicitRoute.toLowerCase()]) {
            return { route: ROUTE_ALIASES[explicitRoute.toLowerCase()], params: {} };
        }
        const rawHref = anchor.getAttribute('href') || '';
        if (!rawHref || /^(mailto:|tel:|filmsammlung:|intent:|javascript:)/i.test(rawHref)) return null;
        if (rawHref.startsWith('#') && !IS_EMBEDDED) {
            const candidate = parsePortalHash(rawHref);
            return candidate.route !== 'home' || rawHref === '#home' ? candidate : null;
        }
        let parsed;
        try {
            parsed = new URL(rawHref, window.location.href);
        } catch (err) {
            return null;
        }
        if (parsed.origin !== window.location.origin) return null;

        let relPath = parsed.pathname;
        if (SITE_BASE && (relPath === SITE_BASE || relPath.startsWith(SITE_BASE + '/'))) {
            relPath = relPath.slice(SITE_BASE.length) || '/';
        }
        // Keep /app/ strictly external to the Portal shell
        if (relPath === '/app' || relPath.startsWith('/app/')) return null;
        // Skip direct file downloads (PDF, SVG, images)
        if (/\.(pdf|svg|png|jpe?g|webp|zip|json)$/i.test(relPath)) return null;

        const params = {};
        parsed.searchParams.forEach((v, k) => {
            if (k !== 'embed' && k !== 'lang') params[k] = v;
        });

        const normPath = relPath.replace(/\/index\.html$/i, '/').replace(/\/+$/, '') || '/';
        if (normPath === '/' || normPath === '/portal') {
            const h = parsed.hash.replace(/^#/, '').toLowerCase();
            if (h === 'status') return { route: 'status', params };
            if (h === 'kontakt' || h === 'contact') return { route: 'kontakt', params };
            if (h && ROUTE_ALIASES[h]) return { route: ROUTE_ALIASES[h], params };
            return { route: 'home', params };
        }
        if (normPath === '/manual') return { route: 'manual', params };
        if (normPath === '/share') return { route: 'share', params };
        if (normPath === '/privacy') return { route: 'privacy', params };
        if (normPath === '/delete-account') return { route: 'delete-account', params };
        if (normPath === '/invite') return { route: 'invite', params };
        if (normPath.startsWith('/invite/')) {
            const codeSeg = normPath.slice('/invite/'.length).split('/')[0];
            if (codeSeg && !params.code) params.code = sanitizeCode(codeSeg);
            return { route: 'invite', params };
        }
        return null;
    }

    function updateDrawerActiveState(route) {
        const meta = PORTAL_ROUTES[route] || PORTAL_ROUTES.home;
        document.querySelectorAll('.drawer-link[data-nav-id]').forEach((el) => {
            if (el.getAttribute('data-nav-id') === meta.navId) {
                el.setAttribute('aria-current', 'page');
            } else {
                el.removeAttribute('aria-current');
            }
        });
    }

    function renderPortalRoute(route, params) {
        if (!portalShellReady || !portalViewHost || !portalViewFrame || !portalHomeView) return;
        const canonical = ROUTE_ALIASES[String(route || '').toLowerCase()] || 'home';
        const meta = PORTAL_ROUTES[canonical] || PORTAL_ROUTES.home;
        activePortalRoute = canonical;
        updateDrawerActiveState(canonical);

        if (canonical === 'home' || !meta.path) {
            portalViewHost.hidden = true;
            portalHomeView.hidden = false;
            document.body.classList.remove('portal-has-view');
            if (portalBaseTitle) document.title = portalBaseTitle;
            return;
        }

        const sp = new URLSearchParams();
        sp.set('embed', '1');
        sp.set('lang', currentLang);
        if (params && typeof params === 'object') {
            Object.keys(params).forEach((k) => {
                const v = params[k];
                if (v !== undefined && v !== null && String(v) !== '' && k !== 'embed' && k !== 'lang') {
                    sp.set(k, String(v));
                }
            });
        }
        const baseKey = meta.path + '?' + sp.toString();
        const targetUrl = baseKey + (meta.hash || '');

        portalHomeView.hidden = true;
        portalViewHost.hidden = false;
        document.body.classList.add('portal-has-view');

        if (currentFrameBase === baseKey && portalViewFrame.getAttribute('src')) {
            if (meta.hash && portalViewFrame.contentWindow) {
                try {
                    portalViewFrame.contentWindow.postMessage({ type: 'fsite:scroll', target: meta.hash.slice(1) }, window.location.origin);
                } catch (err) {
                    portalViewFrame.setAttribute('src', targetUrl);
                }
            }
        } else {
            currentFrameBase = baseKey;
            portalViewFrame.setAttribute('src', targetUrl);
        }
    }

    function navigatePortal(route, params, opts) {
        if (!portalShellReady) {
            const canonical = ROUTE_ALIASES[String(route || '').toLowerCase()] || 'home';
            const meta = PORTAL_ROUTES[canonical] || PORTAL_ROUTES.home;
            const sp = new URLSearchParams();
            if (params && typeof params === 'object') {
                Object.keys(params).forEach((k) => {
                    if (params[k] !== undefined && params[k] !== null && String(params[k]) !== '') {
                        sp.set(k, String(params[k]));
                    }
                });
            }
            const qs = sp.toString();
            const dest = (meta.path || (SITE_BASE + '/portal/')) + (qs ? '?' + qs : '') + (meta.hash || '');
            window.location.href = dest;
            return;
        }

        const nextHash = formatPortalHash(route, params);
        const replace = Boolean(opts && opts.replace);
        if (window.location.hash !== nextHash) {
            if (replace && window.history && typeof window.history.replaceState === 'function') {
                window.history.replaceState(null, '', nextHash);
            } else if (window.history && typeof window.history.pushState === 'function') {
                window.history.pushState(null, '', nextHash);
            } else {
                window.location.hash = nextHash;
            }
        }
        renderPortalRoute(route, params);
    }

    function initPortalShell(setDrawerOpen) {
        portalHomeView = document.getElementById('portal-home-view');
        portalViewHost = document.getElementById('portal-view-host');
        portalViewFrame = document.getElementById('portal-view-frame');
        if (!portalHomeView || !portalViewHost || !portalViewFrame) return;

        portalShellReady = true;
        portalBaseTitle = document.title;

        portalViewFrame.addEventListener('load', () => {
            try {
                if (portalViewFrame.contentWindow) {
                    portalViewFrame.contentWindow.postMessage({ type: 'fsite:lang', lang: currentLang }, window.location.origin);
                }
            } catch (err) {
                // Ignore
            }
        });

        document.addEventListener('click', (event) => {
            if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
                return;
            }
            const anchor = event.target && event.target.closest ? event.target.closest('a[href]') : null;
            if (!anchor) return;
            const resolved = resolvePortalRouteFromAnchor(anchor);
            if (!resolved) return;
            event.preventDefault();
            if (typeof setDrawerOpen === 'function') setDrawerOpen(false);
            navigatePortal(resolved.route, resolved.params);
        });

        window.addEventListener('hashchange', () => {
            const parsed = parsePortalHash(window.location.hash);
            renderPortalRoute(parsed.route, parsed.params);
        });

        onLangChange(() => {
            if (activePortalRoute === 'home') {
                portalBaseTitle = document.title;
            }
        });

        const initial = parsePortalHash(window.location.hash);
        if (initial.route !== 'home') {
            renderPortalRoute(initial.route, initial.params);
        } else {
            updateDrawerActiveState('home');
        }
    }

    function installEmbeddedLinkInterceptor() {
        document.addEventListener('click', (event) => {
            if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
                return;
            }
            const anchor = event.target && event.target.closest ? event.target.closest('a[href]') : null;
            if (!anchor) return;
            const rawHref = anchor.getAttribute('href') || '';
            // Ensure /app/ links break out of the Portal iframe cleanly at top level
            if (/^(\.\.\/app|\/app|\w+:\/\/[^/]+.*\/app)(\/|$|\?|#)/i.test(rawHref) || anchor.getAttribute('data-portal-handoff') === 'app') {
                anchor.setAttribute('target', '_top');
                return;
            }
            // In-page hash links (#sec-1, #status) stay inside the embedded document
            if (rawHref.startsWith('#')) return;
            const resolved = resolvePortalRouteFromAnchor(anchor);
            if (!resolved) return;
            event.preventDefault();
            try {
                window.parent.postMessage({
                    type: 'fsite:navigate',
                    route: resolved.route,
                    params: resolved.params
                }, window.location.origin);
            } catch (err) {
                // Fallback inside current window
                window.location.href = anchor.href;
            }
        });
    }

    // ===== Portal PWA (scope: <BASE>/portal/) — install prompt, Safari guide, offline/update banners =====
    function initSitePwa(drawer, setDrawerOpen) {
        const DISMISS_KEY = 'filmsammlung_site_pwa_dismissed';
        let deferredPrompt = null;
        let waitingWorker = null;
        let swRefreshing = false;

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
            if (/Macintosh/.test(ua) && isSafari) return 'mac';
            return '';
        }

        function ensureHost() {
            let host = document.getElementById('site-pwa-host');
            if (!host) {
                host = document.createElement('div');
                host.id = 'site-pwa-host';
                host.className = 'pwa-banners-host';
                const topbar = document.querySelector('.site-topbar');
                if (topbar && topbar.nextSibling) {
                    document.body.insertBefore(host, topbar.nextSibling);
                } else {
                    document.body.prepend(host);
                }
            }
            return host;
        }

        function openSafariModal(platform) {
            let modal = document.getElementById('site-pwa-safari-modal');
            if (!modal) {
                modal = document.createElement('div');
                modal.id = 'site-pwa-safari-modal';
                modal.className = 'pwa-modal-overlay';
                modal.setAttribute('role', 'dialog');
                modal.setAttribute('aria-modal', 'true');
                modal.addEventListener('click', (e) => {
                    if (e.target === modal) modal.remove();
                });
                document.body.appendChild(modal);
            }
            const isEn = currentLang === 'en';
            const steps = platform === 'mac'
                ? (isEn
                    ? ['Open “File” in the Safari menu bar.', 'Choose “Add to Dock…”.', 'Confirm by clicking “Add”.']
                    : ['Öffne oben in der Menüleiste «Ablage» (File).', 'Wähle «Zum Dock hinzufügen…» (Add to Dock…).', 'Bestätige mit «Hinzufügen».'])
                : (isEn
                    ? ['Tap the Share button (square with upward arrow) in Safari.', 'Choose “Add to Home Screen”.', 'Tap “Add” in the top-right corner.']
                    : ['Tippe in Safari auf das Teilen-Symbol (Quadrat mit Pfeil nach oben).', 'Wähle «Zum Home-Bildschirm».', 'Bestätige oben rechts mit «Hinzufügen».']);

            modal.innerHTML = '';
            const card = document.createElement('div');
            card.className = 'pwa-modal-card';
            const h3 = document.createElement('h3');
            h3.textContent = shellText('pwaSafariTitle');
            const ol = document.createElement('ol');
            steps.forEach((s) => {
                const li = document.createElement('li');
                li.textContent = s;
                ol.appendChild(li);
            });
            const note = document.createElement('p');
            note.className = 'pwa-modal-note';
            note.textContent = shellText('pwaSafariNote');
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'pwa-banner-btn';
            btn.textContent = shellText('pwaDismiss');
            btn.addEventListener('click', () => modal.remove());
            card.appendChild(h3);
            card.appendChild(ol);
            card.appendChild(note);
            card.appendChild(btn);
            modal.appendChild(card);
        }

        async function triggerInstall() {
            if (deferredPrompt) {
                const p = deferredPrompt;
                deferredPrompt = null;
                try {
                    p.prompt();
                    await p.userChoice;
                } catch (e) {}
                refreshPwaUi();
            } else {
                const safari = detectSafariPlatform();
                if (safari) {
                    setDrawerOpen(false);
                    openSafariModal(safari);
                }
            }
        }

        const drawerInstallBtn = drawer.querySelector('#drawer-pwa-install');
        if (drawerInstallBtn) {
            drawerInstallBtn.addEventListener('click', triggerInstall);
        }

        function refreshPwaUi() {
            const safariPlatform = detectSafariPlatform();
            const canInstall = !isStandalone() && (Boolean(deferredPrompt) || Boolean(safariPlatform));
            if (drawerInstallBtn) {
                drawerInstallBtn.hidden = !canInstall;
            }

            const host = ensureHost();
            // Offline banner
            let offEl = document.getElementById('site-pwa-offline');
            if (navigator.onLine === false) {
                if (!offEl) {
                    offEl = document.createElement('div');
                    offEl.id = 'site-pwa-offline';
                    offEl.className = 'pwa-banner pwa-banner-offline';
                    offEl.setAttribute('role', 'status');
                    host.appendChild(offEl);
                }
                offEl.textContent = shellText('pwaOfflineBanner');
            } else if (offEl) {
                offEl.remove();
            }

            // Update banner
            let updEl = document.getElementById('site-pwa-update');
            if (waitingWorker) {
                if (!updEl) {
                    updEl = document.createElement('div');
                    updEl.id = 'site-pwa-update';
                    updEl.className = 'pwa-banner pwa-banner-update';
                    updEl.setAttribute('role', 'status');
                    host.appendChild(updEl);
                }
                updEl.innerHTML = '';
                const sp = document.createElement('span');
                sp.textContent = shellText('pwaUpdateBanner');
                const bt = document.createElement('button');
                bt.type = 'button';
                bt.className = 'pwa-banner-btn';
                bt.textContent = shellText('pwaUpdateBtn');
                bt.addEventListener('click', () => {
                    if (waitingWorker) waitingWorker.postMessage({ type: 'SKIP_WAITING' });
                });
                updEl.appendChild(sp);
                updEl.appendChild(bt);
            } else if (updEl) {
                updEl.remove();
            }

            // Install banner
            let instEl = document.getElementById('site-pwa-install');
            let dismissed = false;
            try { dismissed = sessionStorage.getItem(DISMISS_KEY) === '1'; } catch (e) {}
            if (canInstall && !dismissed) {
                if (!instEl) {
                    instEl = document.createElement('div');
                    instEl.id = 'site-pwa-install';
                    instEl.className = 'pwa-banner';
                    instEl.setAttribute('role', 'region');
                    host.appendChild(instEl);
                }
                instEl.innerHTML = '';
                const sp = document.createElement('span');
                sp.textContent = shellText('pwaInstallBanner');
                const actions = document.createElement('div');
                actions.className = 'pwa-banner-actions';
                const act = document.createElement('button');
                act.type = 'button';
                act.className = 'pwa-banner-btn';
                act.textContent = deferredPrompt ? shellText('pwaInstallLabel') : shellText('pwaSafariGuideBtn');
                act.addEventListener('click', triggerInstall);
                const dis = document.createElement('button');
                dis.type = 'button';
                dis.className = 'pwa-banner-dismiss';
                dis.setAttribute('aria-label', shellText('pwaDismiss'));
                dis.textContent = '×';
                dis.addEventListener('click', () => {
                    try { sessionStorage.setItem(DISMISS_KEY, '1'); } catch (e) {}
                    instEl.remove();
                });
                actions.appendChild(act);
                actions.appendChild(dis);
                instEl.appendChild(sp);
                instEl.appendChild(actions);
            } else if (instEl) {
                instEl.remove();
            }

            if (document.getElementById('site-pwa-safari-modal')) {
                openSafariModal(safariPlatform || 'ios');
            }
        }

        window.addEventListener('beforeinstallprompt', (e) => {
            e.preventDefault();
            deferredPrompt = e;
            refreshPwaUi();
        });
        window.addEventListener('appinstalled', () => {
            deferredPrompt = null;
            refreshPwaUi();
        });
        window.addEventListener('online', refreshPwaUi);
        window.addEventListener('offline', refreshPwaUi);
        onLangChange(refreshPwaUi);

        // Register Portal-scoped Service Worker (<BASE>/portal/sw.js -> scope: <BASE>/portal/)
        if ('serviceWorker' in navigator && 'caches' in window && location.protocol.startsWith('http')) {
            const hadSwController = Boolean(navigator.serviceWorker.controller);
            navigator.serviceWorker.addEventListener('controllerchange', () => {
                if (!hadSwController || swRefreshing) return;
                swRefreshing = true;
                window.location.reload();
            });
            navigator.serviceWorker.register(PORTAL_SCOPE + 'sw.js', { scope: PORTAL_SCOPE, updateViaCache: 'none' })
                .then((reg) => {
                    if (reg.waiting && navigator.serviceWorker.controller) {
                        waitingWorker = reg.waiting;
                        refreshPwaUi();
                    }
                    reg.addEventListener('updatefound', () => {
                        const installing = reg.installing;
                        if (!installing) return;
                        installing.addEventListener('statechange', () => {
                            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                                waitingWorker = installing;
                                refreshPwaUi();
                            }
                        });
                    });
                    reg.update().catch(() => {});
                })
                .catch((err) => console.warn('Site Service Worker unavailable:', err));
        }

        refreshPwaUi();
    }

    // Hidden read-only PWA diagnostics drawer (?diag=1 or 5x tap on brand)
    async function openSiteDiagnosticsDrawer() {
        const base = typeof SITE_BASE !== 'undefined' ? SITE_BASE : '';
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
        const wasmUrl = (base || '') + '/app/js/vendor/zxing_reader.wasm';
        if ('caches' in window) {
            try {
                const keys = await caches.keys();
                cacheNames = keys.length ? keys.join(', ') : '(empty)';
                const hit = await caches.match(wasmUrl);
                wasmCached = hit ? 'yes (cached)' : 'no';
            } catch (e) {
                cacheNames = 'error';
            }
        }
        let wasmReachable = 'unchecked';
        try {
            const res = await fetch(wasmUrl, { method: 'HEAD', cache: 'no-store' });
            wasmReachable = res.ok ? ('yes (HTTP ' + res.status + ')') : ('no (HTTP ' + res.status + ')');
        } catch (e) {
            wasmReachable = 'offline / error';
        }

        let drawer = document.getElementById('site-diag-drawer');
        if (!drawer) {
            drawer = document.createElement('aside');
            drawer.id = 'site-diag-drawer';
            drawer.setAttribute('role', 'region');
            drawer.setAttribute('aria-label', 'PWA Diagnostics');
            drawer.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:9999;max-width:520px;margin:0 auto;padding:12px 14px;border-radius:12px;border:1px solid var(--border,#334155);background:var(--surface,#0f172a);color:var(--text,#f8fafc);box-shadow:0 12px 32px rgba(2,6,23,0.35);font-size:0.82rem;';
            document.body.appendChild(drawer);
        }
        drawer.hidden = false;
        drawer.innerHTML = '';

        const header = document.createElement('div');
        header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;';
        const title = document.createElement('strong');
        title.textContent = 'PWA Diagnostics (read-only)';
        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.textContent = '×';
        closeBtn.setAttribute('aria-label', 'Close diagnostics');
        closeBtn.style.cssText = 'min-width:36px;min-height:36px;border-radius:8px;border:1px solid var(--border,#475569);background:transparent;color:inherit;cursor:pointer;';
        closeBtn.addEventListener('click', () => { drawer.hidden = true; });
        header.appendChild(title);
        header.appendChild(closeBtn);
        drawer.appendChild(header);

        const dl = document.createElement('dl');
        dl.style.cssText = 'display:grid;grid-template-columns:auto 1fr;gap:4px 10px;margin:0;';
        const entries = [
            ['SITE_BASE', base || '/'],
            ['SW Scope', swScope],
            ['SW State', swState],
            ['Cache Version(s)', cacheNames],
            ['zxing_reader.wasm (cache)', wasmCached],
            ['zxing_reader.wasm (network)', wasmReachable]
        ];
        entries.forEach(([k, v]) => {
            const dt = document.createElement('dt');
            dt.style.cssText = 'font-weight:600;color:var(--muted,#94a3b8);';
            dt.textContent = k;
            const dd = document.createElement('dd');
            dd.style.cssText = 'margin:0;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;word-break:break-all;';
            dd.textContent = String(v);
            dl.appendChild(dt);
            dl.appendChild(dd);
        });
        drawer.appendChild(dl);
    }

    function initSiteDiagnostics() {
        try {
            const params = new URLSearchParams(window.location.search);
            if (params.get('diag') === '1') {
                openSiteDiagnosticsDrawer();
            }
        } catch (e) {}

        const brand = document.querySelector('.site-brand, .brand, header h1');
        if (brand) {
            let taps = 0;
            let timer = 0;
            brand.addEventListener('click', (ev) => {
                taps++;
                clearTimeout(timer);
                timer = setTimeout(() => { taps = 0; }, 1600);
                if (taps >= 5) {
                    ev.preventDefault();
                    taps = 0;
                    openSiteDiagnosticsDrawer();
                }
            });
        }
    }

    window.FSite = {
        SITE_BASE,
        WORKER_ORIGIN,
        CONTACT_EMAIL,
        PACKAGE_NAME,
        LANG_STORAGE_KEY,
        isEmbedded: () => IS_EMBEDDED,
        navigatePortal,
        getLang,
        setLang,
        t,
        onLangChange,
        applyPageTranslations,
        sanitizeCode,
        parseInviteCode,
        getInviteCodeFromLocation,
        copyText,
        checkWorkerHealth,
        WEB_APP_ORIGIN,
        buildWebAppUrl,
        buildAndroidIntentUrl,
        openAppWithFallback,
        openDiagnostics: openSiteDiagnosticsDrawer
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            buildShell();
            initSiteDiagnostics();
        });
    } else {
        buildShell();
        initSiteDiagnostics();
    }
})();
