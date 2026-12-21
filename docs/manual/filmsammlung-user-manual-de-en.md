# Filmsammlung — Benutzerhandbuch / User Manual (DE · EN)

> **Sprache / Language:** Deutsch (Schweiz, `de-CH`) & English (`en`)  
> **App-Paket / Package ID:** `com.filmsammlung.chvklm` · **Version:** `1.0` (`versionCode 1`)  
> **Web-App:** `https://filmsammlung.github.io/app/`  
> **Begleitseiten / Companion Pages:** `https://filmsammlung.github.io/` · `/invite/` · `/share/` · `/privacy/` · `/delete-account/`  
> **Kontakt / Support:** `filmsammlung@bluewin.ch`

> **Hinweis zur Genauigkeit / Accuracy Note:** Alle UI-Bezeichnungen, Menüs, Dialoge und Einstellungen in diesem Handbuch stammen direkt aus dem aktuellen App-Quellcode (`filmsammlung.html`, `js/i18n.js`, `js/config.js`, `js/sync.js`, `js/xlsx-handler.js`, `js/barcode-scan.js`, `app/src/main/AndroidManifest.xml` und `github-pages/`). Nicht direkt aus dem Quellcode prüfbare Angaben sind mit **`[VERIFY]`** markiert.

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
   - 3.1 Filme hinzufügen (Titel, Jahr, Direkter TMDB-Link) / Adding Movies (Title, Year, Direct TMDB Link)
   - 3.2 Barcode & QR-Code scannen / Scanning Barcodes & QR Codes
   - 3.3 Filminformationen, Beschreibung & Trailer / Movie Info, Description & Trailers
   - 3.4 Triggerwarnungen (6 Hauptkategorien & Details) / Trigger Warnings (6 Main Categories & Details)
   - 3.5 Suchen, Filtern, Trigger ausschliessen & Sortieren / Searching, Filtering, Excluding Triggers & Sorting
   - 3.6 Zufallsfilm & Android-Widget / Random Movie & Android Widget
   - 3.7 Fehlende Teile von Filmreihen / Missing Series Parts
   - 3.8 Watchlists, Bewertungen & Verleih (Hinweis) / Watchlists, Ratings & Lending (Note)
4. **Bibliotheksverwaltung / Library Management**
   - 4.1 Einzelnen Film bearbeiten / Editing a Single Movie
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
| **Filmsammlung** hilft dir, deine physische (DVD, Blu-ray) und digitale Filmsammlung übersichtlich zu verwalten. Nach Eingabe eines Filmtitels ruft die App automatisch Jahr, **FSK-Freigabe** (`FSK 0`, `FSK 6`, `FSK 12`, `FSK 16`, `FSK 18`), Genres, Regie, Laufzeit, Poster, TMDB-Bewertung sowie Community-Triggerwarnungen von **DoesTheDogDie** ab. | **Filmsammlung** helps you organize your physical (DVD, Blu-ray) and digital movie collection. After you enter a movie title, the app automatically looks up the release year, **FSK age rating** (`FSK 0`, `FSK 6`, `FSK 12`, `FSK 16`, `FSK 18`), genres, director, runtime, poster, TMDB rating, and community trigger warnings from **DoesTheDogDie**. |
| Die Oberfläche lässt sich sofort zwischen **Deutsch (Schweiz)** (`de-CH`) und **English** (`en`) umschalten. Die App funktioniert nach dem Prinzip **lokal-zuerst**: Ohne Konto bleiben alle Filme direkt auf deinem Gerät. Ein Cloud-Sync-Konto ist optional. | The interface switches instantly between **Deutsch (Schweiz)** (`de-CH`) and **English** (`en`). The app is **local-first**: without an account, all movies stay on your device. A Cloud Sync account is optional. |

> `[SCREENSHOT: SC-02-overview-home | Hauptansicht Filmsammlung / Main Filmsammlung screen | Callout: Header with FSK legend (0–18), "Filme hinzufügen / Add Movies", "Filtern & Sortieren / Filter & Sort", "Filmliste / Movie List".]`

### 1.2 Web-App vs. Android-App (APK) / Web App vs. Android App (APK)

| Funktion / Feature | Android-App (APK) | Web-App (`/app/`) |
| :--- | :--- | :--- |
| Filmliste, Filter, Sortierung, Export (.xlsx/.csv/.json), Druck/PDF + TMDB-QR | ✅ Ja / Yes | ✅ Ja / Yes |
| Optionales Cloud-Sync-Konto, Gruppen & `/share/` | ✅ Ja / Yes | ✅ Ja / Yes |
| **Barcode & QR scannen** (Kamera) | ✅ Nativer Kamera-Scanner (Google Play Services ML Kit, ohne Kamera-Berechtigung) / Native camera scanner (no camera permission needed) | ⚠️ Manueller Dialog für Code-/Titel-Eingabe / Manual entry dialog for code or title |
| **Trigger-Check im Hintergrund** | ✅ Läuft weiter als Android-Hintergrunddienst mit Fortschritts-Benachrichtigung & Taste **Stoppen** / Runs as a foreground service with notification & **Stop** button | ⚠️ Läuft als Banner oben in der Liste, solange der Tab offen bleibt / Runs inline in a banner while the tab remains open |
| **Startbildschirm-Widget (`Zufallsfilm`)** | ✅ Vorhanden / Available | ❌ Nicht verfügbar / Not available |
| **App Links / Deep Links** (`filmsammlung://join`, `/invite/`) | ✅ Öffnet direkt in der App / Opens directly in app | ✅ Öffnet `/app/?code=...` im Browser / Opens `/app/?code=...` in browser |
| Offline-Cache (Service Worker) | ✅ Eingebundene Web-Assets + Cache / Bundled assets + cache | ✅ App-Shell (`filmsammlung-app-v17`) & Poster-Cache (max. 600 Bilder) |

### 1.3 Systemvoraussetzungen / System Requirements

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| - **Android-App (APK):** Android **7.0** (`minSdk 24`) oder neuer; Zielversion Android **16** (`targetSdk 36`). Für den integrierten Barcode-/QR-Scanner werden Google Play Services benötigt `[VERIFY: Verhalten auf Geräten ohne Google Play Services]`.<br>- **Web-App:** Aktueller Browser auf Desktop oder Mobilgerät (z. B. Chrome, Edge, Firefox, Safari) mit aktiviertem JavaScript und `localStorage` `[VERIFY: offizielle Mindestversionen der Browser]`.<br>- **iOS / macOS / Windows / Linux:** Keine native App; Nutzung über die Web-App im Browser `[VERIFY: keine native iOS-App im Repository]`.<br>- **Internetverbindung:** Erforderlich für TMDB-, Wikidata-, DoesTheDogDie-, Übersetzungs- und Cloud-Sync-Abrufe sowie Trailer. Bereits gespeicherte Filme, Filter, `.json`-Backups und Offline-Exports funktionieren auch ohne Internet. | - **Android App (APK):** Android **7.0** (`minSdk 24`) or newer; target version Android **16** (`targetSdk 36`). Google Play Services are required for the built-in barcode/QR scanner `[VERIFY: behavior on devices without Google Play Services]`.<br>- **Web App:** Modern desktop or mobile browser (e.g., Chrome, Edge, Firefox, Safari) with JavaScript and `localStorage` enabled `[VERIFY: official minimum browser versions]`.<br>- **iOS / macOS / Windows / Linux:** No native app; use the Web App in a browser `[VERIFY: no native iOS app in repository]`.<br>- **Internet connection:** Required for TMDB, Wikidata, DoesTheDogDie, translation, Cloud Sync, and trailer lookups. Saved movies, filters, `.json` backups, and offline exports also work without internet. |
| **Android-Berechtigungen (minimal):** `INTERNET`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_DATA_SYNC`, `POST_NOTIFICATIONS` (Fortschritt beim Trigger-Check), `WAKE_LOCK`. **Keine** Kamera- oder Speicher-Berechtigung erforderlich (Dateiauswahl erfolgt über den System-Dateipicker). | **Android permissions (minimal):** `INTERNET`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_DATA_SYNC`, `POST_NOTIFICATIONS` (for Trigger Check progress), `WAKE_LOCK`. **No** camera or broad storage permission required (file selection uses the system picker). |

