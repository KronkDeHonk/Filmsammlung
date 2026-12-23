# Filmsammlung — Android App & Dual-PWA Monorepo

[![Verify Web Assets & Mirror Parity](https://github.com/KronkDeHonk/Filmsammlung/actions/workflows/verify-assets.yml/badge.svg)](https://github.com/KronkDeHonk/Filmsammlung/actions/workflows/verify-assets.yml)
[![Sync GitHub Pages](https://github.com/KronkDeHonk/Filmsammlung/actions/workflows/sync-pages.yml/badge.svg)](https://github.com/KronkDeHonk/Filmsammlung/actions/workflows/sync-pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**Filmsammlung** (`com.filmsammlung.chvklm`) is an offline-first Android application (Kotlin + Jetpack Compose) paired with two subpath-isolated Progressive Web Apps (`/app/` and `/portal/`) published to [`Filmsammlung/filmsammlung.github.io`](https://github.com/Filmsammlung/filmsammlung.github.io) at `https://filmsammlung.github.io`.

---

## Key Features

- **Android App & WebView Parity:** Kotlin / Jetpack Compose wrapper (`MainActivity.kt`) with fullscreen YouTube trailer support (`onShowCustomView` / `onHideCustomView`), native ML Kit barcode scanning (`AndroidBarcodeBridge`, zero `CAMERA` permission in `AndroidManifest.xml`), and deep linking (`filmsammlung://invite`, App Links).
- **Dual-PWA Web Architecture:**
  - **`/app/`**: Main collection manager (`filmsammlung.html`, `sw.js`, offline `zxing_reader.wasm` barcode fallback, capability checks, consecutive scan mode, click-the-target onboarding tutorial, TMDB & DoesTheDogDie triggers in `de-CH` using `ss` and `en`, `.xlsx`/`.csv`/`.json` export & backup).
  - **`/portal/`**: Companion portal for the bilingual user manual (`/manual/` + searchable PDFs with bookmarks), group invites (`/invite/` with offline QR SVG), public shared lists (`/share/`), cloud status (`/#status`), privacy (`/privacy/`), and account deletion (`/delete-account/`).
- **Cloud & Group Sync:** Optional E2EE cloud sync and group sharing backed by Cloudflare Workers + D1 (`cloudflare-d1-worker/`). Worker origins configured in `js/config.js` and `github-pages/assets/site.js`: `https://filmsammlung-db.luca-mathias.workers.dev` (sync/auth/share/health), `https://tmdb.luca-mathias.workers.dev` (TMDB proxy), `https://ddd-proxy.luca-mathias.workers.dev` (DoesTheDogDie proxy), and `https://translate.luca-mathias.workers.dev` (`de-CH` translation proxy).

---

## Repository Staging & Mirror Architecture

1. **Web App & Android Asset Mirrors (Root -> `app/src/main/assets/` & `github-pages/app/`)**
   - Root web sources (`filmsammlung.html`, `css/`, `js/`, `sw.js`, `icons/`, `manifest.webmanifest`) are mirrored verbatim into `app/src/main/assets/` (verified by `.github/workflows/verify-assets.yml`) and copied into `github-pages/app/` for the published Pages site.
   - `js/vendor/zxing_reader.wasm`, `app/src/main/assets/js/vendor/zxing_reader.wasm`, and `github-pages/app/js/vendor/zxing_reader.wasm` must remain untouched (`958,792` bytes, SHA-256 `98354cd653ca45dd875673c34ab4b0e995672f3eda758d6ab79a1ed8b77811f1`).

2. **GitHub Pages Staging Directory (`github-pages/`)**
   - `github-pages/` mirrors the directory structure of `Filmsammlung/filmsammlung.github.io`:
     - `README.md`, `index.html`, `offline.html`, `404.html`, `.nojekyll`, `.well-known/assetlinks.json`
     - `assets/`, `app/`, `portal/`, `manual/`, `invite/`, `share/`, `delete-account/`, `privacy/`
     - `.github/scripts/` (`verify-pages-parity.sh`, `README.md`) — read-only helpers synced to `pages-repo/.github/scripts/`.
     - `.github/workflows/` (`e2e-pwa-pages.yml`, `reverse-sync-to-source.yml`) — Pages-side workflows synced explicitly via allowlist to `pages-repo/.github/workflows/`.
   - **README mapping:** `github-pages/README.md` is the canonical source copied to `Filmsammlung/filmsammlung.github.io/README.md` during forward sync.
   - **Inactive template:** `.github/pages-workflow-template.yml` stays outside `.github/workflows/` and skips `KronkDeHonk/Filmsammlung` and `GhosteRipper/Filmsammlung`.

3. **Forward & Reverse Sync**
   - **Forward sync (`.github/workflows/sync-pages.yml`)**: Runs on `ubuntu-24.04` on pushes to `main`/`master` or `workflow_dispatch`. Uses allowlist-only syncing for `pages-repo/.github/` (syncing `.github/scripts/`, `e2e-pwa-pages.yml`, and `reverse-sync-to-source.yml` without `rm -rf pages-repo/.github`), rebuilds bilingual manual PDFs only when manual/PDF inputs change (otherwise restores existing snapshots guarded with `[ -f "/tmp/existing-pdfs/${pdf}" ]`), runs `check_manual_sync.py` + `verify-pages-parity.sh` + WASM checksum verification, and commits with `[skip-reverse-sync]`.
   - **Reverse sync (`github-pages/.github/workflows/reverse-sync-to-source.yml`, deployed to `Filmsammlung/filmsammlung.github.io/.github/workflows/`)**: Ignores `[skip-reverse-sync]` and bot commits, uses allowlist-only `.github/` syncing (`scripts/`, `e2e-pwa-pages.yml`, `reverse-sync-to-source.yml` — no `rm -rf source-repo/github-pages/.github`), checks `zxing_reader.wasm` (backup/restore on mismatch) and `de-CH` hygiene (including modified non-vendor `.js` files), and opens a `sync/pages-<sha>` branch + PR into `KronkDeHonk/Filmsammlung` using `SOURCE_REPO_TOKEN`.

4. **CI/CD & Distribution Overview**
   - **`verify-assets.yml`**: Uses `paths:` filters on `push`/`pull_request` and `concurrency` (`cancel-in-progress: true`); runs `node --check` on JS assets and `diff -qr`/`diff -u` parity checks between root web files and `app/src/main/assets/`.
   - **`android-e2e.yml`**: Uses JDK 21, exact `zxing_reader.wasm` size/SHA-256 checks on all present copies, `if: failure()` + `retention-days: 7` on test report uploads, keeps `Filmsammlung-debug-apk` (`retention-days: 7`), and runs `emulator-e2e` on `push`/`workflow_dispatch` only.
   - **`e2e-pwa-pages.yml`**: Uses `ubuntu-24.04`, a `gate` job, Playwright cache `playwright-${{ runner.os }}-${{ steps.pw_ver.outputs.version }}`, `.m-diagram-frame svg` checks on `/manual/` (`>= 4` inline SVGs with `viewBox`, `width > 0` on visible SVGs, skipping hidden `div.m-dpanel[hidden]` tabs), and `if: failure()` + `retention-days: 7` on Playwright reports.
   - **`e2e-pwa.yml`**: Source-only workflow (not synced to Pages repo) with `concurrency` (`cancel-in-progress: true`), exact `zxing_reader.wasm` size/SHA-256 checks across all 3 paths, `py_compile add_pdf_bookmarks.py`, `check_manual_sync.py`, Playwright against locally staged `.e2e-dist/` via `scripts/serve-e2e.mjs`, and `if: failure()` + `retention-days: 7` on reports.
   - **`build-apk.yml`**: Uses JDK 21 (`actions/setup-java@v4`) to build `Filmsammlung.apk` for GitHub Releases & build artifacts (plus optional signed `Filmsammlung-release.aab` when keystore secrets exist; no Google Play Store publishing or billing).

---

## Local Verification & Build

### Pages Parity & Hygiene Check
```bash
bash github-pages/.github/scripts/verify-pages-parity.sh github-pages
python3 .github/scripts/check_manual_sync.py
```

### Android Debug APK & Unit Tests
```bash
git clone https://github.com/KronkDeHonk/Filmsammlung.git
cd Filmsammlung
./gradlew :app:testDebugUnitTest assembleDebug
```

### Dual-PWA Playwright E2E Suite
```bash
npm install --no-package-lock
node scripts/stage-e2e-site.mjs
npx playwright test
```

---

## GAIS / GitHub Sync Handoff

1. Run local checks above (`verify-pages-parity.sh`, `check_manual_sync.py`, `diff -qr js app/src/main/assets/js`, `diff -qr css app/src/main/assets/css`).
2. Push changes from GAIS / local clone to `KronkDeHonk/Filmsammlung` (`main`) using a token with `repo` + `workflow` scope (required when `.github/workflows/*` files are modified).
3. `Sync GitHub Pages` (`PAGES_DEPLOY_TOKEN`) updates `Filmsammlung/filmsammlung.github.io` (`main`) using allowlist-only `.github/` syncing (`.github/scripts/`, `e2e-pwa-pages.yml`, `reverse-sync-to-source.yml`) while preserving any other files under `pages-repo/.github/`.

---

## License

Distributed under the MIT License. See `LICENSE` for details. Movie metadata provided by [TMDB](https://www.themoviedb.org/).
