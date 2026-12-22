# Filmsammlung — Verified Feature Inventory

> **Scope & Verification Method:** Every feature listed below was verified directly from the files, workflows, scripts, manifests, SQL schemas, and documentation present in this workspace. Items that cannot be verified locally (such as remote GitHub state on `Filmsammlung/filmsammlung.github.io` or external Cloudflare Workers whose source code is not stored in this repository) or that conflict across files are explicitly marked in **Section 5 (Unconfirmed, Template-Only & Discrepant Items)**.

---

## 1. Overview & Relationship Between Both Repositories

- **Monorepo Origin (`KronkDeHonk/Filmsammlung`):** Hosts the core HTML5/JS web application (`filmsammlung.html`, `js/`, `css/`, `icons/`, `manifest.webmanifest`, `sw.js`), the Android hybrid wrapper (`app/`), the Cloudflare Workers (`cloudflare-d1-worker/`, `cloudflare-ddd-proxy/`), the bilingual documentation (`docs/manual/`), and the source tree for the website/portal (`github-pages/`, `.github/pages-workflow-template.yml`).
- **Automated Sync to GitHub Pages (`Filmsammlung/filmsammlung.github.io`):** `.github/workflows/sync-pages.yml` validates the web assets and manual sync, builds 3 Chromium PDF manuals, stages both the portal (`github-pages/`) and the web app (`filmsammlung.html`, `css/`, `js/`, `icons/`, `manifest.webmanifest`, `sw.js`), and pushes updates (excluding `.github/`) to `Filmsammlung/filmsammlung.github.io`.
- **Shared Core Across Targets:**
  - **Android App (`com.filmsammlung.chvklm`):** Bundles the web core inside `app/src/main/assets/` and wraps it in a Jetpack Compose `WebView` with native Android bridges for storage exports, printing, home-screen widget updates, ML Kit barcode/QR scanning, and foreground trigger checks.
  - **Hosted Web App (`/app/`):** Serves the identical HTML5/JS core as an installable standalone PWA on `filmsammlung.github.io/app/`.
  - **Cloudflare Backend (`filmsammlung-db`, `ddd-proxy`):** Shared HTTPS backend used by the Android app, the `/app/` PWA, and the `/portal/` companion tools (`/invite/`, `/share/`, `/delete-account/`, live `/health` status).

---

## 2. Features of `Filmsammlung/filmsammlung.github.io`

*Verified from `github-pages/`, `.github/workflows/sync-pages.yml`, `.github/pages-workflow-template.yml`, `.github/scripts/check_manual_sync.py`, and `README_GITHUB_PAGES.md`.*

### 2.1 Non-Overlapping Dual-PWA & Static Website Layout
- **Static Root Website (`/`):** Serves `index.html`, `404.html`, `offline.html`, `.nojekyll`, `.well-known/assetlinks.json`, `assets/`, `invite/`, `manual/`, `privacy/`, `share/`, and `delete-account/` without placing any root `manifest.webmanifest` or root `sw.js` that claims `scope: "/"`.
- **Scoped Portal PWA (`/portal/`):** Separate installable companion PWA (`FS Portal` / `Filmsammlung Portal`, `id` and `start_url` scoped to `/portal/`, own `portal-manifest.webmanifest`, own `portal-sw.js` cache `filmsammlung-portal-v25`, dedicated `portal/assets/icons/`).
- **Scoped Web App PWA (`/app/`):** Separate installable main app PWA (`Filmsammlung`, `id` and `start_url` scoped to `/app/`, `launch_handler: auto`, `handle_links: preferred`, own `manifest.webmanifest`, own `sw.js` cache `filmsammlung-app-v25`, dedicated `app/icons/`).
- **Subpath (`<BASE>`) Portability:**
  - `github-pages/assets/site.js` dynamically detects `SITE_BASE` from its script path so navigation, service worker registration (`/portal/sw.js` with `scope: PORTAL_SCOPE`), and redirects work identically on `https://filmsammlung.github.io/` and on project subpaths such as `/test/`.
  - `.github/pages-workflow-template.yml` computes `BASE=""` for `*.github.io` repositories or `BASE="/<repo>"` for project repositories, rewrites root-relative attributes and manifest paths accordingly, and stages conditional sanity checks.

