#!/usr/bin/env python3
"""Read-only parity and hygiene check for Filmsammlung README/FEATURES docs.

Verifies without modifying any files:
- All mapped README.md, FEATURES.md, and docs/features/*.md files exist
- Strict de-CH orthography (zero Eszett characters)
- Zero stale filmsammlung-api.luca-mathias.workers.dev references
- Service worker cache names/versions match sw.js and github-pages/portal/sw.js
- zxing_reader.wasm size/SHA-256 references match disk binaries
- Internal links in github-pages/FEATURES.md resolve
- Zero root PWA scope-hijack files exist in github-pages/
"""

from __future__ import annotations

import hashlib
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

EXPECTED_DOCS = [
    "README.md",
    "github-pages/README.md",
    "github-pages/FEATURES.md",
    "github-pages/app/FEATURES.md",
    "github-pages/portal/FEATURES.md",
    "github-pages/.github/scripts/README.md",
    "docs/features/filmsammlung-android-apk-features.md",
    "docs/features/filmsammlung-webapp-pwa-features.md",
    "docs/features/portal-features.md",
]

EXPECTED_WORKER_ORIGINS = [
    "https://filmsammlung-db.luca-mathias.workers.dev",
    "https://tmdb.luca-mathias.workers.dev",
    "https://ddd-proxy.luca-mathias.workers.dev",
    "https://translate.luca-mathias.workers.dev",
]

WASM_PATHS = [
    "js/vendor/zxing_reader.wasm",
    "app/src/main/assets/js/vendor/zxing_reader.wasm",
    "github-pages/app/js/vendor/zxing_reader.wasm",
]

FORBIDDEN_ROOT_PAGES_FILES = [
    "github-pages/manifest.webmanifest",
    "github-pages/portal-manifest.webmanifest",
    "github-pages/sw.js",
    "github-pages/portal-sw.js",
]


def read_text(rel_path: str) -> str:
    return (ROOT / rel_path).read_text(encoding="utf-8")


def extract_const(text: str, name: str) -> str | None:
    match = re.search(rf"const\s+{re.escape(name)}\s*=\s*['\"]([^'\"]+)['\"]", text)
    return match.group(1) if match else None


def main() -> int:
    errors: list[str] = []

    # 1. Presence & de-CH / stale-host checks
    doc_texts: dict[str, str] = {}
    for rel in EXPECTED_DOCS:
        p = ROOT / rel
        if not p.is_file():
            errors.append(f"MISSING: {rel}")
            continue
        txt = p.read_text(encoding="utf-8")
        doc_texts[rel] = txt
        if "ß" in txt or "ẞ" in txt:
            errors.append(f"DE-CH: Eszett (ß/ẞ) found in {rel}")
        if "filmsammlung-api.luca-mathias.workers.dev" in txt:
            errors.append(f"STALE HOST: filmsammlung-api.luca-mathias.workers.dev found in {rel}")

    # 2. Root scope-hijack guard
    for rel in FORBIDDEN_ROOT_PAGES_FILES:
        if (ROOT / rel).exists():
            errors.append(f"SCOPE HIJACK: forbidden file exists: {rel}")

    # 3. SW cache version parity
    app_sw = read_text("sw.js")
    portal_sw = read_text("github-pages/portal/sw.js")
    app_cache = extract_const(app_sw, "APP_CACHE")
    app_img_cache = extract_const(app_sw, "IMAGE_CACHE")
    portal_cache = extract_const(portal_sw, "PORTAL_APP_CACHE")
    portal_img_cache = extract_const(portal_sw, "PORTAL_IMAGE_CACHE")

    for label, token, targets in [
        ("APP_CACHE", app_cache, ["github-pages/app/FEATURES.md", "docs/features/filmsammlung-webapp-pwa-features.md"]),
        ("IMAGE_CACHE", app_img_cache, ["github-pages/app/FEATURES.md", "docs/features/filmsammlung-webapp-pwa-features.md"]),
        ("PORTAL_APP_CACHE", portal_cache, ["github-pages/portal/FEATURES.md", "docs/features/portal-features.md"]),
        ("PORTAL_IMAGE_CACHE", portal_img_cache, ["github-pages/portal/FEATURES.md", "docs/features/portal-features.md"]),
    ]:
        if not token:
            errors.append(f"PARSE: could not read {label}")
            continue
        for doc in targets:
            if doc in doc_texts and token not in doc_texts[doc]:
                errors.append(f"SW DRIFT: {doc} missing {label}={token}")

    # 4. Worker origins parity in root README & app feature docs
    for doc in ["README.md", "github-pages/app/FEATURES.md", "docs/features/filmsammlung-webapp-pwa-features.md"]:
        if doc not in doc_texts:
            continue
        for origin in EXPECTED_WORKER_ORIGINS:
            host = origin.replace("https://", "")
            if host not in doc_texts[doc]:
                errors.append(f"WORKER DRIFT: {doc} missing {host}")

    # 5. WASM checksum parity across binaries and docs
    wasm_hashes: dict[str, tuple[int, str]] = {}
    for rel in WASM_PATHS:
        p = ROOT / rel
        if not p.is_file():
            errors.append(f"WASM MISSING: {rel}")
            continue
        data = p.read_bytes()
        wasm_hashes[rel] = (len(data), hashlib.sha256(data).hexdigest())

    unique_wasm = set(wasm_hashes.values())
    if len(unique_wasm) != 1:
        errors.append(f"WASM MISMATCH across binaries: {wasm_hashes}")
    else:
        size, sha = next(iter(unique_wasm))
        for doc in [
            "README.md",
            "github-pages/README.md",
            "github-pages/FEATURES.md",
            "github-pages/app/FEATURES.md",
            "docs/features/filmsammlung-webapp-pwa-features.md",
            "docs/features/filmsammlung-android-apk-features.md",
        ]:
            if doc in doc_texts and sha not in doc_texts[doc]:
                errors.append(f"WASM DOC DRIFT: {doc} missing sha256={sha}")
            if doc in doc_texts and f"{size:,}" not in doc_texts[doc] and f"{size:,}".replace(",", "'") not in doc_texts[doc]:
                errors.append(f"WASM DOC DRIFT: {doc} missing size={size}")

    # 6. github-pages/FEATURES.md cross-links
    if "github-pages/FEATURES.md" in doc_texts:
        for link in ["./portal/FEATURES.md", "./app/FEATURES.md"]:
            if link not in doc_texts["github-pages/FEATURES.md"]:
                errors.append(f"LINK DRIFT: github-pages/FEATURES.md missing link {link}")
            target = (ROOT / "github-pages" / link).resolve()
            if not target.is_file():
                errors.append(f"BROKEN LINK: {link} in github-pages/FEATURES.md")

    if errors:
        print("Docs parity check FAILED:", file=sys.stderr)
        for err in errors:
            print(f"  - {err}", file=sys.stderr)
        return 1

    print(f"OK: Checked {len(doc_texts)} README/FEATURES/docs/features files")
    print(f"OK: SW caches match ({app_cache}, {app_img_cache}, {portal_cache}, {portal_img_cache})")
    print(f"OK: Worker origins verified across README & app feature docs")
    if unique_wasm:
        size, sha = next(iter(unique_wasm))
        print(f"OK: zxing_reader.wasm verified ({size} bytes, sha256={sha})")
    print("OK: de-CH orthography (0 Eszett), root isolation, and FEATURES cross-links passed")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
