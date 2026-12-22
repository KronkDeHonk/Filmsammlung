// Filmsammlung - Universal Barcode & QR-Code Scanner
// Schicht 0: Android APK WebView via Google Play Services ML Kit (AndroidBarcodeBridge, keine Kamera-Berechtigung).
// Schicht 1: Browser-natives BarcodeDetector API (wenn unterstuetzt).
// Schicht 2: Offline gebuendeltes ZXing WASM (js/vendor/zxing-reader.js + zxing_reader.wasm, ohne Drittanbieter-CDN).
// Schicht 3: Foto-Aufnahme / Bild-Upload (<input accept="image/*" capture="environment">) + manuelle Eingabe.

const STORAGE_KEY_EAN_MAP = 'filmsammlung_ean_map_v1';
const STORAGE_KEY_BATCH_MODE = 'filmsammlung_barcode_batch_mode_v1';

const SCRIPT_VENDOR_BASE_URL = (() => {
    try {
        const cur = document.currentScript || document.querySelector('script[src*="barcode-scan.js"]');
        if (cur && cur.src) {
            return new URL('./vendor/', cur.src).href;
        }
    } catch (e) {}
    return '';
})();

function getVendorBaseUrl() {
    if (SCRIPT_VENDOR_BASE_URL) return SCRIPT_VENDOR_BASE_URL;
    try {
        return new URL('./js/vendor/', window.location.href).href;
    } catch (e) {
        return './js/vendor/';
    }
}

let currentBarcodeContext = null;
let batchScanSessionCount = 0;
let isBatchModeEnabled = false;

// Web & PWA Scanner Zustand
let activeCameraStream = null;
let activeScanRafId = 0;
let activeScanTimerId = 0;
let activeDetectorEngine = null; // { kind: 'native' | 'zxing', detector?: BarcodeDetector }
let zxingLoadPromise = null;
let zxingOverridesObj = null;
let lastSelectedCameraId = '';
let webScannerOpenToken = 0;
let webScannerIsDecodingFrame = false;
let webScannerLockedResult = false;
let webScannerResizeOrDeviceListenerBound = false;

// Kamera-Faehigkeitspruefung & Fortlaufend-Scan Zustand
const CONSECUTIVE_DUPLICATE_COOLDOWN_MS = 2200;
let cachedCameraCapability = null; // { available: boolean, reason: string, message: string, retryable: boolean, deviceCount: number, checkedAt: number }
let consecutiveScanItems = []; // [{ code, format, label, status: 'new'|'in_library'|'missing_series', timestamp }]
let consecutiveLastSeenMap = new Map(); // normalizedCode -> timestamp ms
let consecutiveResumeTimerId = 0;

function isBarcodeScannerEnabledInSettings() {
    if (typeof settings !== 'undefined' && settings && typeof settings.barcodeScannerEnabled === 'boolean') {
        return settings.barcodeScannerEnabled;
    }
    try {
        const raw = localStorage.getItem('filmsammlung_settings_v1');
        if (raw) {
            const parsed = JSON.parse(raw);
            if (typeof parsed.barcodeScannerEnabled === 'boolean') return parsed.barcodeScannerEnabled;
        }
    } catch (e) {}
    return true;
}

function isBarcodeConsecutiveEnabledInSettings() {
    if (!isBarcodeScannerEnabledInSettings()) return false;
    if (typeof settings !== 'undefined' && settings && typeof settings.barcodeConsecutiveScan === 'boolean') {
        return settings.barcodeConsecutiveScan;
    }
    try {
        const raw = localStorage.getItem('filmsammlung_settings_v1');
        if (raw) {
            const parsed = JSON.parse(raw);
            if (typeof parsed.barcodeConsecutiveScan === 'boolean') return parsed.barcodeConsecutiveScan;
        }
    } catch (e) {}
    return false;
}

function applyBarcodeScannerSettingUI() {
    const enabled = isBarcodeScannerEnabledInSettings();
    const scanBtn = document.getElementById('btn-scan-barcode');
    if (scanBtn) {
        scanBtn.style.display = enabled ? '' : 'none';
        scanBtn.hidden = !enabled;
    }
    const rescanBtn = document.getElementById('barcode-btn-rescan');
    if (rescanBtn) {
        rescanBtn.style.display = enabled ? '' : 'none';
        rescanBtn.hidden = !enabled;
    }
    const consecWrap = document.getElementById('barcode-consecutive-setting-wrap');
    if (consecWrap) {
        consecWrap.style.display = enabled ? '' : 'none';
    }
    const consecCheck = document.getElementById('barcode-consecutive-scan-check');
    if (consecCheck) {
        consecCheck.disabled = !enabled;
        consecCheck.checked = enabled && isBarcodeConsecutiveEnabledInSettings();
    }
    if (!enabled) {
        cachedCameraCapability = null;
        stopWebCameraStream();
        const webDlg = document.getElementById('web-scanner-dialog');
        if (webDlg && (webDlg.classList.contains('open') || webDlg.getAttribute('aria-hidden') === 'false')) {
            closeWebScannerDialog({ silent: true });
        }
        const barDlg = document.getElementById('barcode-dialog');
        if (barDlg && (barDlg.classList.contains('open') || barDlg.getAttribute('aria-hidden') === 'false')) {
            closeBarcodeDialog();
        }
    }
}

function syncConsecutiveScanSettingUI(enabled) {
    isBatchModeEnabled = !!enabled;
    try {
        localStorage.setItem(STORAGE_KEY_BATCH_MODE, isBatchModeEnabled ? 'true' : 'false');
    } catch (e) {}
    const webToggle = document.getElementById('web-scanner-consecutive-toggle');
    if (webToggle) webToggle.checked = isBatchModeEnabled;
    const settingsToggle = document.getElementById('barcode-consecutive-scan-check');
    if (settingsToggle) settingsToggle.checked = isBatchModeEnabled;
    updateBatchModeUI();
    renderConsecutiveSessionUI();
}

function toggleBarcodeConsecutiveMode(enabled) {
    const next = !!enabled;
    if (typeof settings !== 'undefined' && settings) {
        settings.barcodeConsecutiveScan = next;
        if (typeof saveSettings === 'function') saveSettings();
    }
    syncConsecutiveScanSettingUI(next);
}

function lookupLocalStatusForCode(rawCode, resolvedTitle) {
    const raw = String(rawCode || '').trim();
    const digits = raw.replace(/\D/g, '');
    const map = loadEanMap();
    const mappedTitle = resolvedTitle || (digits && map[digits]) || map[raw] || '';
    const normTitle = (str) => String(str || '').toLowerCase().replace(/[^a-z0-9äöüß]+/g, ' ').trim();
    const candNorm = normTitle(mappedTitle || raw);

    if (typeof movies !== 'undefined' && Array.isArray(movies)) {
        for (const m of movies) {
            if (!m) continue;
            const mCode = String(m.barcode || m.ean || '').replace(/\D/g, '');
            if (digits && digits.length >= 8 && mCode && mCode === digits) {
                return { status: 'in_library', label: m.title || mappedTitle || raw };
            }
            if (raw && m.barcode && String(m.barcode).trim() === raw) {
                return { status: 'in_library', label: m.title || mappedTitle || raw };
            }
            if (mappedTitle) {
                const mt = normTitle(m.title);
                const mo = normTitle(m.originalTitle);
                if (mt && (mt === normTitle(mappedTitle) || mo === normTitle(mappedTitle))) {
                    return { status: 'in_library', label: m.title || mappedTitle };
                }
            }
        }
    }

    // Fehlenden Reihenteil aus gespeichertem TMDB-Collection-Cache erkennen
    if (mappedTitle && typeof collectionCache !== 'undefined' && collectionCache && typeof collectionCache === 'object') {
        const ownedIds = new Set(
            (typeof movies !== 'undefined' && Array.isArray(movies) ? movies : [])
                .filter(m => m && m.id != null)
                .map(m => String(m.id))
        );
        for (const col of Object.values(collectionCache)) {
            if (!col || !Array.isArray(col.parts)) continue;
            for (const part of col.parts) {
                if (!part || !part.title) continue;
                const pt = normTitle(part.title);
                const po = normTitle(part.original_title || '');
                if (candNorm && (pt === candNorm || po === candNorm) && !ownedIds.has(String(part.id))) {
                    return { status: 'missing_series', label: part.title || mappedTitle };
                }
            }
        }
    }

    return { status: 'new', label: mappedTitle || raw };
}

