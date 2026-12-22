# Filmsammlung — Benutzerhandbuch / User Manual (DE · EN)

> **Sprache / Language:** Deutsch (Schweiz, `de-CH`) & English (`en`)  
> **App-Paket / Package ID:** `com.filmsammlung.chvklm` · **Version:** `1.0` (`versionCode 1`) · **Offline-Cache:** `filmsammlung-app-v26`  
> **Web-App:** `https://filmsammlung.github.io/app/`  
> **Begleitseiten / Companion Pages:** `https://filmsammlung.github.io/` · `/invite/` · `/share/` · `/privacy/` · `/delete-account/`  
> **Kontakt / Support:** `filmsammlung@bluewin.ch`

> **Hinweis zur Genauigkeit / Accuracy Note:** Alle UI-Bezeichnungen, Menüs, Dialoge, Filter, Sortierungen und Einstellungen in diesem Handbuch stammen direkt aus dem aktuellen App-Quellcode (`filmsammlung.html`, `js/i18n.js`, `js/config.js`, `js/api.js`, `js/sync.js`, `js/xlsx-handler.js`, `js/barcode-scan.js`, `sw.js`, `app/src/main/AndroidManifest.xml` und `github-pages/`).

---

## Inhaltsverzeichnis / Table of Contents

1. **Überblick & Systemvoraussetzungen / Overview & System Requirements**
   - 1.1 Was ist Filmsammlung? / What is Filmsammlung?
   - 1.2 Web-App vs. Android-App (APK) / Web App vs. Android App (APK)
   - 1.3 Systemvoraussetzungen / System Requirements
   - 1.4 Konten, Cloud-Sync & Offline-Betrieb / Accounts, Cloud Sync & Offline Mode
   - 1.5 Funktionsabgrenzung (nicht enthalten) / Features Not Included
2. **Erste Schritte / Getting Started**
   - 2.1 Erststart & Sprachauswahl / First Run & Language Selection
   - 2.2 Optionales Cloud-Sync-Konto erstellen / Creating an Optional Cloud Sync Account
   - 2.3 Anmelden, Passwort & Recovery-Code / Signing In, Password & Recovery Code
   - 2.4 Gruppen, Einladungen & Rollen / Groups, Invites & Roles
   - 2.5 Profil / Anzeigename anpassen / Updating Your Profile / Display Name
3. **Kernabläufe / Core Workflows**
   - 3.1 Einträge hinzufügen (Filme, TV-Serien, TMDB-Link & Manuell) / Adding Entries (Movies, TV Series, TMDB Link & Manual)
   - 3.2 Barcode & QR-Code scannen / Scanning Barcodes & QR Codes
   - 3.3 Filminformationen, Beschreibung & Trailer / Movie Info, Description & Trailers
   - 3.4 Triggerwarnungen (6 Hauptkategorien, Zählung & Details) / Trigger Warnings (6 Main Categories, Counts & Details)
   - 3.5 Suchen, Filtern, Gruppieren, Trigger ausschliessen & Sortieren / Searching, Filtering, Grouping, Excluding Triggers & Sorting
   - 3.6 Zufallsfilm & Android-Widget / Random Movie & Android Widget
   - 3.7 Fehlende Teile von Filmreihen / Missing Series Parts
   - 3.8 Watchlists, Bewertungen & Verleih (Hinweis) / Watchlists, Ratings & Lending (Note)
4. **Bibliotheksverwaltung / Library Management**
   - 4.1 Eintrag bearbeiten, Anzeigename & TMDB verknüpfen / Editing an Entry, Display Name & Relinking TMDB
   - 4.2 Mehrfachauswahl & Stapelbearbeitung / Multi-Select & Bulk Action Bar
   - 4.3 Regal-Fächer verwalten / Managing Shelf Categories
   - 4.4 Duplikate entfernen, Fehlende Infos & Liste leeren / Duplicates, Refetching & Clear List
   - 4.5 Liste importieren (Smart-Import) / Importing Lists (Smart Import)
   - 4.6 Export & Drucken / PDF (inkl. TMDB-Link & QR-Code) / Export & Print / PDF (incl. TMDB Link & QR Code)
   - 4.7 Sammlung sichern & laden (.json) / Saving & Loading Backups (.json)
   - 4.8 Öffentlicher Lese-Link (/share/) / Public Read-Only Link (/share/)
5. **Einstellungen, Datenschutz & Fehlerbehebung / Settings, Privacy & Troubleshooting**
   - 5.1 Übersicht aller Einstellungen / Overview of All Settings
   - 5.2 DoesTheDogDie-Limits & Übersetzungscache / DoesTheDogDie Limits & Translation Cache
   - 5.3 Datenschutz, Verschlüsselung & Kontolöschung / Privacy, Encryption & Account Deletion
   - 5.4 Häufige Fragen (FAQ) & Fehlerbehebung / FAQ & Troubleshooting
   - 5.5 Support & Kontakt / Support & Contact
6. **Anhang: Checkliste für Screenshots / Appendix: Screenshot Capture Checklist**

---

## Diagramme / Diagrams

- ![Systemarchitektur / System Architecture](assets/architecture-overview.svg)
- ![Navigationskarte / Navigation Map](assets/navigation-map.svg)
- ![Kernablauf / Core Workflow](assets/workflow-diagram.svg)
- ![6 Triggerwarnungs-Kategorien / 6 Trigger Warning Categories](assets/trigger-categories.svg)

---

## 1. Überblick & Systemvoraussetzungen / Overview & System Requirements

### 1.1 Was ist Filmsammlung? / What is Filmsammlung?

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| **Filmsammlung** hilft dir, deine physische (DVD, Blu-ray) und digitale Sammlung von Filmen und TV-Serien übersichtlich zu verwalten. Nach Eingabe eines Titels oder TMDB-Links ruft die App automatisch Jahr, **FSK-Freigabe** (`FSK 0`, `FSK 6`, `FSK 12`, `FSK 16`, `FSK 18`, `Keine FSK` oder `Unbekannt`), Genres, Regie / Creator, Laufzeit, Poster, TMDB-Bewertung sowie Community-Triggerwarnungen von **DoesTheDogDie** ab. Einträge ohne TMDB-Treffer lassen sich zudem komplett **manuell erfassen** und später verknüpfen. | **Filmsammlung** helps you organize your physical (DVD, Blu-ray) and digital collection of movies and TV series. After you enter a title or TMDB link, the app automatically looks up the release year, **FSK age rating** (`FSK 0`, `FSK 6`, `FSK 12`, `FSK 16`, `FSK 18`, `No FSK`, or `Unknown`), genres, director / creator, runtime, poster, TMDB rating, and community trigger warnings from **DoesTheDogDie**. Titles without a TMDB match can also be **added manually** and linked later. |
| Die Oberfläche lässt sich sofort zwischen **Deutsch (Schweiz)** (`de-CH`) und **English** (`en`) umschalten. Die App funktioniert nach dem Prinzip **lokal-zuerst**: Ohne Konto bleiben alle Einträge direkt auf deinem Gerät. Ein Cloud-Sync-Konto ist optional. | The interface switches instantly between **Deutsch (Schweiz)** (`de-CH`) and **English** (`en`). The app is **local-first**: without an account, all entries stay on your device. A Cloud Sync account is optional. |

> `[SCREENSHOT: SC-02-overview-home | Hauptansicht Filmsammlung / Main Filmsammlung screen | Callout: Header with FSK legend (0–18), "Filme hinzufügen / Add Movies", "Manuell hinzufügen / Add Manually", "Filtern & Sortieren / Filter & Sort", stats bar incl. "ohne Triggerwarnungen", and "Filmliste / Movie List".]`

### 1.2 Web-App vs. Android-App (APK) / Web App vs. Android App (APK)

| Funktion / Feature | Android-App (APK) | Web-App (`/app/`) |
| :--- | :--- | :--- |
| Filmliste, TV-Serien, manuelle Einträge, Filter, Sortierung, Export (.xlsx/.csv/.json), Druck/PDF + TMDB-QR | Ja / Yes | Ja / Yes |
| Optionales Cloud-Sync-Konto, Gruppen & `/share/` | Ja / Yes | Ja / Yes |
| **Barcode & QR scannen** (Kamera) | Nativer Kamera-Scanner (Google Play Services ML Kit, ohne Kamera-Berechtigung) / Native camera scanner (no camera permission needed) | Live-Kamera (`BarcodeDetector` + offline `ZXing WASM`), Foto-Upload (`capture`) & manuelle Eingabe / Live camera (`BarcodeDetector` + offline `ZXing WASM`), photo capture fallback & manual entry |
| **Trigger-Check im Hintergrund** | Läuft weiter als Android-Hintergrunddienst mit Fortschritts-Benachrichtigung & Taste **Stoppen** / Runs as a foreground service with notification & **Stop** button | Läuft als Banner oben in der Liste, solange der Tab offen bleibt / Runs inline in a banner while the tab remains open |
| **Startbildschirm-Widget (`Zufallsfilm`)** | Vorhanden / Available | Nicht verfügbar / Not available |
| **App Links / Deep Links** (`filmsammlung://join`, `/invite/`) | Öffnet direkt in der App / Opens directly in app | Öffnet `/app/?code=...` im Browser / Opens `/app/?code=...` in browser |
| Offline-Cache (Service Worker) | Eingebundene Web-Assets + Cache (`filmsammlung-app-v26`) / Bundled assets + cache | App-Shell (`filmsammlung-app-v26`) & Poster-Cache (max. 600 Bilder) |

### 1.3 Systemvoraussetzungen / System Requirements

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| - **Android-App (APK):** Android **7.0** (`minSdk 24`) oder neuer; Zielversion Android **16** (`targetSdk 36`). Für den integrierten Kamera-Barcode-/QR-Scanner werden Google Play Services benötigt; auf Geräten ohne Google Play Services erscheint eine Meldung und die manuelle Code-/Titel-Eingabe steht weiterhin zur Verfügung.<br>- **Web-App:** Aktueller Browser auf Desktop oder Mobilgerät (z. B. Chrome, Edge, Firefox, Safari) mit aktiviertem JavaScript und `localStorage`.<br>- **iOS / macOS / Windows / Linux:** Keine native Desktop- oder iOS-App; Nutzung über die Web-App im Browser oder als installierbare PWA (Chrome & Safari).<br>- **Internetverbindung:** Erforderlich für TMDB-, Wikidata-, DoesTheDogDie-, Übersetzungs- und Cloud-Sync-Abrufe sowie Trailer. Bereits gespeicherte Einträge, Filter, `.json`-Backups und Offline-Exports funktionieren auch ohne Internet. | - **Android App (APK):** Android **7.0** (`minSdk 24`) or newer; target version Android **16** (`targetSdk 36`). Google Play Services are required for the built-in camera barcode/QR scanner; on devices without Google Play Services, a notice is shown and manual barcode/title entry remains available.<br>- **Web App:** Current desktop or mobile browser (e.g., Chrome, Edge, Firefox, Safari) with JavaScript and `localStorage` enabled.<br>- **iOS / macOS / Windows / Linux:** No native desktop or iOS app; use the Web App in a browser or install it as a PWA (Chrome & Safari).<br>- **Internet connection:** Required for TMDB, Wikidata, DoesTheDogDie, translation, Cloud Sync, and trailer lookups. Saved entries, filters, `.json` backups, and offline exports also work without internet. |
| **Android-Berechtigungen (minimal):** `INTERNET`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_DATA_SYNC`, `POST_NOTIFICATIONS` (Fortschritt beim Trigger-Check), `WAKE_LOCK`. **Keine** Kamera- oder Speicher-Berechtigung erforderlich (Dateiauswahl erfolgt über den System-Dateipicker). | **Android permissions (minimal):** `INTERNET`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_DATA_SYNC`, `POST_NOTIFICATIONS` (for Trigger Check progress), `WAKE_LOCK`. **No** camera or broad storage permission required (file selection uses the system picker). |