### 2.2 Portal Pages & Online Companion Tools
- **Portal Overview (`index.html`):**
  - Bilingual (`de-CH` / `en`) landing page with drawer navigation (`☰`), persistent language switcher, and direct cards for Manual, Invite, Live Cloud Status, Account Deletion, and Privacy Policy.
  - **Quick Invite Box:** Accepts 8-character or 32-char hex codes or full invite URLs and routes to `/invite/` or the app.
  - **Live Cloud Status (`#status`):** Polls `https://filmsammlung-db.luca-mathias.workers.dev/health` and displays live states for Worker API, D1 database binding, tables readiness, and AES-GCM encryption status.
  - **Direct Contact & Email Copy:** Pre-filled `mailto:filmsammlung@bluewin.ch` action plus one-click clipboard copy.
- **Group Invite Resolver (`/invite/`):**
  - Parses invite codes from query parameters (`?code=`, `?invite=`, `?group=`), path (`/invite/<code >`), or hash routes, and builds both Android `filmsammlung://join?code=...` intent URLs and `/app/?code=...` web links with automatic browser fallback and copy-to-clipboard button.
- **Public Read-Only Movie Viewer (`/share/`):**
  - Loads revocable shared group collections (`GET /public/share/<token>`) in the browser with no account required, featuring live search (title, director, genre, shelf category), FSK dropdown filtering, lazy-loaded HTTPS posters, and FSK badges.
- **Self-Service Account & Data Deletion (`/delete-account/`):**
  - Browser-based permanent deletion supporting both **20-character Recovery Code** (`POST /auth/recover`) and **Username + Password** (`POST /auth/login`), followed by immediate `DELETE /auth/me` deletion with explicit confirmation checkbox and documented email fallback.
- **Privacy Policy (`/privacy/`):**
  - Full `de-CH` and `en` privacy disclosure covering local-only vs. optional cloud storage, `allowBackup="false"`, AES-GCM encryption at rest, HMAC-SHA256 lookups, PBKDF2 password/recovery hashing, bundled SheetJS (zero third-party CDN uploads), no tracking/ads, and TMDB/DTDD/Wikidata attribution.
- **Interactive User Manual (`/manual/`):**
  - Searchable, bilingual (`de-CH` / `en`) browser manual featuring 4 bundled SVG architecture/workflow/navigation/trigger diagrams and direct downloads for the 3 generated PDF editions (`de-en`, `de`, `en`) with PDF table-of-contents bookmarks.
- **Offline & Error Fallback Pages:** Dedicated `offline.html` and `404.html` integrated into the bilingual portal shell, plus Safari "Add to Home Screen" installation guide modals (`site.js` & `js/pwa.js`).
- **Android Digital Asset Links (`.well-known/assetlinks.json`):** Declares `delegate_permission/common.handle_all_urls` for `com.filmsammlung.chvklm`.

---

## 3. Features of `KronkDeHonk/Filmsammlung`

*Verified from `app/`, `filmsammlung.html`, `js/`, `css/`, `cloudflare-d1-worker/`, `cloudflare-ddd-proxy/`, `docs/manual/`, and `.github/workflows/`.*

### 3.1 Core Library, Metadata & Trigger Warnings (`filmsammlung.html`, `js/`)
- **Hybrid Metadata Acquisition (`js/api.js`, `js/config.js`):**
  - Supports **Movies, TV Series, TMDB Links, and Manual Entries** (`mediaType`: `movie`, `tv`, `other`), including batch line-by-line input and single-title addition.
  - Fetches TMDB metadata (`tmdb.luca-mathias.workers.dev` proxy), including posters, synopsis, runtime, vote average, director/creator, genres, **FSK age rating** (`0`, `6`, `12`, `16`, `18`, `none`, `unknown`), missing parts of TMDB **film series/collections**, and optional trailers (YouTube `youtube-nocookie.com` opt-in toggle in settings).
  - **Fallback Metadata Chain:** Automatically or selectively falls back to **Wikidata SPARQL** and **German Wikipedia** FSK lookup when TMDB data is missing or when Wikidata mode is selected (`auto`, `tmdb`, `wikidata`).