### 1.4 Konten, Cloud-Sync & Offline-Betrieb / Accounts, Cloud Sync & Offline Mode

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| - **Ohne Konto (Nur lokal):** Alle Filme, Regal-Fächer, Einstellungen, Übersetzungen und EAN-Zuordnungen werden lokal im App-/Browser-Speicher abgelegt.<br>- **Mit optionalem Konto (Persönliche Cloud):** Synchronisiert deine Sammlung automatisch zwischen mehreren Geräten – **ohne** Google-Konto und **ohne** E-Mail-Adresse.<br>- **Mit Gruppe:** Teile eine gemeinsame Sammlung mit anderen Personen über einen 8-stelligen Einladungscode oder Einladungs-Link (mit Rollenrechten). | - **Without an account (Local only):** All movies, shelves, settings, translations, and EAN mappings are stored locally on your device/browser.<br>- **With an optional account (Personal cloud):** Automatically syncs your collection across multiple devices — **no** Google account and **no** email address required.<br>- **With a group:** Share a collaborative collection via an 8-character invite code or invite link with role-based permissions. |

### 1.5 Funktionsabgrenzung (nicht enthalten) / Features Not Included

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| Um nichts Falsches zu versprechen: Folgende Funktionen sind **derzeit nicht** in Filmsammlung enthalten:<br>- Keine **Watchlists / Merklisten** (z. B. „Noch zu sehen“)<br>- Keine **Verleih-Verwaltung** (ausgeliehene Discs / Rückgabedatum)<br>- Keine **persönlichen Sternebewertungen** (angezeigt wird nur die TMDB-Bewertung als `XX/100`)<br>- Keine **TV-Serien-Episodenverwaltung** (nur Filmreihen / fehlende Teile von Filmreihen über TMDB)<br>- Tipp: Für eigene Hinweise wie „Verliehen an …“ oder „Unbedingt bald schauen“ kannst du vorübergehend das Feld **Notiz / eigene Kategorie** im Dialog **Film bearbeiten** nutzen. | To stay accurate, the following features are **not currently** part of Filmsammlung:<br>- No **watchlists** (e.g., "To Watch")<br>- No **lending tracker** (borrowed discs / due dates)<br>- No **personal editable star ratings** (only the read-only TMDB rating is shown as `XX/100`)<br>- No **TV series episode tracking** (only movie collections / missing movie series parts via TMDB)<br>- Tip: As a workaround for notes like "Lent to …" or "Watch soon", you can use the **Note / custom category** field inside **Edit Movie**. |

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
| Scrolle ganz nach unten zum Bereich **Konto & Cloud-Sync** und tippe auf die Kopfzeile, um ihn aufzuklappen.<br>1. Tippe auf **Konto erstellen** (bzw. im Dialog **Konto & Anmeldung** auf den Tab **Neues Konto**).<br>2. Gib **Dein Name** ein.<br>3. Optional kannst du direkt einen **Benutzername** (`3–24 Zeichen`, `A–Z, 0–9, _ . -`) und ein **Passwort** (mindestens 8 Zeichen) festlegen.<br>4. Tippe auf **Konto erstellen** (`🚀 Konto erstellen`).<br>5. **Wichtig — Recovery-Code sichern:** Dir wird sofort ein 20-stelliger Recovery-Code angezeigt (`XXXX-XXXX-XXXX-XXXX-XXXX`). Tippe auf Kopieren und bewahre ihn sicher auf. Ohne E-Mail oder Google-Konto ist er deine einzige Wiederherstellungsmöglichkeit, falls du dein Passwort vergisst. | Scroll down to **Account & Cloud Sync** and tap the header to expand it.<br>1. Tap **Create account** (or open the **New account** tab inside **Account & Sign In**).<br>2. Enter **Your name**.<br>3. Optionally set a **Username** (`3–24 characters`, `A–Z, 0–9, _ . -`) and a **Password** (at least 8 characters).<br>4. Tap **Create account** (`🚀 Create account`).<br>5. **Important — save your recovery code:** A 20-character recovery code (`XXXX-XXXX-XXXX-XXXX-XXXX`) is shown immediately. Copy and store it safely. Without email or Google sign-in, it is your only way to recover your account if you forget your password. |

> `[SCREENSHOT: SC-13-account-recovery-code | Konto erstellt & Recovery-Code / Account created & recovery code | Callout: Highlight the warning box "Recovery-Code unbedingt sichern! / Save your recovery code!". REDACT actual recovery code, username, and account ID!]`

### 2.3 Anmelden, Passwort & Recovery-Code / Signing In, Password & Recovery Code

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| Öffne **Konto & Cloud-Sync → Anmelden** (Tab **Anmelden**):<br>- **Mit Benutzername & Passwort anmelden:** Benutzername und Passwort eingeben.<br>- **Mit Recovery-Code anmelden:** Recovery-Code einfügen und **Mit Recovery-Code anmelden** tippen.<br>- **Passwort / Benutzername / Name per Recovery-Code ändern:** Klappe diesen Bereich unterhalb der Anmeldung auf, gib deinen Recovery-Code sowie mindestens ein neues Feld ein und tippe auf **Kontodaten mit Recovery-Code aktualisieren**.<br>- **Abmelden:** Im geöffneten Dialog **Konto** tippst du auf **Abmelden (dieses Gerät)**. Deine lokalen Filme bleiben auf dem Gerät erhalten. | Open **Account & Cloud Sync → Sign in** (**Sign in** tab):<br>- **Sign in with username & password:** Enter both fields.<br>- **Sign in with recovery code:** Paste your recovery code and tap **Sign in with recovery code**.<br>- **Reset password / username / name with recovery code:** Expand this section below the sign-in forms, enter your recovery code plus at least one updated field, and tap **Update account with recovery code**.<br>- **Sign out:** Inside the **Account** dialog, tap **Sign out (this device)**. Your local movies remain on the device. |

