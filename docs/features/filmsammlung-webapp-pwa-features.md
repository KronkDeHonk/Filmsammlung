# Filmsammlung WebApp & PWA (`/app/`)

Dokumentierter Funktionsumfang der Haupt-WebApp und installierbaren PWA unter `/app/` (`filmsammlung.html`, `manifest.webmanifest`, `sw.js`, `js/`, `css/`), direkt abgeleitet aus dem aktuellen Quellcode.

---

## 1. Scoped WebApp-PWA, Onboarding & Design (`/app/`)

- **Isolierter App-Scope (`manifest.webmanifest` & `sw.js`):**
  - Manifest mit `id: "/app/"`, `start_url: "/app/"`, `scope: "/app/"`, `display: "standalone"`, `orientation: "any"`, `theme_color: "#dc2626"`, `background_color: "#0f172a"`, `handle_links: "preferred"` sowie 4 App-Icons (`192x192`, `512x512`, `any` und `maskable`).
  - Service Worker `filmsammlung-app-v26` mit separatem Bild-Cache `filmsammlung-images-v2` (max. `600` gecachte Poster/Bilder per LRU-/FIFO-Trimming).
  - Pre-Cache aller Kernassets inklusive Offline-Bibliotheken (`xlsx.full.min.js`, `qrcode-svg.js`, `zxing-reader.js`, `zxing_reader.wasm` mit `958'792` Bytes, SHA-256 `98354cd653ca45dd875673c34ab4b0e995672f3eda758d6ab79a1ed8b77811f1`); 3-Wege-Spiegelung `root` -> `app/src/main/assets/` und `github-pages/app/`.
  - Schuetzt `/portal/`-Pfade und `sw.js` vor Abfangen; ueberspringt die Service-Worker-Registrierung innerhalb der nativen Android-WebView-Shell (`window.AndroidDownloadBridge`).
- **Zweisprachigkeit & Onboarding (`js/i18n.js`, `js/app.js`):**
  - Vollstaendige Oberflaeche auf Schweizer Hochdeutsch (`de-CH` mit `ss` ohne literales Eszett) und Englisch (`en`), beim Erststart ueber den Sprachwahl-Dialog einstellbar.
  - Interaktives 6-Schritte-**Spotlight-Tutorial** (`SPOTLIGHT_TUTORIAL_STEPS`) fuer neue Nutzer mit Hervorhebung der Bedienelemente.
- **PWA-Installations- & Update-Steuerung (`js/pwa.js`):** Banner fuer App-Installation (`beforeinstallprompt`), kontrollierte SW-Updates (`SKIP_WAITING`) und Offline-Anzeige.

---

## 2. Filmkatalog, Suche, Filter & Gruppenfunktionen (`filmsammlung.html`, `js/app.js`)

- **Eintragstypen & Metadaten:**
  - Medientypen: **Filme (`movie`)**, **TV-Serien (`tv`)** und **Sonstige (`other`)**.
  - **FSK-Freigaben:** `0`, `6`, `12`, `16`, `18`, `none` (Keine Altersbeschraenkung / geprueft) und `unknown` (Unbekannt), filterbar und als Farbbadge dargestellt.
  - **Bewertung & Katalogfelder:** TMDB-Bewertung (`voteAverage`), Erscheinungsjahr, Laufzeit, Regisseur, Genres, **Regal-Faecher (`shelfCategory`)**, persoenliche **Notiz / eigene Kategorie (`note`)**, externe URL (`externalUrl`) sowie Poster-URL (`posterUrl`).
- **Fehlertolerante Suche & Filterleiste:**
  - Fuzzy-Suche mit Levenshtein-Distanz, Umlaut-Normalisierung (`ä->ae`, `ö->oe`, `ü->ue`, `ss`-Normalisierung) und Token-Matching ueber Titel, Originaltitel, Alternativtitel, Genres, Regisseur, Regal-Fach, Notiz und Trigger-Warnungen.
  - Kombinierbare FSK-Filter-Chips, **Status-Filter** (`manual`, `missing_poster`, `tv`, `linked`, `fsk_unknown`, `no_triggers`, `triggers_missing`), Genre- und Regal-Fach-Filter sowie Trigger-Ausschlussfilter (Ausblenden bestimmter Warnungskategorien).
  - **Gruppierung & Sortierung:** Gruppierbar nach Regal-Fach, Genre, Jahr, FSK oder Medientyp; sortierbar nach Hinzufuegedatum, Titel, Jahr, TMDB-Bewertung oder FSK.
