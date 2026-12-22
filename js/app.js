// Filmsammlung - Hauptanwendung (de-CH, konsolidierte Triggerwarnungen, Filmreihen)

let movies = [];
let filteredMovies = [];
let activeFskFilters = new Set(['']);
let currentSort = { key: 'title', dir: 1 };
let editingMovieIndex = -1;
let excludedTriggers = new Set();
let editDtddDraft = null;
let selectedMovies = new Set();
let currentRandomMovie = null;
let currentDescriptionMovie = null;
let descriptionDialogRequestSeq = 0;

document.addEventListener('DOMContentLoaded', () => {
    loadSettings();
    movies = loadMovies();
    populateGenreFilter();
    populateShelfFilter();
    populateBulkShelfSelect();
    renderShelfCategories();
    applyFilters();

    ensureCollectionsLoaded();
    translateUntranslatedStoredTriggers();

    if (localStorage.getItem('filmsammlung_movie_list_collapsed') === '1') {
        toggleMovieList(true);
    }

    const editForm = document.getElementById('edit-form');
    if (editForm) editForm.addEventListener('submit', handleEditSubmit);
    const manualForm = document.getElementById('manual-entry-form');
    if (manualForm) manualForm.addEventListener('submit', handleManualEntrySubmit);
    if (typeof initSync === 'function') initSync();
    if (typeof consumeAndroidPendingTriggerResults === 'function') consumeAndroidPendingTriggerResults();
});

function renderSafePosterHtml(movie, imgClass, emptyClass) {
    const safeUrl = typeof sanitizeExternalUrl === 'function' ? sanitizeExternalUrl(movie && movie.posterUrl) : (movie && movie.posterUrl);
    if (!safeUrl) {
        return `<div class="${escapeHtml(emptyClass)}">🎬</div>`;
    }
    const clsAttr = imgClass ? ` class="${escapeHtml(imgClass)}"` : '';
    const escapedEmpty = escapeHtml(emptyClass);
    return `<img src="${escapeHtml(safeUrl)}" alt="${escapeHtml(movie && movie.title ? movie.title : '')}"${clsAttr} loading="lazy" onerror="this.outerHTML='<div class=&quot;${escapedEmpty}&quot;>🎬</div>'">`;
}

function renderEntryBadgesHtml(movie) {
    if (!movie) return '';
    const tr = (k, fb) => (typeof t === 'function' ? t(k, fb) : fb);
    const badges = [];
    const mType = typeof normalizeMediaType === 'function' ? normalizeMediaType(movie.mediaType) : 'movie';
    if (mType === 'tv') {
        badges.push(`<span class="entry-badge media-tv">📺 ${escapeHtml(tr('badge_tv', 'TV'))}</span>`);
    } else if (mType === 'other') {
        badges.push(`<span class="entry-badge media-other">🎞️ ${escapeHtml(tr('badge_other', 'Sonstiges'))}</span>`);
    }
    const hasTmdbId = movie.id != null && String(movie.id).trim() !== '';
    if (!hasTmdbId) {
        const label = movie.source === 'manual'
            ? tr('badge_manual', 'Manuell')
            : tr('badge_no_tmdb', 'Keine TMDB-ID');
        badges.push(`<span class="entry-badge manual-badge">✏️ ${escapeHtml(label)}</span>`);
    }
    const safePoster = typeof sanitizeExternalUrl === 'function' ? sanitizeExternalUrl(movie.posterUrl) : movie.posterUrl;
    if (!safePoster) {
        badges.push(`<span class="entry-badge missing-poster-badge">🖼️ ${escapeHtml(tr('badge_no_poster', 'Kein Poster'))}</span>`);
    }
    return badges.length ? `<div class="entry-badges">${badges.join('')}</div>` : '';
}

// Vorhandene Trigger ohne de-CH Uebersetzung beim Start einmalig als Batch nachuebersetzen
async function translateUntranslatedStoredTriggers() {
    const untranslated = [];
    let parentMigrated = false;
    for (const m of movies) {
        for (const t of m.dtddTriggers || []) {
            const disp = getTriggerDisplay(t);
            if (t.parentCategory !== disp.parentDe) {
                t.parentCategory = disp.parentDe;
                parentMigrated = true;
            }
            t.deName = disp.de;
            t.translated = disp.translated;
            if (!disp.translated && disp.parentDe) untranslated.push(t);
        }
    }
    if (untranslated.length > 0) {
        await translateMissingDtddTopics(untranslated);
        saveMovies(movies);
        applyFilters();
    } else if (parentMigrated) {
        saveMovies(movies);
        applyFilters();
    }
}

function populateGenreFilter() {
    const select = document.getElementById('genre-filter');
    if (!select) return;
    const genres = getAllGenres().sort((a, b) => a.localeCompare(b, 'de-CH'));

    for (const genre of genres) {
        const option = document.createElement('option');
        option.value = genre;
        option.textContent = genre;
        select.appendChild(option);
    }
}

function populateShelfFilter() {
    const select = document.getElementById('shelf-filter');
    if (!select) return;
    const currentValue = select.value;
    const categorySet = new Set(getShelfCategories());
    for (const m of movies) {
        if (m && m.shelfCategory) categorySet.add(m.shelfCategory);
    }
    const sorted = Array.from(categorySet).sort((a, b) => a.localeCompare(b, 'de-CH'));

    const allShelvesLabel = typeof t === 'function' ? t('filter_all_shelves', 'Alle Regal-Fächer') : 'Alle Regal-Fächer';
    const noneShelfLabel = typeof t === 'function' ? t('filter_shelf_none', 'Nicht zugeordnet') : 'Nicht zugeordnet';
    select.innerHTML = `<option value="">${escapeHtml(allShelvesLabel)}</option><option value="__none__">${escapeHtml(noneShelfLabel)}</option>`;
    for (const cat of sorted) {
        const option = document.createElement('option');
        option.value = cat;
        option.textContent = toSwissGerman(cat);
        select.appendChild(option);
    }
    if (Array.from(select.options).some(opt => opt.value === currentValue)) {
        select.value = currentValue;
    }
}

async function addMovies() {
    if (typeof guardWriteAction === 'function' && !guardWriteAction()) return;
    const input = document.getElementById('titles-input');
    const text = input.value.trim();

    if (!text) {
        showToast('Bitte gib mindestens einen Filmtitel ein.');
        return;
    }

    const titles = text.split(/\r?\n/).map(t => t.trim()).filter(t => t);
    if (titles.length === 0) {
        showToast('Keine gültigen Filmtitel gefunden.');
        return;
    }

    try {
        showToast(`Suche ${titles.length} Filme...`);

        const newMovies = [];
        for (let i = 0; i < titles.length; i++) {
            const line = titles[i];
            const parsedLineUrl = typeof parseTmdbUrl === 'function' ? parseTmdbUrl(line) : { isTmdb: false };
            if (parsedLineUrl.isTmdb && parsedLineUrl.id) {
                updateProgress((i + 1) / titles.length);
                showToast(`Hole Daten für Eintrag ${i + 1}/${titles.length}: ${line}`);
                let item = parsedLineUrl.mediaType === 'tv'
                    ? await getTvDetailsFromTmdb(parsedLineUrl.id)
                    : await getMovieDetailsFromTmdb(parsedLineUrl.id);
                if (item) {
                    if (item.fsk === 'unknown') {
                        const wikiFsk = await getFskFromGermanWikipedia(item.title);
                        if (wikiFsk !== null) item.fsk = wikiFsk;
                    }
                    applyDtddResult(item, await fetchDtddTriggers(item));
                } else {
                    item = ensureManualEntryDefaults({
                        id: null,
                        mediaType: parsedLineUrl.mediaType,
                        title: parsedLineUrl.slugTitle || line,
                        externalUrl: parsedLineUrl.cleanUrl,
                        fsk: 'unknown',
                        genres: [],
                        director: '',
                        runtime: null,
                        posterUrl: null,
                        dtddTriggers: [],
                        tmdbLookupFailed: true,
                        source: 'manual'
                    });
                }
                newMovies.push(item);
            } else {
                const batch = await fetchMovies([line], () => {
                    updateProgress((i + 1) / titles.length);
                    showToast(`Hole Daten für Film ${i + 1}/${titles.length}: ${line}`);
                });
                if (batch && batch[0]) newMovies.push(batch[0]);
            }
        }

        hideProgress();

        let added = 0;
        let firstUnlinkedEntry = null;
        let unlinkedCount = 0;
        const synced = [];
        for (const rawMovie of newMovies) {
            const movie = typeof ensureManualEntryDefaults === 'function' ? ensureManualEntryDefaults(rawMovie) : rawMovie;
            if (typeof stampMovieEditor === 'function') stampMovieEditor(movie, 'added');
            let existingIndex = -1;
            if (movie.id != null) {
                const candIdKey = typeof getEntryIdentity === 'function' ? getEntryIdentity(movie) : String(movie.id);
                existingIndex = movies.findIndex(m => m.id != null && (typeof getEntryIdentity === 'function' ? getEntryIdentity(m) : String(m.id)) === candIdKey);
            } else {
                const normT = (movie.title || '').trim().toLowerCase();
                const mType = typeof normalizeMediaType === 'function' ? normalizeMediaType(movie.mediaType) : 'movie';
                existingIndex = movies.findIndex(m =>
                    m.id == null
                    && (typeof normalizeMediaType === 'function' ? normalizeMediaType(m.mediaType) : 'movie') === mType
                    && (m.title || '').trim().toLowerCase() === normT
                    && (m.year || null) === (movie.year || null)
                );
            }
            if (existingIndex >= 0) {
                if (settings.duplicateAction === 'replace') {
                    const prevKey = movies[existingIndex]._syncKey || (typeof computeMovieSyncKey === 'function' ? computeMovieSyncKey(movies[existingIndex]) : '');
                    movies[existingIndex] = movie;
                    if (prevKey && typeof syncOnMoviesUpserted === 'function') {
                        syncOnMoviesUpserted([movie], prevKey);
                    } else {
                        synced.push(movie);
                    }
                }
            } else {
                movies.push(movie);
                synced.push(movie);
                added++;
            }
            if (movie.id == null) {
                unlinkedCount++;
                if (!firstUnlinkedEntry) firstUnlinkedEntry = movie;
            }
        }

        saveMovies(movies);
        if (typeof syncOnMoviesUpserted === 'function' && synced.length) syncOnMoviesUpserted(synced);

        if (settings.autoSortOnAdd) {
            applyFilters();
        } else {
            renderTable();
            updateStats();
        }

        if (unlinkedCount > 0 && firstUnlinkedEntry) {
            const firstIdx = movies.indexOf(firstUnlinkedEntry);
            const msg = typeof t === 'function'
                ? t('fallback_lookup_failed_toast', '„{title}“ nicht auf TMDB gefunden – manuell bearbeiten oder ergänzen.', { title: firstUnlinkedEntry.title || titles[0] })
                : `${unlinkedCount} Eintrag/Einträge ohne TMDB-Treffer manuell gespeichert.`;
            showToast(`${added} hinzugefügt · ${msg}`, {
                label: typeof t === 'function' ? t('fallback_add_manually_btn', 'Manuell erfassen') : 'Manuell erfassen',
                durationMs: 7000,
                onClick: () => {
                    if (firstIdx >= 0) editMovie(firstIdx);
                }
            });
        } else {
            showToast(`${added} neue Filme hinzugefügt.`);
        }
        ensureCollectionsLoaded();
    } catch (error) {
        hideProgress();
        const fallbackTitle = titles[0] || text;
        showToast(`Fehler: ${error.message}`, {
            label: typeof t === 'function' ? t('fallback_add_manually_btn', 'Manuell erfassen') : 'Manuell erfassen',
            durationMs: 7000,
            onClick: () => openManualEntryDialog({ title: fallbackTitle })
        });
        console.error('Suchfehler:', error);
    }

    input.value = '';
}

function addMoviesToTable(newMovies) {
    let added = 0;
    const pushed = [];

    for (const rawMovie of newMovies) {
        const movie = typeof ensureManualEntryDefaults === 'function' ? ensureManualEntryDefaults(rawMovie) : rawMovie;
        const candIdentity = typeof getEntryIdentity === 'function' ? getEntryIdentity(movie) : String(movie.id || '');
        if (!movies.some(m => (typeof getEntryIdentity === 'function' ? getEntryIdentity(m) : String(m.id || '')) === candIdentity)) {
            movies.push(movie);
            pushed.push(movie);
            added++;
        }
    }

    saveMovies(movies);
    if (typeof syncOnMoviesUpserted === 'function') syncOnMoviesUpserted(pushed);
    applyFilters();
    ensureCollectionsLoaded();
    return added;
}

function toggleFskFilter(fsk) {
    const fskStr = String(fsk);

    if (fskStr === '') {
        activeFskFilters = new Set(['']);
    } else {
        activeFskFilters.delete('');

        if (activeFskFilters.has(fskStr)) {
            activeFskFilters.delete(fskStr);
        } else {
            activeFskFilters.add(fskStr);
        }

        if (activeFskFilters.size === 0) {
            activeFskFilters = new Set(['']);
        }
    }

    updateChipUI();
    applyFilters();
}

function updateChipUI() {
    const chips = document.querySelectorAll('#fsk-chips .chip');

    for (const chip of chips) {
        const fsk = chip.dataset.fsk;
        if (activeFskFilters.has(fsk)) {
            chip.classList.add('active');
        } else {
            chip.classList.remove('active');
        }
    }
}

function setSort(sortKey) {
    if (currentSort.key === sortKey.split('-')[0]) {
        currentSort.dir *= -1;
    } else {
        currentSort = { key: sortKey.split('-')[0], dir: 1 };
    }

    applyFilters();
}

function setSortFromSelect(value) {
    const [key, dir] = value.split('-');
    currentSort = { key, dir: dir === 'desc' ? -1 : 1 };
    applyFilters();
}

function toggleSeriesSection(force) {
    const body = document.getElementById('series-body');
    const icon = document.getElementById('series-toggle-icon');
    if (!body) return;
    const collapse = typeof force === 'boolean' ? force : body.style.display !== 'none';
    body.style.display = collapse ? 'none' : '';
    if (icon) icon.textContent = collapse ? '▶' : '▼';
    try { localStorage.setItem('filmsammlung_series_collapsed', collapse ? '1' : '0'); } catch (e) {}
}

function applyManualDtddUrl() {
    if (!editDtddDraft) return;
    const input = document.getElementById('edit-dtdd-url');
    const raw = input.value.trim();
    if (!raw) {
        editDtddDraft.url = null;
        editDtddDraft.mediaId = null;
    } else {
        const m = raw.match(/^https:\/\/(?:www\.)?doesthedogdie\.com\/media\/(\d+)/i);
        if (!m) {
            alert('Bitte einen Link im Format https://www.doesthedogdie.com/media/12345 eingeben.');
            return;
        }
        editDtddDraft.mediaId = m[1];
        editDtddDraft.url = `https://www.doesthedogdie.com/media/${m[1]}`;
    }
    renderEditTriggerList();
}

function compareMovies(a, b) {
    const locale = settings.sortLocale === 'en' ? 'en-US' : 'de-CH';
    let valA, valB;

    switch (currentSort.key) {
        case 'title':
            valA = a.title || '';
            valB = b.title || '';
            return currentSort.dir * valA.localeCompare(valB, locale);
        case 'year':
            valA = a.year || 0;
            valB = b.year || 0;
            return currentSort.dir * (valA - valB);
        case 'fsk': {
            const rank = m => {
                if (typeof isFskUnknownValue === 'function' ? isFskUnknownValue(m.fsk) : (m.fsk === 'unknown' || m.fsk == null || m.fsk === '')) {
                    return settings.unknownFskPosition === 'start' ? -1 :
                        settings.unknownFskPosition === 'middle' ? 99 : 100;
                }
                if (typeof isFskNoneValue === 'function' ? isFskNoneValue(m.fsk) : m.fsk === 'none') {
                    return 98;
                }
                return Number(m.fsk);
            };
            return currentSort.dir * (rank(a) - rank(b));
        }
        case 'fskunknown': {
            const isUnknown = m => !m || m.fsk === 'unknown' || m.fsk == null || m.fsk === '';
            const rankA = isUnknown(a) ? 0 : 1;
            const rankB = isUnknown(b) ? 0 : 1;
            if (rankA !== rankB) return currentSort.dir * (rankA - rankB);
            return (a.title || '').localeCompare(b.title || '', locale);
        }
        case 'triggers': {
            const countA = getConsolidatedTriggers(a).length + (a.customTriggers || []).length;
            const countB = getConsolidatedTriggers(b).length + (b.customTriggers || []).length;
            if (countA !== countB) return currentSort.dir * (countA - countB);
            return (a.title || '').localeCompare(b.title || '', locale);
        }
        case 'notriggers': {
            const hasAny = m => (typeof getActiveTriggers === 'function' ? getActiveTriggers(m).length : 0) > 0
                || (Array.isArray(m && m.customTriggers) && m.customTriggers.length > 0)
                || !!String((m && m.customTriggerNote) || '').trim();
            const rankOf = m => {
                if (hasAny(m)) return 3;
                if (m && m.dtddStatus === 'not_found') return 1;
                if (m && !m.dtddFetchedAt) return 2;
                return 0;
            };
            const diff = rankOf(a) - rankOf(b);
            if (diff !== 0) return currentSort.dir * diff;
            return (a.title || '').localeCompare(b.title || '', locale);
        }
        case 'shelf': {
            valA = a.shelfCategory || '';
            valB = b.shelfCategory || '';
            const categories = getShelfCategories();
            const idxA = categories.indexOf(valA);
            const idxB = categories.indexOf(valB);
            if (idxA === -1 && idxB === -1) return 0;
            if (idxA === -1) return currentSort.dir * 1;
            if (idxB === -1) return currentSort.dir * -1;
            return currentSort.dir * (idxA - idxB);
        }
        case 'manual': {
            const rankOf = m => {
                const hasId = m && m.id != null && String(m.id).trim() !== '';
                const safePoster = typeof sanitizeExternalUrl === 'function' ? sanitizeExternalUrl(m && m.posterUrl) : (m && m.posterUrl);
                if (!hasId && !safePoster) return 0;
                if (!hasId) return 1;
                if (m && (m.tmdbLookupFailed || m.source === 'manual')) return 2;
                if (!safePoster) return 3;
                return 4;
            };
            const diff = rankOf(a) - rankOf(b);
            if (diff !== 0) return currentSort.dir * diff;
            return (a.title || '').localeCompare(b.title || '', locale);
        }
        case 'noposter': {
            const rankOf = m => {
                const hasId = m && m.id != null && String(m.id).trim() !== '';
                const safePoster = typeof sanitizeExternalUrl === 'function' ? sanitizeExternalUrl(m && m.posterUrl) : (m && m.posterUrl);
                if (!safePoster && !hasId) return 0;
                if (!safePoster) return 1;
                if (!hasId) return 2;
                return 3;
            };
            const diff = rankOf(a) - rankOf(b);
            if (diff !== 0) return currentSort.dir * diff;
            return (a.title || '').localeCompare(b.title || '', locale);
        }
        default:
            return 0;
    }
}

const SEARCH_FILLER_WORDS = new Set(['der', 'die', 'das', 'von', 'the', 'of', 'a', 'an']);

function normalizeSearchBase(text, expandUmlauts) {
    let s = String(text || '')
        .normalize('NFC')
        .replace(/ẞ/g, 'SS')
        .replace(/ß/g, 'ss')
        .toLowerCase();

    if (expandUmlauts) {
        s = s
            .replace(/ä/g, 'ae')
            .replace(/ö/g, 'oe')
            .replace(/ü/g, 'ue');
    }

    return s
        .replace(/œ/g, 'oe')
        .replace(/æ/g, 'ae')
        .replace(/ø/g, 'o')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9\s]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function tokenizeSearchText(text, expandUmlauts) {
    const normalized = normalizeSearchBase(text, expandUmlauts);
    if (!normalized) return { allTokens: [], sigTokens: [], compact: '' };
    const allTokens = normalized.split(' ').filter(Boolean);
    const sigTokens = allTokens.filter(token => !SEARCH_FILLER_WORDS.has(token));
    return {
        allTokens,
        sigTokens,
        compact: allTokens.join('')
    };
}

function levenshteinDistance(a, b) {
    if (a === b) return 0;
    const m = a.length;
    const n = b.length;
    if (m === 0) return n;
    if (n === 0) return m;

    let prev = new Array(n + 1);
    let curr = new Array(n + 1);
    for (let j = 0; j <= n; j++) prev[j] = j;

    for (let i = 1; i <= m; i++) {
        curr[0] = i;
        const ca = a.charCodeAt(i - 1);
        for (let j = 1; j <= n; j++) {
            const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
            curr[j] = Math.min(
                prev[j] + 1,
                curr[j - 1] + 1,
                prev[j - 1] + cost
            );
        }
        const tmp = prev;
        prev = curr;
        curr = tmp;
    }
    return prev[n];
}

function extractAlternativeTitles(movie) {
    const rawLists = [
        movie.alternativeTitles,
        movie.altTitles,
        movie.alternateTitles,
        movie.aliases,
        movie.otherTitles
    ];
    const titles = [];
    for (const entry of rawLists) {
        if (!entry) continue;
        if (typeof entry === 'string') {
            titles.push(entry);
        } else if (Array.isArray(entry)) {
            for (const item of entry) {
                if (typeof item === 'string') {
                    titles.push(item);
                } else if (item && typeof item === 'object') {
                    if (item.title) titles.push(item.title);
                    if (item.name) titles.push(item.name);
                }
            }
        }
    }
    return titles;
}

function getMovieSearchData(movie) {
    const mType = typeof normalizeMediaType === 'function' ? normalizeMediaType(movie.mediaType) : 'movie';
    const statusTokens = [
        mType === 'tv' ? 'tv serie series' : (mType === 'other' ? 'other sonstiges' : 'film movie'),
        movie.id == null ? 'manuell manual' : ''
    ];
    const fields = [
        movie.title,
        movie.tmdbTitle,
        movie.originalTitle,
        movie.englishTitle,
        ...extractAlternativeTitles(movie),
        movie.director,
        movie.note,
        ...statusTokens,
        ...(movie.genres || [])
    ].filter(Boolean);

    const allTokenSet = new Set();
    const sigTokenSet = new Set();
    const compacts = [];

    for (const field of fields) {
        const collapsed = tokenizeSearchText(field, false);
        const expanded = tokenizeSearchText(field, true);
        for (const t of collapsed.allTokens) allTokenSet.add(t);
        for (const t of expanded.allTokens) allTokenSet.add(t);
        for (const t of collapsed.sigTokens) sigTokenSet.add(t);
        for (const t of expanded.sigTokens) sigTokenSet.add(t);
        if (collapsed.compact) compacts.push(collapsed.compact);
        if (expanded.compact && expanded.compact !== collapsed.compact) compacts.push(expanded.compact);
    }

    return {
        allTokens: Array.from(allTokenSet),
        sigTokens: Array.from(sigTokenSet),
        compacts
    };
}

function buildQueryTokenPairs(rawQuery) {
    const collapsed = tokenizeSearchText(rawQuery, false);
    const expanded = tokenizeSearchText(rawQuery, true);

    const buildPairs = (tokensA, tokensB) => {
        const pairs = [];
        const len = Math.max(tokensA.length, tokensB.length);
        for (let i = 0; i < len; i++) {
            const variants = new Set();
            if (tokensA[i]) variants.add(tokensA[i]);
            if (tokensB[i]) variants.add(tokensB[i]);
            if (variants.size > 0) pairs.push(Array.from(variants));
        }
        return pairs;
    };

    const sigPairs = buildPairs(collapsed.sigTokens, expanded.sigTokens);
    if (sigPairs.length > 0) {
        return { pairs: sigPairs, useSignificantOnly: true };
    }
    return { pairs: buildPairs(collapsed.allTokens, expanded.allTokens), useSignificantOnly: false };
}

function tokenMatchesMovie(queryVariants, targetTokens, targetCompacts) {
    for (const qw of queryVariants) {
        if (!qw) continue;
        const maxDist = qw.length >= 7 ? 2 : (qw.length >= 4 ? 1 : 0);

        for (const tw of targetTokens) {
            if (tw === qw) return true;
            if (qw.length >= 2 && tw.startsWith(qw)) return true;
            if (qw.length >= 3 && tw.includes(qw)) return true;
            if (maxDist > 0 && Math.abs(tw.length - qw.length) <= maxDist) {
                if (levenshteinDistance(qw, tw) <= maxDist) return true;
            }
        }

        if (qw.length >= 4) {
            for (const tc of targetCompacts) {
                if (tc.includes(qw)) return true;
            }
        }
    }
    return false;
}

function matchesMovieSearch(movie, parsedQuery) {
    if (!parsedQuery.pairs.length) return true;
    const data = getMovieSearchData(movie);
    const targetTokens = parsedQuery.useSignificantOnly ? data.sigTokens : data.allTokens;
    return parsedQuery.pairs.every(variants => tokenMatchesMovie(variants, targetTokens, data.compacts));
}