function renderConsecutiveSessionUI() {
    const panel = document.getElementById('web-scanner-session-panel');
    const titleEl = document.getElementById('web-scanner-session-title');
    const listEl = document.getElementById('web-scanner-session-list');
    const pillEl = document.getElementById('web-scanner-session-pill');
    const undoBtn = document.getElementById('web-scanner-undo-last-btn');
    const finishBtn = document.getElementById('web-scanner-finish-btn');
    const consecRow = document.getElementById('web-scanner-consecutive-row');
    const webToggle = document.getElementById('web-scanner-consecutive-toggle');

    const scannerOn = isBarcodeScannerEnabledInSettings();
    const consecOn = isBatchModeEnabled && scannerOn;
    const count = consecutiveScanItems.length;

    if (consecRow) consecRow.hidden = !scannerOn;
    if (webToggle) webToggle.checked = consecOn;

    if (pillEl) {
        pillEl.hidden = count === 0;
        pillEl.textContent = String(count);
    }
    if (finishBtn) {
        finishBtn.hidden = !consecOn || count === 0;
    }
    if (undoBtn) {
        undoBtn.disabled = count === 0;
    }
    if (titleEl) {
        titleEl.textContent = scannerTr('scanner_session_title', `Erfasste Codes (${count})`, { count });
    }
    if (panel) {
        panel.hidden = count === 0;
    }
    if (listEl) {
        listEl.innerHTML = '';
        consecutiveScanItems.slice().reverse().forEach((item) => {
            const li = document.createElement('li');
            li.className = 'web-scanner-session-item';

            const codeSpan = document.createElement('span');
            codeSpan.className = 'web-scanner-session-code';
            codeSpan.textContent = item.code;

            const labelSpan = document.createElement('span');
            labelSpan.className = 'web-scanner-session-label';
            labelSpan.textContent = item.label && item.label !== item.code ? item.label : item.format || 'Barcode';

            const badge = document.createElement('span');
            badge.className = `web-scanner-badge ${
                item.status === 'in_library'
                    ? 'is-in-library'
                    : (item.status === 'missing_series' ? 'is-missing-series' : 'is-new')
            }`;
            badge.textContent = item.status === 'in_library'
                ? scannerTr('scanner_badge_in_library', 'Bereits in Sammlung')
                : (item.status === 'missing_series'
                    ? scannerTr('scanner_badge_missing_series', 'Fehlender Reihenteil')
                    : scannerTr('scanner_badge_new', 'Neu'));

            li.appendChild(codeSpan);
            li.appendChild(labelSpan);
            li.appendChild(badge);
            listEl.appendChild(li);
        });
    }
}

function undoLastConsecutiveScan() {
    if (!consecutiveScanItems.length) return;
    const removed = consecutiveScanItems.pop();
    if (removed && removed.code) {
        consecutiveLastSeenMap.delete(String(removed.code).trim().toLowerCase());
    }
    batchScanSessionCount = consecutiveScanItems.length;
    renderConsecutiveSessionUI();
    updateBatchModeUI();
    setWebScannerUiState({
        statusText: scannerTr('scanner_status_undone', `Letzter Scan (${removed.code}) entfernt.`, { code: removed.code }),
        showVideo: Boolean(activeCameraStream),
        showRetry: !activeCameraStream && Boolean(cachedCameraCapability && cachedCameraCapability.available)
    });
}

async function finishConsecutiveScanSession() {
    const items = consecutiveScanItems.slice();
    consecutiveScanItems = [];
    consecutiveLastSeenMap.clear();
    batchScanSessionCount = 0;
    renderConsecutiveSessionUI();
    closeWebScannerDialog({ fromSuccess: true });

    if (!items.length) return;
    if (typeof guardWriteAction === 'function' && !guardWriteAction()) return;

    const titlesArea = document.getElementById('titles-input');
    const lines = [];
    for (const item of items) {
        const candidate = (item.label && item.label !== item.code) ? item.label : item.code;
        if (candidate) lines.push(candidate);
    }
    if (titlesArea && lines.length) {
        const existing = titlesArea.value.trim();
        titlesArea.value = existing ? `${existing}\n${lines.join('\n')}` : lines.join('\n');
    }
    if (typeof addMovies === 'function') {
        await addMovies();
    } else if (typeof showToast === 'function') {
        showToast(`${lines.length} Filme eingetragen.`);
    }
}

function submitWebScannerManualInput() {
    const input = document.getElementById('web-scanner-manual-input');
    const value = String(input ? input.value : '').trim();
    if (!value) {
        setWebScannerUiState({
            statusText: scannerTr('scanner_status_manual_empty', 'Bitte einen Code oder Filmtitel eingeben.'),
            statusTone: 'error',
            showVideo: Boolean(activeCameraStream),
            showRetry: false
        });
        if (input) input.focus();
        return;
    }
    if (input) input.value = '';

    const isCodeLike = /^\d{8,14}$/.test(value.replace(/\s+/g, '')) || /^https?:\/\//i.test(value) || /^tt\d+/i.test(value);
    if (isBatchModeEnabled) {
        handleConsecutiveHit({ code: value, format: isCodeLike ? 'Manueller Code' : 'Titel' });
    } else {
        closeWebScannerDialog({ toManual: true });
        openBarcodeDialog(isCodeLike ? value : '', isCodeLike ? 'Manueller Code' : 'Titel');
        if (!isCodeLike) {
            const titleEl = document.getElementById('barcode-title-input');
            if (titleEl) titleEl.value = value;
        }
    }
}

async function checkCameraCapability({ force = false } = {}) {
    if (!isBarcodeScannerEnabledInSettings()) {
        cachedCameraCapability = {
            available: false,
            reason: 'disabled',
            message: scannerTr('scanner_status_disabled', 'Barcode- & QR-Scanner ist in den Einstellungen deaktiviert.'),
            retryable: false,
            deviceCount: 0,
            checkedAt: Date.now()
        };
        return cachedCameraCapability;
    }
    if (!force && cachedCameraCapability && (Date.now() - cachedCameraCapability.checkedAt) < 15000) {
        return cachedCameraCapability;
    }

    if (!window.isSecureContext) {
        cachedCameraCapability = {
            available: false,
            reason: 'insecure',
            message: scannerTr('scanner_status_https_required', 'Live-Kamera erfordert eine sichere HTTPS-Verbindung. Nutze stattdessen den Foto-Upload oder die manuelle Eingabe.'),
            retryable: false,
            deviceCount: 0,
            checkedAt: Date.now()
        };
        return cachedCameraCapability;
    }

    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
        cachedCameraCapability = {
            available: false,
            reason: 'missing_api',
            message: scannerTr('scanner_status_no_camera', 'Keine Kamera gefunden oder in diesem Browser nicht verfügbar. Nutze Foto / Bild wählen oder manuelle Eingabe.'),
            retryable: false,
            deviceCount: 0,
            checkedAt: Date.now()
        };
        return cachedCameraCapability;
    }

    let deviceCount = -1;
    if (typeof navigator.mediaDevices.enumerateDevices === 'function') {
        try {
            const devices = await navigator.mediaDevices.enumerateDevices();
            const videoInputs = devices.filter((d) => d && d.kind === 'videoinput');
            deviceCount = videoInputs.length;
            if (videoInputs.length === 0) {
                cachedCameraCapability = {
                    available: false,
                    reason: 'no_videoinput',
                    message: scannerTr('scanner_status_device_list_empty', 'Keine Kamera gefunden (Live-Streaming deaktiviert). Foto-Upload und manuelle Eingabe bleiben verfügbar.'),
                    retryable: true,
                    deviceCount: 0,
                    checkedAt: Date.now()
                };
                return cachedCameraCapability;
            }
        } catch (err) {
            const errName = String((err && err.name) || '');
            if (errName === 'SecurityError' || errName === 'NotAllowedError') {
                cachedCameraCapability = {
                    available: false,
                    reason: errName,
                    message: scannerTr('scanner_status_permission_denied', 'Kamerazugriff verweigert. Bitte erlaube die Kamera in den Browser-/System-Einstellungen oder nutze den Foto-Upload.'),
                    retryable: true,
                    deviceCount: 0,
                    checkedAt: Date.now()
                };
                return cachedCameraCapability;
            }
        }
    }

    cachedCameraCapability = {
        available: true,
        reason: 'ok',
        message: '',
        retryable: true,
        deviceCount,
        checkedAt: Date.now()
    };
    return cachedCameraCapability;
}

function applyCameraFallbackVisibility(isUnavailable, detailText, showRetry) {
    const notice = document.getElementById('web-scanner-capability-notice');
    const detailEl = document.getElementById('web-scanner-capability-detail');
    const stage = document.getElementById('web-scanner-stage');
    const controls = document.getElementById('web-scanner-camera-controls');
    const cameraWrap = document.getElementById('web-scanner-camera-wrap');
    const retryCapBtn = document.getElementById('web-scanner-capability-retry-btn');

    if (notice) notice.hidden = !isUnavailable;
    if (detailEl && isUnavailable) detailEl.textContent = detailText || '';
    if (retryCapBtn) retryCapBtn.hidden = !showRetry;
    if (stage) stage.hidden = !!isUnavailable;
    if (controls) controls.hidden = !!isUnavailable;
    if (cameraWrap && isUnavailable) cameraWrap.hidden = true;
}