- **Fehlende Serienteile & Sammlungs-Tools:**
  - **Filmreihen-Check (`scanSeries()` / `addSeriesPart()`):** Erkennt mehrteilige TMDB-Filmreihen (`belongs_to_collection`) und schlaegt fehlende Fortsetzungen/Prequels zum direkten Hinzufuegen vor.
  - **Zufallsfilm-Picker (`#random-movie-dialog` / `pickRandomMovie()`):** Waehlt anhand der aktuell aktiven Filter einen zufaelligen Titel aus und stellt ihn mit Poster, Metadaten und Aktionen vor.
- **Mehrfachauswahl & Massenbearbeitung (`#bulk-action-bar`):**
  - Auswahl-Modus fuer beliebig viele Eintraege gleichzeitig.
  - Bulk-Aktionen: **Regal-Fach zuweisen** (inklusive Neuanlage eines benutzerdefinierten Regal-Fachs), **FSK-Wert setzen**, **Notiz anfuegen oder ersetzen (`append`/`replace`)**, **DTDD-Trigger gebuendelt neu laden (`bulkReloadTriggers()`)** und **Auswahl direkt drucken / als PDF exportieren (`openPrintForSelection()`)**.

---

## 3. TMDB-, Wikipedia-, Trailer- & Triggerwarnungs-Integration (`js/api.js`, `js/config.js`)

- **TMDB-Suche, URL-Import & Relink:**
  - Live-Suche gegen TMDB (Filme & Serien) ueber Cloudflare-Worker-Proxy (`TMDB_WORKER_ORIGIN = https://tmdb.luca-mathias.workers.dev`) inklusive FSK-Aufloesung (DE-Freigaben), Alternativtitel und Filmreihen-Daten.
  - Direkt-Hinzufuegen per TMDB-Link, manuelle Erstellung (`#manual-entry-dialog`) sowie nachtraegliche **TMDB-Neuverknuepfung (`relinkCurrentEditEntry()`)** im Bearbeitungsdialog.
- **Detail-Ansicht, Wikipedia-Fallback & Trailer (`#movie-description-dialog`):**
  - Zeigt lokalisierte Inhaltsangaben; fehlen Beschreibungen bei TMDB, greift ein **Wikidata SPARQL / DE-Wikipedia-Fallback**.
  - **Opt-in Trailer-Embed:** Laedt erst nach ausdruecklichem Klick datenschutzfreundliche YouTube-Embeds ueber `youtube-nocookie.com` (`buildMovieTrailerSectionHtml`).
- **DoesTheDogDie (DTDD) Inhaltswarnungen:**
  - Abruf bestaetigter Trigger (`yesVotes > noVotes`) ueber `DTDD_WORKER_ORIGIN = https://ddd-proxy.luca-mathias.workers.dev` (`cloudflare-ddd-proxy/ddd-proxy.js`).
  - Konsolidierung in **6 Hauptkategorien (`DTDD_MAIN_CATEGORIES`)** (inkl. automatischer Migration frueherer 17 Kategorien):
    1. `Gewalt, Missbrauch & Kriminalität`
    2. `Blut, Tod & Tierleid`
    3. `Psychische Gesundheit, Sucht & Medizin`
    4. `Diskriminierung, Mobbing & Konflikte`
    5. `Krieg, Katastrophen & Unfälle`
    6. `Horror, Sinne, Sexualität & Emotionen`
  - **Uebersetzung (`de-CH`):** Eingebautes Woerterbuch (`DTDD_TOPIC_TRANSLATIONS_DE`) plus Worker-Cache (`translate.luca-mathias.workers.dev`) fuer nicht gelistete Themen.
  - **Manuelle Nachbearbeitung & Status:** Checkliste im Bearbeitungsdialog (`edit-trigger-list`), eigene Trigger-Notiz, manuelle DTDD-URL-Ueberschreibung, `triggersChecked`-Flag und klare Status-Meldungen (`Keine bestaetigten Trigger`, `Nicht auf DTDD gefunden`, `DTDD-Limit erreicht`, `Fehler beim Abruf`, `Noch nicht abgerufen`).

---

## 4. Barcode- / EAN- / UPC-Scanner (`js/barcode-scan.js`)

- **4-stufige Scanner-Kaskade:**
  1. **Native Android Bridge (`window.AndroidBarcodeBridge`)** – nutzt Google Play Services Code Scanner bei Ausfuehrung in der Android-APK (ohne Kamera-Berechtigung).
  2. **Browser `BarcodeDetector`-API** fuer unterstuetzte Chromium-Systeme.
  3. **Offline WebAssembly ZXing (`js/vendor/zxing-reader.js` + `js/vendor/zxing_reader.wasm`, `958'792` Bytes)** als vollstaendig lokaler Fallback fuer Kamera-Streams.
  4. **Statischer Foto-/Bild-Upload & manuelle Eingabe** (inkl. Code-/Titelsuche direkt im Modal).