function applyFilters() {
    populateShelfFilter();
    const rawSearchQuery = document.getElementById('search-input').value.trim();
    const parsedQuery = rawSearchQuery ? buildQueryTokenPairs(rawSearchQuery) : null;
    const genreFilter = document.getElementById('genre-filter').value;
    const shelfFilterEl = document.getElementById('shelf-filter');
    const shelfFilter = shelfFilterEl ? shelfFilterEl.value : '';
    const statusFilterEl = document.getElementById('entry-status-filter');
    const statusFilter = statusFilterEl ? statusFilterEl.value : '';
    const groupBy = document.getElementById('group-by').value;

    filteredMovies = movies.filter(movie => {
        const isFskUnknown = movie.fsk === 'unknown' || movie.fsk == null || movie.fsk === '';
        const movieFskStr = isFskUnknown ? 'unknown' : String(movie.fsk);
        if (!activeFskFilters.has('') && !activeFskFilters.has(movieFskStr)) {
            return false;
        }

        if (excludedTriggers.size > 0 && getMovieTriggerLabels(movie).some(t => excludedTriggers.has(t))) {
            return false;
        }

        if (genreFilter && !(movie.genres || []).includes(genreFilter)) {
            return false;
        }

        if (shelfFilter === '__none__') {
            if (movie.shelfCategory) return false;
        } else if (shelfFilter && movie.shelfCategory !== shelfFilter) {
            return false;
        }

        if (statusFilter === 'manual') {
            if (movie.id != null && String(movie.id).trim() !== '') return false;
        } else if (statusFilter === 'missing_poster') {
            const safePoster = typeof sanitizeExternalUrl === 'function' ? sanitizeExternalUrl(movie.posterUrl) : movie.posterUrl;
            if (safePoster) return false;
        } else if (statusFilter === 'tv') {
            const mType = typeof normalizeMediaType === 'function' ? normalizeMediaType(movie.mediaType) : 'movie';
            if (mType !== 'tv') return false;
        } else if (statusFilter === 'linked') {
            if (movie.id == null || String(movie.id).trim() === '') return false;
        } else if (statusFilter === 'fsk_unknown') {
            if (!isFskUnknown) return false;
        } else if (statusFilter === 'no_triggers') {
            const hasAny = (typeof getActiveTriggers === 'function' ? getActiveTriggers(movie).length : 0) > 0
                || (Array.isArray(movie.customTriggers) && movie.customTriggers.length > 0)
                || !!String(movie.customTriggerNote || '').trim();
            if (hasAny) return false;
        } else if (statusFilter === 'triggers_missing') {
            const hasAny = (typeof getActiveTriggers === 'function' ? getActiveTriggers(movie).length : 0) > 0
                || (Array.isArray(movie.customTriggers) && movie.customTriggers.length > 0)
                || !!String(movie.customTriggerNote || '').trim();
            if (hasAny || movie.dtddFetchedAt) return false;
        }

        if (parsedQuery && !matchesMovieSearch(movie, parsedQuery)) {
            return false;
        }

        return true;
    });

    filteredMovies.sort(compareMovies);

    if (groupBy) {
        renderGroupedTable(groupBy);
    } else {
        renderTable();
    }

    updateStats();
    populateTriggerFilter();
    renderSeriesSection();
    updateBulkSelectionUI();
}

function renderTable() {
    const tbody = document.getElementById('movie-tbody');
    const countEl = document.getElementById('movie-count');

    countEl.textContent = movies.length;

    if (filteredMovies.length === 0) {
        const emptyText = movies.length === 0
            ? (typeof t === 'function' ? t('empty_movies_row', 'Noch keine Filme hinzugefügt. Gib Titel oben ein oder importiere eine Datei.') : 'Noch keine Filme hinzugefügt. Gib Titel oben ein oder importiere eine Datei.')
            : (typeof t === 'function' ? t('no_movies_match_filters', 'Keine Filme entsprechen den Filtern.') : 'Keine Filme entsprechen den Filtern.');
        tbody.innerHTML = `<tr class="empty-row"><td colspan="11">${escapeHtml(emptyText)}</td></tr>`;
        updateBulkSelectionUI();
        return;
    }

    let html = '';
    for (let i = 0; i < filteredMovies.length; i++) {
        const movie = filteredMovies[i];
        const mainIndex = movies.indexOf(movie);
        html += renderMovieRow(movie, mainIndex >= 0 ? mainIndex : i);
    }

    tbody.innerHTML = html;
    updateBulkSelectionUI();
    if (typeof applyRolePermissionsUI === 'function') applyRolePermissionsUI();
}

function renderGroupedTable(groupBy) {
    const tbody = document.getElementById('movie-tbody');
    const countEl = document.getElementById('movie-count');

    countEl.textContent = movies.length;

    if (filteredMovies.length === 0) {
        const emptyText = movies.length === 0
            ? (typeof t === 'function' ? t('empty_movies_row', 'Noch keine Filme hinzugefügt. Gib Titel oben ein oder importiere eine Datei.') : 'Noch keine Filme hinzugefügt. Gib Titel oben ein oder importiere eine Datei.')
            : (typeof t === 'function' ? t('no_movies_match_filters', 'Keine Filme entsprechen den Filtern.') : 'Keine Filme entsprechen den Filtern.');
        tbody.innerHTML = `<tr class="empty-row"><td colspan="11">${escapeHtml(emptyText)}</td></tr>`;
        updateBulkSelectionUI();
        return;
    }

    const unknownFskLabel = typeof t === 'function' ? t('fsk_unknown_review', 'Unbekannt / Prüfung') : 'Unbekannt / Prüfung';
    const noGenreLabel = typeof t === 'function' ? t('group_no_genre', 'Kein Genre') : 'Kein Genre';
    const noShelfLabel = typeof t === 'function' ? t('filter_shelf_none', 'Nicht zugeordnet') : 'Nicht zugeordnet';
    const noTriggerLabel = typeof t === 'function' ? t('group_no_triggers', 'Keine Triggerwarnungen') : 'Keine Triggerwarnungen';
    const statusManualLabel = typeof t === 'function' ? t('group_status_manual', 'Manuell / Ohne TMDB-ID') : 'Manuell / Ohne TMDB-ID';
    const statusFskUnknownLabel = typeof t === 'function' ? t('group_status_fsk_unknown', 'FSK unbekannt') : 'FSK unbekannt';
    const statusNoPosterLabel = typeof t === 'function' ? t('group_status_no_poster', 'Ohne Poster') : 'Ohne Poster';
    const statusCompleteLabel = typeof t === 'function' ? t('group_status_complete', 'Vollständig (TMDB)') : 'Vollständig (TMDB)';
    const groups = {};
    for (const movie of filteredMovies) {
        let groupKeys = [];
        if (groupBy === 'fsk') {
            groupKeys = [typeof formatFskLabel === 'function'
                ? formatFskLabel(movie.fsk, movie.fsk === 'none')
                : (movie.fsk === 'none' ? 'Keine offizielle FSK' : (movie.fsk === 'unknown' || movie.fsk == null || movie.fsk === '' ? unknownFskLabel : `FSK ${movie.fsk}`))];
        } else if (groupBy === 'genre') {
            groupKeys = movie.genres.length > 0 ? movie.genres : [noGenreLabel];
        } else if (groupBy === 'shelf') {
            groupKeys = [movie.shelfCategory || noShelfLabel];
        } else if (groupBy === 'trigger') {
            const consolidated = typeof getConsolidatedTriggers === 'function' ? getConsolidatedTriggers(movie) : [];
            if (consolidated.length > 0) {
                groupKeys = consolidated.map(g => g.parent);
            } else {
                groupKeys = [noTriggerLabel];
            }
        } else if (groupBy === 'status') {
            const hasId = movie.id != null && String(movie.id).trim() !== '';
            const isFskUnknown = movie.fsk === 'unknown' || movie.fsk == null || movie.fsk === '';
            const safePoster = typeof sanitizeExternalUrl === 'function' ? sanitizeExternalUrl(movie.posterUrl) : movie.posterUrl;
            if (!hasId) {
                groupKeys = [statusManualLabel];
            } else if (isFskUnknown) {
                groupKeys = [statusFskUnknownLabel];
            } else if (!safePoster) {
                groupKeys = [statusNoPosterLabel];
            } else {
                groupKeys = [statusCompleteLabel];
            }
        }

        for (const groupKey of groupKeys) {
            if (!groups[groupKey]) groups[groupKey] = [];
            groups[groupKey].push(movie);
        }
    }

    const orderedEntries = groupBy === 'status'
        ? [statusManualLabel, statusFskUnknownLabel, statusNoPosterLabel, statusCompleteLabel]
            .filter(k => groups[k])
            .map(k => [k, groups[k]])
        : Object.entries(groups);

    let html = '';
    for (const [groupKey, groupMovies] of orderedEntries) {
        html += `<tr class="group-row"><td colspan="11">${escapeHtml(groupKey)} (${groupMovies.length})</td></tr>`;

        for (let j = 0; j < groupMovies.length; j++) {
            const movie = groupMovies[j];
            const mainIndex = movies.indexOf(movie);
            html += renderMovieRow(movie, mainIndex >= 0 ? mainIndex : j);
        }
    }

    tbody.innerHTML = html;
    updateBulkSelectionUI();
    if (typeof applyRolePermissionsUI === 'function') applyRolePermissionsUI();
}

function renderMovieRow(movie, index) {
    const isSelected = selectedMovies.has(movie);
    const posterHtml = renderSafePosterHtml(movie, '', 'no-poster');

    const fskClass = typeof getFskBadgeClass === 'function' ? getFskBadgeClass(movie.fsk) : (movie.fsk === 'unknown' ? '' : `fsk-${movie.fsk}`);
    const fskText = typeof formatFskLabel === 'function'
        ? formatFskLabel(movie.fsk, false)
        : (movie.fsk === 'unknown' ? (typeof t === 'function' ? t('fsk_unknown_review', 'Unbekannt / Prüfung') : 'Unbekannt / Prüfung') : `FSK ${movie.fsk}`);

    const genresHtml = (movie.genres || []).map(g =>
        `<span class="genre-tag">${escapeHtml(toSwissGerman(g))}</span>`
    ).join('');

    const ratingHtml = movie.voteAverage > 0
        ? `<div class="rating"><span class="rating-star">★</span> ${(movie.voteAverage * 10).toFixed(0)}/100</div>`
        : '<span>-</span>';

    const shelfHtml = movie.shelfCategory
        ? `<span class="shelf-badge">${escapeHtml(toSwissGerman(movie.shelfCategory))}</span>`
        : '<span>-</span>';

    const badgesHtml = renderEntryBadgesHtml(movie);

    const historyText = (movie._lastEditedBy || movie._lastEditedAt)
        ? (() => {
            const actionLabel = movie._lastAction === 'added'
                ? (typeof t === 'function' ? t('history_added', 'Hinzugefügt') : 'Hinzugefügt')
                : (typeof t === 'function' ? t('history_edited', 'Bearbeitet') : 'Bearbeitet');
            const who = movie._lastEditedBy ? `${escapeHtml(movie._lastEditedBy)}` : '';
            const when = movie._lastEditedAt
                ? new Date(movie._lastEditedAt).toLocaleDateString('de-CH', { day: '2-digit', month: '2-digit', year: '2-digit' })
                : '';
            const parts = [who, when].filter(Boolean).join(' · ');
            const titleAttr = typeof t === 'function'
                ? t('history_title_attr', '{action} am {date}', { action: actionLabel, date: when })
                : `${actionLabel} am ${when}`;
            return parts ? `<div class="history-meta" title="${escapeHtml(titleAttr)}">${escapeHtml(actionLabel)}: ${parts}</div>` : '';
        })()
        : '';

    const selectAria = typeof t === 'function'
        ? t('row_select_aria', '{title} auswählen', { title: movie.title })
        : `${movie.title} auswählen`;
    const editTitle = typeof t === 'function' ? t('action_edit', 'Bearbeiten') : 'Bearbeiten';
    const deleteTitle = typeof t === 'function' ? t('action_delete', 'Löschen') : 'Löschen';

    const titleClickHint = typeof t === 'function'
        ? t('movie_title_click_hint', 'Klicken für Filmbeschreibung')
        : 'Klicken für Filmbeschreibung';

    return `
        <tr data-id="${movie.id || ''}" data-local-id="${escapeHtml(movie.localId || '')}" data-index="${index}" class="${isSelected ? 'row-selected' : ''}">
            <td class="select-col">
                <input type="checkbox" class="row-select-cb" data-index="${index}" ${isSelected ? 'checked' : ''} onchange="toggleMovieSelection(${index}, this.checked)" aria-label="${escapeHtml(selectAria)}">
            </td>
            <td class="poster-cell">${posterHtml}</td>
            <td class="title-cell"><button type="button" class="movie-title-btn" onclick="openMovieDescriptionDialog(${index})" title="${escapeHtml(titleClickHint)}"><b>${escapeHtml(movie.title)}</b>${movie.year ? ` (${movie.year})` : ''}</button>${badgesHtml}${historyText}</td>
            <td>${movie.year || '-'}</td>
            <td><span class="fsk-badge ${fskClass}">${escapeHtml(fskText)}</span></td>
            <td>${genresHtml || '<span>-</span>'}</td>
            <td>${escapeHtml(movie.director) || '-'}</td>
            <td>${ratingHtml}</td>
            <td>${shelfHtml}</td>
            <td class="trigger-cell">${renderTriggerCell(movie, index)}</td>
            <td class="action-btns">
                <button onclick="editMovie(${index})" class="btn btn-small btn-outline" title="${escapeHtml(editTitle)}">✏️</button>
                <button onclick="deleteMovie(${index})" class="btn btn-small btn-danger" title="${escapeHtml(deleteTitle)}">🗑️</button>
            </td>
        </tr>
    `;
}

function stampMovieEditor(movie, action) {
    if (!movie || typeof movie !== 'object') return;
    movie._lastEditedAt = Date.now();
    movie._lastAction = action === 'added' ? 'added' : 'edited';
    if (typeof syncState !== 'undefined' && syncState && syncState.user && syncState.user.displayName) {
        movie._lastEditedBy = String(syncState.user.displayName).trim();
    }
}

function editMovie(index) {
    if (typeof guardWriteAction === 'function' && !guardWriteAction()) return;
    const movie = movies[index];
    if (!movie) return;

    editingMovieIndex = index;

    document.getElementById('edit-title').value = movie.title || '';
    renderEditTitleHint(movie);
    const mediaTypeSelect = document.getElementById('edit-media-type');
    if (mediaTypeSelect) {
        mediaTypeSelect.value = typeof normalizeMediaType === 'function' ? normalizeMediaType(movie.mediaType) : 'movie';
    }
    document.getElementById('edit-year').value = movie.year || '';
    document.getElementById('edit-fsk').value = (movie.fsk == null || movie.fsk === 'unknown' || movie.fsk === '') ? '' : String(movie.fsk);
    document.getElementById('edit-genres').value = (movie.genres || []).join(', ');
    document.getElementById('edit-director').value = movie.director || '';
    document.getElementById('edit-note').value = movie.note || '';

    const extUrlEl = document.getElementById('edit-external-url');
    if (extUrlEl) extUrlEl.value = movie.externalUrl || '';
    const posterUrlEl = document.getElementById('edit-poster-url');
    if (posterUrlEl) posterUrlEl.value = movie.posterUrl || '';
    const relinkQueryEl = document.getElementById('edit-relink-query');
    if (relinkQueryEl) relinkQueryEl.value = '';
    const relinkStatusEl = document.getElementById('edit-relink-status');
    if (relinkStatusEl) relinkStatusEl.textContent = '';

    editDtddDraft = {
        triggers: (movie.dtddTriggers || []).map(t => ({ ...t })),
        mediaId: movie.dtddMediaId || null,
        url: movie.dtddUrl || null,
        searchUrl: movie.dtddSearchUrl || buildDtddSearchUrl(movie.originalTitle || movie.title),
        reason: movie.dtddStatus,
        fetchedAt: movie.dtddFetchedAt
    };
    document.getElementById('edit-dtdd-url').value = movie.dtddUrl || '';
    document.getElementById('edit-custom-triggers').value = (movie.customTriggers || []).join(', ');
    document.getElementById('edit-triggers-checked').checked = !!movie.triggersChecked;
    renderEditTriggerList();

    const shelfSelect = document.getElementById('edit-shelf');
    const shelfNoneLabel = typeof t === 'function' ? t('edit_shelf_none', 'Nicht zugeordnet') : 'Nicht zugeordnet';
    shelfSelect.innerHTML = `<option value="">${escapeHtml(shelfNoneLabel)}</option>`;
    for (const cat of getShelfCategories()) {
        const option = document.createElement('option');
        option.value = cat;
        option.textContent = cat;
        if (movie.shelfCategory === cat) {
            option.selected = true;
        }
        shelfSelect.appendChild(option);
    }

    const historyMetaEl = document.getElementById('edit-history-meta');
    if (historyMetaEl) {
        if (movie._lastEditedBy || movie._lastEditedAt) {
            const actionLabel = movie._lastAction === 'added' ? 'Hinzugefügt' : 'Zuletzt bearbeitet';
            const who = movie._lastEditedBy ? `von ${movie._lastEditedBy}` : '';
            const when = movie._lastEditedAt
                ? `am ${new Date(movie._lastEditedAt).toLocaleString('de-CH', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`
                : '';
            historyMetaEl.textContent = [actionLabel, who, when].filter(Boolean).join(' ');
            historyMetaEl.style.display = 'block';
        } else {
            historyMetaEl.textContent = '';
            historyMetaEl.style.display = 'none';
        }
    }

    const editDialog = document.getElementById('edit-dialog');
    openModalOverlay(editDialog);
    editDialog.scrollTop = 0;
    editDialog.focus({ preventScroll: true });
}

function renderEditTitleHint(movie) {
    const hintEl = document.getElementById('edit-title-hint');
    if (!hintEl) return;
    const tmdbTitle = movie && movie.tmdbTitle ? String(movie.tmdbTitle).trim() : '';
    const currentTitle = movie && movie.title ? String(movie.title).trim() : '';
    if (tmdbTitle && tmdbTitle !== currentTitle && movie.id != null) {
        const hintText = typeof t === 'function'
            ? t('edit_title_tmdb_hint', 'TMDB-Titel: {title} · Eigener Anzeigename bleibt verknüpft.', { title: tmdbTitle })
            : `TMDB-Titel: ${tmdbTitle} · Eigener Anzeigename bleibt verknüpft.`;
        const resetLabel = typeof t === 'function'
            ? t('edit_title_reset_btn', 'Zurücksetzen')
            : 'Zurücksetzen';
        hintEl.innerHTML = `${escapeHtml(hintText)} <button type="button" class="btn-link" onclick="resetEditTitleToTmdb()" style="margin-left:4px;">${escapeHtml(resetLabel)}</button>`;
        hintEl.style.display = 'block';
    } else {
        hintEl.textContent = '';
        hintEl.style.display = 'none';
    }
}

function resetEditTitleToTmdb() {
    if (editingMovieIndex < 0 || !movies[editingMovieIndex]) return;
    const movie = movies[editingMovieIndex];
    if (!movie.tmdbTitle) return;
    const titleEl = document.getElementById('edit-title');
    if (titleEl) titleEl.value = movie.tmdbTitle;
    const hintEl = document.getElementById('edit-title-hint');
    if (hintEl) {
        hintEl.textContent = '';
        hintEl.style.display = 'none';
    }
}

async function handleEditSubmit(event) {
    event.preventDefault();
    if (typeof guardWriteAction === 'function' && !guardWriteAction()) return;

    if (editingMovieIndex < 0 || !movies[editingMovieIndex]) return;

    const extUrlRaw = (document.getElementById('edit-external-url')?.value || '').trim();
    const posterUrlRaw = (document.getElementById('edit-poster-url')?.value || '').trim();
    const safeExtUrl = extUrlRaw ? (typeof sanitizeExternalUrl === 'function' ? sanitizeExternalUrl(extUrlRaw) : extUrlRaw) : null;
    const safePosterUrl = posterUrlRaw ? (typeof sanitizeExternalUrl === 'function' ? sanitizeExternalUrl(posterUrlRaw) : posterUrlRaw) : null;

    if ((extUrlRaw && !safeExtUrl) || (posterUrlRaw && !safePosterUrl)) {
        const errMsg = typeof t === 'function' ? t('relink_invalid_url_toast', 'Ungültige URL: Nur sichere https://-Links sind erlaubt.') : 'Ungültige URL: Nur sichere https://-Links sind erlaubt.';
        showToast(errMsg);
        return;
    }

    const movie = movies[editingMovieIndex];
    const previousSyncKey = movie._syncKey || (typeof computeMovieSyncKey === 'function' ? computeMovieSyncKey(movie) : '');
    const previousTitle = (movie.title || '').trim();
    const hadTmdbId = movie.id != null && String(movie.id).trim() !== '';
    const newTitle = document.getElementById('edit-title').value.trim();

    // Eigenen Anzeigenamen merken, ohne die TMDB-Verknüpfung zu verlieren
    if (hadTmdbId && newTitle && newTitle !== previousTitle) {
        if (!movie.tmdbTitle && previousTitle) {
            movie.tmdbTitle = previousTitle;
        }
        movie.customTitle = !!(movie.tmdbTitle && newTitle !== movie.tmdbTitle);
        delete movie.tmdbLookupFailed;
        if (!movie.source || movie.source === 'manual') movie.source = 'tmdb';
    } else if (hadTmdbId && movie.tmdbTitle) {
        movie.customTitle = newTitle !== movie.tmdbTitle;
    }
    movie.title = newTitle;

    const mediaTypeEl = document.getElementById('edit-media-type');
    if (mediaTypeEl) {
        movie.mediaType = typeof normalizeMediaType === 'function' ? normalizeMediaType(mediaTypeEl.value) : mediaTypeEl.value;
    }

    const year = parseInt(document.getElementById('edit-year').value, 10);
    movie.year = isNaN(year) ? null : year;

    const fskValue = document.getElementById('edit-fsk').value;
    movie.fsk = typeof parseFskSelectValue === 'function'
        ? parseFskSelectValue(fskValue)
        : (fskValue === '' ? 'unknown' : (fskValue === 'none' ? 'none' : parseInt(fskValue, 10)));

    const genresText = document.getElementById('edit-genres').value.trim();
    movie.genres = genresText
        ? genresText.split(',').map(g => toSwissGerman(g.trim())).filter(g => g)
        : [];

    movie.director = document.getElementById('edit-director').value.trim();
    movie.note = document.getElementById('edit-note').value.trim();
    movie.externalUrl = safeExtUrl;
    movie.posterUrl = safePosterUrl;

    // Wenn bei einem manuellen Eintrag eine gültige TMDB-URL eingefügt wurde, automatisch verknüpfen (Anzeigename bleibt erhalten!)
    let autoLinkedFromExt = false;
    if (!hadTmdbId && safeExtUrl && typeof parseTmdbUrl === 'function') {
        const parsedExt = parseTmdbUrl(safeExtUrl);
        if (parsedExt.isTmdb && parsedExt.id) {
            movie.id = parsedExt.id;
            movie.mediaType = parsedExt.mediaType;
            movie.externalUrl = parsedExt.cleanUrl;
            movie.source = 'tmdb';
            delete movie.tmdbLookupFailed;
            autoLinkedFromExt = true;
            try {
                const details = parsedExt.mediaType === 'tv'
                    ? await getTvDetailsFromTmdb(parsedExt.id)
                    : await getMovieDetailsFromTmdb(parsedExt.id);
                if (details) {
                    if (details.title) {
                        movie.tmdbTitle = details.title;
                        movie.customTitle = !!(movie.title && movie.title !== details.title);
                    }
                    if (!movie.title) movie.title = details.title;
                    if (!movie.originalTitle && details.originalTitle) movie.originalTitle = details.originalTitle;
                    if (!movie.year && details.year) movie.year = details.year;
                    if ((movie.fsk === 'unknown' || movie.fsk == null) && details.fsk && details.fsk !== 'unknown') movie.fsk = details.fsk;
                    if ((!movie.genres || !movie.genres.length) && details.genres && details.genres.length) movie.genres = details.genres;
                    if (!movie.director && details.director) movie.director = details.director;
                    if (!movie.runtime && details.runtime) movie.runtime = details.runtime;
                    if (!movie.posterUrl && details.posterUrl) movie.posterUrl = details.posterUrl;
                    if (!movie.overviewDe && details.overviewDe) movie.overviewDe = details.overviewDe;
                    if (!movie.imdbId && details.imdbId) movie.imdbId = details.imdbId;
                    if (!movie.voteAverage && details.voteAverage) movie.voteAverage = details.voteAverage;
                    if (movie.collectionId == null && details.collectionId != null) movie.collectionId = details.collectionId;
                    if (!movie.collectionName && details.collectionName) movie.collectionName = details.collectionName;
                }
            } catch (e) {}
        }
    }

    if (editDtddDraft) {
        document.querySelectorAll('#edit-trigger-list input[type="checkbox"]').forEach(cb => {
            const t = editDtddDraft.triggers[parseInt(cb.dataset.idx, 10)];
            if (t) t.enabled = cb.checked;
        });
        movie.dtddTriggers = editDtddDraft.triggers;
        movie.dtddMediaId = editDtddDraft.mediaId;
        movie.dtddUrl = editDtddDraft.url;
        movie.dtddSearchUrl = editDtddDraft.searchUrl;
        movie.dtddStatus = editDtddDraft.reason;
        movie.dtddFetchedAt = editDtddDraft.fetchedAt;
    }
    movie.customTriggers = document.getElementById('edit-custom-triggers').value
        .split(',').map(t => toSwissGerman(t.trim())).filter(t => t);
    movie.triggersChecked = document.getElementById('edit-triggers-checked').checked;

    const shelfValue = document.getElementById('edit-shelf').value;
    movie.shelfCategory = shelfValue || null;
    if (typeof ensureManualEntryDefaults === 'function') ensureManualEntryDefaults(movie);
    stampMovieEditor(movie, 'edited');
    delete movie._syncKey;

    saveMovies(movies);
    if (typeof syncOnMoviesUpserted === 'function') syncOnMoviesUpserted([movie], previousSyncKey);
    applyFilters();
    showToast(autoLinkedFromExt
        ? (typeof t === 'function' ? t('relink_success_toast', 'Mit TMDB verknüpft: „{title}“', { title: movie.title }) : `Mit TMDB verknüpft: „${movie.title}“`)
        : 'Eintrag aktualisiert.');

    editingMovieIndex = -1;
    editDtddDraft = null;
    document.getElementById('edit-dialog').close();
}