const WANTED_NATIVE_FORMATS = [
    'ean_13', 'ean_8', 'upc_a', 'upc_e',
    'qr_code', 'code_128', 'code_39', 'code_93',
    'codabar', 'data_matrix', 'itf', 'aztec', 'pdf417'
];

const WANTED_ZXING_FORMATS = [
    'EAN13', 'EAN8', 'UPCA', 'UPCE', 'ISBN',
    'QRCode', 'Code128', 'Code39', 'Code93',
    'Codabar', 'DataMatrix', 'ITF', 'Aztec', 'PDF417'
];

function scannerTr(key, fallback, vars) {
    if (typeof t === 'function') {
        return t(key, fallback, vars);
    }
    let out = String(fallback || key);
    if (vars && typeof vars === 'object') {
        Object.keys(vars).forEach((k) => {
            out = out.replace(new RegExp(`\\{${k}\\}`, 'g'), String(vars[k]));
        });
    }
    return out;
}

function normalizeBarcodeFormatName(rawFmt) {
    const f = String(rawFmt || '').trim().toLowerCase().replace(/[\s_-]/g, '');
    switch (f) {
        case 'ean13': return 'EAN-13';
        case 'ean8': return 'EAN-8';
        case 'upca': return 'UPC-A';
        case 'upce': return 'UPC-E';
        case 'isbn': return 'ISBN';
        case 'qrcode':
        case 'qrcodemodel1':
        case 'qrcodemodel2':
        case 'microqrcode':
        case 'rmqrcode': return 'QR-Code';
        case 'code128': return 'Code 128';
        case 'code39':
        case 'code39std':
        case 'code39ext': return 'Code 39';
        case 'code93': return 'Code 93';
        case 'codabar': return 'Codabar';
        case 'datamatrix': return 'Data Matrix';
        case 'itf':
        case 'itf14': return 'ITF';
        case 'aztec':
        case 'azteccode': return 'Aztec';
        case 'pdf417':
        case 'compactpdf417': return 'PDF417';
        default: return rawFmt ? String(rawFmt) : 'Barcode';
    }
}

function loadEanMap() {
    try {
        const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY_EAN_MAP) || '{}');
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (e) {
        return {};
    }
}

function saveEanMapping(code, title) {
    const rawKey = String(code || '').trim();
    const cleanTitle = String(title || '').trim();
    if (!rawKey || !cleanTitle) return;

    const map = loadEanMap();
    map[rawKey] = cleanTitle;

    const digitsOnly = rawKey.replace(/\D/g, '');
    if (digitsOnly.length >= 8) {
        map[digitsOnly] = cleanTitle;
    }

    try {
        localStorage.setItem(STORAGE_KEY_EAN_MAP, JSON.stringify(map));
    } catch (e) {}
}

function exportEanMap() {
    return loadEanMap();
}

function importEanMap(incoming) {
    if (!incoming || typeof incoming !== 'object') return 0;
    const current = loadEanMap();
    let addedCount = 0;
    for (const [key, title] of Object.entries(incoming)) {
        const cleanK = String(key || '').trim();
        const cleanT = String(title || '').trim();
        if (!cleanK || !cleanT) continue;
        if (!current[cleanK]) {
            current[cleanK] = cleanT;
            addedCount++;
        }
    }
    if (addedCount > 0) {
        try {
            localStorage.setItem(STORAGE_KEY_EAN_MAP, JSON.stringify(current));
        } catch (e) {}
    }
    return addedCount;
}

function loadBatchModePref() {
    if (isBarcodeConsecutiveEnabledInSettings()) return true;
    try {
        return localStorage.getItem(STORAGE_KEY_BATCH_MODE) === 'true';
    } catch (e) {
        return false;
    }
}

function toggleBarcodeBatchMode(enabled) {
    toggleBarcodeConsecutiveMode(enabled);
}

function updateBatchModeUI() {
    const toggle = document.getElementById('barcode-batch-mode-toggle');
    const counter = document.getElementById('barcode-batch-counter');
    const submitBtn = document.getElementById('barcode-btn-submit');
    const cancelBtn = document.getElementById('barcode-btn-cancel');

    if (toggle) toggle.checked = isBatchModeEnabled;

    if (counter) {
        if (isBatchModeEnabled && batchScanSessionCount > 0) {
            counter.style.display = 'inline-block';
            counter.textContent = scannerTr('barcode_batch_scanned', `${batchScanSessionCount} gescannt`, { count: batchScanSessionCount });
        } else {
            counter.style.display = 'none';
        }
    }

    if (submitBtn) {
        submitBtn.textContent = isBatchModeEnabled
            ? scannerTr('barcode_submit_batch', '🎬 Speichern & Weiter')
            : scannerTr('barcode_submit_single', '🎬 Film hinzufügen');
    }

    if (cancelBtn) {
        cancelBtn.textContent = (isBatchModeEnabled && batchScanSessionCount > 0)
            ? scannerTr('barcode_cancel_finish', 'Fertig / Beenden')
            : scannerTr('btn_cancel', 'Abbrechen');
    }
}