### 1.4 Konten, Cloud-Sync & Offline-Betrieb / Accounts, Cloud Sync & Offline Mode

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| - **Ohne Konto (Nur lokal):** Alle Filme, Serien, Regal-Fächer, Einstellungen, Übersetzungen und EAN-Zuordnungen werden lokal im App-/Browser-Speicher abgelegt.<br>- **Mit optionalem Konto (Persönliche Cloud):** Synchronisiert deine Sammlung automatisch zwischen mehreren Geräten – **ohne** Google-Konto und **ohne** E-Mail-Adresse.<br>- **Mit Gruppe:** Teile eine gemeinsame Sammlung mit anderen Personen über einen 8-stelligen Einladungscode oder Einladungs-Link (mit Rollenrechten). | - **Without an account (Local only):** All movies, series, shelves, settings, translations, and EAN mappings are stored locally on your device/browser.<br>- **With an optional account (Personal cloud):** Automatically syncs your collection across multiple devices — **no** Google account and **no** email address required.<br>- **With a group:** Share a collaborative collection via an 8-character invite code or invite link with role-based permissions. |

### 1.5 Funktionsabgrenzung (nicht enthalten) / Features Not Included

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| Um nichts Falsches zu versprechen: Folgende Funktionen sind **derzeit nicht** in Filmsammlung enthalten:<br>- Keine **Watchlists / Merklisten** (z. B. "Noch zu sehen")<br>- Keine **Verleih-Verwaltung** (ausgeliehene Discs / Rückgabedatum)<br>- Keine **persönlichen Sternebewertungen** (angezeigt wird nur die TMDB-Bewertung als `XX/100`)<br>- Keine **TV-Episoden- oder Staffel-Fortschrittsverwaltung** (TV-Serien können als gesamte Einträge via `/tv/`-Link, Suche oder manuell verwaltet werden)<br>- Tipp: Für eigene Hinweise wie "Verliehen an …" oder "Bald schauen" kannst du das Feld **Notiz / eigene Kategorie** im Dialog **Eintrag bearbeiten** nutzen. | To stay accurate, the following features are **not currently** part of Filmsammlung:<br>- No **watchlists** (e.g., "To Watch")<br>- No **lending tracker** (borrowed discs / due dates)<br>- No **personal editable star ratings** (only the read-only TMDB rating is shown as `XX/100`)<br>- No **TV episode or season progress tracking** (TV series can be stored as whole entries via `/tv/` link, search, or manual entry)<br>- Tip: As a workaround for notes like "Lent to …" or "Watch soon", use the **Note / custom category** field inside **Edit Entry**. |

---

## 2. Erste Schritte / Getting Started

### 2.1 Erststart & Sprachauswahl / First Run & Language Selection

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| Beim allerersten Start öffnet sich der Dialog **Sprache wählen · Choose language**:<br>1. Wähle **Deutsch (Schweiz)** (`de-CH · Standard`) oder **English** (`en · International`).<br>2. Tippe auf **Weiter** (oder **Überspringen**, um `de-CH` zu behalten).<br>3. Du kannst die Sprache jederzeit später unter **Einstellungen → Erscheinungsbild → Sprache / Language:** ändern. Sie wird sofort gespeichert und übersetzt auch die Filter, Trigger-Kategorien und Druck-/Export-Spalten. | On your very first launch, the **Sprache wählen · Choose language** dialog appears:<br>1. Choose **Deutsch (Schweiz)** (`de-CH · Standard`) or **English** (`en · International`).<br>2. Tap **Continue** (or **Skip (keep de-CH)** to keep `de-CH`).<br>3. You can change the language anytime later under **Settings → Appearance → Language:**. Changes save immediately and also update filters, trigger categories, and print/export headers. |

> `[SCREENSHOT: SC-01-language-onboarding | Sprachauswahl beim Erststart / First-run language onboarding | Callout: Highlight "Deutsch (Schweiz)", "English", "Überspringen / Skip", and "Weiter / Continue".]`

### 2.2 Optionales Cloud-Sync-Konto erstellen / Creating an Optional Cloud Sync Account

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| Scrolle ganz nach unten zum Bereich **Konto & Cloud-Sync** und tippe auf die Kopfzeile, um ihn aufzuklappen.<br>1. Tippe auf **Konto erstellen** (bzw. im Dialog **Konto & Anmeldung** auf den Tab **Neues Konto**).<br>2. Gib **Dein Name** ein.<br>3. Optional kannst du direkt einen **Benutzername** (`3–24 Zeichen`, `A–Z, 0–9, _ . -`) und ein **Passwort** (mindestens 8 Zeichen) festlegen.<br>4. Tippe auf **Konto erstellen**.<br>5. **Wichtig — Recovery-Code sichern:** Dir wird sofort ein 20-stelliger Recovery-Code angezeigt (`XXXX-XXXX-XXXX-XXXX-XXXX`). Kopiere und bewahre ihn sicher auf. Ohne E-Mail oder Google-Konto ist er deine einzige Wiederherstellungsmöglichkeit, falls du dein Passwort vergisst. | Scroll down to **Account & Cloud Sync** and tap the header to expand it.<br>1. Tap **Create account** (or open the **New account** tab inside **Account & Sign In**).<br>2. Enter **Your name**.<br>3. Optionally set a **Username** (`3–24 characters`, `A–Z, 0–9, _ . -`) and a **Password** (at least 8 characters).<br>4. Tap **Create account**.<br>5. **Important — save your recovery code:** A 20-character recovery code (`XXXX-XXXX-XXXX-XXXX-XXXX`) is shown immediately. Copy and store it safely. Without email or Google sign-in, it is your only way to recover your account if you forget your password. |

> `[SCREENSHOT: SC-13-account-recovery-code | Konto erstellt & Recovery-Code / Account created & recovery code | Callout: Highlight the warning box "Recovery-Code unbedingt sichern! / Save your recovery code!". REDACT actual recovery code, username, and account ID!]`

### 2.3 Anmelden, Passwort & Recovery-Code / Signing In, Password & Recovery Code

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| Öffne **Konto & Cloud-Sync → Anmelden** (Tab **Anmelden**):<br>- **Mit Benutzername & Passwort anmelden:** Benutzername und Passwort eingeben.<br>- **Mit Recovery-Code anmelden:** Recovery-Code einfügen und **Mit Recovery-Code anmelden** tippen.<br>- **Passwort / Benutzername / Name per Recovery-Code ändern:** Klappe diesen Bereich unterhalb der Anmeldung auf, gib deinen Recovery-Code sowie mindestens ein neues Feld ein und tippe auf **Kontodaten mit Recovery-Code aktualisieren**.<br>- **Abmelden:** Im geöffneten Dialog **Konto** tippst du auf **Abmelden (dieses Gerät)**. Deine lokalen Einträge bleiben auf dem Gerät erhalten. | Open **Account & Cloud Sync → Sign in** (**Sign in** tab):<br>- **Sign in with username & password:** Enter both fields.<br>- **Sign in with recovery code:** Paste your recovery code and tap **Sign in with recovery code**.<br>- **Reset password / username / name with recovery code:** Expand this section below the sign-in forms, enter your recovery code plus at least one updated field, and tap **Update account with recovery code**.<br>- **Sign out:** Inside the **Account** dialog, tap **Sign out (this device)**. Your local entries remain on the device. |

### 2.4 Gruppen, Einladungen & Rollen / Groups, Invites & Roles

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| Tippe unter **Konto & Cloud-Sync** auf **Gruppen & Rechte**, um gemeinsame Listen zu verwalten:<br>- **Neue Gruppe erstellen (als Group Head):** Gruppennamen eingeben (z. B. *Familie Filmsammlung*). Optional **Aktuelle X Filme direkt hochladen** anhaken und **Gruppe erstellen** tippen.<br>- **Gruppe per Code oder Link beitreten:** Einen 8-stelligen Code oder einen `https://filmsammlung.github.io/invite/...`-Link einfügen und **Beitreten** tippen. Auf Android öffnen Einladungs-Links dank Deep Link (`filmsammlung://join`) direkt die App.<br>- **Zurück zur persönlichen Cloud:** Tippe jederzeit auf **Zurück zur persönlichen Cloud (ohne Gruppe)**.<br>- **Einladungscode erstellen:** Wähle **Standard-Rolle**, **Gültigkeit** (`24 Stunden`, `7 Tage`, `30 Tage`) und **Max. Nutzungen** (`Unbegrenzt`, `1 Mal`, `5 Mal`, `10 Mal`) und tippe auf **Einladungscode generieren**.<br>- **Neue Änderungen:** Wenn jemand anderes die Gruppe bearbeitet hat, erscheint **Neue Änderungen – Aktualisieren**. | Tap **Groups & Permissions** under **Account & Cloud Sync** to manage shared lists:<br>- **Create new group (as Group Head):** Enter a name (e.g., *Family Movie Collection*). Optionally check **Upload current X movies right away** and tap **Create group**.<br>- **Join group by code or link:** Paste an 8-character code or `https://filmsammlung.github.io/invite/...` link and tap **Join**. On Android, invite links open directly in the app via deep link (`filmsammlung://join`).<br>- **Personal cloud:** Tap **Back to personal cloud (no group)** at any time.<br>- **Create invite code:** Choose **Default role**, **Validity** (`24 hours`, `7 days`, `30 days`), and **Max uses** (`Unlimited`, `1 time`, `5 times`, `10 times`), then tap **Generate invite code**.<br>- **Remote updates:** When someone else edits the group, **New changes – Refresh** appears. |

**Rollenübersicht / Role Overview:**

| Rolle / Role | Rechte (DE) | Permissions (EN) |
| :--- | :--- | :--- |
| **Group Head** | Volle Rechte: Gruppe umbenennen, löschen, Einladungen & Rollen verwalten, Einträge bearbeiten | Full control: rename/delete group, manage invites & roles, edit entries |
| **Co-Head** | Stellvertretende Verwaltung: Einträge bearbeiten, Einladungen (`Viewer`/`Editor`) & `/share/`-Links verwalten sowie `Viewer`/`Editor` anpassen (kann Gruppe nicht umbenennen/löschen und keine `Head`/`Co-Head`-Rollen vergeben oder ändern) | Deputy management: edit entries, manage `Viewer`/`Editor` invites & `/share/` links, and edit/remove `Viewer`/`Editor` members (cannot rename/delete the group, invite `Co-Head`, or modify `Head`/`Co-Head` roles) |
| **Bearbeiten / Editor** | Einträge hinzufügen, bearbeiten und löschen | Add, edit, and delete entries |
| **Nur ansehen / Viewer** | Nur-Lesen-Modus: Filtern, Suchen und Exportieren bleiben verfügbar; Änderungen sind gesperrt | Read-only mode: filtering, searching, and exporting stay available; edits are blocked |