async function relinkCurrentEditEntry() {
    if (typeof guardWriteAction === 'function' && !guardWriteAction()) return;
    if (editingMovieIndex < 0 || !movies[editingMovieIndex]) return;

    const movie = movies[editingMovieIndex];
    const queryEl = document.getElementById('edit-relink-query');
    const statusEl = document.getElementById('edit-relink-status');
    const btnEl = document.getElementById('edit-relink-btn');
    const preserveMissingOnly = document.getElementById('edit-relink-preserve')?.checked !== false;
    const rawQuery = (queryEl?.value || '').trim()
        || document.getElementById('edit-external-url')?.value.trim()
        || document.getElementById('edit-title')?.value.trim()
        || movie.title;
    const prefMedia = document.getElementById('edit-media-type')?.value || movie.mediaType || 'movie';

    if (!rawQuery) return;
    if (btnEl) btnEl.disabled = true;
    if (statusEl) statusEl.textContent = '⏳ TMDB…';

    try {
        const details = await lookupTmdbEntry(rawQuery, prefMedia);
        if (!details || !details.id) {
            const notFoundMsg = typeof t === 'function' ? t('relink_not_found_toast', 'Kein passender TMDB-Eintrag gefunden.') : 'Kein passender TMDB-Eintrag gefunden.';
            if (statusEl) statusEl.textContent = notFoundMsg;
            showToast(notFoundMsg);
            return;
        }

        const dupIdx = movies.findIndex((m, idx) =>
            idx !== editingMovieIndex
            && m.id != null
            && String(m.id) === String(details.id)
            && (typeof normalizeMediaType === 'function' ? normalizeMediaType(m.mediaType) : 'movie') === details.mediaType
        );
        if (dupIdx >= 0) {
            const dupMsg = typeof t === 'function'
                ? t('relink_duplicate_confirm', 'Ein Eintrag mit dieser TMDB-ID ist bereits in deiner Liste. Trotzdem verknüpfen?')
                : 'Ein Eintrag mit dieser TMDB-ID ist bereits in deiner Liste. Trotzdem verknüpfen?';
            if (!confirm(dupMsg)) {
                if (statusEl) statusEl.textContent = '';
                return;
            }
        }

        const previousSyncKey = movie._syncKey || (typeof computeMovieSyncKey === 'function' ? computeMovieSyncKey(movie) : '');
        movie.id = details.id;
        movie.mediaType = details.mediaType;
        movie.source = 'tmdb';
        delete movie.tmdbLookupFailed;
        if (details.externalUrl) movie.externalUrl = details.externalUrl;

        if (details.title) movie.tmdbTitle = details.title;

        if (!preserveMissingOnly) {
            if (!movie.customTitle) {
                movie.title = details.title || movie.title;
            }
            movie.originalTitle = details.originalTitle || movie.originalTitle;
            movie.year = details.year || movie.year;
            if (details.fsk && details.fsk !== 'unknown') movie.fsk = details.fsk;
            if (details.genres && details.genres.length) movie.genres = details.genres;
            if (details.director) movie.director = details.director;
            if (details.runtime) movie.runtime = details.runtime;
            if (details.posterUrl) movie.posterUrl = details.posterUrl;
            if (details.overviewDe) movie.overviewDe = details.overviewDe;
            if (details.imdbId) movie.imdbId = details.imdbId;
            if (details.voteAverage) movie.voteAverage = details.voteAverage;
            movie.collectionId = details.collectionId ?? movie.collectionId ?? null;
            movie.collectionName = details.collectionName ?? movie.collectionName ?? null;
        } else {
            if (!movie.title) movie.title = details.title;
            if (movie.title && details.title && movie.title !== details.title) {
                movie.customTitle = true;
            }
            if (!movie.originalTitle && details.originalTitle) movie.originalTitle = details.originalTitle;
            if (!movie.year && details.year) movie.year = details.year;
            if ((movie.fsk === 'unknown' || movie.fsk == null) && details.fsk && details.fsk !== 'unknown') movie.fsk = details.fsk;
            if ((!movie.genres || !movie.genres.length) && details.genres && details.genres.length) movie.genres = details.genres;
            if (!movie.director && details.director) movie.director = details.director;
            if (!movie.runtime && details.runtime) movie.runtime = details.runtime;
            if (!movie.posterUrl && details.posterUrl) movie.posterUrl = details.posterUrl;
            if (!movie.overviewDe && details.overviewDe) movie.overviewDe = details.overviewDe;
            if (!movie.imdbId && details.imdbId) movie.imdbId = details.imdbId;
            if (!movie.voteAverage && details.voteAverage) movie.voteAverage = details.voteAverage;
            if (movie.collectionId == null && details.collectionId != null) movie.collectionId = details.collectionId;
            if (!movie.collectionName && details.collectionName) movie.collectionName = details.collectionName;
        }

        document.getElementById('edit-title').value = movie.title || '';
        renderEditTitleHint(movie);
        const mtEl = document.getElementById('edit-media-type');
        if (mtEl) mtEl.value = movie.mediaType || 'movie';
        document.getElementById('edit-year').value = movie.year || '';
        document.getElementById('edit-fsk').value = (movie.fsk == null || movie.fsk === 'unknown' || movie.fsk === '') ? '' : String(movie.fsk);
        document.getElementById('edit-genres').value = (movie.genres || []).join(', ');
        document.getElementById('edit-director').value = movie.director || '';
        const extEl = document.getElementById('edit-external-url');
        if (extEl) extEl.value = movie.externalUrl || '';
        const postEl = document.getElementById('edit-poster-url');
        if (postEl) postEl.value = movie.posterUrl || '';

        stampMovieEditor(movie, 'edited');
        delete movie._syncKey;
        saveMovies(movies);
        if (typeof syncOnMoviesUpserted === 'function') syncOnMoviesUpserted([movie], previousSyncKey);
        applyFilters();

        const okMsg = typeof t === 'function'
            ? t('relink_success_toast', 'Mit TMDB verknüpft: „{title}“', { title: movie.title })
            : `Mit TMDB verknüpft: „${movie.title}“`;
        if (statusEl) statusEl.textContent = `✓ ${okMsg}`;
        showToast(okMsg);
    } finally {
        if (btnEl) btnEl.disabled = false;
    }
}

function openManualEntryDialog(prefill = {}) {
    if (typeof guardWriteAction === 'function' && !guardWriteAction()) return;
    const dialog = document.getElementById('manual-entry-dialog');
    if (!dialog) return;

    const opts = (prefill && typeof prefill === 'object') ? prefill : {};
    const titleEl = document.getElementById('manual-title');
    if (titleEl) titleEl.value = opts.title || '';
    const mediaEl = document.getElementById('manual-media-type');
    if (mediaEl) mediaEl.value = typeof normalizeMediaType === 'function' ? normalizeMediaType(opts.mediaType) : 'movie';
    const yearEl = document.getElementById('manual-year');
    if (yearEl) yearEl.value = opts.year || '';
    const fskEl = document.getElementById('manual-fsk');
    if (fskEl) fskEl.value = (opts.fsk != null && opts.fsk !== 'unknown') ? String(opts.fsk) : '';
    const genresEl = document.getElementById('manual-genres');
    if (genresEl) genresEl.value = Array.isArray(opts.genres) ? opts.genres.join(', ') : (opts.genres || '');
    const dirEl = document.getElementById('manual-director');
    if (dirEl) dirEl.value = opts.director || '';
    const noteEl = document.getElementById('manual-note');
    if (noteEl) noteEl.value = opts.note || '';
    const extEl = document.getElementById('manual-external-url');
    if (extEl) extEl.value = opts.externalUrl || '';
    const posterEl = document.getElementById('manual-poster-url');
    if (posterEl) posterEl.value = opts.posterUrl || '';
    const customTrEl = document.getElementById('manual-custom-triggers');
    if (customTrEl) customTrEl.value = Array.isArray(opts.customTriggers) ? opts.customTriggers.join(', ') : '';

    const shelfSelect = document.getElementById('manual-shelf');
    if (shelfSelect) {
        const shelfNoneLabel = typeof t === 'function' ? t('edit_shelf_none', 'Nicht zugeordnet') : 'Nicht zugeordnet';
        shelfSelect.innerHTML = `<option value="">${escapeHtml(shelfNoneLabel)}</option>`;
        for (const cat of getShelfCategories()) {
            const option = document.createElement('option');
            option.value = cat;
            option.textContent = cat;
            if (opts.shelfCategory === cat) option.selected = true;
            shelfSelect.appendChild(option);
        }
    }

    openModalOverlay(dialog);
    dialog.scrollTop = 0;
    if (titleEl) titleEl.focus({ preventScroll: true });
}

function handleManualEntrySubmit(event) {
    event.preventDefault();
    if (typeof guardWriteAction === 'function' && !guardWriteAction()) return;

    const title = (document.getElementById('manual-title')?.value || '').trim();
    if (!title) return;

    const extRaw = (document.getElementById('manual-external-url')?.value || '').trim();
    const posterRaw = (document.getElementById('manual-poster-url')?.value || '').trim();
    const safeExt = extRaw ? (typeof sanitizeExternalUrl === 'function' ? sanitizeExternalUrl(extRaw) : extRaw) : null;
    const safePoster = posterRaw ? (typeof sanitizeExternalUrl === 'function' ? sanitizeExternalUrl(posterRaw) : posterRaw) : null;

    if ((extRaw && !safeExt) || (posterRaw && !safePoster)) {
        const errMsg = typeof t === 'function' ? t('relink_invalid_url_toast', 'Ungültige URL: Nur sichere https://-Links sind erlaubt.') : 'Ungültige URL: Nur sichere https://-Links sind erlaubt.';
        showToast(errMsg);
        return;
    }

    const mediaType = typeof normalizeMediaType === 'function'
        ? normalizeMediaType(document.getElementById('manual-media-type')?.value)
        : 'movie';
    const parsedYear = parseInt(document.getElementById('manual-year')?.value, 10);
    const fskVal = document.getElementById('manual-fsk')?.value || '';
    const genresRaw = (document.getElementById('manual-genres')?.value || '').trim();
    const genres = genresRaw ? genresRaw.split(',').map(g => toSwissGerman(g.trim())).filter(Boolean) : [];
    const customRaw = (document.getElementById('manual-custom-triggers')?.value || '').trim();
    const customTriggers = customRaw ? customRaw.split(',').map(x => toSwissGerman(x.trim())).filter(Boolean) : [];
    const shelfCategory = document.getElementById('manual-shelf')?.value || null;

    const entry = ensureManualEntryDefaults({
        id: null,
        mediaType,
        title,
        originalTitle: '',
        year: isNaN(parsedYear) ? null : parsedYear,
        fsk: typeof parseFskSelectValue === 'function'
            ? parseFskSelectValue(fskVal)
            : (fskVal === '' ? 'unknown' : (fskVal === 'none' ? 'none' : parseInt(fskVal, 10))),
        genres,
        director: (document.getElementById('manual-director')?.value || '').trim(),
        runtime: null,
        voteAverage: 0,
        shelfCategory,
        note: (document.getElementById('manual-note')?.value || '').trim(),
        posterUrl: safePoster,
        externalUrl: safeExt,
        dtddTriggers: [],
        customTriggers,
        triggersChecked: false,
        dtddSearchUrl: buildDtddSearchUrl(title),
        source: 'manual'
    });
    if (typeof stampMovieEditor === 'function') stampMovieEditor(entry, 'added');

    movies.push(entry);
    saveMovies(movies);
    if (typeof syncOnMoviesUpserted === 'function') syncOnMoviesUpserted([entry]);
    applyFilters();
    document.getElementById('manual-entry-dialog').close();
    showToast(`„${entry.title}“ manuell hinzugefügt.`);
}

function deleteMovie(index) {
    if (typeof guardWriteAction === 'function' && !guardWriteAction()) return;
    const removed = movies[index];
    if (!removed) return;

    movies.splice(index, 1);
    selectedMovies.delete(removed);
    saveMovies(movies);
    if (typeof syncOnMovieDeleted === 'function') syncOnMovieDeleted(removed);
    applyFilters();

    showToast(`"${removed.title}" gelöscht.`, {
        label: 'Rückgängig',
        durationMs: 10000,
        onClick: () => {
            if (typeof guardWriteAction === 'function' && !guardWriteAction()) return;
            const insertAt = Math.min(Math.max(0, index), movies.length);
            movies.splice(insertAt, 0, removed);
            saveMovies(movies);
            if (typeof syncOnMoviesUpserted === 'function') syncOnMoviesUpserted([removed]);
            applyFilters();
            showToast(`"${removed.title}" wiederhergestellt.`);
        }
    });
}

async function refetchMissingImpl() {
    if (typeof guardWriteAction === 'function' && !guardWriteAction()) return;
    const missing = movies.filter(m =>
        (m.fsk === 'unknown' || !m.year)
        && (typeof normalizeMediaType !== 'function' || normalizeMediaType(m.mediaType) !== 'other')
    );

    if (missing.length === 0) {
        showToast('Alle Filme haben vollständige Informationen.');
        return;
    }

    try {
        showToast(`Suche fehlende Infos für ${missing.length} Einträge...`);

        const syncedUpdates = [];
        for (let i = 0; i < missing.length; i++) {
            const orig = missing[i];
            updateProgress((i + 1) / missing.length);
            const mType = typeof normalizeMediaType === 'function' ? normalizeMediaType(orig.mediaType) : 'movie';
            let fresh = null;
            if (orig.id != null) {
                fresh = mType === 'tv'
                    ? await getTvDetailsFromTmdb(orig.id)
                    : await getMovieDetailsFromTmdb(orig.id);
            } else {
                fresh = mType === 'tv'
                    ? await lookupTmdbEntry(orig.title, 'tv')
                    : await fetchMovie(orig.title);
            }
            if (fresh && fresh.id != null) {
                const prevKey = orig._syncKey || (typeof computeMovieSyncKey === 'function' ? computeMovieSyncKey(orig) : '');
                const mainIdx = movies.indexOf(orig);
                if (mainIdx >= 0) {
                    const merged = {
                        ...orig,
                        id: fresh.id,
                        mediaType: fresh.mediaType || mType,
                        title: orig.title || fresh.title,
                        tmdbTitle: orig.tmdbTitle || fresh.title || undefined,
                        originalTitle: orig.originalTitle || fresh.originalTitle,
                        year: orig.year || fresh.year,
                        fsk: (orig.fsk === 'unknown' || orig.fsk == null) ? fresh.fsk : orig.fsk,
                        genres: (orig.genres && orig.genres.length) ? orig.genres : (fresh.genres || []),
                        director: orig.director || fresh.director || '',
                        runtime: orig.runtime || fresh.runtime || null,
                        posterUrl: orig.posterUrl || fresh.posterUrl || null,
                        externalUrl: orig.externalUrl || fresh.externalUrl || null,
                        overviewDe: orig.overviewDe || fresh.overviewDe || '',
                        imdbId: orig.imdbId || fresh.imdbId || null,
                        source: fresh.source || 'tmdb'
                    };
                    delete merged.tmdbLookupFailed;
                    delete merged._syncKey;
                    movies[mainIdx] = merged;
                    if (prevKey && typeof syncOnMoviesUpserted === 'function') {
                        const nextKey = computeMovieSyncKey(merged);
                        if (prevKey !== nextKey) {
                            syncOnMoviesUpserted([merged], prevKey);
                        } else {
                            syncedUpdates.push(merged);
                        }
                    } else {
                        syncedUpdates.push(merged);
                    }
                }
            }
        }

        hideProgress();

        saveMovies(movies);
        if (typeof syncOnMoviesUpserted === 'function' && syncedUpdates.length) syncOnMoviesUpserted(syncedUpdates);
        applyFilters();
        showToast('Fehlende Infos aktualisiert.');
    } catch (error) {
        hideProgress();
        showToast(`Fehler: ${error.message}`);
    }
}

function removeDuplicates() {
    if (typeof guardWriteAction === 'function' && !guardWriteAction()) return;
    if (movies.length === 0) return;

    const prevSnapshot = movies.slice();
    const seen = new Set();
    let duplicatesFound = 0;
    const removedDups = [];

    const uniqueMovies = movies.filter(movie => {
        const mType = typeof normalizeMediaType === 'function' ? normalizeMediaType(movie.mediaType) : 'movie';
        const key = `${mType}|${(movie.title || '').trim().toLowerCase()}|${movie.year || ''}`;
        if (seen.has(key)) {
            duplicatesFound++;
            removedDups.push(movie);
            return false;
        }
        seen.add(key);
        return true;
    });

    if (duplicatesFound === 0) {
        showToast('Keine Duplikate gefunden.');
        return;
    }

    for (const dup of removedDups) selectedMovies.delete(dup);
    movies = uniqueMovies;
    saveMovies(movies);
    if (typeof syncOnCollectionReplaced === 'function' && typeof computeMovieSyncKey === 'function') {
        const keptKeys = new Set(uniqueMovies.map(m => computeMovieSyncKey(m)));
        const orphaned = removedDups.filter(m => !keptKeys.has(computeMovieSyncKey(m)));
        syncOnCollectionReplaced(orphaned, []);
    }
    applyFilters();

    showToast(`${duplicatesFound} Duplikat(e) entfernt.`, {
        label: 'Rückgängig',
        durationMs: 10000,
        onClick: () => {
            if (typeof guardWriteAction === 'function' && !guardWriteAction()) return;
            movies = prevSnapshot.slice();
            saveMovies(movies);
            if (typeof syncOnMoviesUpserted === 'function') syncOnMoviesUpserted(removedDups);
            applyFilters();
            showToast('Entfernte Duplikate wiederhergestellt.');
        }
    });
}

function clearAll() {
    if (typeof guardWriteAction === 'function' && !guardWriteAction()) return;
    if (movies.length === 0) return;

    if (!confirm(`Möchtest du wirklich alle ${movies.length} Filme löschen?`)) return;

    const prev = movies.slice();
    movies = [];
    selectedMovies.clear();
    saveMovies(movies);
    if (typeof syncOnCollectionReplaced === 'function') syncOnCollectionReplaced(prev, []);
    applyFilters();

    showToast('Alle Filme gelöscht.', {
        label: 'Rückgängig',
        durationMs: 10000,
        onClick: () => {
            if (typeof guardWriteAction === 'function' && !guardWriteAction()) return;
            movies = prev.slice();
            saveMovies(movies);
            if (typeof syncOnMoviesUpserted === 'function') syncOnMoviesUpserted(movies);
            applyFilters();
            showToast(`${movies.length} Filme wiederhergestellt.`);
        }
    });
}

// ===================================================================
// Zufallsfilm ("Pick a Movie" Randomizer)
// ===================================================================

function pickRandomMovie() {
    if (!Array.isArray(filteredMovies) || filteredMovies.length === 0) {
        showToast('Keine Filme in der aktuellen Auswahl gefunden.');
        return;
    }

    let pool = filteredMovies;
    if (filteredMovies.length > 1 && currentRandomMovie) {
        const withoutCurrent = filteredMovies.filter(m => m !== currentRandomMovie);
        if (withoutCurrent.length > 0) pool = withoutCurrent;
    }

    const chosen = pool[Math.floor(Math.random() * pool.length)];
    currentRandomMovie = chosen;
    renderRandomMovieDialog(chosen);

    const dialog = document.getElementById('random-movie-dialog');
    if (dialog) dialog.showModal();
}

function rerollRandomMovie() {
    pickRandomMovie();
}

function renderRandomMovieDialog(movie) {
    const container = document.getElementById('random-movie-content');
    if (!container || !movie) return;

    const posterHtml = renderSafePosterHtml(movie, 'random-movie-poster', 'random-movie-poster random-movie-poster-empty');

    const fskClass = typeof getFskBadgeClass === 'function' ? getFskBadgeClass(movie.fsk) : '';
    const fskText = typeof formatFskLabel === 'function' ? formatFskLabel(movie.fsk, true) : 'FSK unbekannt';

    const shelfHtml = movie.shelfCategory
        ? `<span class="shelf-badge">📁 ${escapeHtml(toSwissGerman(movie.shelfCategory))}</span>`
        : '<span class="hint">Kein Regal-Fach</span>';

    const genresHtml = (movie.genres || []).map(g =>
        `<span class="genre-tag">${escapeHtml(toSwissGerman(g))}</span>`
    ).join('');

    const consolidated = typeof getConsolidatedTriggers === 'function' ? getConsolidatedTriggers(movie) : [];
    const customTriggers = movie.customTriggers || [];
    let triggersHtml = '';
    if (consolidated.length === 0 && customTriggers.length === 0) {
        const statusText = movie.dtddStatus === 'ok'
            ? (typeof t === 'function' ? t('trigger_none_confirmed', 'Keine bestätigten Trigger') : 'Keine bestätigten Triggerwarnungen auf DoesTheDogDie.')
            : (getDtddStatusText(movie.dtddStatus) || (typeof t === 'function' ? t('trigger_not_fetched', 'Noch nicht abgerufen') : 'Keine Triggerwarnungen erfasst.'));
        triggersHtml = `<span class="hint">${escapeHtml(statusText)}</span>`;
    } else {
        triggersHtml = `<div class="trigger-badges">${
            consolidated.map(g => `<span class="trigger-badge" title="${escapeHtml(consolidatedTooltip(g))}">⚠ ${escapeHtml(g.parent)}${g.items.length > 1 ? ` (${g.items.length})` : ''}</span>`).join('')
        }${
            customTriggers.map(ct => `<span class="trigger-badge custom">📝 ${escapeHtml(toSwissGerman(ct))}</span>`).join('')
        }</div>`;
    }

    const subtitleParts = [];
    if (movie.originalTitle && movie.originalTitle !== movie.title) subtitleParts.push(movie.originalTitle);
    if (movie.director) subtitleParts.push(`Regie: ${movie.director}`);
    if (movie.runtime) subtitleParts.push(`${movie.runtime} Min.`);

    container.innerHTML = `
        <div class="random-movie-card">
            ${posterHtml}
            <div class="random-movie-info">
                <div class="random-movie-title">${escapeHtml(movie.title)}${movie.year ? ` (${movie.year})` : ''}</div>
                ${renderEntryBadgesHtml(movie)}
                ${subtitleParts.length ? `<div class="random-movie-subtitle">${escapeHtml(toSwissGerman(subtitleParts.join(' · ')))}</div>` : ''}
                <div class="random-movie-badges">
                    <span class="fsk-badge ${fskClass}">${escapeHtml(fskText)}</span>
                    ${shelfHtml}
                    ${genresHtml}
                </div>
                ${movie.note ? `<div class="random-movie-meta"><b>Notiz:</b> ${escapeHtml(toSwissGerman(movie.note))}</div>` : ''}
                <div class="random-movie-triggers">
                    <div class="random-movie-triggers-label">Triggerwarnungen (Auswahl aus ${filteredMovies.length} passenden Filmen):</div>
                    ${triggersHtml}
                </div>
            </div>
        </div>
    `;

    const editBtn = document.getElementById('random-movie-edit-btn');
    if (editBtn) {
        editBtn.disabled = typeof isSyncReadOnly === 'function' && isSyncReadOnly();
    }
}

function editRandomMovie() {
    if (!currentRandomMovie) return;
    if (typeof guardWriteAction === 'function' && !guardWriteAction()) return;
    const idx = movies.indexOf(currentRandomMovie);
    const dialog = document.getElementById('random-movie-dialog');
    if (dialog) dialog.close();
    if (idx >= 0) editMovie(idx);
}

// ===================================================================
// Filmbeschreibung & Lokalisierter Trailer (Klick auf Filmtitel, de-CH / en)
// ===================================================================

let currentDescriptionState = {};

