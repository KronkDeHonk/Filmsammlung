// Filmsammlung - API Wrapper (Cloudflare Workers, DoesTheDogDie, Translation Worker de-CH, Wikipedia, Wikidata)

const GENRE_MAP = {
    'actionfilm': 'Action', 'abenteuerfilm': 'Abenteuer', 'animationsfilm': 'Animation',
    'zeichentrickfilm': 'Animation', 'komödie': 'Komödie', 'filmdrama': 'Drama',
    'drama': 'Drama', 'kriminalfilm': 'Krimi', 'horrorfilm': 'Horror', 'thriller': 'Thriller',
    'psychothriller': 'Thriller', 'science-fiction-film': 'Science-Fiction',
    'fantasyfilm': 'Fantasy', 'liebesfilm': 'Liebesfilm', 'romanze': 'Liebesfilm',
    'kriegsfilm': 'Krieg', 'western': 'Western', 'musikfilm': 'Musik', 'musical': 'Musical',
    'dokumentarfilm': 'Dokumentation', 'kinderfilm': 'Kinderfilm', 'familienfilm': 'Familie',
    'historienfilm': 'Historie', 'biografischer film': 'Biografie', 'mysteryfilm': 'Mystery',
    'superheldenfilm': 'Superhelden', 'tragikomödie': 'Tragikomödie', 'jugendfilm': 'Jugendfilm',
    'katastrophenfilm': 'Katastrophe', 'sportfilm': 'Sport', 'martial-arts-film': 'Martial Arts',
    'gangsterfilm': 'Krimi', 'neo-noir': 'Neo-Noir', 'film noir': 'Film noir',
    'slasher-film': 'Horror', 'splatterfilm': 'Horror', 'erotikfilm': 'Erotik',
    'heist-movie': 'Krimi', 'tv-film': 'TV-Film'
};

function normalizeGenre(genre) {
    genre = String(genre || '').trim();
    if (!genre) return '';
    const key = genre.toLowerCase().replace(/\s+/g, '-');
    if (GENRE_MAP[key]) return GENRE_MAP[key];
    return toSwissGerman(genre.charAt(0).toUpperCase() + genre.slice(1));
}

// FSK aus verschiedenen Quellen parsen
function parseFsk(text) {
    if (!text) return null;

    let match = text.match(/FSK[\s\-]*(\d+)/i);
    if (match) return parseInt(match[1], 10);

    match = text.match(/ab\s*(\d+)\s*Jahren?/i);
    if (match) {
        const age = parseInt(match[1], 10);
        if ([0, 6, 12, 16, 18].includes(age)) return age;
    }

    match = text.match(/^(\d+)$/);
    if (match && [0, 6, 12, 16, 18].includes(parseInt(match[1], 10))) {
        return parseInt(match[1], 10);
    }

    if (/^(?:keine(?:\s+offizielle)?\s+fsk|no\s+(?:official\s+)?fsk|ohne\s+fsk|nicht\s+geprüft|unrated|not\s+rated|none)$/i.test(String(text).trim())) {
        return 'none';
    }

    return null;
}

// Stellt sicher, dass TMDB-Pfade immer mit /3/ beginnen (fuer den Cloudflare Worker)
function toTmdbV3Path(rawPath) {
    let path = String(rawPath || '').trim();
    path = path.replace(/^https?:\/\/api\.themoviedb\.org/i, '');
    if (!path.startsWith('/')) path = '/' + path;
    if (!path.startsWith('/3/')) {
        path = path === '/3' ? '/3/' : '/3' + path;
    }
    return path;
}

// Extrahiert optionales Jahr in Klammern, z. B. "Astrid (2014)" -> { cleanTitle: "Astrid", year: 2014 }
function parseSearchQueryAndYear(rawQuery) {
    const raw = String(rawQuery || '').trim();
    if (!raw) return { cleanTitle: '', year: null };
    const match = raw.match(/^(.*?)\s*\((\d{4})\)\s*$/);
    if (match) {
        const y = parseInt(match[2], 10);
        const cleanTitle = match[1].trim();
        if (cleanTitle && Number.isFinite(y) && y >= 1880 && y <= 2100) {
            return { cleanTitle, year: y };
        }
    }
    return { cleanTitle: raw, year: null };
}

function normalizeSearchTitleKey(text) {
    return String(text || '')
        .toLowerCase()
        .replace(/ß/g, 'ss')
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .trim();
}

function pickBestTmdbMatch(results, cleanTitle, targetYear, mediaType) {
    if (!Array.isArray(results) || results.length === 0) return null;
    if (results.length === 1) return results[0];

    const targetKey = normalizeSearchTitleKey(cleanTitle);
    const isTv = mediaType === 'tv';

    let best = results[0];
    let bestScore = -Infinity;

    for (const item of results) {
        if (!item) continue;
        const primaryKey = normalizeSearchTitleKey(isTv ? item.name : item.title);
        const origKey = normalizeSearchTitleKey(isTv ? item.original_name : item.original_title);
        let score = 0;

        if (targetKey && (primaryKey === targetKey || origKey === targetKey)) {
            score += 200;
        } else if (targetKey && (primaryKey.startsWith(targetKey) || origKey.startsWith(targetKey))) {
            score += 60;
        } else if (targetKey && (primaryKey.includes(targetKey) || origKey.includes(targetKey))) {
            score += 25;
        }

        if (targetYear) {
            const dt = isTv ? item.first_air_date : item.release_date;
            const itemYear = dt ? parseInt(String(dt).substring(0, 4), 10) : null;
            if (itemYear === targetYear) {
                score += 120;
            } else if (itemYear && Math.abs(itemYear - targetYear) <= 1) {
                score += 30;
            } else if (itemYear) {
                score -= 40;
            }
        }

        const pop = Number(item.popularity) || 0;
        score += Math.min(40, pop * 0.5);
        if ((Number(item.vote_count) || 0) > 0) score += 5;

        if (score > bestScore) {
            bestScore = score;
            best = item;
        }
    }

    return best;
}

async function searchTmdbMovieRaw(cleanTitle, year = null) {
    if (!cleanTitle) return null;
    try {
        const yearParam = year ? `&year=${encodeURIComponent(year)}` : '';
        const response = await workerFetch(
            tmdbUrl(toTmdbV3Path(`/search/movie?language=de-DE&query=${encodeURIComponent(cleanTitle)}${yearParam}&include_adult=false`))
        );
        if (!response.ok) throw new Error(`TMDB API Fehler: ${response.status}`);
        const data = await response.json();
        return pickBestTmdbMatch(data.results, cleanTitle, year, 'movie');
    } catch (e) {}
    return null;
}

// TMDB Suche (ueber Cloudflare Worker)
async function searchTmdb(title) {
    const { cleanTitle, year } = parseSearchQueryAndYear(title);
    if (!cleanTitle) return null;
    if (year) {
        const exact = await searchTmdbMovieRaw(cleanTitle, year);
        if (exact) return exact;
    }
    return await searchTmdbMovieRaw(cleanTitle, null);
}