### 2.4 Gruppen, Einladungen & Rollen / Groups, Invites & Roles

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| Tippe unter **Konto & Cloud-Sync** auf **Gruppen & Rechte**, um gemeinsame Listen zu verwalten:<br>- **Neue Gruppe erstellen (als Group Head):** Gruppennamen eingeben (z. B. *Familie Filmsammlung*). Optional **Aktuelle X Filme direkt hochladen** anhaken und **Gruppe erstellen** tippen.<br>- **Gruppe per Code oder Link beitreten:** Einen 8-stelligen Code oder einen `https://filmsammlung.github.io/invite/...`-Link einfügen und **Beitreten** tippen. Auf Android öffnen Einladungs-Links dank Deep Link (`filmsammlung://join`) direkt die App.<br>- **Zurück zur persönlichen Cloud:** Tippe jederzeit auf **Zurück zur persönlichen Cloud (ohne Gruppe)**.<br>- **Einladungscode erstellen:** Wähle **Standard-Rolle**, **Gültigkeit** (`24 Stunden`, `7 Tage`, `30 Tage`) und **Max. Nutzungen** (`Unbegrenzt`, `1 Mal`, `5 Mal`, `10 Mal`) und tippe auf **Einladungscode generieren**.<br>- **Neue Änderungen:** Wenn jemand anderes die Gruppe bearbeitet hat, erscheint **Neue Änderungen – Aktualisieren**. | Tap **Groups & Permissions** under **Account & Cloud Sync** to manage shared lists:<br>- **Create new group (as Group Head):** Enter a name (e.g., *Family Movie Collection*). Optionally check **Upload current X movies right away** and tap **Create group**.<br>- **Join group by code or link:** Paste an 8-character code or `https://filmsammlung.github.io/invite/...` link and tap **Join**. On Android, invite links open directly in the app via deep link (`filmsammlung://join`).<br>- **Personal cloud:** Tap **Back to personal cloud (no group)** at any time.<br>- **Create invite code:** Choose **Default role**, **Validity** (`24 hours`, `7 days`, `30 days`), and **Max uses** (`Unlimited`, `1 time`, `5 times`, `10 times`), then tap **Generate invite code**.<br>- **Remote updates:** When someone else edits the group, **New changes – Refresh** appears. |

**Rollenübersicht / Role Overview:**

| Rolle / Role | Rechte (DE) | Permissions (EN) |
| :--- | :--- | :--- |
| **Group Head** | Volle Rechte: Gruppe umbenennen, löschen, Einladungen & Rollen verwalten, Filme bearbeiten | Full control: rename/delete group, manage invites & roles, edit movies |
| **Co-Head** | Stellvertretende Verwaltung & Filme bearbeiten `[VERIFY: exakte Server-Rechte gegenüber Group Head]` | Deputy management & movie editing `[VERIFY: exact server-side limits vs. Group Head]` |
| **Bearbeiten / Editor** | Filme hinzufügen, bearbeiten und löschen | Add, edit, and delete movies |
| **Nur ansehen / Viewer** | Nur-Lesen-Modus: Filtern, Suchen und Exportieren bleiben verfügbar; Änderungen sind gesperrt | Read-only mode: filtering, searching, and exporting stay available; edits are blocked |

> `[SCREENSHOT: SC-14-groups-invites-share | Gruppen, Einladungen & öffentlicher Lese-Link / Groups, invites & public read-only link | Callout: Show roles dropdown, invite generator, and read-only link section. REDACT real invite codes, member names, and share URLs!]`

### 2.5 Profil / Anzeigename anpassen / Updating Your Profile / Display Name

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| Öffne **Konto & Cloud-Sync → Konto**. Unter **Kontodaten & Passwort bearbeiten** kannst du jederzeit deinen **Anzeigename**, deinen **Benutzername** oder ein **Neues Passwort** anpassen und mit **Kontodaten speichern** übernehmen. Lässt du das Passwortfeld leer, bleibt dein bisheriges Passwort unverändert. Es gibt kein Profilbild oder Biografie-Feld. | Open **Account & Cloud Sync → Account**. Under **Edit account details & password**, you can update your **Display name**, **Username**, or **New password**, then tap **Save account details**. Leaving the password blank keeps your current password. There is no profile picture or bio field. |

---

## 3. Kernabläufe / Core Workflows

### 3.1 Filme hinzufügen (Titel, Jahr, Direkter TMDB-Link) / Adding Movies (Title, Year, Direct TMDB Link)

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| **Methode A — Titel eingeben (auch mehrere auf einmal):**<br>1. Gehe zu **Filme hinzufügen**.<br>2. Tippe unter **Filmtitel (einer pro Zeile)** einen oder mehrere Titel ein.<br>3. Tipp bei gleichnamigen Filmen / Remakes: Jahr in Klammern anhängen, z. B. `Titanic (1997)` oder `Dune (2021)`.<br>4. Tippe auf **Suchen & hinzufügen**. Der Fortschrittsbalken zeigt den Abruf.<br><br>**Methode B — Direkter TMDB-Link:**<br>Falls die normale Suche einen Film nicht findet, scrolle nach unten zu **Direkter TMDB-Link**, füge den Link von `themoviedb.org` ein (z. B. `https://www.themoviedb.org/movie/157336-dune`) und tippe auf **Film hinzufügen**. | **Method A — Enter titles (single or multiple):**<br>1. Go to **Add Movies**.<br>2. Under **Movie titles (one per line)**, type one or more movie titles.<br>3. Tip for movies sharing the same name / remakes: add the year in brackets, e.g. `Titanic (1997)` or `Dune (2021)`.<br>4. Tap **Search & Add**. The progress bar shows lookup progress.<br><br>**Method B — Direct TMDB Link:**<br>If normal search misses a movie, scroll down to **Direct TMDB Link**, paste the URL from `themoviedb.org` (e.g. `https://www.themoviedb.org/movie/157336-dune`), and tap **Add Movie**. |

### 3.2 Barcode & QR-Code scannen / Scanning Barcodes & QR Codes

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| Tippe unter **Filme hinzufügen** auf **Barcode & QR scannen**:<br>- **Android-App (APK):** Startet den integrierten Kamera-Scanner (EAN-13, EAN-8, UPC, QR-Codes, Code 128 u. a.) über Google Play Services – **ohne** dass du der App eine Kamera-Berechtigung erteilen musst.<br>- **Web-App:** Öffnet den Dialog **Barcode / QR-Code** für die manuelle Eingabe.<br>- **Nach dem Scan:** Die App prüft zuerst deine gespeicherten EAN-Zuordnungen, erkennt direkte TMDB-/IMDb-Links oder Klartext aus QR-Codes und sucht sonst online nach dem Produkt (Open Products Facts / Open Food Facts).<br>- **Falls kein Titel gefunden wurde:** Nutze **In Google nach Code suchen**, **Auf Amazon suchen** oder **Code kopieren** / **Einfügen**, trage den **Filmtitel für deine Sammlung** ein und tippe auf **Film hinzufügen**. Die Zuordnung wird lokal gespeichert (`filmsammlung_ean_map_v1`) und auch im `.json`-Backup gesichert.<br>- **Stapel-Scan:** Aktiviere **Stapel-Scan (nach Speichern sofort nächsten scannen)**. Die Taste wechselt zu **Speichern & Weiter**; ein Zähler zeigt `{count} gescannt`. Tippe auf **Fertig / Beenden**, wenn du fertig bist. | Tap **Scan Barcode & QR** under **Add Movies**:<br>- **Android App (APK):** Launches the built-in camera scanner (EAN-13, EAN-8, UPC, QR codes, Code 128, etc.) via Google Play Services — **without** asking for a camera permission.<br>- **Web App:** Opens the **Barcode / QR Code** dialog for manual entry.<br>- **After scanning:** The app checks your saved EAN mappings first, resolves direct TMDB/IMDb URLs or plain text inside QR codes, and otherwise queries open product databases (Open Products Facts / Open Food Facts).<br>- **If no title was found:** Use **Search code on Google**, **Search on Amazon**, or **Copy** / **Paste**, type the **Movie title for your collection**, and tap **Add Movie**. The mapping is saved locally (`filmsammlung_ean_map_v1`) and included in `.json` backups.<br>- **Batch scan:** Enable **Batch scan (scan next immediately after saving)**. The button changes to **Save & Next**, and a badge counts `{count} scanned`. Tap **Done / Finish** when done. |

