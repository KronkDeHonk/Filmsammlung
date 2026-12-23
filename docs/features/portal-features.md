# Filmsammlung Portal WebApp & PWA (`Filmsammlung/filmsammlung.github.io/portal/`)

Dokumentierter Funktionsumfang des oeffentlichen Web-Portals, der Portal-PWA (`/portal/`) und der zugehoerigen Service-Routen, direkt abgeleitet aus dem aktuellen Quellcode (`github-pages/`).

---

## 1. Implementierte Routen & Seitenstruktur

Alle oeffentlichen Portal-Seiten befinden sich im Verzeichnis `github-pages/` (Ziel-Repository `Filmsammlung/filmsammlung.github.io`) und teilen sich Navigation, Zweisprachigkeit (`de-CH` / `en`) und Design-System:

| Route | Quelldatei | Funktion |
| --- | --- | --- |
| `/` | `github-pages/index.html` | Einstiegsseite mit Direktlinks auf Handbuch, Einladungen, Cloud-Status, Kontoloeschung und Datenschutz sowie Live-Backend-Status (`#status`). |
| `/portal/` | `github-pages/portal/index.html` | Eigenstaendige installierbare Portal-PWA mit Navigation zu Handbuch, Einladungen, geteilten Listen, Web-App (`/app/`), Cloud-Status, Kontoloeschung und Datenschutz. |
| `/invite/` | `github-pages/invite/index.html` | Einladungs-Aufloesung, QR-Code-Anzeige, Deep-Link-Weiterleitung an die Android-App und Start in `/app/`. |
| `/share/` | `github-pages/share/index.html` | Schreibgeschuetzte Web-Ansicht fuer oeffentlich freigegebene Filmsammlungen (`/public/share/:token`). |
| `/manual/` | `github-pages/manual/index.html` | Zweisprachiges, durchsuchbares Benutzerhandbuch mit SVG-Diagrammen und drei vorerstellten PDF-Ausgaben. |
| `/delete-account/` | `github-pages/delete-account/index.html` | Selbststaendige Kontoloeschung per 20-stelligem Wiederherstellungscode oder Benutzername/Passwort sowie Kontakt-Fallback. |
| `/privacy/` | `github-pages/privacy/index.html` | Zweisprachige Datenschutzerklaerung zu lokaler Speicherung, D1-Cloud-Speicher, Verschluesselung und Drittanbieter-Proxys. |
| `/offline.html` | `github-pages/offline.html` | Eigenstaendige zweisprachige Offline-Hinweisseite mit Cache-/Netzwerk-Status und Ruecklinks auf zwischengespeicherte Bereiche. |
| `/404.html` | `github-pages/404.html` | Zweifacher Fallback: erkennt `/invite/...`-Pfade fuer die Deep-Link-Weiterleitung oder zeigt eine 404-Fehlerseite. |

---

## 2. Scoped Portal-PWA (`/portal/manifest.webmanifest` & `/portal/sw.js`)

- **Strikte Scope-Isolation:** Das Root-Verzeichnis (`/`) enthaelt **keine** `manifest.webmanifest` und **keine** `sw.js` (auch verifiziert durch `.github/scripts/verify-pages-parity.sh` und `.nojekyll`), sodass sich die Portal-PWA (`/portal/`) und die Film-WebApp (`/app/`) niemals gegenseitig den Service-Worker-Scope entziehen.
- **Manifest (`github-pages/portal/manifest.webmanifest`):**
  - `id`: `"/portal/"`, `start_url`: `"/portal/"`, `scope`: `"/portal/"`
  - `name`: `"Filmsammlung Portal"`, `short_name`: `"FS Portal"`, `lang`: `"de-CH"`
  - `display`: `"standalone"`, `orientation`: `"any"`
  - `theme_color`: `"#dc2626"`, `background_color`: `"#0f172a"`
  - Adaptive und regulaere Icons (`192x192`, `512x512`, Maskable-Varianten sowie `apple-touch-icon.png` unter `/portal/assets/icons/`).
- **Service Worker (`github-pages/portal/sw.js`):**
  - App-Shell-Cache `filmsammlung-portal-v25` und separater Bild-Cache `filmsammlung-portal-images-v2` (maximal `200` Eintraege mit FIFO-Bereinigung).
  - Pre-Caching der Portal-Shell (`./`, `./index.html`, `./manifest.webmanifest`, Icons); schliesst `sw.js` selbst sowie `/app` und `/app/` strikt aus.
  - Same-Origin-Bilder (`req.destination === 'image'`) laufen **Cache-First**, HTML/Ressourcen innerhalb `/portal/` **Network-First** (`cache: 'no-store'`) mit Fallback auf Cache bzw. `./index.html` bei `navigate`-Requests (`Response.error()` sonst).
  - Unterstuetzt `SKIP_WAITING`-Messages fuer kontrollierte Update-Aktivierungen.