> `[SCREENSHOT: SC-14-groups-invites-share | Gruppen, Einladungen & öffentlicher Lese-Link / Groups, invites & public read-only link | Callout: Show roles dropdown, invite generator, and read-only link section. REDACT real invite codes, member names, and share URLs!]`

### 2.5 Profil / Anzeigename anpassen / Updating Your Profile / Display Name

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| Öffne **Konto & Cloud-Sync → Konto**. Unter **Kontodaten & Passwort bearbeiten** kannst du jederzeit deinen **Anzeigename**, deinen **Benutzername** oder ein **Neues Passwort** anpassen und mit **Kontodaten speichern** übernehmen. Lässt du das Passwortfeld leer, bleibt dein bisheriges Passwort unverändert. Es gibt kein Profilbild oder Biografie-Feld. | Open **Account & Cloud Sync → Account**. Under **Edit account details & password**, you can update your **Display name**, **Username**, or **New password**, then tap **Save account details**. Leaving the password blank keeps your current password. There is no profile picture or bio field. |

---

## 3. Kernabläufe / Core Workflows

### 3.1 Einträge hinzufügen (Filme, TV-Serien, TMDB-Link & Manuell) / Adding Entries (Movies, TV Series, TMDB Link & Manual)

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| **Methode A — Titel eingeben (Filme & TV-Serien, auch mehrere Zeilen):**<br>1. Gehe zu **Filme hinzufügen**.<br>2. Tippe unter **Filmtitel (einer pro Zeile)** einen oder mehrere Titel ein.<br>3. Tipp bei Remakes oder gleichnamigen Titeln: Jahr in Klammern anhängen, z. B. `Dune (2021)` oder `Astrid (2014)`. Die Suche erkennt automatisch sowohl Filme als auch TV-Serien und bevorzugt exakte Titel-/Jahrestreffer.<br>4. Tippe auf **Suchen & hinzufügen**. Der Fortschrittsbalken zeigt den Abruf.<br><br>**Methode B — Direkter TMDB-Link (`/movie/` oder `/tv/`):**<br>Du kannst eine komplette URL von `themoviedb.org` direkt ins Eingabefeld einfügen – sowohl für Filme (z. B. `https://www.themoviedb.org/movie/9078-the-sword-in-the-stone`) als auch für Serien (z. B. `https://www.themoviedb.org/tv/100769-astrid?language=de`).<br><br>**Methode C — Manuell ohne TMDB-ID oder Poster:**<br>Tippe auf **Manuell hinzufügen** (oder im Hinweis nach fehlgeschlagener Suche auf **Manuell erfassen**). Pflichtfeld ist nur **Titel \***. Optional kannst du **Medientyp** (`Film`, `Serie / TV`, `Sonstiges`), **Jahr**, **FSK** (`unbekannt`, `Keine offizielle FSK`, `FSK 0`–`18`), **Genres**, **Regie / Creator**, **Sortierung (Regal-Fach)**, **Notiz**, **Externer Link / Referenz-URL (`https://`)**, **Poster-URL (`https://`)** und **Eigene Trigger-Hinweise** eingeben. Mit **Ohne TMDB-ID speichern** wird der Eintrag sofort angelegt (mit sauberem Platzhalter statt kaputtem Bild). | **Method A — Enter titles (movies & TV series, one or multiple lines):**<br>1. Go to **Add Movies**.<br>2. Under **Movie titles (one per line)**, type one or more titles.<br>3. Tip for remakes or identical titles: add the year in brackets, e.g. `Dune (2021)` or `Astrid (2014)`. Lookup automatically searches both movies and TV series and ranks exact title/year matches first.<br>4. Tap **Search & Add**. The progress bar shows lookup progress.<br><br>**Method B — Direct TMDB Link (`/movie/` or `/tv/`):**<br>You can paste a full `themoviedb.org` URL directly into the input box — for movies (e.g. `https://www.themoviedb.org/movie/9078-the-sword-in-the-stone`) as well as TV series (e.g. `https://www.themoviedb.org/tv/100769-astrid?language=de`).<br><br>**Method C — Add manually without TMDB ID or poster:**<br>Tap **Add Manually** (or **Add manually** inside the toast when lookup finds no match). Only **Title \*** is required. Optionally set **Media type** (`Movie`, `TV Series`, `Other`), **Year**, **FSK** (`unknown`, `No official FSK`, `FSK 0`–`18`), **Genres**, **Director / Creator**, **Shelf**, **Note**, **External link / reference URL (`https://`)**, **Poster URL (`https://`)**, and **Custom trigger notes**. Tap **Save without TMDB ID** to create the entry with a clean placeholder instead of a broken image. |

> `[SCREENSHOT: SC-15-manual-entry-relink | Manuell hinzufügen & TMDB-Verknüpfung / Manual entry & TMDB relinking | Callout: Show "Manuell hinzufügen / Add Manually" dialog with Media type ("Film / Serie / TV / Sonstiges"), FSK ("Keine offizielle FSK / No official FSK"), External URL, and the "TMDB verknüpfen" fallback badge.]`

### 3.2 Barcode & QR-Code scannen / Scanning Barcodes & QR Codes

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| Tippe unter **Filme hinzufügen** auf **Barcode & QR scannen**:<br>- **Android-App (APK):** Startet den integrierten Kamera-Scanner (EAN-13, EAN-8, UPC, QR-Codes, Code 128 u. a.) über Google Play Services – **ohne** dass du der App eine Kamera-Berechtigung erteilen musst.<br>- **Web-App:** Öffnet zuerst den Live-Kamera-Scanner im Browser (`BarcodeDetector` oder offline gebündeltes `ZXing WASM` – funktioniert auf Android, iOS/iPadOS Safari, macOS, Windows und Linux ohne Drittanbieter-CDN). Bei mehreren Kameras kannst du die Kamera wechseln; falls die Live-Kamera blockiert oder nicht verfügbar ist, stehen direkt ein **Foto aufnehmen / Bild wählen**-Fallback sowie die **manuelle Code-/Titel-Eingabe** bereit.<br>- **Nach dem Scan:** Die App prüft zuerst deine gespeicherten EAN-Zuordnungen, erkennt direkte TMDB-/IMDb-Links oder Klartext aus QR-Codes und sucht sonst online nach dem Produkt (Open Products Facts / Open Food Facts).<br>- **Falls kein Titel gefunden wurde:** Nutze **In Google nach Code suchen**, **Auf Amazon suchen** oder **Code kopieren** / **Einfügen**, trage den **Filmtitel für deine Sammlung** ein und tippe auf **Film hinzufügen**. Die Zuordnung wird lokal gespeichert (`filmsammlung_ean_map_v1`) und auch im `.json`-Backup gesichert.<br>- **Stapel-Scan:** Aktiviere **Stapel-Scan (nach Speichern sofort nächsten scannen)**. Die Taste wechselt zu **Speichern & Weiter**; ein Zähler zeigt `{count} gescannt`. Tippe auf **Fertig / Beenden**, wenn du fertig bist. | Tap **Scan Barcode & QR** under **Add Movies**:<br>- **Android App (APK):** Launches the built-in camera scanner (EAN-13, EAN-8, UPC, QR codes, Code 128, etc.) via Google Play Services — **without** asking for a camera permission.<br>- **Web App:** Opens the in-browser live camera scanner first (`BarcodeDetector` or locally bundled offline `ZXing WASM` — works across Android, iOS/iPadOS Safari, macOS, Windows, and Linux with no third-party CDN). You can switch cameras when multiple lenses are available; if live camera access is blocked or unavailable, a **Take photo / choose image** fallback and **manual code/title entry** remain directly available.<br>- **After scanning:** The app checks your saved EAN mappings first, resolves direct TMDB/IMDb URLs or plain text inside QR codes, and otherwise queries open product databases (Open Products Facts / Open Food Facts).<br>- **If no title was found:** Use **Search code on Google**, **Search on Amazon**, or **Copy** / **Paste**, type the **Movie title for your collection**, and tap **Add Movie**. The mapping is saved locally (`filmsammlung_ean_map_v1`) and included in `.json` backups.<br>- **Batch scan:** Enable **Batch scan (scan next immediately after saving)**. The button changes to **Save & Next**, and a badge counts `{count} scanned`. Tap **Done / Finish** when done. |

> `[SCREENSHOT: SC-03-barcode-scan-dialog | Barcode- & QR-Dialog mit Stapel-Scan / Barcode & QR dialog with batch scan | Callout: Show detected format badge (e.g. EAN-13), Google/Amazon helper buttons, "Stapel-Scan / Batch scan" toggle, and "Speichern & Weiter / Save & Next".]`

### 3.3 Filminformationen, Beschreibung & Trailer / Movie Info, Description & Trailers

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| Tippe bzw. klicke in der **Filmliste** direkt auf einen **Titel**, um den Dialog **Filmbeschreibung** zu öffnen. Dort findest du:<br>- Poster (bzw. Platzhalter bei Einträgen ohne Poster), Titel, Jahr, Laufzeit (`Min.`), FSK, Regal-Fach, Regie / Creator und TMDB-Bewertung (`XX/100`)<br>- **Beschreibung / Handlung** (Quelle: TMDB oder Wikipedia; fehlt die gewählte Sprache, wird automatisch auf EN bzw. DE ausgewichen und ein Hinweis angezeigt)<br>- **Trailer** (TMDB / YouTube, opt-in): **Trailer abspielen**, **Auf YouTube öffnen ↗** oder **Entfernen** (über **Einstellungen → Trailer in Filmbeschreibung anzeigen** jederzeit wieder aktivierbar). Aus Datenschutzgründen wird der YouTube-Player (`youtube-nocookie.com`) **erst nach einem Klick auf "Trailer abspielen"** geladen – beim Öffnen der Filmbeschreibung findet keine automatische Drittanbieter-Einbettung statt.<br>- Sichere Links: Einträge ohne TMDB-ID zeigen **Externen Link öffnen ↗** (sofern eine gültige `https://`-URL gespeichert ist) oder **Mit TMDB verknüpfen**.<br>- Aktionen: **Neu laden**, **Bearbeiten / Details**, **Schliessen** | Tap or click any **title** in the **Movie List** to open the **Movie Description** dialog. It displays:<br>- Poster (or placeholder for entries without one), title, year, runtime (`min`), FSK rating, shelf, director / creator, and TMDB rating (`XX/100`)<br>- **Overview / Synopsis** (Source: TMDB or Wikipedia; if missing in the active language, automatically falls back to DE or EN with a notice)<br>- **Trailer** (TMDB / YouTube, opt-in): **Watch Trailer**, **Open on YouTube ↗**, or **Remove** (re-enable anytime in **Settings → Show trailers in movie description**). For privacy-by-design, the YouTube embed (`youtube-nocookie.com`) loads **only after clicking “Watch Trailer”** — no third-party video embed is loaded automatically when opening movie details.<br>- Safe links: Manual entries without a TMDB ID show **Open external link ↗** (if a valid `https://` URL is saved) or **Link to TMDB**.<br>- Actions: **Reload**, **Edit / Details**, **Close** |

> `[SCREENSHOT: SC-05-movie-description-trailer | Filmbeschreibung mit Trailer / Movie description popup with trailer | Callout: Show synopsis, source badge (TMDB/Wikipedia), "Trailer abspielen / Watch Trailer", and "Bearbeiten / Details".]`