- **DoesTheDogDie Content / Trigger Warnings (`js/api.js`, `js/config.js`):**
  - Queries community trigger warnings through `ddd-proxy.luca-mathias.workers.dev` and consolidates them into **6 main categories**:
    1. Animal Suffering & Death (`animal`)
    2. Violence, Abuse & Gore (`violence`)
    3. Sexual & Physical Assault (`sexual`)
    4. Mental Health & Self-Harm (`mental`)
    5. Discrimination & Slurs (`discrimination`)
    6. Fear, Shock & Phobias (`fear`)
  - Translates trigger labels into **de-CH** via `translate.luca-mathias.workers.dev` with a persistent **localStorage translation cache** that users can inspect, export (`.json`), and import (`.json`).
  - Configurable **rate-limit guards** (requests per minute and per month, usage counter, manual reset, bulk "Check remaining movies" / "Reload all triggers", and a live background progress/stop banner).
- **Rich Library Organization & Discovery (`js/app.js`):**
  - **Search, Filter & Group:** Live search across title/director/genre, FSK filter chips, genre filter, physical **16 default customizable shelf categories** (e.g., `Fantasy`, `Thriller`, `Anime`, `RomCom`, editable/addable/removable), entry-status filter (manual, missing poster, TV, linked TMDB, FSK unknown, no triggers, triggers unchecked), and grouping by FSK, genre, shelf, trigger, or status.
  - **Trigger Exclusion Filter:** Hide movies matching selected trigger warnings via searchable trigger chips.
  - **Sorting & Deduplication:** 12+ sort options (title, year, FSK, FSK unknown first, shelf, trigger count asc/desc, no triggers first, manual first, no poster first), duplicate detection/removal (`skip` or `replace`), missing-info refetching, and a **Random Movie picker** (`Zufallsfilm`) respecting active filters.
  - **Multi-Select & Bulk Action Bar:** Batch assign shelf compartments, trigger checks, or delete multiple selected entries.
  - **Developer Protocol Terminal:** Optional collapsible Request/Response log panel (TMDB, DoesTheDogDie, translations) with copy and clear actions.
- **Import, Export, Print/PDF & Backups (`js/xlsx-handler.js`, `js/app.js`):**
  - **Smart File Import:** Parses `.xlsx`, `.xls`, `.csv`, and `.txt` locally via bundled SheetJS (`js/vendor/xlsx.full.min.js`) with fuzzy title matching, configurable column index (`A`/`B`/`C`), and optional header-row skipping.
  - **Configurable Export & Print/PDF:** Exports `.xlsx`, `.csv`, or print/PDF layouts with user-selectable scope (`all` or `filtered`), sort order, grouping, 16 selectable columns (`EXPORT_COLUMNS`), optional movie posters, and offline-rendered **SVG QR codes linking to TMDB** (`qrcode-svg.js`).
  - **Full Collection Backup (`.json`):** Exports and restores collection JSON snapshots including metadata and shelf organization.
- **Local Privacy-First Storage & UI Preferences:**
  - Persists movies, settings, collections cache, de-CH translation cache, and optional cloud session in `localStorage` (`filmsammlung_movies_v1`, `filmsammlung_settings_v1`, etc.); themes support `auto`, `light`, and `dark`; bilingual `de-CH` and `en` UI.

