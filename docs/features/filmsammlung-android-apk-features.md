# Filmsammlung Android APK (`com.filmsammlung.chvklm`)

Dokumentierter Funktionsumfang der nativen Android-Applikation (`app/build.gradle.kts`, `app/src/main/AndroidManifest.xml`, `app/src/main/java/com/filmsammlung/chvklm/`, `.github/workflows/`), direkt abgeleitet aus dem aktuellen Quellcode. Eine kompakte Zusammenfassung fuer GitHub Pages liegt unter `github-pages/FEATURES.md`.

---

## 1. Technische Konfiguration & Manifest (`app/build.gradle.kts`, `AndroidManifest.xml`)

- **Paket & SDK-Ziele:**
  - `applicationId`: `com.filmsammlung.chvklm` (`namespace = "com.filmsammlung.chvklm"`)
  - `minSdk`: `24` (Android 7.0), `compileSdk`: `36` (`minorApiLevel = 1`), `targetSdk`: `36`
  - `versionCode`: `1`, `versionName`: `"1.0"`
  - Toolchain: AGP `9.1.1`, Kotlin `2.4.21`, Jetpack Compose BOM `2024.09.00`, `play-services-code-scanner:16.1.0`
- **Datensparsame Berechtigungen (`AndroidManifest.xml`):**
  - **Keine `android.permission.CAMERA`:** Der native Barcode-Scanner nutzt Google Play Services (`GmsBarcodeScanning`), sodass die App selbst keinerlei Kameraberechtigung anfordert.
  - Deklarierte Berechtigungen: `INTERNET`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_DATA_SYNC`, `POST_NOTIFICATIONS`, `WAKE_LOCK`.
  - `android:allowBackup="false"` sowie `launchMode="singleTop"` und `adjustResize` fuer stabile Formulareingaben und WebView-Zustaende bei Orientierungswechseln (`configChanges`).

---

## 2. Offline-Asset-Mirroring & Haertung der WebView-Host-App (`MainActivity.kt`)

- **Offline-Hosting unter virtueller Origin:**
  - Alle WebApp-Dateien (`filmsammlung.html`, `css/`, `js/`, `icons/`, `manifest.webmanifest`, `js/vendor/zxing_reader.wasm` mit `958'792` Bytes) sind direkt in `app/src/main/assets/` gespiegelt (automatisch ueberwacht durch `.github/workflows/verify-assets.yml`).
  - Die WebView laedt die lokale Anwendung ueber **`https://filmsammlung.local/filmsammlung.html`** mittels custom Asset-Resolver – ohne HTTP-Server und **komplett offline lauffaehig**.
  - Strikte Haertung: `allowFileAccess = false`, `mixedContentMode = MIXED_CONTENT_NEVER_ALLOW`.
- **Jetpack Compose & System-Integration:**
  - Randlose Darstellung (`enableEdgeToEdge()` mit `safeDrawingPadding()` im Normalbetrieb).
  - Vollstaendige Zurueck-Steuerung ueber Compose `BackHandler` zur Navigation innerhalb von Dialogen/WebView-Historie.
  - JavaScript-Dialoge (`alert`, `confirm`, `prompt`) werden sauber als native Android `AlertDialog`-Fenster dargestellt.
  - Datei-Auswahldialog (`onShowFileChooser` mit `ActivityResultContracts.GetContent`) fuer `*/*` erlaubt den Import von JSON-, CSV-, XLSX-Dateien sowie Barcode-Fotos direkt aus dem Geraetespeicher.
  - **Vollbild-Trailer-Unterstuetzung (`onShowCustomView` / `onHideCustomView`):** Wechselt beim Vollbild-Abspielen von `youtube-nocookie.com`-Trailern nahtlos in den querformatigen Vollbildmodus (`SCREEN_ORIENTATION_SENSOR_LANDSCAPE`) inkl. Ausblenden der Systemleisten via `WindowInsetsControllerCompat`.

---

## 3. Fuenf native JavaScript-Bridges (`MainActivity.kt`)

Zwischen WebApp (`window.*`) und nativem Kotlin-Code bestehen genau **5 dedizierte `@JavascriptInterface`-Schnittstellen**:

1. **`AndroidDownloadBridge`:**
   - Methode `saveBase64File(base64Data, mimeType, fileName)` speichert JSON-, CSV- und XLSX-Exporte direkt im systemweiten Download-Ordner via `MediaStore.Downloads` (Android 10+ / API 29+) bzw. `getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS)` (API 24–28) inklusive Toast-Rueckmeldung.
2. **`AndroidPrintBridge`:**
   - Methode `printPage(jobName)` uebergibt die gerenderte Regal-Liste direkt an den Android-Systemdruckdienst (`PrintManager` / `createPrintDocumentAdapter`) zum Drucken oder nativen Speichern als PDF.
3. **`AndroidWidgetBridge`:**
   - Synchronisiert den Sammlungs-Snapshot (`movies_snapshot_json`) und die aktive Spracheinstellung (`de-CH` / `en`) in gemeinsame Preferences und loest ein sofortiges Update aller platzierten Startbildschirm-Widgets aus.
4. **`AndroidTriggerCheckBridge`:**
   - Startet und stoppt den nativen Hintergrund-Abgleich (`TriggerCheckForegroundService`) mit uebergebener Titel-/TMDB-Payload und empfaengt Live-Fortschritt und Ergebnisse per Broadcast-Events zurueck in der WebView.
5. **`AndroidBarcodeBridge`:**
   - Oeffnet auf Anfrage der WebApp den nativen `BarcodeScannerHelper` und liefert gescannte EAN-/UPC-/QR-Werte direkt an den Barcode-Workflow der WebApp zurueck.