### 3.4 Triggerwarnungen (6 Hauptkategorien, Zählung & Details) / Trigger Warnings (6 Main Categories, Counts & Details)

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| In der **Filmliste**, im Filter **Trigger ausschliessen** sowie beim **Export / Drucken (PDF)** werden **ausschliesslich diese 6 Hauptkategorien** in der aktuellen App-Sprache angezeigt: | In the **Movie List**, in **Exclude triggers**, and when **Exporting / Printing (PDF)**, **only these 6 main categories** are shown in the active app language: |

| # | 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :---: | :--- | :--- |
| 1 | `Gewalt, Missbrauch & Kriminalität` | `Violence, Abuse & Crime` |
| 2 | `Blut, Tod & Tierleid` | `Blood, Death & Animal Harm` |
| 3 | `Psychische Gesundheit, Sucht & Medizin` | `Mental Health, Addiction & Medical` |
| 4 | `Diskriminierung, Mobbing & Konflikte` | `Discrimination, Bullying & Conflict` |
| 5 | `Krieg, Katastrophen & Unfälle` | `War, Disasters & Accidents` |
| 6 | `Horror, Sinne, Sexualität & Emotionen` | `Horror, Sensory, Sexual Content & Emotion` |

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| - **Detail-Liste öffnen:** Tippe in der Spalte **Triggerwarnungen (DoesTheDogDie)** auf **Details**. Im Dialog **Triggerwarnungen: [Titel]** siehst du den Prüfstatus (`Manuell geprüft` / `Nicht manuell geprüft`), das Abrufdatum (`Stand: ...`), alle aktiven Hauptkategorien mit Gesamtstimmen sowie die einzelnen Community-Einträge und Kommentare. Über **Auf DoesTheDogDie öffnen ↗** bzw. **Auf DoesTheDogDie suchen ↗** gelangst du direkt zur Original-Seite.<br>- **Trigger-Check & Statistik:** Die Statistikleiste unterhalb der Filter zeigt jetzt sowohl **`mit Triggerwarnungen`** als auch **`ohne Triggerwarnungen`** (eigene Trigger-Hinweise werden korrekt mitgezählt!) sowie **`Trigger fehlen`**. Tippe auf **Trigger-Check**, um die Aufschlüsselung zu sehen und fehlende Einträge direkt zu prüfen (auf Android auch im Hintergrund mit Fortschritts-Benachrichtigung und **Stoppen**-Taste). | - **Open detail list:** Tap **Details** inside the **Trigger Warnings (DoesTheDogDie)** column. The **Trigger Warnings: [Title]** dialog shows verification status (`Manually verified` / `Not manually verified`), last update date (`Updated: ...`), each active main category with total votes, and the individual community entries and comments. Use **Open movie page on DoesTheDogDie ↗** or **Search on DoesTheDogDie ↗** to jump to the original page.<br>- **Trigger check & stats:** The stats bar under the filters now displays both **`with trigger warnings`** and **`without trigger warnings`** (including custom trigger notes accurately!) plus **`triggers missing`**. Tap **Trigger check** to inspect the breakdown and check missing entries (on Android this continues in the background with a notification and **Stop** button). |

> `[SCREENSHOT: SC-06-trigger-details-dialog | Triggerwarnungen Detail-Dialog / Trigger warnings detail dialog | Callout: Show status line ("Loaded from DoesTheDogDie · Updated · verified"), grouped main category header with thumbs votes, individual trigger cards below, and "Close / Schliessen".]`

### 3.5 Suchen, Filtern, Gruppieren, Trigger ausschliessen & Sortieren / Searching, Filtering, Grouping, Excluding Triggers & Sorting

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| Alle Werkzeuge befinden sich im Bereich **Filtern & Sortieren**:<br>- **Textsuche:** `In der Liste suchen (Titel, Regie, Genre...)`<br>- **Genre- & Regal-Filter:** **Alle Genres** und **Alle Regal-Fächer**<br>- **Status-Filter (`Alle Einträge`):** `Alle Einträge`, `Manuell / Ohne TMDB-ID`, `Ohne Poster`, `TV-Serien`, `Mit TMDB-ID`, `FSK unbekannt`, `Ohne Triggerwarnungen`, `Trigger noch nicht geprüft`<br>- **FSK-Chips:** `Alle`, `FSK 0`, `FSK 6`, `FSK 12`, `FSK 16`, `FSK 18`, `Keine FSK`, `Unbekannt`<br>- **Gruppierung:** `Nicht gruppieren`, `Nach FSK gruppieren`, `Nach Genre gruppieren`, `Nach Sortierung (Regal) gruppieren`, `Nach Triggern gruppieren`, `Nach Status / Unbekannt gruppieren` (Reihenfolge: `Manuell / Ohne TMDB-ID` → `FSK unbekannt` → `Ohne Poster` → `Vollständig (TMDB)`)<br>- **Sortieren (12 Optionen):** `Titel (A-Z)`, `Titel (Z-A)`, `Jahr (neueste zuerst)`, `Jahr (älteste zuerst)`, `FSK (niedrigste zuerst)`, `FSK unbekannt zuerst`, `Sortierung (Regal-Fach)`, `Triggerwarnungen (wenigste zuerst)`, `Triggerwarnungen (meiste zuerst)`, `Ohne Triggerwarnungen zuerst` *(Reihenfolge: geprüft sauber → nicht auf DTDD gefunden → noch ungeprüft → mit Triggern, jeweils alphabetisch)*, `Manuell / Ohne TMDB-ID zuerst`, `Ohne Poster zuerst`.<br>- **Trigger ausschliessen:** Aufklappen und beliebige der 6 Hauptkategorien abwählen; **Auswahl zurücksetzen** hebt die Auswahl auf. | All controls live in **Filter & Sort**:<br>- **Text search:** `Search list (title, director, genre...)`<br>- **Genre & shelf filters:** **All genres** and **All shelves**<br>- **Status filter (`All entries`):** `All entries`, `Manual / No TMDB ID`, `Missing poster`, `TV series`, `Linked to TMDB`, `FSK unknown`, `No trigger warnings`, `Triggers not checked yet`<br>- **FSK chips:** `All`, `FSK 0`, `FSK 6`, `FSK 12`, `FSK 16`, `FSK 18`, `No FSK`, `Unknown`<br>- **Grouping:** `Do not group`, `Group by FSK`, `Group by genre`, `Group by shelf`, `Group by triggers`, `Group by status / unknown` (order: `Manual / No TMDB ID` → `FSK unknown` → `Missing poster` → `Complete (TMDB)`)<br>- **Sort (12 options):** `Title (A-Z)`, `Title (Z-A)`, `Year (newest first)`, `Year (oldest first)`, `FSK (lowest first)`, `FSK unknown first`, `Sorting (shelf)`, `Trigger warnings (fewest first)`, `Trigger warnings (most first)`, `No trigger warnings first` *(order: checked clean → not found on DTDD → unchecked → has triggers, alphabetical inside each group)*, `Manual / No TMDB ID first`, `Missing poster first`.<br>- **Exclude triggers:** Expand to toggle any of the 6 main categories off; tap **Reset selection** to clear. |

> `[SCREENSHOT: SC-04-filter-sort-trigger-exclude | Filtern, Sortieren & Trigger ausschliessen / Filter, sort & exclude triggers | Callout: Highlight status filter dropdown, FSK chips incl. "Keine FSK / No FSK" & "Unbekannt / Unknown", Sort dropdown incl. "Ohne Triggerwarnungen zuerst", and expanded "Trigger ausschliessen / Exclude triggers" chips.]`

### 3.6 Zufallsfilm & Android-Widget / Random Movie & Android Widget

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| - **In der App:** Tippe unter **Filtern & Sortieren** auf **Zufallsfilm**. Die App wählt zufällig einen Eintrag **aus deinen aktuellen Filtern** aus. Im Dialog kannst du **Neu würfeln**, **Bearbeiten / Details** öffnen oder **Schliessen**.<br>- **Android-Startbildschirm-Widget:** Füge das Widget **Zufallsfilm** über die Android-Widget-Auswahl deinem Startbildschirm hinzu. Es zeigt einen zufälligen gespeicherten Film und eine Taste **Neu** direkt auf dem Homescreen. | - **In the app:** Tap **Random Movie** under **Filter & Sort**. The app picks a random entry **from your currently active filters**. In the dialog, choose **Reroll**, **Edit / Details**, or **Close**.<br>- **Android home-screen widget:** Add the **Zufallsfilm** widget via your Android launcher's widget picker. It displays a random entry from your collection with a **Neu** button right on your home screen. |

> `[SCREENSHOT: SC-07-random-movie-and-widget | Zufallsfilm-Dialog & Android-Widget / Random Movie dialog & Android widget | Callout: Side-by-side or dual capture showing the in-app dialog ("Neu würfeln / Reroll") and the Android home-screen widget.]`

### 3.7 Fehlende Teile von Filmreihen / Missing Series Parts

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| Öffne den Bereich **Fehlende Teile von Filmreihen** und tippe auf **Filmreihen prüfen / aktualisieren**. Die App vergleicht deine Filme mit den vollständigen Kollektionen auf TMDB und zeigt für jede erkannte Reihe:<br>- **Vorhandene Teile** und Fortschritt (`{owned} von {released} Teilen vorhanden`)<br>- **Fehlende Teile** (bereits erschienen) mit direkter Taste **Hinzufügen**<br>- **Noch nicht erschienen** (kommende Titel) | Open **Missing Series Parts** and tap **Check / Refresh series**. The app compares your movies against complete TMDB collections and shows for each detected series:<br>- **Owned parts** and progress (`{owned} of {released} parts owned`)<br>- **Missing parts** (already released) with a one-tap **Add** button<br>- **Not released yet** (upcoming titles) |

> `[SCREENSHOT: SC-08-missing-series-parts | Fehlende Teile von Filmreihen / Missing series parts | Callout: Highlight progress badge ("X von Y Teilen vorhanden"), missing entries, and "Hinzufügen / Add" button.]`

### 3.8 Watchlists, Bewertungen & Verleih (Hinweis) / Watchlists, Ratings & Lending (Note)

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| - **Bewertung:** Die Spalte **Bewertung** zeigt automatisch die Community-Bewertung von TMDB (`XX/100`). Sie kann derzeit nicht manuell durch eigene Sternebewertungen überschrieben werden.<br>- **Watchlist & Verleih:** Für diese Anwendungsfälle gibt es noch keine eigenen Bereiche (siehe Abschnitt 1.5). Nutze bei Bedarf das Feld **Notiz / eigene Kategorie** (auch per Stapelbearbeitung). | - **Rating:** The **Rating** column displays TMDB's community rating (`XX/100`) automatically. It cannot currently be replaced with personal star ratings.<br>- **Watchlists & lending:** There are no dedicated modules for these yet (see Section 1.5). As a workaround, use the **Note / custom category** field (also supported in bulk edits). |

---

## 4. Bibliotheksverwaltung / Library Management