### 3.2 Cloud Sync, Groups & Account System (`js/sync.js`, `cloudflare-d1-worker/`)
- **Optional Zero-Email Cloud Account (`cloudflare-d1-worker/src/worker.js`, `schema.sql`):**
  - Register (`POST /auth/register`), sign in (`POST /auth/login`), recover access (`POST /auth/recover`), update profile/display name (`PATCH /auth/profile`), or permanently delete account (`DELETE /auth/me`) using a display name, optional username, password, and generated **20-character Recovery Code** (no email or Google account required).
  - **Personal & Group Movie Sync:** Bidirectional sync for `user_movies` and `group_movies` (up to 500 items per batch), conflict/version polling via `/groups/:id/version` with HTTP `ETag` (`304 Not Modified`), and offline/online status badges.
  - **Group Collaboration & Roles:** Supports `head`, `co_head`, `editor`, and `viewer` roles, ownership transfer (`head` -> member), invite generation (8-character or 32-char hex codes with configurable default role, expiration, and `max_uses`), and `/invite` + `/.well-known/assetlinks.json` worker routes.
  - **Revocable Public Share Links:** Create, list, and revoke (`handleCreateShare`, `handleListShares`, `handleRevokeShare`) token-hashed read-only share links (`/share/?token=...`) viewable on `filmsammlung.github.io/share/`.
- **Backend Security & Proxy Hardening (`cloudflare-d1-worker/`, `cloudflare-ddd-proxy/`):**
  - **Encryption & Auth:** Server-side `AES-GCM` (`enc:v1:...`) encryption for PII, group/role fields, and movie payloads; `HMAC-SHA256` normalized lookup hashes; `PBKDF2` (SHA-256) salted hashing for passwords and recovery codes; HMAC-signed Bearer tokens; strict CORS `ALLOWED_ORIGINS` allowlist; IP-hashed D1 `rate_limits` table (`HTTP 429` with `Retry-After`); and D1 `api_cache`.
  - **DoesTheDogDie Proxy (`cloudflare-ddd-proxy/ddd-proxy.js`):** SSRF-restricted URL allowlist (`/dddsearch`, `/media/<id>`), ordered failover across up to 3 `DTDD_API_KEY_1..3` secrets, redirect handling on DTDD media slugs, and rate-limit header forwarding (`Retry-After`, `X-RateLimit-*`).

### 3.3 Android Native App (`app/`)
- **Hardened Hybrid Compose + WebView Container (`MainActivity.kt`, `AndroidManifest.xml`):**
  - App ID `com.filmsammlung.chvklm`, `minSdk 24`, `targetSdk 36`, edge-to-edge Jetpack Compose UI with predictive back navigation (`BackHandler` forwarding history back to WebView).
  - Serves bundled offline assets via `WebViewAssetLoader` on `https://filmsammlung.local` (`allowFileAccess = false`, `allowContentAccess = false`, `mixedContentMode = NEVER_ALLOW`, `allowBackup="false"`, zero `android.permission.CAMERA`).
- **Five Native Kotlin `@JavascriptInterface` Bridges:**
  1. `AndroidDownloadBridge`: Saves exported `.xlsx`, `.csv`, `.pdf`, and `.json` files directly to system Downloads via `MediaStore.Downloads` (`OUTPUT` on API 29+ with legacy fallback).
  2. `AndroidPrintBridge`: Launches Android system `PrintManager` for formatted PDF/list printing.
  3. `AndroidWidgetBridge` & `RandomMovieWidgetProvider.kt`: Feeds filtered collection entries into a native **Home Screen Random Movie Widget** (`Zufallsfilm`) supporting manual refresh (`ACTION_WIDGET_NEXT_MOVIE`) and tap-to-open inside the app.
  4. `AndroidBarcodeBridge` & `BarcodeScannerHelper.kt`: Launches the **Google Play Services ML Kit Code Scanner** (`GmsBarcodeScanning`) for DVD/Blu-ray EAN/UPC barcodes and QR codes (zero camera permission needed; 16 KB page-size safe), falling back gracefully to browser scanning (`BarcodeDetector` / `ZXing`) when running on desktop/mobile web (`js/barcode-scan.js`).
  5. `AndroidTriggerCheckBridge`, `TriggerCheckForegroundService.kt`, & `TriggerCheckStore.kt`: Runs multi-movie DoesTheDogDie trigger scans in a `dataSync` Android **Foreground Service** with live progress notifications, WakeLock, `POST_NOTIFICATIONS` permission flow (Android 13+), a Stop notification action, persistent progress/results queue, and automatic draining back into WebView storage.