---

## 3. Gemeinsames Portal-Framework, Sprache & PWA-UI (`assets/site.js`)

- **Zweisprachigkeit (`de-CH` / `en`):**
  - Umschaltbar ueber die Kopfzeile mit Persistenz in `localStorage` (`filmsammlung_lang`).
  - Schweizer Hochdeutsch (`de-CH`) konsequent mit `ss` ohne literales Eszett, automatisch geprueft durch `verify-pages-parity.sh`.
- **Navigation & Drawer:** Responsive Top-Bar mit mobilem Navigations-Drawer, aktivem Routen-Highlight und Tastatur-/Escape-Unterstuetzung.
- **PWA-Installations- & Update-Banner:**
  - Verarbeitet `beforeinstallprompt` fuer den Installieren-Hinweis (`portal/index.html` registriert `./sw.js`).
  - Erkennt wartende Service-Worker-Updates und blendet einen Aktualisieren-Banner ein (`SKIP_WAITING`).
  - Zeigt einen Offline-Hinweis-Banner bei fehlender Netzwerkverbindung (`online`/`offline`-Events).
  - iOS/Safari-Installationshilfe im Modal-Dialog (`"Teilen"` -> `"Zum Home-Bildschirm"`).
- **Versteckte PWA-Diagnose:** Ueber `?diag=1` oder 5-maliges Tippen auf das Marken-Logo im Header oeffnet sich eine schreibgeschuetzte Diagnose-Schublade mit aktuellem Scope, Service-Worker-Status, Caches und Speicherinformationen.

---

## 4. Einstiegsseite & Live-Cloud-Status (`/` -> `/#status`)

- Auf der Startseite (`github-pages/index.html`) fragt ein Skript (`github-pages/assets/site.js`) den Cloudflare-Worker-Endpunkt `https://filmsammlung-db.luca-mathias.workers.dev/health` live ab.
- Vier Status-Karten zeigen Echtzeit-Telemetrie:
  1. **Worker API** (Erreichbarkeit / HTTP-Status)
  2. **D1-Datenbank** (Datenbank-Verbindungsstatus)
  3. **Tabellen** (Schema-/Tabellenbereitschaft)
  4. **Verschluesselung** (Status der serverseitigen `DATA_ENC_KEY`-Verschluesselung)
- Aktualisierung ueber die Schaltflaeche `"Status jetzt pruefen"` und automatische Initialabfrage beim Seitenaufruf.

---

## 5. Gruppen-Einladungen & Deep-Link-Aufloesung (`/invite/` & `/404.html`)

- **Einladungs-Extraktion:** Liest Einladungscodes robust aus Query-Parametern (`?code=`, `?invite=`, `?token=`), Hash-Fragmenten (`#code=...`) sowie Pfadsegmenten (z. B. `/invite/<CODE>`, abgefangen ueber `404.html` auf GitHub Pages).
- **Manuelle Code-Eingabe:** Formular zur Direkteingabe eines 8-stelligen alphanumerischen oder 32-stelligen Hex-Codes.
- **Offline SVG-QR-Code:** Generiert den QR-Code vollstaendig offline im Browser ueber `github-pages/assets/vendor/qrcode-svg.js` (ohne externe QR-API).
- **Ablauf-Metadaten:** Unterstuetzt und kennzeichnet explizit zeitlich unbegrenzte Einladungen (`expires=unlimited`).
- **Startoptionen:**
  - Web-App-Link: `/app/?code=<CODE>`
  - Android Intent-URI: `intent://join?code=<CODE>#Intent;scheme=filmsammlung;package=com.filmsammlung.chvklm;end`
  - Custom Scheme Fallback: `filmsammlung://invite?code=<CODE>`
  - Verknuepfung mit `github-pages/.well-known/assetlinks.json` fuer verifizierte Android App Links auf `filmsammlung.github.io` (`com.filmsammlung.chvklm`).

---

## 6. Geteilte Listen im Web (`/share/`)

