# Filmsammlung Portal WebApp & PWA

Oeffentliches Web-Portal, installierbare Portal-PWA (`/portal/`) und Service-Routen unter `filmsammlung.github.io` – vollstaendig aus dem aktuellen Quellcode abgeleitet.

---

## 1. Verfuegbare Routen

| Pfad | Funktion |
| --- | --- |
| `/` | Startseite mit Einstiegspunkten zu Handbuch, Einladungen, Cloud-Status (`#status`), Kontoloeschung und Datenschutz. |
| `/portal/` | Eigenstaendige installierbare Portal-PWA mit Direktzugriff auf Handbuch, Einladungen, geteilte Listen, Web-App (`/app/`), Cloud-Status, Kontoloeschung und Datenschutz. |
| `/invite/` | Gruppen-Einladungen per Link, QR-Code oder manueller Code-Eingabe inkl. Android-App-Weiterleitung. |
| `/share/` | Schreibgeschuetzte Ansicht fuer oeffentlich geteilte Filmlisten (`/public/share/:token`). |
| `/manual/` | Zweisprachiges interaktives Benutzerhandbuch (`de-CH` / `en`) mit Volltextsuche, Diagrammen und drei PDF-Ausgaben. |
| `/delete-account/` | Selbststaendige Kontoloeschung per Wiederherstellungscode, Anmeldung oder E-Mail-Support. |
| `/privacy/` | Zweisprachige Datenschutzerklaerung zu lokaler Datenhaltung, D1-Cloud und Verschluesselung. |
| `/offline.html` | Offline-Fallback-Seite mit Verbindungs- und Cache-Informationen. |
| `/404.html` | Kombinierter `/invite/...`-Deep-Link-Fallback und 404-Fehlerseite. |

---

## 2. Scoped Portal-PWA (`/portal/`)

- **Eigenes Manifest (`portal/manifest.webmanifest`):** Gebunden an `id: "/portal/"`, `start_url: "/portal/"` und `scope: "/portal/"` (`theme_color: "#dc2626"`, `background_color: "#0f172a"`, `handle_links: "preferred"`), komplett getrennt von `/app/` und ohne Root-Scope-Manifest.
- **Dedizierter Service Worker (`portal/sw.js`):** Cache `filmsammlung-portal-v26` fuer die App-Shell sowie `filmsammlung-portal-images-v2` (bis zu `200` Bilder); schliesst `/app/` strikt aus.
- **In-Shell-Navigation (`/portal/#<route>`):** Alle Portal-Unterseiten (`#manual`, `#invite`, `#share`, `#status`, `#kontakt`, `#delete-account`, `#privacy`) bleiben im Standalone-Fenster innerhalb des `/portal/`-Scopes; `/app/` wird bewusst als eigenstaendiger Top-Level-Wechsel geoeffnet.
- **Offline- & Update-UX (`assets/site.js`):**
  - Zweisprachige Oberflaeche (`de-CH` mit konsequentem `ss` ohne Eszett sowie `en`) ueber `localStorage` gespeichert.
  - Responsive Navigationsleiste mit mobilem Drawer, Installations-Banner, Safari-Installationsanleitung, Update-Hinweis (`SKIP_WAITING`) und Offline-Banner.
  - Versteckte schreibgeschuetzte PWA-Diagnoseansicht per `?diag=1` oder 5x Tippen auf das Marken-Logo.

---

## 3. Live-Cloud-Status, Einladungen & Geteilte Listen

- **Cloud-Status (`/#status`):** Fragt `https://filmsammlung-db.luca-mathias.workers.dev/health` ab und zeigt vier Live-Statuskacheln fuer **Worker API**, **D1-Datenbank**, **Tabellen** und **Verschluesselung**.
- **Gruppen-Einladungen (`/invite/`):**
  - Liest 8-stellige alphanumerische oder 32-stellige Hex-Codes aus URL, Hash oder Pfad und prueft optionale Ablauf-Metadaten (inkl. `expires=unlimited`-Hinweis).
  - Erzeugt den QR-Code offline im Browser mittels `qrcode-svg.js`.
  - Bietet Direktuebergabe an `/app/?code=...`, Android-Intent (`intent://join?...#Intent;scheme=filmsammlung;package=com.filmsammlung.chvklm;end`) und `filmsammlung://invite?code=...` inkl. verifizierter App Links via `.well-known/assetlinks.json`.
- **Geteilte Listen (`/share/`):**
  - Laedt oeffentliche Sammlungen via `GET https://filmsammlung-db.luca-mathias.workers.dev/public/share/<token>`.
  - Suche nach Titel/Notiz, FSK-Filter (`Alle`, `0`, `6`, `12`, `16`, `18`, `Ohne FSK`), Posterkarten, Trigger-Status-Badge (`Ungeprueft`, `{count} Warnung(en)`, `Geprueft · keine Trigger`) sowie bis zu 4 Trigger-Kategorie-Chips.

---

## 4. Interaktives Handbuch, PDFs, Datenschutz & Kontoloeschung

- **Handbuch (`/manual/`):** Sofortsuche (`/`-Kuerzel), Themen-Chips, Sticky-Inhaltsverzeichnis, eingebettete SVG-Diagramme (`manual/assets/*.svg`, in `e2e-pwa-pages.yml` via `.m-diagram-frame svg` geprueft: `>= 4` SVGs mit `viewBox`, `width > 0` fuer sichtbare SVGs ohne versteckte Tabs) und drei vorerstellte durchsuchbare PDFs mit Lesezeichen (`/Outlines`): `filmsammlung-user-manual-de-en.pdf`, `filmsammlung-user-manual-de.pdf`, `filmsammlung-user-manual-en.pdf` (Allowlist-Sync & abgesichertes PDF-Restore in `sync-pages.yml`).
- **Datenschutz (`/privacy/`):** Erklaert lokale Browser-Speicherung (`localStorage`), serverseitige Encryption at Rest (`AES-GCM` in Cloudflare D1 via `filmsammlung-db.luca-mathias.workers.dev`, `HMAC-SHA256`-Indexes, `PBKDF2` mit `100'000` Iterationen) sowie die Metadaten-Proxys (`tmdb`, `ddd-proxy`, `translate` unter `*.luca-mathias.workers.dev`).
- **Kontoloeschung (`/delete-account/`):** Unterstuetzt Loeschung in der App, per Self-Service auf der Seite (20-stelliger Wiederherstellungscode -> `POST /auth/recover` oder Benutzername/Passwort -> `POST /auth/login`, jeweils mit Bestaetigung -> `DELETE /auth/me`) oder per E-Mail an `filmsammlung@bluewin.ch`.