function buildMovieTrailerSectionHtml(state) {
    if (typeof settings !== 'undefined' && settings && settings.showTrailersInDetails === false) {
        return '';
    }

    const heading = typeof t === 'function' ? t('movie_trailer_heading', 'Trailer') : 'Trailer';
    const hideLabel = typeof t === 'function' ? t('movie_trailer_hide_btn', '✕ Entfernen') : '✕ Entfernen';

    let fallbackBanner = '';
    if (state.trailerFallbackFromLang === 'de-CH') {
        const note = typeof t === 'function'
            ? t('movie_trailer_fallback_en', 'Hinweis: Kein deutscher Trailer auf TMDB – englischer Trailer wird verwendet.')
            : 'Hinweis: Kein deutscher Trailer auf TMDB – englischer Trailer wird verwendet.';
        fallbackBanner = `<div class="movie-desc-fallback-note">${escapeHtml(note)}</div>`;
    } else if (state.trailerFallbackFromLang === 'en') {
        const note = typeof t === 'function'
            ? t('movie_trailer_fallback_de', 'Note: No English trailer on TMDB – using the German trailer.')
            : 'Note: No English trailer on TMDB – using the German trailer.';
        fallbackBanner = `<div class="movie-desc-fallback-note">${escapeHtml(note)}</div>`;
    }

    let bodyHtml = '';
    if (state.trailerLoading) {
        const loadingText = typeof t === 'function' ? t('movie_trailer_loading', 'Trailer wird gesucht…') : 'Trailer wird gesucht…';
        bodyHtml = `<div class="movie-desc-loading">${escapeHtml(loadingText)}</div>`;
    } else if (state.trailerKey && /^[A-Za-z0-9_-]{6,20}$/.test(state.trailerKey)) {
        const ytUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(state.trailerKey)}`;
        const playLabel = typeof t === 'function' ? t('movie_trailer_play_btn', '▶ Trailer abspielen') : '▶ Trailer abspielen';
        const openYtLabel = typeof t === 'function' ? t('movie_trailer_open_yt', 'Auf YouTube öffnen ↗') : 'Auf YouTube öffnen ↗';
        const titleLine = state.trailerName
            ? `<div class="movie-trailer-title">${escapeHtml(state.trailerName)}</div>`
            : '';

        if (state.trailerPlaying) {
            const embedUrl = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(state.trailerKey)}?autoplay=1&rel=0&playsinline=1`;
            const fallbackHint = typeof t === 'function'
                ? t('movie_trailer_fallback_hint', 'Falls die Einbettung eingeschränkt ist, öffne den Trailer direkt auf YouTube.')
                : 'Falls die Einbettung eingeschränkt ist, öffne den Trailer direkt auf YouTube.';
            bodyHtml = `
                ${titleLine}
                <div class="movie-trailer-embed-wrap" id="movie-trailer-player-wrap">
                    <iframe class="movie-trailer-iframe" src="${escapeHtml(embedUrl)}" title="${escapeHtml(state.trailerName || heading)}" referrerpolicy="strict-origin-when-cross-origin" allow="fullscreen; encrypted-media; picture-in-picture; autoplay" allowfullscreen playsinline></iframe>
                </div>
                <div class="movie-trailer-actions">
                    <a href="${escapeHtml(ytUrl)}" target="_blank" rel="noopener" class="btn btn-small btn-outline">${escapeHtml(openYtLabel)}</a>
                </div>
                <p class="movie-trailer-fallback-hint">${escapeHtml(fallbackHint)}</p>
            `;
        } else {
            bodyHtml = `
                ${titleLine}
                <div class="movie-trailer-actions" id="movie-trailer-player-wrap">
                    <button type="button" id="movie-trailer-play-btn" class="btn btn-small btn-primary" onclick="playCurrentMovieTrailer()">${escapeHtml(playLabel)}</button>
                    <a href="${escapeHtml(ytUrl)}" target="_blank" rel="noopener" class="btn btn-small btn-outline">${escapeHtml(openYtLabel)}</a>
                </div>
            `;
        }
    } else {
        const emptyText = typeof t === 'function' ? t('movie_trailer_empty', 'Kein Trailer in der gewählten Sprache verfügbar.') : 'Kein Trailer in der gewählten Sprache verfügbar.';
        bodyHtml = `<div class="movie-desc-empty">${escapeHtml(emptyText)}</div>`;
    }

    return `
        <div class="movie-trailer-section" id="movie-trailer-section">
            <div class="movie-desc-heading">
                <span>🎬 ${escapeHtml(heading)}</span>
                <button type="button" id="movie-trailer-hide-btn" class="movie-trailer-hide-btn" onclick="removeTrailerFromDetails()">${escapeHtml(hideLabel)}</button>
            </div>
            ${fallbackBanner}
            ${bodyHtml}
        </div>
    `;
}

function renderMovieDescriptionDialog(movie, state = {}) {
    const container = document.getElementById('movie-desc-content');
    if (!container || !movie) return;

    currentDescriptionState = { ...state };
    const lang = typeof getAppLanguage === 'function' ? getAppLanguage() : 'de-CH';
    const posterHtml = renderSafePosterHtml(movie, 'random-movie-poster', 'random-movie-poster random-movie-poster-empty');

    const fskClass = typeof getFskBadgeClass === 'function' ? getFskBadgeClass(movie.fsk) : '';
    const fskText = typeof formatFskLabel === 'function' ? formatFskLabel(movie.fsk, true) : 'FSK unbekannt';

    const shelfNoneLabel = typeof t === 'function' ? t('movie_desc_shelf_none', 'Kein Regal-Fach') : 'Kein Regal-Fach';
    const shelfHtml = movie.shelfCategory
        ? `<span class="shelf-badge">📁 ${escapeHtml(toSwissGerman(movie.shelfCategory))}</span>`
        : `<span class="hint">${escapeHtml(shelfNoneLabel)}</span>`;

    const genresList = Array.isArray(movie.genres) ? movie.genres : [];
    const genresHtml = genresList.map(g =>
        `<span class="genre-tag">${escapeHtml(toSwissGerman(g))}</span>`
    ).join('');

    const subtitleParts = [];
    if (movie.originalTitle && movie.originalTitle !== movie.title) subtitleParts.push(movie.originalTitle);
    if (movie.tmdbTitle && movie.tmdbTitle !== movie.title && movie.tmdbTitle !== movie.originalTitle) {
        const tmdbTitleText = typeof t === 'function'
            ? t('movie_desc_tmdb_title_prefix', 'TMDB: {title}', { title: movie.tmdbTitle })
            : `TMDB: ${movie.tmdbTitle}`;
        subtitleParts.push(tmdbTitleText);
    }
    if (movie.director) {
        const dirText = typeof t === 'function'
            ? t('movie_desc_director_prefix', 'Regie: {director}', { director: movie.director })
            : `Regie: ${movie.director}`;
        subtitleParts.push(dirText);
    }
    if (movie.runtime) {
        const rtText = typeof t === 'function'
            ? t('movie_desc_runtime_suffix', '{min} Min.', { min: movie.runtime })
            : `${movie.runtime} Min.`;
        subtitleParts.push(rtText);
    }
    if (movie.voteAverage > 0) {
        subtitleParts.push(`★ ${(movie.voteAverage * 10).toFixed(0)}/100`);
    }

    const overviewHeading = typeof t === 'function'
        ? t('movie_desc_overview_heading', 'Beschreibung / Handlung')
        : 'Beschreibung / Handlung';

    let sourceBadge = '';
    if (state.source === 'tmdb') {
        sourceBadge = typeof t === 'function' ? t('movie_desc_source_tmdb', 'Quelle: TMDB') : 'Quelle: TMDB';
    } else if (state.source === 'wikipedia') {
        sourceBadge = typeof t === 'function' ? t('movie_desc_source_wiki', 'Quelle: Wikipedia') : 'Quelle: Wikipedia';
    }

    let fallbackBanner = '';
    if (state.fallbackFromLang === 'de-CH') {
        const note = typeof t === 'function'
            ? t('movie_desc_fallback_en', 'Hinweis: Auf TMDB ist aktuell keine deutsche Beschreibung hinterlegt – englische Beschreibung wird angezeigt.')
            : 'Hinweis: Auf TMDB ist aktuell keine deutsche Beschreibung hinterlegt – englische Beschreibung wird angezeigt.';
        fallbackBanner = `<div class="movie-desc-fallback-note">${escapeHtml(note)}</div>`;
    } else if (state.fallbackFromLang === 'en') {
        const note = typeof t === 'function'
            ? t('movie_desc_fallback_de', 'Note: No English overview is available on TMDB yet – showing the German overview.')
            : 'Note: No English overview is available on TMDB yet – showing the German overview.';
        fallbackBanner = `<div class="movie-desc-fallback-note">${escapeHtml(note)}</div>`;
    }

    let descriptionBody = '';
    if (state.loading) {
        const loadingText = typeof t === 'function' ? t('movie_desc_loading', 'Filmbeschreibung wird geladen…') : 'Filmbeschreibung wird geladen…';
        descriptionBody = `<div class="movie-desc-loading">${escapeHtml(loadingText)}</div>`;
    } else if (state.text && String(state.text).trim()) {
        const cleanText = lang === 'de-CH' && state.langUsed !== 'en'
            ? toSwissGerman(String(state.text).trim())
            : String(state.text).trim();
        descriptionBody = `<div class="movie-desc-text">${escapeHtml(cleanText)}</div>`;
    } else {
        const emptyText = typeof t === 'function'
            ? t('movie_desc_empty', 'Keine Filmbeschreibung in der gewählten Sprache verfügbar.')
            : 'Keine Filmbeschreibung in der gewählten Sprache verfügbar.';
        descriptionBody = `<div class="movie-desc-empty">${escapeHtml(emptyText)}</div>`;
    }

    const trailerSectionHtml = buildMovieTrailerSectionHtml(state);

    const triggersLabel = typeof t === 'function' ? t('movie_desc_triggers_label', 'Triggerwarnungen') : 'Triggerwarnungen';
    const consolidated = typeof getConsolidatedTriggers === 'function' ? getConsolidatedTriggers(movie) : [];
    const customTriggers = Array.isArray(movie.customTriggers) ? movie.customTriggers : [];
    let triggersHtml = '';
    if (consolidated.length > 0 || customTriggers.length > 0) {
        triggersHtml = `
            <div class="random-movie-triggers">
                <div class="random-movie-triggers-label">${escapeHtml(triggersLabel)}:</div>
                <div class="trigger-badges">${
                    consolidated.map(g => `<span class="trigger-badge" title="${escapeHtml(consolidatedTooltip(g))}">⚠ ${escapeHtml(g.parent)}${g.items.length > 1 ? ` (${g.items.length})` : ''}</span>`).join('')
                }${
                    customTriggers.map(ct => `<span class="trigger-badge custom">📝 ${escapeHtml(toSwissGerman(ct))}</span>`).join('')
                }</div>
            </div>
        `;
    }

    const externalActions = [];
    const safeExt = typeof sanitizeExternalUrl === 'function' ? sanitizeExternalUrl(movie.externalUrl) : null;
    if (movie.id != null && typeof buildTmdbMovieLink === 'function') {
        const tmdbUrlStr = buildTmdbMovieLink(movie).url;
        const openTmdbLabel = typeof t === 'function' ? t('fallback_open_tmdb_link', 'Auf TMDB öffnen ↗') : 'Auf TMDB öffnen ↗';
        externalActions.push(`<a href="${escapeHtml(tmdbUrlStr)}" target="_blank" rel="noopener" class="btn btn-small btn-outline">${escapeHtml(openTmdbLabel)}</a>`);
    } else {
        if (safeExt) {
            const openExtLabel = typeof t === 'function' ? t('fallback_open_external_link', 'Externen Link öffnen ↗') : 'Externen Link öffnen ↗';
            externalActions.push(`<a href="${escapeHtml(safeExt)}" target="_blank" rel="noopener" class="btn btn-small btn-outline">${escapeHtml(openExtLabel)}</a>`);
        }
        const canEdit = !(typeof isSyncReadOnly === 'function' && isSyncReadOnly());
        if (canEdit) {
            const linkBtnLabel = typeof t === 'function' ? t('fallback_link_tmdb_btn', '🔗 Mit TMDB verknüpfen') : '🔗 Mit TMDB verknüpfen';
            externalActions.push(`<button type="button" onclick="openEditForRelinkFromDescription()" class="btn btn-small btn-outline">${escapeHtml(linkBtnLabel)}</button>`);
        }
    }
    const externalActionsHtml = externalActions.length
        ? `<div class="desc-external-actions">${externalActions.join('')}</div>`
        : '';

    container.innerHTML = `
        <div class="random-movie-card">
            ${posterHtml}
            <div class="random-movie-info">
                <div class="random-movie-title">${escapeHtml(movie.title)}${movie.year ? ` (${movie.year})` : ''}</div>
                ${renderEntryBadgesHtml(movie)}
                ${subtitleParts.length ? `<div class="random-movie-subtitle">${escapeHtml(lang === 'de-CH' ? toSwissGerman(subtitleParts.join(' · ')) : subtitleParts.join(' · '))}</div>` : ''}
                <div class="random-movie-badges">
                    <span class="fsk-badge ${fskClass}">${escapeHtml(fskText)}</span>
                    ${shelfHtml}
                    ${genresHtml}
                </div>
                <div class="movie-desc-section">
                    <div class="movie-desc-heading">
                        <span>${escapeHtml(overviewHeading)}</span>
                        ${sourceBadge ? `<span class="movie-desc-source">${escapeHtml(sourceBadge)}</span>` : ''}
                    </div>
                    ${fallbackBanner}
                    ${descriptionBody}
                    ${externalActionsHtml}
                </div>
                ${trailerSectionHtml}
                ${triggersHtml}
            </div>
        </div>
    `;

    const editBtn = document.getElementById('movie-desc-edit-btn');
    if (editBtn) {
        editBtn.disabled = typeof isSyncReadOnly === 'function' && isSyncReadOnly();
    }
    const reloadBtn = document.getElementById('movie-desc-reload-btn');
    if (reloadBtn) {
        reloadBtn.disabled = !!(state.loading || state.trailerLoading);
    }
}

function openEditForRelinkFromDescription() {
    if (!currentDescriptionMovie) return;
    const idx = movies.indexOf(currentDescriptionMovie);
    if (idx < 0) return;
    const descDialog = document.getElementById('movie-description-dialog');
    if (descDialog && typeof descDialog.close === 'function') {
        descDialog.close();
    }
    editMovie(idx);
    const relinkInput = document.getElementById('edit-relink-query');
    if (relinkInput) {
        relinkInput.focus();
    }
}

function playCurrentMovieTrailer() {
    if (!currentDescriptionMovie || !currentDescriptionState || !currentDescriptionState.trailerKey) return;
    currentDescriptionState.trailerPlaying = true;
    renderMovieDescriptionDialog(currentDescriptionMovie, currentDescriptionState);
}

function stopMovieTrailerPlayback() {
    if (currentDescriptionState) {
        currentDescriptionState.trailerPlaying = false;
    }
    const wrap = document.getElementById('movie-trailer-player-wrap');
    if (wrap && wrap.querySelector && wrap.querySelector('iframe')) {
        wrap.innerHTML = '';
    }
}

function removeTrailerFromDetails() {
    stopMovieTrailerPlayback();
    if (typeof saveSetting === 'function') {
        saveSetting('showTrailersInDetails', false);
    } else if (typeof settings !== 'undefined') {
        settings.showTrailersInDetails = false;
    }
    const check = document.getElementById('show-trailers-check');
    if (check) check.checked = false;
    if (typeof showToast === 'function') {
        const msg = typeof t === 'function'
            ? t('movie_trailer_hidden_toast', 'Trailer ausgeblendet (in Einstellungen wieder aktivierbar).')
            : 'Trailer ausgeblendet (in Einstellungen wieder aktivierbar).';
        showToast(msg);
    }
}

function openModalOverlay(dialog) {
    if (!dialog) return false;
    if (typeof dialog.showModal !== 'function' && typeof initModalOverlays === 'function') {
        initModalOverlays();
    }
    if (typeof dialog.showModal === 'function') {
        dialog.showModal();
        return true;
    }
    dialog.classList.add('open');
    dialog.setAttribute('aria-hidden', 'false');
    dialog.scrollTop = 0;
    if (document.body) document.body.style.overflow = 'hidden';
    return true;
}

async function openMovieDescriptionDialog(index, options = {}) {
    const movie = movies[index];
    if (!movie) return;

    currentDescriptionMovie = movie;
    const requestSeq = ++descriptionDialogRequestSeq;
    const lang = typeof getAppLanguage === 'function' ? getAppLanguage() : 'de-CH';
    const descCacheProp = lang === 'en' ? 'overviewEn' : 'overviewDe';
    const cachedText = (!options.forceRefresh && typeof movie[descCacheProp] === 'string') ? movie[descCacheProp].trim() : '';

    const trailersEnabled = typeof settings === 'undefined' || settings.showTrailersInDetails !== false;
    const trailerCacheProp = lang === 'en' ? 'trailerEn' : 'trailerDe';
    const cachedTrailer = (trailersEnabled && !options.forceRefresh && movie[trailerCacheProp] && typeof movie[trailerCacheProp] === 'object' && movie[trailerCacheProp].key)
        ? movie[trailerCacheProp]
        : null;

    const state = {
        loading: !cachedText,
        text: cachedText,
        langUsed: lang,
        fallbackFromLang: null,
        source: cachedText ? 'tmdb' : '',
        trailerLoading: trailersEnabled && !cachedTrailer && typeof fetchMovieTrailer === 'function',
        trailerKey: cachedTrailer ? String(cachedTrailer.key) : '',
        trailerName: cachedTrailer ? String(cachedTrailer.name || '') : '',
        trailerLangUsed: lang,
        trailerFallbackFromLang: null,
        trailerPlaying: false
    };

    const dialog = document.getElementById('movie-description-dialog');
    try {
        renderMovieDescriptionDialog(movie, state);
    } catch (err) {
        console.error('Fehler beim Rendern der Filmbeschreibung:', err);
        const container = document.getElementById('movie-desc-content');
        if (container) {
            container.innerHTML = `<div class="movie-desc-empty">${escapeHtml(movie.title || '')}</div>`;
        }
    }

    if (dialog && !dialog.classList.contains('open')) {
        openModalOverlay(dialog);
    }

    const tasks = [];

    if (!cachedText) {
        tasks.push((async () => {
            try {
                const result = await fetchMovieDescription(movie, lang, options);
                if (result && result.text) {
                    const targetProp = result.langUsed === 'en' ? 'overviewEn' : 'overviewDe';
                    if (result.source === 'tmdb' || !movie[targetProp]) {
                        movie[targetProp] = result.text;
                    }
                    if (result.tmdbId && !movie.id && movie.source !== 'manual' && !movie.localId && !(typeof isSyncReadOnly === 'function' && isSyncReadOnly())) {
                        const prevKey = movie._syncKey || (typeof computeMovieSyncKey === 'function' ? computeMovieSyncKey(movie) : '');
                        movie.id = result.tmdbId;
                        delete movie._syncKey;
                        if (typeof syncOnMoviesUpserted === 'function') syncOnMoviesUpserted([movie], prevKey);
                    }
                    if (!(typeof isSyncReadOnly === 'function' && isSyncReadOnly())) {
                        saveMovies(movies);
                    }
                }
                if (requestSeq !== descriptionDialogRequestSeq || currentDescriptionMovie !== movie) return;
                state.loading = false;
                state.text = result ? result.text : '';
                state.langUsed = result ? result.langUsed : lang;
                state.fallbackFromLang = result ? result.fallbackFromLang : null;
                state.source = result ? result.source : 'none';
                renderMovieDescriptionDialog(movie, { ...state, trailerPlaying: !!(currentDescriptionState && currentDescriptionState.trailerPlaying) });
            } catch (e) {
                if (requestSeq !== descriptionDialogRequestSeq || currentDescriptionMovie !== movie) return;
                state.loading = false;
                state.text = '';
                state.source = 'none';
                renderMovieDescriptionDialog(movie, { ...state, trailerPlaying: !!(currentDescriptionState && currentDescriptionState.trailerPlaying) });
            }
        })());
    }

    if (trailersEnabled && !cachedTrailer && typeof fetchMovieTrailer === 'function') {
        tasks.push((async () => {
            try {
                const tr = await fetchMovieTrailer(movie, lang, options);
                if (tr && tr.key) {
                    const targetProp = tr.langUsed === 'en' ? 'trailerEn' : 'trailerDe';
                    movie[targetProp] = { key: tr.key, name: tr.name || '' };
                    if (tr.tmdbId && !movie.id && movie.source !== 'manual' && !movie.localId && !(typeof isSyncReadOnly === 'function' && isSyncReadOnly())) {
                        const prevKey = movie._syncKey || (typeof computeMovieSyncKey === 'function' ? computeMovieSyncKey(movie) : '');
                        movie.id = tr.tmdbId;
                        delete movie._syncKey;
                        if (typeof syncOnMoviesUpserted === 'function') syncOnMoviesUpserted([movie], prevKey);
                    }
                    if (!(typeof isSyncReadOnly === 'function' && isSyncReadOnly())) {
                        saveMovies(movies);
                    }
                }
                if (requestSeq !== descriptionDialogRequestSeq || currentDescriptionMovie !== movie) return;
                state.trailerLoading = false;
                state.trailerKey = tr ? tr.key : '';
                state.trailerName = tr ? tr.name : '';
                state.trailerLangUsed = tr ? tr.langUsed : lang;
                state.trailerFallbackFromLang = tr ? tr.fallbackFromLang : null;
                renderMovieDescriptionDialog(movie, { ...state, trailerPlaying: !!(currentDescriptionState && currentDescriptionState.trailerPlaying) });
            } catch (e) {
                if (requestSeq !== descriptionDialogRequestSeq || currentDescriptionMovie !== movie) return;
                state.trailerLoading = false;
                state.trailerKey = '';
                renderMovieDescriptionDialog(movie, { ...state, trailerPlaying: !!(currentDescriptionState && currentDescriptionState.trailerPlaying) });
            }
        })());
    }

    if (tasks.length > 0) {
        await Promise.all(tasks);
    }
}

function reloadCurrentMovieDescription() {
    if (!currentDescriptionMovie) return;
    stopMovieTrailerPlayback();
    const idx = movies.indexOf(currentDescriptionMovie);
    if (idx >= 0) {
        openMovieDescriptionDialog(idx, { forceRefresh: true });
    }
}

function editDescriptionMovie() {
    if (!currentDescriptionMovie) return;
    if (typeof guardWriteAction === 'function' && !guardWriteAction()) return;
    stopMovieTrailerPlayback();
    const idx = movies.indexOf(currentDescriptionMovie);
    const dialog = document.getElementById('movie-description-dialog');
    if (dialog) dialog.close();
    if (idx >= 0) editMovie(idx);
}

function refreshOpenMovieDescriptionDialog() {
    const dialog = document.getElementById('movie-description-dialog');
    if (!dialog || !dialog.classList.contains('open') || !currentDescriptionMovie) return;
    stopMovieTrailerPlayback();
    const idx = movies.indexOf(currentDescriptionMovie);
    if (idx >= 0) {
        openMovieDescriptionDialog(idx);
    }
}

// ===================================================================
// Multi-Select & Stapelbearbeitung (Bulk Edit)
// ===================================================================

function pruneMovieSelection() {
    const valid = new Set(movies);
    for (const m of Array.from(selectedMovies)) {
        if (!valid.has(m)) selectedMovies.delete(m);
    }
}

function toggleMovieSelection(index, checked) {
    const movie = movies[index];
    if (!movie) return;
    if (checked) {
        selectedMovies.add(movie);
    } else {
        selectedMovies.delete(movie);
    }
    const row = document.querySelector(`#movie-tbody tr[data-index="${index}"]`);
    if (row) row.classList.toggle('row-selected', !!checked);
    updateBulkSelectionUI();
}

function toggleSelectAllVisible(checked) {
    for (const movie of filteredMovies) {
        if (checked) {
            selectedMovies.add(movie);
        } else {
            selectedMovies.delete(movie);
        }
    }
    document.querySelectorAll('#movie-tbody .row-select-cb').forEach(cb => {
        const idx = parseInt(cb.dataset.index, 10);
        const m = movies[idx];
        const isSel = !!(m && selectedMovies.has(m));
        cb.checked = isSel;
        const row = cb.closest('tr');
        if (row) row.classList.toggle('row-selected', isSel);
    });
    updateBulkSelectionUI();
}

function clearMovieSelection() {
    selectedMovies.clear();
    document.querySelectorAll('#movie-tbody .row-select-cb').forEach(cb => {
        cb.checked = false;
        const row = cb.closest('tr');
        if (row) row.classList.remove('row-selected');
    });
    updateBulkSelectionUI();
}

function openPrintForSelection() {
    pruneMovieSelection();
    if (selectedMovies.size === 0) {
        showToast('Bitte zuerst mindestens einen Film auswählen.');
        return;
    }
    if (typeof openExportDialog === 'function') {
        openExportDialog('pdf', 'selected');
    }
}

function populateBulkShelfSelect() {
    const select = document.getElementById('bulk-shelf-select');
    if (!select) return;
    const prevValue = select.value || '__unchanged__';
    const unchangedLabel = typeof t === 'function' ? t('bulk_unchanged', 'Unverändert') : 'Unverändert';
    const noneShelfLabel = typeof t === 'function' ? t('filter_shelf_none', 'Nicht zugeordnet') : 'Nicht zugeordnet';
    const customShelfLabel = typeof t === 'function' ? t('bulk_shelf_custom_option', '+ Eigenes Fach eingeben...') : '+ Eigenes Fach eingeben...';
    select.innerHTML = `<option value="__unchanged__">${escapeHtml(unchangedLabel)}</option><option value="__clear__">${escapeHtml(noneShelfLabel)}</option>`;
    for (const cat of getShelfCategories()) {
        const opt = document.createElement('option');
        opt.value = cat;
        opt.textContent = toSwissGerman(cat);
        select.appendChild(opt);
    }
    const customOpt = document.createElement('option');
    customOpt.value = '__custom__';
    customOpt.textContent = customShelfLabel;
    select.appendChild(customOpt);

    if (Array.from(select.options).some(opt => opt.value === prevValue)) {
        select.value = prevValue;
    }
}