function cleanBarcodeTitle(raw) {
    if (!raw) return '';
    let cleaned = String(raw)
        .replace(/\s*[\[(](?:blu[-\s]?ray|dvd|4k|uhd|3d|steelbook|mediabook|digipack|collector'?s?\s*edition|special\s*edition|limited\s*edition|fsk\s*\d+|pal|region\s*[a-c0-9]|import|uk\s*import|de|uncut|remastered)[^\])]*[\])]/gi, '')
        .replace(/\b(?:blu[-\s]?ray|dvd|4k\s*uhd|uhd|ultra\s*hd|steelbook|mediabook|digipack|remastered|director'?s\s*cut|extended\s*edition|uncut|fsk\s*\d+)\b/gi, '')
        .replace(/\s{2,}/g, ' ')
        .replace(/[-–—:|/\s]+$/, '')
        .trim();

    if (typeof toSwissGerman === 'function') {
        cleaned = toSwissGerman(cleaned);
    }
    return cleaned;
}

// Schnelle, kostenlose Online-Suche ueber offene Datenbanken (CORS-sicher & Timeout-geschuetzt)
async function lookupBarcodeOnline(code) {
    if (navigator.onLine === false) return null;
    const cleanDigits = String(code || '').replace(/\D/g, '');
    if (!cleanDigits || cleanDigits.length < 8) return null;

    // 1. Open Products Facts
    try {
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = controller ? setTimeout(() => controller.abort(), 3500) : null;
        const res = await fetch(
            `https://world.openproductsfacts.org/api/v0/product/${encodeURIComponent(cleanDigits)}.json`,
            controller ? { signal: controller.signal } : undefined
        );
        if (timer) clearTimeout(timer);
        if (res.ok) {
            const data = await res.json();
            if (data && data.status === 1 && data.product) {
                const p = data.product;
                const name = p.product_name_de || p.product_name || p.product_name_en || p.title;
                if (name) {
                    const cleaned = cleanBarcodeTitle(name);
                    if (cleaned) return cleaned;
                }
            }
        }
    } catch (e) {}

    // 2. Open Food / Retail Facts (einige Boxsets/Promos sind dort gelistet)
    try {
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = controller ? setTimeout(() => controller.abort(), 3500) : null;
        const res = await fetch(
            `https://world.openfoodfacts.org/api/v0/product/${encodeURIComponent(cleanDigits)}.json`,
            controller ? { signal: controller.signal } : undefined
        );
        if (timer) clearTimeout(timer);
        if (res.ok) {
            const data = await res.json();
            if (data && data.status === 1 && data.product) {
                const name = data.product.product_name_de || data.product.product_name || data.product.product_name_en;
                if (name) {
                    const cleaned = cleanBarcodeTitle(name);
                    if (cleaned) return cleaned;
                }
            }
        }
    } catch (e) {}

    return null;
}

// Loest QR-Codes, URLs, IMDb- und TMDB-Links intelligent zu einem Filmtitel auf
async function resolveQrOrTextContent(raw) {
    const text = String(raw || '').trim();
    if (!text) return null;

    // A) IMDb-Link oder IMDb-ID (z. B. tt0111161 oder https://www.imdb.com/title/tt0111161/)
    const imdbMatch = text.match(/(tt\d{7,8})/i);
    if (imdbMatch && typeof workerFetch === 'function' && typeof tmdbUrl === 'function' && typeof toTmdbV3Path === 'function') {
        try {
            const imdbId = imdbMatch[1].toLowerCase();
            const resp = await workerFetch(tmdbUrl(toTmdbV3Path(`/find/${imdbId}?external_source=imdb_id`)));
            if (resp.ok) {
                const data = await resp.json();
                const hit = (data.movie_results && data.movie_results[0]) || (data.tv_results && data.tv_results[0]);
                if (hit) {
                    const title = hit.title || hit.name;
                    const year = (hit.release_date || hit.first_air_date || '').slice(0, 4);
                    return year ? `${title} (${year})` : title;
                }
            }
        } catch (e) {}
    }

    // B) TMDB-Link (Film oder Serie)
    const tmdbMatch = text.match(/themoviedb\.org\/(movie|tv)\/(\d+)/i);
    if (tmdbMatch && typeof workerFetch === 'function' && typeof tmdbUrl === 'function' && typeof toTmdbV3Path === 'function') {
        try {
            const mediaType = tmdbMatch[1].toLowerCase();
            const tmdbId = tmdbMatch[2];
            const resp = await workerFetch(tmdbUrl(toTmdbV3Path(`/${mediaType}/${tmdbId}?language=de-DE`)));
            if (resp.ok) {
                const details = await resp.json();
                const title = details && (details.title || details.name);
                if (title) {
                    const year = (details.release_date || details.first_air_date || '').slice(0, 4);
                    return year ? `${title} (${year})` : title;
                }
            }
        } catch (e) {}
    }

    // C) Allgemeiner URL: Slug oder Query-Parameter extrahieren
    if (/^https?:\/\//i.test(text)) {
        try {
            const urlObj = new URL(text);
            const titleParam = urlObj.searchParams.get('title') || urlObj.searchParams.get('q') || urlObj.searchParams.get('name');
            if (titleParam) {
                return cleanBarcodeTitle(decodeURIComponent(titleParam));
            }
            const pathParts = urlObj.pathname.split('/').filter(Boolean);
            const lastPart = pathParts[pathParts.length - 1];
            if (lastPart && !/^\d+$/.test(lastPart) && !lastPart.includes('.')) {
                const candidate = decodeURIComponent(lastPart).replace(/[-_+]/g, ' ');
                if (candidate.length > 2) return cleanBarcodeTitle(candidate);
            }
        } catch (e) {}
        return null;
    }

    // D) Reiner Text aus QR-Code (z. B. direkt der Filmtitel)
    if (!/^\d+$/.test(text) && text.length >= 2) {
        return cleanBarcodeTitle(text);
    }

    return null;
}

// =========================================================================
// Schicht 1 & 2 & 3: Web & PWA Kamera- / Foto-Scanner (iOS, macOS, Windows, Linux, Browser)
// =========================================================================

async function ensureZxingWasmReady() {
    if (!zxingLoadPromise) {
        zxingLoadPromise = (async () => {
            const vendorBase = getVendorBaseUrl();
            const scriptUrl = new URL('zxing-reader.js', vendorBase).href;
            const wasmUrl = new URL('zxing_reader.wasm', vendorBase).href;

            if (!window.ZXingWASM) {
                await new Promise((resolve, reject) => {
                    const existing = document.querySelector('script[data-zxing-vendor="1"]');
                    if (existing) {
                        if (window.ZXingWASM) {
                            resolve();
                            return;
                        }
                        existing.addEventListener('load', () => resolve(), { once: true });
                        existing.addEventListener('error', () => reject(new Error('ZXing script load failed')), { once: true });
                        return;
                    }
                    const script = document.createElement('script');
                    script.src = scriptUrl;
                    script.async = true;
                    script.setAttribute('data-zxing-vendor', '1');
                    script.onload = () => resolve();
                    script.onerror = () => reject(new Error('ZXing script load failed'));
                    document.head.appendChild(script);
                });
            }

            if (!window.ZXingWASM || typeof window.ZXingWASM.readBarcodesFromImageData !== 'function') {
                throw new Error('ZXingWASM API unavailable');
            }

            if (!zxingOverridesObj) {
                zxingOverridesObj = {
                    locateFile: (file) => (String(file || '').endsWith('.wasm') ? wasmUrl : (vendorBase + String(file || '')))
                };
            }

            if (typeof window.ZXingWASM.prepareZXingModule === 'function') {
                await window.ZXingWASM.prepareZXingModule({
                    overrides: zxingOverridesObj,
                    equalityFn: Object.is,
                    fireImmediately: true
                });
            } else if (typeof window.ZXingWASM.setZXingModuleOverrides === 'function') {
                window.ZXingWASM.setZXingModuleOverrides(zxingOverridesObj);
            }

            return window.ZXingWASM;
        })().catch((err) => {
            zxingLoadPromise = null;
            throw err;
        });
    }
    return zxingLoadPromise;
}

async function createNativeBarcodeDetector() {
    if (typeof window.BarcodeDetector !== 'function') return null;
    try {
        let formatsToUse = WANTED_NATIVE_FORMATS;
        if (typeof window.BarcodeDetector.getSupportedFormats === 'function') {
            const supported = await window.BarcodeDetector.getSupportedFormats();
            if (!Array.isArray(supported) || supported.length === 0) {
                return null;
            }
            const hasRetailOrQr = supported.includes('ean_13') || supported.includes('ean_8') || supported.includes('upc_a') || supported.includes('qr_code');
            if (!hasRetailOrQr) {
                return null;
            }
            formatsToUse = WANTED_NATIVE_FORMATS.filter((f) => supported.includes(f));
        }
        return new window.BarcodeDetector({ formats: formatsToUse });
    } catch (e) {
        return null;
    }
}

async function ensureWebScannerEngine() {
    if (activeDetectorEngine) return activeDetectorEngine;

    const nativeDetector = await createNativeBarcodeDetector();
    if (nativeDetector) {
        activeDetectorEngine = { kind: 'native', detector: nativeDetector };
        return activeDetectorEngine;
    }

    try {
        await ensureZxingWasmReady();
        activeDetectorEngine = { kind: 'zxing' };
        return activeDetectorEngine;
    } catch (err) {
        console.warn('ZXing WASM init failed:', err);
        return null;
    }
}

function setWebScannerUiState({
    statusText = '',
    statusTone = '',
    engineText = '',
    showVideo = true,
    placeholderText = '',
    showRetry = false
} = {}) {
    const stage = document.getElementById('web-scanner-stage');
    const engineEl = document.getElementById('web-scanner-engine');
    const statusEl = document.getElementById('web-scanner-status');
    const placeholderEl = document.getElementById('web-scanner-placeholder');
    const placeholderTextEl = document.getElementById('web-scanner-placeholder-text');
    const retryBtn = document.getElementById('web-scanner-retry-btn');

    if (stage) {
        stage.classList.toggle('is-idle', !showVideo);
        if (!showVideo) stage.classList.remove('is-detected');
    }
    if (placeholderEl) {
        placeholderEl.hidden = !!showVideo;
    }
    if (placeholderTextEl && placeholderText) {
        placeholderTextEl.textContent = placeholderText;
    }
    if (engineEl && engineText) {
        engineEl.textContent = engineText;
    }
    if (statusEl) {
        statusEl.textContent = statusText || '';
        statusEl.classList.remove('is-error', 'is-success');
        if (statusTone === 'error') statusEl.classList.add('is-error');
        if (statusTone === 'success') statusEl.classList.add('is-success');
    }
    if (retryBtn) {
        retryBtn.hidden = !showRetry;
    }
}

function stopWebCameraStream() {
    webScannerOpenToken++;
    if (activeScanRafId) {
        cancelAnimationFrame(activeScanRafId);
        activeScanRafId = 0;
    }
    if (activeScanTimerId) {
        clearTimeout(activeScanTimerId);
        activeScanTimerId = 0;
    }
    if (consecutiveResumeTimerId) {
        clearTimeout(consecutiveResumeTimerId);
        consecutiveResumeTimerId = 0;
    }
    webScannerIsDecodingFrame = false;

    const video = document.getElementById('web-scanner-video');
    if (video) {
        try { video.pause(); } catch (e) {}
        video.srcObject = null;
    }

    if (activeCameraStream) {
        try {
            activeCameraStream.getTracks().forEach((track) => {
                try { track.stop(); } catch (e) {}
            });
        } catch (e) {}
        activeCameraStream = null;
    }
}

async function populateWebCameraList(preferredDeviceId) {
    const wrap = document.getElementById('web-scanner-camera-wrap');
    const select = document.getElementById('web-scanner-camera-select');
    if (!wrap || !select || !navigator.mediaDevices || typeof navigator.mediaDevices.enumerateDevices !== 'function') {
        if (wrap) wrap.hidden = true;
        return;
    }

    try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const cameras = devices.filter((d) => d.kind === 'videoinput');
        if (cameras.length <= 1) {
            wrap.hidden = true;
            select.innerHTML = '';
            return;
        }

        const scoreLabel = (lbl) => {
            const l = String(lbl || '').toLowerCase();
            if (/back|rear|environment|rück|rueck|main|haupt/.test(l)) return 0;
            if (/usb|external|extern|logitech|webcam/.test(l)) return 1;
            if (/front|user|facetime/.test(l)) return 2;
            return 1;
        };

        const sorted = [...cameras].sort((a, b) => scoreLabel(a.label) - scoreLabel(b.label));
        select.innerHTML = '';
        sorted.forEach((cam, idx) => {
            const opt = document.createElement('option');
            opt.value = cam.deviceId;
            opt.textContent = cam.label && cam.label.trim()
                ? cam.label.trim()
                : scannerTr('scanner_camera_fallback_name', `Kamera ${idx + 1}`, { num: idx + 1 });
            if (preferredDeviceId && cam.deviceId === preferredDeviceId) {
                opt.selected = true;
            }
            select.appendChild(opt);
        });
        wrap.hidden = false;
    } catch (e) {
        wrap.hidden = true;
    }
}

async function decodeVideoOrCanvasWithZxing(source, maxDim = 960, options = {}) {
    const zx = await ensureZxingWasmReady();
    const w = source.videoWidth || source.naturalWidth || source.width || 0;
    const h = source.videoHeight || source.naturalHeight || source.height || 0;
    if (!w || !h) return null;

    const scale = Math.min(1, maxDim / Math.max(w, h));
    const dw = Math.max(1, Math.round(w * scale));
    const dh = Math.max(1, Math.round(h * scale));

    const canvas = document.createElement('canvas');
    canvas.width = dw;
    canvas.height = dh;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    ctx.drawImage(source, 0, 0, dw, dh);
    const imgData = ctx.getImageData(0, 0, dw, dh);
    const results = await zx.readBarcodesFromImageData(imgData, {
        formats: WANTED_ZXING_FORMATS,
        tryHarder: options.tryHarder !== false,
        tryRotate: options.tryRotate !== false,
        tryInvert: options.tryInvert !== false,
        tryDownscale: options.tryDownscale !== false,
        maxNumberOfSymbols: 2
    });

    if (Array.isArray(results) && results.length > 0) {
        const hit = results.find((r) => r && r.isValid !== false && String(r.text || '').trim()) || results[0];
        if (hit && String(hit.text || '').trim()) {
            return {
                code: String(hit.text).trim(),
                format: normalizeBarcodeFormatName(hit.format)
            };
        }
    }
    return null;
}

async function decodeWithNativeDetector(detector, source) {
    if (!detector || !source) return null;
    try {
        const hits = await detector.detect(source);
        if (Array.isArray(hits) && hits.length > 0) {
            const hit = hits.find((item) => item && String(item.rawValue || '').trim()) || hits[0];
            if (hit && String(hit.rawValue || '').trim()) {
                return {
                    code: String(hit.rawValue).trim(),
                    format: normalizeBarcodeFormatName(hit.format)
                };
            }
        }
    } catch (e) {}
    return null;
}

function handleConsecutiveHit(hit) {
    if (!hit || !hit.code) return;
    const rawCode = String(hit.code).trim();
    const normKey = rawCode.toLowerCase();
    const now = Date.now();
    const lastSeen = consecutiveLastSeenMap.get(normKey) || 0;
    if (now - lastSeen < CONSECUTIVE_DUPLICATE_COOLDOWN_MS) {
        setWebScannerUiState({
            statusText: scannerTr('scanner_status_duplicate_cooldown', `Code ${rawCode} wurde gerade erst erfasst (Doppel-Scan übersprungen).`, { code: rawCode }),
            showVideo: Boolean(activeCameraStream),
            showRetry: false
        });
        return;
    }
    consecutiveLastSeenMap.set(normKey, now);

    const statusInfo = lookupLocalStatusForCode(rawCode, '');
    const entry = {
        code: rawCode,
        format: hit.format || 'Barcode',
        label: statusInfo.label,
        status: statusInfo.status,
        timestamp: now
    };
    consecutiveScanItems.push(entry);
    batchScanSessionCount = consecutiveScanItems.length;

    const stage = document.getElementById('web-scanner-stage');
    if (stage) {
        stage.classList.add('is-detected');
        setTimeout(() => stage.classList.remove('is-detected'), 450);
    }
    try {
        if (navigator.vibrate) navigator.vibrate(40);
    } catch (e) {}

    renderConsecutiveSessionUI();
    updateBatchModeUI();
    setWebScannerUiState({
        statusText: scannerTr('scanner_status_added_consecutive', `Erfasst: ${entry.label} (${consecutiveScanItems.length} in dieser Sitzung)`, {
            label: entry.label,
            count: consecutiveScanItems.length
        }),
        statusTone: 'success',
        showVideo: Boolean(activeCameraStream),
        showRetry: false
    });

    // Asynchron nach lokalem/online Filmtitel suchen, ohne den Stream zu stoppen
    if (entry.label === entry.code) {
        const digits = rawCode.replace(/\D/g, '');
        (async () => {
            let found = null;
            if (entry.format.toLowerCase().includes('qr') || /^https?:\/\//i.test(rawCode) || /^tt\d+/i.test(rawCode)) {
                found = await resolveQrOrTextContent(rawCode);
            }
            if (!found && digits.length >= 8) {
                found = await lookupBarcodeOnline(digits);
            }
            if (found) {
                entry.label = found;
                const updatedStatus = lookupLocalStatusForCode(rawCode, found);
                entry.status = updatedStatus.status;
                renderConsecutiveSessionUI();
            }
        })();
    }
}

function finishWebScannerWithHit(hit) {
    if (!hit || !hit.code) return;

    if (isBatchModeEnabled) {
        handleConsecutiveHit(hit);
        if (activeCameraStream) {
            const resumeToken = webScannerOpenToken;
            if (consecutiveResumeTimerId) clearTimeout(consecutiveResumeTimerId);
            consecutiveResumeTimerId = setTimeout(() => {
                consecutiveResumeTimerId = 0;
                if (resumeToken === webScannerOpenToken && activeCameraStream) {
                    scheduleNextVideoFrame(resumeToken);
                }
            }, 520);
        }
        return;
    }

    if (webScannerLockedResult) return;
    webScannerLockedResult = true;

    const stage = document.getElementById('web-scanner-stage');
    if (stage) stage.classList.add('is-detected');

    try {
        if (navigator.vibrate) navigator.vibrate(40);
    } catch (e) {}

    stopWebCameraStream();
    closeWebScannerDialog({ fromSuccess: true });
    openBarcodeDialog(hit.code, hit.format || 'Barcode');
}

function scheduleNextVideoFrame(token) {
    const dialog = document.getElementById('web-scanner-dialog');
    if (!dialog || !dialog.classList.contains('open')) return;
    if (token !== webScannerOpenToken || webScannerLockedResult || !activeCameraStream) return;

    const delayMs = activeDetectorEngine && activeDetectorEngine.kind === 'native' ? 120 : 190;
    activeScanTimerId = setTimeout(() => {
        activeScanRafId = requestAnimationFrame(() => processVideoFrame(token));
    }, delayMs);
}

async function processVideoFrame(token) {
    if (token !== webScannerOpenToken || webScannerLockedResult || !activeCameraStream) return;
    const video = document.getElementById('web-scanner-video');
    if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
        scheduleNextVideoFrame(token);
        return;
    }

    if (webScannerIsDecodingFrame) {
        scheduleNextVideoFrame(token);
        return;
    }

    webScannerIsDecodingFrame = true;
    try {
        let hit = null;
        if (activeDetectorEngine && activeDetectorEngine.kind === 'native') {
            hit = await decodeWithNativeDetector(activeDetectorEngine.detector, video);
        } else if (activeDetectorEngine && activeDetectorEngine.kind === 'zxing') {
            hit = await decodeVideoOrCanvasWithZxing(video, 960, { tryHarder: true, tryRotate: true, tryInvert: true });
        }

        if (hit && hit.code && token === webScannerOpenToken && !webScannerLockedResult) {
            finishWebScannerWithHit(hit);
            return;
        }
    } catch (e) {
        // Ignoriere transiente Frame-Lesefehler waehrend Stream aktiv ist
    } finally {
        webScannerIsDecodingFrame = false;
    }

    scheduleNextVideoFrame(token);
}

function classifyCameraError(err) {
    const name = String((err && err.name) || '');
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
        return {
            status: scannerTr('scanner_status_permission_denied', 'Kamerazugriff verweigert. Bitte erlaube die Kamera in den Browser-/System-Einstellungen oder nutze den Foto-Upload.'),
            showRetry: true
        };
    }
    if (name === 'OverconstrainedError' || name === 'ConstraintNotSatisfiedError') {
        return {
            status: scannerTr('scanner_status_overconstrained', 'Die gewählte Kamera erfüllt die Anforderungen nicht. Nutze Foto-Upload oder manuelle Eingabe.'),
            showRetry: true
        };
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        return {
            status: scannerTr('scanner_status_no_camera', 'Keine Kamera gefunden oder in diesem Browser nicht verfügbar. Nutze Foto / Bild wählen oder manuelle Eingabe.'),
            showRetry: true
        };
    }
    if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') {
        return {
            status: scannerTr('scanner_status_camera_busy', 'Kamera wird bereits von einer anderen App verwendet oder konnte nicht gestartet werden.'),
            showRetry: true
        };
    }
    return {
        status: scannerTr('scanner_status_no_camera', 'Keine Kamera gefunden oder in diesem Browser nicht verfügbar. Nutze Foto / Bild wählen oder manuelle Eingabe.'),
        showRetry: true
    };
}

async function startWebCameraStream(preferredDeviceId, { forceCapabilityCheck = false } = {}) {
    stopWebCameraStream();
    const token = webScannerOpenToken;

    if (!isBarcodeScannerEnabledInSettings()) {
        const msg = scannerTr('scanner_status_disabled', 'Barcode- & QR-Scanner ist in den Einstellungen deaktiviert.');
        applyCameraFallbackVisibility(true, msg, false);
        setWebScannerUiState({
            statusText: msg,
            statusTone: 'error',
            engineText: scannerTr('scanner_engine_photo', 'Foto-Scan'),
            showVideo: false,
            placeholderText: msg,
            showRetry: false
        });
        return;
    }

    const cap = await checkCameraCapability({ force: forceCapabilityCheck });
    if (token !== webScannerOpenToken) return;

    if (!cap.available) {
        applyCameraFallbackVisibility(true, cap.message, cap.retryable);
        setWebScannerUiState({
            statusText: cap.message,
            statusTone: 'error',
            engineText: scannerTr('scanner_engine_photo', 'Foto-Scan'),
            showVideo: false,
            placeholderText: cap.message,
            showRetry: cap.retryable
        });
        return;
    }

    applyCameraFallbackVisibility(false, '', false);

    setWebScannerUiState({
        statusText: scannerTr('scanner_status_starting', 'Starte Kamera…'),
        engineText: scannerTr('scanner_engine_starting', 'Starte…'),
        showVideo: true,
        showRetry: false
    });

    // Engine parallel zur Kamera-Berechtigung initialisieren
    const enginePromise = ensureWebScannerEngine();

    let stream = null;
    const targetId = preferredDeviceId || lastSelectedCameraId;
    const attempts = [];
    if (targetId) {
        attempts.push({ audio: false, video: { deviceId: { exact: targetId }, width: { ideal: 1280 }, height: { ideal: 720 } } });
    }
    attempts.push({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
    attempts.push({ audio: false, video: { facingMode: 'environment' } });
    attempts.push({ audio: false, video: true });

    let lastErr = null;
    for (const constraints of attempts) {
        try {
            stream = await navigator.mediaDevices.getUserMedia(constraints);
            if (stream) break;
        } catch (err) {
            lastErr = err;
            const errName = String((err && err.name) || '');
            if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError' || errName === 'SecurityError') {
                break;
            }
        }
    }

    if (token !== webScannerOpenToken) {
        if (stream) {
            try { stream.getTracks().forEach((t) => t.stop()); } catch (e) {}
        }
        return;
    }

    if (!stream) {
        const info = classifyCameraError(lastErr);
        cachedCameraCapability = {
            available: false,
            reason: String((lastErr && lastErr.name) || 'error'),
            message: info.status,
            retryable: info.showRetry,
            deviceCount: 0,
            checkedAt: Date.now()
        };
        applyCameraFallbackVisibility(true, info.status, info.showRetry);
        setWebScannerUiState({
            statusText: info.status,
            statusTone: 'error',
            engineText: scannerTr('scanner_engine_photo', 'Foto-Scan'),
            showVideo: false,
            placeholderText: info.status,
            showRetry: info.showRetry
        });
        return;
    }

    const engine = await enginePromise;
    if (token !== webScannerOpenToken) {
        try { stream.getTracks().forEach((t) => t.stop()); } catch (e) {}
        return;
    }

    if (!engine) {
        try { stream.getTracks().forEach((t) => t.stop()); } catch (e) {}
        const msg = scannerTr('scanner_status_no_decoder', 'Weder BarcodeDetector noch offline ZXing-Scanner konnten geladen werden. Bitte Code manuell eingeben.');
        setWebScannerUiState({
            statusText: msg,
            statusTone: 'error',
            engineText: scannerTr('scanner_engine_photo', 'Foto-Scan'),
            showVideo: false,
            placeholderText: msg,
            showRetry: false
        });
        return;
    }

    activeCameraStream = stream;
    const track = stream.getVideoTracks()[0];
    const activeDevId = track && typeof track.getSettings === 'function' ? (track.getSettings().deviceId || '') : '';
    if (activeDevId) lastSelectedCameraId = activeDevId;

    const video = document.getElementById('web-scanner-video');
    if (video) {
        video.setAttribute('playsinline', '');
        video.setAttribute('webkit-playsinline', 'true');
        video.muted = true;
        video.srcObject = stream;
        try {
            await video.play();
        } catch (e) {}
    }

    await populateWebCameraList(activeDevId);

    const engineLabel = engine.kind === 'native'
        ? scannerTr('scanner_engine_native', 'BarcodeDetector')
        : scannerTr('scanner_engine_zxing', 'ZXing Offline WASM');

    setWebScannerUiState({
        statusText: scannerTr('scanner_status_scanning', 'Halte den DVD-/Blu-ray-Barcode oder QR-Code ruhig in den Rahmen.'),
        engineText: engineLabel,
        showVideo: true,
        showRetry: false
    });

    scheduleNextVideoFrame(token);
}

function bindWebScannerLifecycleListeners() {
    if (webScannerResizeOrDeviceListenerBound) return;
    webScannerResizeOrDeviceListenerBound = true;

    window.addEventListener('pagehide', () => {
        stopWebCameraStream();
    });

    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            stopWebCameraStream();
        }
    });

    if (navigator.mediaDevices && typeof navigator.mediaDevices.addEventListener === 'function') {
        navigator.mediaDevices.addEventListener('devicechange', async () => {
            if (!isBarcodeScannerEnabledInSettings()) return;
            const cap = await checkCameraCapability({ force: true });
            const dlg = document.getElementById('web-scanner-dialog');
            if (dlg && dlg.classList.contains('open')) {
                if (cap.available && activeCameraStream) {
                    populateWebCameraList(lastSelectedCameraId);
                } else if (cap.available && !activeCameraStream) {
                    applyCameraFallbackVisibility(false, '', false);
                    startWebCameraStream(lastSelectedCameraId, { forceCapabilityCheck: false });
                } else {
                    stopWebCameraStream();
                    applyCameraFallbackVisibility(true, cap.message, cap.retryable);
                    setWebScannerUiState({
                        statusText: cap.message,
                        statusTone: 'error',
                        engineText: scannerTr('scanner_engine_photo', 'Foto-Scan'),
                        showVideo: false,
                        placeholderText: cap.message,
                        showRetry: cap.retryable
                    });
                }
            }
        });
    }
}