- **Kamera- & Komfort-Funktionen:**
  - Pruefung von `isSecureContext`, `getUserMedia`, `enumerateDevices` und `devicechange` inkl. Kamera-Umschalter.
  - **Serien-Scan-Modus (Batch Scan):** Fortlaufendes Scannen hintereinander mit `2200 ms` Duplikat-Cooldown, Session-Trefferliste, Rueckgaengig-Schaltflaeche (Undo) und gesammeltem Uebernehmen.
  - **Barcode-Lookup-Dialog (`#barcode-dialog`):** Direktlinks zu Google- und Amazon-Suche fuer den gescannten EAN/UPC-Code, Zwischenablage-Einfuegen/-Kopieren, lokaler EAN-Zuordnungs-Cache (`filmsammlung_ean_map_v1`) und Einstellung zum Deaktivieren des Scanners (`barcodeScannerEnabled`).

---

## 5. Lokaler Speicher, Cloud-Synchronisation, Gruppen & Freigaben (`js/sync.js`, `js/invite.js`)

- **Browser-Persistenz (`localStorage`):**
  - Speichert Sammlung (`filmsammlung_movies_v1`), Einstellungen (`filmsammlung_settings_v1`), Filmreihen (`filmsammlung_collections_v1`), Uebersetzungscache (`filmsammlung_translations_v1`), Sync-Session (`filmsammlung_sync_v1`), Offline-Loeschwarteschlange (`filmsammlung_sync_pending_deletes_v1`), EAN-Map (`filmsammlung_ean_map_v1`) und automatisches Lokal-Backup (`filmsammlung_local_backup_v1`).
- **Cloud-Konto & Sicherheit (`https://filmsammlung-db.luca-mathias.workers.dev` + D1):**
  - Registrierung, Login, 20-stelliger Wiederherstellungscode (`POST /auth/recover`), Selbstbedienungs-Kontoloeschung (`DELETE /auth/me`) und 30-Tage-Bearer-Token.
  - **Serverseitige Encryption at Rest (`AES-GCM`)** ueber `DATA_ENC_KEY`, `HMAC-SHA256`-Lookup-Hashes und `PBKDF2` (`100'000` Iterationen) fuer Passwort- und Wiederherstellungscode-Hashes.
- **Kollaborative Gruppen & Rollen:**
  - Rollenmodell: **`head`** (Gruppenleitung), **`co_head`**, **`editor`** und **`viewer`** (nur lesen).
  - Resourcenschonendes **ETag-/Versions-Polling (`GET /groups/:id/version`)** sowie Offline-Warteschlange fuer ausstehende Loeschungen bis zur naechsten Online-Synchronisation.
- **Einladungen & oeffentliche Share-Links:**
  - Erstellung und Verwaltung von Gruppeneinladungen (8-stellig alphanumerisch oder 32-stellig Hex, optionale Gueltigkeitsdauer oder unbegrenzt, optionales Nutzungslimit `max_uses`).
  - Erstellung und Widerruf schreibgeschuetzter oeffentlicher Share-Links (`/public/share/:token` -> `/share/?token=...`).

---

## 6. Export, Import, Drucklisten & Diagnose (`js/xlsx-handler.js`, `qrcode-svg.js`)

- **XLSX & CSV (SheetJS):** Export und Import mit automatischer Spaltenzuordnung und **Dry-Run-Vorschau (`#import-preview-dialog`)** zur Konflikt- und Trefferpruefung vor der Uebernahme.
- **JSON-Sicherung v2:** Vollstaendiger JSON-Export und Dry-Run-Restore-Vorschau (`#json-import-preview-dialog`) wahlweise im Modus **`Ersetzen (replace)`** oder **`Zusammenfuehren (merge)`**.
- **Druckbare Regal-Listen (`#print-sheet`):** Formatierte Druck-/PDF-Ansicht mit optionalen Filmpostern und offline erzeugten SVG-QR-Codes (`qrcode-svg.js`) zur direkten TMDB-Seite jedes Eintrags.
- **Entwickler-Terminal:** Optional aktivierbares Request-/Response-Diagnoseprotokoll (`filmsammlung_terminal_enabled`) zur Pruefung von API- und Proxy-Aufrufen direkt in der App.