- **Deep Linking (`InviteDeepLinkParser.kt`, `AndroidManifest.xml`):**
  - Handles `https://filmsammlung.github.io/invite/...` and `filmsammlung://join?code=...` intents, sanitizes 8-character alphanumeric or 32-char hex invite codes, detects malformed/missing codes, and routes valid codes directly into the app session.
- **Unit & Robolectric Tests (`app/src/test/`):**
  - Includes `InviteDeepLinkParserTest.kt` (query/path/hash/custom-scheme/hex32/malformed tests), `ExampleRobolectricTest.kt`, and `ExampleUnitTest.kt`.

### 3.4 CI/CD, D1 Backup/Restore & Monitoring Workflows (`.github/workflows/`)
- **`build-apk.yml`:** Builds `app-debug.apk` on pushes/tags/manual dispatch and uploads/publishes GitHub Releases (`latest` or release tag); conditionally decodes `UPLOAD_KEYSTORE_BASE64` and builds a signed release `.aab` when keystore secrets are configured.
- **`deploy-worker.yml`:** Deploys `cloudflare-d1-worker` via Wrangler on worker changes or manual dispatch.
- **`verify-assets.yml`:** Runs `node --check` syntax verification across `js/`, `sw.js`, and `github-pages/**/*.js`, and enforces exact `diff` parity between root web files (`filmsammlung.html`, `css/`, `js/`, `icons/`, `manifest.webmanifest`, `sw.js`) and `app/src/main/assets/`.
- **`backup-d1.yml`:** Scheduled daily (`03:00 UTC`) and manual encrypted backup of Cloudflare D1 SQL dumps -> `gzip` -> OpenSSL `AES-256-CBC` (`PBKDF2`, 200k iterations) + SHA-256 checksum -> Cloudflare R2 storage, with hash-based deduplication and free-tier Class A/B operation and 9.0 GB caps.
- **`restore-d1.yml`:** Validates encrypted R2 backups via `prepare-d1-restore.py` SQLite dry-run, creates a pre-restore safety snapshot, drops existing tables if requested, and restores D1 directly or into staging.
- **`uptime-check.yml`:** Scheduled daily (`06:00 UTC`) HTTP 200 and JSON payload health checks for `filmsammlung.github.io` (`/`, `/portal/manifest.webmanifest`, `/app/`, `/app/manifest.webmanifest`, `/invite/`, `/manual/`, `/share/`, `/privacy/`, `/delete-account/`, `/.well-known/assetlinks.json`) and `https://filmsammlung-db.luca-mathias.workers.dev/health`.

---

## 4. Shared / Cross-Repo Workflows, Sync & Localization Notes

- **Single-Source Mirroring & Drift Guard (`.github/scripts/check_manual_sync.py` & `sync-pages.yml`):**
  - Verifies manifest consistency (`/app/` short name `Filmsammlung`; `/portal/` short name `FS Portal`), forbids root `manifest.webmanifest` or `sw.js` in `pages-repo`, validates PNG dimensions/square-ness/opaque maskable backgrounds, keeps `sw.js` / `portal-sw.js` cache versions and manual dates synced (`docs/manual/` & `github-pages/manual/`), and fails CI if disallowed Eszett characters appear in `de-CH` text.
  - Compiles Playwright Chromium PDF manuals (`de-en`, `de`, `en`) and injects outline bookmarks via `.github/scripts/add_pdf_bookmarks.py` during `sync-pages.yml`.
- **Swiss German (`de-CH`) & English (`en`) Localization:**
  - Enforces strict Swiss German orthography (`ss` instead of Eszett / `sz`) via runtime helpers (`toSwissGerman()` in `js/config.js`), `docs/manual/`, `github-pages/`, and automated CI checks (`check_manual_sync.py`).
  - Both the app (`js/i18n.js`) and all portal pages (`github-pages/assets/site.js` + `window.PAGE_I18N`) switch live between `de-CH` and `en`.
