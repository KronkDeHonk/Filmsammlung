# Filmsammlung — Website & Dual-PWA Repository

[![Deploy GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-filmsammlung.github.io-blue)](https://filmsammlung.github.io)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

This repository publishes **Filmsammlung** to `https://filmsammlung.github.io` from the `main` branch (`/.nojekyll` enabled). Content is staged from [`KronkDeHonk/Filmsammlung`](https://github.com/KronkDeHonk/Filmsammlung) (`github-pages/` + `/app/`).

---

## Published Routes

| Route | Purpose |
| :--- | :--- |
| **`/`** | Landing portal overview, quick invite lookup, and live Cloudflare Worker/D1 status (`/#status`). |
| **`/app/`** | Standalone PWA (`scope: /app/`) — full collection manager, offline `zxing_reader.wasm` barcode fallback, TMDB & DoesTheDogDie triggers (`de-CH` using `ss` / `en`), trailer embeds, and exports. |
| **`/portal/`** | Standalone Portal PWA (`scope: /portal/`) — quick navigation hub across docs, invites, shared lists, and privacy tools. |
| **`/manual/`** | Interactive bilingual (`de-CH` / `en`) user manual with vector diagrams and searchable DE+EN / DE / EN PDF downloads. |
| **`/invite/`** | Group invite landing page with offline SVG QR code generation and `filmsammlung://invite` / Android App Links handoff. |
| **`/share/`** | Public read-only view for shared movie lists with categorized trigger chips. |
| **`/delete-account/`** | Self-service account and cloud data deletion portal. |
| **`/privacy/`** | Bilingual (`de-CH` / `en`) privacy policy detailing AES-GCM encryption and data handling. |
| **`/.well-known/assetlinks.json`** | Android Digital Asset Links verification for `com.filmsammlung.chvklm`. |

Root `manifest.webmanifest`, `portal-manifest.webmanifest`, `sw.js`, and `portal-sw.js` are forbidden so `/app/` and `/portal/` Service Worker scopes remain strictly isolated.

---

## Local Verification (`verify-pages-parity.sh`)

Run the read-only parity and hygiene script included under `.github/scripts/` before committing manual changes:

```bash
bash .github/scripts/verify-pages-parity.sh .
```

The script checks:
1. Absence of root scope-hijack files (`manifest.webmanifest`, `portal-manifest.webmanifest`, `sw.js`, `portal-sw.js`).
2. `app/js/vendor/zxing_reader.wasm` integrity (`958,792` bytes, SHA-256 `98354cd653ca45dd875673c34ab4b0e995672f3eda758d6ab79a1ed8b77811f1`) without modifying or deleting it.
3. Strict Swiss German (`de-CH`, `ss` instead of Eszett) orthography across web and manual text assets.
4. JavaScript syntax (`node --check`) on Service Workers and core web scripts.

---

## Sync & Pull Request Rules (Forward & Reverse Sync)

- **Forward Sync (`KronkDeHonk/Filmsammlung` -> here):** Driven by `sync-pages.yml` (`ubuntu-24.04`, `[skip-reverse-sync]` commit tag). Updates static site files, `/portal/`, `/app/`, `README.md`, and allowlisted `.github/` subpaths (`.github/scripts/`, `.github/workflows/e2e-pwa-pages.yml`, `.github/workflows/reverse-sync-to-source.yml`) while preserving unrelated files in `.github/` and guarding skipped PDF restores with `[ -f "/tmp/existing-pdfs/${pdf}" ]`.
- **Reverse Sync (here -> `KronkDeHonk/Filmsammlung`):** Driven by `.github/workflows/reverse-sync-to-source.yml` using `SOURCE_REPO_TOKEN`.
  - Non-bot commits on `main` (without `[skip-reverse-sync]`) are checked for WASM integrity (with backup/restore on mismatch) and `de-CH` hygiene (including modified non-vendor `.js` files), then proposed via a `sync/pages-<sha>` branch + Pull Request into `KronkDeHonk/Filmsammlung` (`github-pages/` with allowlist-only `.github/` syncing for `scripts/`, `e2e-pwa-pages.yml`, and `reverse-sync-to-source.yml` — no `rm -rf source-repo/github-pages/.github`, plus `docs/manual/assets/`, root web files, and `app/src/main/assets/` mirrors).
  - Never force-pushes `KronkDeHonk/Filmsammlung` `main` and never alters `zxing_reader.wasm`.
- **Live Verification (`e2e-pwa-pages.yml`):** Runs on `ubuntu-24.04` after `pages build and deployment` (or `workflow_dispatch`) behind a `gate` job, caches Playwright (`playwright-${{ runner.os }}-${{ steps.pw_ver.outputs.version }}`), checks inline `.m-diagram-frame svg` diagrams on `/manual/` (`>= 4` SVGs with `viewBox`, `width > 0` on visible SVGs while skipping hidden `div.m-dpanel[hidden]` tabs), and retains Playwright reports only `if: failure()` (`retention-days: 7`).