function onBulkShelfSelectChange() {
    const select = document.getElementById('bulk-shelf-select');
    const customInput = document.getElementById('bulk-shelf-custom');
    if (!select || !customInput) return;
    customInput.style.display = select.value === '__custom__' ? '' : 'none';
    if (select.value === '__custom__') customInput.focus();
}

function onBulkNoteModeChange() {
    const mode = document.getElementById('bulk-note-mode');
    const input = document.getElementById('bulk-note-input');
    if (!mode || !input) return;
    input.style.display = mode.value === '__unchanged__' ? 'none' : '';
    if (mode.value !== '__unchanged__') input.focus();
}

function updateBulkSelectionUI() {
    pruneMovieSelection();
    const selectAllCb = document.getElementById('select-all-visible');
    if (selectAllCb) {
        const visibleCount = filteredMovies.length;
        const selectedVisibleCount = filteredMovies.filter(m => selectedMovies.has(m)).length;
        selectAllCb.checked = visibleCount > 0 && selectedVisibleCount === visibleCount;
        selectAllCb.indeterminate = selectedVisibleCount > 0 && selectedVisibleCount < visibleCount;
    }

    const bar = document.getElementById('bulk-action-bar');
    const countEl = document.getElementById('bulk-selected-count');
    if (countEl) {
        const suffix = typeof t === 'function' ? t('bulk_selected_suffix', 'ausgewählt') : 'ausgewählt';
        countEl.innerHTML = `<b>${selectedMovies.size}</b> <span data-i18n="bulk_selected_suffix">${suffix}</span>`;
    }
    if (bar) {
        bar.style.display = selectedMovies.size > 0 ? 'flex' : 'none';
    }
}

function applyBulkEdits() {
    if (typeof guardWriteAction === 'function' && !guardWriteAction()) return;
    pruneMovieSelection();
    const targets = Array.from(selectedMovies);
    if (targets.length === 0) {
        showToast('Keine Filme ausgewählt.');
        return;
    }

    const shelfVal = document.getElementById('bulk-shelf-select')?.value || '__unchanged__';
    const customShelfRaw = document.getElementById('bulk-shelf-custom')?.value || '';
    const fskVal = document.getElementById('bulk-fsk-select')?.value || '__unchanged__';
    const noteMode = document.getElementById('bulk-note-mode')?.value || '__unchanged__';
    const noteRaw = toSwissGerman((document.getElementById('bulk-note-input')?.value || '').trim());

    let resolvedShelf;
    let changeShelf = false;
    if (shelfVal === '__clear__') {
        changeShelf = true;
        resolvedShelf = null;
    } else if (shelfVal === '__custom__') {
        const trimmed = toSwissGerman(customShelfRaw.trim());
        if (!trimmed) {
            showToast('Bitte einen Namen für das eigene Regal-Fach eingeben.');
            return;
        }
        changeShelf = true;
        resolvedShelf = trimmed;
        const existingCats = getShelfCategories();
        if (!existingCats.some(c => c.toLowerCase() === trimmed.toLowerCase())) {
            existingCats.push(trimmed);
            setShelfCategories(existingCats);
        }
    } else if (shelfVal !== '__unchanged__') {
        changeShelf = true;
        resolvedShelf = shelfVal;
    }

    const changeFsk = fskVal !== '__unchanged__';
    const resolvedFsk = typeof parseFskSelectValue === 'function'
        ? parseFskSelectValue(fskVal)
        : (fskVal === 'unknown' ? 'unknown' : (fskVal === 'none' ? 'none' : parseInt(fskVal, 10)));

    const changeNote = noteMode !== '__unchanged__';
    if (noteMode === 'append' && !noteRaw) {
        showToast('Bitte einen Notiztext zum Anhängen eingeben.');
        return;
    }

    if (!changeShelf && !changeFsk && !changeNote) {
        showToast('Bitte mindestens eine Änderung auswählen.');
        return;
    }

    for (const movie of targets) {
        if (changeShelf) {
            movie.shelfCategory = resolvedShelf;
        }
        if (changeFsk) {
            movie.fsk = resolvedFsk;
        }
        if (changeNote) {
            if (noteMode === 'replace') {
                movie.note = noteRaw;
            } else if (noteMode === 'append') {
                movie.note = movie.note && movie.note.trim()
                    ? `${movie.note.trim()} | ${noteRaw}`
                    : noteRaw;
            }
        }
        delete movie._syncKey;
    }

    saveMovies(movies);
    if (typeof syncOnMoviesUpserted === 'function') syncOnMoviesUpserted(targets);
    renderShelfCategories();
    clearMovieSelection();

    const shelfSel = document.getElementById('bulk-shelf-select');
    const customShelfInput = document.getElementById('bulk-shelf-custom');
    const fskSel = document.getElementById('bulk-fsk-select');
    const noteSel = document.getElementById('bulk-note-mode');
    const noteInput = document.getElementById('bulk-note-input');
    if (shelfSel) shelfSel.value = '__unchanged__';
    if (customShelfInput) { customShelfInput.value = ''; customShelfInput.style.display = 'none'; }
    if (fskSel) fskSel.value = '__unchanged__';
    if (noteSel) noteSel.value = '__unchanged__';
    if (noteInput) { noteInput.value = ''; noteInput.style.display = 'none'; }

    applyFilters();
    showToast(`${targets.length} Film(e) aktualisiert.`);
}

async function bulkReloadTriggers() {
    if (typeof guardWriteAction === 'function' && !guardWriteAction()) return;
    pruneMovieSelection();
    const targets = Array.from(selectedMovies);
    if (targets.length === 0) {
        showToast('Keine Filme ausgewählt.');
        return;
    }

    const dtddBtn = document.getElementById('btn-bulk-dtdd');
    const applyBtn = document.getElementById('btn-bulk-apply');
    if (dtddBtn) dtddBtn.disabled = true;
    if (applyBtn) applyBtn.disabled = true;

    let loaded = 0;
    const updatedList = [];

    try {
        for (let i = 0; i < targets.length; i++) {
            const movie = targets[i];
            updateProgress((i + 1) / targets.length);
            const result = await fetchDtddTriggers(movie);
            if ((i === 0 && ['no_api_key', 'invalid_api_key', 'proxy_unavailable'].includes(result.reason))
                || result.reason === 'monthly_limit' || result.reason === 'rate_limited') {
                applyDtddResult(movie, result);
                updatedList.push(movie);
                saveMovies(movies);
                if (typeof syncOnMoviesUpserted === 'function') syncOnMoviesUpserted(updatedList);
                applyFilters();
                showToast(`${getDtddStatusText(result.reason)} – Abbruch.`);
                return;
            }
            applyDtddResult(movie, result);
            updatedList.push(movie);
            if (result.found) loaded++;
            showToast(`Trigger ${i + 1}/${targets.length}: ${movie.title}`);
            if (i < targets.length - 1) {
                await new Promise(r => setTimeout(r, parseInt(settings.requestDelayMs, 10) || 300));
            }
        }
        saveMovies(movies);
        if (typeof syncOnMoviesUpserted === 'function') syncOnMoviesUpserted(updatedList);
        applyFilters();
        showToast(`Trigger für ${loaded} von ${targets.length} ausgewählten Filmen geladen.`);
    } finally {
        hideProgress();
        if (dtddBtn) dtddBtn.disabled = false;
        if (applyBtn) applyBtn.disabled = false;
        if (typeof applyRolePermissionsUI === 'function') applyRolePermissionsUI();
    }
}

function getTriggerQuickStats(list = movies) {
    const src = Array.isArray(list) ? list : [];
    let withTriggers = 0;
    let missing = 0;
    let checkedClean = 0;
    let notFound = 0;

    for (const m of src) {
        if (!m) continue;
        const hasActive = (typeof getActiveTriggers === 'function' ? getActiveTriggers(m).length : 0) > 0
            || (Array.isArray(m.customTriggers) && m.customTriggers.length > 0)
            || !!String(m.customTriggerNote || '').trim();
        if (hasActive) {
            withTriggers++;
        } else if (!m.dtddFetchedAt) {
            missing++;
        } else if (m.dtddStatus === 'not_found') {
            notFound++;
        } else {
            checkedClean++;
        }
    }

    return { total: src.length, withTriggers, withoutTriggers: Math.max(0, src.length - withTriggers), missing, checkedClean, notFound };
}

function quickCheckTriggers() {
    const stats = getTriggerQuickStats(movies);
    if (stats.total === 0) {
        const msg = typeof t === 'function' ? t('quick_trigger_empty', 'Keine Filme vorhanden.') : 'Keine Filme vorhanden.';
        showToast(msg);
        return stats;
    }

    if (stats.missing === 0) {
        const msg = typeof t === 'function'
            ? t('quick_trigger_all_done', 'Trigger-Check: {withTriggers} von {total} Filmen mit Triggerwarnungen · 0 fehlen (alle geprüft).', stats)
            : `Trigger-Check: ${stats.withTriggers} von ${stats.total} Filmen mit Triggerwarnungen · 0 fehlen (alle geprüft).`;
        showToast(msg, { durationMs: 6000 });
        return stats;
    }

    const promptText = typeof t === 'function'
        ? t(
            'quick_trigger_summary_prompt',
            'Trigger-Check ({total} Filme):\n• Mit Triggerwarnungen: {withTriggers}\n• Geprüft ohne Trigger: {checkedClean}\n• Nicht auf DTDD gefunden: {notFound}\n• Noch nicht geprüft (fehlend): {missing}\n\nFehlende {missing} Filme jetzt auf DoesTheDogDie prüfen?',
            stats
        )
        : `Trigger-Check (${stats.total} Filme):\n• Mit Triggerwarnungen: ${stats.withTriggers}\n• Geprüft ohne Trigger: ${stats.checkedClean}\n• Nicht auf DTDD gefunden: ${stats.notFound}\n• Noch nicht geprüft (fehlend): ${stats.missing}\n\nFehlende ${stats.missing} Filme jetzt auf DoesTheDogDie prüfen?`;

    if (confirm(promptText)) {
        checkRemainingMovies();
    }
    return stats;
}

function updateStats() {
    const statsEl = document.getElementById('stats');
    if (!statsEl) return;
    if (movies.length === 0) {
        statsEl.innerHTML = '';
        return;
    }

    const unknownLabel = typeof t === 'function' ? t('stats_unknown', 'Unbekannt') : 'Unbekannt';
    const totalLabel = typeof t === 'function' ? t('stats_total_movies', 'Filme gesamt') : 'Filme gesamt';
    const withTriggersLabel = typeof t === 'function' ? t('stats_with_triggers', 'mit Triggerwarnungen') : 'mit Triggerwarnungen';
    const noTriggersLabel = typeof t === 'function' ? t('stats_no_triggers', 'ohne Triggerwarnungen') : 'ohne Triggerwarnungen';
    const triggersMissingLabel = typeof t === 'function' ? t('stats_triggers_missing', 'Trigger fehlen') : 'Trigger fehlen';
    const fskCounts = {};
    for (const movie of movies) {
        const key = movie.fsk === 'none'
            ? (typeof t === 'function' ? t('fsk_none_badge', 'Keine FSK') : 'Keine FSK')
            : ((movie.fsk === 'unknown' || movie.fsk == null || movie.fsk === '') ? unknownLabel : `FSK ${movie.fsk}`);
        fskCounts[key] = (fskCounts[key] || 0) + 1;
    }

    const triggerStats = getTriggerQuickStats(movies);
    const manualCount = movies.filter(m => m.id == null || String(m.id).trim() === '').length;
    const missingPosterCount = movies.filter(m => !(typeof sanitizeExternalUrl === 'function' ? sanitizeExternalUrl(m.posterUrl) : m.posterUrl)).length;
    const manualLabel = typeof t === 'function' ? t('stats_manual', 'manuell / ohne TMDB-ID') : 'manuell / ohne TMDB-ID';
    const noPosterLabel = typeof t === 'function' ? t('stats_missing_poster', 'ohne Poster') : 'ohne Poster';

    let html = `<span><b>${movies.length}</b> ${escapeHtml(totalLabel)}</span>`;
    for (const [key, count] of Object.entries(fskCounts)) {
        html += `<span><b>${count}</b> ${escapeHtml(key)}</span>`;
    }
    html += `<span><b>${triggerStats.withTriggers}</b> ${escapeHtml(withTriggersLabel)}</span>`;
    if (triggerStats.withoutTriggers > 0) html += `<span><b>${triggerStats.withoutTriggers}</b> ${escapeHtml(noTriggersLabel)}</span>`;
    html += `<span><b>${triggerStats.missing}</b> ${escapeHtml(triggersMissingLabel)}</span>`;
    if (manualCount > 0) html += `<span><b>${manualCount}</b> ${escapeHtml(manualLabel)}</span>`;
    if (missingPosterCount > 0) html += `<span><b>${missingPosterCount}</b> ${escapeHtml(noPosterLabel)}</span>`;

    statsEl.innerHTML = html;
}

