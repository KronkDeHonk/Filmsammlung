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
- **Cloud & Group Sync:** Optional E2EE cloud sync and group sharing backed by Cloudflare Workers + D1 (`cloudflare-d1-worker/`).

---

## Repository Staging & Mirror Architecture

1. **Web App & Android Asset Mirrors (Root ↔ `app/src/main/assets/` ↔ `github-pages/app/`)**
   - Root web sources (`filmsammlung.html`, `css/`, `js/`, `sw.js`, `icons/`, `manifest.webmanifest`) mirror verbatim into `app/src/main/assets/` (excluding `manifest.webmanifest`/`icons/` which are web-only) and are staged into `github-pages/app/` matching the published Pages tree.
   - `js/vendor/zxing_reader.wasm`, `app/src/main/assets/js/vendor/zxing_reader.wasm`, and `github-pages/app/js/vendor/zxing_reader.wasm` must remain untouched (`958,792` bytes, SHA-256 `98354cd653ca45dd875673c34ab4b0e995672f3eda758d6ab79a1ed8b77811f1`).

2. **GitHub Pages Staging Directory (`github-pages/`)**
   - `github-pages/` mirrors the exact directory structure of `Filmsammlung/filmsammlung.github.io`:
     - `README.md`, `index.html`, `offline.html`, `404.html`, `.nojekyll`, `.well-known/assetlinks.json`
     - `assets/`, `app/`, `portal/`, `manual/`, `invite/`, `share/`, `delete-account/`, `privacy/`
     - `.github/scripts/` (`verify-pages-parity.sh`, `README.md`) — manual/local read-only helpers synced to `pages-repo/.github/scripts/`.
   - **README mapping:** `github-pages/README.md` is the single canonical source copied to `Filmsammlung/filmsammlung.github.io/README.md` during forward sync.
   - **Live target workflows stay out of `github-pages/.github/workflows/`:** Workflows executed inside `Filmsammlung/filmsammlung.github.io` (`reverse-sync-to-source.yml`, `e2e-pwa-pages.yml`) belong at the target repository's root `.github/workflows/` (reference copies are stored in `.github/pages-workflows/`). Keeping `.github/workflows/` absent from `github-pages/` allows `.github/workflows/sync-pages.yml` to preserve `pages-repo/.github/workflows/` untouched so `PAGES_DEPLOY_TOKEN` never requires `workflow` scope.

3. **Forward & Reverse Sync**
   - **Forward sync (`.github/workflows/sync-pages.yml`)**: Triggered on pushes to `main`/`master` or `workflow_dispatch`. Syncs `github-pages/` (including `.github/scripts/` and `README.md`) plus root `/app/` sources into `Filmsammlung/filmsammlung.github.io` (`main`), verifies `check_manual_sync.py` + `verify-pages-parity.sh`, rebuilds bilingual manual PDFs only when manual/PDF inputs change, and commits with `[skip-reverse-sync]`.
   - **Reverse sync (`Filmsammlung/filmsammlung.github.io/.github/workflows/reverse-sync-to-source.yml`)**: Ignores `[skip-reverse-sync]` and bot commits, checks `zxing_reader.wasm` and `de-CH` hygiene, maps Pages edits back into `github-pages/`, root web assets, `docs/manual/assets/`, and `app/src/main/assets/` on a `sync/pages-<sha>` branch + PR (never pushes directly to `main`), using `SOURCE_REPO_TOKEN`.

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
3. `Sync GitHub Pages` (`PAGES_DEPLOY_TOKEN` with `repo` scope only) updates `Filmsammlung/filmsammlung.github.io` (`main`) while keeping its root `.github/workflows/` intact.

---

## License

Distributed under the MIT License. See `LICENSE` for details. Movie metadata provided by [TMDB](https://www.themoviedb.org/).
