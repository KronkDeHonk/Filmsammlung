# Filmsammlung WebApp & PWA (`/app/`)

Funktionsuebersicht der unter `/app/` installierbaren Haupt-WebApp (`filmsammlung.html`, `manifest.webmanifest`, `sw.js`, `js/`, `css/`) – direkt abgeleitet aus dem aktuellen Quellcode.

---

## 1. Installierbare WebApp & Onboarding

- **Isolierte App-PWA (`/app/`):** Eigenstaendiges Manifest (`id: "/app/"`, `start_url: "/app/"`, `scope: "/app/"`, `theme_color: "#dc2626"`, `background_color: "#0f172a"`) und eigener Service Worker (`filmsammlung-app-v26` + Bild-Cache `filmsammlung-images-v2` fuer bis zu `600` Poster) inklusive Offline-Pre-Cache von `zxing_reader.wasm` (`958'792` Bytes, SHA-256 `98354cd653ca45dd875673c34ab4b0e995672f3eda758d6ab79a1ed8b77811f1`); 3-Wege-Spiegelung `root` -> `app/src/main/assets/` und `github-pages/app/`.
- **Zweisprachigkeit (`de-CH` / `en`):** Sprachauswahl beim ersten Start und jederzeit in den Einstellungen umschaltbar; Schweizer Hochdeutsch konsequent mit `ss`.
- **Interaktives Tutorial:** 6-Schritte-Spotlight-Einfuehrung beim Erststart fuer Suche, Hinzufuegen, Scanner, Filter, Mehrfachauswahl und Sync.

---

## 2. Katalogverwaltung, Suche, Filter & Massenbearbeitung

- **Medientypen & Felder:** Filme (`movie`), TV-Serien (`tv`) und Sonstige (`other`) mit FSK-Freigabe (`0`, `6`, `12`, `16`, `18`, `none`, `unknown`), TMDB-Bewertung (`voteAverage`), Jahr, Laufzeit, Regisseur, Genres, **Regal-Faechern (`Regal-Fächer`)**, persoenlichen **Notizen / eigenen Kategorien**, externen Links und Postern.
- **Fehlertolerante Suche & Filter:**
  - Fuzzy-Suche (Levenshtein + Umlaut- und Token-Normalisierung) ueber Titel, Originaltitel, Alternativtitel, Genres, Regisseur, Regal-Fach, Notiz und Trigger.
  - FSK-Filter-Chips, Status-Filter (`manual`, `missing_poster`, `tv`, `linked`, `fsk_unknown`, `no_triggers`, `triggers_missing`), Genre- und Regal-Filter sowie Ausblenden einzelner Trigger-Kategorien.
  - Gruppierung nach Regal-Fach, Genre, Jahr, FSK oder Medientyp; Sortierung nach Hinzufuegedatum, Titel, Jahr, Bewertung oder FSK.
- **Sammlungs-Werkzeuge:**
  - **Fehlende Serienteile:** Prueft verknuepfte TMDB-Filmreihen (`belongs_to_collection`) und bietet fehlende Teile zum Hinzufuegen an.
  - **Zufallsfilm-Picker:** Waehlt aus der aktuell gefilterten Ansicht zufaellig einen passenden Titel aus.
  - **Massenbearbeitung (`#bulk-action-bar`):** Mehrere Titel markieren und gebuendelt einem Regal-Fach zuweisen (inkl. neuem Fach), FSK setzen, Notizen anhaengen/ersetzen, Triggerwarnungen neu laden oder direkt als Auswahl drucken.

---

## 3. TMDB-, Wikipedia-, Trailer- & Triggerwarnungs-Integration