### 4.1 Eintrag bearbeiten, Anzeigename & TMDB verknüpfen / Editing an Entry, Display Name & Relinking TMDB

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| Tippe in der Spalte **Aktionen** auf das Stift-Symbol (**Bearbeiten**) – oder über **Bearbeiten / Details** in der Filmbeschreibung / im Zufallsfilm-Dialog. Im Dialog **Eintrag bearbeiten** kannst du ändern:<br>- **Titel \*** (eigener Anzeigename): Wenn ein Eintrag mit TMDB verknüpft ist, bleibt er verknüpft! Unter dem Feld erscheint **`TMDB-Titel: {title} · Eigener Anzeigename bleibt verknüpft.`** samt Taste **Zurücksetzen** (nützlich z. B. für Alternativtitel wie *Merlin und Mim* statt *Die Hexe und der Zauberer*).<br>- **Medientyp** (`Film`, `Serie / TV`, `Sonstiges`), **Jahr**, **FSK** (`unbekannt`, `Keine offizielle FSK`, `FSK 0`–`18`), **Genres (kommagetrennt)**, **Regie / Creator**, **Sortierung (Regal-Fach)**, **Notiz / eigene Kategorie**<br>- **Externer Link / Referenz-URL (`https://`)** & **Poster-URL (`https://`)**: Aus Sicherheitsgründen werden nur sichere `https://`-URLs akzeptiert. Fügst du hier eine TMDB-URL ein und speicherst, verknüpft die App den Eintrag automatisch und behält deinen eigenen Anzeigenamen.<br>- **TMDB verknüpfen / Suche wiederholen:** Suche per Titel, TMDB-ID oder TMDB-Link (`/movie/...` oder `/tv/...`). Mit **Nur fehlende Felder ergänzen (Regal, Notiz & Trigger behalten)** überschreibst du keine eigenen Eingaben.<br>- **Triggerwarnungen (DoesTheDogDie):** Einzelne Trigger per Häkchen ausblenden, **Eigene Trigger-Hinweise (kommagetrennt)** pflegen, **DoesTheDogDie-Link manuell festlegen**, neu laden und **Trigger manuell geprüft** anhaken.<br>Zum Schluss auf **Speichern** tippen. | Tap the edit icon (**Edit**) in the **Actions** column — or tap **Edit / Details** from Movie Description or Random Movie. In **Edit Entry**, you can change:<br>- **Title \*** (custom display name): Linked entries stay linked to TMDB! A hint reads **`TMDB title: {title} · Custom display name stays linked.`** with a **Reset** button (ideal for alternate regional titles such as *Merlin und Mim* vs. *Die Hexe und der Zauberer*).<br>- **Media type** (`Movie`, `TV Series`, `Other`), **Year**, **FSK** (`unknown`, `No official FSK`, `FSK 0`–`18`), **Genres (comma-separated)**, **Director / Creator**, **Shelf**, **Note / custom category**<br>- **External link / reference URL (`https://`)** & **Poster URL (`https://`)**: Only secure `https://` URLs are allowed. Pasting a TMDB URL here and saving automatically links the entry while keeping your custom display name.<br>- **Link to TMDB / Retry Lookup:** Search by title, TMDB ID, or TMDB URL (`/movie/...` or `/tv/...`). Check **Fill missing fields only (keep shelf, note & triggers)** to preserve your own edits.<br>- **Trigger Warnings (DoesTheDogDie):** Uncheck false-positive triggers, edit **Custom trigger notes (comma-separated)**, set a **DoesTheDogDie link manually**, reload triggers, and mark **Triggers manually verified**.<br>Finish by tapping **Save**. |

### 4.2 Mehrfachauswahl & Stapelbearbeitung / Multi-Select & Bulk Action Bar

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| Setze Häkchen bei mehreren Einträgen (oder oben im Tabellenkopf, um alle sichtbaren Einträge auszuwählen). Am unteren Rand erscheint die Leiste **Stapelbearbeitung**:<br>- **Regal-Fach:** `Unverändert`, bestehendes Fach oder `+ Eigenes Fach eingeben...`<br>- **FSK:** `Unverändert`, `FSK 0`–`18`, `Keine offizielle FSK` oder `Unbekannt`<br>- **Notiz:** `Unverändert`, `Anhängen` oder `Ersetzen`<br>- Aktionen: **Auswahl drucken / PDF**, **Änderungen anwenden**, **Trigger neu laden**, **Auswahl aufheben** | Select checkboxes next to multiple entries (or the header checkbox for all visible entries). The contextual **Bulk Action Bar** appears at the bottom:<br>- **Shelf:** `Unchanged`, an existing shelf, or `+ Enter custom shelf...`<br>- **FSK:** `Unchanged`, `FSK 0`–`18`, `No official FSK`, or `Unknown`<br>- **Note:** `Unchanged`, `Append`, or `Replace`<br>- Actions: **Print / PDF selection**, **Apply changes**, **Reload triggers**, **Clear selection** |

> `[SCREENSHOT: SC-09-edit-movie-and-bulk-bar | Eintrag bearbeiten & Stapelbearbeitung / Edit Entry dialog & bulk action bar | Callout: Show TMDB custom-title hint with "Zurücksetzen / Reset", "TMDB verknüpfen" box, and bottom bulk bar controls incl. "Keine offizielle FSK".]`

### 4.3 Regal-Fächer verwalten / Managing Shelf Categories

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| Öffne **Einstellungen → Sortierung & Gruppierung → Regal-Fächer (Sortierkategorien)**. Standardmässig sind 16 Fächer vordefiniert (`Fantasy`, `Thriller`, `Hero`, `Drama`, `Sci-Fi`, `Action`, `Adventure`, `Comedy`, `Utopia/Distopia`, `Romance`, `Anime`, `Krimi`, `Biographie`, `Western`, `Kinder`, `RomCom`).<br>- Auf einen Namen klicken: umbenennen<br>- **+ Neues Fach hinzufügen**: neues Fach anlegen<br>- `×`: Fach entfernen | Open **Settings → Sorting & Grouping → Shelves (sorting categories)**. 16 shelves are preconfigured by default (`Fantasy`, `Thriller`, `Hero`, `Drama`, `Sci-Fi`, `Action`, `Adventure`, `Comedy`, `Utopia/Distopia`, `Romance`, `Anime`, `Krimi`, `Biographie`, `Western`, `Kinder`, `RomCom`).<br>- Click a name: rename it<br>- **+ Add new shelf**: add a new bin<br>- `×`: remove a shelf |

### 4.4 Duplikate entfernen, Fehlende Infos & Liste leeren / Duplicates, Refetching & Clear List

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| Unter **Filtern & Sortieren** stehen folgende Pflege-Aktionen bereit:<br>- **Fehlende Infos neu suchen:** Sucht fehlende Metadaten / FSK-Freigaben nach.<br>- **Duplikate entfernen:** Erkennt und bereinigt doppelt vorhandene Einträge.<br>- **Liste leeren:** Löscht nach einer Sicherheitsabfrage alle Einträge. Danach erscheint 10 Sekunden lang ein Toast mit der Taste **Rückgängig**, um die Liste sofort wiederherzustellen. | Under **Filter & Sort**, these maintenance actions are available:<br>- **Refetch missing info:** Retries lookups for missing metadata / FSK ratings.<br>- **Remove duplicates:** Detects and removes duplicate entries.<br>- **Clear list:** Removes all entries after confirmation. A toast with an **Undo** (`Rückgängig`) button stays visible for 10 seconds to restore them immediately. |

### 4.5 Liste importieren (Smart-Import) / Importing Lists (Smart Import)

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| 1. Tippe unter **Filme hinzufügen** auf **Liste importieren (.xlsx)**. Unterstützte Dateiformate: `.xlsx`, `.xls`, `.csv`, `.txt`.<br>2. Es öffnet sich der Dialog **Import-Vorschau (Smart-Import)** (Dry-Run vor dem eigentlichen Import).<br>3. Wähle deine **API-Sparoptionen**:<br>   - **TMDB/FSK nur für unvollständige Zeilen laden (vollständige lokal übernehmen)**<br>   - **DoesTheDogDie-Trigger zusätzlich abrufen (nur wenn in Datei fehlend)**<br>   - **Bereits vorhandene Duplikate überspringen**<br>4. Prüfe die Vorschautabelle (`Titel`, `Jahr`, `FSK`, `Regal-Fach`, `Trigger`, `Status`) und wähle Zeilen über **Alle auswählen** / **Keine auswählen** oder einzelne Häkchen aus.<br>5. Tippe auf **Import starten**. | 1. Tap **Import list (.xlsx)** under **Add Movies**. Supported formats: `.xlsx`, `.xls`, `.csv`, `.txt`.<br>2. The **Import Preview (Smart Import)** dialog opens (dry run before saving).<br>3. Adjust **API saving options**:<br>   - **Only fetch TMDB/FSK for incomplete rows (keep complete rows local)**<br>   - **Also fetch DoesTheDogDie triggers (only if missing in file)**<br>   - **Skip existing duplicates**<br>4. Review the preview table (`Title`, `Year`, `FSK`, `Shelf`, `Triggers`, `Status`) and toggle rows using **Select all** / **Select none** or individual checkboxes.<br>5. Tap **Start import**. |

> `[SCREENSHOT: SC-10-smart-import-preview | Smart-Import-Vorschau / Smart Import preview dialog | Callout: Highlight the 3 API-saving checkboxes, status column, and "Import starten / Start import".]`

### 4.6 Export & Drucken / PDF (inkl. TMDB-Link & QR-Code) / Export & Print / PDF (incl. TMDB Link & QR Code)

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| Über **Als Excel exportieren**, **Als CSV exportieren** oder **Drucken / PDF** öffnest du den **Export- & Druck-Konfigurator**:<br>- **Ausgabeformat:** `Excel (.xlsx)`, `CSV (.csv, Semikolon)` oder `Drucken / PDF`<br>- **Auswahl / Bereich:** `Alle Filme`, `Nur aktuell gefilterte Filme` oder `Nur ausgewählte Filme (X)`<br>- **Sortierung (10 Optionen):** Titel, Jahr, FSK, `FSK unbekannt zuerst`, Regal-Fach, Trigger (meiste/wenigste zuerst), `Ohne Triggerwarnungen zuerst`, `Manuell / Ohne TMDB-ID zuerst`, `Ohne Poster zuerst`<br>- **Druck- & PDF-Optionen** (bei `Drucken / PDF`):<br>  - **Gruppierung:** Nicht gruppieren, Regal-Fach, FSK, Genre oder **Nach Status / Unbekannt gruppieren**<br>  - **Poster-Vorschaubilder mitdrucken**<br>  - **TMDB-QR-Code mitdrucken:** Erzeugt offline einen scharfen SVG-QR-Code in der Spalte **TMDB-QR**. Bei verknüpften Filmen und Serien führt er direkt zu `themoviedb.org/movie/<id>` bzw. `/tv/<id>`; ohne TMDB-ID wird automatisch ein sicherer externer Link oder eine TMDB-Suche verwendet.<br>- **Spalten / Informationen auswählen (16 Optionen):** `Titel`, `Originaltitel`, `Jahr`, `FSK`, `Genres`, `Regie`, `Laufzeit (Min.)`, `Bewertung`, `Sortierung (Regal-Fach)`, `Filmreihe / Serie (inkl. fehlende Teile)`, `Notiz`, `Triggerwarnungen (6 Hauptkategorien)`, `Trigger-Prüfstatus`, `DoesTheDogDie-Link`, `TMDB-Link`, `Datenquelle`.<br>- **Triggerwarnungen im Export/PDF:** Zeigen **nur die 6 Hauptkategorien** (ohne Zähler oder Einzelnotizen) in der aktuellen App-Sprache (`de-CH` oder `en`). | Use **Export as Excel**, **Export as CSV**, or **Print / PDF** to open the **Export & Print Configurator**:<br>- **Output format:** `Excel (.xlsx)`, `CSV (.csv, semicolon)`, or `Print / PDF`<br>- **Selection / Scope:** `All movies`, `Filtered movies only`, or `Selected movies only (X)`<br>- **Sorting (10 options):** Title, Year, FSK, `FSK unknown first`, Shelf, Triggers (most/fewest first), `No trigger warnings first`, `Manual / No TMDB ID first`, `Missing poster first`<br>- **Print & PDF Options** (visible when `Print / PDF` is selected):<br>  - **Grouping:** None, Shelf, FSK, Genre, or **Group by status / unknown**<br>  - **Include poster thumbnails**<br>  - **Include TMDB QR code:** Generates an offline crisp SVG QR code in the **TMDB QR** column. For linked movies and TV series it opens `themoviedb.org/movie/<id>` or `/tv/<id>`; without a TMDB ID it falls back safely to the external URL or a TMDB search link.<br>- **Choose columns / information (16 options):** `Title`, `Original title`, `Year`, `FSK`, `Genres`, `Director`, `Runtime (min)`, `Rating`, `Shelf`, `Series (incl. missing parts)`, `Note`, `Trigger warnings (6 main categories)`, `Trigger verification status`, `DoesTheDogDie link`, `TMDB Link`, `Data source`.<br>- **Trigger warnings in export/PDF:** Show **strictly the 6 main category names** (no counts or extra notes) in the current app language (`de-CH` or `en`). |

