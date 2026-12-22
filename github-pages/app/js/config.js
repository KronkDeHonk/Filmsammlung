// Filmsammlung - Konfiguration, Cloudflare Worker Routing/Hardening & de-CH Lokalisierung

const WIKIDATA_SPARQL = 'https://query.wikidata.org/sparql';
const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p/w92';

// Nur Cloudflare Workers: Schluessel liegen ausschliesslich serverseitig im Worker, nie im Browser
const TMDB_WORKER_ORIGIN = 'https://tmdb.luca-mathias.workers.dev';
const DTDD_WORKER_ORIGIN = 'https://ddd-proxy.luca-mathias.workers.dev';
const TRANSLATE_WORKER_ORIGIN = 'https://translate.luca-mathias.workers.dev';
const SYNC_WORKER_ORIGIN = 'https://filmsammlung-db.luca-mathias.workers.dev';
const TRUSTED_WORKER_ORIGINS = Object.freeze([
    TMDB_WORKER_ORIGIN,
    DTDD_WORKER_ORIGIN,
    TRANSLATE_WORKER_ORIGIN,
    SYNC_WORKER_ORIGIN
]);

const TMDB_WORKER_URL = `${TMDB_WORKER_ORIGIN}/?path=`;
const DTDD_WORKER_URL = `${DTDD_WORKER_ORIGIN}/?url=`;
const TRANSLATE_WORKER_URL = `${TRANSLATE_WORKER_ORIGIN}/`;
const WORKER_TIMEOUT_MS = 15000;

// Schweizer Hochdeutsch (de-CH): niemals 'ß', immer 'ss'
function toSwissGerman(text) {
    return String(text || '').replace(/ß/g, 'ss').replace(/ẞ/g, 'SS');
}

// Erzwingt HTTPS und vertrauenswuerdige Worker-Origins (Schutz vor Downgrade/Interception)
function assertTrustedWorkerUrl(rawUrl) {
    const parsed = new URL(String(rawUrl || ''));
    if (parsed.protocol !== 'https:') {
        throw new Error('Unsichere Worker-URL blockiert (nur HTTPS erlaubt).');
    }
    if (!TRUSTED_WORKER_ORIGINS.includes(parsed.origin)) {
        throw new Error(`Nicht vertrauenswuerdiger Worker-Host blockiert: ${parsed.origin}`);
    }
    return parsed.toString();
}

function tmdbUrl(pathAndQuery) {
    const clean = String(pathAndQuery || '').trim();
    if (!clean.startsWith('/3/') || /:\/\/|^\/\/|\.\.|\\|[\x00-\x1f]/.test(clean)) {
        throw new Error('Ungueltiger TMDB-Pfad.');
    }
    return assertTrustedWorkerUrl(TMDB_WORKER_URL + encodeURIComponent(clean));
}

// Storage Keys
const STORAGE_KEY_MOVIES = 'filmsammlung_movies_v1';
const STORAGE_KEY_SETTINGS = 'filmsammlung_settings_v1';
const STORAGE_KEY_COLLECTIONS = 'filmsammlung_collections_v1'; // Cache fuer TMDB-Filmreihen
const STORAGE_KEY_TRANSLATIONS = 'filmsammlung_translations_v1'; // Cache fuer de-CH Trigger-Uebersetzungen
const STORAGE_KEY_SYNC = 'filmsammlung_sync_v1'; // Konto-Session & aktive Sync-Gruppe

const DTDD_BASE_URL = 'https://www.doesthedogdie.com';
const STORAGE_KEY_TERMINAL = 'filmsammlung_terminal_enabled';

// Sichere Fetch-Ausfuehrung fuer alle drei Cloudflare Workers
async function workerFetch(rawUrl, options = {}) {
    const safeUrl = assertTrustedWorkerUrl(rawUrl);
    const timeoutMs = Math.max(2000, parseInt(options.timeoutMs, 10) || WORKER_TIMEOUT_MS);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error('Zeitueberschreitung bei Worker-Anfrage')), timeoutMs);

    if (options.signal) {
        if (options.signal.aborted) {
            controller.abort(options.signal.reason);
        } else {
            options.signal.addEventListener('abort', () => controller.abort(options.signal.reason), { once: true });
        }
    }

    try {
        return await fetch(safeUrl, {
            method: options.method || 'GET',
            headers: options.headers || undefined,
            body: options.body || undefined,
            mode: 'cors',
            credentials: 'omit',
            cache: 'no-store',
            referrerPolicy: 'strict-origin',
            redirect: 'error',
            signal: controller.signal
        });
    } finally {
        clearTimeout(timer);
    }
}

// Alle verfuegbaren Export-Spalten (Reihenfolge = Reihenfolge in der Datei)
const EXPORT_COLUMNS = [
    { key: 'title', label: 'Titel', width: 40 },
    { key: 'originalTitle', label: 'Originaltitel', width: 30 },
    { key: 'year', label: 'Jahr', width: 8 },
    { key: 'fsk', label: 'FSK', width: 15 },
    { key: 'genres', label: 'Genres', width: 35 },
    { key: 'director', label: 'Regie', width: 25 },
    { key: 'runtime', label: 'Laufzeit (Min.)', width: 14 },
    { key: 'rating', label: 'Bewertung', width: 12 },
    { key: 'shelf', label: 'Sortierung (Regal-Fach)', width: 20 },
    { key: 'series', label: 'Filmreihe / Serie (inkl. fehlende Teile)', width: 50 },
    { key: 'note', label: 'Notiz', width: 30 },
    { key: 'triggers', label: 'Triggerwarnungen (DoesTheDogDie – de-CH)', width: 60 },
    { key: 'triggersChecked', label: 'Trigger-Prüfstatus', width: 16 },
    { key: 'dtddLink', label: 'DoesTheDogDie-Link', width: 45 },
    { key: 'tmdbLink', label: 'TMDB-Link', width: 42 },
    { key: 'source', label: 'Datenquelle', width: 15 }
];
const DEFAULT_EXPORT_COLUMNS = ['title', 'originalTitle', 'year', 'fsk', 'genres', 'director', 'runtime', 'shelf', 'series', 'triggers', 'triggersChecked'];

// Zulässige externe URL strikt auf https:// beschränken (verhindert javascript:, data:, file:, eingebettete Zugangsdaten)
function sanitizeExternalUrl(rawUrl) {
    if (rawUrl == null) return null;
    let str = String(rawUrl).trim();
    if (!str || /[\x00-\x1f\s]/.test(str)) return null;
    try {
        const parsed = new URL(str);
        if (parsed.protocol !== 'https:' || !parsed.hostname) return null;
        if (parsed.username || parsed.password) return null;
        return parsed.href;
    } catch (e) {
        return null;
    }
}

function normalizeMediaType(rawType) {
    const val = String(rawType || '').trim().toLowerCase();
    if (val === 'tv' || val === 'series' || val === 'serie' || val === 'tv_series') return 'tv';
    if (val === 'other' || val === 'sonstiges') return 'other';
    return 'movie';
}

function generateManualLocalId() {
    try {
        if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
            return `m_${crypto.randomUUID()}`;
        }
    } catch (e) {}
    const rand = Math.random().toString(36).slice(2, 10);
    return `m_${Date.now().toString(36)}_${rand}`;
}

