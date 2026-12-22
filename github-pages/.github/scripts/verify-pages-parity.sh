#!/usr/bin/env bash
set -euo pipefail

TARGET_DIR="${1:-.}"
EXPECTED_WASM_SIZE="958792"
EXPECTED_WASM_SHA256="98354cd653ca45dd875673c34ab4b0e995672f3eda758d6ab79a1ed8b77811f1"

if [ ! -d "$TARGET_DIR" ]; then
  echo "ERROR: Target directory not found: $TARGET_DIR" >&2
  exit 1
fi

TARGET_DIR="$(cd "$TARGET_DIR" && pwd)"

echo "Verifying Pages parity & hygiene in: $TARGET_DIR"

# 1. Fail if any root scope-hijack files exist
for forbidden in manifest.webmanifest portal-manifest.webmanifest sw.js portal-sw.js; do
  if [ -e "${TARGET_DIR}/${forbidden}" ]; then
    echo "ERROR: Root scope-hijack file present: ${TARGET_DIR}/${forbidden}" >&2
    exit 1
  fi
done
echo "OK: No root scope-hijack manifest or service worker files"

# 2. Verify zxing_reader.wasm if app/js/vendor/zxing_reader.wasm exists (never modify or delete)
WASM_PATH="${TARGET_DIR}/app/js/vendor/zxing_reader.wasm"
if [ -e "$WASM_PATH" ]; then
  ACTUAL_SIZE="$(wc -c < "$WASM_PATH" | tr -d '[:space:]')"
  ACTUAL_SHA="$(sha256sum "$WASM_PATH" | awk '{print $1}')"
  if [ "$ACTUAL_SIZE" != "$EXPECTED_WASM_SIZE" ]; then
    echo "ERROR: ${WASM_PATH} size ${ACTUAL_SIZE} != ${EXPECTED_WASM_SIZE}" >&2
    exit 1
  fi
  if [ "$ACTUAL_SHA" != "$EXPECTED_WASM_SHA256" ]; then
    echo "ERROR: ${WASM_PATH} SHA-256 ${ACTUAL_SHA} != ${EXPECTED_WASM_SHA256}" >&2
    exit 1
  fi
  echo "OK: zxing_reader.wasm verified (${ACTUAL_SIZE} bytes, sha256=${ACTUAL_SHA})"
else
  echo "INFO: ${WASM_PATH} not present (skipped WASM check)"
fi

# 3. Scan text/web assets for Eszett (de-CH enforces 'ss' instead of Eszett)
python3 - "$TARGET_DIR" <<'PY'
import pathlib
import re
import sys

target = pathlib.Path(sys.argv[1])
skip_dirs = {".git", ".github"}
skip_exts = {".pdf", ".wasm", ".png", ".jpg", ".jpeg", ".webp", ".zip", ".ico", ".woff2"}
normalizer_re = re.compile(r"replace\(/[\[\]\\u00df\u1e9eßẞ]|äöüß|niemals 'ß'|statt ß")

hits = []
for path in sorted(target.rglob("*")):
    if not path.is_file():
        continue
    rel = path.relative_to(target)
    if any(part in skip_dirs for part in rel.parts):
        continue
    if "vendor/" in rel.as_posix() and path.suffix.lower() == ".js":
        continue
    if path.suffix.lower() in skip_exts:
        continue
    text = path.read_text(encoding="utf-8", errors="replace")
    for lineno, line in enumerate(text.splitlines(), 1):
        if "\u00df" in line or "\u1e9e" in line:
            if path.suffix.lower() == ".js" and normalizer_re.search(line):
                continue
            hits.append(f"{rel}:{lineno}: {line.strip()[:100]}")

if hits:
    print("ERROR: Non-de-CH Eszett found in text/web assets:", file=sys.stderr)
    print("\n".join(hits[:30]), file=sys.stderr)
    sys.exit(1)

print("OK: de-CH orthography check passed (0 disallowed Eszett occurrences)")
PY

# 4. Validate JavaScript syntax with node --check where present
if command -v node >/dev/null 2>&1; then
  for js_rel in \
    portal/sw.js \
    app/sw.js \
    assets/site.js \
    app/js/pwa.js \
    app/js/barcode-scan.js; do
    JS_PATH="${TARGET_DIR}/${js_rel}"
    if [ -f "$JS_PATH" ]; then
      node --check "$JS_PATH"
      echo "OK: node --check ${js_rel}"
    fi
  done
else
  echo "INFO: node not installed; skipped node --check"
fi

echo "All Pages parity & hygiene checks passed."