function openWebScannerDialog() {
    if (!isBarcodeScannerEnabledInSettings()) {
        if (typeof showToast === 'function') {
            showToast(scannerTr('scanner_status_disabled', 'Barcode- & QR-Scanner ist in den Einstellungen deaktiviert.'));
        }
        return;
    }
    bindWebScannerLifecycleListeners();
    isBatchModeEnabled = loadBatchModePref();
    webScannerOpenToken++;
    webScannerLockedResult = false;
    renderConsecutiveSessionUI();

    const dialog = document.getElementById('web-scanner-dialog');
    const batchHint = document.getElementById('web-scanner-batch-hint');
    if (batchHint) {
        if (isBatchModeEnabled) {
            batchHint.hidden = false;
            batchHint.textContent = scannerTr('scanner_batch_status', `Stapel-Scan aktiv (${batchScanSessionCount} erfasst)`, { count: batchScanSessionCount });
        } else {
            batchHint.hidden = true;
            batchHint.textContent = '';
        }
    }

    if (dialog && typeof dialog.showModal !== 'function' && typeof initModalOverlays === 'function') {
        initModalOverlays();
    }
    if (dialog && typeof dialog.showModal === 'function') {
        dialog.showModal();
    } else if (dialog) {
        dialog.classList.add('open');
        dialog.setAttribute('aria-hidden', 'false');
    }

    startWebCameraStream(lastSelectedCameraId);
}