// TMDB Film-Details mit FSK, IMDb-ID, Regie und Filmreihe (ein Request ueber Cloudflare Worker)
async function getMovieDetailsFromTmdb(movieId) {
    const cleanId = parseInt(movieId, 10);
    if (!Number.isFinite(cleanId) || cleanId <= 0) return null;

    try {
        const response = await workerFetch(
            tmdbUrl(toTmdbV3Path(`/movie/${cleanId}?language=de-DE&append_to_response=release_dates,external_ids,credits`))
        );
        if (!response.ok) throw new Error(`TMDB API Fehler: ${response.status}`);
        const details = await response.json();
        const releaseDates = details.release_dates;

        // FSK aus deutschen Release-Daten extrahieren
        let fsk = 'unknown';
        if (releaseDates && releaseDates.results) {
            const deRelease = releaseDates.results.find(r => r.iso_3166_1 === 'DE');
            if (deRelease && deRelease.release_dates.length > 0) {
                const withCert = deRelease.release_dates.find(d => d.certification) || deRelease.release_dates[0];
                const cert = withCert.certification;
                if (cert) {
                    fsk = parseFsk(cert);
                    if (fsk === null) fsk = 'unknown';
                }
            }
        }

        const directors = ((details.credits && details.credits.crew) || [])
            .filter(c => c.job === 'Director')
            .map(c => c.name);
        const collection = details.belongs_to_collection;

        return {
            id: details.id,
            mediaType: 'movie',
            title: details.title,
            originalTitle: details.original_title,
            year: details.release_date ? parseInt(details.release_date.substring(0, 4), 10) : null,
            genres: (details.genres || []).map(g => toSwissGerman(g.name)),
            director: [...new Set(directors)].join(', '),
            runtime: details.runtime,
            voteAverage: details.vote_average || 0,
            imdbId: details.imdb_id || (details.external_ids && details.external_ids.imdb_id) || null,
            collectionId: collection ? collection.id : null,
            collectionName: collection ? collection.name : null,
            posterUrl: details.poster_path ? `${TMDB_IMAGE_BASE}${details.poster_path}` : null,
            overviewDe: details.overview ? toSwissGerman(String(details.overview).trim()) : '',
            fsk: fsk,
            source: 'tmdb'
        };
    } catch (e) {}

    return null;
}

async function searchTmdbTvRaw(cleanTitle, year = null) {
    if (!cleanTitle) return null;
    try {
        const yearParam = year ? `&first_air_date_year=${encodeURIComponent(year)}` : '';
        const response = await workerFetch(
            tmdbUrl(toTmdbV3Path(`/search/tv?language=de-DE&query=${encodeURIComponent(cleanTitle)}${yearParam}&include_adult=false`))
        );
        if (!response.ok) throw new Error(`TMDB API Fehler: ${response.status}`);
        const data = await response.json();
        return pickBestTmdbMatch(data.results, cleanTitle, year, 'tv');
    } catch (e) {}
    return null;
}

// TMDB Serien-Suche (ueber Cloudflare Worker)
async function searchTmdbTv(title) {
    const { cleanTitle, year } = parseSearchQueryAndYear(title);
    if (!cleanTitle) return null;
    if (year) {
        const exact = await searchTmdbTvRaw(cleanTitle, year);
        if (exact) return exact;
    }
    return await searchTmdbTvRaw(cleanTitle, null);
}

// TMDB TV-Serien-Details mit DE-Altersfreigabe (content_ratings), IMDb-ID und Creator/Regie
async function getTvDetailsFromTmdb(tvId) {
    const cleanId = parseInt(tvId, 10);
    if (!Number.isFinite(cleanId) || cleanId <= 0) return null;

    try {
        const response = await workerFetch(
            tmdbUrl(toTmdbV3Path(`/tv/${cleanId}?language=de-DE&append_to_response=content_ratings,external_ids,credits`))
        );
        if (!response.ok) throw new Error(`TMDB API Fehler: ${response.status}`);
        const details = await response.json();

        let fsk = 'unknown';
        const ratings = details.content_ratings && Array.isArray(details.content_ratings.results)
            ? details.content_ratings.results
            : [];
        const deRating = ratings.find(r => r && r.iso_3166_1 === 'DE' && r.rating);
        if (deRating && deRating.rating) {
            const parsed = parseFsk(deRating.rating);
            fsk = parsed !== null ? parsed : 'unknown';
        }

        const creators = (Array.isArray(details.created_by) ? details.created_by : [])
            .map(c => c && c.name)
            .filter(Boolean);
        const crewDirectors = ((details.credits && details.credits.crew) || [])
            .filter(c => c && (c.job === 'Director' || c.job === 'Series Director'))
            .map(c => c.name)
            .filter(Boolean);
        const directorList = creators.length > 0 ? creators : crewDirectors;

        const runtimes = Array.isArray(details.episode_run_time)
            ? details.episode_run_time.map(n => parseInt(n, 10)).filter(n => Number.isFinite(n) && n > 0)
            : [];
        const lastEpRuntime = details.last_episode_to_air && parseInt(details.last_episode_to_air.runtime, 10);
        const runtime = runtimes.length > 0
            ? runtimes[0]
            : (Number.isFinite(lastEpRuntime) && lastEpRuntime > 0 ? lastEpRuntime : null);

        return {
            id: details.id,
            mediaType: 'tv',
            title: details.name || details.original_name || '',
            originalTitle: details.original_name || '',
            year: details.first_air_date ? parseInt(details.first_air_date.substring(0, 4), 10) : null,
            genres: (details.genres || []).map(g => toSwissGerman(g.name)),
            director: [...new Set(directorList)].join(', '),
            runtime,
            voteAverage: details.vote_average || 0,
            imdbId: (details.external_ids && details.external_ids.imdb_id) || null,
            collectionId: null,
            collectionName: null,
            posterUrl: details.poster_path ? `${TMDB_IMAGE_BASE}${details.poster_path}` : null,
            externalUrl: `https://www.themoviedb.org/tv/${details.id}`,
            overviewDe: details.overview ? toSwissGerman(String(details.overview).trim()) : '',
            fsk,
            source: 'tmdb'
        };
    } catch (e) {}

    return null;
}