- **Privacy-by-Design Across Both Repos:**
  - Zero analytics/telemetry SDKs, zero ads, HTTPS-only worker routing (`TRUSTED_WORKER_ORIGINS`), local SheetJS/QR rendering without third-party CDN leaks, and optional YouTube embeds restricted to `youtube-nocookie.com`.

---

## 5. Unconfirmed, Template-Only & Discrepant Items

> The following items are **not confirmed** as active/verified from the local workspace files alone and are documented transparently for accuracy:

1. **Remote State of `Filmsammlung/filmsammlung.github.io` (Unconfirmed Remotely):**
   - No live GitHub API/remote clone check was performed against `https://github.com/Filmsammlung/filmsammlung.github.io`. Whether `.github/pages-workflow-template.yml` is already installed on `Filmsammlung/filmsammlung.github.io` as `.github/workflows/pages.yml`, whether its GitHub Pages source is set to GitHub Actions, and whether live workflow runs succeed are **unconfirmed** here.
2. **External Cloudflare Workers Not Stored in Repo (Unconfirmed Source):**
   - Client config (`js/config.js`) and `TriggerCheckForegroundService.kt` send requests to `https://tmdb.luca-mathias.workers.dev` and `https://translate.luca-mathias.workers.dev`. Their live server code, caching, and Wrangler configs are **not present** in `KronkDeHonk/Filmsammlung` and cannot be verified locally.
3. **`README.md` vs. Actual Android Implementation Discrepancies:**
   - `README.md` lists `GhosteRipper/Filmsammlung`, claims a **Ktor / Retrofit** stack, links a non-existent `build-release-aab.yml` workflow badge, and mentions `"encrypted .json backups"` and `"owner"` role wording.
   - **Actual verified codebase:** Uses `KronkDeHonk/Filmsammlung` in workflows, implements Android via a **Compose `WebView` + 5 Kotlin bridges + Play Services ML Kit Code Scanner** (Retrofit, OkHttp, Room, Coil, and Navigation Compose are commented out in `app/build.gradle.kts`), runs release AAB signing inside `.github/workflows/build-apk.yml`, exports standard `.json` backups (encryption applies to D1 cloud payloads, not local `.json` files), and names the top group role `head`.
4. **Placeholder Values in `cloudflare-d1-worker/wrangler.jsonc`:**
   - `database_id` is still set to `"YOUR_D1_DATABASE_ID"` and `ANDROID_SHA256_FINGERPRINTS` uses `"REPLACE_WITH_YOUR_PLAY_APP_SIGNING_SHA256"`, meaning production deployment relies on Cloudflare dashboard/action bindings or secret overrides not visible in `wrangler.jsonc`. Also `TURNSTILE_SECRET_KEY` support (`verifyTurnstile`) exists in `worker.js` / `addons/features.js`, while **frontend Cloudflare Turnstile CAPTCHA widget integration is unconfirmed / absent** in `filmsammlung.html` and `js/sync.js`.
5. **Android AutoVerify (`autoVerify="true"`) Absent in `AndroidManifest.xml`:**
   - `AndroidManifest.xml` registers the `https://filmsammlung.github.io/invite` `<intent-filter>` without `android:autoVerify="true"`, even though `.well-known/assetlinks.json` is hosted on GitHub Pages and `worker.js`. Automatic App Link verification behaviour on Android devices without user disambiguation is therefore **unconfirmed**.
6. **Foreground Service TV-Series Title Resolution Nuance:**
   - In `app/src/main/java/com/filmsammlung/chvklm/TriggerCheckForegroundService.kt`, `resolveEnglishIds` queries `/3/movie/<tmdbId>` rather than branching on `mediaType == "tv"`, whereas `js/api.js` is TV-aware.
7. **Live CI Workflow & Secret Status (Unconfirmed Remotely):**
   - Whether `SYNC_PAGES_TOKEN`, `CLOUDFLARE_API_TOKEN`, `D1_BACKUP_ENCRYPTION_KEY`, `R2_*` secrets, and `UPLOAD_KEYSTORE_*` are populated in GitHub Actions settings cannot be verified from repository files alone.