function closeWebScannerDialog(options = {}) {
    webScannerOpenToken++;
    stopWebCameraStream();

    const dialog = document.getElementById('web-scanner-dialog');
    if (dialog && typeof dialog.close === 'function') {
        dialog.close();
    } else if (dialog) {
        dialog.classList.remove('open');
        dialog.setAttribute('aria-hidden', 'true');
    }

    if (!options.fromSuccess && !options.toManual && isBatchModeEnabled && batchScanSessionCount > 0) {
        if (typeof showToast === 'function') {
            showToast(`Stapel-Scan beendet: ${batchScanSessionCount} Filme erfasst.`);
        }
        batchScanSessionCount = 0;
        updateBatchModeUI();
    }
}

function switchWebScannerCamera(deviceId) {
    lastSelectedCameraId = String(deviceId || '');
    startWebCameraStream(lastSelectedCameraId);
}

function retryWebScannerCamera() {
    cachedCameraCapability = null;
    startWebCameraStream(lastSelectedCameraId, { forceCapabilityCheck: true });
}

function switchWebScannerToManual() {
    closeWebScannerDialog({ toManual: true });
    openBarcodeDialog('', 'Barcode / QR-Code');
}

async function loadImageSourceFromFile(file) {
    if (typeof createImageBitmap === 'function') {
        try {
            const bitmap = await createImageBitmap(file);
            return {
                source: bitmap,
                width: bitmap.width,
                height: bitmap.height,
                cleanup: () => { try { bitmap.close(); } catch (e) {} }
            };
        } catch (e) {}
    }

    return await new Promise((resolve, reject) => {
        const objectUrl = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            resolve({
                source: img,
                width: img.naturalWidth || img.width,
                height: img.naturalHeight || img.height,
                cleanup: () => URL.revokeObjectURL(objectUrl)
            });
        };
        img.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            reject(new Error('Image decode error'));
        };
        img.src = objectUrl;
    });
}