> `[SCREENSHOT: SC-11-export-print-tmdb-qr | Export- & Druck-Konfigurator mit TMDB-QR-Code / Export & Print Configurator with TMDB QR code | Callout: Select "Drucken / PDF", show "TMDB-QR-Code mitdrucken / Include TMDB QR code" checkbox, new sort/group options, and "Triggerwarnungen (6 Hauptkategorien)".]`

### 4.7 Sammlung sichern & laden (.json) / Saving & Loading Backups (.json)

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| - **Backup erstellen:** Tippe unter **Filme hinzufügen** auf **Sammlung speichern (.json)**. Die Datei (`filmsammlung_YYYY-MM-DD.json`, Version 2) enthält alle Einträge (inkl. manueller Einträge, Medientyp, `tmdbTitle` und eigener Anzeigenamen), deine **Barcode-Zuordnungen** und deine **Regal-Fächer**.<br>- **Backup wiederherstellen:** Tippe auf **Sammlung laden (.json)**. Vorhandene Einträge werden nach Bestätigung ersetzt (Legacy-V1-Dateien als reines Array werden weiterhin unterstützt).<br>- **Wichtig für Android:** Da `allowBackup="false"` gesetzt ist, sichert Android die App-Daten nicht automatisch in der Google-Cloud. Nutze regelmässig `.json`-Backups oder das optionale Cloud-Sync-Konto. | - **Create backup:** Tap **Save collection (.json)** under **Add Movies**. The file (`filmsammlung_YYYY-MM-DD.json`, version 2) includes all entries (including manual entries, media type, `tmdbTitle`, and custom display names), your **barcode mappings**, and your **shelf categories**.<br>- **Restore backup:** Tap **Load collection (.json)**. Existing entries are replaced after confirmation (legacy V1 array JSON files remain supported).<br>- **Important for Android:** Because `allowBackup="false"` is enabled, Android does not back up app data to Google Drive automatically. Use `.json` backups regularly or enable optional Cloud Sync. |

### 4.8 Öffentlicher Lese-Link (/share/) / Public Read-Only Link (/share/)

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| Unter **Konto & Cloud-Sync → Gruppen & Rechte** findest du den Bereich **Öffentlicher Lese-Link (ohne Konto)**. Damit können Freunde deine Liste im Browser unter `https://filmsammlung.github.io/share/` ansehen (inklusive Suche und Filter), ohne ein Konto zu erstellen. Links sind jederzeit widerrufbar. Hinweis: Die Verfügbarkeit hängt von der Serverkonfiguration ab – falls die Funktion noch nicht freigeschaltet ist, zeigt die App einen entsprechenden Hinweis an. | Inside **Account & Cloud Sync → Groups & Permissions**, you will find **Public read-only link (no account)**. Friends can browse your list at `https://filmsammlung.github.io/share/` (with search and filters) without creating an account. Links can be revoked anytime. Note: Availability depends on the server configuration — if the feature is not yet enabled, the app displays an activation notice. |

---

## 5. Einstellungen, Datenschutz & Fehlerbehebung / Settings, Privacy & Troubleshooting

### 5.1 Übersicht aller Einstellungen / Overview of All Settings

Klappe den Bereich **Einstellungen** auf. Alle Änderungen werden sofort gespeichert:

| Bereich / Section | Einstellung (DE) | Setting (EN) | Standard / Default |
| :--- | :--- | :--- | :--- |
| **Erscheinungsbild / Appearance** | `Sprache / Language:` | `Language:` | `Deutsch (Schweiz)` (`de-CH`) |
| | `Design:` (`Automatisch (System)`, `Hell`, `Dunkel`) | `Theme:` (`Automatic (System)`, `Light`, `Dark`) | `auto` |
| **Sortierung & Gruppierung / Sorting & Grouping** | `Regal-Fächer (Sortierkategorien)` | `Shelves (sorting categories)` | 16 Fächer / shelves |
| | `Standard-Sortierung:` (inkl. `FSK unbekannt zuerst`, `Ohne Triggerwarnungen zuerst`, `Manuell / Ohne TMDB-ID zuerst`, `Ohne Poster zuerst`) | `Default sort:` (incl. `FSK unknown first`, `No trigger warnings first`, `Manual / No TMDB ID first`, `Missing poster first`) | `Titel (A-Z)` (`title-asc`) |
| | `Standard-Gruppierung:` (inkl. `Nach Status / Unbekannt`) | `Default grouping:` (incl. `By status / unknown`) | `Nicht gruppieren` |
| | `Unbekannte FSK sortieren:` (`Am Ende`, `Am Anfang`, `In der Mitte (als 99)`) | `Sort unknown FSK:` (`At the end`, `At the beginning`, `In the middle (as 99)`) | `Am Ende` (`end`) |
| | `Sortiersprache:` (`Deutsch (de-CH)`, `Englisch`) | `Sort locale:` (`Deutsch (de-CH)`, `English`) | `de` |
| **Import & Export** | `Nach Hinzufügen automatisch sortieren` | `Automatically sort after adding` | Aktiv / On (`true`) |
| | `Beim Import erste Zeile als Header überspringen` | `Skip first row as header when importing` | Aus / Off (`false`) |
| | `Import-Spalte:` (`Spalte 1 (A)`, `2 (B)`, `3 (C)`) | `Import column:` (`Column 1 (A)`, `2 (B)`, `3 (C)`) | `Spalte 1 (A)` (`0`) |
| | `Export-Bereich:` (`Alle Filme`, `Nur gefilterte Filme`) | `Export scope:` (`All movies`, `Filtered movies only`) | `Alle Filme` (`all`) |
| | `Export-Sortierung:` (10 Optionen) | `Export sort:` (10 options) | `Titel (A-Z)` |
| | `Bei Duplikaten:` (`Überspringen`, `Ersetzen`) | `On duplicates:` (`Skip`, `Replace`) | `Überspringen` (`skip`) |
| **API & Leistung / API & Performance** | `Bevorzugte Datenquelle:` (`Automatisch (TMDB → Wikidata)`, `Nur TMDB`, `Nur Wikidata`) | `Preferred data source:` (`Automatic (TMDB → Wikidata)`, `TMDB only`, `Wikidata only`) | `auto` |
| | `Pause zwischen Anfragen (ms):` (`Schnell (100ms)`, `Normal (300ms)`, `Langsam (500ms)`) | `Delay between requests (ms):` (`Fast (100ms)`, `Normal (300ms)`, `Slow (500ms)`) | `Normal (300ms)` |
| | `Fehlende FSK-Daten automatisch nachsuchen` | `Automatically refetch missing FSK data` | Aus / Off (`false`) |
| | `Trailer in Filmbeschreibung anzeigen (TMDB / YouTube)` | `Show trailers in movie description (TMDB / YouTube)` | Aktiv / On (`true`) |
| **Entwickler-Protokoll / Developer Log** | `Request/Response-Terminal anzeigen` | `Show Request/Response terminal` | Aus / Off (`false`) |

### 5.2 DoesTheDogDie-Limits & Übersetzungscache / DoesTheDogDie Limits & Translation Cache

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| - **Max. Anfragen pro Minute:** Standard `10` (Bereich `1–60`).<br>- **Max. Anfragen pro Monat:** Standard `1000`. Die Statuszeile zeigt verbleibende und verbrauchte Anfragen.<br>- **Monatszähler zurücksetzen:** Setzt den lokalen Zähler zurück (entfernt keine serverseitigen Limits von DoesTheDogDie!).<br>- **Trigger für alle Filme neu laden** / **Restliche Filme prüfen:** Aktualisiert alle oder nur bisher ungeprüfte Filme.<br>- **Trigger-Übersetzungscache (de-CH):** Zeigt die Anzahl lokal gespeicherter Übersetzungen. Du kannst ihn über **Übersetzungen exportieren (.json)**, **Übersetzungen importieren (.json)** und **Cache leeren** verwalten. | - **Max requests per minute:** Default `10` (range `1–60`).<br>- **Max requests per month:** Default `1000`. The status line displays remaining and used requests.<br>- **Reset monthly counter:** Resets your local counter (does not lift server-side DoesTheDogDie limits!).<br>- **Reload triggers for all movies** / **Check remaining movies:** Refreshes all movies or only unchecked ones.<br>- **Trigger translation cache (de-CH):** Shows how many cached translations are stored locally. Manage it with **Export translations (.json)**, **Import translations (.json)**, and **Clear cache**. |

> `[SCREENSHOT: SC-12-settings-dtdd-cache | Einstellungen, DTDD-Limits & Übersetzungscache / Settings, DTDD limits & translation cache | Callout: Show Appearance, Shelf categories, DoesTheDogDie usage status, and translation cache buttons.]`

