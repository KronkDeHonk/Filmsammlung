# Staged Verification Scripts for `Filmsammlung/filmsammlung.github.io`

This directory contains **manual/local read-only verification scripts** staged alongside the GitHub Pages payload inside `github-pages/`. They are **not** GitHub Actions workflows.

## Scripts

- **`verify-pages-parity.sh [target_dir]`**
  - Read-only parity, WASM integrity, `de-CH` (`ss`, no Eszett) orthography, root scope-hijack prevention, and `node --check` JS syntax verification script.
  - Defaults `target_dir` to `.`. Never modifies or deletes `zxing_reader.wasm`.

### Running Locally Against `Filmsammlung/filmsammlung.github.io`

```bash
git clone https://github.com/Filmsammlung/filmsammlung.github.io.git
cd filmsammlung.github.io
bash .github/scripts/verify-pages-parity.sh .
```

Or run from `KronkDeHonk/Filmsammlung` directly against `github-pages/`:

```bash
bash github-pages/.github/scripts/verify-pages-parity.sh github-pages
```

## Difference Between `.github/scripts/` and `.github/workflows/`

- **`github-pages/.github/scripts/`**: Read-only manual/local helper scripts synced into `pages-repo/.github/scripts/` (updating scripts does **not** require `workflow` scope on `PAGES_DEPLOY_TOKEN`).
- **Live `.github/workflows/` on `Filmsammlung/filmsammlung.github.io`**: Workflows such as `reverse-sync-to-source.yml` and `e2e-pwa-pages.yml` are staged in `KronkDeHonk/Filmsammlung/github-pages/.github/workflows/` and synced explicitly via allowlist in both directions (`sync-pages.yml` -> `pages-repo/.github/` and `reverse-sync-to-source.yml` -> `source-repo/github-pages/.github/`, never running `rm -rf` on either `.github/` root).