async function decodeStaticImageFile(file) {
    const loaded = await loadImageSourceFromFile(file);
    try {
        // 1. Browser-natives BarcodeDetector zuerst testen
        const nativeDetector = await createNativeBarcodeDetector();
        if (nativeDetector) {
            const nativeHit = await decodeWithNativeDetector(nativeDetector, loaded.source);
            if (nativeHit && nativeHit.code) return nativeHit;
        }

        // 2. Offline ZXing WASM mit mehreren Skalierungen & tryHarder/tryRotate/tryInvert testen
        const sizes = [1600, 960];
        for (const maxDim of sizes) {
            const hit = await decodeVideoOrCanvasWithZxing(loaded.source, maxDim, {
                tryHarder: true,
                tryRotate: true,
                tryInvert: true,
                tryDownscale: true
            });
            if (hit && hit.code) return hit;
        }
        return null;
    } finally {
        loaded.cleanup();
    }
}

async function handleWebScannerFile(event) {
    const input = event && event.target;
    const file = input && input.files && input.files[0];
    if (input) input.value = '';
    if (!file) return;

    setWebScannerUiState({
        statusText: scannerTr('scanner_status_photo_decoding', 'Prüfe Bild auf Barcode oder QR-Code…'),
        engineText: scannerTr('scanner_engine_photo', 'Foto-Scan'),
        showVideo: Boolean(activeCameraStream),
        showRetry: !activeCameraStream
    });

    try {
        const hit = await decodeStaticImageFile(file);
        if (hit && hit.code) {
            finishWebScannerWithHit(hit);
            return;
        }
        setWebScannerUiState({
            statusText: scannerTr('scanner_status_photo_none', 'Kein Barcode oder QR-Code im Bild erkannt. Bitte näher, schärfer oder bei besserem Licht fotografieren.'),
            statusTone: 'error',
            engineText: scannerTr('scanner_engine_photo', 'Foto-Scan'),
            showVideo: Boolean(activeCameraStream),
            showRetry: !activeCameraStream
        });
    } catch (err) {
        console.warn('Photo barcode scan failed:', err);
        setWebScannerUiState({
            statusText: scannerTr('scanner_status_photo_error', 'Bild konnte nicht gelesen werden.'),
            statusTone: 'error',
            engineText: scannerTr('scanner_engine_photo', 'Foto-Scan'),
            showVideo: Boolean(activeCameraStream),
            showRetry: !activeCameraStream
        });
    }
}

// =========================================================================
// Gemeinsamer Einstieg & Ergebnis-Dialog (Android ML Kit + Web/PWA Scanner)
// =========================================================================

function isBarcodeScannerAvailable() {
    return !!(window.AndroidBarcodeBridge && typeof window.AndroidBarcodeBridge.scanBarcode === 'function');
}

function startBarcodeScan() {
    if (!isBarcodeScannerEnabledInSettings()) {
        if (typeof showToast === 'function') {
            showToast(scannerTr('scanner_status_disabled', 'Barcode- & QR-Scanner ist in den Einstellungen deaktiviert.'));
        }
        return;
    }
    if (typeof guardWriteAction === 'function' && !guardWriteAction()) return;

    if (isBarcodeScannerAvailable()) {
        try {
            window.AndroidBarcodeBridge.scanBarcode();
            return;
        } catch (e) {
            console.error('Barcode scanner start error:', e);
        }
    }

    // Web & PWA auf iOS, macOS, Windows, Linux & Android Browsern:
    // Mehrschichtigen Kamera- / Offline-ZXing- / Foto-Scanner oeffnen
    const webModal = document.getElementById('web-scanner-dialog');
    if (webModal) {
        openWebScannerDialog();
        return;
    }

    // Letzter Fallback falls Dialog nicht im DOM ist
    openBarcodeDialog('', 'Barcode / QR-Code');
}

function openBarcodeDialog(code, formatName) {
    const raw = String(code || '').trim();
    const fmt = String(formatName || 'Barcode').trim();
    const digitsOnly = raw.replace(/\D/g, '');
    const lookupKey = digitsOnly.length >= 8 ? digitsOnly : raw;

    currentBarcodeContext = {
        raw: raw,
        format: fmt,
        lookupKey: lookupKey,
        digitsOnly: digitsOnly
    };

    isBatchModeEnabled = loadBatchModePref();

    const dialog = document.getElementById('barcode-dialog');
    const formatEl = document.getElementById('barcode-result-format');
    const codeEl = document.getElementById('barcode-result-code');
    const statusEl = document.getElementById('barcode-result-status');
    const inputEl = document.getElementById('barcode-title-input');
    const copyBtn = document.getElementById('barcode-btn-copy');

    if (formatEl) formatEl.textContent = fmt || 'Barcode';
    if (codeEl) codeEl.textContent = raw || '(Kein Code eingegeben)';
    if (copyBtn) copyBtn.style.display = raw ? 'inline-flex' : 'none';

    updateBatchModeUI();

    // Pruefen, ob der Code bereits im lokalen Speicher gemappt ist
    const map = loadEanMap();
    const cachedTitle = (lookupKey && map[lookupKey]) || (digitsOnly && map[digitsOnly]) || (raw && map[raw]) || '';

    if (inputEl) {
        inputEl.value = cachedTitle || '';
        setTimeout(() => {
            inputEl.focus();
            if (inputEl.value) inputEl.select();
        }, 80);
    }

    if (cachedTitle) {
        if (statusEl) {
            statusEl.textContent = '✓ Aus deinem lokalen Barcode-Speicher gefunden.';
            statusEl.style.color = 'var(--success, #10b981)';
        }
    } else if (raw) {
        if (statusEl) {
            statusEl.textContent = 'Suche Filmtitel online...';
            statusEl.style.color = 'var(--text-muted)';
        }
        (async () => {
            let foundTitle = null;

            if (fmt.toLowerCase().includes('qr') || raw.startsWith('http') || raw.startsWith('tt')) {
                foundTitle = await resolveQrOrTextContent(raw);
            }

            if (!foundTitle && digitsOnly.length >= 8) {
                foundTitle = await lookupBarcodeOnline(digitsOnly);
            }

            if (currentBarcodeContext && currentBarcodeContext.raw === raw) {
                if (foundTitle) {
                    if (inputEl && !inputEl.value.trim()) {
                        inputEl.value = foundTitle;
                        inputEl.select();
                    }
                    if (statusEl) {
                        statusEl.textContent = '✓ Filmtitel online gefunden.';
                        statusEl.style.color = 'var(--success, #10b981)';
                    }
                } else {
                    if (statusEl) {
                        statusEl.textContent = 'Kein Treffer in freien Datenbanken. Klicke auf „In Google suchen“, um den Titel sofort zu finden.';
                        statusEl.style.color = 'var(--text-muted)';
                    }
                }
            }
        })();
    } else {
        if (statusEl) {
            statusEl.textContent = 'Gib einen Barcode, EAN oder Filmtitel ein:';
            statusEl.style.color = 'var(--text-muted)';
        }
    }

    if (dialog && typeof dialog.showModal === 'function') {
        dialog.showModal();
    } else if (dialog) {
        dialog.classList.add('open');
    }
}