> `[SCREENSHOT: SC-03-barcode-scan-dialog | Barcode- & QR-Dialog mit Stapel-Scan / Barcode & QR dialog with batch scan | Callout: Show detected format badge (e.g. EAN-13), Google/Amazon helper buttons, "Stapel-Scan / Batch scan" toggle, and "Speichern & Weiter / Save & Next".]`

### 3.3 Filminformationen, Beschreibung & Trailer / Movie Info, Description & Trailers

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| Tippe bzw. klicke in der **Filmliste** direkt auf einen **Filmtitel**, um den Dialog **Filmbeschreibung** zu öffnen. Dort findest du:<br>- Poster, Titel, Jahr, Laufzeit (`Min.`), FSK, Regal-Fach, Regie und TMDB-Bewertung (`★ XX/100`)<br>- **Beschreibung / Handlung** (Quelle: TMDB oder Wikipedia; falls die gewählte Sprache fehlt, wird automatisch auf EN bzw. DE ausgewichen und ein Hinweis angezeigt)<br>- **Trailer** (TMDB / YouTube): **Trailer abspielen**, **Auf YouTube öffnen ↗** oder **Entfernen** (über **Einstellungen → Trailer in Filmbeschreibung anzeigen** jederzeit wieder aktivierbar)<br>- Aktionen: **Neu laden**, **Bearbeiten / Details**, **Schliessen** | Tap or click any **movie title** in the **Movie List** to open the **Movie Description** dialog. It displays:<br>- Poster, title, year, runtime (`min`), FSK rating, shelf, director, and TMDB rating (`★ XX/100`)<br>- **Overview / Synopsis** (Source: TMDB or Wikipedia; if missing in the active language, automatically falls back to DE or EN with a notice)<br>- **Trailer** (TMDB / YouTube): **Watch Trailer**, **Open on YouTube ↗**, or **Remove** (re-enable anytime in **Settings → Show trailers in movie description**)<br>- Actions: **Reload**, **Edit / Details**, **Close** |

> `[SCREENSHOT: SC-05-movie-description-trailer | Filmbeschreibung mit Trailer / Movie description popup with trailer | Callout: Show synopsis, source badge (TMDB/Wikipedia), "Trailer abspielen / Watch Trailer", and "Bearbeiten / Details".]`

### 3.4 Triggerwarnungen (6 Hauptkategorien & Details) / Trigger Warnings (6 Main Categories & Details)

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
| - **Detail-Liste öffnen:** Tippe in der Spalte **Triggerwarnungen (DoesTheDogDie)** auf **Details**. Im Dialog **Triggerwarnungen: [Titel]** siehst du den Prüfstatus (`✓ Manuell geprüft` / `Nicht manuell geprüft`), das Abrufdatum (`Stand: ...`), alle aktiven Hauptkategorien mit Gesamtstimmen sowie die einzelnen Community-Einträge und Kommentare (z. B. *Vomiting*, *Alcohol abuse*). Über **Auf DoesTheDogDie öffnen ↗** bzw. **Auf DoesTheDogDie suchen ↗** gelangst du direkt zur Original-Seite.<br>- **Trigger-Check (ganze Sammlung):** Tippe unter **Filtern & Sortieren** auf **Trigger-Check**. Du siehst sofort, wie viele Filme Triggerwarnungen haben, sauber geprüft wurden, nicht auf DTDD gefunden wurden oder noch fehlen. Auf Wunsch kannst du fehlende Filme direkt prüfen (auf Android auch im Hintergrund mit Fortschritts-Benachrichtigung und **Stoppen**-Taste). | - **Open detail list:** Tap **Details** inside the **Trigger Warnings (DoesTheDogDie)** column. The **Trigger Warnings: [Title]** dialog shows verification status (`✓ Manually verified` / `Not manually verified`), last update date (`Updated: ...`), each active main category with total votes, and the individual community entries and comments. Use **Open movie page on DoesTheDogDie ↗** or **Search on DoesTheDogDie ↗** to jump to the original page.<br>- **Collection Trigger check:** Tap **Trigger check** under **Filter & Sort** to see counts for movies with warnings, verified clean, not found on DTDD, and not yet checked. You can immediately check missing movies (on Android this continues in the background with a notification and **Stop** button). |

> `[SCREENSHOT: SC-06-trigger-details-dialog | Triggerwarnungen Detail-Dialog / Trigger warnings detail dialog | Callout: Show status line ("Loaded from DoesTheDogDie · Updated · verified"), grouped main category header with thumbs votes, individual trigger cards below, and "Close / Schliessen".]`

### 3.5 Suchen, Filtern, Trigger ausschliessen & Sortieren / Searching, Filtering, Excluding Triggers & Sorting

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| Alle Werkzeuge befinden sich im Bereich **Filtern & Sortieren**:<br>- **Textsuche:** `In der Liste suchen (Titel, Regie, Genre...)`<br>- **Dropdown-Filter:** **Alle Genres** und **Alle Regal-Fächer**<br>- **FSK-Chips:** `Alle`, `FSK 0`, `FSK 6`, `FSK 12`, `FSK 16`, `FSK 18`<br>- **Gruppierung:** `Nicht gruppieren`, `Nach FSK gruppieren`, `Nach Genre gruppieren`, `Nach Sortierung (Regal) gruppieren`, `Nach Triggern gruppieren`<br>- **Sortieren:** `Titel (A-Z)`, `Titel (Z-A)`, `Jahr (neueste zuerst)`, `Jahr (älteste zuerst)`, `FSK (niedrigste zuerst)`, `Sortierung (Regal-Fach)`, `Triggerwarnungen (wenigste zuerst)`, `Triggerwarnungen (meiste zuerst)` (auch per Klick auf Spaltenüberschriften mit `↕`).<br>- **Trigger ausschliessen:** Tippe auf **Trigger ausschliessen**, um den Bereich aufzuklappen. Suche oder wähle eine der 6 Hauptkategorien – alle Filme mit diesem Trigger werden ausgeblendet. Mit **Auswahl zurücksetzen** hebst du den Filter auf. | All controls live in **Filter & Sort**:<br>- **Text search:** `Search list (title, director, genre...)`<br>- **Dropdown filters:** **All genres** and **All shelves**<br>- **FSK chips:** `All`, `FSK 0`, `FSK 6`, `FSK 12`, `FSK 16`, `FSK 18`<br>- **Grouping:** `Do not group`, `Group by FSK`, `Group by genre`, `Group by shelf`, `Group by triggers`<br>- **Sort:** `Title (A-Z)`, `Title (Z-A)`, `Year (newest first)`, `Year (oldest first)`, `FSK (lowest first)`, `Sorting (shelf)`, `Trigger warnings (fewest first)`, `Trigger warnings (most first)` (also clickable via column headers marked `↕`).<br>- **Exclude triggers:** Tap **Exclude triggers** to expand the panel. Search or click any of the 6 main categories to hide matching movies. Tap **Reset selection** to clear. |