// Einheitlicher Lookup per TMDB-URL, numerischer ID oder Titel (unterstützt Film & Serie)
async function lookupTmdbEntry(queryOrUrl, preferredMediaType) {
    const raw = String(queryOrUrl || '').trim();
    if (!raw) return null;

    const parsed = typeof parseTmdbUrl === 'function' ? parseTmdbUrl(raw) : { isTmdb: false };
    if (parsed.isTmdb && parsed.id) {
        return parsed.mediaType === 'tv'
            ? await getTvDetailsFromTmdb(parsed.id)
            : await getMovieDetailsFromTmdb(parsed.id);
    }

    const pref = typeof normalizeMediaType === 'function' ? normalizeMediaType(preferredMediaType) : 'movie';
    if (/^\d+$/.test(raw)) {
        return pref === 'tv'
            ? await getTvDetailsFromTmdb(raw)
            : await getMovieDetailsFromTmdb(raw);
    }

    const { cleanTitle, year } = parseSearchQueryAndYear(raw);

    if (pref === 'tv') {
        const tvHit = await searchTmdbTv(raw);
        return tvHit && tvHit.id ? await getTvDetailsFromTmdb(tvHit.id) : null;
    }

    if (year) {
        const movieWithYear = await searchTmdbMovieRaw(cleanTitle, year);
        if (movieWithYear && movieWithYear.id) {
            return await getMovieDetailsFromTmdb(movieWithYear.id);
        }
        const tvWithYear = await searchTmdbTvRaw(cleanTitle, year);
        if (tvWithYear && tvWithYear.id) {
            return await getTvDetailsFromTmdb(tvWithYear.id);
        }
    }

    const movieHit = await searchTmdbMovieRaw(cleanTitle, null);
    if (movieHit && movieHit.id) {
        return await getMovieDetailsFromTmdb(movieHit.id);
    }
    const tvHit = await searchTmdbTvRaw(cleanTitle, null);
    if (tvHit && tvHit.id) {
        return await getTvDetailsFromTmdb(tvHit.id);
    }
    return null;
}

// ===== TMDB-Filmreihen (Collections) =====
const COLLECTION_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function loadCollectionCache() {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY_COLLECTIONS) || '{}') || {};
    } catch (e) {
        return {};
    }
}

function saveCollectionCache(cache) {
    try {
        localStorage.setItem(STORAGE_KEY_COLLECTIONS, JSON.stringify(cache));
    } catch (e) {
        console.warn('Konnte Filmreihen-Cache nicht speichern:', e);
    }
}

function getCachedCollection(collectionId) {
    if (!collectionId) return null;
    return loadCollectionCache()[collectionId] || null;
}

async function fetchTmdbCollection(collectionId, forceRefresh = false) {
    const cleanId = parseInt(collectionId, 10);
    if (!Number.isFinite(cleanId) || cleanId <= 0) return null;

    const cache = loadCollectionCache();
    const cached = cache[cleanId];
    if (cached && !forceRefresh && (Date.now() - (cached.fetchedAt || 0)) < COLLECTION_CACHE_TTL_MS) {
        return cached;
    }

    try {
        const response = await workerFetch(tmdbUrl(toTmdbV3Path(`/collection/${cleanId}?language=de-DE`)));
        if (!response.ok) throw new Error(`TMDB API Fehler: ${response.status}`);
        const data = await response.json();

        const sorted = (data.parts || []).slice().sort((a, b) => {
            if (!a.release_date && !b.release_date) return 0;
            if (!a.release_date) return 1;
            if (!b.release_date) return -1;
            return a.release_date.localeCompare(b.release_date);
        });

        const collection = {
            id: data.id,
            name: data.name,
            fetchedAt: Date.now(),
            parts: sorted.map((p, i) => ({
                partNumber: i + 1,
                id: p.id,
                title: p.title,
                originalTitle: p.original_title || '',
                releaseDate: p.release_date || '',
                year: p.release_date ? parseInt(p.release_date.substring(0, 4), 10) : null,
                posterUrl: p.poster_path ? `${TMDB_IMAGE_BASE}${p.poster_path}` : null
            }))
        };

        cache[cleanId] = collection;
        saveCollectionCache(cache);
        return collection;
    } catch (e) {
        console.warn('Filmreihe konnte nicht geladen werden:', e.message);
        return cached || null;
    }
}

// ===== DoesTheDogDie-Triggerwarnungen =====
function buildDtddSearchUrl(title) {
    return `${DTDD_BASE_URL}/dddsearch?q=${encodeURIComponent(title || '')}`;
}

// DoesTheDogDie ausschliesslich ueber den gehaerteten Cloudflare Worker abfragen
function dtddUrl(path) {
    const cleanPath = String(path || '').trim();
    if (!cleanPath.startsWith('/') || /:\/\/|^\/\/|\.\.|\\|[\x00-\x1f]/.test(cleanPath)) {
        throw new Error('Ungueltiger DoesTheDogDie-Pfad.');
    }
    const target = new URL(`${DTDD_BASE_URL}${cleanPath}`);
    if (target.protocol !== 'https:' || target.hostname !== 'www.doesthedogdie.com') {
        throw new Error('Ungueltige DoesTheDogDie-Zieladresse.');
    }
    return assertTrustedWorkerUrl(DTDD_WORKER_URL + encodeURIComponent(target.toString()));
}

// ----- DoesTheDogDie-Rate-Limit: max. X Anfragen/Minute, Y Anfragen/Monat -----
const DTDD_USAGE_KEY = 'filmsammlung_dtdd_usage';
let lastDtddRequestAt = 0;

function getDtddLimits() {
    return {
        perMinute: Math.max(1, parseInt(settings.dtddRequestsPerMinute, 10) || 10),
        perMonth: Math.max(1, parseInt(settings.dtddRequestsPerMonth, 10) || 1000)
    };
}

function currentMonthKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function getDtddUsage() {
    let u = null;
    try { u = JSON.parse(localStorage.getItem(DTDD_USAGE_KEY) || 'null'); } catch (e) {}
    if (!u || u.month !== currentMonthKey()) u = { month: currentMonthKey(), count: 0 };
    return u;
}

function countDtddRequest() {
    const u = getDtddUsage();
    u.count += 1;
    try { localStorage.setItem(DTDD_USAGE_KEY, JSON.stringify(u)); } catch (e) {}
    updateDtddUsageStatus();
}

function resetDtddUsage() {
    try { localStorage.removeItem(DTDD_USAGE_KEY); } catch (e) {}
    updateDtddUsageStatus();
    const msg = typeof t === 'function'
        ? t('toast_dtdd_counter_reset', 'DoesTheDogDie-Monatszähler zurückgesetzt')
        : 'DoesTheDogDie-Monatszähler zurückgesetzt';
    showToast(msg);
}

function updateDtddUsageStatus() {
    const el = document.getElementById('dtdd-usage-status');
    if (!el) return;
    const u = getDtddUsage();
    const L = getDtddLimits();
    const remaining = Math.max(0, L.perMonth - u.count);
    const info = Object.entries(apiRateInfo).map(([k, v]) => `${k}: ${v}`).join(' | ');
    const baseText = typeof t === 'function'
        ? t('dtdd_usage_status', 'Verbleibend diesen Monat: {remaining} von {limit} Anfragen (verbraucht: {used}) · max. {perMin} pro Minute', {
            remaining,
            limit: L.perMonth,
            used: u.count,
            perMin: L.perMinute
        })
        : `Verbleibend diesen Monat: ${remaining} von ${L.perMonth} Anfragen (verbraucht: ${u.count}) · max. ${L.perMinute} pro Minute`;
    const limitReachedText = remaining === 0
        ? (typeof t === 'function' ? t('dtdd_monthly_limit_reached', ' – Monatslimit erreicht.') : ' – Monatslimit erreicht.')
        : '';
    const infoText = info
        ? '\n' + (typeof t === 'function'
            ? t('dtdd_rate_limit_info', 'Rate-Limit-Info: {info}', { info })
            : `Rate-Limit-Info: ${info}`)
        : '';
    el.textContent = baseText + limitReachedText + infoText;
    el.style.color = remaining === 0 ? 'var(--danger, #c0392b)' : '';
}