function closeBarcodeDialog() {
    const dialog = document.getElementById('barcode-dialog');
    if (dialog && typeof dialog.close === 'function') {
        dialog.close();
    } else if (dialog) {
        dialog.classList.remove('open');
    }

    if (batchScanSessionCount > 0) {
        if (typeof showToast === 'function') {
            showToast(`Stapel-Scan beendet: ${batchScanSessionCount} Filme erfasst.`);
        }
        batchScanSessionCount = 0;
    }

    currentBarcodeContext = null;
    updateBatchModeUI();
}

function searchBarcodeOnGoogle() {
    const code = (currentBarcodeContext && currentBarcodeContext.raw) || '';
    const query = code || (document.getElementById('barcode-title-input')?.value || '').trim();
    if (!query) {
        if (typeof showToast === 'function') showToast('Kein Barcode zum Suchen vorhanden.');
        return;
    }
    if (window.AndroidBarcodeBridge && typeof window.AndroidBarcodeBridge.openWebSearch === 'function') {
        window.AndroidBarcodeBridge.openWebSearch(query);
    } else {
        window.open(`https://www.google.com/search?q=${encodeURIComponent(query)}`, '_blank', 'noopener');
    }
}

function searchBarcodeOnAmazon() {
    const code = (currentBarcodeContext && currentBarcodeContext.raw) || '';
    const query = code || (document.getElementById('barcode-title-input')?.value || '').trim();
    if (!query) {
        if (typeof showToast === 'function') showToast('Kein Barcode zum Suchen vorhanden.');
        return;
    }
    window.open(`https://www.amazon.de/s?k=${encodeURIComponent(query)}`, '_blank', 'noopener');
}

function copyBarcodeResultCode() {
    const code = (currentBarcodeContext && currentBarcodeContext.raw) || '';
    if (!code) return;

    if (window.AndroidBarcodeBridge && typeof window.AndroidBarcodeBridge.copyToClipboard === 'function') {
        window.AndroidBarcodeBridge.copyToClipboard(code);
        return;
    }

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(code).then(() => {
            if (typeof showToast === 'function') showToast('Code in Zwischenablage kopiert.');
        }).catch(() => {});
    }
}

async function pasteBarcodeTitle() {
    const input = document.getElementById('barcode-title-input');
    if (!input) return;

    try {
        if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
            const clipText = await navigator.clipboard.readText();
            if (clipText && clipText.trim()) {
                input.value = cleanBarcodeTitle(clipText.trim());
                input.focus();
                if (typeof showToast === 'function') showToast('Aus Zwischenablage eingefügt.');
                return;
            }
        }
    } catch (e) {}

    input.focus();
    if (typeof showToast === 'function') showToast('Feld angetippt – bitte Text einfügen.');
}

async function confirmBarcodeMovie() {
    if (typeof guardWriteAction === 'function' && !guardWriteAction()) return;

    const input = document.getElementById('barcode-title-input');
    const finalTitle = String(input ? input.value : '').trim();

    if (!finalTitle) {
        if (typeof showToast === 'function') showToast('Bitte gib einen Filmtitel ein.');
        if (input) input.focus();
        return;
    }

    const scannedRaw = currentBarcodeContext ? currentBarcodeContext.raw : '';
    const scannedDigits = currentBarcodeContext ? currentBarcodeContext.digitsOnly : '';

    if (scannedRaw) {
        saveEanMapping(scannedRaw, finalTitle);
    }
    if (scannedDigits) {
        saveEanMapping(scannedDigits, finalTitle);
    }

    const dialog = document.getElementById('barcode-dialog');
    if (dialog && typeof dialog.close === 'function') {
        dialog.close();
    } else if (dialog) {
        dialog.classList.remove('open');
    }
    currentBarcodeContext = null;

    const titlesArea = document.getElementById('titles-input');
    if (titlesArea) {
        const existing = titlesArea.value.trim();
        titlesArea.value = existing ? `${existing}\n${finalTitle}` : finalTitle;
    }

    if (typeof addMovies === 'function') {
        await addMovies();
    } else {
        if (typeof showToast === 'function') showToast(`„${finalTitle}“ eingetragen.`);
    }

    if (scannedRaw && typeof movies !== 'undefined' && Array.isArray(movies) && movies.length > 0) {
        const latest = movies[movies.length - 1];
        if (latest && !latest.barcode) {
            latest.barcode = scannedRaw;
            if (typeof saveMovies === 'function') saveMovies(movies);
        }
    }

    if (isBatchModeEnabled) {
        batchScanSessionCount++;
        updateBatchModeUI();
        if (typeof showToast === 'function') {
            showToast(`„${finalTitle}“ gespeichert (${batchScanSessionCount} im Stapel). Öffne nächsten Scan...`);
        }
        setTimeout(() => {
            startBarcodeScan();
        }, 380);
    } else {
        batchScanSessionCount = 0;
        updateBatchModeUI();
    }
}

// Android Bridge Callbacks
window.onBarcodeScanResult = function (code, formatName) {
    const raw = String(code || '').trim();
    if (!raw) {
        if (typeof showToast === 'function') showToast('Kein lesbarer Barcode erkannt.');
        return;
    }
    openBarcodeDialog(raw, formatName || 'Barcode');
};

window.onBarcodeScanCancelled = function () {
    if (isBatchModeEnabled && batchScanSessionCount > 0) {
        if (typeof showToast === 'function') {
            showToast(`Stapel-Scan pausiert (${batchScanSessionCount} Filme erfasst).`);
        }
    }
};

window.onBarcodeScanError = function (message) {
    if (typeof showToast === 'function') {
        showToast(message || 'Barcode konnte nicht gescannt werden.');
    }
};

function mountBarcodeScanButton() {
    const existingBtn = document.getElementById('btn-scan-barcode');
    if (existingBtn) {
        existingBtn.onclick = startBarcodeScan;
        if (typeof applyRolePermissionsUI === 'function') applyRolePermissionsUI();
        return;
    }

    const addBtn = document.getElementById('btn-add-movies');
    if (!addBtn || !addBtn.parentNode) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'btn-scan-barcode';
    btn.className = 'btn btn-secondary btn-large';
    btn.textContent = '📷 Barcode & QR scannen';
    btn.title = 'DVD-, Blu-ray- oder QR-Code scannen (kein KI-/Cloud-Upload)';
    btn.onclick = startBarcodeScan;

    addBtn.parentNode.insertBefore(btn, addBtn.nextSibling);
    if (typeof applyRolePermissionsUI === 'function') applyRolePermissionsUI();
}

// Global fuer andere Module verfuegbar machen
window.loadEanMap = loadEanMap;
window.saveEanMapping = saveEanMapping;
window.exportEanMap = exportEanMap;
window.importEanMap = importEanMap;
window.toggleBarcodeBatchMode = toggleBarcodeBatchMode;
window.startBarcodeScan = startBarcodeScan;
window.openBarcodeDialog = openBarcodeDialog;
window.closeBarcodeDialog = closeBarcodeDialog;
window.openWebScannerDialog = openWebScannerDialog;
window.closeWebScannerDialog = closeWebScannerDialog;
window.stopWebCameraStream = stopWebCameraStream;
window.switchWebScannerCamera = switchWebScannerCamera;
window.retryWebScannerCamera = retryWebScannerCamera;
window.switchWebScannerToManual = switchWebScannerToManual;
window.handleWebScannerFile = handleWebScannerFile;
window.applyBarcodeScannerSettingUI = applyBarcodeScannerSettingUI;
window.syncConsecutiveScanSettingUI = syncConsecutiveScanSettingUI;
window.toggleBarcodeConsecutiveMode = toggleBarcodeConsecutiveMode;
window.undoLastConsecutiveScan = undoLastConsecutiveScan;
window.finishConsecutiveScanSession = finishConsecutiveScanSession;
window.submitWebScannerManualInput = submitWebScannerManualInput;
window.checkCameraCapability = checkCameraCapability;
window.searchBarcodeOnGoogle = searchBarcodeOnGoogle;
window.searchBarcodeOnAmazon = searchBarcodeOnAmazon;
window.copyBarcodeResultCode = copyBarcodeResultCode;
window.pasteBarcodeTitle = pasteBarcodeTitle;
window.confirmBarcodeMovie = confirmBarcodeMovie;

document.addEventListener('DOMContentLoaded', () => {
    isBatchModeEnabled = loadBatchModePref();
    mountBarcodeScanButton();
    applyBarcodeScannerSettingUI();

    const titleInput = document.getElementById('barcode-title-input');
    if (titleInput) {
        titleInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                confirmBarcodeMovie();
            }
        });
    }
});
