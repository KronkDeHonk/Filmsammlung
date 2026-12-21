#!/usr/bin/env python3
"""Auto-sync manual version/date metadata & verify PWA + manual integrity in CI."""

from __future__ import annotations

import datetime
import json
import pathlib
import re
import struct
import sys


def png_info(path: pathlib.Path) -> tuple[int, int, int]:
    """Read PNG width, height, and color_type (0=gray,2=RGB,3=indexed,4=grayA,6=RGBA)."""
    data = path.read_bytes()
    assert data[:8] == b"\x89PNG\r\n\x1a\n", f"Not a valid PNG: {path}"
    w, h, _bd, color_type = struct.unpack(">IIBB", data[16:26])
    return w, h, color_type


def check_manifest(manifest_path: pathlib.Path, expected_scope: str, icon_fs_prefix: pathlib.Path, icon_url_prefix: str) -> None:
    data = json.loads(manifest_path.read_text(encoding="utf-8"))
    for field in ("id", "start_url", "scope"):
        if data.get(field) != expected_scope:
            raise AssertionError(f"{manifest_path}: {field}={data.get(field)!r} != {expected_scope!r}")
    if data.get("display") != "standalone":
        raise AssertionError(f"{manifest_path}: display must be 'standalone', got {data.get('display')!r}")
    if data.get("prefer_related_applications") is not False:
        raise AssertionError(f"{manifest_path}: prefer_related_applications must be false")
    icons = data.get("icons", [])
    seen_purposes = set()
    for ic in icons:
        src = ic["src"]
        if not src.startswith(icon_url_prefix):
            raise AssertionError(f"{manifest_path}: icon src {src!r} does not start with {icon_url_prefix!r}")
        rel = src[len(icon_url_prefix):]
        disk_path = icon_fs_prefix / rel
        if not disk_path.exists():
            raise AssertionError(f"{manifest_path}: missing icon file {disk_path}")
        w, h, ct = png_info(disk_path)
        exp_w, exp_h = map(int, ic["sizes"].split("x"))
        if (w, h) != (exp_w, exp_h) or w != h:
            raise AssertionError(f"{disk_path}: size {w}x{h} != {exp_w}x{exp_h}")
        if ct in (4, 6):
            raise AssertionError(f"{disk_path}: PNG has alpha channel (color_type={ct}); must be non-transparent")
        seen_purposes.add((ic["sizes"], ic.get("purpose", "any")))
    for req in (("192x192", "any"), ("512x512", "any"), ("192x192", "maskable"), ("512x512", "maskable")):
        if req not in seen_purposes:
            raise AssertionError(f"{manifest_path}: missing required icon {req}")
    print(f"Manifest OK: {manifest_path} (scope={expected_scope}, {len(icons)} opaque square icons)")


def sync_manual_metadata(sw_path: pathlib.Path, manual_path: pathlib.Path) -> None:
    sw_text = sw_path.read_text(encoding="utf-8")
    m = re.search(r"filmsammlung-app-v(\d+)", sw_text)
    if not m:
        print("Warning: could not find APP_CACHE version in sw.js")
        return
    ver = f"v{m.group(1)}"
    today = datetime.date.today().isoformat()
    html = manual_path.read_text(encoding="utf-8")
    updated = re.sub(r"sw\.js v\d+", f"sw.js {ver}", html)
    updated = re.sub(r"Stand:\s*\d{4}-\d{2}-\d{2}", f"Stand: {today}", updated)
    updated = re.sub(r"Last updated:\s*\d{4}-\d{2}-\d{2}", f"Last updated: {today}", updated)
    if updated != html:
        manual_path.write_text(updated, encoding="utf-8")
        print(f"Synced manual version stamp to sw.js {ver} ({today})")
    else:
        print(f"Manual already synced to sw.js {ver} ({today})")

    # Verify key feature doc exists (Section 3.3 click-title details)
    assert "3.3" in updated and "Filmbeschreibung" in updated and "Movie Description" in updated, (
        "Manual missing Section 3.3 Movie Description details!"
    )
    assert "ß" not in updated and "ẞ" not in updated, "Found Eszett in manual/index.html!"
    print("Manual Section 3.3 & de-CH checks OK")


def main() -> int:
    pages_dir = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "pages-repo")
    if not pages_dir.exists():
        # Local workspace mode fallback
        check_manifest(pathlib.Path("github-pages/manifest.webmanifest"), "/", pathlib.Path("github-pages/assets/icons"), "/assets/icons/")
        check_manifest(pathlib.Path("manifest.webmanifest"), "/app/", pathlib.Path("icons"), "/app/icons/")
        sync_manual_metadata(pathlib.Path("sw.js"), pathlib.Path("github-pages/manual/index.html"))
        return 0

    check_manifest(pages_dir / "manifest.webmanifest", "/", pages_dir / "assets/icons", "/assets/icons/")
    check_manifest(pages_dir / "app/manifest.webmanifest", "/app/", pages_dir / "app/icons", "/app/icons/")
    sync_manual_metadata(pages_dir / "app/sw.js", pages_dir / "manual/index.html")

    for sw in (pages_dir / "sw.js", pages_dir / "app/sw.js"):
        if not sw.exists():
            raise AssertionError(f"Missing Service Worker: {sw}")
    print("Both scoped Service Workers present OK")

    # Verify every HTML entry page in both scopes links manifest, apple-touch-icon, and theme-color
    html_pages = (
        list(pages_dir.glob("*.html"))
        + list((pages_dir / "app").glob("*.html"))
        + [p for p in pages_dir.rglob("*.html") if p.parent != pages_dir and p.name == "index.html"]
    )
    for hp in sorted(set(html_pages)):
        if "app/js" in str(hp) or "manual/assets" in str(hp):
            continue
        t = hp.read_text(encoding="utf-8")
        for req in ('rel="manifest"', 'rel="apple-touch-icon"', 'name="theme-color"'):
            if req not in t:
                raise AssertionError(f"{hp}: missing {req}")
    print(f"Verified PWA <head> tags on {len(set(html_pages))} HTML entry pages")
    return 0


if __name__ == "__main__":
    sys.exit(main())