const sleepMs = (ms, signal) => new Promise(resolve => {
    if (ms <= 0 || (signal && signal.aborted)) {
        resolve();
        return;
    }
    const timer = setTimeout(() => {
        if (signal) signal.removeEventListener('abort', onAbort);
        resolve();
    }, ms);
    const onAbort = () => {
        clearTimeout(timer);
        resolve();
    };
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
});

// Einzige Stelle, ueber die DoesTheDogDie angefragt wird (Pacing, Monatsbudget, 429 Retry/Backoff)
async function dtddGet(path, signal) {
    if (signal && signal.aborted) {
        throw Object.assign(new Error('cancelled'), { code: 'cancelled' });
    }
    const limits = getDtddLimits();
    if (getDtddUsage().count >= limits.perMonth) {
        throw Object.assign(new Error('monthly_limit'), { code: 'monthly_limit' });
    }
    const wait = lastDtddRequestAt + 60000 / limits.perMinute - Date.now();
    if (wait > 0) await sleepMs(wait, signal);
    if (signal && signal.aborted) {
        throw Object.assign(new Error('cancelled'), { code: 'cancelled' });
    }

    for (let attempt = 0; attempt < 2; attempt++) {
        if (signal && signal.aborted) {
            throw Object.assign(new Error('cancelled'), { code: 'cancelled' });
        }
        lastDtddRequestAt = Date.now();
        countDtddRequest();
        let res;
        try {
            res = await workerFetch(dtddUrl(path), { headers: { Accept: 'application/json' }, signal });
        } catch (err) {
            if (signal && signal.aborted) {
                throw Object.assign(new Error('cancelled'), { code: 'cancelled' });
            }
            throw err;
        }
        if (res.status === 429) {
            if (attempt === 0) {
                const ra = parseFloat(res.headers.get('Retry-After'));
                const backoffSec = isFinite(ra) ? Math.max(1, Math.min(120, ra)) : 60;
                await sleepMs(backoffSec * 1000, signal);
                continue;
            }
            throw Object.assign(new Error('rate_limited'), { code: 'rate_limited' });
        }
        if (res.status === 401 || res.status === 403) throw Object.assign(new Error('unauthorized'), { code: 'invalid_api_key' });
        if (!res.ok) throw new Error(`DTDD ${res.status}`);
        return res.json();
    }
}

// Bevorzugt Filme, dann passendes Jahr
function dtddPickItem(items, year) {
    if (!Array.isArray(items) || items.length === 0) return null;
    const typeOf = i => (typeof i?.itemType === 'string' ? i.itemType : (i?.itemType?.name || '')).toLowerCase();
    const movies = items.filter(i => /movie|film/.test(typeOf(i)));
    const pool = movies.length ? movies : items;
    if (year) {
        const exact = pool.find(i => parseInt(i.releaseYear, 10) === year);
        if (exact) return exact;
    }
    return pool[0];
}

// IMDb-ID und englischen Titel ueber TMDB (en-US) ermitteln (unterstuetzt Film und Serie)
async function resolveEnglishIds(movie, force = false, signal = undefined) {
    if (signal && signal.aborted) return;
    if (!movie.id || (!force && movie.imdbId && movie.englishTitle)) return;
    const cleanId = parseInt(movie.id, 10);
    if (!Number.isFinite(cleanId) || cleanId <= 0) return;
    try {
        const isTv = movie.mediaType === 'tv';
        const endpoint = isTv ? 'tv' : 'movie';
        const r = await workerFetch(tmdbUrl(toTmdbV3Path(`/${endpoint}/${cleanId}?language=en-US&append_to_response=external_ids`)), { signal });
        if (r.ok) {
            const d = await r.json();
            movie.imdbId = d.imdb_id || (d.external_ids && d.external_ids.imdb_id) || movie.imdbId || null;
            movie.englishTitle = (isTv ? d.name : d.title) || movie.englishTitle || null;
        }
    } catch (e) { /* ohne TMDB-Daten weiter */ }
}

// Zuletzt gesehene Rate-Limit-Header je Dienst
let apiRateInfo = {};
function recordRateHeaders(source, res) {
    const parts = [];
    for (const name of ['x-ratelimit-limit', 'x-ratelimit-remaining', 'x-ratelimit-reset', 'retry-after']) {
        const v = res.headers.get(name);
        if (v) parts.push(`${name}=${v}`);
    }
    if (parts.length) apiRateInfo[source] = `${parts.join(', ')} (${new Date().toLocaleTimeString('de-CH')})`;
    updateDtddUsageStatus();
}

// ===== Translation Worker (de-CH Batch-Uebersetzung + localStorage-Cache) =====
function parseTranslationBatchResponse(data, sentTexts) {
    const out = new Map();
    if (!data) return out;

    const list = Array.isArray(data)
        ? data
        : (Array.isArray(data.translations) ? data.translations : (Array.isArray(data.results) ? data.results : null));

    if (list) {
        for (let i = 0; i < list.length; i++) {
            const entry = list[i];
            if (typeof entry === 'string' && sentTexts[i]) {
                out.set(normalizeDtddTopicKey(sentTexts[i]), toSwissGerman(entry.trim()));
            } else if (entry && typeof entry === 'object') {
                const src = entry.text || entry.source || entry.en || sentTexts[i] || '';
                const dst = entry.translated || entry.translation || entry.de || entry.target || '';
                if (src && dst) out.set(normalizeDtddTopicKey(src), toSwissGerman(String(dst).trim()));
            }
        }
        return out;
    }

    if (typeof data === 'object') {
        const mapObj = (data.translations && typeof data.translations === 'object' && !Array.isArray(data.translations))
            ? data.translations
            : data;
        for (const [k, v] of Object.entries(mapObj)) {
            if (typeof v === 'string' && v.trim()) {
                out.set(normalizeDtddTopicKey(k), toSwissGerman(v.trim()));
            }
        }
    }
    return out;
}