function saveCollection() {
    if (movies.length === 0) {
        showToast('Keine Filme zum Speichern vorhanden.');
        return;
    }

    try {
        const barcodeMap = typeof loadEanMap === 'function' ? loadEanMap() : {};
        const shelfCategories = (typeof customShelfCategories !== 'undefined' && Array.isArray(customShelfCategories))
            ? customShelfCategories
            : [];
        const payload = {
            version: 2,
            app: 'Filmsammlung',
            exportedAt: new Date().toISOString(),
            movies: movies,
            barcodeMap: barcodeMap,
            shelfCategories: shelfCategories
        };
        const data = JSON.stringify(payload, null, 2);
        const blob = new Blob([data], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `filmsammlung_${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);

        const barcodeCount = Object.keys(barcodeMap).length;
        const extraNote = barcodeCount > 0 ? ` (inkl. ${barcodeCount} Barcode-Zuordnungen)` : '';
        showToast(`Sammlung als JSON-Datei gespeichert${extraNote}.`);
    } catch (error) {
        showToast(`Speicher-Fehler: ${error.message}`);
    }
}

let pendingJsonImport = null;

function buildJsonImportKey(m) {
    if (!m || typeof m !== 'object') return '';
    if (typeof computeMovieSyncKey === 'function') {
        const k = computeMovieSyncKey(m);
        if (k) return k;
    }
    const mt = (m.mediaType === 'tv' || m.mediaType === 'other') ? m.mediaType : 'movie';
    if (m.id != null && String(m.id).trim()) return `${mt}:id:${String(m.id).trim()}`;
    const titleKey = String(m.title || '').toLowerCase().trim();
    return `${mt}:t:${titleKey}:${m.year || ''}`;
}

function isMovieTriggerUnchecked(m) {
    if (!m || typeof m !== 'object') return true;
    const hasDtdd = Array.isArray(m.dtddTriggers) && m.dtddTriggers.length > 0;
    const hasCustom = Array.isArray(m.customTriggers) && m.customTriggers.length > 0;
    return !m.triggersChecked && !m.dtddFetchedAt && !hasDtdd && !hasCustom;
}

function computeJsonImportStats(loadedMovies, mode) {
    const existingByKey = new Map();
    for (const m of (Array.isArray(movies) ? movies : [])) {
        const k = buildJsonImportKey(m);
        if (k) existingByKey.set(k, m);
    }

    const incomingKeys = new Set();
    let added = 0;
    let updated = 0;
    let skipped = 0;
    let unchecked = 0;

    for (const m of loadedMovies) {
        if (!m || typeof m !== 'object') continue;
        if (isMovieTriggerUnchecked(m)) unchecked++;
        const k = buildJsonImportKey(m);
        if (k) incomingKeys.add(k);
        if (k && existingByKey.has(k)) {
            if (mode === 'merge') {
                skipped++;
            } else {
                updated++;
            }
        } else {
            added++;
        }
    }

    let removed = 0;
    if (mode === 'replace') {
        for (const k of existingByKey.keys()) {
            if (!incomingKeys.has(k)) removed++;
        }
    }

    return { total: loadedMovies.length, added, updated, skipped, unchecked, removed };
}

function renderJsonImportPreview() {
    if (!pendingJsonImport) return;
    const modeSelect = document.getElementById('json-import-mode-select');
    const statsHost = document.getElementById('json-import-preview-stats');
    const noteEl = document.getElementById('json-import-preview-note');
    const mode = modeSelect ? modeSelect.value : 'replace';
    const stats = computeJsonImportStats(pendingJsonImport.movies, mode);
    const barcodeCount = pendingJsonImport.barcodeMap && typeof pendingJsonImport.barcodeMap === 'object'
        ? Object.keys(pendingJsonImport.barcodeMap).length
        : 0;
    const shelfCount = Array.isArray(pendingJsonImport.shelfCategories)
        ? pendingJsonImport.shelfCategories.length
        : 0;

    const trLabel = (k, fb, vars) => (typeof t === 'function' ? t(k, fb, vars) : fb);

    if (statsHost) {
        statsHost.innerHTML = '';
        const cards = [
            { value: stats.total, label: trLabel('json_import_stat_total', 'Einträge in Datei') },
            { value: stats.added, label: trLabel('json_import_stat_added', 'Neu hinzugefügt') },
            { value: stats.updated, label: trLabel('json_import_stat_updated', 'Aktualisiert / ersetzt') },
            { value: stats.skipped, label: trLabel('json_import_stat_skipped', 'Übersprungene Duplikate') },
            { value: stats.unchecked, label: trLabel('json_import_stat_unchecked', 'Ungeprüfte / fehlende Trigger') }
        ];
        if (barcodeCount > 0) {
            cards.push({ value: barcodeCount, label: trLabel('json_import_stat_barcodes', 'Barcode-Zuordnungen') });
        }
        if (shelfCount > 0) {
            cards.push({ value: shelfCount, label: trLabel('json_import_stat_shelves', 'Regal-Fächer') });
        }
        cards.forEach((c) => {
            const card = document.createElement('div');
            card.className = 'json-import-stat-card';
            const val = document.createElement('span');
            val.className = 'json-import-stat-value';
            val.textContent = String(c.value);
            const lbl = document.createElement('span');
            lbl.className = 'json-import-stat-label';
            lbl.textContent = c.label;
            card.appendChild(val);
            card.appendChild(lbl);
            statsHost.appendChild(card);
        });
    }

    if (noteEl) {
        if (mode === 'replace' && stats.removed > 0) {
            noteEl.textContent = trLabel(
                'json_import_replaced_note',
                `Hinweis: Im Ersetzen-Modus werden ${stats.removed} bisherige Einträge entfernt, die nicht in der Datei enthalten sind.`,
                { removed: stats.removed }
            );
        } else {
            noteEl.textContent = '';
        }
    }
}

function cancelPendingJsonImport() {
    pendingJsonImport = null;
    const dialog = document.getElementById('json-import-preview-dialog');
    if (dialog && typeof dialog.close === 'function') dialog.close();
}

function applyPendingJsonImport() {
    if (!pendingJsonImport) return;
    if (typeof guardWriteAction === 'function' && !guardWriteAction()) {
        cancelPendingJsonImport();
        return;
    }

    const modeSelect = document.getElementById('json-import-mode-select');
    const mode = modeSelect ? modeSelect.value : 'replace';
    const { movies: loadedMovies, barcodeMap: importedBarcodeMap, shelfCategories: importedShelfCategories } = pendingJsonImport;
    const prev = movies.slice();

    if (mode === 'merge') {
        const existingKeys = new Set(prev.map(m => buildJsonImportKey(m)).filter(Boolean));
        const toAdd = loadedMovies.filter(m => {
            const k = buildJsonImportKey(m);
            if (k && existingKeys.has(k)) return false;
            if (k) existingKeys.add(k);
            return true;
        });
        movies = prev.concat(toAdd);
    } else {
        movies = loadedMovies;
    }
    saveMovies(movies);

    // Barcode-Zuordnungen importieren und mit Filmen abgleichen
    let importedBarcodes = 0;
    if (importedBarcodeMap && typeof importEanMap === 'function') {
        importedBarcodes = importEanMap(importedBarcodeMap);
    }
    if (typeof saveEanMapping === 'function') {
        for (const m of movies) {
            if (m && (m.barcode || m.ean)) {
                const code = m.barcode || m.ean;
                const label = m.title + (m.year ? ` (${m.year})` : '');
                saveEanMapping(code, label);
            }
        }
    }

    // Regal-Fächer importieren
    if (importedShelfCategories && Array.isArray(importedShelfCategories) && importedShelfCategories.length > 0) {
        if (typeof customShelfCategories !== 'undefined') {
            customShelfCategories = [...new Set([...customShelfCategories, ...importedShelfCategories])];
            try {
                localStorage.setItem('filmsammlung_shelf_categories', JSON.stringify(customShelfCategories));
                if (typeof renderShelfCategoryManagement === 'function') renderShelfCategoryManagement();
                if (typeof updateShelfFilterOptions === 'function') updateShelfFilterOptions();
            } catch (e) {}
        }
    }

    if (typeof syncOnCollectionReplaced === 'function' && typeof computeMovieSyncKey === 'function') {
        const nextKeys = new Set(movies.map(m => computeMovieSyncKey(m)));
        const removed = prev.filter(m => !nextKeys.has(computeMovieSyncKey(m)));
        syncOnCollectionReplaced(removed, movies);
    }

    cancelPendingJsonImport();
    applyFilters();
    ensureCollectionsLoaded();
    translateUntranslatedStoredTriggers();

    const barcodeMsg = importedBarcodes > 0 ? ` und ${importedBarcodes} Barcodes` : '';
    showToast(`${movies.length} Filme${barcodeMsg} aus Datei geladen.`);
}

async function loadCollection(event) {
    const fileInput = event.target;
    if (!fileInput.files || fileInput.files.length === 0) return;
    if (typeof guardWriteAction === 'function' && !guardWriteAction()) {
        fileInput.value = '';
        return;
    }

    const file = fileInput.files[0];

    try {
        const text = await file.text();
        const parsed = JSON.parse(text);

        let loadedMovies = null;
        let importedBarcodeMap = null;
        let importedShelfCategories = null;

        if (Array.isArray(parsed)) {
            // Legacy V1 Format: Reines Array von Filmen
            loadedMovies = parsed;
        } else if (parsed && typeof parsed === 'object' && Array.isArray(parsed.movies)) {
            // Modern V2 Format: Objekt mit movies, barcodeMap, shelfCategories
            loadedMovies = parsed.movies;
            importedBarcodeMap = parsed.barcodeMap;
            importedShelfCategories = parsed.shelfCategories;
        } else {
            throw new Error('Ungültiges Dateiformat.');
        }

        pendingJsonImport = {
            movies: loadedMovies,
            barcodeMap: importedBarcodeMap,
            shelfCategories: importedShelfCategories
        };

        const dialog = document.getElementById('json-import-preview-dialog');
        if (dialog && typeof dialog.showModal === 'function') {
            const modeSelect = document.getElementById('json-import-mode-select');
            if (modeSelect) modeSelect.value = 'replace';
            renderJsonImportPreview();
            dialog.showModal();
        } else {
            // Fallback falls Dialog nicht vorhanden ist
            const stats = computeJsonImportStats(loadedMovies, 'replace');
            if (!confirm(`Sammlung mit ${stats.total} Filmen laden? (${stats.added} neu, ${stats.updated} ersetzt, ${stats.unchecked} ungeprüfte Trigger)`)) {
                pendingJsonImport = null;
                fileInput.value = '';
                return;
            }
            applyPendingJsonImport();
        }
    } catch (error) {
        pendingJsonImport = null;
        showToast(`Lade-Fehler: ${error.message}`);
    }

    fileInput.value = '';
}

async function addFromTmdbLink() {
    if (typeof guardWriteAction === 'function' && !guardWriteAction()) return;
    const input = document.getElementById('tmdb-link-input');
    const url = input.value.trim();

    if (!url) {
        showToast('Bitte gib einen TMDB-Film- oder Serien-Link ein.');
        return;
    }

    const parsed = typeof parseTmdbUrl === 'function'
        ? parseTmdbUrl(url)
        : { isTmdb: false, mediaType: 'other', id: null, slugTitle: '', cleanUrl: null };

    if (parsed.isTmdb && parsed.id) {
        try {
            const typeLabel = parsed.mediaType === 'tv' ? 'Serien-Daten' : 'Film-Daten';
            showToast(`Hole ${typeLabel} von TMDB (ID: ${parsed.id})...`);

            const movie = parsed.mediaType === 'tv'
                ? await getTvDetailsFromTmdb(parsed.id)
                : await getMovieDetailsFromTmdb(parsed.id);

            if (!movie) {
                const msg = typeof t === 'function'
                    ? t('fallback_lookup_failed_toast', '„{title}“ nicht auf TMDB gefunden – manuell bearbeiten oder ergänzen.', { title: parsed.slugTitle || url })
                    : 'Eintrag konnte nicht von TMDB geladen werden.';
                showToast(msg, {
                    label: typeof t === 'function' ? t('fallback_add_manually_btn', 'Manuell erfassen') : 'Manuell erfassen',
                    durationMs: 7000,
                    onClick: () => openManualEntryDialog({
                        title: parsed.slugTitle || '',
                        mediaType: parsed.mediaType,
                        externalUrl: parsed.cleanUrl
                    })
                });
                return;
            }

            if (movie.fsk === 'unknown') {
                const wikiFsk = await getFskFromGermanWikipedia(movie.title);
                if (wikiFsk !== null) {
                    movie.fsk = wikiFsk;
                }
            }

            applyDtddResult(movie, await fetchDtddTriggers(movie));
            if (typeof ensureManualEntryDefaults === 'function') ensureManualEntryDefaults(movie);

            const candIdentity = typeof getEntryIdentity === 'function' ? getEntryIdentity(movie) : String(movie.id);
            if (!movies.some(m => (typeof getEntryIdentity === 'function' ? getEntryIdentity(m) : String(m.id)) === candIdentity)) {
                if (typeof stampMovieEditor === 'function') stampMovieEditor(movie, 'added');
                movies.push(movie);
                saveMovies(movies);
                if (typeof syncOnMoviesUpserted === 'function') syncOnMoviesUpserted([movie]);
                applyFilters();
                ensureCollectionsLoaded();
                showToast(`"${movie.title}" hinzugefügt!`);
            } else {
                showToast('Dieser Eintrag ist bereits in der Liste.');
            }
        } catch (error) {
            console.error('TMDB Link Fehler:', error);
            showToast(`Fehler: ${error.message}`, {
                label: typeof t === 'function' ? t('fallback_add_manually_btn', 'Manuell erfassen') : 'Manuell erfassen',
                durationMs: 7000,
                onClick: () => openManualEntryDialog({
                    title: parsed.slugTitle || '',
                    mediaType: parsed.mediaType,
                    externalUrl: parsed.cleanUrl
                })
            });
            return;
        }
        input.value = '';
        return;
    }

    if (parsed.cleanUrl) {
        openManualEntryDialog({
            externalUrl: parsed.cleanUrl,
            mediaType: 'other'
        });
        input.value = '';
        return;
    }

    if (/^\s*(javascript|data|vbscript|file):/i.test(url) || /^http:\/\//i.test(url)) {
        const errMsg = typeof t === 'function' ? t('relink_invalid_url_toast', 'Ungültige URL: Nur sichere https://-Links sind erlaubt.') : 'Ungültige URL: Nur sichere https://-Links sind erlaubt.';
        showToast(errMsg);
        return;
    }

    showToast('Ungültiger Link. Erwartet: themoviedb.org/movie/... oder /tv/...', {
        label: typeof t === 'function' ? t('fallback_add_manually_btn', 'Manuell erfassen') : 'Manuell erfassen',
        durationMs: 7000,
        onClick: () => openManualEntryDialog({ title: url })
    });
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text == null ? '' : String(text);
    return div.innerHTML.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function renderShelfCategories() {
    const container = document.getElementById('shelf-categories-list');
    if (!container) return;

    const categories = getShelfCategories();
    container.innerHTML = '';

    for (let i = 0; i < categories.length; i++) {
        const cat = categories[i];
        const chip = document.createElement('span');
        chip.className = 'shelf-category-chip';
        chip.style.cssText = 'display:inline-flex; align-items:center; gap:4px; padding:4px 8px; border-radius:16px; background:rgba(22,163,74,0.1); color:#16a34a; font-size:0.85rem; cursor:pointer;';

        const nameSpan = document.createElement('span');
        nameSpan.textContent = cat;
        nameSpan.onclick = () => editShelfCategory(i);
        chip.appendChild(nameSpan);

        const removeBtn = document.createElement('button');
        removeBtn.textContent = '×';
        removeBtn.style.cssText = 'background:none; border:none; color:#ef4444; cursor:pointer; font-size:0.9rem; padding:0 2px; line-height:1;';
        removeBtn.onclick = (e) => {
            e.stopPropagation();
            removeShelfCategory(i);
        };
        chip.appendChild(removeBtn);

        container.appendChild(chip);
    }
    populateShelfFilter();
    populateBulkShelfSelect();
}

function addShelfCategory() {
    const name = prompt('Name für neues Regal-Fach:');
    if (!name || !name.trim()) return;

    const categories = getShelfCategories();
    const trimmedName = toSwissGerman(name.trim());

    if (categories.some(c => c.toLowerCase() === trimmedName.toLowerCase())) {
        showToast('Dieses Fach existiert bereits.');
        return;
    }

    categories.push(trimmedName);
    setShelfCategories(categories);
    renderShelfCategories();
    showToast(`Fach "${trimmedName}" hinzugefügt.`);
}

function editShelfCategory(index) {
    const categories = getShelfCategories();
    const oldName = categories[index];

    const newName = prompt('Fach umbenennen:', oldName);
    if (!newName || !newName.trim()) return;

    const trimmedName = toSwissGerman(newName.trim());

    if (categories.some((c, i) => i !== index && c.toLowerCase() === trimmedName.toLowerCase())) {
        showToast('Ein Fach mit diesem Namen existiert bereits.');
        return;
    }

    categories[index] = trimmedName;
    setShelfCategories(categories);
    renderShelfCategories();
    showToast(`Fach von "${oldName}" zu "${trimmedName}" umbenannt.`);
}

function removeShelfCategory(index) {
    const categories = getShelfCategories();
    const name = categories[index];

    if (!confirm(`Fach "${name}" wirklich entfernen?`)) return;

    let affectedMovies = 0;
    for (const movie of movies) {
        if (movie.shelfCategory === name) {
            movie.shelfCategory = null;
            affectedMovies++;
        }
    }

    categories.splice(index, 1);
    setShelfCategories(categories);
    saveMovies(movies);
    renderShelfCategories();
    applyFilters();

    if (affectedMovies > 0) {
        showToast(`Fach "${name}" entfernt. ${affectedMovies} Filme haben keine Zuordnung mehr.`);
    } else {
        showToast(`Fach "${name}" entfernt.`);
    }
}


// ===================================================================
// Triggerwarnungen (DoesTheDogDie – Konsolidierung & de-CH)
// ===================================================================

const DTDD_STATUS_TEXT = {
    ok: 'Von DoesTheDogDie geladen',
    not_found: 'Film nicht auf DoesTheDogDie gefunden',
    no_api_key: 'Kein DoesTheDogDie API-Schlüssel konfiguriert',
    invalid_api_key: 'DoesTheDogDie-Zugriff vom Worker abgelehnt',
    proxy_unavailable: 'DoesTheDogDie-Worker nicht erreichbar',
    rate_limited: 'DoesTheDogDie-Limit erreicht (429) – bitte später erneut versuchen',
    monthly_limit: 'Monatslimit für DoesTheDogDie-Anfragen erreicht',
    error: 'Fehler beim Abruf von DoesTheDogDie'
};

function getDtddStatusText(code) {
    if (!code) return '';
    const fallback = DTDD_STATUS_TEXT[code] || '';
    return typeof t === 'function' ? t(`dtdd_status_${code}`, fallback) : fallback;
}

function getActiveTriggers(movie) {
    if (!movie || !Array.isArray(movie.dtddTriggers)) return [];
    return movie.dtddTriggers.filter(t => t && typeof t === 'object' && t.enabled !== false);
}

// Gruppiert aktive Trigger eines Films ausschliesslich in die 6 Hauptkategorien
function getConsolidatedTriggers(movie) {
    const langLocale = typeof getAppLanguage === 'function' ? getAppLanguage() : 'de-CH';
    const groups = new Map();
    for (const t of getActiveTriggers(movie)) {
        const disp = getTriggerDisplay(t);
        const parent = disp.parent;
        if (!parent) continue;
        if (!groups.has(parent)) {
            groups.set(parent, {
                parent,
                count: 0,
                yesVotes: 0,
                noVotes: 0,
                allTranslated: true,
                items: []
            });
        }
        const g = groups.get(parent);
        g.count += 1;
        g.yesVotes += Number(t.yesVotes || 0);
        g.noVotes += Number(t.noVotes || 0);
        if (!disp.translated) g.allTranslated = false;
        g.items.push({ trigger: t, display: disp });
    }
    return [...groups.values()].sort((a, b) =>
        b.yesVotes - a.yesVotes || a.parent.localeCompare(b.parent, langLocale)
    );
}

// Alle konsolidierten Trigger-Bezeichnungen eines Films (fuer Filter & Suche)
function getMovieTriggerLabels(movie) {
    const parentLabels = getConsolidatedTriggers(movie).map(g => g.parent);
    const customLabels = (movie.customTriggers || []).map(c => toSwissGerman(c));
    return [...new Set([...parentLabels, ...customLabels])];
}

function getDtddLink(movie) {
    return movie.dtddUrl || movie.dtddSearchUrl || buildDtddSearchUrl(movie.originalTitle || movie.title);
}

function triggerTooltip(trItem) {
    const tr = (k, fb, vars) => (typeof t === 'function' ? t(k, fb, vars) : fb);
    const disp = getTriggerDisplay(trItem);
    const parts = [
        disp.de,
        tr('trigger_tooltip_category', 'Kategorie: {category}', { category: disp.parent }),
        tr('trigger_tooltip_votes', 'Ja: {yes} · Nein: {no} Stimmen', { yes: trItem.yesVotes, no: trItem.noVotes })
    ];
    if (trItem.enName && (typeof getAppLanguage !== 'function' || getAppLanguage() !== 'en')) {
        parts.push(`DoesTheDogDie: „${trItem.enName}“`);
    }
    return parts.join('\n');
}

function consolidatedTooltip(group) {
    const tr = (k, fb, vars) => (typeof t === 'function' ? t(k, fb, vars) : fb);
    const noun = group.count === 1
        ? tr('trigger_note_one', 'Hinweis')
        : tr('trigger_note_many', 'Hinweise');
    const lines = [
        tr('trigger_tooltip_header', '{parent} ({count} {noun} · Ja: {yes} · Nein: {no})', {
            parent: group.parent,
            count: group.count,
            noun,
            yes: group.yesVotes,
            no: group.noVotes
        })
    ];
    for (const { trigger, display } of group.items.slice(0, 6)) {
        lines.push(`• ${display.de} (${trigger.yesVotes}/${trigger.noVotes})`);
    }
    if (group.items.length > 6) {
        lines.push(tr('trigger_tooltip_more', '… und {count} weitere', { count: group.items.length - 6 }));
    }
    return lines.join('\n');
}

function triggerLabelHtml(trItem) {
    const d = getTriggerDisplay(trItem);
    const lang = typeof getAppLanguage === 'function' ? getAppLanguage() : 'de-CH';
    const showEnTag = lang !== 'en' && d.translated === false;
    return `${escapeHtml(d.de)}${showEnTag ? ' <span class="en-tag">(EN)</span>' : ''}`;
}

// Tabellenzelle mit konsolidierten Trigger-Badges (folgt der App-Sprache)
function renderTriggerCell(movie, index) {
    const tr = (k, fb, vars) => (typeof t === 'function' ? t(k, fb, vars) : fb);
    const lang = typeof getAppLanguage === 'function' ? getAppLanguage() : 'de-CH';
    const groups = getConsolidatedTriggers(movie);
    const custom = (movie.customTriggers || []).map(c => toSwissGerman(c));
    const checked = movie.triggersChecked
        ? `<span class="checked-mark" title="${escapeHtml(tr('trigger_checked_title', 'Trigger manuell geprüft'))}">${escapeHtml(tr('trigger_checked_badge', '✓ geprüft'))}</span>`
        : '';

    if (groups.length === 0 && custom.length === 0) {
        const status = movie.dtddStatus === 'ok'
            ? tr('trigger_none_confirmed', 'Keine bestätigten Trigger')
            : (getDtddStatusText(movie.dtddStatus) || tr('trigger_not_fetched', 'Noch nicht abgerufen'));
        return `<div class="trigger-status">${escapeHtml(status)} · <button type="button" class="link-btn" onclick="lookupDtdd(${index})" title="${escapeHtml(tr('trigger_dtdd_lookup_title', 'IMDb-ID und englischen Titel über TMDB ermitteln, dann auf DoesTheDogDie suchen'))}">🔍 DTDD</button> ${checked}</div>`;
    }

    const MAX = 6;
    const badges = groups.slice(0, MAX).map(g => {
        const countTag = g.count > 1 ? ` <span class="en-tag">(${g.count})</span>` : '';
        const enTag = lang !== 'en' && !g.allTranslated ? ' <span class="en-tag">(EN)</span>' : '';
        return `<span class="trigger-badge" title="${escapeHtml(consolidatedTooltip(g))}">⚠ ${escapeHtml(g.parent)}${countTag}${enTag}</span>`;
    });
    const customBadges = custom.slice(0, Math.max(0, MAX - badges.length)).map(c =>
        `<span class="trigger-badge custom" title="${escapeHtml(tr('trigger_custom_note_title', 'Eigener Hinweis'))}">✎ ${escapeHtml(c)}</span>`
    );
    const shown = badges.length + customBadges.length;
    const total = groups.length + custom.length;
    const more = total > shown
        ? `<span class="trigger-badge more" onclick="openTriggerDialog(${index})" title="${escapeHtml(tr('trigger_show_all_title', 'Alle Trigger anzeigen'))}">+${total - shown}</span>`
        : '';

    return `<div class="trigger-badges">${badges.join('')}${customBadges.join('')}${more}
        <button type="button" class="trigger-open-btn" onclick="openTriggerDialog(${index})" title="${escapeHtml(tr('trigger_details_btn', 'Details'))}">${escapeHtml(tr('trigger_details_btn', 'Details'))}</button>${checked}</div>`;
}

// Detail-Dialog mit konsolidierten Oberkategorien und allen zugrundeliegenden Details, Stimmen & Kommentaren
function openTriggerDialog(index) {
    const movie = movies[index];
    if (!movie) return;
    const tr = (k, fb, vars) => (typeof t === 'function' ? t(k, fb, vars) : fb);
    const langLocale = typeof getAppLanguage === 'function' ? getAppLanguage() : 'de-CH';

    const titleWithYear = `${movie.title}${movie.year ? ` (${movie.year})` : ''}`;
    document.getElementById('trigger-dialog-title').textContent = tr('trigger_dialog_heading_movie', 'Triggerwarnungen: {title}', { title: titleWithYear });

    const all = Array.isArray(movie.dtddTriggers) ? movie.dtddTriggers : [];
    const meta = [];
    meta.push(getDtddStatusText(movie.dtddStatus) || tr('trigger_not_fetched_dtdd', 'Noch nicht von DoesTheDogDie abgerufen'));
    if (movie.dtddFetchedAt) {
        meta.push(tr('trigger_dialog_fetched_date', 'Stand: {date}', {
            date: new Date(movie.dtddFetchedAt).toLocaleDateString(langLocale)
        }));
    }
    meta.push(movie.triggersChecked
        ? tr('trigger_dialog_checked_yes', '✓ Manuell geprüft')
        : tr('trigger_dialog_checked_no', 'Nicht manuell geprüft'));
    document.getElementById('trigger-dialog-meta').textContent = meta.join(' · ');

    // Alle Trigger (aktiv + ausgeblendet) ausschliesslich in die 6 Hauptkategorien gruppieren
    const grouped = new Map();
    for (const trItem of all) {
        if (!trItem || typeof trItem !== 'object') continue;
        const disp = getTriggerDisplay(trItem);
        const parent = disp.parent;
        if (!parent) continue;
        if (!grouped.has(parent)) grouped.set(parent, []);
        grouped.get(parent).push({ t: trItem, disp });
    }

    const sortedGroups = [...grouped.entries()].sort((a, b) => {
        const sumA = a[1].reduce((acc, x) => acc + (x.t.enabled !== false ? Number(x.t.yesVotes || 0) : 0), 0);
        const sumB = b[1].reduce((acc, x) => acc + (x.t.enabled !== false ? Number(x.t.yesVotes || 0) : 0), 0);
        return sumB - sumA || a[0].localeCompare(b[0], langLocale);
    });

    const items = [];
    for (const [parent, entries] of sortedGroups) {
        const sortedEntries = entries.slice().sort((a, b) =>
            (b.t.enabled !== false) - (a.t.enabled !== false) || Number(b.t.yesVotes || 0) - Number(a.t.yesVotes || 0)
        );
        const activeCount = sortedEntries.filter(e => e.t.enabled !== false).length;
        const yesSum = sortedEntries.reduce((s, e) => s + Number(e.t.yesVotes || 0), 0);
        const noSum = sortedEntries.reduce((s, e) => s + Number(e.t.noVotes || 0), 0);

        items.push(`
            <div class="trigger-detail-item trigger-group-header" role="listitem">
                <div class="td-row">
                    <div class="td-name">⚠ ${escapeHtml(parent)} <span class="td-en">${escapeHtml(tr('trigger_dialog_active_count', '({active} von {total} aktiv)', { active: activeCount, total: sortedEntries.length }))}</span></div>
                    <span class="td-votes" title="${escapeHtml(tr('trigger_dialog_total_votes_title', 'Gesamtstimmen dieser Kategorie'))}">👍 ${yesSum} · 👎 ${noSum}</span>
                </div>
            </div>`);

        for (const { t: trItem } of sortedEntries) {
            const enSubtitle = (langLocale !== 'en' && trItem.enName)
                ? `<div class="td-en">DoesTheDogDie: „${escapeHtml(trItem.enName)}“</div>`
                : '';
            items.push(`
                <div class="trigger-detail-item trigger-sub-item${trItem.enabled === false ? ' disabled' : ''}" role="listitem">
                    <div class="td-row">
                        <div class="td-name">${triggerLabelHtml(trItem)}${trItem.enabled === false ? ` <span class="hint">${escapeHtml(tr('trigger_dialog_hidden_tag', '(ausgeblendet)'))}</span>` : ''}</div>
                        <span class="td-votes" title="${escapeHtml(tr('trigger_dialog_community_votes_title', 'Community-Stimmen'))}">👍 ${Number(trItem.yesVotes || 0)} · 👎 ${Number(trItem.noVotes || 0)}</span>
                    </div>
                    ${enSubtitle}
                    ${trItem.comment ? `<div class="td-comment">„${escapeHtml(trItem.comment)}“</div>` : ''}
                </div>`);
        }
    }

    const customList = Array.isArray(movie.customTriggers) ? movie.customTriggers : [];
    for (const c of customList) {
        if (!c) continue;
        items.push(`<div class="trigger-detail-item" role="listitem"><div class="td-name">✎ ${escapeHtml(toSwissGerman(c))}</div><div class="td-en">${escapeHtml(tr('trigger_dialog_team_note', 'Eigener Hinweis des Teams'))}</div></div>`);
    }

    const listEl = document.getElementById('trigger-dialog-list');
    if (listEl) {
        listEl.innerHTML = items.length
            ? items.join('')
            : `<div class="trigger-detail-item" role="listitem">${escapeHtml(tr('trigger_dialog_empty', 'Keine bestätigten Triggerwarnungen vorhanden. Bitte ggf. direkt auf DoesTheDogDie prüfen.'))}</div>`;
        listEl.style.display = 'block';
    }

    const linkEl = document.getElementById('trigger-dialog-link');
    linkEl.href = getDtddLink(movie);
    linkEl.textContent = movie.dtddUrl
        ? tr('trigger_open_movie_page', 'Filmseite auf DoesTheDogDie öffnen ↗')
        : tr('trigger_search_on_dtdd', 'Auf DoesTheDogDie suchen ↗');

    openModalOverlay(document.getElementById('trigger-dialog'));
    if (listEl) {
        void listEl.offsetHeight;
    }
}

function toggleTriggerFilter() {
    const c = document.getElementById('trigger-exclude-body');
    const i = document.getElementById('trigger-filter-toggle-icon');
    const open = c.style.display === 'none';
    c.style.display = open ? '' : 'none';
    i.textContent = open ? '▲' : '▼';
}

function toggleMovieList(force) {
    const body = document.getElementById('movie-list-body');
    const icon = document.getElementById('movie-list-toggle-icon');
    if (!body) return;
    const collapse = typeof force === 'boolean' ? force : body.style.display !== 'none';
    body.style.display = collapse ? 'none' : '';
    if (icon) icon.textContent = collapse ? '▶' : '▼';
    try { localStorage.setItem('filmsammlung_movie_list_collapsed', collapse ? '1' : '0'); } catch (e) {}
}

let triggerCounts = new Map();
let triggerAliases = new Map();

function renderTriggerChips() {
    const container = document.getElementById('trigger-exclude-filter');
    if (!container) return;
    if (triggerCounts.size === 0) {
        const emptyTriggers = typeof t === 'function'
            ? t('trigger_none_yet', 'Noch keine Triggerwarnungen in der Sammlung gefunden.')
            : 'Noch keine Triggerwarnungen in der Sammlung gefunden.';
        container.innerHTML = `<span class="hint">${escapeHtml(emptyTriggers)}</span>`;
        return;
    }
    const langLocale = typeof getAppLanguage === 'function' ? getAppLanguage() : 'de-CH';
    const search = (document.getElementById('trigger-search')?.value || '').trim().toLocaleLowerCase(langLocale);
    const sortLabels = arr => arr.sort((a, b) => a.localeCompare(b, langLocale));
    const selected = sortLabels([...excludedTriggers]);
    const matchesSearch = label => label.toLocaleLowerCase(langLocale).includes(search)
        || [...(triggerAliases.get(label) || [])].some(a => a.includes(search));
    const matches = sortLabels([...triggerCounts.keys()].filter(l => !excludedTriggers.has(l) && (!search || matchesSearch(l)))).slice(0, 50);
    const showAgainTitle = typeof t === 'function' ? t('trigger_chip_show_again', 'Wieder einblenden') : 'Wieder einblenden';
    const hideTitle = typeof t === 'function' ? t('trigger_chip_hide', 'Filme mit diesem Trigger ausblenden') : 'Filme mit diesem Trigger ausblenden';
    const chip = label => {
        const active = excludedTriggers.has(label);
        return `<button type="button" class="chip trigger-chip${active ? ' active' : ''}" data-trigger="${escapeHtml(label)}"
            onclick="toggleTriggerExclusion(this.dataset.trigger)" title="${escapeHtml(active ? showAgainTitle : hideTitle)}">${escapeHtml(label)}<span class="chip-count">${triggerCounts.get(label) || 0}</span></button>`;
    };
    let html = '';
    if (selected.length) {
        const excludedLabel = typeof t === 'function'
            ? t('trigger_excluded_label', 'Ausgeschlossen (klicken zum Entfernen):')
            : 'Ausgeschlossen (klicken zum Entfernen):';
        html += `<div class="trigger-selected-group"><span class="hint">${escapeHtml(excludedLabel)}</span>${selected.map(chip).join('')}</div>`;
    }
    if (matches.length) {
        html += matches.map(chip).join('');
    } else if (search) {
        const noMatchText = typeof t === 'function'
            ? t('trigger_no_matches', 'Keine Treffer für „{query}“.', { query: search })
            : `Keine Treffer für „${search}“.`;
        html += `<span class="hint">${escapeHtml(noMatchText)}</span>`;
    }
    container.innerHTML = html;
}

function populateTriggerFilter() {
    const container = document.getElementById('trigger-exclude-filter');
    if (!container) return;

    const counts = new Map();
    triggerAliases = new Map();
    for (const movie of movies) {
        for (const label of new Set(getMovieTriggerLabels(movie))) {
            counts.set(label, (counts.get(label) || 0) + 1);
        }
        for (const t of getActiveTriggers(movie)) {
            const disp = getTriggerDisplay(t);
            const parent = disp.parent;
            if (!parent) continue;
            if (!triggerAliases.has(parent)) triggerAliases.set(parent, new Set());
            [disp.de, disp.deLabel, disp.en, disp.parentDe, t.enName, t.enQuestion, t.enShort]
                .filter(Boolean)
                .forEach(a => triggerAliases.get(parent).add(toSwissGerman(String(a)).toLocaleLowerCase('de-CH')));
        }
    }
    for (const t of [...excludedTriggers]) {
        if (!counts.has(t)) excludedTriggers.delete(t);
    }

    const cnt = document.getElementById('trigger-exclude-count');
    if (cnt) cnt.textContent = excludedTriggers.size ? ` (${excludedTriggers.size})` : '';
    const resetBtn = document.getElementById('trigger-exclude-reset');
    if (resetBtn) resetBtn.style.display = excludedTriggers.size ? '' : 'none';

    triggerCounts = counts;
    renderTriggerChips();
}

function toggleTriggerExclusion(label) {
    if (excludedTriggers.has(label)) excludedTriggers.delete(label);
    else excludedTriggers.add(label);
    applyFilters();
}

function clearTriggerExclusions() {
    excludedTriggers.clear();
    applyFilters();
}

// Trigger-Liste im Edit-Dialog (nach Eltern-Kategorie gruppiert, alle Details/Stimmen/Kommentare erhalten)
function renderEditTriggerList() {
    const list = document.getElementById('edit-trigger-list');
    const link = document.getElementById('edit-dtdd-link');
    if (!list || !editDtddDraft) return;
    const tr = (k, fb, vars) => (typeof t === 'function' ? t(k, fb, vars) : fb);
    const langLocale = typeof getAppLanguage === 'function' ? getAppLanguage() : 'de-CH';

    if (editDtddDraft.triggers.length === 0) {
        const emptyText = editDtddDraft.reason === 'ok'
            ? tr('trigger_none_confirmed', 'Keine bestätigten Trigger auf DoesTheDogDie.')
            : (getDtddStatusText(editDtddDraft.reason) || tr('trigger_edit_none_loaded', 'Noch keine Trigger geladen.'));
        list.innerHTML = `<span class="hint">${escapeHtml(emptyText)}</span>`;
    } else {
        const grouped = new Map();
        editDtddDraft.triggers.forEach((trItem, idx) => {
            const disp = getTriggerDisplay(trItem);
            const parent = disp.parent;
            if (!parent) return;
            if (!grouped.has(parent)) grouped.set(parent, []);
            grouped.get(parent).push({ t: trItem, idx, disp });
        });

        let html = '';
        for (const [parent, entries] of [...grouped.entries()].sort((a, b) => a[0].localeCompare(b[0], langLocale))) {
            html += `<div style="grid-column:1 / -1; margin-top:6px; font-weight:600; font-size:0.84rem; color:var(--text-muted); border-bottom:1px solid var(--border); padding-bottom:2px;">⚠ ${escapeHtml(parent)} (${entries.length})</div>`;
            html += entries.map(({ t: trItem, idx }) => {
                const commentSuffix = trItem.comment
                    ? '\n' + tr('trigger_edit_comment_prefix', 'Kommentar: {comment}', { comment: trItem.comment })
                    : '';
                return `
                <label title="${escapeHtml(triggerTooltip(trItem) + commentSuffix)}">
                    <input type="checkbox" data-idx="${idx}" ${trItem.enabled !== false ? 'checked' : ''}>
                    <span>${triggerLabelHtml(trItem)} <span class="en-tag">${trItem.yesVotes}/${trItem.noVotes}</span></span>
                </label>`;
            }).join('');
        }
        if (!html) {
            html = `<span class="hint">${escapeHtml(tr('trigger_none_confirmed', 'Keine bestätigten Trigger auf DoesTheDogDie.'))}</span>`;
        }
        list.innerHTML = html;
    }

    if (link) {
        link.href = editDtddDraft.url || editDtddDraft.searchUrl;
        link.textContent = editDtddDraft.url
            ? tr('trigger_open_movie_page', 'Filmseite auf DoesTheDogDie öffnen ↗')
            : tr('trigger_search_on_dtdd', 'Auf DoesTheDogDie suchen ↗');
    }
}

async function reloadTriggersForEdit() {
    const movie = movies[editingMovieIndex];
    if (!movie || !editDtddDraft) return;

    const btn = document.getElementById('edit-reload-triggers');
    btn.disabled = true;
    btn.textContent = '⏳ Lade Trigger…';

    document.querySelectorAll('#edit-trigger-list input[type="checkbox"]').forEach(cb => {
        const t = editDtddDraft.triggers[parseInt(cb.dataset.idx, 10)];
        if (t) t.enabled = cb.checked;
    });

    const temp = applyDtddResult(
        { dtddTriggers: editDtddDraft.triggers },
        await fetchDtddTriggers({ ...movie, dtddMediaId: editDtddDraft.mediaId, title: document.getElementById('edit-title').value.trim() || movie.title })
    );
    editDtddDraft = {
        triggers: temp.dtddTriggers,
        mediaId: temp.dtddMediaId,
        url: temp.dtddUrl,
        searchUrl: temp.dtddSearchUrl,
        reason: temp.dtddStatus,
        fetchedAt: temp.dtddFetchedAt
    };
    renderEditTriggerList();

    btn.disabled = false;
    btn.textContent = '🔄 Trigger von DoesTheDogDie neu laden';
    showToast(temp.dtddStatus === 'ok'
        ? `${temp.dtddTriggers.length} bestätigte Trigger geladen. Zum Übernehmen speichern.`
        : getDtddStatusText(temp.dtddStatus) || (typeof t === 'function' ? t('dtdd_status_error', 'Trigger konnten nicht geladen werden.') : 'Trigger konnten nicht geladen werden.'));
}

async function reloadAllTriggersImpl() {
    if (typeof guardWriteAction === 'function' && !guardWriteAction()) return;
    if (movies.length === 0) {
        showToast('Keine Filme vorhanden.');
        return;
    }
    if (!confirm(`Triggerwarnungen für ${movies.length} Filme von DoesTheDogDie neu laden?`)) return;

    let loaded = 0;
    const updatedList = [];
    for (let i = 0; i < movies.length; i++) {
        updateProgress((i + 1) / movies.length);
        const result = await fetchDtddTriggers(movies[i]);
        if ((i === 0 && ['no_api_key', 'invalid_api_key', 'proxy_unavailable'].includes(result.reason))
            || result.reason === 'monthly_limit' || result.reason === 'rate_limited') {
            hideProgress();
            applyDtddResult(movies[i], result);
            updatedList.push(movies[i]);
            saveMovies(movies);
            if (typeof syncOnMoviesUpserted === 'function') syncOnMoviesUpserted(updatedList);
            applyFilters();
            showToast(`${getDtddStatusText(result.reason)} – Abbruch.`);
            return;
        }
        applyDtddResult(movies[i], result);
        updatedList.push(movies[i]);
        if (result.found) loaded++;
        showToast(`Trigger ${i + 1}/${movies.length}: ${movies[i].title}`);
        await new Promise(r => setTimeout(r, parseInt(settings.requestDelayMs, 10) || 300));
    }
    hideProgress();
    saveMovies(movies);
    if (typeof syncOnMoviesUpserted === 'function') syncOnMoviesUpserted(updatedList);
    applyFilters();
    showToast(`Trigger aktualisiert: ${loaded} von ${movies.length} Filmen auf DoesTheDogDie gefunden.`);
}


// ===================================================================
// Fehlende Teile von Filmreihen (TMDB-Collections)
// ===================================================================

const collectionsRequested = new Set();

function normalizeTitleKey(title) {
    return String(title || '').toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/ß/g, 'ss')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
}

function findOwnedMovieForPart(part, owned) {
    return owned.find(m => {
        if (m.id != null && String(m.id) === String(part.id)) return true;
        const sameYear = !m.year || !part.year || m.year === part.year;
        if (!sameYear) return false;
        const titles = [m.title, m.originalTitle].map(normalizeTitleKey).filter(Boolean);
        return titles.includes(normalizeTitleKey(part.title)) || (part.originalTitle && titles.includes(normalizeTitleKey(part.originalTitle)));
    }) || null;
}

function computeSeriesStatus() {
    const today = new Date().toISOString().slice(0, 10);
    const groups = new Map();
    for (const m of movies) {
        if (!m.collectionId) continue;
        if (!groups.has(m.collectionId)) groups.set(m.collectionId, []);
        groups.get(m.collectionId).push(m);
    }

    const cache = loadCollectionCache();
    const result = [];
    for (const [collectionId, ownedMovies] of groups) {
        const collection = cache[collectionId];
        if (!collection) continue;

        const released = [], upcoming = [];
        for (const part of collection.parts) {
            if (part.releaseDate && part.releaseDate <= today) released.push(part);
            else upcoming.push(part);
        }
        const owned = [], missing = [];
        for (const part of released) {
            const movie = findOwnedMovieForPart(part, ownedMovies);
            if (movie) owned.push({ part, movie });
            else missing.push(part);
        }
        result.push({ collectionId, name: collection.name, released, upcoming, owned, missing });
    }
    return result.sort((a, b) => a.name.localeCompare(b.name, 'de-CH'));
}

function partLabel(part) {
    const titleWithYear = `${part.title}${part.year ? ` (${part.year})` : ''}`;
    return typeof t === 'function'
        ? t('series_part_label', 'Teil {num}: {title}', { num: part.partNumber, title: titleWithYear })
        : `Teil ${part.partNumber}: ${titleWithYear}`;
}

function renderSeriesSection() {
    if (!renderSeriesSection._init) {
        renderSeriesSection._init = true;
        if (localStorage.getItem('filmsammlung_series_collapsed') === '1') toggleSeriesSection(true);
    }
    const listEl = document.getElementById('series-list');
    const countEl = document.getElementById('series-missing-count');
    if (!listEl) return;

    const status = computeSeriesStatus();
    const incomplete = status.filter(s => s.missing.length > 0);
    if (countEl) countEl.textContent = incomplete.length;

    if (incomplete.length === 0) {
        let msg;
        if (status.length > 0) {
            const noun = status.length === 1
                ? (typeof t === 'function' ? t('series_noun_one', 'Reihe') : 'Reihe')
                : (typeof t === 'function' ? t('series_noun_many', 'Reihen') : 'Reihen');
            msg = typeof t === 'function'
                ? t('series_all_complete_count', '✅ Alle erkannten Filmreihen in deiner Sammlung sind vollständig. ({count} {noun} geprüft)', { count: status.length, noun })
                : `✅ Alle erkannten Filmreihen in deiner Sammlung sind vollständig. (${status.length} ${noun} geprüft)`;
        } else if (movies.length > 0) {
            msg = typeof t === 'function'
                ? t('series_none_detected', 'Noch keine Filmreihen erkannt. Klicke auf „🔄 Filmreihen prüfen / aktualisieren“, um bestehende Filme mit TMDB abzugleichen.')
                : 'Noch keine Filmreihen erkannt. Klicke auf „🔄 Filmreihen prüfen / aktualisieren“, um bestehende Filme mit TMDB abzugleichen.';
        } else {
            msg = typeof t === 'function'
                ? t('series_all_complete', 'Alle erkannten Filmreihen in deiner Sammlung sind vollständig.')
                : 'Alle erkannten Filmreihen in deiner Sammlung sind vollständig.';
        }
        listEl.innerHTML = `<div class="series-empty">${escapeHtml(msg)}</div>`;
        return;
    }

    const addPartText = typeof t === 'function' ? t('series_add_part_btn', '➕ Hinzufügen') : '➕ Hinzufügen';
    const upcomingLabel = typeof t === 'function' ? t('series_upcoming_label', 'Noch nicht erschienen:') : 'Noch nicht erschienen:';
    const ownedLabel = typeof t === 'function' ? t('series_owned_label', 'Vorhandene Teile:') : 'Vorhandene Teile:';
    const missingLabel = typeof t === 'function' ? t('series_missing_label', 'Fehlende Teile:') : 'Fehlende Teile:';

    listEl.innerHTML = incomplete.map(s => {
        const ownedHtml = s.owned.map(({ part }) =>
            `<span class="part-badge owned">✓ ${escapeHtml(partLabel(part))}</span>`).join('') || '<span class="hint">–</span>';
        const missingHtml = s.missing.map(part =>
            `<span class="part-badge missing">✗ ${escapeHtml(partLabel(part))}
                <button type="button" class="btn btn-small btn-primary" onclick="addSeriesPart(${part.id}, this)">${escapeHtml(addPartText)}</button></span>`).join('');
        const upcomingHtml = s.upcoming.length
            ? `<div class="series-row"><span class="series-row-label">${escapeHtml(upcomingLabel)}</span><div class="series-parts">${s.upcoming.map(part =>
                `<span class="part-badge upcoming">⏳ ${escapeHtml(partLabel(part))}</span>`).join('')}</div></div>`
            : '';
        const progressText = typeof t === 'function'
            ? t('series_progress_badge', '{owned} von {released} Teilen vorhanden', { owned: s.owned.length, released: s.released.length })
            : `${s.owned.length} von ${s.released.length} Teilen vorhanden`;
        return `
            <div class="series-card">
                <div class="series-card-head">
                    <h3>${escapeHtml(s.name)}</h3>
                    <span class="progress-badge">${escapeHtml(progressText)}</span>
                </div>
                <div class="series-row"><span class="series-row-label">${escapeHtml(ownedLabel)}</span><div class="series-parts">${ownedHtml}</div></div>
                <div class="series-row"><span class="series-row-label">${escapeHtml(missingLabel)}</span><div class="series-parts">${missingHtml}</div></div>
                ${upcomingHtml}
            </div>`;
    }).join('');
    if (typeof applyRolePermissionsUI === 'function') applyRolePermissionsUI();
}

async function ensureCollectionsLoaded() {
    const ids = [...new Set(movies.map(m => m.collectionId).filter(Boolean))]
        .filter(id => !getCachedCollection(id) && !collectionsRequested.has(id));
    renderSeriesSection();
    if (ids.length === 0) return;

    for (const id of ids) {
        collectionsRequested.add(id);
        await fetchTmdbCollection(id);
    }
    renderSeriesSection();
}

async function scanSeriesImpl() {
    if (movies.length === 0) {
        showToast('Keine Filme in der Sammlung.');
        return;
    }
    const btn = document.getElementById('series-scan-btn');
    btn.disabled = true;
    const delay = parseInt(settings.requestDelayMs, 10) || 300;

    try {
        const unchecked = movies.filter(m =>
            !('collectionId' in m)
            && (!m.mediaType || m.mediaType === 'movie')
            && !(m.id == null && (m.source === 'manual' || !!m.localId))
        );
        for (let i = 0; i < unchecked.length; i++) {
            const m = unchecked[i];
            btn.textContent = `⏳ Prüfe Filme ${i + 1}/${unchecked.length}…`;
            updateProgress((i + 1) / unchecked.length);

            let tmdbId = typeof m.id === 'number' || /^\d+$/.test(String(m.id || '')) ? m.id : null;
            if (!tmdbId) {
                const hit = await searchTmdb(m.title);
                const hitYear = hit && hit.release_date ? parseInt(hit.release_date.slice(0, 4), 10) : null;
                if (hit && (!m.year || !hitYear || hitYear === m.year)) tmdbId = hit.id;
            }
            if (tmdbId) {
                const details = await getMovieDetailsFromTmdb(tmdbId);
                if (details) {
                    m.collectionId = details.collectionId;
                    m.collectionName = details.collectionName;
                    if (!m.imdbId) m.imdbId = details.imdbId;
                    if (!m.director) m.director = details.director;
                    if (!m.voteAverage) m.voteAverage = details.voteAverage;
                    if (!m.originalTitle) m.originalTitle = details.originalTitle;
                }
            } else {
                m.collectionId = null;
            }
            await new Promise(r => setTimeout(r, delay));
        }
        saveMovies(movies);

        const ids = [...new Set(movies.map(m => m.collectionId).filter(Boolean))];
        for (let i = 0; i < ids.length; i++) {
            btn.textContent = `⏳ Lade Filmreihen ${i + 1}/${ids.length}…`;
            updateProgress((i + 1) / ids.length);
            await fetchTmdbCollection(ids[i], true);
        }

        hideProgress();
        applyFilters();
        const missingCount = computeSeriesStatus().filter(s => s.missing.length).length;
        showToast(`${ids.length} Filmreihen geprüft – ${missingCount} mit fehlenden Teilen.`);
    } catch (e) {
        hideProgress();
        showToast(`Fehler bei der Filmreihen-Prüfung: ${e.message}`);
    } finally {
        btn.disabled = false;
        btn.textContent = '🔄 Filmreihen prüfen / aktualisieren';
    }
}

async function addSeriesPart(tmdbId, btn) {
    if (typeof guardWriteAction === 'function' && !guardWriteAction()) return;
    if (movies.some(m => (!m.mediaType || m.mediaType === 'movie') && String(m.id) === String(tmdbId))) {
        showToast('Dieser Film ist bereits in der Sammlung.');
        return;
    }
    if (btn) { btn.disabled = true; btn.textContent = '⏳'; }

    try {
        const movie = await getMovieDetailsFromTmdb(tmdbId);
        if (!movie) throw new Error('Film konnte nicht von TMDB geladen werden.');
        if (movie.fsk === 'unknown') {
            const wikiFsk = await getFskFromGermanWikipedia(movie.title);
            if (wikiFsk !== null) movie.fsk = wikiFsk;
        }
        applyDtddResult(movie, await fetchDtddTriggers(movie));
        movies.push(movie);
        saveMovies(movies);
        if (typeof syncOnMoviesUpserted === 'function') syncOnMoviesUpserted([movie]);
        applyFilters();
        showToast(`„${movie.title}“ hinzugefügt!`);
    } catch (e) {
        showToast(`Fehler: ${e.message}`);
        if (btn) { btn.disabled = false; btn.textContent = '➕ Hinzufügen'; }
    }
}

function getSeriesExportText(movie, seriesStatus) {
    if (!movie.collectionId) return '';
    const s = (seriesStatus || computeSeriesStatus()).find(x => x.collectionId === movie.collectionId);
    if (!s) return movie.collectionName || '';
    const own = s.owned.find(o => o.movie === movie);
    let text = s.name + (own ? ` – Teil ${own.part.partNumber} von ${s.released.length}` : '');
    if (s.missing.length) {
        text += `; fehlend: ${s.missing.map(partLabel).join(', ')}`;
    }
    return text;
}

function refetchMissing() { return runTerminalAction('Fehlende Infos neu laden', refetchMissingImpl); }

function reloadAllTriggers() { return runTerminalAction('Trigger für alle Filme neu laden', reloadAllTriggersImpl); }

function scanSeries() { return runTerminalAction('Fehlende Teile von Filmreihen prüfen', scanSeriesImpl); }

async function lookupDtddImpl(index) {
    if (typeof guardWriteAction === 'function' && !guardWriteAction()) return;
    const movie = movies[index];
    if (!movie) return;
    showToast(`Suche „${movie.title}“ auf DoesTheDogDie…`);
    await resolveEnglishIds(movie, true);
    movie.dtddMediaId = null;
    const result = await fetchDtddTriggers(movie);
    applyDtddResult(movie, result);
    saveMovies(movies);
    if (typeof syncOnMoviesUpserted === 'function') syncOnMoviesUpserted([movie]);
    applyFilters();
    showToast(result.found
        ? `${result.triggers.length} bestätigte Trigger geladen.`
        : (getDtddStatusText(result.reason) || (typeof t === 'function' ? t('dtdd_status_not_found', 'Nicht auf DoesTheDogDie gefunden.') : 'Nicht auf DoesTheDogDie gefunden.')));
    openTriggerDialog(index);
}

function lookupDtdd(index) {
    return runTerminalAction('DTDD-Suche (Einzelfilm)', () => lookupDtddImpl(index));
}

let webTriggerCheckRunning = false;
let webTriggerCheckAbort = false;
let webTriggerCheckAbortController = null;
let androidStopPending = false;
let lastTriggerCheckBannerState = null;
let lastAndroidCompletionSignature = '';
let androidDrainInFlight = false;
let androidDrainPending = false;

function hasAndroidTriggerCheckBridge() {
    return typeof window !== 'undefined'
        && !!window.AndroidTriggerCheckBridge
        && typeof window.AndroidTriggerCheckBridge.startBackgroundCheck === 'function';
}

function buildTriggerClientKey(movie) {
    if (!movie) return '';
    return `${String(movie.id || '')}|${normalizeTitleKey(movie.title || '')}|${movie.year || ''}`;
}

function findMovieByTriggerClientKey(clientKey) {
    if (!clientKey) return null;
    return movies.find(m => buildTriggerClientKey(m) === clientKey && !m.dtddFetchedAt)
        || movies.find(m => buildTriggerClientKey(m) === clientKey)
        || null;
}

function recordDtddUsageBatch(delta) {
    const n = parseInt(delta, 10) || 0;
    if (n <= 0) return;
    const u = getDtddUsage();
    u.count += n;
    try { localStorage.setItem(DTDD_USAGE_KEY, JSON.stringify(u)); } catch (e) {}
    updateDtddUsageStatus();
}

function mapRawAndroidTriggers(rawTriggers) {
    if (!Array.isArray(rawTriggers)) return [];
    return rawTriggers.map(item => {
        const enName = String(item.enName || '');
        const enShort = String(item.enShort || '');
        const enQuestion = String(item.enQuestion || '');
        const tr = typeof translateDtddTopic === 'function'
            ? translateDtddTopic(enShort, enName, enQuestion)
            : { de: enShort || enName || enQuestion, translated: false };
        const parentCategory = typeof resolveTriggerParentLabel === 'function'
            ? resolveTriggerParentLabel({ enShort, enName, enQuestion, deName: tr.de }, tr.de)
            : tr.de;
        return {
            topicId: item.topicId ?? null,
            enName: enName || enQuestion || enShort,
            enShort,
            enQuestion,
            deName: tr.de,
            parentCategory,
            translated: tr.translated,
            yesVotes: Number(item.yesVotes || 0),
            noVotes: Number(item.noVotes || 0),
            comment: String(item.comment || '').slice(0, 500),
            enabled: item.enabled !== false
        };
    });
}

function renderTriggerCheckBanner(state) {
    const banner = document.getElementById('trigger-check-banner');
    const titleEl = document.getElementById('trigger-check-banner-title');
    const metaEl = document.getElementById('trigger-check-banner-meta');
    const fillEl = document.getElementById('trigger-check-banner-fill');
    const stopBtn = document.getElementById('btn-stop-trigger-check');

    if (!state || !state.visible) {
        lastTriggerCheckBannerState = null;
        if (banner) banner.style.display = 'none';
        return;
    }

    lastTriggerCheckBannerState = { ...state };
    if (!banner) return;

    const done = Math.max(0, Number(state.done || 0));
    const total = Math.max(1, Number(state.total || 1));
    const pct = Math.min(100, Math.max(0, Math.round((done / total) * 100)));
    const left = Math.max(0, getDtddLimits().perMonth - getDtddUsage().count);
    const titleKey = state.mode === 'android' ? 'trigger_bg_running_android' : 'trigger_bg_running_web';
    const defaultTitle = state.mode === 'android'
        ? `🔍 Trigger-Check läuft im Hintergrund (${done}/${total})…`
        : `🔍 Trigger-Check läuft (${done}/${total})…`;

    if (titleEl) {
        titleEl.textContent = typeof t === 'function'
            ? t(titleKey, defaultTitle, { done, total })
            : defaultTitle;
    }
    if (metaEl) {
        const curTitle = String(state.currentTitle || '').trim();
        if (curTitle) {
            metaEl.textContent = typeof t === 'function'
                ? t('trigger_bg_meta', 'Aktuell: {title} · Monatsbudget übrig: {left}', { title: curTitle, left })
                : `Aktuell: ${curTitle} · Monatsbudget übrig: ${left}`;
        } else {
            metaEl.textContent = typeof t === 'function'
                ? t('trigger_bg_meta_no_title', 'Monatsbudget übrig: {left} Anfragen', { left })
                : `Monatsbudget übrig: ${left} Anfragen`;
        }
    }
    if (fillEl) fillEl.style.width = `${pct}%`;
    if (stopBtn) {
        stopBtn.disabled = !!state.stopping;
        stopBtn.textContent = typeof t === 'function' ? t('trigger_bg_stop_btn', '⏹ Stoppen') : '⏹ Stoppen';
    }
    banner.style.display = 'flex';
}

function buildTriggerCheckDoneMessage(checked, stopReason) {
    const left = Math.max(0, getDtddLimits().perMonth - getDtddUsage().count);
    let stoppedText = '';
    if (stopReason) {
        const reasonLabel = stopReason === 'cancelled'
            ? (typeof t === 'function' ? t('trigger_bg_stopped_label', 'Gestoppt') : 'Gestoppt')
            : getDtddStatusText(stopReason);
        stoppedText = typeof t === 'function'
            ? t('dtdd_check_remaining_stopped', ' (abgebrochen: {reason})', { reason: reasonLabel })
            : ` (abgebrochen: ${reasonLabel})`;
    }
    return typeof t === 'function'
        ? t('dtdd_check_remaining_done', '{checked} Filme geprüft{stopped}. Verbleibend diesen Monat: {left} Anfragen.', {
            checked,
            stopped: stoppedText,
            left
        })
        : `${checked} Filme geprüft${stoppedText}. Verbleibend diesen Monat: ${left} Anfragen.`;
}

async function consumeAndroidPendingTriggerResults() {
    if (!hasAndroidTriggerCheckBridge()) return;
    if (androidDrainInFlight) {
        androidDrainPending = true;
        return;
    }
    androidDrainInFlight = true;
    try {
        do {
            androidDrainPending = false;
            let rawJson = '{}';
            try {
                rawJson = window.AndroidTriggerCheckBridge.drainPendingResults() || '{}';
            } catch (e) {
                break;
            }
            let payload = null;
            try { payload = JSON.parse(rawJson); } catch (e) { payload = null; }
            if (!payload || typeof payload !== 'object') break;

            if (payload.requestsUsed > 0) {
                recordDtddUsageBatch(payload.requestsUsed);
            }

            const rawResults = Array.isArray(payload.results) ? payload.results : [];
            const prepared = [];
            const untranslatedPool = [];

            for (const item of rawResults) {
                if (!item || typeof item !== 'object') continue;
                const movie = findMovieByTriggerClientKey(item.clientKey);
                if (!movie) continue;
                const mappedTriggers = mapRawAndroidTriggers(item.triggers);
                for (const tr of mappedTriggers) {
                    if (!tr.translated) untranslatedPool.push(tr);
                }
                prepared.push({ movie, item, mappedTriggers });
            }

            if (untranslatedPool.length > 0 && typeof translateMissingDtddTopics === 'function') {
                try {
                    await translateMissingDtddTopics(untranslatedPool);
                } catch (e) {}
            }

            const updatedMovies = [];
            for (const entry of prepared) {
                if (entry.item.imdbId && !entry.movie.imdbId) entry.movie.imdbId = entry.item.imdbId;
                if (entry.item.englishTitle && !entry.movie.englishTitle) entry.movie.englishTitle = entry.item.englishTitle;
                applyDtddResult(entry.movie, {
                    found: !!entry.item.found,
                    mediaId: entry.item.mediaId ?? null,
                    url: entry.item.url || null,
                    searchUrl: entry.item.searchUrl || buildDtddSearchUrl(entry.movie.englishTitle || entry.movie.originalTitle || entry.movie.title),
                    triggers: entry.mappedTriggers,
                    reason: entry.item.reason || 'error',
                    fetchedAt: entry.item.fetchedAt || new Date().toISOString()
                });
                updatedMovies.push(entry.movie);
            }

            if (updatedMovies.length > 0) {
                saveMovies(movies);
                if (typeof syncOnMoviesUpserted === 'function') {
                    try { syncOnMoviesUpserted(updatedMovies); } catch (e) {}
                }
                applyFilters();
            }

            const st = payload.status && typeof payload.status === 'object' ? payload.status : null;
            if (st) {
                const wasBannerVisible = !!(lastTriggerCheckBannerState && lastTriggerCheckBannerState.visible);
                if (st.running) {
                    const isStopping = androidStopPending || !!st.stopRequested;
                    renderTriggerCheckBanner({
                        visible: true,
                        mode: 'android',
                        done: Number(st.done || 0),
                        total: Number(st.total || 0),
                        currentTitle: String(st.currentTitle || ''),
                        stopping: isStopping
                    });
                } else {
                    androidStopPending = false;
                    renderTriggerCheckBanner({ visible: false });
                    if (st.finishedAt && Number(st.total || 0) > 0) {
                        const sig = `${st.finishedAt}:${st.done}:${st.total}:${st.stopReason || ''}`;
                        if (sig !== lastAndroidCompletionSignature && (updatedMovies.length > 0 || wasBannerVisible)) {
                            lastAndroidCompletionSignature = sig;
                            showToast(buildTriggerCheckDoneMessage(Number(st.done || 0), st.stopReason || ''), { durationMs: 5000 });
                        } else {
                            lastAndroidCompletionSignature = sig;
                        }
                    }
                }
            }
        } while (androidDrainPending);
    } finally {
        androidDrainInFlight = false;
    }
}

window.onAndroidTriggerCheckUpdate = function () {
    consumeAndroidPendingTriggerResults();
};

function stopBackgroundTriggerCheck() {
    if (hasAndroidTriggerCheckBridge()) {
        let androidActive = false;
        let st = {};
        try {
            st = JSON.parse(window.AndroidTriggerCheckBridge.getStatus() || '{}') || {};
            androidActive = !!st.running;
        } catch (e) {}
        if (!androidActive && lastTriggerCheckBannerState && lastTriggerCheckBannerState.visible && lastTriggerCheckBannerState.mode === 'android') {
            androidActive = true;
        }
        if (androidActive || (typeof window.AndroidTriggerCheckBridge.stopBackgroundCheck === 'function' && !webTriggerCheckRunning)) {
            androidStopPending = true;
            try {
                window.AndroidTriggerCheckBridge.stopBackgroundCheck();
            } catch (e) {}
            if (androidActive) {
                renderTriggerCheckBanner({
                    ...(lastTriggerCheckBannerState || { visible: true, mode: 'android', done: Number(st.done || 0), total: Number(st.total || 0) }),
                    visible: true,
                    stopping: true
                });
                showToast(typeof t === 'function' ? t('trigger_bg_stopping', 'Trigger-Check wird gestoppt…') : 'Trigger-Check wird gestoppt…');
                setTimeout(() => consumeAndroidPendingTriggerResults(), 350);
                setTimeout(() => consumeAndroidPendingTriggerResults(), 1200);
                return;
            }
        }
    }
    if (webTriggerCheckRunning) {
        webTriggerCheckAbort = true;
        if (webTriggerCheckAbortController) {
            try { webTriggerCheckAbortController.abort(); } catch (e) {}
        }
        renderTriggerCheckBanner({
            ...(lastTriggerCheckBannerState || { visible: true, mode: 'web', done: 0, total: 1 }),
            visible: true,
            stopping: true
        });
        showToast(typeof t === 'function' ? t('trigger_bg_stopping', 'Trigger-Check wird gestoppt…') : 'Trigger-Check wird gestoppt…');
    } else {
        androidStopPending = false;
        renderTriggerCheckBanner({ visible: false });
    }
}

async function checkRemainingMoviesImpl() {
    if (typeof guardWriteAction === 'function' && !guardWriteAction()) return;

    if (webTriggerCheckRunning) {
        showToast(typeof t === 'function' ? t('trigger_bg_already_running', 'Ein Trigger-Check läuft bereits.') : 'Ein Trigger-Check läuft bereits.');
        return;
    }
    if (hasAndroidTriggerCheckBridge()) {
        try {
            const st = JSON.parse(window.AndroidTriggerCheckBridge.getStatus() || '{}');
            if (st && st.running) {
                renderTriggerCheckBanner({
                    visible: true,
                    mode: 'android',
                    done: Number(st.done || 0),
                    total: Number(st.total || 0),
                    currentTitle: String(st.currentTitle || '')
                });
                showToast(typeof t === 'function' ? t('trigger_bg_already_running', 'Ein Trigger-Check läuft bereits.') : 'Ein Trigger-Check läuft bereits.');
                return;
            }
        } catch (e) {}
    }

    const L = getDtddLimits();
    const remaining = L.perMonth - getDtddUsage().count;
    const todo = movies.filter(m => !m.dtddFetchedAt);
    if (todo.length === 0) {
        showToast('Alle Filme wurden bereits auf DoesTheDogDie geprüft.');
        return;
    }
    if (remaining <= 0) {
        showToast('Monatsbudget aufgebraucht – bitte im nächsten Monat erneut prüfen.');
        return;
    }

    const isAndroid = hasAndroidTriggerCheckBridge();
    const confirmKey = isAndroid ? 'trigger_bg_confirm_android' : 'trigger_bg_confirm_web';
    const confirmDefault = isAndroid
        ? `${todo.length} Filme sind noch nicht geprüft. Verbleibendes Monatsbudget: ${remaining} Anfragen (ein Film braucht 1–4 Anfragen, max. ${L.perMinute}/Min.).\n\nDer Trigger-Check läuft auf Android im Hintergrund weiter (mit Fortschritts-Benachrichtigung), auch wenn du die App minimierst. Jetzt starten?`
        : `${todo.length} Filme sind noch nicht geprüft. Verbleibendes Monatsbudget: ${remaining} Anfragen (ein Film braucht 1–4 Anfragen, max. ${L.perMinute}/Min.).\n\nDer Check läuft oben im Banner weiter und du kannst die App normal weiterbenutzen (mit Stopp-Taste). Jetzt starten?`;
    const confirmText = typeof t === 'function'
        ? t(confirmKey, confirmDefault, { count: todo.length, remaining, perMin: L.perMinute })
        : confirmDefault;
    if (!confirm(confirmText)) return;

    if (isAndroid) {
        const payload = {
            lang: typeof getAppLanguage === 'function' ? getAppLanguage() : 'de-CH',
            perMinute: L.perMinute,
            remainingMonthly: remaining,
            todo: todo.map(m => ({
                clientKey: buildTriggerClientKey(m),
                id: m.id != null ? String(m.id) : '',
                mediaType: typeof normalizeMediaType === 'function' ? normalizeMediaType(m.mediaType) : (m.mediaType || 'movie'),
                title: m.title || '',
                originalTitle: m.originalTitle || '',
                englishTitle: m.englishTitle || '',
                imdbId: m.imdbId || '',
                year: m.year || null,
                dtddMediaId: m.dtddMediaId != null ? String(m.dtddMediaId) : ''
            }))
        };
        androidStopPending = false;
        window.AndroidTriggerCheckBridge.startBackgroundCheck(JSON.stringify(payload));
        renderTriggerCheckBanner({
            visible: true,
            mode: 'android',
            done: 0,
            total: todo.length,
            currentTitle: todo[0] ? todo[0].title : ''
        });
        showToast(typeof t === 'function'
            ? t('trigger_bg_started_android', 'Trigger-Check im Hintergrund gestartet ({count} Filme).', { count: todo.length })
            : `Trigger-Check im Hintergrund gestartet (${todo.length} Filme).`);
        return;
    }

    try {
        if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
            Notification.requestPermission().catch(() => {});
        }
    } catch (e) {}

    webTriggerCheckRunning = true;
    webTriggerCheckAbort = false;
    webTriggerCheckAbortController = typeof AbortController !== 'undefined' ? new AbortController() : null;
    let checked = 0;
    let stopReason = null;
    const updatedList = [];
    try {
        for (let i = 0; i < todo.length; i++) {
            if (webTriggerCheckAbort) {
                stopReason = 'cancelled';
                break;
            }
            updateProgress((i + 1) / todo.length);
            renderTriggerCheckBanner({
                visible: true,
                mode: 'web',
                done: i,
                total: todo.length,
                currentTitle: todo[i].title
            });
            const result = await fetchDtddTriggers(todo[i], {
                signal: webTriggerCheckAbortController ? webTriggerCheckAbortController.signal : undefined
            });
            if (result.reason === 'cancelled' || webTriggerCheckAbort) {
                stopReason = 'cancelled';
                break;
            }
            if (['monthly_limit', 'rate_limited', 'proxy_unavailable'].includes(result.reason)) {
                stopReason = result.reason;
                break;
            }
            applyDtddResult(todo[i], result);
            updatedList.push(todo[i]);
            checked++;
            saveMovies(movies);
            applyFilters();
            if (webTriggerCheckAbort) {
                stopReason = 'cancelled';
                break;
            }
            renderTriggerCheckBanner({
                visible: true,
                mode: 'web',
                done: checked,
                total: todo.length,
                currentTitle: todo[i].title
            });
        }
    } finally {
        webTriggerCheckRunning = false;
        webTriggerCheckAbort = false;
        webTriggerCheckAbortController = null;
        hideProgress();
        renderTriggerCheckBanner({ visible: false });
    }

    saveMovies(movies);
    if (typeof syncOnMoviesUpserted === 'function' && updatedList.length) syncOnMoviesUpserted(updatedList);
    applyFilters();
    const doneMsg = buildTriggerCheckDoneMessage(checked, stopReason);
    showToast(doneMsg, { durationMs: 5000 });

    try {
        if (typeof document !== 'undefined' && document.hidden
            && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            const nTitle = typeof t === 'function' ? t('trigger_bg_web_done_notif_title', 'Trigger-Check abgeschlossen') : 'Trigger-Check abgeschlossen';
            const nBody = typeof t === 'function'
                ? t('trigger_bg_web_done_notif_body', '{checked} Filme geprüft.', { checked })
                : `${checked} Filme geprüft.`;
            new Notification(nTitle, { body: nBody });
        }
    } catch (e) {}
}

function checkRemainingMovies() {
    return runTerminalAction('Restliche Filme prüfen', checkRemainingMoviesImpl);
}

// =====================================================================
// Interactive "Click-the-Target" Spotlight Onboarding Tutorial
// =====================================================================
const STORAGE_KEY_TUTORIAL_DONE = 'filmsammlung_tutorial_done_v1';

const SPOTLIGHT_TUTORIAL_STEPS = [
    {
        id: 'add',
        selector: '#btn-add-movies',
        titleKey: 'tutorial_step_add_title',
        descKey: 'tutorial_step_add_desc',
        defaultTitle: 'Filme suchen & hinzufügen',
        defaultDesc: 'Gib oben einen Titel ein und tippe auf „Suchen & hinzufügen“, um deinen ersten Eintrag mit TMDB-Daten und FSK zu erfassen.'
    },
    {
        id: 'scan',
        selector: '#btn-scan-barcode',
        titleKey: 'tutorial_step_scan_title',
        descKey: 'tutorial_step_scan_desc',
        defaultTitle: 'Barcode & QR scannen',
        defaultDesc: 'Öffne den Scanner für DVD-, Blu-ray- oder QR-Codes (Kamera, Foto-Upload oder manuelle Eingabe).'
    },
    {
        id: 'search',
        selector: '#search-input',
        titleKey: 'tutorial_step_search_title',
        descKey: 'tutorial_step_search_desc',
        defaultTitle: 'Sammlung durchsuchen',
        defaultDesc: 'Suche jederzeit blitzschnell nach Titel, Regie, Genre oder Regal-Fach.'
    },
    {
        id: 'filter',
        selector: '.filter-section',
        titleKey: 'tutorial_step_filter_title',
        descKey: 'tutorial_step_filter_desc',
        defaultTitle: 'Filter & Trigger-Ausschluss',
        defaultDesc: 'Filtere nach FSK, Genre, Regal, Status oder schliesse bestimmte Triggerwarnungen aus.'
    },
    {
        id: 'settings',
        selector: '.settings-section h2',
        titleKey: 'tutorial_step_settings_title',
        descKey: 'tutorial_step_settings_desc',
        defaultTitle: 'Einstellungen öffnen',
        defaultDesc: 'Hier änderst du Sprache, Design, Scanner-Optionen, DoesTheDogDie-Limits – und kannst dieses Tutorial neu starten.'
    },
    {
        id: 'sync',
        selector: '#sync-bar h2',
        titleKey: 'tutorial_step_sync_title',
        descKey: 'tutorial_step_sync_desc',
        defaultTitle: 'Konto & Cloud-Sync (optional)',
        defaultDesc: 'Synchronisiere deine Sammlung optional zwischen Geräten oder teile sie sicher in einer Gruppe.'
    }
];

const spotlightState = {
    active: false,
    steps: [],
    index: 0,
    targetEl: null,
    targetClickHandler: null,
    keyHandler: null,
    repositionHandler: null,
    resizeObserver: null,
    rafId: null,
    settleTimer: null
};

function isSpotlightTutorialDone() {
    try {
        if (localStorage.getItem(STORAGE_KEY_TUTORIAL_DONE) === '1') return true;
    } catch (e) {}
    return Boolean(typeof settings === 'object' && settings && settings.onboardingTutorialDone);
}

function markSpotlightTutorialDone() {
    try {
        localStorage.setItem(STORAGE_KEY_TUTORIAL_DONE, '1');
    } catch (e) {}
    try {
        if (typeof settings === 'object' && settings && !settings.onboardingTutorialDone) {
            settings.onboardingTutorialDone = true;
            if (typeof saveSettings === 'function') saveSettings();
        }
    } catch (e) {}
}

function isElementVisibleForTutorial(el) {
    if (!el || typeof el.getBoundingClientRect !== 'function') return false;
    if (el.hidden) return false;
    if (el.closest('[hidden]')) return false;
    const style = window.getComputedStyle(el);
    if (!style || style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
        return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
}

function getActiveTutorialSteps() {
    const scannerEnabled = !(typeof settings === 'object' && settings && settings.barcodeScannerEnabled === false);
    return SPOTLIGHT_TUTORIAL_STEPS.filter(step => {
        if (step.id === 'scan' && !scannerEnabled) return false;
        const el = document.querySelector(step.selector);
        return isElementVisibleForTutorial(el);
    });
}

function closeOpenModalsForTutorial() {
    const openOverlays = document.querySelectorAll('.modal-overlay.open');
    openOverlays.forEach(overlay => {
        if (overlay.id === 'web-scanner-dialog' && typeof closeWebScannerDialog === 'function') {
            closeWebScannerDialog();
        } else {
            overlay.classList.remove('open');
            overlay.setAttribute('aria-hidden', 'true');
        }
    });
}

function cleanupSpotlightListeners() {
    if (spotlightState.targetEl) {
        spotlightState.targetEl.classList.remove('spotlight-target-active');
        if (spotlightState.targetClickHandler) {
            spotlightState.targetEl.removeEventListener('click', spotlightState.targetClickHandler, true);
        }
    }
    if (spotlightState.keyHandler) {
        document.removeEventListener('keydown', spotlightState.keyHandler, true);
    }
    if (spotlightState.repositionHandler) {
        window.removeEventListener('resize', spotlightState.repositionHandler);
        window.removeEventListener('scroll', spotlightState.repositionHandler, true);
    }
    if (spotlightState.resizeObserver) {
        try { spotlightState.resizeObserver.disconnect(); } catch (e) {}
    }
    if (spotlightState.rafId !== null) {
        cancelAnimationFrame(spotlightState.rafId);
        spotlightState.rafId = null;
    }
    if (spotlightState.settleTimer !== null) {
        clearTimeout(spotlightState.settleTimer);
        spotlightState.settleTimer = null;
    }
    spotlightState.targetEl = null;
    spotlightState.targetClickHandler = null;
    spotlightState.keyHandler = null;
    spotlightState.repositionHandler = null;
    spotlightState.resizeObserver = null;
}

function positionSpotlightForTarget(el) {
    if (!spotlightState.active || !el) return;
    const ring = document.getElementById('spotlight-tutorial-ring');
    const card = document.getElementById('spotlight-tutorial-card');
    if (!ring || !card) return;

    const pad = 6;
    const vw = window.innerWidth || document.documentElement.clientWidth || 360;
    const vh = window.innerHeight || document.documentElement.clientHeight || 640;
    const rect = el.getBoundingClientRect();

    const ringTop = Math.max(4, rect.top - pad);
    const ringLeft = Math.max(4, rect.left - pad);
    const ringWidth = Math.min(vw - ringLeft - 4, Math.max(24, rect.width + pad * 2));
    const ringHeight = Math.min(vh - ringTop - 4, Math.max(24, rect.height + pad * 2));

    ring.style.top = `${Math.round(ringTop)}px`;
    ring.style.left = `${Math.round(ringLeft)}px`;
    ring.style.width = `${Math.round(ringWidth)}px`;
    ring.style.height = `${Math.round(ringHeight)}px`;

    const cardWidth = Math.min(360, Math.max(220, vw - 24));
    card.style.width = `${Math.round(cardWidth)}px`;
    const cardHeight = card.offsetHeight || 168;
    const margin = 12;

    const spaceBelow = vh - (ringTop + ringHeight) - margin;
    const spaceAbove = ringTop - margin;
    let cardTop;
    if (spaceBelow >= cardHeight + 8 || spaceBelow >= spaceAbove) {
        cardTop = Math.min(vh - cardHeight - margin, ringTop + ringHeight + 12);
    } else {
        cardTop = Math.max(margin, ringTop - cardHeight - 12);
    }
    cardTop = Math.max(margin, Math.min(vh - cardHeight - margin, cardTop));

    let cardLeft = ringLeft + (ringWidth - cardWidth) / 2;
    cardLeft = Math.max(margin, Math.min(vw - cardWidth - margin, cardLeft));

    card.style.top = `${Math.round(cardTop)}px`;
    card.style.left = `${Math.round(cardLeft)}px`;
}

function finishSpotlightTutorial(skipped) {
    cleanupSpotlightListeners();
    spotlightState.active = false;
    spotlightState.steps = [];
    spotlightState.index = 0;

    const overlay = document.getElementById('spotlight-tutorial-overlay');
    if (overlay) {
        overlay.hidden = true;
    }

    markSpotlightTutorialDone();

    if (typeof showToast === 'function') {
        const msg = skipped
            ? (typeof t === 'function' ? t('tutorial_skipped_toast', 'Tutorial übersprungen. In den Einstellungen kannst du es jederzeit neu starten.') : 'Tutorial übersprungen. In den Einstellungen kannst du es jederzeit neu starten.')
            : (typeof t === 'function' ? t('tutorial_done_toast', 'Tutorial abgeschlossen! Du kannst es jederzeit in den Einstellungen neu starten.') : 'Tutorial abgeschlossen! Du kannst es jederzeit in den Einstellungen neu starten.');
        showToast(msg, { durationMs: 4200 });
    }
}

function skipSpotlightTutorial() {
    if (!spotlightState.active) return;
    finishSpotlightTutorial(true);
}

function advanceSpotlightTutorial() {
    if (!spotlightState.active) return;
    const nextIndex = spotlightState.index + 1;
    if (nextIndex >= spotlightState.steps.length) {
        finishSpotlightTutorial(false);
        return;
    }
    showSpotlightStep(nextIndex);
}

function showSpotlightStep(index) {
    cleanupSpotlightListeners();
    const step = spotlightState.steps[index];
    if (!step) {
        finishSpotlightTutorial(false);
        return;
    }

    const el = document.querySelector(step.selector);
    if (!isElementVisibleForTutorial(el)) {
        spotlightState.index = index;
        advanceSpotlightTutorial();
        return;
    }

    const overlay = document.getElementById('spotlight-tutorial-overlay');
    const badgeEl = document.getElementById('spotlight-tutorial-badge');
    const titleEl = document.getElementById('spotlight-tutorial-title');
    const descEl = document.getElementById('spotlight-tutorial-desc');
    const hintEl = document.getElementById('spotlight-tutorial-hint');
    const skipBtn = document.getElementById('spotlight-tutorial-skip');
    if (!overlay || !badgeEl || !titleEl || !descEl) {
        finishSpotlightTutorial(true);
        return;
    }

    spotlightState.active = true;
    spotlightState.index = index;
    spotlightState.targetEl = el;

    const total = spotlightState.steps.length;
    badgeEl.textContent = typeof t === 'function'
        ? t('tutorial_step_badge', 'Schritt {current} von {total}', { current: index + 1, total })
        : `Schritt ${index + 1} von ${total}`;
    titleEl.textContent = typeof t === 'function' ? t(step.titleKey, step.defaultTitle) : step.defaultTitle;
    descEl.textContent = typeof t === 'function' ? t(step.descKey, step.defaultDesc) : step.defaultDesc;
    if (hintEl && typeof t === 'function') {
        hintEl.textContent = t('tutorial_click_hint', 'Tippe auf das markierte Element, um weiterzugehen.');
    }
    if (skipBtn && typeof t === 'function') {
        skipBtn.textContent = t('tutorial_skip_btn', 'Überspringen');
    }

    overlay.hidden = false;
    el.classList.add('spotlight-target-active');

    try {
        el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    } catch (e) {
        try { el.scrollIntoView(true); } catch (_) {}
    }

    const scheduleReposition = () => {
        if (spotlightState.rafId !== null) return;
        spotlightState.rafId = requestAnimationFrame(() => {
            spotlightState.rafId = null;
            positionSpotlightForTarget(el);
        });
    };

    positionSpotlightForTarget(el);
    spotlightState.settleTimer = setTimeout(() => {
        spotlightState.settleTimer = null;
        positionSpotlightForTarget(el);
    }, 320);

    spotlightState.repositionHandler = scheduleReposition;
    window.addEventListener('resize', scheduleReposition);
    window.addEventListener('scroll', scheduleReposition, true);

    if (typeof ResizeObserver === 'function') {
        try {
            spotlightState.resizeObserver = new ResizeObserver(scheduleReposition);
            spotlightState.resizeObserver.observe(el);
        } catch (e) {}
    }

    spotlightState.keyHandler = (e) => {
        if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            skipSpotlightTutorial();
        }
    };
    document.addEventListener('keydown', spotlightState.keyHandler, true);

    spotlightState.targetClickHandler = (e) => {
        if (!spotlightState.active) return;
        if (step.id === 'add') {
            const titlesInput = document.getElementById('titles-input');
            if (titlesInput && !titlesInput.value.trim()) {
                e.preventDefault();
                e.stopPropagation();
            }
        } else if (step.id === 'scan') {
            e.preventDefault();
            e.stopPropagation();
        }
        setTimeout(() => {
            if (spotlightState.active && spotlightState.index === index) {
                advanceSpotlightTutorial();
            }
        }, 120);
    };
    el.addEventListener('click', spotlightState.targetClickHandler, true);
}

function startSpotlightTutorial(opts) {
    const options = opts || {};
    if (!options.fromRestart && !options.force && isSpotlightTutorialDone()) return false;
    closeOpenModalsForTutorial();
    const steps = getActiveTutorialSteps();
    if (!steps.length) return false;
    spotlightState.steps = steps;
    spotlightState.index = 0;
    spotlightState.active = true;
    showSpotlightStep(0);
    return true;
}

function restartSpotlightTutorial() {
    const settingsContent = document.getElementById('settings-content');
    if (settingsContent && settingsContent.style.display !== 'none' && typeof toggleSettings === 'function') {
        toggleSettings();
    }
    try {
        localStorage.removeItem(STORAGE_KEY_TUTORIAL_DONE);
    } catch (e) {}
    if (typeof settings === 'object' && settings) {
        settings.onboardingTutorialDone = false;
        if (typeof saveSettings === 'function') saveSettings();
    }
    return startSpotlightTutorial({ fromRestart: true });
}

function maybeStartOnboardingTutorial() {
    if (spotlightState.active) return false;
    if (isSpotlightTutorialDone()) return false;
    const langDialog = document.getElementById('language-onboarding-dialog');
    if (langDialog && langDialog.classList.contains('open')) return false;
    return startSpotlightTutorial({ force: false });
}

window.startSpotlightTutorial = startSpotlightTutorial;
window.restartSpotlightTutorial = restartSpotlightTutorial;
window.skipSpotlightTutorial = skipSpotlightTutorial;
window.maybeStartOnboardingTutorial = maybeStartOnboardingTutorial;