### 5.3 Datenschutz, Verschlüsselung & Kontolöschung / Privacy, Encryption & Account Deletion

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| - **Keine Werbung & kein Tracking:** Keine Werbe-SDKs, keine Analyse-Tracker.<br>- **Verschlüsselung:** Alle Übertragungen laufen per **HTTPS/TLS** über abgesicherte Cloudflare Workers (API-Keys liegen ausschliesslich serverseitig). Im optionalen Cloud-Sync werden Daten mit **AES-GCM** verschlüsselt gespeichert, Suchindizes mit **HMAC-SHA256** geschützt und Passwörter/Recovery-Codes mit **PBKDF2** gehasht.<br>- **Externe Dienste:** Cloudflare Workers & D1, TMDB (Metadaten & Poster), DoesTheDogDie (Trigger), Wikidata/Wikipedia (Fallback), Open Products/Food Facts (optionale EAN-Suche), YouTube (bei Klick auf Trailer). Excel-Dateien (`.xlsx`) und TMDB-QR-Codes werden **rein lokal** im Gerät erstellt.<br>- **Datenschutzerklärung:** `https://filmsammlung.github.io/privacy/`<br>- **Konto dauerhaft löschen:** Entweder in der App unter **Konto & Cloud-Sync → Konto → Konto dauerhaft löschen** oder ohne App im Browser unter `https://filmsammlung.github.io/delete-account/` (per Recovery-Code oder Benutzername & Passwort). Lokale Einträge bleiben dabei erhalten; lösche sie bei Bedarf über **Liste leeren** oder durch Deinstallation der App. | - **No ads & no tracking:** No advertising SDKs or analytics trackers.<br>- **Encryption:** All network requests use **HTTPS/TLS** via secured Cloudflare Workers (API keys are strictly server-side). Optional Cloud Sync encrypts stored data with **AES-GCM**, protects lookup indexes with **HMAC-SHA256**, and hashes passwords/recovery codes with **PBKDF2**.<br>- **External services:** Cloudflare Workers & D1, TMDB (metadata & posters), DoesTheDogDie (triggers), Wikidata/Wikipedia (fallback), Open Products/Food Facts (optional EAN lookup), YouTube (when you tap a trailer). Excel files (`.xlsx`) and TMDB QR codes are generated **100% locally** on your device.<br>- **Privacy Policy:** `https://filmsammlung.github.io/privacy/`<br>- **Permanently delete account:** Either inside the app via **Account & Cloud Sync → Account → Permanently delete account** or in any browser at `https://filmsammlung.github.io/delete-account/` (using your recovery code or username & password). Local entries stay intact; remove them with **Clear list** or by uninstalling the app. |

### 5.4 Häufige Fragen (FAQ) & Fehlerbehebung / FAQ & Troubleshooting

| Problem / Frage | 🇩🇪 Lösung (`de-CH`) | 🇬🇧 Solution (`en`) |
| :--- | :--- | :--- |
| **Falscher Eintrag oder nicht gefunden** | Jahr in Klammern anhängen (z. B. `Dune (2021)`, `Astrid (2014)`), eine direkte `themoviedb.org/movie/...`- oder `/tv/...`-URL einfügen oder **Manuell hinzufügen** nutzen. | Add the year in brackets (e.g. `Dune (2021)`, `Astrid (2014)`), paste a direct `themoviedb.org/movie/...` or `/tv/...` URL, or use **Add Manually**. |
| **Alternativen deutschen Titel behalten** | Im Dialog **Eintrag bearbeiten** einfach den gewünschten **Titel** ändern und speichern. Die TMDB-Verknüpfung bleibt erhalten; mit **Zurücksetzen** kehrst du zum TMDB-Titel zurück. | In **Edit Entry**, simply change the **Title** and save. The TMDB link stays intact; use **Reset** to revert to the TMDB title anytime. |
| **FSK fehlt oder existiert nicht offiziell** | Wähle im Status-Filter `FSK unbekannt` oder sortiere nach `FSK unbekannt zuerst`. Hat ein Titel gar keine FSK-Prüfung, wähle unter **Eintrag bearbeiten** (oder Stapelbearbeitung) **`Keine offizielle FSK`**. | Filter by `FSK unknown` or sort by `FSK unknown first`. If a title genuinely has no German FSK rating, select **`No official FSK`** in **Edit Entry** (or Bulk Edit). |
| **Einträge ohne Triggerwarnungen finden** | Wähle im Status-Filter **`Ohne Triggerwarnungen`** (oder **`Trigger noch nicht geprüft`**) oder sortiere nach **`Ohne Triggerwarnungen zuerst`**. Die Statistikleiste zeigt ebenfalls die genaue Anzahl an. | Set the status filter to **`No trigger warnings`** (or **`Triggers not checked yet`**) or sort by **`No trigger warnings first`**. The stats bar shows the exact count too. |
| **"DoesTheDogDie-Limit erreicht (429)" / Monatslimit** | Warte einige Minuten und senke ggf. `Max. Anfragen pro Minute`. Nutze beim Import die API-Sparoptionen. Beim Monatslimit erst nächsten Monat fortfahren oder den lokalen Zähler sowie das Budget in den Einstellungen prüfen; vorgelagerte Tages-/Minutenlimits von DoesTheDogDie bleiben davon unabhängig. | Wait a few minutes and lower **Max requests per minute** if needed. Use API-saving options during import. For the monthly limit, wait until next month or check your local counter and budget in Settings; upstream DoesTheDogDie rate caps still apply. |
| **"Nur-Lesen-Modus" / keine Änderungen möglich** | Du befindest dich in einer Gruppe mit der Rolle **Nur ansehen** (`Viewer`). Bitte den **Group Head**, deine Rolle anzupassen, oder wechsle zu **Persönliche Cloud**. | You are in a group with the **Viewer** role. Ask the **Group Head** to change your role, or switch back to **Personal cloud**. |
| **Anmelde-/Sync-Fehler (HTTP 401, 403, 404, 409, 410)** | `401`: Sitzung abgelaufen / Zugangsdaten falsch. `403`: fehlende Gruppenrechte. `404`: Eintrag/Einladung abgelaufen. `409`: Benutzername bereits vergeben. `410`: Einladungscode maximal oft genutzt. Prüfe bei Serverfehlern auch `https://filmsammlung.github.io/#status`. | `401`: Session expired / invalid credentials. `403`: missing group permissions. `404`: entry/invite expired. `409`: username already taken. `410`: invite reached max uses. For server issues, check `https://filmsammlung.github.io/#status`. |
| **Passwort vergessen** | Öffne **Anmelden → Passwort / Benutzername / Name per Recovery-Code ändern**, gib deinen 20-stelligen Recovery-Code ein und setze ein neues Passwort. Ohne Recovery-Code wende dich an den Support. | Open **Sign in → Reset password / username / name with recovery code**, enter your 20-character recovery code, and set a new password. Without a recovery code, contact support. |
| **Kein QR-Code auf dem PDF-Ausdruck** | Öffne **Drucken / PDF**, wähle als Ausgabeformat **Drucken / PDF** und aktiviere ausdrücklich **TMDB-QR-Code mitdrucken**. | Open **Print / PDF**, select the **Print / PDF** output format, and explicitly check **Include TMDB QR code**. |
| **Web-App zeigt ältere Version nach Update** | Seite hart neu laden (Browser-Refresh / Tab schliessen und neu öffnen), damit der Service Worker (`filmsammlung-app-v26`) aktualisiert wird. | Hard-refresh the page (or close and reopen the tab) so the Service Worker (`filmsammlung-app-v26`) updates to the latest version. |
| **Barcode-Kamera öffnet sich im Browser nicht** | Prüfe, ob die Seite über **HTTPS** (oder `localhost`) geöffnet ist und die **Kamera-Berechtigung** für den Browser bzw. die installierte PWA erlaubt wurde (unter iOS/macOS Safari: *Einstellungen → Kamera*; unter Android/Desktop: Schloss-/Kamera-Symbol in der Adressleiste). Falls eine andere App die Kamera nutzt oder kein Kamerazugriff erlaubt ist, tippe im Scanner auf **Foto aufnehmen / Bild wählen** oder **Code manuell eingeben**. | Verify the page is loaded over **HTTPS** (or `localhost`) and **camera permission** is allowed for your browser or installed PWA (in iOS/macOS Safari: *Settings → Camera*; on Android/Desktop: lock/camera icon in the address bar). If another app holds the camera or access is blocked, use **Take photo / choose image** or **Enter code manually** right inside the scanner. |
| **APK-Update schlägt fehl / "Update failed"** | Stelle sicher, dass die neue APK aus derselben Download-Quelle stammt und mit demselben Signaturschlüssel signiert wurde wie die installierte Version. Sichere vorher vorsorglich eine `.json`-Datei und prüfe freien Speicherplatz. | Ensure the new APK comes from the same distribution channel and is signed with the same signing key as the installed version. Export a `.json` backup first and check available storage. |
| **Diagnose für Support / Entwickler** | Aktiviere bei Bedarf **Einstellungen → Entwickler-Protokoll → Request/Response-Terminal anzeigen**, tippe auf **Kopieren** und sende relevante Zeilen (ohne Passwörter/Recovery-Code!) an den Support. | If requested by support, enable **Settings → Developer Log → Show Request/Response terminal**, tap **Copy**, and share relevant lines (remove any passwords/recovery codes first!). |

### 5.5 Support & Kontakt / Support & Contact

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| - **E-Mail (Support, Datenschutz & Kontolöschung):** `filmsammlung@bluewin.ch`<br>- **Cloud-Status prüfen:** `https://filmsammlung.github.io/#status`<br>- **Datenschutzerklärung:** `https://filmsammlung.github.io/privacy/`<br>- **Kontolöschung (ohne App):** `https://filmsammlung.github.io/delete-account/`<br>- Anfragen zur Kontolöschung werden laut Datenschutzerklärung so rasch wie möglich (spätestens innert 30 Tagen) bearbeitet. | - **Email (support, privacy & account deletion):** `filmsammlung@bluewin.ch`<br>- **Live Cloud Status:** `https://filmsammlung.github.io/#status`<br>- **Privacy Policy:** `https://filmsammlung.github.io/privacy/`<br>- **Account Deletion (no app):** `https://filmsammlung.github.io/delete-account/`<br>- Per the Privacy Policy, deletion requests are processed as quickly as possible (within 30 days at the latest). |

---

## 6. Anhang: Checkliste für Screenshots / Appendix: Screenshot Capture Checklist

Diese Checkliste deckt **jeden `[SCREENSHOT: ...]`-Platzhalter** dieses Handbuchs 1:1 ab.  
This checklist maps 1:1 to **every `[SCREENSHOT: ...]` placeholder** in this manual.

### Allgemeine Aufnahme-Vorgaben / Global Capture Guidelines

- **Geräterahmen / Device frames:** Smartphone **Android Phone (z. B. Pixel 8/9)** im Hochformat (`9:16` / `1080×2400 px`, `2x/3x` DPI) für APK-Aufnahmen; Desktop **Browser-Fenster** (`1440×900 px` oder `1920×1080 px`, ohne Lesezeichenleiste/Tabs) für Web-App-Aufnahmen.
- **Erscheinungsbild / Theme:** Standardmässig **Hell (`Light`)** für Print/PDF-Handbuch; optional zusätzlich **Dunkel (`Dark`)** für digitale Hilfe. Keine System-Benachrichtigungen in der Statusleiste (ausser bei Trigger-Check-Hintergrunddienst).
- **Sprachpaare / Languages:** Wenn Screenshots zweisprachig gepflegt werden, jeweils eine `de-CH`- und eine `en`-Version mit Dateisuffix `-de.png` / `-en.png` ablegen.
- **Zu schwärzen / Redact before publishing:** Echte Benutzernamen, Konto-IDs (`user_id`), **20-stellige Recovery-Codes**, **8-stellige Einladungscodes / Invite-Links**, **öffentliche Lese-Link-Tokens (`/share/...`)**, persönliche Notizen sowie E-Mail-Adressen oder fremde Telefonnummern in Benachrichtigungen.

### Einzel-Checkliste / Capture List (15 Captures)