async function translateBatchViaWorker(englishTexts) {
    const uniqueByKey = new Map();
    for (const raw of englishTexts || []) {
        const clean = String(raw || '').replace(/\?+$/, '').replace(/\s+/g, ' ').trim();
        const key = normalizeDtddTopicKey(clean);
        if (!clean || !key) continue;
        if (DTDD_TOPIC_TRANSLATIONS_DE[key] || getCachedTranslation(key)) continue;
        if (!uniqueByKey.has(key)) uniqueByKey.set(key, clean);
    }

    const entries = [...uniqueByKey.entries()];
    if (entries.length === 0) return new Map();

    const translatedMap = new Map();
    const CHUNK_SIZE = 50;

    for (let i = 0; i < entries.length; i += CHUNK_SIZE) {
        const chunk = entries.slice(i, i + CHUNK_SIZE);
        const texts = chunk.map(([, txt]) => txt);
        try {
            const res = await workerFetch(translateWorkerUrl(), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify({
                    texts,
                    source: 'en',
                    target: 'de-CH'
                })
            });
            if (!res.ok) continue;
            const json = await res.json();
            const parsed = parseTranslationBatchResponse(json, texts);
            const cacheBatch = [];
            for (const [key, srcText] of chunk) {
                const de = parsed.get(key);
                if (de) {
                    const ch = toSwissGerman(de);
                    translatedMap.set(key, ch);
                    cacheBatch.push({ key, en: srcText, de: ch });
                }
            }
            if (cacheBatch.length) setCachedTranslations(cacheBatch);
        } catch (e) {
            console.warn('Translation Worker nicht erreichbar:', e.message);
        }
    }

    return translatedMap;
}

async function translateMissingDtddTopics(triggers) {
    if (!Array.isArray(triggers) || triggers.length === 0) return triggers;
    const missingTexts = triggers
        .filter(t => t && !t.translated)
        .map(t => t.enShort || t.enName || t.enQuestion)
        .filter(Boolean);

    if (missingTexts.length === 0) return triggers;

    await translateBatchViaWorker(missingTexts);

    for (const t of triggers) {
        const disp = getTriggerDisplay(t);
        t.deName = disp.de;
        t.translated = disp.translated;
        t.parentCategory = disp.parent;
    }
    return triggers;
}

function mapDtddTopicStats(media) {
    const stats = Array.isArray(media?.topicItemStats) ? media.topicItemStats : [];
    return stats
        .filter(s => Number(s.yesSum || 0) > Number(s.noSum || 0))
        .map(s => {
            const topic = s.topic || {};
            const comments = Array.isArray(s.comments) ? s.comments : [];
            const top = comments
                .filter(c => c && c.comment)
                .sort((a, b) => Number(b.voteSum || 0) - Number(a.voteSum || 0))[0];
            const enName = topic.doesName || topic.smmwDescription || topic.name || '';
            const enQuestion = topic.name || '';
            const enShort = topic.smmwDescription || '';
            const tr = translateDtddTopic(enShort, enName, enQuestion);
            const parentCategory = resolveTriggerParentLabel({ enShort, enName, enQuestion, deName: tr.de }, tr.de);
            return {
                topicId: topic.id ?? s.topicId ?? null,
                enName: enName || enQuestion || enShort,
                enShort: enShort || '',
                enQuestion: enQuestion || '',
                deName: tr.de,
                parentCategory,
                translated: tr.translated,
                yesVotes: Number(s.yesSum || 0),
                noVotes: Number(s.noSum || 0),
                comment: (top?.comment || s.comment || '').toString().slice(0, 500),
                enabled: true
            };
        });
}

// Triggerwarnungen laden. Suchreihenfolge: Manuelle mediaId -> IMDb-ID -> englischer Titel -> Originaltitel.
async function fetchDtddTriggers(movie, options = {}) {
    const signal = options && options.signal ? options.signal : undefined;
    const base = {
        found: false,
        mediaId: null,
        url: null,
        searchUrl: buildDtddSearchUrl(movie.englishTitle || movie.originalTitle || movie.title),
        triggers: [],
        reason: 'error',
        fetchedAt: new Date().toISOString()
    };

    try {
        if (signal && signal.aborted) return { ...base, reason: 'cancelled' };
        await resolveEnglishIds(movie, false, signal);
        if (signal && signal.aborted) return { ...base, reason: 'cancelled' };

        let mediaId = movie.dtddMediaId ? String(movie.dtddMediaId).trim() : null;
        if (!mediaId) {
            let item = null;
            if (movie.imdbId) {
                const data = await dtddGet(`/dddsearch?imdb=${encodeURIComponent(movie.imdbId)}`, signal).catch(e => {
                    if (e.code) throw e;
                    return null;
                });
                item = dtddPickItem(data?.items, movie.year);
            }
            const enTitle = movie.englishTitle || movie.originalTitle || movie.title || '';
            if (!item && enTitle) {
                item = dtddPickItem((await dtddGet(`/dddsearch?q=${encodeURIComponent(enTitle)}`, signal))?.items, movie.year);
            }
            if (!item && movie.originalTitle && movie.originalTitle !== enTitle) {
                item = dtddPickItem((await dtddGet(`/dddsearch?q=${encodeURIComponent(movie.originalTitle)}`, signal))?.items, movie.year);
            }
            if (!item) return { ...base, reason: 'not_found' };
            mediaId = String(item.id);
        }

        if (signal && signal.aborted) return { ...base, reason: 'cancelled' };
        const media = await dtddGet(`/media/${encodeURIComponent(mediaId)}`, signal);
        const triggers = mapDtddTopicStats(media);

        if (signal && signal.aborted) return { ...base, reason: 'cancelled' };
        await translateMissingDtddTopics(triggers);

        return {
            ...base,
            found: true,
            mediaId: Number(mediaId) || mediaId,
            url: `${DTDD_BASE_URL}/media/${mediaId}`,
            triggers,
            reason: 'ok'
        };
    } catch (e) {
        if (signal && signal.aborted) return { ...base, reason: 'cancelled' };
        const reason = e.code || (e instanceof TypeError ? 'proxy_unavailable' : 'error');
        return { ...base, reason };
    }
}

function applyDtddResult(movie, result) {
    const disabled = new Set((movie.dtddTriggers || []).filter(t => t.enabled === false).map(t => String(t.topicId)));
    movie.dtddTriggers = result.triggers.map(t => ({ ...t, enabled: !disabled.has(String(t.topicId)) }));
    movie.dtddMediaId = result.mediaId;
    movie.dtddUrl = result.url;
    movie.dtddSearchUrl = result.searchUrl;
    movie.dtddStatus = result.reason;
    movie.dtddFetchedAt = result.fetchedAt;
    return movie;
}

// Deutsche Wikipedia API - Artikel suchen und FSK aus Infobox extrahieren
async function getFskFromGermanWikipedia(title) {
    try {
        const searchUrl = `https://de.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(title)}&srlimit=5&format=json&origin=*`;
        const searchResponse = await fetch(searchUrl, { cache: 'no-store', referrerPolicy: 'strict-origin' });
        const searchData = await searchResponse.json();

        if (!searchData.query || !searchData.query.search.length) {
            return null;
        }

        const articleTitle = searchData.query.search[0].title;
        const contentUrl = `https://de.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(articleTitle)}&prop=text&format=json&origin=*`;
        const contentResponse = await fetch(contentUrl, { cache: 'no-store', referrerPolicy: 'strict-origin' });
        const contentData = await contentResponse.json();

        if (!contentData.parse || !contentData.parse.text) {
            return null;
        }

        const html = contentData.parse.text['*'];
        const fsk = parseFsk(html);
        if (fsk !== null) return fsk;

        const ageMatch = html.match(/Altersfreigabe[^<]*?(\d+)/i);
        if (ageMatch) {
            const age = parseInt(ageMatch[1], 10);
            if ([0, 6, 12, 16, 18].includes(age)) return age;
        }
    } catch (e) {
        console.warn('Wikipedia FSK-Suche fehlgeschlagen:', e.message);
    }

    return null;
}