> `[SCREENSHOT: SC-04-filter-sort-trigger-exclude | Filtern, Sortieren & Trigger ausschliessen / Filter, sort & exclude triggers | Callout: Highlight search box, FSK chips, Sort/Group dropdowns, and expanded "Trigger ausschliessen / Exclude triggers" chips.]`

### 3.6 Zufallsfilm & Android-Widget / Random Movie & Android Widget

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| - **In der App:** Tippe unter **Filtern & Sortieren** auf **Zufallsfilm**. Die App wählt zufällig einen Film **aus deinen aktuellen Filtern** aus. Im Dialog kannst du **Neu würfeln**, **Bearbeiten / Details** öffnen oder **Schliessen**.<br>- **Android-Startbildschirm-Widget:** Füge das Widget **Zufallsfilm** über die Android-Widget-Auswahl deinem Startbildschirm hinzu. Es zeigt einen zufälligen gespeicherten Film und eine Taste **🎲 Neu** direkt auf dem Homescreen. | - **In the app:** Tap **Random Movie** under **Filter & Sort**. The app picks a random movie **from your currently active filters**. In the dialog, choose **Reroll**, **Edit / Details**, or **Close**.<br>- **Android home-screen widget:** Add the **Zufallsfilm** widget via your Android launcher's widget picker. It displays a random movie from your collection with a **🎲 Neu** button right on your home screen. |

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

### 4.1 Einzelnen Film bearbeiten / Editing a Single Movie

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| Tippe in der Spalte **Aktionen** auf das Stift-Symbol (**Bearbeiten**) – oder über **Bearbeiten / Details** in der Filmbeschreibung / im Zufallsfilm-Dialog. Im Dialog **Film bearbeiten** kannst du ändern:<br>- **Titel**, **Jahr**, **FSK** (`unbekannt`, `FSK 0`–`18`), **Genres (kommagetrennt)**, **Regie**<br>- **Sortierung (Regal-Fach)** (physisches Disc-Fach)<br>- **Notiz / eigene Kategorie**<br>- **Triggerwarnungen (DoesTheDogDie):** Einzelne falsch-positive Trigger per Häkchen ausblenden, **Eigene Trigger-Hinweise (kommagetrennt)** ergänzen, einen **DoesTheDogDie-Link manuell festlegen**, mit **Trigger von DoesTheDogDie neu laden** aktualisieren und **Trigger manuell geprüft** anhaken.<br>Zum Schluss auf **Speichern** tippen. | Tap the edit icon (**Edit**) in the **Actions** column — or tap **Edit / Details** from Movie Description or Random Movie. In **Edit Movie**, you can change:<br>- **Title**, **Year**, **FSK** (`unknown`, `FSK 0`–`18`), **Genres (comma-separated)**, **Director**<br>- **Shelf** (physical disc bin)<br>- **Note / custom category**<br>- **Trigger Warnings (DoesTheDogDie):** Uncheck false-positive triggers, add **Custom trigger notes (comma-separated)**, set a **DoesTheDogDie link manually**, tap **Reload triggers from DoesTheDogDie**, and mark **Triggers manually verified**.<br>Finish by tapping **Save**. |

### 4.2 Mehrfachauswahl & Stapelbearbeitung / Multi-Select & Bulk Action Bar

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| Setze Häkchen bei mehreren Filmen (oder oben im Tabellenkopf, um alle sichtbaren Filme auszuwählen). Am unteren Rand erscheint die Leiste **Stapelbearbeitung**:<br>- **Regal-Fach:** `Unverändert`, bestehendes Fach oder `+ Eigenes Fach eingeben...`<br>- **FSK:** `Unverändert`, `FSK 0`–`18` oder `Unbekannt`<br>- **Notiz:** `Unverändert`, `Anhängen` oder `Ersetzen`<br>- Aktionen: **Auswahl drucken / PDF**, **Änderungen anwenden**, **Trigger neu laden**, **Auswahl aufheben** | Select checkboxes next to multiple movies (or the header checkbox for all visible movies). The contextual **Bulk Action Bar** appears at the bottom:<br>- **Shelf:** `Unchanged`, an existing shelf, or `+ Enter custom shelf...`<br>- **FSK:** `Unchanged`, `FSK 0`–`18`, or `Unknown`<br>- **Note:** `Unchanged`, `Append`, or `Replace`<br>- Actions: **Print / PDF selection**, **Apply changes**, **Reload triggers**, **Clear selection** |

> `[SCREENSHOT: SC-09-edit-movie-and-bulk-bar | Film bearbeiten & Stapelbearbeitung / Edit movie dialog & bulk action bar | Callout: Show manual trigger checkboxes, "Trigger manuell geprüft / Triggers manually verified", and bottom bulk bar controls.]`

### 4.3 Regal-Fächer verwalten / Managing Shelf Categories

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| Öffne **Einstellungen → Sortierung & Gruppierung → Regal-Fächer (Sortierkategorien)**. Standardmässig sind 16 Fächer vordefiniert (`Fantasy`, `Thriller`, `Hero`, `Drama`, `Sci-Fi`, `Action`, `Adventure`, `Comedy`, `Utopia/Distopia`, `Romance`, `Anime`, `Krimi`, `Biographie`, `Western`, `Kinder`, `RomCom`).<br>- Auf einen Namen klicken: umbenennen<br>- **+ Neues Fach hinzufügen**: neues Fach anlegen<br>- `×`: Fach entfernen | Open **Settings → Sorting & Grouping → Shelves (sorting categories)**. 16 shelves are preconfigured by default (`Fantasy`, `Thriller`, `Hero`, `Drama`, `Sci-Fi`, `Action`, `Adventure`, `Comedy`, `Utopia/Distopia`, `Romance`, `Anime`, `Krimi`, `Biographie`, `Western`, `Kinder`, `RomCom`).<br>- Click a name: rename it<br>- **+ Add new shelf**: add a new bin<br>- `×`: remove a shelf |

### 4.4 Duplikate entfernen, Fehlende Infos & Liste leeren / Duplicates, Refetching & Clear List

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| Unter **Filtern & Sortieren** stehen folgende Pflege-Aktionen bereit:<br>- **Fehlende Infos neu suchen:** Sucht fehlende Metadaten / FSK-Freigaben nach.<br>- **Duplikate entfernen:** Erkennt und bereinigt doppelt vorhandene Filme.<br>- **Liste leeren:** Löscht nach einer Sicherheitsabfrage alle Filme. Danach erscheint 10 Sekunden lang ein Toast mit der Taste **Rückgängig**, um die Liste sofort wiederherzustellen. | Under **Filter & Sort**, these maintenance actions are available:<br>- **Refetch missing info:** Retries lookups for missing metadata / FSK ratings.<br>- **Remove duplicates:** Detects and removes duplicate movie entries.<br>- **Clear list:** Removes all movies after confirmation. A toast with an **Undo** (`Rückgängig`) button stays visible for 10 seconds to restore them immediately. |

