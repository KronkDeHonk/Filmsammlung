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


def check_manifest(
    manifest_path: pathlib.Path,
    expected_scope: str,
    icon_fs_prefix: pathlib.Path,
    icon_url_prefix: str,
    expected_name: str,
    expected_short_name: str | None = None,
) -> None:
    data = json.loads(manifest_path.read_text(encoding="utf-8"))
    for field in ("id", "start_url", "scope"):
        if data.get(field) != expected_scope:
            raise AssertionError(f"{manifest_path}: {field}={data.get(field)!r} != {expected_scope!r}")
    if data.get("name") != expected_name:
        raise AssertionError(f"{manifest_path}: name={data.get('name')!r} != {expected_name!r}")
    short_expected = expected_short_name if expected_short_name is not None else expected_name
    if data.get("short_name") != short_expected:
        raise AssertionError(f"{manifest_path}: short_name={data.get('short_name')!r} != {short_expected!r}")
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


def check_manual_hygiene(
    text: str,
    label: str,
    expected_ver_num: int,
    *,
    is_full_manual: bool = True,
    is_html: bool = True,
) -> None:
    """Assert zero VERIFY/TODO markers, stale cache versions, Eszett, or formatting artifacts."""
    forbidden_patterns: list[tuple[str, str]] = [
        ("VERIFY tag", r"VERIFY|m-verify|verify-pill"),
        ("TODO/FIXME marker", r"\b(?:TODO|FIXME)\b"),
        ("Google Fonts reference", r"Google Fonts"),
        ("Play signing reference", r"Play signing|Store-Signatur"),
        ("Eszett character", r"[ßẞ]"),
        ("Guillemet quote", r"[«»]"),
        ("Stray angle-bracket pair", r"<<|>>"),
        ("Leaked LaTeX/math escape", r"\\theta|\$XX/"),
    ]
    if is_html:
        forbidden_patterns.append(("Stray Zauberer asterisk", r"Zauberer\*"))
    for desc, pat in forbidden_patterns:
        m = re.search(pat, text)
        if m:
            raise AssertionError(f"{label}: found forbidden {desc}: {m.group(0)!r}")

    for label_pat, rx in (
        ("sw.js version", r"sw\.js v(\d+)"),
        ("filmsammlung-app cache version", r"filmsammlung-app-v(\d+)"),
        ("Offline-Cache version", r"Offline-Cache \(v(\d+)\)"),
    ):
        for m in re.finditer(rx, text):
            found = int(m.group(1))
            if found != expected_ver_num:
                raise AssertionError(
                    f"{label}: stale {label_pat} v{found} (expected v{expected_ver_num})"
                )

    if is_full_manual:
        for req in ("3.3", "Filmbeschreibung", "Movie Description", "youtube-nocookie.com"):
            if req not in text:
                raise AssertionError(f"{label}: missing required content {req!r}")
        if is_html and "m-table-sc" not in text:
            raise AssertionError(f"{label}: missing 'm-table-sc' class for Appendix 6.2 table")


def _apply_version_sync(text: str, ver: str, today: str, sync_date: bool = True) -> str:
    updated = re.sub(r"sw\.js v\d+", f"sw.js {ver}", text)
    updated = re.sub(r"filmsammlung-app-v\d+", f"filmsammlung-app-{ver}", updated)
    updated = re.sub(r"Offline-Cache \(v\d+\)", f"Offline-Cache ({ver})", updated)
    if sync_date:
        updated = re.sub(r"Stand:\s*\d{4}-\d{2}-\d{2}", f"Stand: {today}", updated)
        updated = re.sub(r"Last updated:\s*\d{4}-\d{2}-\d{2}", f"Last updated: {today}", updated)
    return updated


def sync_manual_metadata(sw_path: pathlib.Path, manual_path: pathlib.Path) -> None:
    sw_text = sw_path.read_text(encoding="utf-8")
    m = re.search(r"filmsammlung-app-v(\d+)", sw_text)
    if not m:
        print("Warning: could not find APP_CACHE version in sw.js")
        return
    ver_num = int(m.group(1))
    ver = f"v{ver_num}"
    today = datetime.date.today().isoformat()

    html = manual_path.read_text(encoding="utf-8")
    updated = _apply_version_sync(html, ver, today, sync_date=True)
    if updated != html:
        manual_path.write_text(updated, encoding="utf-8")
        print(f"Synced manual version stamp to sw.js {ver} ({today})")
    else:
        print(f"Manual already synced to sw.js {ver} ({today})")

    check_manual_hygiene(updated, str(manual_path), ver_num, is_full_manual=True, is_html=True)

    arch_svg = manual_path.parent / "assets" / "architecture-overview.svg"
    if arch_svg.exists():
        svg_raw = arch_svg.read_text(encoding="utf-8")
        svg_new = _apply_version_sync(svg_raw, ver, today, sync_date=False)
        if svg_new != svg_raw:
            arch_svg.write_text(svg_new, encoding="utf-8")
            print(f"Synced {arch_svg} to {ver}")
        check_manual_hygiene(svg_new, str(arch_svg), ver_num, is_full_manual=False, is_html=False)

    print("Manual Section 3.3, de-CH & hygiene checks OK")


