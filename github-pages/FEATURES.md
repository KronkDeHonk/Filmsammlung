# Filmsammlung – Feature-Uebersicht (Android APK & Web-Suite)

Dieses Dokument fasst den Funktionsumfang der nativen **Android-App (`com.filmsammlung.chvklm`)** direkt aus dem aktuellen Quellcode zusammen und verlinkt auf die separaten Detail-Listen fuer das **Portal (`/portal/`)** und die **WebApp (`/app/`)**:

- **[Portal WebApp & PWA – Feature-Liste](./portal/FEATURES.md)**
- **[Filmsammlung WebApp & PWA – Feature-Liste](./app/FEATURES.md)**

---

## Filmsammlung Android APK (`com.filmsammlung.chvklm`)

### 1. Systemkonfiguration & Datenschutz (`AndroidManifest.xml`, `build.gradle.kts`)
- **Paket & Plattform:** `applicationId = "com.filmsammlung.chvklm"`, `minSdk = 24` (Android 7.0), `targetSdk = 36`, `compileSdk = 36`, `versionCode = 1`, `versionName = "1.0"`.
- **Keine Kamera-Berechtigung:** Verzicht auf `android.permission.CAMERA` durch Nutzung des systemweiten Google Play Services Code Scanners (`GmsBarcodeScanning`).
- **Minimalberechtigungen:** Nur `INTERNET`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_DATA_SYNC`, `POST_NOTIFICATIONS` und `WAKE_LOCK`; zudem `android:allowBackup="false"` sowie `launchMode="singleTop"`.

### 2. Offline-App-Hosting & WebView-Integration (`MainActivity.kt`)
- **Gebundene Offline-Assets:** Die gesamte WebApp inklusive `zxing_reader.wasm` (`958'792` Bytes, SHA-256 `98354cd653ca45dd875673c34ab4b0e995672f3eda758d6ab79a1ed8b77811f1`) wird per 3-Wege-Spiegelung (`root` -> `app/src/main/assets/` und `github-pages/app/`) gebuendelt und lokal ueber `https://filmsammlung.local/filmsammlung.html` ausgeliefert (`allowFileAccess = false`, `mixedContentMode = MIXED_CONTENT_NEVER_ALLOW`).
- **Randlose Compose-Oberflaeche:** `enableEdgeToEdge()`, sichere Insets (`safeDrawingPadding`), native Zurueck-Steuerung (`BackHandler`), native `AlertDialog`-Fenster fuer Web-Rueckfragen sowie Datei-Picker (`*/*`) fuer JSON-, CSV-, XLSX- und Foto-Imports.
- **Vollbild-Trailer:** Querformat-Vollbildmodus (`SCREEN_ORIENTATION_SENSOR_LANDSCAPE`) mit ausgeblendeten Systemleisten fuer eingebettete `youtube-nocookie.com`-Trailer.

### 3. Native JavaScript-Bridges & Hardware-Funktionen
- **`AndroidDownloadBridge`:** Speichert JSON-, CSV- und XLSX-Exporte direkt im Downloads-Ordner ueber `MediaStore.Downloads` (Android 10+) bzw. im externen App-Download-Verzeichnis (Android 7–9).
- **`AndroidPrintBridge`:** Bindet den Android-Systemdruckdienst (`PrintManager`) fuer Regal-Listen und PDF-Ausgaben direkt an.
- **`AndroidBarcodeBridge` (`BarcodeScannerHelper.kt`):** Startet die `GmsBarcodeScanning`-Oberflaeche fuer EAN-13, EAN-8, UPC-A, UPC-E, Code-128, Code-39 und QR-Codes mit Auto-Zoom.
- **`AndroidWidgetBridge` (`RandomMovieWidgetProvider.kt`):** Synchronisiert den Filmbestand und die Sprache (`de-CH` / `en`) fuer das Startbildschirm-Widget mit Titel, Jahr, FSK, Genres, Regal-Fach und Sofort-Shuffle-Taste.
- **`AndroidTriggerCheckBridge` (`TriggerCheckForegroundService.kt`, `TriggerCheckStore.kt`):** Fuehrt mehrteilige DoesTheDogDie- und TMDB-Serienpruefungen zuverlaessig im `dataSync`-Vordergrunddienst mit Fortschrittsbenachrichtigung (`POST_NOTIFICATIONS`) und `PARTIAL_WAKE_LOCK` aus.

### 4. Deep Links & App Links (`InviteDeepLinkParser.kt`)
- Oeffnet Einladungen direkt in der App ueber `https://filmsammlung.github.io/invite` (verifiziert ueber `.well-known/assetlinks.json`), `filmsammlung://join`, `filmsammlung://invite` und `app://invite` sowohl bei Kaltstart als auch im laufenden Betrieb.

### 5. CI/CD, Spiegelung & Bereitstellung
- **`build-apk.yml` (JDK 21):** Veroeffentlicht `Filmsammlung.apk` ueber GitHub Releases & Artefakt `Filmsammlung-apk` (plus optionales signiertes Release-AAB bei hinterlegten Secrets; keine Google-Play-Store-Veroeffentlichung oder Abrechnung).
- **`android-e2e.yml` (JDK 21):** Exakte `zxing_reader.wasm`-Groessen-/SHA-256-Pruefung auf vorhandenen Kopien, Fehlerberichte nur `if: failure()` (`retention-days: 7`), `Filmsammlung-debug-apk` beibehalten (`retention-days: 7`), `emulator-e2e` nur bei `push`/`workflow_dispatch`.
- **`verify-assets.yml` / `sync-pages.yml` / `reverse-sync-to-source.yml` / `e2e-pwa-pages.yml`:** JS-Syntax, `paths:`-Filter, `concurrency` & 3-Wege-Paritaet; bidirektionaler Allowlist-Sync fuer `.github/` (ohne `rm -rf pages-repo/.github` oder `rm -rf source-repo/github-pages/.github`) inkl. abgesichertem PDF-Restore (`[ -f "/tmp/existing-pdfs/${pdf}" ]`) und `de-CH`-Check fuer `.js`; Live-Pruefung mit `gate`-Job, Playwright-Cache und `.m-diagram-frame svg`-Pruefung (`>= 4` SVGs mit `viewBox`, `width > 0` fuer sichtbare SVGs).