### 4.5 Liste importieren (Smart-Import) / Importing Lists (Smart Import)

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| 1. Tippe unter **Filme hinzufügen** auf **Liste importieren (.xlsx)**. Unterstützte Dateiformate: `.xlsx`, `.xls`, `.csv`, `.txt`.<br>2. Es öffnet sich der Dialog **Import-Vorschau (Smart-Import)** (Dry-Run vor dem eigentlichen Import).<br>3. Wähle deine **API-Sparoptionen**:<br>   - **TMDB/FSK nur für unvollständige Zeilen laden (vollständige lokal übernehmen)**<br>   - **DoesTheDogDie-Trigger zusätzlich abrufen (nur wenn in Datei fehlend)**<br>   - **Bereits vorhandene Duplikate überspringen**<br>4. Prüfe die Vorschautabelle (`Titel`, `Jahr`, `FSK`, `Regal-Fach`, `Trigger`, `Status`) und wähle Zeilen über **Alle auswählen** / **Keine auswählen** oder einzelne Häkchen aus.<br>5. Tippe auf **Import starten**. | 1. Tap **Import list (.xlsx)** under **Add Movies**. Supported formats: `.xlsx`, `.xls`, `.csv`, `.txt`.<br>2. The **Import Preview (Smart Import)** dialog opens (dry run before saving).<br>3. Adjust **API saving options**:<br>   - **Only fetch TMDB/FSK for incomplete rows (keep complete rows local)**<br>   - **Also fetch DoesTheDogDie triggers (only if missing in file)**<br>   - **Skip existing duplicates**<br>4. Review the preview table (`Title`, `Year`, `FSK`, `Shelf`, `Triggers`, `Status`) and toggle rows using **Select all** / **Select none** or individual checkboxes.<br>5. Tap **Start import**. |

> `[SCREENSHOT: SC-10-smart-import-preview | Smart-Import-Vorschau / Smart Import preview dialog | Callout: Highlight the 3 API-saving checkboxes, status column, and "Import starten / Start import".]`

### 4.6 Export & Drucken / PDF (inkl. TMDB-Link & QR-Code) / Export & Print / PDF (incl. TMDB Link & QR Code)

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| Über **Als Excel exportieren**, **Als CSV exportieren** oder **Drucken / PDF** öffnest du den **Export- & Druck-Konfigurator**:<br>- **Ausgabeformat:** `Excel (.xlsx)`, `CSV (.csv, Semikolon)` oder `Drucken / PDF`<br>- **Auswahl / Bereich:** `Alle Filme`, `Nur aktuell gefilterte Filme` oder `Nur ausgewählte Filme (X)`<br>- **Sortierung:** Titel, Jahr, FSK, Regal-Fach oder Trigger (meiste/wenigste zuerst)<br>- **Druck- & PDF-Optionen** (erscheinen bei `Drucken / PDF`):<br>  - **Gruppierung:** Nicht gruppieren, Regal-Fach, FSK oder Genre<br>  - **Poster-Vorschaubilder mitdrucken**<br>  - **TMDB-QR-Code mitdrucken:** Erzeugt offline einen scharfen SVG-QR-Code in der Spalte **TMDB-QR**. Nach dem Scannen öffnet sich die direkte TMDB-Filmseite (`themoviedb.org/movie/<id>`). Hat ein Film noch keine gespeicherte TMDB-ID, wird automatisch ein **TMDB-Suche**-Link samt QR-Code erzeugt.<br>- **Spalten / Informationen auswählen (16 Optionen):** `Titel`, `Originaltitel`, `Jahr`, `FSK`, `Genres`, `Regie`, `Laufzeit (Min.)`, `Bewertung`, `Sortierung (Regal-Fach)`, `Filmreihe / Serie (inkl. fehlende Teile)`, `Notiz`, `Triggerwarnungen (6 Hauptkategorien)`, `Trigger-Prüfstatus`, `DoesTheDogDie-Link`, `TMDB-Link`, `Datenquelle`.<br>- **Triggerwarnungen im Export/PDF:** Zeigen **nur die 6 Hauptkategorien** (ohne Zähler oder Einzelnotizen) in der aktuellen App-Sprache (`de-CH` oder `en`). | Use **Export as Excel**, **Export as CSV**, or **Print / PDF** to open the **Export & Print Configurator**:<br>- **Output format:** `Excel (.xlsx)`, `CSV (.csv, semicolon)`, or `Print / PDF`<br>- **Selection / Scope:** `All movies`, `Filtered movies only`, or `Selected movies only (X)`<br>- **Sorting:** Title, Year, FSK, Shelf, or Triggers (most/fewest first)<br>- **Print & PDF Options** (visible when `Print / PDF` is selected):<br>  - **Grouping:** None, Shelf, FSK, or Genre<br>  - **Include poster thumbnails**<br>  - **Include TMDB QR code:** Generates an offline crisp SVG QR code in the **TMDB QR** column. Scanning opens the direct TMDB movie page (`themoviedb.org/movie/<id>`). If a movie has no saved TMDB ID yet, it falls back automatically to a **TMDB Search** link and QR code.<br>- **Choose columns / information (16 options):** `Title`, `Original title`, `Year`, `FSK`, `Genres`, `Director`, `Runtime (min)`, `Rating`, `Shelf`, `Series (incl. missing parts)`, `Note`, `Trigger warnings (6 main categories)`, `Trigger verification status`, `DoesTheDogDie link`, `TMDB Link`, `Data source`.<br>- **Trigger warnings in export/PDF:** Show **strictly the 6 main category names** (no counts or extra notes) in the current app language (`de-CH` or `en`). |

> `[SCREENSHOT: SC-11-export-print-tmdb-qr | Export- & Druck-Konfigurator mit TMDB-QR-Code / Export & Print Configurator with TMDB QR code | Callout: Select "Drucken / PDF", show "TMDB-QR-Code mitdrucken / Include TMDB QR code" checkbox, "TMDB-Link" column, and "Triggerwarnungen (6 Hauptkategorien)".]`

### 4.7 Sammlung sichern & laden (.json) / Saving & Loading Backups (.json)

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| - **Backup erstellen:** Tippe unter **Filme hinzufügen** auf **Sammlung speichern (.json)**. Die Datei (`filmsammlung_YYYY-MM-DD.json`, Version 2) enthält alle Filme, deine **Barcode-Zuordnungen** und deine **Regal-Fächer**.<br>- **Backup wiederherstellen:** Tippe auf **Sammlung laden (.json)**. Vorhandene Filme werden nach Bestätigung ersetzt (Legacy-V1-Dateien als reines Film-Array werden weiterhin unterstützt).<br>- **Wichtig für Android:** Da `allowBackup="false"` gesetzt ist, sichert Android die App-Daten nicht automatisch in der Google-Cloud. Nutze regelmässig `.json`-Backups oder das optionale Cloud-Sync-Konto. | - **Create backup:** Tap **Save collection (.json)** under **Add Movies**. The file (`filmsammlung_YYYY-MM-DD.json`, version 2) includes all movies, your **barcode mappings**, and your **shelf categories**.<br>- **Restore backup:** Tap **Load collection (.json)**. Existing movies are replaced after confirmation (legacy V1 movie-array JSON files remain supported).<br>- **Important for Android:** Because `allowBackup="false"` is enabled, Android does not back up app data to Google Drive automatically. Use `.json` backups regularly or enable optional Cloud Sync. |

### 4.8 Öffentlicher Lese-Link (/share/) / Public Read-Only Link (/share/)