---

## 4. Nativer Barcode-Scanner ohne Kamera-Berechtigung (`BarcodeScannerHelper.kt`)

- Basiert auf `GmsBarcodeScanning` (`com.google.mlkit.vision.DEPENDENCIES = barcode_ui`).
- Unterstuetzte Formate: `FORMAT_EAN_13`, `FORMAT_EAN_8`, `FORMAT_UPC_A`, `FORMAT_UPC_E`, `FORMAT_CODE_128`, `FORMAT_CODE_39`, `FORMAT_QR_CODE` sowie `enableAutoZoom()`.
- Da die Scan-Oberflaeche isoliert durch Google Play Services ausgefuehrt wird, benoetigt `Filmsammlung` selbst **kein `CAMERA`-Recht**.

---

## 5. Startbildschirm-Widget (`RandomMovieWidgetProvider.kt`)

- **Zufallsfilm direkt auf dem Homescreen (`random_movie_widget_info.xml`):**
  - Zeigt einen zufaellig aus dem lokal synchronisierten Snapshot ausgewaehlten Film/Serie mit Titel, Erscheinungsjahr, FSK-Angabe, Genres und Regal-Fach an.
  - **Sofort-Shuffle (`ACTION_WIDGET_NEXT_MOVIE`):** Integrierte Schaltflaeche waehlt per Tippen direkt auf dem Homescreen den naechsten Eintrag aus.
  - **Tap-to-Open:** Ein Tippen auf die Karte oeffnet `MainActivity` direkt.
  - Zweisprachig (`de-CH` / `en`) synchronisiert mit der App-Sprache ueber `AndroidWidgetBridge`.

---

## 6. Vordergrund-Dienst fuer Serien- & Triggerwarnungs-Abgleich (`TriggerCheckForegroundService.kt`, `TriggerCheckStore.kt`)

- **Stabiler Hintergrundlauf (`foregroundServiceType="dataSync"`):**
  - Fuehrt groessere Batch-Pruefungen fuer DoesTheDogDie-Triggerwarnungen (inkl. TMDB-Episoden-/Staffel-Aufloesung fuer Serien) ueber die Cloudflare-Worker-Proxys im Vordergrund-Service weiter – auch wenn das Display ausgeschaltet wird (`PARTIAL_WAKE_LOCK`).
  - Persistente Fortschrittsbenachrichtigung (inkl. Laufzeit-Abfrage von `POST_NOTIFICATIONS` ab Android 13 / API 33) mit Statuszaehler, Treffern und Rate-Limit-Pausierung.
  - Persistiert Zwischenergebnisse und Abbruchzustaende sicher ueber `TriggerCheckStore`, sodass sie beim naechsten App-Fokus vollstaendig in die WebApp uebernommen werden.

---

## 7. Deep Linking & verifizierte Android App Links (`InviteDeepLinkParser.kt`)

- **Unterstuetzte Link-Formate (`AndroidManifest.xml`):**
  - HTTPS App Links: `https://filmsammlung.github.io/invite` (verifiziert ueber `github-pages/.well-known/assetlinks.json`)
  - Custom Schemes: `filmsammlung://join`, `filmsammlung://invite`, `app://invite` sowie Intent-Extras (`invite_code`, `code`, `group`).
- **Vollstaendige Lifecycle-Abdeckung (`MainActivity.kt`):**
  - Verarbeitet Einladungslinks beim Kaltstart (`onCreate`), bei bereits geoeffneter App (`onNewIntent`) und beim Wiederaufnehmen (`onResume`) samt Duplikat-Schutz (`KEY_LAST_HANDLED_INTENT_URI`) und Validierung ueber `InviteDeepLinkParser`.

---

## 8. Automatisierte Builds, Asset-Paritaet & Tests (`.github/workflows/`)

- **APK- & AAB-Build (`build-apk.yml`, JDK 21):**
  - Erzeugt ueber `./gradlew :app:assembleDebug` eine installierbare `Filmsammlung.apk` (veroeffentlicht ueber GitHub Releases & Artefakt `Filmsammlung-apk`; keine Google-Play-Store-Veroeffentlichung oder Abrechnung) sowie optional ein signiertes `Filmsammlung-release.aab` (`./gradlew :app:bundleRelease`), sofern Keystore-Secrets konfiguriert sind.
- **Asset-Paritaet (`verify-assets.yml`):**
  - Mit `paths:`-Filtern und `concurrency` (`cancel-in-progress: true`); prueft JS-Syntax (`node --check`) sowie bitgenaue Paritaet der 3-Wege-Spiegelung (`root` -> `app/src/main/assets/` und `github-pages/app/` via `sync-pages.yml`) inklusive `zxing_reader.wasm` (`958'792` Bytes, SHA-256 `98354cd653ca45dd875673c34ab4b0e995672f3eda758d6ab79a1ed8b77811f1`).
- **Android-Tests (`android-e2e.yml`, JDK 21):**
  - Fuehrt statische Gates (inkl. exakter `zxing_reader.wasm`-Groessen-/SHA-256-Pruefung auf allen vorhandenen Kopien), JUnit-/Robolectric-Unit-Tests, Debug-APK-Artefakt (`Filmsammlung-debug-apk`, `retention-days: 7`) und Emulator-Instrumentierungstests (`emulator-e2e` nur bei `push`/`workflow_dispatch`) aus. Fehlerberichte werden nur `if: failure()` (`retention-days: 7`) hochgeladen.
  - `MainActivityE2ETest.kt` entpackt den `evaluateJavascript`-Rueckgabewert per `org.json.JSONTokener` vor der strikten `org.json.JSONObject`-Pruefung der Trailer-Vollbild-Attribute.