- **TMDB-Verknuepfung:** Live-Suche nach Filmen & Serien (inkl. DE-FSK) ueber `https://tmdb.luca-mathias.workers.dev`, Hinzufuegen ueber TMDB-URL, manuelle Eingabe ohne TMDB sowie nachtraegliche TMDB-Neuverknuepfung im Bearbeitungsdialog.
- **Beschreibungen & Trailer:** Lokalisierte Filminfos mit Wikidata-SPARQL-/DE-Wikipedia-Fallback sowie Opt-in-YouTube-Trailer ueber `youtube-nocookie.com` (werden erst beim Klick geladen).
- **DoesTheDogDie (DTDD) Inhaltswarnungen:**
  - Abruf ueber `https://ddd-proxy.luca-mathias.workers.dev` und Konsolidierung bestaetigter Themen (`yesVotes > noVotes`) in **6 Hauptkategorien** (`Gewalt, Missbrauch & Kriminalitaet`, `Blut, Tod & Tierleid`, `Psychische Gesundheit, Sucht & Medizin`, `Diskriminierung, Mobbing & Konflikte`, `Krieg, Katastrophen & Unfaelle`, `Horror, Sinne, Sexualitaet & Emotionen`).
  - Automatische `de-CH`-Uebersetzung per eingebautem Woerterbuch und Worker-Cache (`https://translate.luca-mathias.workers.dev`).
  - Manuelle Trigger-Checkliste, eigener Trigger-Hinweis, manuelle DTDD-URL-Zuordnung, `triggersChecked`-Markierung und transparente Statusanzeigen (`Keine bestaetigten Trigger`, `Nicht auf DTDD gefunden`, `DTDD-Limit erreicht`, `Fehler beim Abruf`, `Noch nicht abgerufen`).

---

## 4. Barcode- / EAN- / UPC-Scanner

- **4-stufige Erkennung:**
  1. Native Android-Scanner-Bridge (in der APK, ohne Kamera-Berechtigung),
  2. Browser `BarcodeDetector`,
  3. Offline WebAssembly (`zxing-reader.js` + `zxing_reader.wasm`, `958'792` Bytes),
  4. Foto-Upload sowie manuelle Code-/Titelsuche.
- **Komfortfunktionen:** Kamera-Auswahl bei mehreren Linsen, fortlaufender **Serien-Scan-Modus** (`2200 ms` Duplikat-Cooldown, Session-Liste, Rueckgaengig, Sammeluebernahme), Google-/Amazon-Suchlinks fuer unbekannte Codes, Zwischenablage-Unterstuetzung, lokaler EAN-Cache (`filmsammlung_ean_map_v1`) und optionales Deaktivieren in den Einstellungen.

---

## 5. Datensicherung, Cloud-Sync, Drucklisten & Exporte

- **Lokaler Speicher (`localStorage`):** Vollstaendige Offline-Nutzung inklusive automatischem lokalem Snapshot-Backup (`filmsammlung_local_backup_v1`).
- **Cloud-Gruppen & Freigaben (`https://filmsammlung-db.luca-mathias.workers.dev` + D1):**
  - Konto mit Benutzername/Passwort, 20-stelligem Wiederherstellungscode und Selbstbedienungs-Loeschung; serverseitige Encryption at Rest (`AES-GCM`), `HMAC-SHA256`-Indexes und `PBKDF2`-Passwort-Hashes.
  - Rollenmodell (`head`, `co_head`, `editor`, `viewer`), sparsames Versions-Polling, Offline-Warteschlange fuer Loeschungen, konfigurierbare Einladungslinks und widerrufbare oeffentliche Share-Links (`/share/?token=...`).
- **Export, Import & Druck:**
  - **XLSX- & CSV-Export/-Import** (SheetJS) mit vorheriger Dry-Run-Vorschau.
  - **JSON-Sicherung v2** mit Dry-Run-Wiederherstellungsvorschau (`Ersetzen` oder `Zusammenfuehren`).
  - **Druckbare Regal-Listen** mit optionalen Postern und offline generierten TMDB-QR-Codes.
  - Optionales Entwickler-Terminal fuer Request-/Response-Protokolle.