| 🇩🇪 Deutsch (`de-CH`) | 🇬🇧 English (`en`) |
| :--- | :--- |
| Unter **Konto & Cloud-Sync → Gruppen & Rechte** findest du den Bereich **Öffentlicher Lese-Link (ohne Konto)**. Damit können Freunde deine Liste im Browser unter `https://filmsammlung.github.io/share/` ansehen (inklusive Suche und Filter), ohne ein Konto zu erstellen. Links sind jederzeit widerrufbar.<br>`[VERIFY: Muss auf dem Cloudflare Worker über migration_002_features.sql und addons/features.js aktiviert sein – falls die App einen Hinweis zur Aktivierung anzeigt, ist die Funktion serverseitig noch nicht freigeschaltet.]` | Inside **Account & Cloud Sync → Groups & Permissions**, you will find **Public read-only link (no account)**. Friends can browse your list at `https://filmsammlung.github.io/share/` (with search and filters) without creating an account. Links can be revoked anytime.<br>`[VERIFY: Requires migration_002_features.sql and addons/features.js on the Cloudflare Worker — if the app displays an activation notice, this feature is not yet enabled on the server.]` |

---

## 5. Einstellungen, Datenschutz & Fehlerbehebung / Settings, Privacy & Troubleshooting

### 5.1 Übersicht aller Einstellungen / Overview of All Settings

Klappe den Bereich **Einstellungen** auf. Alle Änderungen werden sofort gespeichert:

| Bereich / Section | Einstellung (DE) | Setting (EN) | Standard / Default |
| :--- | :--- | :--- | :--- |
| **Erscheinungsbild / Appearance** | `Sprache / Language:` | `Language:` | `Deutsch (Schweiz)` (`de-CH`) |
| | `Design:` (`Automatisch (System)`, `Hell`, `Dunkel`) | `Theme:` (`Automatic (System)`, `Light`, `Dark`) | `auto` |
| **Sortierung & Gruppierung / Sorting & Grouping** | `Regal-Fächer (Sortierkategorien)` | `Shelves (sorting categories)` | 16 Fächer / shelves |
| | `Standard-Sortierung:` | `Default sort:` | `Titel (A-Z)` (`title-asc`) |
| | `Standard-Gruppierung:` | `Default grouping:` | `Nicht gruppieren` |
| | `Unbekannte FSK sortieren:` (`Am Ende`, `Am Anfang`, `In der Mitte (als 99)`) | `Sort unknown FSK:` (`At the end`, `At the beginning`, `In the middle (as 99)`) | `Am Ende` (`end`) |
| | `Sortiersprache:` (`Deutsch (de-CH)`, `Englisch`) | `Sort locale:` (`Deutsch (de-CH)`, `English`) | `de` |
| **Import & Export** | `Nach Hinzufügen automatisch sortieren` | `Automatically sort after adding` | Aktiv / On (`true`) |
| | `Beim Import erste Zeile als Header überspringen` | `Skip first row as header when importing` | Aus / Off (`false`) |
| | `Import-Spalte:` (`Spalte 1 (A)`, `2 (B)`, `3 (C)`) | `Import column:` (`Column 1 (A)`, `2 (B)`, `3 (C)`) | `Spalte 1 (A)` (`0`) |
| | `Export-Bereich:` (`Alle Filme`, `Nur gefilterte Filme`) | `Export scope:` (`All movies`, `Filtered movies only`) | `Alle Filme` (`all`) |
| | `Export-Sortierung:` | `Export sort:` | `Titel (A-Z)` |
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
| - **Keine Werbung & kein Tracking:** Keine Werbe-SDKs, keine Analyse-Tracker.<br>- **Verschlüsselung:** Alle Übertragungen laufen per **HTTPS/TLS** über abgesicherte Cloudflare Workers (API-Keys liegen ausschliesslich serverseitig). Im optionalen Cloud-Sync werden Daten mit **AES-GCM** verschlüsselt gespeichert, Suchindizes mit **HMAC-SHA256** geschützt und Passwörter/Recovery-Codes mit **PBKDF2** gehasht.<br>- **Externe Dienste:** Cloudflare Workers & D1, TMDB (Metadaten & Poster), DoesTheDogDie (Trigger), Wikidata/Wikipedia (Fallback), Google Fonts (*Inter*), Open Products/Food Facts (optionale EAN-Suche), YouTube (bei Klick auf Trailer). Excel-Dateien (`.xlsx`) und TMDB-QR-Codes werden **rein lokal** im Gerät erstellt.<br>- **Datenschutzerklärung:** `https://filmsammlung.github.io/privacy/`<br>- **Konto dauerhaft löschen:** Entweder in der App unter **Konto & Cloud-Sync → Konto → Konto dauerhaft löschen** oder ohne App im Browser unter `https://filmsammlung.github.io/delete-account/` (per Recovery-Code oder Benutzername & Passwort). Lokale Filme auf deinem Gerät bleiben dabei erhalten; lösche sie bei Bedarf über **Liste leeren** oder durch Deinstallation der App. | - **No ads & no tracking:** No advertising SDKs or analytics trackers.<br>- **Encryption:** All network requests use **HTTPS/TLS** via secured Cloudflare Workers (API keys are strictly server-side). Optional Cloud Sync encrypts stored data with **AES-GCM**, protects lookup indexes with **HMAC-SHA256**, and hashes passwords/recovery codes with **PBKDF2**.<br>- **External services:** Cloudflare Workers & D1, TMDB (metadata & posters), DoesTheDogDie (triggers), Wikidata/Wikipedia (fallback), Google Fonts (*Inter*), Open Products/Food Facts (optional EAN lookup), YouTube (when you tap a trailer). Excel files (`.xlsx`) and TMDB QR codes are generated **100% locally** on your device.<br>- **Privacy Policy:** `https://filmsammlung.github.io/privacy/`<br>- **Permanently delete account:** Either inside the app via **Account & Cloud Sync → Account → Permanently delete account** or in any browser at `https://filmsammlung.github.io/delete-account/` (using your recovery code or username & password). Local movies on your device remain intact; remove them with **Clear list** or by uninstalling the app. |

### 5.4 Häufige Fragen (FAQ) & Fehlerbehebung / FAQ & Troubleshooting