| ID | Bildschirm / Screen | Gerät / Frame | Auflösung / Resolution | Modus / Theme | Schwärzen / Redact | Hinweise / State |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `SC-01-language-onboarding` | Sprache wählen (Erststart) | Android Phone + Desktop Web | `1080×2400` / `1440×900` | Light | — | Frischer Start ohne gespeichertes `filmsammlung_lang` |
| `SC-02-overview-home` | Hauptansicht mit 6–10 Beispiel-Einträgen | Android Phone + Desktop Web | `1080×2400` / `1440×900` | Light & Dark | Persönliche Notizen | Zeigt FSK-Legende, `Manuell hinzufügen`, Filter, Statistik (`ohne Triggerwarnungen`) |
| `SC-03-barcode-scan-dialog` | Barcode / QR-Code Dialog | Android Phone | `1080×2400` | Light | — | Nach Test-Scan mit aktivem **Stapel-Scan** & `1 gescannt` |
| `SC-04-filter-sort-trigger-exclude` | Filter, Status, Sortierung & Trigger ausschliessen | Desktop Web (+ Mobile optional) | `1440×900` | Light | — | Status-Dropdown, Chips inkl. `Keine FSK` & `Unbekannt`, Trigger-Panel aufgeklappt |
| `SC-05-movie-description-trailer` | Filmbeschreibung mit Trailer | Android Phone + Desktop Web | `1080×2400` / `1440×900` | Light | — | Eintrag mit Poster, Beschreibung, FSK und YouTube-Trailer |
| `SC-06-trigger-details-dialog` | Triggerwarnungen Detail-Dialog | Android Phone | `1080×2400` | Light & Dark | — | Eintrag mit bestätigten Triggern + Einzel-Karten sichtbar |
| `SC-07-random-movie-and-widget` | Zufallsfilm-Dialog & Startbildschirm-Widget | Android Phone | `1080×2400` | Light | Persönliche Wallpaper-Infos | Zwei Teilbilder oder Collage: Dialog + Homescreen-Widget |
| `SC-08-missing-series-parts` | Fehlende Teile von Filmreihen | Desktop Web (+ Mobile optional) | `1440×900` | Light | — | Mind. 1 unvollständige Reihe mit **Hinzufügen**-Taste |
| `SC-09-edit-movie-and-bulk-bar` | Eintrag bearbeiten & Stapelbearbeitung | Desktop Web | `1440×900` | Light | Eigene Notizen | Custom-Titel-Hinweis mit `Zurücksetzen` + Bulk-Bar sichtbar |
| `SC-10-smart-import-preview` | Import-Vorschau (Smart-Import) | Desktop Web | `1440×900` | Light | Private Dateipfade | Beispiel-Excel geladen mit mind. 1 Duplikat & 1 unvollständiger Zeile |
| `SC-11-export-print-tmdb-qr` | Export- & Druck-Konfigurator + PDF-Vorschau | Desktop Web | `1440×900` | Light | — | Format `Drucken / PDF`, **TMDB-QR-Code mitdrucken** an, Spalte `TMDB-Link` an |
| `SC-12-settings-dtdd-cache` | Einstellungen (DTDD-Limits & Cache) | Desktop Web (+ Mobile optional) | `1440×900` | Light | — | **Einstellungen** aufgeklappt, Fokus auf DTDD & Cache |
| `SC-13-account-recovery-code` | Konto erstellt / Recovery-Code | Android Phone oder Desktop Web | `1080×2400` / `1440×900` | Light | **Recovery-Code, Benutzername, Konto-ID** | Warnbanner deutlich sichtbar, Testkonto nutzen |
| `SC-14-groups-invites-share` | Gruppen, Einladungen & `/share/` | Desktop Web | `1440×900` | Light | **Einladungscode/-Link, Mitgliedernamen, Share-Token** | Mit Demo-Gruppe (`Group Head`) und 1 offener Einladung |
| `SC-15-manual-entry-relink` | Manuell hinzufügen & TMDB-Verknüpfung | Android Phone + Desktop Web | `1080×2400` / `1440×900` | Light | — | Zeigt Medientyp `Serie / TV`, `Keine offizielle FSK`, Externen Link & Platzhalter-Karte |

---

*Erstellt auf Basis des aktuellen Filmsammlung-Quellcodes (`sw.js v26`). Stand: 2026-12-22.*  
*Generated from the current Filmsammlung source code (`sw.js v26`). Last updated: 2026-12-22.*

## Was hat sich geändert? / What Changed (`sw.js v26` · 2026-12-22)

### Deutsch (de-CH)
- **Automatische Kamera-Prüfung & Fallback-Modus:** Vor dem Start der Live-Kamera werden HTTPS (`isSecureContext`), `mediaDevices.getUserMedia` und verfügbare Videogeräte (`enumerateDevices` inkl. `devicechange`) geprüft. Fehlt eine Kamera oder schlägt der Zugriff fehl, werden Live-Ansicht und Kamera-Auswahl ausgeblendet, ein Hinweis mit erneuter Prüfung angezeigt und Foto-Upload sowie direkte manuelle Code-/Titeleingabe bleiben aktiv.
- **Fortlaufend scannen (einstellbar):** Optional über `Einstellungen -> Barcode- & QR-Scanner` und direkt im Scanner-Dialog (`filmsammlung_settings_v1`, Standard: aus). Lässt den Scanner nach einem Treffer geöffnet, blockiert kurzzeitige Doppel-Scans, zeigt eine Liste mit Rückgängig-Taste sowie Hinweise für „Bereits in Sammlung“ und „Fehlender Reihenteil“ (Live-Kamera und Foto-Upload).
- **Barcode- & QR-Scanner komplett deaktivierbar:** Über `barcodeScannerEnabled` in den Einstellungen werden Scanner-Schaltflächen, Scanner-Dialog, Kamera-Prüfungen und Stapel-Optionen ausgeblendet; Titel-Suche und manuelle Eingabe bleiben unverändert. `AndroidManifest.xml` benötigt weiterhin keine `CAMERA`-Berechtigung.
- **Unbegrenzte Gültigkeit für Einladungen:** Beim Erstellen von Gruppen-Einladungen steht neu „Unbegrenzter Zeitraum“ (`expires_at = NULL`) zur Verfügung. `max_uses` und manuelles Widerrufen funktionieren unabhängig davon weiter.
- **Import-Dry-Run & Portal-Verbesserungen:** `.json`-Wiederherstellung zeigt neu eine Dry-Run-Vorschau (hinzugefügt, aktualisiert, übersprungen, ungeprüfte Trigger, Barcodes, Regal-Fächer) mit Modus „Ersetzen / Zusammenführen“. Die `.xlsx`-Vorschau ergänzt diese Kennzahlen. Der Android-Trigger-Hintergrunddienst unterscheidet neu zwischen Film (`/3/movie/`) und Serie (`/3/tv/`). `/invite/` erzeugt einen Offline-SVG-QR-Code inkl. `filmsammlung://`-Link, `/share/` zeigt kompakte Trigger-Kategorie-Chips sowie „Ungeprüft / Warnung(en)“ neben FSK-Badges, `/manual/` trägt dieses Versions-/Sync-Banner und über `?diag=1` oder 5× Tippen auf den Titel öffnet sich eine schreibgeschützte PWA-Diagnose (`SITE_BASE`, SW-Scope, Cache-Version, `zxing_reader.wasm`).
- **Vollbild für YouTube-Trailer (Android APK & Web):** Eingebettete Trailer (`youtube-nocookie.com`, weiterhin erst nach Klick geladen) unterstützen `allow="fullscreen; encrypted-media; picture-in-picture; autoplay"`, `allowfullscreen` und `playsinline`. In der Android-App schaltet die Vollbild-Taste über `onShowCustomView` / `onHideCustomView` sauber in eine echte native Vollbildansicht (`WindowInsets` auf `targetSdk 36`, Zurück-Taste beendet Vollbild). Ein Hinweis und der Link „Auf YouTube öffnen ↗“ bleiben als Fallback sichtbar.
- **Interaktives „Klick-auf-das-Ziel“-Tutorial:** Nach der Sprachauswahl beim Erststart hebt ein dimmbares Spotlight nacheinander die wichtigsten Bedienelemente hervor (Hinzufügen, Barcode-Scanner sofern aktiv, Suche, Filter, Einstellungen, Konto & Cloud-Sync). Ein Tipp auf das markierte Element führt zum nächsten Schritt; **Überspringen** oder `Escape` beendet das Tutorial jederzeit (Status in `localStorage` gespeichert). Über **Einstellungen → Tutorial neu starten** lässt es sich jederzeit erneut starten.

### English (en)
- **Automatic camera capability check & fallback-only mode:** Before starting live camera scanning, the app verifies `isSecureContext`, `mediaDevices.getUserMedia`, and available `videoinput` devices (refreshing on `devicechange`). When unavailable or denied, live camera controls are hidden, a clear retryable notice appears, and photo upload plus inline manual code/title submit remain active.
- **Consecutive scanning option:** Configurable in Settings and the scanner modal (`barcodeConsecutiveScan` in `filmsammlung_settings_v1`, default off). Keeps the scanner open after decoding, guards against brief duplicates, lists scanned items with undo-last, and marks items already in the library or matching missing series installments (live camera and photo flows).
- **Disable barcode/QR scanner setting:** Setting `barcodeScannerEnabled` to off hides scanner triggers, controls, consecutive options, and skips capability checks while keeping title search and manual entry available. `AndroidManifest.xml` still declares no `CAMERA` permission.
- **Unlimited duration invites:** Invite creation now supports "Unlimited duration" (`expires_at = NULL`). `max_uses` and manual revocation continue to operate independently.
- **Import dry-run & portal additions:** JSON import/restore now opens a dry-run summary preview (added, updated, skipped duplicates, unchecked triggers, barcode mappings, shelves) with replace/merge modes, and XLSX preview displays matching counts. Android foreground trigger checks now branch properly on `mediaType == "tv"` (`/3/tv/` using `name`). `/invite/` renders an offline SVG QR code and `filmsammlung://` fallback, `/share/` displays compact trigger-category count chips and unverified/warning badges next to FSK badges, `/manual/` includes this versioned sync banner, and `?diag=1` (or 5× tap on brand/title) opens a read-only PWA diagnostics drawer (`SITE_BASE`, SW scope, cache version, `zxing_reader.wasm`).
- **Fullscreen YouTube trailers (Android APK & Web):** Opt-in trailer embeds (`youtube-nocookie.com`) now include `allow="fullscreen; encrypted-media; picture-in-picture; autoplay"`, `allowfullscreen`, and `playsinline`. In the Android APK, pressing fullscreen triggers a native fullscreen overlay via `onShowCustomView` / `onHideCustomView` (clean `WindowInsets` on `targetSdk 36`, Back button exits fullscreen cleanly). A fallback hint and “Open on YouTube ↗” action remain available if embedding is restricted.
- **Interactive “Click-the-Target” onboarding tutorial:** After first-run language selection, a spotlight overlay highlights key controls step by step (Add, Barcode Scanner when enabled, Search, Filters, Settings, Account & Cloud Sync). Clicking/tapping the highlighted target advances each step; **Skip** or `Escape` exits anytime (persisted in `localStorage`), and **Settings → Restart tutorial** relaunches it anytime.