// Wikidata Suche (als letzte Option)
async function searchWikidata(title) {
    const cleanTitle = title.replace(/\s*\(\d{4}\)\s*/, '').replace(/"/g, '\\"').trim();
    const query = `
    PREFIX schema: <http://schema.org/>
    PREFIX wd: <http://www.wikidata.org/entity/>
    PREFIX wdt: <http://www.wikidata.org/prop/direct/>

    SELECT DISTINCT ?item ?itemLabel ?publicationDate WHERE {
        ?item wdt:P31/wdt:P279* wd:Q11424 ;
        schema:name "${cleanTitle}"@de .
        OPTIONAL { ?item wdt:P577 ?publicationDate . }
    } LIMIT 5
    `;

    try {
        const response = await fetch(WIKIDATA_SPARQL, {
            method: 'POST',
            headers: {
                'Accept': 'application/sparql-results+json',
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            cache: 'no-store',
            referrerPolicy: 'strict-origin',
            body: `query=${encodeURIComponent(query)}&format=json`
        });

        if (!response.ok) throw new Error(`Wikidata API Fehler: ${response.status}`);
        const data = await response.json();

        if (data.results && data.results.bindings.length > 0) {
            return data.results.bindings[0];
        }
    } catch (e) {}

    return null;
}

// Wikidata Film-Details
async function getMovieDetailsFromWikidata(itemId) {
    const safeId = String(itemId || '').replace(/[^A-Za-z0-9]/g, '');
    if (!safeId) return null;

    const query = `
    PREFIX wdt: <http://www.wikidata.org/prop/direct/>
    PREFIX wd: <http://www.wikidata.org/entity/>
    PREFIX schema: <http://schema.org/>

    SELECT ?title ?originalTitle ?publicationDate ?directorLabel ?genreLabel
    ?runtime ?posterUrl WHERE {
        VALUES ?item { wd:${safeId} }

        OPTIONAL { ?item schema:name ?title . FILTER(lang(?title) = "de") }
        OPTIONAL { ?item wdt:P1476 ?originalTitle . }
        OPTIONAL { ?item wdt:P577 ?publicationDate . }
        OPTIONAL {
            ?item wdt:P57 ?director .
            SERVICE wikibase:label { bd:serviceParam wikibase:language "de" . }
        }
        OPTIONAL {
            ?item wdt:P136 ?genre .
            SERVICE wikibase:label { bd:serviceParam wikibase:language "de" . }
        }
        OPTIONAL { ?item wdt:P2047 ?runtime . }
        OPTIONAL { ?item wdt:P18 ?posterUrl . }
    }
    `;

    try {
        const response = await fetch(WIKIDATA_SPARQL, {
            method: 'POST',
            headers: {
                'Accept': 'application/sparql-results+json',
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            cache: 'no-store',
            referrerPolicy: 'strict-origin',
            body: `query=${encodeURIComponent(query)}&format=json`
        });

        if (!response.ok) throw new Error(`Wikidata API Fehler: ${response.status}`);
        const data = await response.json();

        if (data.results && data.results.bindings.length > 0) {
            const binding = data.results.bindings[0];
            const genres = [];
            if (binding.genreLabel) {
                for (const g of Object.values(binding.genreLabel)) {
                    const normalized = normalizeGenre(g.value);
                    if (normalized && !genres.includes(normalized)) {
                        genres.push(normalized);
                    }
                }
            }

            return {
                id: safeId,
                title: binding.title ? binding.title.value : '',
                originalTitle: binding.originalTitle ? binding.originalTitle.value : '',
                year: binding.publicationDate ? parseInt(binding.publicationDate.value.substring(0, 4), 10) : null,
                director: binding.directorLabel ? Object.values(binding.directorLabel)[0].value : '',
                genres: genres,
                runtime: binding.runtime ? Math.round(parseFloat(binding.runtime.value)) : null,
                posterUrl: binding.posterUrl ? binding.posterUrl.value : null,
                fsk: 'unknown',
                source: 'wikidata'
            };
        }
    } catch (e) {}

    return null;
}

// Hauptfunktion: Film suchen mit verbesserter FSK-Erkennung
async function fetchMovie(title, options = {}) {
    const shouldFetchDtdd = options.fetchDtdd !== false;
    let movie = null;
    const metadataSource = settings.metadataSource;
    const { cleanTitle, year } = parseSearchQueryAndYear(title);

    if ((metadataSource === 'auto' || metadataSource === 'tmdb')) {
        if (year) {
            const movieYearHit = await searchTmdbMovieRaw(cleanTitle, year);
            if (movieYearHit && movieYearHit.id) {
                movie = await getMovieDetailsFromTmdb(movieYearHit.id);
            }
            if (!movie) {
                const tvYearHit = await searchTmdbTvRaw(cleanTitle, year);
                if (tvYearHit && tvYearHit.id) {
                    movie = await getTvDetailsFromTmdb(tvYearHit.id);
                }
            }
        }
        if (!movie) {
            const tmdbResult = await searchTmdbMovieRaw(cleanTitle, null);
            if (tmdbResult && tmdbResult.id) {
                movie = await getMovieDetailsFromTmdb(tmdbResult.id);
            }
        }
        if (!movie) {
            const tvResult = await searchTmdbTvRaw(cleanTitle, null);
            if (tvResult && tvResult.id) {
                movie = await getTvDetailsFromTmdb(tvResult.id);
            }
        }
    }

    if (!movie && (metadataSource === 'auto' || metadataSource === 'wikidata')) {
        const wikidataResult = await searchWikidata(title);
        if (wikidataResult && wikidataResult.item) {
            const itemId = wikidataResult.item.value.split('/').pop();
            movie = await getMovieDetailsFromWikidata(itemId);
        }
    }

    if (movie && movie.fsk === 'unknown') {
        const wikiFsk = await getFskFromGermanWikipedia(cleanTitle || title);
        if (wikiFsk !== null) {
            movie.fsk = wikiFsk;
            movie.source = `${movie.source}+wikipedia`;
        }
    }

    if (movie && shouldFetchDtdd) {
        applyDtddResult(movie, await fetchDtddTriggers(movie));
    }

    if (!movie) {
        const manualFallback = {
            id: null,
            mediaType: 'movie',
            title: title,
            year: null,
            fsk: 'unknown',
            genres: [],
            director: '',
            runtime: null,
            posterUrl: null,
            externalUrl: null,
            dtddTriggers: [],
            dtddSearchUrl: buildDtddSearchUrl(title),
            tmdbLookupFailed: true,
            source: 'manual'
        };
        return typeof ensureManualEntryDefaults === 'function' ? ensureManualEntryDefaults(manualFallback) : manualFallback;
    }

    return typeof ensureManualEntryDefaults === 'function' ? ensureManualEntryDefaults(movie) : movie;
}

// Mehrere Filme suchen
async function fetchMovies(titles, onProgress, options = {}) {
    const results = [];

    for (let i = 0; i < titles.length; i++) {
        if (onProgress) {
            onProgress(i + 1, titles.length, titles[i]);
        }

        try {
            const movie = await fetchMovie(titles[i], options);
            results.push(movie);
        } catch (error) {
            console.error(`Fehler bei "${titles[i]}":`, error);
            const errFallback = {
                id: null,
                mediaType: 'movie',
                title: titles[i],
                year: null,
                fsk: 'unknown',
                genres: [],
                director: '',
                runtime: null,
                posterUrl: null,
                externalUrl: null,
                tmdbLookupFailed: true,
                source: 'manual',
                error: error.message
            };
            results.push(typeof ensureManualEntryDefaults === 'function' ? ensureManualEntryDefaults(errFallback) : errFallback);
        }

        if (i < titles.length - 1) {
            const delay = parseInt(settings.requestDelayMs, 10);
            await new Promise(resolve => setTimeout(resolve, delay));
        }
    }

    return results;
}

function getAllGenres() {
    const genreNames = Object.values(GENRE_MAP);
    return [...new Set(genreNames)].sort();
}

async function testApiConnection() {
    try {
        const response = await workerFetch(tmdbUrl(toTmdbV3Path('/configuration')));
        if (response.ok) {
            showToast('TMDB-Worker-Verbindung erfolgreich!');
            return true;
        }

        const wikiRes = await fetch('https://de.wikipedia.org/w/api.php?action=query&meta=siteinfo&siprop=servername&format=json&origin=*', {
            cache: 'no-store',
            referrerPolicy: 'strict-origin'
        });
        if (wikiRes.ok) {
            showToast('Wikipedia-Verbindung erfolgreich!');
            return true;
        }
    } catch (e) {}

    showToast('API-Verbindung fehlgeschlagen');
    return false;
}

// ===== Lokalisierte Filmbeschreibung (de-CH / en) =====
async function searchTmdbMovieForDescription(movie, tmdbLang) {
    if (!movie) return null;
    const rawTitle = String(movie.title || '').replace(/\s*\(\d{4}\)\s*$/, '').trim();
    const rawOriginal = String(movie.originalTitle || '').replace(/\s*\(\d{4}\)\s*$/, '').trim();
    const year = parseInt(movie.year, 10);
    const hasYear = Number.isFinite(year) && year > 1880 && year < 2100;

    const attempts = [];
    if (rawTitle) {
        if (hasYear) attempts.push({ query: rawTitle, year });
        attempts.push({ query: rawTitle, year: null });
    }
    if (rawOriginal && rawOriginal.toLowerCase() !== rawTitle.toLowerCase()) {
        if (hasYear) attempts.push({ query: rawOriginal, year });
        attempts.push({ query: rawOriginal, year: null });
    }

    const isTv = movie.mediaType === 'tv';
    const searchEndpoint = isTv ? '/search/tv' : '/search/movie';

    for (const attempt of attempts) {
        try {
            const yearParam = attempt.year ? `&${isTv ? 'first_air_date_year' : 'year'}=${attempt.year}` : '';
            const path = `${searchEndpoint}?language=${encodeURIComponent(tmdbLang)}&query=${encodeURIComponent(attempt.query)}${yearParam}&include_adult=false`;
            const response = await workerFetch(tmdbUrl(toTmdbV3Path(path)));
            if (!response.ok) continue;
            const data = await response.json();
            if (data && Array.isArray(data.results) && data.results.length > 0) {
                if (hasYear) {
                    const exactYear = data.results.find(r => {
                        const dt = isTv ? r.first_air_date : r.release_date;
                        return dt && parseInt(dt.substring(0, 4), 10) === year;
                    });
                    if (exactYear) return exactYear;
                }
                return data.results[0];
            }
        } catch (e) {}
    }

    return null;
}

async function fetchTmdbOverviewById(tmdbId, tmdbLang, mediaType = 'movie') {
    const cleanId = parseInt(tmdbId, 10);
    if (!Number.isFinite(cleanId) || cleanId <= 0) return '';
    const endpoint = mediaType === 'tv' ? 'tv' : 'movie';
    try {
        const response = await workerFetch(
            tmdbUrl(toTmdbV3Path(`/${endpoint}/${cleanId}?language=${encodeURIComponent(tmdbLang)}`))
        );
        if (!response.ok) return '';
        const details = await response.json();
        return details && details.overview ? String(details.overview).trim() : '';
    } catch (e) {
        return '';
    }
}

async function getOverviewFromWikipedia(movie, targetLang) {
    if (!movie || !movie.title) return '';
    const wikiLang = targetLang === 'en' ? 'en' : 'de';
    const cleanTitle = String(movie.title).replace(/\s*\(\d{4}\)\s*$/, '').trim();
    if (!cleanTitle) return '';
    const year = parseInt(movie.year, 10);
    const hasYear = Number.isFinite(year) && year > 1880 && year < 2100;
    const searchQuery = hasYear ? `${cleanTitle} ${year} film` : `${cleanTitle} film`;

    try {
        const searchUrl = `https://${wikiLang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(searchQuery)}&srlimit=3&format=json&origin=*`;
        const searchRes = await fetch(searchUrl, { cache: 'no-store', referrerPolicy: 'strict-origin' });
        if (!searchRes.ok) return '';
        const searchData = await searchRes.json();
        const hits = (searchData && searchData.query && searchData.query.search) || [];
        if (hits.length === 0) return '';

        const normTitle = cleanTitle.toLowerCase();
        const bestHit = hits.find(h => {
            const ht = String(h.title || '').toLowerCase();
            return ht === normTitle || ht.startsWith(`${normTitle} (`) || ht.includes(normTitle);
        });
        if (!bestHit || !bestHit.title) return '';

        const extractUrl = `https://${wikiLang}.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&exsentences=5&redirects=1&titles=${encodeURIComponent(bestHit.title)}&format=json&origin=*`;
        const extractRes = await fetch(extractUrl, { cache: 'no-store', referrerPolicy: 'strict-origin' });
        if (!extractRes.ok) return '';
        const extractData = await extractRes.json();
        const pages = extractData && extractData.query && extractData.query.pages;
        if (!pages) return '';

        for (const page of Object.values(pages)) {
            if (page && page.extract && String(page.extract).trim()) {
                const text = String(page.extract).trim();
                return targetLang === 'de-CH' ? toSwissGerman(text) : text;
            }
        }
    } catch (e) {}

    return '';
}

async function fetchMovieDescription(movie, appLang, options = {}) {
    if (!movie) {
        return { text: '', langUsed: 'de-CH', fallbackFromLang: null, tmdbId: null, source: 'none' };
    }

    const targetLang = appLang === 'en' ? 'en' : 'de-CH';
    const tmdbLang = targetLang === 'en' ? 'en-US' : 'de-DE';
    const altTargetLang = targetLang === 'en' ? 'de-CH' : 'en';
    const altTmdbLang = targetLang === 'en' ? 'de-DE' : 'en-US';
    const cacheProp = targetLang === 'en' ? 'overviewEn' : 'overviewDe';
    const forceRefresh = !!(options && options.forceRefresh);

    const parsedId = parseInt(movie.id, 10);
    let tmdbId = (Number.isFinite(parsedId) && parsedId > 0) ? parsedId : null;

    if (!forceRefresh && typeof movie[cacheProp] === 'string' && movie[cacheProp].trim()) {
        const cachedText = movie[cacheProp].trim();
        return {
            text: targetLang === 'de-CH' ? toSwissGerman(cachedText) : cachedText,
            langUsed: targetLang,
            fallbackFromLang: null,
            tmdbId,
            source: 'tmdb'
        };
    }

    const mediaType = typeof normalizeMediaType === 'function' ? normalizeMediaType(movie.mediaType) : 'movie';
    const isExplicitManual = !tmdbId && (movie.source === 'manual' || mediaType === 'other' || !!movie.localId);

    if (!tmdbId && !isExplicitManual) {
        const found = await searchTmdbMovieForDescription(movie, tmdbLang);
        if (found && Number.isFinite(parseInt(found.id, 10))) {
            tmdbId = parseInt(found.id, 10);
        }
    }

    if (tmdbId) {
        const primaryOverview = await fetchTmdbOverviewById(tmdbId, tmdbLang, mediaType);
        if (primaryOverview) {
            const formatted = targetLang === 'de-CH' ? toSwissGerman(primaryOverview) : primaryOverview;
            return { text: formatted, langUsed: targetLang, fallbackFromLang: null, tmdbId, source: 'tmdb' };
        }

        const altOverview = await fetchTmdbOverviewById(tmdbId, altTmdbLang, mediaType);
        if (altOverview) {
            const formattedAlt = altTargetLang === 'de-CH' ? toSwissGerman(altOverview) : altOverview;
            return { text: formattedAlt, langUsed: altTargetLang, fallbackFromLang: targetLang, tmdbId, source: 'tmdb' };
        }
    }

    const wikiOverview = await getOverviewFromWikipedia(movie, targetLang);
    if (wikiOverview) {
        return { text: wikiOverview, langUsed: targetLang, fallbackFromLang: null, tmdbId, source: 'wikipedia' };
    }

    return { text: '', langUsed: targetLang, fallbackFromLang: null, tmdbId, source: 'none' };
}

// ===== Lokalisierter Film-Trailer (TMDB / YouTube, de-CH / en) =====
function pickBestTmdbTrailer(results) {
    if (!Array.isArray(results) || results.length === 0) return null;
    const ytVideos = results.filter(v =>
        v &&
        String(v.site || '').toLowerCase() === 'youtube' &&
        /^[A-Za-z0-9_-]{6,20}$/.test(String(v.key || '').trim())
    );
    if (ytVideos.length === 0) return null;

    const score = (v) => {
        const type = String(v.type || '').toLowerCase();
        let s = 0;
        if (type === 'trailer') s += 100;
        else if (type === 'teaser') s += 50;
        else if (type === 'clip') s += 10;
        if (v.official) s += 20;
        return s;
    };

    const sorted = ytVideos.slice().sort((a, b) => score(b) - score(a));
    const best = sorted[0];
    return {
        key: String(best.key).trim(),
        name: String(best.name || '').trim(),
        iso6391: String(best.iso_639_1 || '').toLowerCase()
    };
}

async function fetchTmdbTrailerById(tmdbId, tmdbLang, mediaType = 'movie') {
    const cleanId = parseInt(tmdbId, 10);
    if (!Number.isFinite(cleanId) || cleanId <= 0) return null;
    const endpoint = mediaType === 'tv' ? 'tv' : 'movie';
    try {
        const langQuery = tmdbLang ? `?language=${encodeURIComponent(tmdbLang)}` : '';
        const response = await workerFetch(
            tmdbUrl(toTmdbV3Path(`/${endpoint}/${cleanId}/videos${langQuery}`))
        );
        if (!response.ok) return null;
        const data = await response.json();
        return pickBestTmdbTrailer(data && data.results);
    } catch (e) {
        return null;
    }
}

async function fetchMovieTrailer(movie, appLang, options = {}) {
    if (!movie) {
        return { key: '', name: '', langUsed: 'de-CH', fallbackFromLang: null, tmdbId: null };
    }

    const targetLang = appLang === 'en' ? 'en' : 'de-CH';
    const tmdbLang = targetLang === 'en' ? 'en-US' : 'de-DE';
    const altTargetLang = targetLang === 'en' ? 'de-CH' : 'en';
    const altTmdbLang = targetLang === 'en' ? 'de-DE' : 'en-US';
    const cacheProp = targetLang === 'en' ? 'trailerEn' : 'trailerDe';
    const forceRefresh = !!(options && options.forceRefresh);

    const parsedId = parseInt(movie.id, 10);
    let tmdbId = (Number.isFinite(parsedId) && parsedId > 0) ? parsedId : null;
    const mediaType = typeof normalizeMediaType === 'function' ? normalizeMediaType(movie.mediaType) : 'movie';
    const isExplicitManual = !tmdbId && (movie.source === 'manual' || mediaType === 'other' || !!movie.localId);

    if (!forceRefresh && movie[cacheProp] && typeof movie[cacheProp] === 'object' && movie[cacheProp].key) {
        return {
            key: String(movie[cacheProp].key),
            name: String(movie[cacheProp].name || ''),
            langUsed: targetLang,
            fallbackFromLang: null,
            tmdbId
        };
    }

    if (!tmdbId && !isExplicitManual) {
        const found = await searchTmdbMovieForDescription(movie, tmdbLang);
        if (found && Number.isFinite(parseInt(found.id, 10))) {
            tmdbId = parseInt(found.id, 10);
        }
    }

    if (tmdbId) {
        const primary = await fetchTmdbTrailerById(tmdbId, tmdbLang, mediaType);
        if (primary && primary.key) {
            return { key: primary.key, name: primary.name, langUsed: targetLang, fallbackFromLang: null, tmdbId };
        }

        const alt = await fetchTmdbTrailerById(tmdbId, altTmdbLang, mediaType);
        if (alt && alt.key) {
            return { key: alt.key, name: alt.name, langUsed: altTargetLang, fallbackFromLang: targetLang, tmdbId };
        }
    }

    return { key: '', name: '', langUsed: targetLang, fallbackFromLang: null, tmdbId };
}