- **Token-Abruf:** Liest `?token=...` (oder manuelle Eingabe) und ruft `GET https://filmsammlung-db.luca-mathias.workers.dev/public/share/<token>` schreibgeschuetzt ab.
- **Filter & Suche:** Echtzeit-Suche ueber Titel und Notizen sowie FSK-Filter-Auswahl (`Alle`, `FSK 0`, `FSK 6`, `FSK 12`, `FSK 16`, `FSK 18`, `Ohne FSK`).
- **Karten-Darstellung:** Zeigt Filmposter (mit Fallback-Platzhalter), Medientyp, Erscheinungsjahr, FSK-Plakette und bis zu **4 Trigger-Kategorie-Chips** pro Eintrag.
- **Trigger-Status-Badges:** Differenzierte Kennzeichnung je Eintrag (`Ungeprueft`, `{count} Warnung(en)`, `Geprueft · keine Trigger`).

---

## 7. Interaktives Benutzerhandbuch & Durchsuchbare PDFs (`/manual/`)

- **Volltextsuche & Filter:** Sofortsuche in der aktuell gewaehlten Sprache (inkl. Tastenkuerzel `/`), Quick-Filter-Chips nach Themenbereich und mitlaufendes Inhaltsverzeichnis (Sticky TOC).
- **SVG-Architektur- & Workflow-Diagramme:** Eingebettete Vektorgrafiken unter `github-pages/manual/assets/` (System-Architektur, App-Navigation, Trigger-Logik und Sync-/Teilen-Ablauf), automatisch auf Paritaet mit `docs/manual/assets/` geprueft.
- **Drei vorerstellte PDF-Downloads:**
  - `filmsammlung-user-manual-de-en.pdf` (Zweisprachig DE + EN)
  - `filmsammlung-user-manual-de.pdf` (Deutsch `de-CH`)
  - `filmsammlung-user-manual-en.pdf` (Englisch)
  - Alle PDFs werden bei Aenderungen von `.github/workflows/sync-pages.yml` (`ubuntu-24.04`, Allowlist-Sync fuer `.github/` ohne `rm -rf pages-repo/.github`) mit Playwright Chromium durchsuchbar gerendert und ueber `add_pdf_bookmarks.py` mit eingebetteten PDF-Lesezeichen (`/Outlines`) ausgestattet; bei uebersprungenem Rebuild erfolgt ein abgesichertes Restore (`[ -f "/tmp/existing-pdfs/${pdf}" ]`). Versionsnummer und Datum werden via `check_manual_sync.py` synchron gehalten; `e2e-pwa-pages.yml` prueft die eingebetteten Handbuch-Diagramme per `.m-diagram-frame svg` (`>= 4` SVGs mit `viewBox`, `width > 0` fuer sichtbare SVGs ohne versteckte `div.m-dpanel[hidden]`-Tabs).

---

## 8. Datenschutzerklaerung & Kontoloeschung (`/privacy/` & `/delete-account/`)

- **Datenschutz (`/privacy/`):** Dokumentiert transparent die Trennung zwischen lokaler Browser-/Geraete-Speicherung (`localStorage`) und freiwilliger Cloud-Nutzung (Cloudflare Worker `filmsammlung-db.luca-mathias.workers.dev` + D1 mit **serverseitiger Encryption at Rest via AES-GCM**, `HMAC-SHA256`-Suchindexes, `PBKDF2`-gehashten Passwoertern/Recovery-Codes sowie Proxys `tmdb.luca-mathias.workers.dev`, `ddd-proxy.luca-mathias.workers.dev`, `translate.luca-mathias.workers.dev`, Wikidata/Wikipedia und YouTube `youtube-nocookie.com`).
- **Kontoloeschung (`/delete-account/`):** Bietet drei klar dokumentierte Wege:
  1. Direkte Loeschung in der App unter Cloud-Synchronisation.
  2. Selbstbedienung direkt auf der Webseite ueber zwei Tabs:
     - **Tab 1 – Wiederherstellungscode:** 20-stelliger Recovery-Code -> `POST /auth/recover` (mit anschliessendem `DELETE /auth/me` nach Bestaetigungs-Checkbox).
     - **Tab 2 – Benutzername & Passwort:** Anmeldung -> `POST /auth/login` -> `DELETE /auth/me` nach Bestaetigungs-Checkbox.
  3. E-Mail-Support an `filmsammlung@bluewin.ch`.
- Enthaelt einen ausdruecklichen Hinweis, dass lokale Filme im Browser-/Geraete-Speicher durch das Loeschen des Cloud-Kontos nicht automatisch entfernt werden.