def main() -> int:
    pages_dir = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "pages-repo")
    if not pages_dir.exists():
        # Local workspace mode fallback
        portal_manifest = pathlib.Path("github-pages/portal/manifest.webmanifest")
        portal_icons = pathlib.Path("github-pages/portal/assets/icons")
        if not portal_manifest.exists():
            portal_manifest = pathlib.Path("github-pages/portal-manifest.webmanifest")
        if not portal_icons.exists():
            portal_icons = pathlib.Path("github-pages/assets/icons")
        check_manifest(
            portal_manifest,
            "/portal/",
            portal_icons,
            "/portal/assets/icons/",
            "Filmsammlung Portal",
            "FS Portal",
        )
        check_manifest(
            pathlib.Path("manifest.webmanifest"),
            "/app/",
            pathlib.Path("icons"),
            "/app/icons/",
            "Filmsammlung",
            "Filmsammlung",
        )
        if pathlib.Path("github-pages/app/manifest.webmanifest").exists():
            check_manifest(
                pathlib.Path("github-pages/app/manifest.webmanifest"),
                "/app/",
                pathlib.Path("github-pages/app/icons"),
                "/app/icons/",
                "Filmsammlung",
                "Filmsammlung",
            )
        assert portal_icons.joinpath("icon-512.png").read_bytes() != pathlib.Path("icons/icon-512.png").read_bytes(), (
            "Portal and WebApp icons should be distinct"
        )
        sync_manual_metadata(pathlib.Path("sw.js"), pathlib.Path("github-pages/manual/index.html"))
        sw_match = re.search(r"filmsammlung-app-v(\d+)", pathlib.Path("sw.js").read_text(encoding="utf-8"))
        if sw_match:
            ver_num = int(sw_match.group(1))
            ver = f"v{ver_num}"
            today = datetime.date.today().isoformat()
            for doc_path, is_html in (
                (pathlib.Path("docs/manual/filmsammlung-user-manual-de-en.html"), True),
                (pathlib.Path("docs/manual/filmsammlung-user-manual-de-en.md"), False),
                (pathlib.Path("docs/manual/assets/architecture-overview.svg"), False),
            ):
                if doc_path.exists():
                    raw_text = doc_path.read_text(encoding="utf-8")
                    synced_text = _apply_version_sync(
                        raw_text,
                        ver,
                        today,
                        sync_date=doc_path.suffix in (".html", ".md"),
                    )
                    if synced_text != raw_text:
                        doc_path.write_text(synced_text, encoding="utf-8")
                        print(f"Synced {doc_path} to sw.js {ver} ({today})")
                    check_manual_hygiene(
                        synced_text,
                        str(doc_path),
                        ver_num,
                        is_full_manual=doc_path.suffix in (".html", ".md"),
                        is_html=is_html,
                    )
            print("Docs manual hygiene checks OK")
        docs_assets = pathlib.Path("docs/manual/assets")
        pages_assets = pathlib.Path("github-pages/manual/assets")
        if docs_assets.exists() and pages_assets.exists():
            docs_svgs = {p.name: p.read_bytes() for p in sorted(docs_assets.glob("*.svg"))}
            pages_svgs = {p.name: p.read_bytes() for p in sorted(pages_assets.glob("*.svg"))}
            if docs_svgs.keys() != pages_svgs.keys():
                raise AssertionError(f"SVG asset mismatch: docs={sorted(docs_svgs)} vs github-pages={sorted(pages_svgs)}")
            for svg_name, svg_bytes in pages_svgs.items():
                if docs_svgs[svg_name] != svg_bytes:
                    raise AssertionError(f"SVG byte mismatch between {docs_assets / svg_name} and {pages_assets / svg_name}")
                if sw_match:
                    check_manual_hygiene(
                        svg_bytes.decode("utf-8"),
                        str(pages_assets / svg_name),
                        int(sw_match.group(1)),
                        is_full_manual=False,
                        is_html=False,
                    )
            print(f"Manual SVG asset parity & hygiene OK ({len(pages_svgs)} SVGs)")

        return 0

    for forbidden in ("manifest.webmanifest", "portal-manifest.webmanifest", "sw.js", "portal-sw.js"):
        if (pages_dir / forbidden).exists():
            raise AssertionError(f"Forbidden root-level PWA file present: {pages_dir / forbidden}")

    check_manifest(
        pages_dir / "portal/manifest.webmanifest",
        "/portal/",
        pages_dir / "portal/assets/icons",
        "/portal/assets/icons/",
        "Filmsammlung Portal",
        "FS Portal",
    )
    check_manifest(
        pages_dir / "app/manifest.webmanifest",
        "/app/",
        pages_dir / "app/icons",
        "/app/icons/",
        "Filmsammlung",
        "Filmsammlung",
    )
    assert (pages_dir / "portal/assets/icons/icon-512.png").read_bytes() != (pages_dir / "app/icons/icon-512.png").read_bytes(), (
        "Portal and WebApp icons should be distinct"
    )
    sync_manual_metadata(pages_dir / "app/sw.js", pages_dir / "manual/index.html")

    for sw in (pages_dir / "portal/sw.js", pages_dir / "app/sw.js"):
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