| Problem / Frage | 🇩🇪 Lösung (`de-CH`) | 🇬🇧 Solution (`en`) |
| :--- | :--- | :--- |
| **Falscher Film oder nicht gefunden** | Jahr in Klammern anhängen (z. B. `Dune (2021)`) oder unter **Direkter TMDB-Link** die exakte `themoviedb.org/movie/...`-URL einfügen. | Add the year in brackets (e.g. `Dune (2021)`), or paste the exact `themoviedb.org/movie/...` URL into **Direct TMDB Link**. |
| **FSK fehlt („Unbekannt / Prüfung“)** | Tippe auf **Fehlende Infos neu suchen** oder trage die FSK manuell unter **Film bearbeiten** ein. Prüfe in den Einstellungen, ob `Bevorzugte Datenquelle` auf `Automatisch (TMDB → Wikidata)` steht. | Tap **Refetch missing info** or set the FSK rating manually inside **Edit Movie**. Check that **Preferred data source** in Settings is set to `Automatic (TMDB → Wikidata)`. |
| **„DoesTheDogDie-Limit erreicht (429)“ / Monatslimit** | Warte einige Minuten und senke ggf. `Max. Anfragen pro Minute`. Nutze beim Import die API-Sparoptionen. Beim Monatslimit erst nächsten Monat fortfahren oder das Budget in den Einstellungen prüfen `[VERIFY: serverseitige Tages-/Minutenlimits]`. | Wait a few minutes and lower **Max requests per minute** if needed. Use API-saving options during import. For the monthly limit, wait until next month or check your configured budget `[VERIFY: server-side rate caps]`. |
| **„Nur-Lesen-Modus“ / keine Änderungen möglich** | Du befindest dich in einer Gruppe mit der Rolle **Nur ansehen** (`Viewer`). Bitte den **Group Head**, deine Rolle anzupassen, oder wechsle zu **Persönliche Cloud**. | You are in a group with the **Viewer** role. Ask the **Group Head** to change your role, or switch back to **Personal cloud**. |
| **Anmelde-/Sync-Fehler (HTTP 401, 403, 404, 409, 410)** | `401`: Sitzung abgelaufen / Zugangsdaten falsch. `403`: fehlende Gruppenrechte. `404`: Eintrag/Einladung abgelaufen. `409`: Benutzername bereits vergeben. `410`: Einladungscode maximal oft genutzt. Prüfe bei Serverfehlern auch `https://filmsammlung.github.io/#status`. | `401`: Session expired / invalid credentials. `403`: missing group permissions. `404`: entry/invite expired. `409`: username already taken. `410`: invite reached max uses. For server issues, check `https://filmsammlung.github.io/#status`. |
| **Passwort vergessen** | Öffne **Anmelden → Passwort / Benutzername / Name per Recovery-Code ändern**, gib deinen 20-stelligen Recovery-Code ein und setze ein neues Passwort. Ohne Recovery-Code wende dich an den Support. | Open **Sign in → Reset password / username / name with recovery code**, enter your 20-character recovery code, and set a new password. Without a recovery code, contact support. |
| **Kein QR-Code auf dem PDF-Ausdruck** | Öffne **Drucken / PDF**, wähle als Ausgabeformat **Drucken / PDF** und aktiviere ausdrücklich **TMDB-QR-Code mitdrucken**. | Open **Print / PDF**, select the **Print / PDF** output format, and explicitly check **Include TMDB QR code**. |
| **Web-App zeigt ältere Version nach Update** | Seite hart neu laden (Browser-Refresh / Tab schliessen und neu öffnen), damit der Service Worker (`filmsammlung-app-v17`) aktualisiert wird. | Hard-refresh the page (or close and reopen the tab) so the Service Worker (`filmsammlung-app-v17`) updates to the latest version. |
| **Barcode-Kamera öffnet sich im Browser nicht** | Der native Kamera-Scanner steht nur in der **Android-App (APK)** zur Verfügung. Im Browser gibst du den Code oder Filmtitel manuell im Dialog ein. | The native camera scanner is available only in the **Android App (APK)**. In the browser, enter the barcode or movie title manually in the dialog. |
| **APK-Update schlägt fehl / „Update failed“** | Stelle sicher, dass die neue APK mit demselben Signaturschlüssel signiert wurde wie die installierte Version `[VERIFY: Download-Quelle / Store-Signatur]`. Sichere vorher vorsorglich eine `.json`-Datei und prüfe ausreichenden freien Speicherplatz. | Ensure the new APK is signed with the same signing key as the installed version `[VERIFY: distribution channel / Play signing]`. Export a `.json` backup first and check available storage. |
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

### Einzel-Checkliste / Capture List (14 Captures)

| ID | Bildschirm / Screen | Gerät / Frame | Auflösung / Resolution | Modus / Theme | Schwärzen / Redact | Hinweise / State |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `SC-01-language-onboarding` | Sprache wählen (Erststart) | Android Phone + Desktop Web | `1080×2400` / `1440×900` | Light | — | Frischer Start ohne gespeichertes `filmsammlung_lang` |
| `SC-02-overview-home` | Hauptansicht mit 6–10 Beispiel-Filmen | Android Phone + Desktop Web | `1080×2400` / `1440×900` | Light & Dark | Persönliche Notizen | Zeigt FSK-Legende, Eingabe, Filter, Liste |
| `SC-03-barcode-scan-dialog` | Barcode / QR-Code Dialog | Android Phone | `1080×2400` | Light | — | Nach Test-Scan mit aktivem **Stapel-Scan** & `1 gescannt` |
| `SC-04-filter-sort-trigger-exclude` | Filter, Sortierung & Trigger ausschliessen | Desktop Web (+ Mobile optional) | `1440×900` | Light | — | Bereich **Trigger ausschliessen** aufgeklappt, 1–2 Chips aktiv |
| `SC-05-movie-description-trailer` | Filmbeschreibung mit Trailer | Android Phone + Desktop Web | `1080×2400` / `1440×900` | Light | — | Film mit Poster, Beschreibung, FSK und YouTube-Trailer |
| `SC-06-trigger-details-dialog` | Triggerwarnungen Detail-Dialog | Android Phone | `1080×2400` | Light & Dark | — | Film mit bestätigten Triggern + Einzel-Karten sichtbar |
| `SC-07-random-movie-and-widget` | Zufallsfilm-Dialog & Startbildschirm-Widget | Android Phone | `1080×2400` | Light | Persönliche Wallpaper-Infos | Zwei Teilbilder oder Collage: Dialog + Homescreen-Widget |
| `SC-08-missing-series-parts` | Fehlende Teile von Filmreihen | Desktop Web (+ Mobile optional) | `1440×900` | Light | — | Mind. 1 unvollständige Reihe mit **Hinzufügen**-Taste |
| `SC-09-edit-movie-and-bulk-bar` | Film bearbeiten & Stapelbearbeitung | Desktop Web | `1440×900` | Light | Eigene Notizen | 2 Filme ausgewählt (Bulk-Bar sichtbar) + Edit-Dialog |
| `SC-10-smart-import-preview` | Import-Vorschau (Smart-Import) | Desktop Web | `1440×900` | Light | Private Dateipfade | Beispiel-Excel geladen mit mind. 1 Duplikat & 1 unvollständiger Zeile |
| `SC-11-export-print-tmdb-qr` | Export- & Druck-Konfigurator + PDF-Vorschau | Desktop Web | `1440×900` | Light | — | Format `Drucken / PDF`, **TMDB-QR-Code mitdrucken** an, Spalte `TMDB-Link` an |
| `SC-12-settings-dtdd-cache` | Einstellungen (DTDD-Limits & Cache) | Desktop Web (+ Mobile optional) | `1440×900` | Light | — | **Einstellungen** aufgeklappt, Fokus auf DTDD & Cache |
| `SC-13-account-recovery-code` | Konto erstellt / Recovery-Code | Android Phone oder Desktop Web | `1080×2400` / `1440×900` | Light | **Recovery-Code, Benutzername, Konto-ID** | Warnbanner deutlich sichtbar, Testkonto nutzen |
| `SC-14-groups-invites-share` | Gruppen, Einladungen & `/share/` | Desktop Web | `1440×900` | Light | **Einladungscode/-Link, Mitgliedernamen, Share-Token** | Mit Demo-Gruppe (`Group Head`) und 1 offener Einladung |

---

*Erstellt auf Basis des aktuellen Filmsammlung-Quellcodes. Stand: 2026-12-21.*  
*Generated from the current Filmsammlung source code. Last updated: 2026-12-21.*