// Erkennt themoviedb.org/movie/<id> oder themoviedb.org/tv/<id> (auch ohne Protokoll oder mit ?language=de)
function parseTmdbUrl(rawUrl) {
    let candidate = String(rawUrl || '').trim();
    if (!candidate) {
        return { isTmdb: false, mediaType: 'other', id: null, slugTitle: '', cleanUrl: null };
    }
    if (/^(?:www\.)?themoviedb\.org\//i.test(candidate)) {
        candidate = `https://${candidate}`;
    }
    const cleanUrl = sanitizeExternalUrl(candidate);
    if (!cleanUrl) {
        return { isTmdb: false, mediaType: 'other', id: null, slugTitle: '', cleanUrl: null };
    }
    try {
        const parsed = new URL(cleanUrl);
        const host = parsed.hostname.toLowerCase();
        if (host === 'themoviedb.org' || host === 'www.themoviedb.org') {
            const match = parsed.pathname.match(/^\/(movie|tv)\/(\d+)(?:-([^/?#]+))?/i);
            if (match) {
                const mediaType = match[1].toLowerCase() === 'tv' ? 'tv' : 'movie';
                const id = Number(match[2]);
                let slugTitle = '';
                if (match[3]) {
                    try {
                        slugTitle = decodeURIComponent(match[3]).replace(/[-_+]+/g, ' ').trim();
                    } catch (e) {
                        slugTitle = String(match[3]).replace(/[-_+]+/g, ' ').trim();
                    }
                    if (slugTitle) {
                        slugTitle = slugTitle.replace(/\b\p{L}/gu, ch => ch.toUpperCase());
                    }
                }
                const canonical = `https://www.themoviedb.org/${mediaType}/${id}${match[3] ? '-' + match[3] : ''}`;
                return {
                    isTmdb: true,
                    mediaType,
                    id,
                    slugTitle,
                    cleanUrl: canonical
                };
            }
        }
    } catch (e) {}
    return {
        isTmdb: false,
        mediaType: 'other',
        id: null,
        slugTitle: '',
        cleanUrl
    };
}

function ensureManualEntryDefaults(movie) {
    if (!movie || typeof movie !== 'object') return movie;
    movie.mediaType = normalizeMediaType(movie.mediaType);
    const hasNumericId = movie.id != null && String(movie.id).trim() !== '';
    if (!hasNumericId) {
        movie.id = null;
        if (!movie.localId) {
            movie.localId = generateManualLocalId();
        }
        if (!movie.source || movie.source === 'error') {
            movie.source = 'manual';
        }
    }
    movie.posterUrl = sanitizeExternalUrl(movie.posterUrl);
    movie.externalUrl = sanitizeExternalUrl(movie.externalUrl);
    return movie;
}

function getEntryIdentity(movie) {
    if (!movie) return '';
    const rawId = movie.id != null ? String(movie.id).trim() : '';
    if (rawId !== '') {
        return `${normalizeMediaType(movie.mediaType)}:${rawId}`;
    }
    if (movie.localId) {
        return `manual:uid:${String(movie.localId).trim()}`;
    }
    return `manual:${String(movie.title || '').trim().toLowerCase()}:${movie.year || ''}`;
}

function isFskUnknownValue(val) {
    return val === 'unknown' || val == null || val === '';
}

function isFskNoneValue(val) {
    return String(val || '').trim().toLowerCase() === 'none';
}

function parseFskSelectValue(raw) {
    const str = String(raw ?? '').trim().toLowerCase();
    if (!str || str === 'unknown') return 'unknown';
    if (str === 'none') return 'none';
    const num = parseInt(str, 10);
    return Number.isFinite(num) ? num : 'unknown';
}

function getFskBadgeClass(fsk) {
    if (isFskNoneValue(fsk)) return 'fsk-none';
    if (isFskUnknownValue(fsk)) return '';
    return `fsk-${fsk}`;
}

function formatFskLabel(fsk, verbose = false) {
    const tr = (k, fb) => (typeof t === 'function' ? t(k, fb) : fb);
    if (isFskNoneValue(fsk)) {
        return verbose
            ? tr('edit_fsk_none', 'Keine offizielle FSK')
            : tr('fsk_none_badge', 'Keine FSK');
    }
    if (isFskUnknownValue(fsk)) {
        return verbose
            ? tr('movie_desc_fsk_unknown', 'FSK unbekannt')
            : tr('fsk_unknown_review', 'Unbekannt / Prüfung');
    }
    return `FSK ${fsk}`;
}

// Kanonischer TMDB-Link (direkt per ID für Film/Serie, sonst gültiger externer Link oder TMDB-Suche)
function buildTmdbMovieLink(movie) {
    const mediaType = normalizeMediaType(movie && movie.mediaType);
    const rawId = movie && movie.id != null ? String(movie.id).trim() : '';
    if (/^\d+$/.test(rawId) && Number(rawId) > 0) {
        const pathType = mediaType === 'tv' ? 'tv' : 'movie';
        return {
            url: `https://www.themoviedb.org/${pathType}/${rawId}`,
            isDirect: true,
            isExternal: false,
            mediaType: pathType,
            tmdbId: Number(rawId)
        };
    }
    const safeExt = sanitizeExternalUrl(movie && movie.externalUrl);
    if (safeExt) {
        const parsedExt = parseTmdbUrl(safeExt);
        if (parsedExt.isTmdb && parsedExt.id) {
            return {
                url: parsedExt.cleanUrl,
                isDirect: true,
                isExternal: true,
                mediaType: parsedExt.mediaType,
                tmdbId: parsedExt.id
            };
        }
        return {
            url: safeExt,
            isDirect: false,
            isExternal: true,
            mediaType,
            tmdbId: null
        };
    }
    const query = String((movie && (movie.originalTitle || movie.title)) || '').trim();
    return {
        url: `https://www.themoviedb.org/search?query=${encodeURIComponent(query)}`,
        isDirect: false,
        isExternal: false,
        mediaType,
        tmdbId: null
    };
}

// Englisch -> Schweizer Hochdeutsch (de-CH, immer ss statt ß): DoesTheDogDie-Themen
const DTDD_TOPIC_TRANSLATIONS_DE = {
    // Tiere
    'a dog dies': 'Ein Hund stirbt',
    'the dog dies': 'Ein Hund stirbt',
    'does the dog die': 'Ein Hund stirbt',
    'a cat dies': 'Eine Katze stirbt',
    'does the cat die': 'Eine Katze stirbt',
    'an animal dies': 'Ein Tier stirbt',
    'a pet dies': 'Ein Haustier stirbt',
    'a horse dies': 'Ein Pferd stirbt',
    'an animal is sad': 'Ein Tier leidet / ist traurig',
    'a dog is hurt': 'Ein Hund wird verletzt',
    'a dog gets hurt': 'Ein Hund wird verletzt',
    'a cat is hurt': 'Eine Katze wird verletzt',
    'an animal is abused': 'Tierquälerei',
    'animal cruelty': 'Tierquälerei',
    'animals are abused': 'Tierquälerei',
    'a dog fights': 'Hundekampf',
    'a dog is abused': 'Ein Hund wird misshandelt',
    'a horse is hurt': 'Ein Pferd wird verletzt',
    'a pet is abandoned': 'Ein Haustier wird ausgesetzt',
    'there are spiders': 'Spinnen',
    'spiders': 'Spinnen',
    'there are snakes': 'Schlangen',
    'snakes': 'Schlangen',
    'there are bugs': 'Insekten / Krabbeltiere',
    'there are rats': 'Ratten',
    'there are sharks': 'Haie',
    'sharks': 'Haie',
    // Tod & Sterben
    'someone dies': 'Eine Person stirbt',
    'a parent dies': 'Ein Elternteil stirbt',
    'a mother dies': 'Eine Mutter stirbt',
    'a father dies': 'Ein Vater stirbt',
    'a child dies': 'Ein Kind stirbt',
    'a kid dies': 'Ein Kind stirbt',
    'a baby dies': 'Ein Baby stirbt',
    'a pregnant person dies': 'Eine schwangere Person stirbt',
    'a lgbt person dies': 'Eine LGBTQ+-Person stirbt',
    'an lgbt person dies': 'Eine LGBTQ+-Person stirbt',
    'the black guy dies first': 'Schwarze Figur stirbt zuerst (Klischee)',
    'a main character dies': 'Eine Hauptfigur stirbt',
    'someone dies by suicide': 'Suizid',
    'someone commits suicide': 'Suizid',
    'suicide': 'Suizid',
    'someone attempts suicide': 'Suizidversuch',
    'suicide attempt': 'Suizidversuch',
    'someone talks about suicide': 'Suizidgedanken / Gespräch über Suizid',
    'suicidal thoughts': 'Suizidgedanken',
    'someone self harms': 'Selbstverletzung',
    'self harm': 'Selbstverletzung',
    'someone cuts themselves': 'Selbstverletzung (Ritzen)',
    'there is a funeral': 'Beerdigung',
    'a dead body is shown': 'Leiche wird gezeigt',
    'there are dead bodies': 'Leichen werden gezeigt',
    'someone is buried alive': 'Lebendig begraben',
    'someone is terminally ill': 'Unheilbare Krankheit',
    'terminal illness': 'Unheilbare Krankheit',
    'someone has cancer': 'Krebserkrankung',
    'cancer': 'Krebserkrankung',
    'someone has a miscarriage': 'Fehlgeburt',
    'miscarriage': 'Fehlgeburt',
    'abortion': 'Schwangerschaftsabbruch',
    'someone has an abortion': 'Schwangerschaftsabbruch',
    'someone drowns': 'Ertrinken',
    'drowning': 'Ertrinken',
    'someone suffocates': 'Ersticken',
    'someone is strangled': 'Strangulation / Würgen',
    'someone is hanged': 'Erhängen',
    'someone falls to their death': 'Tödlicher Sturz',
    'someone is burned alive': 'Bei lebendigem Leib verbrannt',
    'someone is decapitated': 'Enthauptung',
    'someone is eaten': 'Jemand wird gefressen',
    'cannibalism': 'Kannibalismus',
    // Gewalt
    'sexual assault': 'Sexuelle Gewalt',
    'someone is sexually assaulted': 'Sexuelle Gewalt',
    'rape': 'Vergewaltigung',
    'someone is raped': 'Vergewaltigung',
    'rape is mentioned': 'Vergewaltigung wird erwähnt',
    'sexual assault is mentioned': 'Sexuelle Gewalt wird erwähnt',
    'child abuse': 'Kindesmisshandlung',
    'a child is abused': 'Kindesmisshandlung',
    'a kid is abused': 'Kindesmisshandlung',
    'child sexual abuse': 'Sexueller Kindesmissbrauch',
    'a child is sexually abused': 'Sexueller Kindesmissbrauch',
    'pedophilia': 'Pädophilie',
    'incest': 'Inzest',
    'domestic violence': 'Häusliche Gewalt',
    'there is domestic violence': 'Häusliche Gewalt',
    'someone is abused': 'Misshandlung',
    'emotional abuse': 'Emotionaler Missbrauch',
    'there is emotional abuse': 'Emotionaler Missbrauch',
    'gaslighting': 'Gaslighting / psychische Manipulation',
    'someone is gaslit': 'Gaslighting / psychische Manipulation',
    'someone is kidnapped': 'Entführung',
    'kidnapping': 'Entführung',
    'a child is kidnapped': 'Kindesentführung',
    'someone is tortured': 'Folter',
    'torture': 'Folter',
    'there is gun violence': 'Waffengewalt',
    'gun violence': 'Waffengewalt',
    'someone is shot': 'Jemand wird angeschossen / erschossen',
    'a school shooting': 'Amoklauf an einer Schule',
    'school shooting': 'Amoklauf an einer Schule',
    'mass shooting': 'Amoklauf / Massenschiesserei',
    'there is a mass shooting': 'Amoklauf / Massenschiesserei',
    'someone is stabbed': 'Messerangriff',
    'there is a knife': 'Messer / Stichwaffen',
    'someone is beaten up': 'Körperliche Gewalt / Schlägerei',
    'there is a fight': 'Schlägerei',
    'police brutality': 'Polizeigewalt',
    'there is police brutality': 'Polizeigewalt',
    'there is a bombing': 'Bombenanschlag',
    'terrorism': 'Terrorismus',
    'there is a terrorist attack': 'Terroranschlag',
    'there is war': 'Krieg',
    'war': 'Krieg',
    'genocide': 'Völkermord',
    'there is genocide': 'Völkermord',
    'the holocaust': 'Holocaust',
    'there is a car crash': 'Autounfall',
    'car crash': 'Autounfall',
    'a plane crashes': 'Flugzeugabsturz',
    'there is a plane crash': 'Flugzeugabsturz',
    'a house fire': 'Wohnungsbrand / Feuer',
    'there is a fire': 'Brand / Feuer',
    'there is a natural disaster': 'Naturkatastrophe',
    'an earthquake': 'Erdbeben',
    'someone is executed': 'Hinrichtung',
    'execution': 'Hinrichtung',
    'someone is murdered': 'Mord',
    'murder': 'Mord',
    'someone is stalked': 'Stalking',
    'stalking': 'Stalking',
    'someone is held captive': 'Gefangenschaft',
    'there is human trafficking': 'Menschenhandel',
    'human trafficking': 'Menschenhandel',
    'slavery': 'Sklaverei',
    'there is slavery': 'Sklaverei',
    'someone is lynched': 'Lynchmord',
    'there is a home invasion': 'Einbruch / Hausüberfall',
    'home invasion': 'Einbruch / Hausüberfall',
    'someone is possessed': 'Besessenheit',
    'there is an exorcism': 'Exorzismus',
    'violence': 'Gewalt',
    // Koerper & Medizin
    'blood gore': 'Blut / drastische Verletzungen',
    'blood': 'Blut',
    'gore': 'Drastische Gewaltdarstellung (Gore)',
    'there is blood': 'Blut',
    'there is gore': 'Drastische Gewaltdarstellung (Gore)',
    'there is body horror': 'Body-Horror',
    'body horror': 'Body-Horror',
    'needles syringes': 'Nadeln / Spritzen',
    'needles': 'Nadeln / Spritzen',
    'there are needles': 'Nadeln / Spritzen',
    'there are needles syringes': 'Nadeln / Spritzen',
    'someone vomits': 'Erbrechen',
    'vomiting': 'Erbrechen',
    'someone throws up': 'Erbrechen',
    'there is excessive gore': 'Exzessive Gewaltdarstellung',
    'someone loses a limb': 'Verlust von Gliedmassen / Amputation',
    'amputation': 'Amputation',
    'someone loses their teeth': 'Zahnverletzungen',
    'teeth damage': 'Zahnverletzungen',
    'eye trauma': 'Augenverletzung',
    'there is eye trauma': 'Augenverletzung',
    'someone has a seizure': 'Krampfanfall',
    'seizures': 'Krampfanfall',
    'there is surgery': 'Operation / Chirurgie',
    'surgery': 'Operation / Chirurgie',
    'medical procedures': 'Medizinische Eingriffe',
    'someone is in a hospital': 'Krankenhausszenen',
    'hospital scenes': 'Krankenhausszenen',
    'someone gives birth': 'Geburt',
    'childbirth': 'Geburt',
    'someone is pregnant': 'Schwangerschaft',
    'pregnancy': 'Schwangerschaft',
    'there is a disease': 'Krankheit / Epidemie',
    'a pandemic': 'Pandemie / Seuche',
    'someone has dementia': 'Demenz',
    'dementia': 'Demenz',
    'someone has an eating disorder': 'Essstörung',
    'eating disorders': 'Essstörung',
    'eating disorder': 'Essstörung',
    'body shaming': 'Body-Shaming',
    'there is body shaming': 'Body-Shaming',
    'fat jokes': 'Witze über Körpergewicht',
    'there are fat jokes': 'Witze über Körpergewicht',
    'someone is fat shamed': 'Witze über Körpergewicht',
    'there is nudity': 'Nacktheit',
    'nudity': 'Nacktheit',
    'there are sex scenes': 'Sexszenen',
    'sex scenes': 'Sexszenen',
    'sexual content': 'Sexuelle Inhalte',
    // Psychische Gesundheit
    'mental illness': 'Psychische Erkrankung',
    'someone is mentally ill': 'Psychische Erkrankung',
    'there is a mental institution': 'Psychiatrische Einrichtung',
    'someone is institutionalized': 'Einweisung in die Psychiatrie',
    'someone has a panic attack': 'Panikattacke',
    'panic attacks': 'Panikattacke',
    'someone has ptsd': 'Posttraumatische Belastungsstörung (PTBS)',
    'ptsd': 'Posttraumatische Belastungsstörung (PTBS)',
    'someone is depressed': 'Depression',
    'depression': 'Depression',
    'someone hallucinates': 'Halluzinationen',
    'hallucinations': 'Halluzinationen',
    'someone has a mental breakdown': 'Psychischer Zusammenbruch',
    'someone is gaslighted': 'Gaslighting / psychische Manipulation',
    'there is a ableism': 'Ableismus / Behindertenfeindlichkeit',
    'ableism': 'Ableismus / Behindertenfeindlichkeit',
    'there is ableist language': 'Ableistische Sprache',
    'the r word is used': 'Abwertende Sprache gegenüber Menschen mit Behinderung',
    'there is grief': 'Trauer / Verlust',
    'someone is grieving': 'Trauer / Verlust',
    'someone is lonely': 'Einsamkeit',
    'there is isolation': 'Isolation / Einsamkeit',
    'there is a dissociation': 'Dissoziation',
    'someone dissociates': 'Dissoziation',
    'there is paranoia': 'Paranoia',
    'someone has amnesia': 'Gedächtnisverlust',
    // Sucht
    'drug abuse': 'Drogenmissbrauch',
    'drug use': 'Drogenkonsum',
    'there is drug use': 'Drogenkonsum',
    'someone uses drugs': 'Drogenkonsum',
    'someone overdoses': 'Überdosis',
    'overdose': 'Überdosis',
    'alcohol abuse': 'Alkoholmissbrauch',
    'alcoholism': 'Alkoholabhängigkeit',
    'someone is an alcoholic': 'Alkoholabhängigkeit',
    'there is alcohol abuse': 'Alkoholmissbrauch',
    'someone drinks alcohol': 'Alkoholkonsum',
    'someone smokes': 'Rauchen',
    'smoking': 'Rauchen',
    'there is addiction': 'Sucht / Abhängigkeit',
    'addiction': 'Sucht / Abhängigkeit',
    'gambling': 'Glücksspiel',
    'someone relapses': 'Rückfall (Sucht)',
    'someone is drugged': 'Jemandem werden Drogen verabreicht',
    // Soziales & Diskriminierung
    'bullying': 'Mobbing',
    'someone is bullied': 'Mobbing',
    'there is bullying': 'Mobbing',
    'cyberbullying': 'Cybermobbing',
    'homophobia': 'Homophobie',
    'there is homophobia': 'Homophobie',
    'transphobia': 'Transphobie',
    'there is transphobia': 'Transphobie',
    'homophobia transphobia': 'Homophobie / Transphobie',
    'someone is outed': 'Zwangsouting',
    'someone is misgendered': 'Misgendern',
    'someone is deadnamed': 'Deadnaming',
    'conversion therapy': 'Konversionstherapie',
    'racism': 'Rassismus',
    'there is racism': 'Rassismus',
    'there are racial slurs': 'Rassistische Beleidigungen',
    'antisemitism': 'Antisemitismus',
    'there is antisemitism': 'Antisemitismus',
    'sexism': 'Sexismus',
    'there is sexism': 'Sexismus',
    'misogyny': 'Frauenfeindlichkeit',
    'there is misogyny': 'Frauenfeindlichkeit',
    'there is hate speech': 'Hassrede',
    'religious trauma': 'Religiöses Trauma',
    'there is religious trauma': 'Religiöses Trauma',
    'someone is cheated on': 'Untreue / Fremdgehen',
    'cheating': 'Untreue / Fremdgehen',
    'infidelity': 'Untreue / Fremdgehen',
    'there is a divorce': 'Scheidung / Trennung der Eltern',
    'divorce': 'Scheidung / Trennung der Eltern',
    'a parent abandons a child': 'Verlassenwerden durch Elternteil',
    'someone is abandoned': 'Verlassenwerden',
    'someone is homeless': 'Obdachlosigkeit',
    'there is poverty': 'Armut',
    'someone is humiliated': 'Demütigung',
    'there is public humiliation': 'Öffentliche Demütigung',
    'someone is manipulated': 'Manipulation',
    'there is a toxic relationship': 'Toxische Beziehung',
    'there is an abusive relationship': 'Gewalttätige Beziehung',
    'someone is betrayed': 'Verrat',
    'there is infertility': 'Unfruchtbarkeit',
    'there is foster care': 'Pflegefamilie / Heimunterbringung',
    'someone is adopted': 'Adoption',
    'there is a parental death': 'Tod eines Elternteils',
    // Sinne & Aengste
    'flashing lights': 'Flackernde Lichter (Epilepsiegefahr)',
    'there are flashing lights': 'Flackernde Lichter (Epilepsiegefahr)',
    'flashing lights or images': 'Flackernde Lichter / Bilder (Epilepsiegefahr)',
    'jumpscares': 'Jumpscares (Schreckmomente)',
    'there are jump scares': 'Jumpscares (Schreckmomente)',
    'there are jumpscares': 'Jumpscares (Schreckmomente)',
    'jump scares': 'Jumpscares (Schreckmomente)',
    'claustrophobia': 'Enge Räume (Klaustrophobie)',
    'claustrophobic scenes': 'Enge Räume (Klaustrophobie)',
    'there are claustrophobic scenes': 'Enge Räume (Klaustrophobie)',
    'someone is trapped': 'Eingesperrt sein',
    'heights': 'Höhen (Höhenangst)',
    'there are heights': 'Höhen (Höhenangst)',
    'a fear of heights': 'Höhen (Höhenangst)',
    'there is shaky cam': 'Wackelkamera (Übelkeit)',
    'shaky cam': 'Wackelkamera (Übelkeit)',
    'there is screaming': 'Schreien',
    'screaming': 'Schreien',
    'loud noises': 'Laute Geräusche',
    'there are loud noises': 'Laute Geräusche',
    'there are clowns': 'Clowns',
    'clowns': 'Clowns',
    'there are ghosts': 'Geister',
    'there are zombies': 'Zombies',
    'there are dolls': 'Unheimliche Puppen',
    'creepy dolls': 'Unheimliche Puppen',
    'there are demons': 'Dämonen',
    'there is a hostage situation': 'Geiselnahme',
    'deep water': 'Tiefes Wasser',
    'there is deep water': 'Tiefes Wasser',
    'there are thunderstorms': 'Gewitter',
    'darkness': 'Dunkelheit',
    'someone is chased': 'Verfolgungsjagd / Verfolgung',
    'there is vehicular violence': 'Gewalt mit Fahrzeugen',
    'there is a sad ending': 'Trauriges Ende',
    'sad ending': 'Trauriges Ende',
    'there is an unhappy ending': 'Trauriges Ende',
    'someone cries': 'Weinen / emotionale Szenen',
    'there is a cliffhanger': 'Offenes Ende / Cliffhanger',
    'there is profanity': 'Vulgäre Sprache',
    'swearing': 'Vulgäre Sprache',
    'there is excessive swearing': 'Vulgäre Sprache',
    'someone is ghosted': 'Kontaktabbruch (Ghosting)',
    'existential dread': 'Existenzielle Angst',
    'there is existential dread': 'Existenzielle Angst',
    'apocalypse': 'Apokalypse / Weltuntergang',
    'the world ends': 'Apokalypse / Weltuntergang',
    'there is a time loop': 'Zeitschleife',
    'there is a pandemic': 'Pandemie / Seuche',
    // Ergaenzt (Lauf 7)
    'a sex scene': 'Sexszene',
    'sex scene': 'Sexszene',
    'child death': 'Tod eines Kindes',
    'death of a child': 'Tod eines Kindes',
    'death of a parent': 'Tod eines Elternteils',
    'stillbirth': 'Totgeburt',
    'racial slurs': 'Rassistische Beleidigungen',
    'xenophobia': 'Fremdenfeindlichkeit',
    'hate speech': 'Hassrede',
    'prison': 'Gefängnis',
    'homelessness': 'Obdachlosigkeit',
    'poverty': 'Armut',
    'panic attack': 'Panikattacke',
    'insects': 'Insekten',
    'plane crash': 'Flugzeugabsturz',
    'fire': 'Feuer',
    'a fire': 'Feuer',
    'strong language': 'Starke Sprache',
    'mutilation': 'Verstümmelung',
    'decapitation': 'Enthauptung',
    'dismemberment': 'Zerstückelung',
    'hanging': 'Erhängen',
    'hospital': 'Krankenhaus',
    'chronic pain': 'Chronische Schmerzen',
    'exorcism': 'Exorzismus',
    'possession': 'Besessenheit',
    'a cult': 'Sekte',
    'cults': 'Sekte',
    'religious persecution': 'Religiöse Verfolgung',
    'someone is hit': 'Körperliche Gewalt',
    'physical abuse': 'Körperliche Misshandlung',
    'zombies': 'Zombies',
    'ghosts': 'Geister',
    'a haunting': 'Spuk'
};

// ===== Konsolidierung von DoesTheDogDie-Triggern in die 6 Hauptkategorien (de-CH) =====
const DTDD_MAIN_CATEGORIES = Object.freeze([
    'Gewalt, Missbrauch & Kriminalität',
    'Blut, Tod & Tierleid',
    'Psychische Gesundheit, Sucht & Medizin',
    'Diskriminierung, Mobbing & Konflikte',
    'Krieg, Katastrophen & Unfälle',
    'Horror, Sinne, Sexualität & Emotionen'
]);

const DTDD_PARENT_RULES = [
    {
        parent: 'Gewalt, Missbrauch & Kriminalität',
        keys: [
            // Sexuelle Gewalt
            'sexual assault', 'someone is sexually assaulted', 'rape', 'someone is raped',
            'rape is mentioned', 'sexual assault is mentioned', 'child sexual abuse',
            'a child is sexually abused', 'pedophilia', 'incest',
            // Haeusliche Gewalt & Missbrauch
            'child abuse', 'a child is abused', 'a kid is abused', 'domestic violence',
            'there is domestic violence', 'someone is abused', 'emotional abuse',
            'there is emotional abuse', 'gaslighting', 'someone is gaslit', 'someone is gaslighted',
            'physical abuse', 'there is a toxic relationship', 'there is an abusive relationship',
            'someone is manipulated', 'someone is humiliated', 'there is public humiliation',
            // Koerperliche Gewalt, Waffen & Kriminalitaet
            'someone is kidnapped', 'kidnapping', 'a child is kidnapped', 'someone is tortured', 'torture',
            'there is gun violence', 'gun violence', 'someone is shot', 'a school shooting', 'school shooting',
            'mass shooting', 'there is a mass shooting', 'someone is stabbed', 'there is a knife',
            'someone is beaten up', 'there is a fight', 'police brutality', 'there is police brutality',
            'someone is executed', 'execution', 'someone is murdered', 'murder', 'someone is stalked',
            'stalking', 'someone is held captive', 'there is human trafficking', 'human trafficking',
            'slavery', 'there is slavery', 'someone is lynched', 'there is a home invasion', 'home invasion',
            'violence', 'someone is hit', 'someone is chased', 'there is vehicular violence',
            'there is a hostage situation', 'prison'
        ],
        pattern: /\b(sexual assault|sexual abuse|rape|raped|molest|pedophil|incest|domestic violence|child abuse|emotional abuse|physical abuse|gaslight|abusive relationship|toxic relationship|abuse|abused|kidnap|abduct|tortur|gun|shoot|shooting|shot|stab|knife|beaten|fight|brutal|execut|murder|homicid|stalk|captive|trafficking|slavery|lynch|home invasion|burglar|robbery|crime|criminal|hostage|vehicular violence|police|prison|jail|manipulation|humiliat|violence|violent|gewalt|missbrauch|misshandlung|vergewaltig|kindesmissbrauch|kindesmisshandlung|pädophil|inzest|kidnapping|entführ|folter|waffen|schiess|schlägerei|mord|geisel|gefangen|gefängnis|menschenhandel|sklaverei|verbrechen|kriminal|einbruch|stalking|demütigung|häuslich|verfolgung)\b/i
    },
    {
        parent: 'Blut, Tod & Tierleid',
        keys: [
            // Tierleid
            'a dog dies', 'the dog dies', 'does the dog die', 'a cat dies', 'does the cat die',
            'an animal dies', 'a pet dies', 'a horse dies', 'an animal is sad', 'a dog is hurt',
            'a dog gets hurt', 'a cat is hurt', 'an animal is abused', 'animal cruelty',
            'animals are abused', 'a dog fights', 'a dog is abused', 'a horse is hurt', 'a pet is abandoned',
            // Blut, Gore & Koerperhorror
            'blood gore', 'blood', 'gore', 'there is blood', 'there is gore', 'there is body horror',
            'body horror', 'there is excessive gore', 'someone loses a limb', 'amputation',
            'someone loses their teeth', 'teeth damage', 'eye trauma', 'there is eye trauma',
            'mutilation', 'decapitation', 'dismemberment', 'cannibalism', 'someone is eaten',
            'someone is buried alive', 'someone is burned alive', 'someone is decapitated',
            'someone drowns', 'drowning', 'someone suffocates', 'someone is strangled',
            'someone is hanged', 'hanging', 'someone falls to their death',
            // Tod & Verlust
            'someone dies', 'a parent dies', 'a mother dies', 'a father dies', 'a child dies', 'a kid dies',
            'a baby dies', 'a pregnant person dies', 'a lgbt person dies', 'an lgbt person dies',
            'the black guy dies first', 'a main character dies', 'there is a funeral', 'a dead body is shown',
            'there are dead bodies', 'someone is terminally ill', 'terminal illness', 'someone has cancer',
            'cancer', 'someone has a miscarriage', 'miscarriage', 'abortion', 'someone has an abortion',
            'child death', 'death of a child', 'death of a parent', 'stillbirth', 'there is a parental death',
            'there is grief', 'someone is grieving'
        ],
        pattern: /\b(dog|cat|pet|horse|animal|puppy|kitten|wildlife|bird|deer|wolf|bear|tier|hund|katze|pferd|haustier|tierquälerei|tierquaelerei|tierleid)\b.*\b(die|dies|dead|death|kill|hurt|injur|harm|abus|cruel|abandon|sad|fight|neglect|stirbt|tod|verletzt|misshandelt|quäl|quael|ausgesetzt|leidet)\b|\b(animal cruelty|animal abuse|animal harm|blood|gore|body horror|amputat|limb|teeth|eye trauma|mutilat|decapitat|behead|dismember|cannibal|buried alive|burned alive|drown|suffocat|chok|strangl|hanged|hanging|die|dies|dying|death|dead bod|corpse|coffin|funeral|terminally ill|cancer|miscarriage|stillbirth|abortion|grief|grieving|mourn|blut|verstümmel|enthaupt|zerstückel|kannibal|ertrink|erstick|würg|erhäng|körperhorror|stirbt|tod|beerdigung|leiche|krebs|fehlgeburt|totgeburt|schwangerschaftsabbruch|trauer|tierquälerei|tierleid|hundekampf)\b/i
    },
    {
        parent: 'Psychische Gesundheit, Sucht & Medizin',
        keys: [
            // Suizid & Selbstverletzung
            'someone dies by suicide', 'someone commits suicide', 'suicide', 'someone attempts suicide',
            'suicide attempt', 'someone talks about suicide', 'suicidal thoughts', 'someone self harms',
            'self harm', 'someone cuts themselves',
            // Psychische Gesundheit
            'mental illness', 'someone is mentally ill', 'there is a mental institution',
            'someone is institutionalized', 'someone has a panic attack', 'panic attacks', 'panic attack',
            'someone has ptsd', 'ptsd', 'someone is depressed', 'depression', 'someone hallucinates',
            'hallucinations', 'someone has a mental breakdown', 'someone has an eating disorder',
            'eating disorders', 'eating disorder', 'there is a dissociation', 'someone dissociates',
            'there is paranoia', 'someone has amnesia', 'someone is lonely', 'there is isolation',
            'existential dread', 'there is existential dread',
            // Sucht & Substanzen
            'drug abuse', 'drug use', 'there is drug use', 'someone uses drugs', 'someone overdoses',
            'overdose', 'alcohol abuse', 'alcoholism', 'someone is an alcoholic', 'there is alcohol abuse',
            'someone drinks alcohol', 'someone smokes', 'smoking', 'there is addiction', 'addiction',
            'gambling', 'someone relapses', 'someone is drugged',
            // Medizin & Koerper
            'needles syringes', 'needles', 'there are needles', 'there are needles syringes',
            'someone vomits', 'vomiting', 'someone throws up', 'someone has a seizure', 'seizures',
            'there is surgery', 'surgery', 'medical procedures', 'someone is in a hospital',
            'hospital scenes', 'hospital', 'someone gives birth', 'childbirth', 'someone is pregnant',
            'pregnancy', 'there is a disease', 'someone has dementia', 'dementia', 'chronic pain'
        ],
        pattern: /\b(suicid|self[\s-]?harm|cuts themselves|mental|psychiatr|psycholog|institutionaliz|panic|anxiety|ptsd|trauma|depress|hallucinat|eating disorder|anorex|bulim|dissociat|paranoia|amnesia|lonely|isolation|existential|drug|overdose|alcohol|drunk|smok|cigarett|addict|gambl|relaps|needle|syring|vomit|throw up|nausea|seizure|epilep|surgery|medical|doctor|hospital|childbirth|birth|pregnant|pregnancy|disease|illness|dementia|alzheimer|chronic pain|suizid|selbstverletzung|selbstmord|ritzen|psychisch|psychiatrie|panik|angststörung|ptbs|halluzination|essstörung|dissoziation|einsamkeit|drogen|überdosis|alkohol|rauchen|sucht|abhängigkeit|glücksspiel|nadel|spritze|erbrechen|krampfanfall|operation|chirurg|krankenhaus|geburt|schwanger|krankheit|epidemie|demenz|schmerzen|medizin)\b/i
    },
    {
        parent: 'Diskriminierung, Mobbing & Konflikte',
        keys: [
            // Diskriminierung & Mobbing
            'bullying', 'someone is bullied', 'there is bullying', 'cyberbullying', 'homophobia',
            'there is homophobia', 'transphobia', 'there is transphobia', 'homophobia transphobia',
            'someone is outed', 'someone is misgendered', 'someone is deadnamed', 'conversion therapy',
            'racism', 'there is racism', 'there are racial slurs', 'racial slurs', 'antisemitism',
            'there is antisemitism', 'sexism', 'there is sexism', 'misogyny', 'there is misogyny',
            'there is hate speech', 'hate speech', 'xenophobia', 'there is a ableism', 'ableism',
            'there is ableist language', 'the r word is used', 'body shaming', 'there is body shaming',
            'fat jokes', 'there are fat jokes', 'someone is fat shamed', 'religious trauma',
            'there is religious trauma', 'religious persecution',
            // Familien- & Beziehungskonflikte
            'someone is cheated on', 'cheating', 'infidelity', 'there is a divorce', 'divorce',
            'a parent abandons a child', 'someone is abandoned', 'someone is homeless', 'homelessness',
            'there is poverty', 'poverty', 'someone is betrayed', 'there is infertility',
            'there is foster care', 'someone is adopted'
        ],
        pattern: /\b(bully|cyberbull|homophob|transphob|outed|misgender|deadnam|conversion therapy|racis|racial|slur|antisemit|sexis|misogyn|hate speech|xenophob|ableis|r word|body sham|fat joke|religious trauma|religious persecut|cheat|infidel|affair|divorce|abandon|homeless|poverty|poor|betray|infertilit|foster care|adopt|mobbing|rassism|hassrede|diskriminier|fremdenfeind|behindertenfeind|frauenfeind|ableism|körpergewicht|religiös|untreue|fremdgehen|scheidung|obdachlos|armut|verrat|unfruchtbar|pflegefamilie|adoption|verlassenwerden)\b/i
    },
    {
        parent: 'Krieg, Katastrophen & Unfälle',
        keys: [
            'there is a bombing', 'terrorism', 'there is a terrorist attack', 'there is war', 'war',
            'genocide', 'there is genocide', 'the holocaust', 'there is a car crash', 'car crash',
            'a plane crashes', 'there is a plane crash', 'plane crash', 'a house fire', 'there is a fire',
            'fire', 'a fire', 'there is a natural disaster', 'an earthquake', 'apocalypse', 'the world ends',
            'there is a pandemic', 'a pandemic'
        ],
        pattern: /\b(bomb|explod|explos|terror|war|battle|military|soldier|genocid|holocaust|car crash|plane crash|train crash|crash|accident|wreck|house fire|fire|wildfire|natural disaster|disaster|earthquake|tsunami|flood|hurricane|tornado|apocalypse|end of the world|pandemic|plague|outbreak|krieg|terror|anschlag|bombe|völkermord|unfall|absturz|brand|feuer|katastrophe|erdbeben|überschwemmung|apokalypse|weltuntergang|pandemie|seuche)\b/i
    },
    {
        parent: 'Horror, Sinne, Sexualität & Emotionen',
        keys: [
            // Sinne & Schreckmomente
            'flashing lights', 'there are flashing lights', 'flashing lights or images',
            'jumpscares', 'there are jump scares', 'there are jumpscares', 'jump scares',
            'claustrophobia', 'claustrophobic scenes', 'there are claustrophobic scenes',
            'someone is trapped', 'heights', 'there are heights', 'a fear of heights',
            'there is shaky cam', 'shaky cam', 'there is screaming', 'screaming',
            'loud noises', 'there are loud noises', 'deep water', 'there is deep water',
            'there are thunderstorms', 'darkness',
            // Phobien & Horror-Motive
            'there are spiders', 'spiders', 'there are snakes', 'snakes', 'there are bugs', 'insects',
            'there are rats', 'there are sharks', 'sharks', 'there are clowns', 'clowns',
            'there are ghosts', 'ghosts', 'there are zombies', 'zombies', 'there are dolls',
            'creepy dolls', 'there are demons', 'someone is possessed', 'possession',
            'there is an exorcism', 'exorcism', 'a cult', 'cults', 'a haunting',
            // Sexuelle Inhalte & Nacktheit
            'there is nudity', 'nudity', 'there are sex scenes', 'sex scenes', 'a sex scene', 'sex scene', 'sexual content',
            // Emotionale Handlung & Sprache
            'there is a sad ending', 'sad ending', 'there is an unhappy ending', 'someone cries',
            'there is a cliffhanger', 'there is profanity', 'swearing', 'there is excessive swearing',
            'strong language', 'someone is ghosted', 'there is a time loop'
        ],
        pattern: /\b(flashing|strobe|jumpscare|jump scare|claustrophob|trapped|heights|shaky cam|scream|loud noise|deep water|ocean|thunderstorm|darkness|spider|snake|bug|insect|rat|shark|clown|ghost|zombie|vampire|monster|doll|demon|possess|exorcis|cult|haunt|witch|horror|scary|creepy|nudity|nude|sex scene|sexual content|erotic|sad ending|unhappy ending|cries|crying|cry|cliffhanger|profanity|swearing|swear|curse|strong language|ghosted|time loop|flackernd|schreckmoment|klaustrophob|höhenangst|wackelkamera|schreien|laute geräusche|tiefes wasser|gewitter|dunkelheit|spinnen|schlangen|insekten|ratten|haie|geister|puppen|dämon|besessen|exorzismus|sekte|spuk|nacktheit|sexszen|sexuelle inhalte|trauriges ende|weinen|vulgäre sprache|starke sprache|zeitschleife|kontaktabbruch)\b/i
    }
];

const DTDD_KEY_TO_PARENT = (() => {
    const map = {};
    for (const rule of DTDD_PARENT_RULES) {
        for (const k of rule.keys) map[k] = rule.parent;
    }
    return map;
})();

const DTDD_PARENT_TRANSLATIONS_EN = Object.freeze({
    'Gewalt, Missbrauch & Kriminalität': 'Violence, Abuse & Crime',
    'Blut, Tod & Tierleid': 'Blood, Death & Animal Harm',
    'Psychische Gesundheit, Sucht & Medizin': 'Mental Health, Addiction & Medical',
    'Diskriminierung, Mobbing & Konflikte': 'Discrimination, Bullying & Conflict',
    'Krieg, Katastrophen & Unfälle': 'War, Disasters & Accidents',
    'Horror, Sinne, Sexualität & Emotionen': 'Horror, Sensory, Sexual Content & Emotion'
});

const DTDD_PARENT_TRANSLATIONS_DE = Object.freeze(
    Object.fromEntries(Object.entries(DTDD_PARENT_TRANSLATIONS_EN).map(([de, en]) => [en, de]))
);

// Migration der bisherigen 17 Kategorien (de-CH & en) auf die 6 Hauptkategorien
const DTDD_LEGACY_PARENT_MAP = Object.freeze({
    'Tierleid': 'Blut, Tod & Tierleid',
    'Animal Harm': 'Blut, Tod & Tierleid',
    'Blut, Gore & Körperhorror': 'Blut, Tod & Tierleid',
    'Blood, Gore & Body Horror': 'Blut, Tod & Tierleid',
    'Tod & Verlust': 'Blut, Tod & Tierleid',
    'Death & Loss': 'Blut, Tod & Tierleid',
    'Suizid & Selbstverletzung': 'Psychische Gesundheit, Sucht & Medizin',
    'Suicide & Self-Harm': 'Psychische Gesundheit, Sucht & Medizin',
    'Medizin & Körper': 'Psychische Gesundheit, Sucht & Medizin',
    'Medical & Body': 'Psychische Gesundheit, Sucht & Medizin',
    'Psychische Gesundheit': 'Psychische Gesundheit, Sucht & Medizin',
    'Mental Health': 'Psychische Gesundheit, Sucht & Medizin',
    'Sucht & Substanzen': 'Psychische Gesundheit, Sucht & Medizin',
    'Addiction & Substances': 'Psychische Gesundheit, Sucht & Medizin',
    'Sexuelle Gewalt': 'Gewalt, Missbrauch & Kriminalität',
    'Sexual Violence': 'Gewalt, Missbrauch & Kriminalität',
    'Häusliche Gewalt & Missbrauch': 'Gewalt, Missbrauch & Kriminalität',
    'Domestic Violence & Abuse': 'Gewalt, Missbrauch & Kriminalität',
    'Körperliche Gewalt & Waffen': 'Gewalt, Missbrauch & Kriminalität',
    'Physical Violence & Weapons': 'Gewalt, Missbrauch & Kriminalität',
    'Krieg, Katastrophen & Unfälle': 'Krieg, Katastrophen & Unfälle',
    'War, Disasters & Accidents': 'Krieg, Katastrophen & Unfälle',
    'Diskriminierung & Mobbing': 'Diskriminierung, Mobbing & Konflikte',
    'Discrimination & Bullying': 'Diskriminierung, Mobbing & Konflikte',
    'Familien- & Beziehungskonflikte': 'Diskriminierung, Mobbing & Konflikte',
    'Family & Relationship Conflict': 'Diskriminierung, Mobbing & Konflikte',
    'Sinne & Schreckmomente': 'Horror, Sinne, Sexualität & Emotionen',
    'Sensory & Jump Scares': 'Horror, Sinne, Sexualität & Emotionen',
    'Phobien & Horror-Motive': 'Horror, Sinne, Sexualität & Emotionen',
    'Phobias & Horror Motifs': 'Horror, Sinne, Sexualität & Emotionen',
    'Sexuelle Inhalte & Nacktheit': 'Horror, Sinne, Sexualität & Emotionen',
    'Sexual Content & Nudity': 'Horror, Sinne, Sexualität & Emotionen',
    'Emotionale Handlung & Sprache': 'Horror, Sinne, Sexualität & Emotionen',
    'Emotional Plot & Language': 'Horror, Sinne, Sexualität & Emotionen'
});

function canonicalizeTriggerParentDe(label) {
    const clean = toSwissGerman(String(label || '').trim());
    if (!clean) return '';
    if (DTDD_PARENT_TRANSLATIONS_EN[clean]) return clean;
    if (DTDD_PARENT_TRANSLATIONS_DE[clean]) return DTDD_PARENT_TRANSLATIONS_DE[clean];
    if (DTDD_LEGACY_PARENT_MAP[clean]) return DTDD_LEGACY_PARENT_MAP[clean];
    return '';
}

function localizeTriggerParent(parentLabel, langOverride) {
    const lang = langOverride || (typeof getAppLanguage === 'function' ? getAppLanguage() : 'de-CH');
    const canonicalDe = canonicalizeTriggerParentDe(parentLabel);
    if (!canonicalDe) return '';
    if (lang === 'en') {
        return DTDD_PARENT_TRANSLATIONS_EN[canonicalDe] || canonicalDe;
    }
    return canonicalDe;
}

function getEnglishTriggerLabel(t) {
    const raw = String(t?.enShort || t?.enName || t?.enQuestion || '').replace(/\?+$/, '').replace(/\s+/g, ' ').trim();
    if (!raw) return '';
    return raw.charAt(0).toUpperCase() + raw.slice(1);
}

function resolveTriggerParentLabel(t, deLabel) {
    const candidates = [t?.enShort, t?.enName, t?.enQuestion, t?.deName, deLabel].filter(Boolean);
    for (const c of candidates) {
        const key = normalizeDtddTopicKey(c);
        const stripped = key.replace(/^(does|do|is|are|was|were|will)\s+/, '').replace(/^(there is|there are)\s+/, '');
        if (DTDD_KEY_TO_PARENT[key]) return DTDD_KEY_TO_PARENT[key];
        if (DTDD_KEY_TO_PARENT[stripped]) return DTDD_KEY_TO_PARENT[stripped];
    }
    const combined = `${candidates.join(' ')} ${deLabel || ''}`;
    for (const rule of DTDD_PARENT_RULES) {
        if (rule.pattern.test(combined)) return rule.parent;
    }
    const fromStored = canonicalizeTriggerParentDe(t?.parentCategory || '');
    if (fromStored) return fromStored;
    return '';
}

// ===== localStorage-Uebersetzungscache (de-CH) =====
function loadTranslationCache() {
    try {
        const raw = JSON.parse(localStorage.getItem(STORAGE_KEY_TRANSLATIONS) || '{}');
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
        return raw;
    } catch (e) {
        return {};
    }
}

function saveTranslationCache(cache) {
    try {
        localStorage.setItem(STORAGE_KEY_TRANSLATIONS, JSON.stringify(cache));
        updateTranslationCacheStatus();
    } catch (e) {
        console.warn('Konnte Uebersetzungscache nicht speichern:', e);
    }
}

function getCachedTranslation(key) {
    if (!key) return null;
    const cache = loadTranslationCache();
    const entry = cache[key];
    if (!entry) return null;
    const de = typeof entry === 'string' ? entry : entry.de;
    return de ? toSwissGerman(de) : null;
}

function setCachedTranslations(entries) {
    if (!entries || !entries.length) return;
    const cache = loadTranslationCache();
    const now = new Date().toISOString();
    for (const item of entries) {
        const key = normalizeDtddTopicKey(item.key || item.en);
        const de = toSwissGerman(String(item.de || '').trim());
        if (!key || !de) continue;
        cache[key] = { en: String(item.en || item.key || '').trim(), de, updatedAt: now };
    }
    saveTranslationCache(cache);
}

function updateTranslationCacheStatus() {
    const el = document.getElementById('translation-cache-status');
    if (!el) return;
    const count = Object.keys(loadTranslationCache()).length;
    el.textContent = typeof t === 'function'
        ? t('trans_cache_status', 'Gespeicherte de-CH Übersetzungen im Browser-Cache: {count}', { count })
        : `Gespeicherte de-CH Übersetzungen im Browser-Cache: ${count}`;
}

function exportTranslationCache() {
    const cache = loadTranslationCache();
    const count = Object.keys(cache).length;
    if (count === 0) {
        showToast('Keine zwischengespeicherten Übersetzungen vorhanden.');
        return;
    }
    const payload = {
        version: 1,
        locale: 'de-CH',
        exportedAt: new Date().toISOString(),
        translations: cache
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `filmsammlung_uebersetzungen_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`${count} de-CH Übersetzungen exportiert.`);
}

async function importTranslationCache(event) {
    const fileInput = event.target;
    if (!fileInput.files || fileInput.files.length === 0) return;
    try {
        const text = await fileInput.files[0].text();
        const parsed = JSON.parse(text);
        const source = (parsed && typeof parsed === 'object' && parsed.translations && typeof parsed.translations === 'object')
            ? parsed.translations
            : parsed;
        if (!source || typeof source !== 'object' || Array.isArray(source)) {
            throw new Error('Ungültiges Übersetzungs-Dateiformat.');
        }
        const entries = [];
        for (const [rawKey, val] of Object.entries(source)) {
            const en = typeof val === 'object' && val !== null ? (val.en || rawKey) : rawKey;
            const de = typeof val === 'object' && val !== null ? val.de : val;
            if (typeof de === 'string' && de.trim()) {
                entries.push({ key: rawKey, en, de: toSwissGerman(de.trim()) });
            }
        }
        setCachedTranslations(entries);
        // Bestehende Film-Trigger mit neu importierten de-CH Uebersetzungen auffrischen
        if (Array.isArray(movies) && movies.length) {
            for (const m of movies) {
                for (const t of m.dtddTriggers || []) {
                    const disp = getTriggerDisplay(t);
                    t.deName = disp.de;
                    t.translated = disp.translated;
                    t.parentCategory = disp.parent;
                }
            }
            saveMovies(movies);
            if (typeof applyFilters === 'function') applyFilters();
        }
        showToast(`${entries.length} de-CH Übersetzungen importiert.`);
    } catch (e) {
        showToast(`Import-Fehler: ${e.message}`);
    } finally {
        fileInput.value = '';
    }
}

function clearTranslationCache() {
    const count = Object.keys(loadTranslationCache()).length;
    if (count === 0) {
        showToast('Übersetzungscache ist bereits leer.');
        return;
    }
    if (!confirm(`Alle ${count} zwischengespeicherten de-CH Übersetzungen löschen?`)) return;
    try { localStorage.removeItem(STORAGE_KEY_TRANSLATIONS); } catch (e) {}
    updateTranslationCacheStatus();
    showToast('Übersetzungscache geleert.');
}

// DoesTheDogDie-Thema -> de-CH (gibt { de, translated } zurueck)
function normalizeDtddTopicKey(text) {
    return String(text || '')
        .toLowerCase()
        .replace(/[’']/g, '')
        .replace(/ß/g, 'ss')
        .replace(/[^a-z0-9äöü]+/g, ' ')
        .trim();
}

function translateDtddTopic(...candidates) {
    for (const c of candidates) {
        const key = normalizeDtddTopicKey(c);
        if (key && DTDD_TOPIC_TRANSLATIONS_DE[key]) {
            return { de: toSwissGerman(DTDD_TOPIC_TRANSLATIONS_DE[key]), translated: true };
        }
        const cached = getCachedTranslation(key);
        if (cached) {
            return { de: cached, translated: true };
        }
        // Variante ohne einleitendes "does/is/are ... ?" bzw. "there is/are"
        const stripped = key.replace(/^(does|do|is|are|was|were|will)\s+/, '').replace(/^(there is|there are)\s+/, '');
        if (stripped && DTDD_TOPIC_TRANSLATIONS_DE[stripped]) {
            return { de: toSwissGerman(DTDD_TOPIC_TRANSLATIONS_DE[stripped]), translated: true };
        }
        const cachedStripped = getCachedTranslation(stripped);
        if (cachedStripped) {
            return { de: cachedStripped, translated: true };
        }
    }
    // Unbekanntes Thema: Wortlaut bereinigen, aber nichts verstecken
    const raw = String(candidates.find(c => c) || '').replace(/\?+$/, '').replace(/\s+/g, ' ').trim();
    const cleaned = raw ? toSwissGerman(raw.charAt(0).toUpperCase() + raw.slice(1)) : 'Unbekannter Trigger';
    return { de: cleaned, translated: false };
}

// Anzeige-Label eines Triggers: folgt der App-Sprache (de-CH oder en) inkl. konsolidierter Eltern-Kategorie
function getTriggerDisplay(t) {
    if (!t || typeof t !== 'object') {
        return { de: '', deLabel: '', en: '', parent: '', parentDe: '', translated: false };
    }
    const lang = typeof getAppLanguage === 'function' ? getAppLanguage() : 'de-CH';
    const hit = translateDtddTopic(t.enShort, t.enName, t.enQuestion);
    const deLabel = hit.translated
        ? hit.de
        : toSwissGerman(t.deName || hit.de);
    const enLabel = getEnglishTriggerLabel(t);
    const translatedDe = hit.translated || t.translated === true;
    const parentDe = resolveTriggerParentLabel(t, deLabel);

    if (lang === 'en') {
        const label = enLabel || deLabel;
        const parent = parentDe ? (DTDD_PARENT_TRANSLATIONS_EN[parentDe] || localizeTriggerParent(parentDe, 'en')) : '';
        return {
            de: label,
            deLabel,
            en: label,
            parent,
            parentDe,
            translated: !!enLabel || translatedDe
        };
    }

    return {
        de: deLabel,
        deLabel,
        en: enLabel,
        parent: parentDe,
        parentDe,
        translated: translatedDe
    };
}

// Default custom sorting categories for physical disc organization (shelf bins)
const DEFAULT_SHELF_CATEGORIES = [
    'Fantasy',
    'Thriller',
    'Hero',
    'Drama',
    'Sci-Fi',
    'Action',
    'Adventure',
    'Comedy',
    'Utopia/Distopia',
    'Romance',
    'Anime',
    'Krimi',
    'Biographie',
    'Western',
    'Kinder',
    'RomCom'
];

// Standard-Einstellungen
const DEFAULT_SETTINGS = {
    dtddRequestsPerMinute: 10,
    dtddRequestsPerMonth: 1000,
    theme: 'auto',
    defaultSort: 'title-asc',
    defaultGroupBy: '',
    unknownFskPosition: 'end',
    sortLocale: 'de',
    autoSortOnAdd: true,
    duplicateAction: 'skip',
    importColumnIndex: 0,
    skipHeaderRow: false,
    autoRefetchMissing: false,
    exportScope: 'all',
    exportSortBy: 'title-asc',
    requestDelayMs: 300,
    metadataSource: 'auto',
    shelfCategories: DEFAULT_SHELF_CATEGORIES,
    exportColumns: DEFAULT_EXPORT_COLUMNS,
    exportFormat: 'xlsx',
    exportGroupBy: '',
    exportIncludePosters: true,
    exportIncludeTmdbQr: false,
    showTrailersInDetails: true,
    barcodeScannerEnabled: true,
    barcodeConsecutiveScan: false,
    onboardingTutorialDone: false
};

let settings = { ...DEFAULT_SETTINGS };

function loadSettings() {
    try {
        const stored = localStorage.getItem(STORAGE_KEY_SETTINGS);
        if (stored) {
            const parsed = JSON.parse(stored);
            settings = { ...DEFAULT_SETTINGS, ...parsed };
        }
    } catch (e) {
        console.warn('Konnte Einstellungen nicht laden:', e);
    }
}

function saveSettings() {
    try {
        localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settings));
    } catch (e) {
        console.warn('Konnte Einstellungen nicht speichern:', e);
    }
}

function saveSetting(key, value) {
    settings[key] = value;
    saveSettings();

    switch (key) {
        case 'theme':
            applyTheme(value);
            break;
        case 'defaultSort':
            currentSort = parseSortValue(value);
            applyFilters();
            break;
        case 'sortLocale':
            applyFilters();
            break;
        case 'showTrailersInDetails':
            if (typeof stopMovieTrailerPlayback === 'function') stopMovieTrailerPlayback();
            if (typeof refreshOpenMovieDescriptionDialog === 'function') refreshOpenMovieDescriptionDialog();
            break;
        case 'barcodeScannerEnabled':
            if (typeof applyBarcodeScannerSettingUI === 'function') applyBarcodeScannerSettingUI();
            if (typeof applyRolePermissionsUI === 'function') applyRolePermissionsUI();
            break;
        case 'barcodeConsecutiveScan':
            if (typeof syncConsecutiveScanSettingUI === 'function') syncConsecutiveScanSettingUI(!!value);
            break;
    }

    const msg = typeof t === 'function'
        ? t('toast_setting_saved', `Einstellung gespeichert: ${key}`, { key })
        : `Einstellung gespeichert: ${key}`;
    showToast(msg);
}

function loadSettingsToUI() {
    try {
        const langSelect = document.getElementById('language-select');
        if (langSelect && typeof getAppLanguage === 'function') {
            langSelect.value = getAppLanguage();
        }

        const themeSelect = document.getElementById('theme-select');
        if (themeSelect) themeSelect.value = settings.theme;

        const sortSelect = document.getElementById('default-sort-select');
        if (sortSelect) sortSelect.value = settings.defaultSort;

        const groupSelect = document.getElementById('default-group-select');
        if (groupSelect) groupSelect.value = settings.defaultGroupBy;

        const fskPosSelect = document.getElementById('unknown-fsk-select');
        if (fskPosSelect) fskPosSelect.value = settings.unknownFskPosition;

        const localeSelect = document.getElementById('sort-locale-select');
        if (localeSelect) localeSelect.value = settings.sortLocale;

        const autoSortCheck = document.getElementById('auto-sort-check');
        if (autoSortCheck) autoSortCheck.checked = settings.autoSortOnAdd;

        const skipHeaderCheck = document.getElementById('skip-header-check');
        if (skipHeaderCheck) skipHeaderCheck.checked = settings.skipHeaderRow;

        const importColSelect = document.getElementById('import-column-select');
        if (importColSelect) importColSelect.value = settings.importColumnIndex;

        const exportScopeSelect = document.getElementById('export-scope-select');
        if (exportScopeSelect) exportScopeSelect.value = settings.exportScope;

        const metaSourceSelect = document.getElementById('metadata-source-select');
        if (metaSourceSelect) metaSourceSelect.value = settings.metadataSource;

        const delaySelect = document.getElementById('request-delay-select');
        if (delaySelect) delaySelect.value = settings.requestDelayMs;

        const autoRefetchCheck = document.getElementById('auto-refetch-check');
        if (autoRefetchCheck) autoRefetchCheck.checked = settings.autoRefetchMissing;

        const exportSortSelect = document.getElementById('export-sort-select');
        if (exportSortSelect) exportSortSelect.value = settings.exportSortBy;

        const duplicateActionSelect = document.getElementById('duplicate-action-select');
        if (duplicateActionSelect) duplicateActionSelect.value = settings.duplicateAction;

        const showTrailersCheck = document.getElementById('show-trailers-check');
        if (showTrailersCheck) showTrailersCheck.checked = settings.showTrailersInDetails !== false;

        const barcodeEnabledCheck = document.getElementById('barcode-scanner-enabled-check');
        if (barcodeEnabledCheck) barcodeEnabledCheck.checked = settings.barcodeScannerEnabled !== false;

        const barcodeConsecCheck = document.getElementById('barcode-consecutive-scan-check');
        if (barcodeConsecCheck) {
            barcodeConsecCheck.checked = settings.barcodeConsecutiveScan === true;
            barcodeConsecCheck.disabled = settings.barcodeScannerEnabled === false;
        }

        if (typeof applyBarcodeScannerSettingUI === 'function') applyBarcodeScannerSettingUI();

        updateTranslationCacheStatus();
    } catch (e) {
        console.warn('Konnte Einstellungen nicht in UI laden:', e);
    }
}

function parseSortValue(sortStr) {
    const parts = sortStr.split('-');
    return { key: parts[0], dir: parts[1] === 'desc' ? -1 : 1 };
}

function loadDtddKey() {
    try {
        // Alte, im Browser gespeicherte Schluessel und Drittanbieter-Proxys konsequent entfernen
        localStorage.removeItem('filmsammlung_tmdb_key');
        localStorage.removeItem('filmsammlung_dtdd_key');
        localStorage.removeItem('filmsammlung_dtdd_proxy');
        const minInput = document.getElementById('dtdd-limit-minute');
        if (minInput) minInput.value = settings.dtddRequestsPerMinute;
        const monthInput = document.getElementById('dtdd-limit-month');
        if (monthInput) monthInput.value = settings.dtddRequestsPerMonth;
    } catch (e) {}
    applyTerminalVisibility();
    updateDtddUsageStatus();
    updateTranslationCacheStatus();
}

function saveDtddLimits() {
    const perMin = document.getElementById('dtdd-limit-minute');
    const perMonth = document.getElementById('dtdd-limit-month');
    if (perMin) saveSetting('dtddRequestsPerMinute', Math.max(1, Math.min(60, parseInt(perMin.value, 10) || 10)));
    if (perMonth) saveSetting('dtddRequestsPerMonth', Math.max(1, parseInt(perMonth.value, 10) || 1000));
    updateDtddUsageStatus();
}

// ===== Request/Response-Terminal =====
let terminalAction = null;
const terminalLines = [];

function isTerminalEnabled() {
    try { return localStorage.getItem(STORAGE_KEY_TERMINAL) === '1'; } catch (e) { return false; }
}

function setTerminalEnabled(on) {
    try { localStorage.setItem(STORAGE_KEY_TERMINAL, on ? '1' : '0'); } catch (e) {}
    applyTerminalVisibility();
}

function applyTerminalVisibility() {
    const panel = document.getElementById('terminal-panel');
    if (panel) panel.style.display = isTerminalEnabled() ? '' : 'none';
    const check = document.getElementById('terminal-enabled-check');
    if (check) check.checked = isTerminalEnabled();
}

// Sensible Parameter und Schluessel vor jeder Protokollierung entfernen
function redactUrl(url) {
    return String(url || '')
        .replace(/([?&](api_key|apikey|x-api-key|x-dtdd-key|token|access_token|auth|authorization|key|secret|password)=)[^&]*/gi, '$1***')
        .replace(/(api_key%3D|apikey%3D|x-api-key%3D|token%3D|key%3D|secret%3D)[^&%]*/gi, '$1***');
}

function redactSensitiveText(text) {
    return String(text || '')
        .replace(/(["']?(?:api[_-]?key|x-api-key|token|secret|authorization|password|passphrase|recoveryCode|inviteCode)["']?\s*[:=]\s*["']?)[^"',\s}]+/gi, '$1***')
        .replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, '$1***');
}

function terminalLog(text) {
    terminalLines.push(text);
    if (terminalLines.length > 1000) terminalLines.shift();
    const el = document.getElementById('terminal-log');
    if (el) {
        el.textContent = terminalLines.join('\n');
        el.scrollTop = el.scrollHeight;
    }
}

function clearTerminal() {
    terminalLines.length = 0;
    const el = document.getElementById('terminal-log');
    if (el) el.textContent = '';
}

async function copyTerminal() {
    try {
        await navigator.clipboard.writeText(terminalLines.join('\n'));
        showToast('Terminal-Log kopiert');
    } catch (e) {
        showToast('Kopieren fehlgeschlagen');
    }
}

async function runTerminalAction(name, fn) {
    terminalAction = name;
    const logging = isTerminalEnabled();
    if (logging) terminalLog(`━━ ${name} gestartet (${new Date().toLocaleString('de-CH')})`);
    try {
        return await fn();
    } finally {
        if (logging) terminalLog(`━━ ${name} beendet`);
        terminalAction = null;
    }
}

// fetch: protokolliert alle drei Cloudflare Workers (TMDB, DoesTheDogDie, Translation) und liest Rate-Limit-Header
const nativeFetch = window.fetch.bind(window);
window.fetch = async function (input, init) {
    const rawUrl = typeof input === 'string' ? input : (input.url || String(input));
    const isTmdb = rawUrl.startsWith(TMDB_WORKER_ORIGIN);
    const isDtdd = rawUrl.startsWith(DTDD_WORKER_ORIGIN);
    const isTranslate = rawUrl.startsWith(TRANSLATE_WORKER_ORIGIN);
    const isSync = rawUrl.startsWith(SYNC_WORKER_ORIGIN);
    const isWorker = isTmdb || isDtdd || isTranslate || isSync;
    const logging = !!terminalAction && isTerminalEnabled();
    if (!logging && !isWorker) return nativeFetch(input, init);

    const method = ((init && init.method) || (input && input.method) || 'GET').toUpperCase();
    const url = redactUrl(rawUrl);
    const started = performance.now();
    const prefix = `[${new Date().toLocaleTimeString('de-CH')}] ${terminalAction || '–'} | ${method} ${url}`;
    try {
        const res = await nativeFetch(input, init);
        if (isWorker && !isSync) {
            const label = isDtdd ? 'DoesTheDogDie' : (isTranslate ? 'Übersetzung' : 'TMDB');
            recordRateHeaders(label, res);
        }
        if (logging) {
            let summary = '';
            try {
                summary = redactSensitiveText((await res.clone().text()).replace(/\s+/g, ' ').slice(0, 300));
            } catch (e) {}
            const ms = Math.round(performance.now() - started);
            terminalLog(`${prefix}\n    → HTTP ${res.status} (${ms} ms) ${summary}`);
        }
        return res;
    } catch (e) {
        if (logging) terminalLog(`${prefix}\n    → FEHLER: ${redactSensitiveText(e.message)}`);
        throw e;
    }
}

function getShelfCategories() {
    return settings.shelfCategories || DEFAULT_SHELF_CATEGORIES;
}

function setShelfCategories(categories) {
    settings.shelfCategories = categories;
    saveSettings();
}

function loadMovies() {
    try {
        const stored = localStorage.getItem(STORAGE_KEY_MOVIES);
        if (stored) {
            const movies = JSON.parse(stored);
            movies.forEach(m => {
                if (!m || typeof m !== 'object') return;
                if (m.status === 'loading') m.status = 'pending';
                m.mediaType = normalizeMediaType(m.mediaType);
                if (m.posterUrl) m.posterUrl = sanitizeExternalUrl(m.posterUrl);
                if (m.externalUrl) m.externalUrl = sanitizeExternalUrl(m.externalUrl);
            });
            return movies;
        }
    } catch (e) {
        console.warn('Konnte Filme nicht laden:', e);
    }
    return [];
}

function saveMovies(movies) {
    try {
        localStorage.setItem(STORAGE_KEY_MOVIES, JSON.stringify(movies));
    } catch (e) {
        console.warn('Konnte Filme nicht speichern:', e);
    }
    try {
        if (window.AndroidWidgetBridge && typeof window.AndroidWidgetBridge.syncMoviesSnapshot === 'function') {
            const snapshot = (Array.isArray(movies) ? movies : []).slice(0, 500).map(m => ({
                title: m && m.title ? String(m.title) : '',
                year: m && m.year ? Number(m.year) || 0 : 0,
                fsk: m && m.fsk != null ? String(m.fsk) : '',
                genre: m && Array.isArray(m.genres) && m.genres.length > 0 ? String(m.genres[0]) : '',
                shelf: m && m.shelfCategory ? String(m.shelfCategory) : ''
            })).filter(x => x.title);
            window.AndroidWidgetBridge.syncMoviesSnapshot(JSON.stringify(snapshot));
        }
    } catch (e) {
        // Widget sync is optional and must never block saving movies.
    }
}

let toastTimeout;
function showToast(message, options = {}) {
    const toast = document.getElementById('toast');
    if (!toast) return;

    const opts = (options && typeof options === 'object') ? options : {};
    const actionLabel = opts.label || opts.actionLabel || '';
    const onAction = typeof opts.onClick === 'function'
        ? opts.onClick
        : (typeof opts.onAction === 'function' ? opts.onAction : null);
    const defaultDuration = actionLabel && onAction ? 5000 : 3000;
    const durationMs = Math.max(1000, parseInt(opts.durationMs, 10) || defaultDuration);

    toast.innerHTML = '';
    const textSpan = document.createElement('span');
    textSpan.className = 'toast-message';
    textSpan.textContent = toSwissGerman(message);
    toast.appendChild(textSpan);

    if (actionLabel && onAction) {
        const actionBtn = document.createElement('button');
        actionBtn.type = 'button';
        actionBtn.className = 'toast-action-btn';
        actionBtn.textContent = toSwissGerman(actionLabel);
        actionBtn.onclick = () => {
            clearTimeout(toastTimeout);
            actionBtn.disabled = true;
            toast.classList.remove('show');
            onAction();
        };
        toast.appendChild(actionBtn);
    }

    toast.classList.add('show');

    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
        toast.classList.remove('show');
    }, durationMs);
}

function applyTheme(theme) {
    const root = document.documentElement;

    if (theme === 'light') {
        root.style.colorScheme = 'light';
        root.classList.remove('dark-mode');
    } else if (theme === 'dark') {
        root.style.colorScheme = 'dark';
        root.classList.add('dark-mode');
    } else {
        root.style.colorScheme = '';
        root.classList.remove('dark-mode');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    loadSettings();
    loadDtddKey();
    applyTheme(settings.theme);
    currentSort = parseSortValue(settings.defaultSort);
});

function toggleSettings() {
    const content = document.getElementById('settings-content');
    const icon = document.getElementById('settings-toggle-icon');

    if (content.style.display === 'none') {
        content.style.display = 'block';
        icon.textContent = '▲';
        loadSettingsToUI();
    } else {
        content.style.display = 'none';
        icon.textContent = '▼';
    }
}

// ===== Automatische Geraete- & Groessenerkennung (phone / tablet / desktop) =====
function updateDeviceLayout() {
    const w = window.innerWidth || document.documentElement.clientWidth || 360;
    const h = window.innerHeight || document.documentElement.clientHeight || 640;
    const isCoarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;

    let device = 'desktop';
    if (w < 640) {
        device = 'phone';
    } else if (w < 1024 || (isCoarse && w < 1200)) {
        device = 'tablet';
    }

    const root = document.documentElement;
    root.dataset.device = device;
    root.dataset.orientation = w >= h ? 'landscape' : 'portrait';
}

updateDeviceLayout();
window.addEventListener('resize', updateDeviceLayout, { passive: true });
window.addEventListener('orientationchange', () => setTimeout(updateDeviceLayout, 100), { passive: true });

// ===== Plattformuebergreifende Modal-Logik (.modal-overlay) =====
function initModalOverlays() {
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
        if (overlay.__modalInitialized) return;
        overlay.__modalInitialized = true;

        overlay.showModal = function() {
            overlay.classList.add('open');
            overlay.setAttribute('aria-hidden', 'false');
            overlay.scrollTop = 0;
            document.body.style.overflow = 'hidden';
            try {
                overlay.focus({ preventScroll: true });
            } catch (e) {
                try { overlay.focus(); } catch (_) {}
            }
        };

        overlay.close = function() {
            if (overlay.id === 'movie-description-dialog' && typeof stopMovieTrailerPlayback === 'function') {
                stopMovieTrailerPlayback();
            }
            if (overlay.id === 'web-scanner-dialog' && typeof stopWebCameraStream === 'function') {
                stopWebCameraStream();
            }
            overlay.classList.remove('open');
            overlay.setAttribute('aria-hidden', 'true');
            if (!document.querySelector('.modal-overlay.open')) {
                document.body.style.overflow = '';
            }
        };

        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) {
                overlay.close();
            }
        });
    });
}

window.initModalOverlays = initModalOverlays;
initModalOverlays();
document.addEventListener('DOMContentLoaded', initModalOverlays);
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        const openModals = document.querySelectorAll('.modal-overlay.open');
        const topModal = openModals[openModals.length - 1];
        if (topModal && typeof topModal.close === 'function') {
            topModal.close();
        }
    }
});

// ===== Offline-Bildcache & PWA (verwaltet in ./js/pwa.js) =====
document.addEventListener('error', e => {
    if (e.target instanceof HTMLImageElement) e.target.style.visibility = 'hidden';
}, true);
