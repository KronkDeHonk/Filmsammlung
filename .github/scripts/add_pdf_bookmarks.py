#!/usr/bin/env python3
"""Post-export PDF bookmark (/Outlines) builder & verifier for Filmsammlung Manual.

Replaces Chromium's default outline with a canonical PDF 1.7 §12.3.3 nested
/Outlines dictionary containing explicit indirect page destinations and
explicit open/closed /Count values so Adobe Acrobat Reader (mobile & desktop)
and all standard PDF viewers automatically populate the collapsible Bookmarks
drawer.

Usage:
    python3 add_pdf_bookmarks.py <input.pdf> <headings.json> [output.pdf] [--open-mode first|all|none]
    python3 add_pdf_bookmarks.py --verify-only <file.pdf> [headings.json]
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import tempfile
from pathlib import Path
from typing import Any, Optional

from pypdf import PdfReader, PdfWriter
from pypdf.generic import (
    ArrayObject,
    DictionaryObject,
    FloatObject,
    IndirectObject,
    NameObject,
    NullObject,
    NumberObject,
    create_string_object,
)


def norm_text(s: str) -> str:
    s = s.replace("\u00a0", " ")
    s = re.sub(r"\s+", " ", s).strip().lower()
    return s


def _get_page_index_map(reader: PdfReader) -> dict[int, int]:
    """Map indirect object number -> 0-based page index."""
    mapping: dict[int, int] = {}
    for idx, page in enumerate(reader.pages):
        ind = getattr(page, "indirect_reference", None)
        if ind is not None:
            mapping[ind.idnum] = idx
    return mapping


def _extract_dest_page_and_top(
    dest: Any, reader: PdfReader, page_map: dict[int, int]
) -> Optional[tuple[int, Optional[float]]]:
    """Resolve a PDF destination array into (0-based page_idx, top_y_or_None)."""
    if isinstance(dest, IndirectObject):
        dest = dest.get_object()
    if not isinstance(dest, (list, ArrayObject)) or len(dest) < 1:
        return None
    target = dest[0]
    page_idx: Optional[int] = None
    if isinstance(target, IndirectObject):
        page_idx = page_map.get(target.idnum)
        if page_idx is None:
            obj = target.get_object()
            for idx, page in enumerate(reader.pages):
                if page.get_object() is obj:
                    page_idx = idx
                    break
    elif isinstance(target, int) and 0 <= target < len(reader.pages):
        page_idx = target
    if page_idx is None:
        return None

    top_y: Optional[float] = None
    if len(dest) >= 4:
        mode = str(dest[1])
        if mode == "/XYZ" and dest[3] is not None:
            try:
                top_y = float(dest[3])
            except (TypeError, ValueError):
                top_y = None
    return (page_idx, top_y)


def _walk_name_tree(node: Any, out: dict[str, Any]) -> None:
    if isinstance(node, IndirectObject):
        node = node.get_object()
    if not isinstance(node, DictionaryObject):
        return
    if "/Names" in node:
        arr = node["/Names"]
        if isinstance(arr, IndirectObject):
            arr = arr.get_object()
        for i in range(0, len(arr) - 1, 2):
            key = str(arr[i])
            val = arr[i + 1]
            if isinstance(val, IndirectObject):
                val = val.get_object()
            if isinstance(val, DictionaryObject) and "/D" in val:
                val = val["/D"]
            out[key] = val
    if "/Kids" in node:
        kids = node["/Kids"]
        if isinstance(kids, IndirectObject):
            kids = kids.get_object()
        for kid in kids:
            _walk_name_tree(kid, out)


def extract_named_destinations(
    reader: PdfReader, page_map: dict[int, int]
) -> dict[str, tuple[int, Optional[float]]]:
    """Extract heading ID -> (0-based page_idx, top_y) from /Names->/Dests and /Dests."""
    raw_dests: dict[str, Any] = {}
    root = reader.trailer.get("/Root")
    if isinstance(root, IndirectObject):
        root = root.get_object()
    if isinstance(root, DictionaryObject):
        if "/Dests" in root:
            d = root["/Dests"]
            if isinstance(d, IndirectObject):
                d = d.get_object()
            if isinstance(d, DictionaryObject):
                for k, v in d.items():
                    key = str(k).lstrip("/")
                    if isinstance(v, IndirectObject):
                        v = v.get_object()
                    if isinstance(v, DictionaryObject) and "/D" in v:
                        v = v["/D"]
                    raw_dests[key] = v
        if "/Names" in root:
            names = root["/Names"]
            if isinstance(names, IndirectObject):
                names = names.get_object()
            if isinstance(names, DictionaryObject) and "/Dests" in names:
                _walk_name_tree(names["/Dests"], raw_dests)

    resolved: dict[str, tuple[int, Optional[float]]] = {}
    for key, dest in raw_dests.items():
        pos = _extract_dest_page_and_top(dest, reader, page_map)
        if pos is not None:
            resolved[key] = pos
    return resolved


def extract_link_annot_destinations(
    reader: PdfReader, page_map: dict[int, int]
) -> dict[str, tuple[int, Optional[float]]]:
    """Check /Link annotations for named destinations referencing heading IDs."""
    found: dict[str, tuple[int, Optional[float]]] = {}
    for page in reader.pages:
        annots = page.get("/Annots")
        if not annots:
            continue
        if isinstance(annots, IndirectObject):
            annots = annots.get_object()
        for a_ref in annots:
            annot = a_ref.get_object() if isinstance(a_ref, IndirectObject) else a_ref
            if not isinstance(annot, DictionaryObject):
                continue
            if str(annot.get("/Subtype")) != "/Link":
                continue
            dest = annot.get("/Dest")
            if dest is None and "/A" in annot:
                act = annot["/A"]
                if isinstance(act, IndirectObject):
                    act = act.get_object()
                if isinstance(act, DictionaryObject) and str(act.get("/S")) == "/GoTo":
                    dest = act.get("/D")
            if isinstance(dest, (str, bytes)):
                # Name reference already handled by extract_named_destinations
                continue
            if dest is not None:
                pos = _extract_dest_page_and_top(dest, reader, page_map)
                if pos is not None and "/Contents" in annot:
                    found[str(annot["/Contents"])] = pos
    return found


def extract_existing_outline_map(
    reader: PdfReader, page_map: dict[int, int]
) -> dict[str, tuple[int, Optional[float]]]:
    """Flatten existing Chromium /Outlines into normalized title -> (page_idx, top_y)."""
    out: dict[str, tuple[int, Optional[float]]] = {}

    def walk(ref: Any) -> None:
        cur = ref
        seen: set[int] = set()
        while cur is not None:
            if isinstance(cur, IndirectObject):
                if cur.idnum in seen:
                    break
                seen.add(cur.idnum)
                obj = cur.get_object()
            else:
                obj = cur
            if not isinstance(obj, DictionaryObject):
                break
            title = str(obj.get("/Title", ""))
            dest = obj.get("/Dest")
            if dest is None and "/A" in obj:
                act = obj["/A"]
                if isinstance(act, IndirectObject):
                    act = act.get_object()
                if isinstance(act, DictionaryObject) and str(act.get("/S")) == "/GoTo":
                    dest = act.get("/D")
            if title and dest is not None:
                pos = _extract_dest_page_and_top(dest, reader, page_map)
                if pos is not None:
                    out.setdefault(norm_text(title), pos)
            if "/First" in obj:
                walk(obj["/First"])
            cur = obj.get("/Next")

    root = reader.trailer.get("/Root")
    if isinstance(root, IndirectObject):
        root = root.get_object()
    if isinstance(root, DictionaryObject) and "/Outlines" in root:
        outlines = root["/Outlines"]
        if isinstance(outlines, IndirectObject):
            outlines = outlines.get_object()
        if isinstance(outlines, DictionaryObject) and "/First" in outlines:
            walk(outlines["/First"])
    return out


def find_heading_page_by_text(
    title: str, page_texts: list[str], start_page: int
) -> Optional[int]:
    """Sequential fallback search across page texts (skipping cover/TOC pages)."""
    target = norm_text(title)
    # Try full bilingual title first, then German prefix before " / ", then section number prefix
    candidates = [target]
    if " / " in target:
        candidates.append(target.split(" / ", 1)[0].strip())
    short = target[:42].strip()
    if len(short) >= 12:
        candidates.append(short)
    for cand in candidates:
        for idx in range(start_page, len(page_texts)):
            if cand in page_texts[idx]:
                return idx
    return None


def resolve_all_positions(
    reader: PdfReader, sections: list[dict[str, Any]]
) -> dict[str, tuple[int, Optional[float], str]]:
    """Resolve exact (0-based page_idx, top_y, source) for every section & subsection."""
    page_map = _get_page_index_map(reader)
    named = extract_named_destinations(reader, page_map)
    existing_outlines = extract_existing_outline_map(reader, page_map)
    _ = extract_link_annot_destinations(reader, page_map)
    page_texts = [norm_text(page.extract_text() or "") for page in reader.pages]

    # Detect where the first section starts (skip TOC pages during text fallback)
    first_sec_id = sections[0]["id"] if sections else ""
    min_fallback_page = 1 if len(reader.pages) > 1 else 0
    if first_sec_id in named:
        min_fallback_page = named[first_sec_id][0]
    else:
        for idx, txt in enumerate(page_texts):
            if "inhaltsverzeichnis" in txt and "table of contents" in txt:
                min_fallback_page = max(min_fallback_page, idx + 1)

    resolved: dict[str, tuple[int, Optional[float], str]] = {}
    cursor = min_fallback_page

    for sec in sections:
        sid = sec["id"]
        stitle = sec["title"]
        pos: Optional[tuple[int, Optional[float], str]] = None

        if sid in named:
            p_idx, top_y = named[sid]
            pos = (p_idx, top_y, "named_dest")
        elif norm_text(stitle) in existing_outlines:
            p_idx, top_y = existing_outlines[norm_text(stitle)]
            pos = (p_idx, top_y, "chromium_outline")
        else:
            p_idx = find_heading_page_by_text(stitle, page_texts, cursor)
            if p_idx is not None:
                pos = (p_idx, None, "text_scan")

        if pos is None:
            raise ValueError(f"Could not locate 0-based page index for section [{sid}] {stitle!r}")
        resolved[sid] = pos
        cursor = max(cursor, pos[0])

        for child in sec.get("children", []):
            cid = child["id"]
            ctitle = child["title"]
            cpos: Optional[tuple[int, Optional[float], str]] = None

            if cid in named:
                p_idx, top_y = named[cid]
                cpos = (p_idx, top_y, "named_dest")
            elif norm_text(ctitle) in existing_outlines:
                p_idx, top_y = existing_outlines[norm_text(ctitle)]
                cpos = (p_idx, top_y, "chromium_outline")
            else:
                # Search from parent section page forward
                p_idx = find_heading_page_by_text(ctitle, page_texts, max(cursor, pos[0]))
                if p_idx is not None:
                    cpos = (p_idx, None, "text_scan")

            if cpos is None:
                raise ValueError(
                    f"Could not locate 0-based page index for subsection [{cid}] {ctitle!r}"
                )
            resolved[cid] = cpos
            cursor = max(cursor, cpos[0])

    return resolved


def make_dest_array(writer: PdfWriter, page_idx: int, top_y: Optional[float]) -> ArrayObject:
    """Create explicit indirect page reference destination compatible with Acrobat Mobile."""
    page_ref = writer.pages[page_idx].indirect_reference
    if page_ref is None:
        raise ValueError(f"Page {page_idx} has no indirect reference in writer")
    if top_y is not None:
        return ArrayObject([
            page_ref,
            NameObject("/XYZ"),
            NullObject(),
            FloatObject(round(top_y, 2)),
            NullObject(),
        ])
    return ArrayObject([page_ref, NameObject("/Fit")])


def build_outlines(
    writer: PdfWriter,
    sections: list[dict[str, Any]],
    resolved: dict[str, tuple[int, Optional[float], str]],
    open_mode: str = "first",
) -> None:
    """Build and attach canonical PDF 1.7 §12.3.3 nested /Outlines dictionary."""
    # Remove any pre-existing /Outlines (prevents duplicate or flat Chromium bookmarks)
    root = writer._root_object
    if NameObject("/Outlines") in root:
        del root[NameObject("/Outlines")]

    outlines_dict = DictionaryObject()
    outlines_dict[NameObject("/Type")] = NameObject("/Outlines")
    outlines_ref = writer._add_object(outlines_dict)

    parent_refs: list[IndirectObject] = []
    parent_dicts: list[DictionaryObject] = []
    root_visible_count = 0

    for idx, sec in enumerate(sections):
        sid = sec["id"]
        stitle = sec["title"]
        children = sec.get("children", [])
        p_idx, top_y, _src = resolved[sid]

        is_open = (
            open_mode == "all"
            or (open_mode == "first" and idx == 0)
        )

        p_dict = DictionaryObject()
        p_dict[NameObject("/Title")] = create_string_object(stitle)
        p_dict[NameObject("/Parent")] = outlines_ref
        p_dict[NameObject("/Dest")] = make_dest_array(writer, p_idx, top_y)
        p_ref = writer._add_object(p_dict)

        child_refs: list[IndirectObject] = []
        child_dicts: list[DictionaryObject] = []
        for child in children:
            cid = child["id"]
            ctitle = child["title"]
            cp_idx, ctop_y, _csrc = resolved[cid]
            c_dict = DictionaryObject()
            c_dict[NameObject("/Title")] = create_string_object(ctitle)
            c_dict[NameObject("/Parent")] = p_ref
            c_dict[NameObject("/Dest")] = make_dest_array(writer, cp_idx, ctop_y)
            c_ref = writer._add_object(c_dict)
            child_refs.append(c_ref)
            child_dicts.append(c_dict)

        for ci, c_dict in enumerate(child_dicts):
            if ci > 0:
                c_dict[NameObject("/Prev")] = child_refs[ci - 1]
            if ci < len(child_dicts) - 1:
                c_dict[NameObject("/Next")] = child_refs[ci + 1]

        if child_refs:
            p_dict[NameObject("/First")] = child_refs[0]
            p_dict[NameObject("/Last")] = child_refs[-1]
            # PDF 1.7 §12.3.3: positive = open visible descendants, negative = closed hidden descendants
            p_dict[NameObject("/Count")] = NumberObject(len(child_refs) if is_open else -len(child_refs))
            root_visible_count += 1 + (len(child_refs) if is_open else 0)
        else:
            root_visible_count += 1

        parent_refs.append(p_ref)
        parent_dicts.append(p_dict)

    for pi, p_dict in enumerate(parent_dicts):
        if pi > 0:
            p_dict[NameObject("/Prev")] = parent_refs[pi - 1]
        if pi < len(parent_dicts) - 1:
            p_dict[NameObject("/Next")] = parent_refs[pi + 1]

    outlines_dict[NameObject("/First")] = parent_refs[0]
    outlines_dict[NameObject("/Last")] = parent_refs[-1]
    outlines_dict[NameObject("/Count")] = NumberObject(root_visible_count)

    root[NameObject("/Outlines")] = outlines_ref
    root[NameObject("/PageMode")] = NameObject("/UseOutlines")


def verify_pdf_text_hygiene(reader: PdfReader, pdf_path: Path) -> None:
    """Scan extracted text of all pages for draft tags, stale versions, Eszett, or glitches."""
    expected_ver_num: Optional[int] = None
    sw_path = Path("sw.js")
    if sw_path.exists():
        m_sw = re.search(r"filmsammlung-app-v(\d+)", sw_path.read_text(encoding="utf-8"))
        if m_sw:
            expected_ver_num = int(m_sw.group(1))

    forbidden_patterns: list[tuple[str, str]] = [
        ("VERIFY marker", r"\[VERIFY|\bVERIFY\b|m-verify"),
        ("TODO/FIXME marker", r"\b(?:TODO|FIXME)\b"),
        ("Google Fonts reference", r"Google Fonts"),
        ("Play signing reference", r"Play signing|Store-Signatur"),
        ("Eszett character", r"[ßẞ]"),
        ("Guillemet quote", r"[«»]"),
        ("Stray angle-bracket pair", r"<<|>>"),
        ("Leaked LaTeX/math escape", r"\\theta|\$XX/"),
        ("Stray Zauberer asterisk", r"Zauberer\*"),
    ]
    if expected_ver_num is None:
        forbidden_patterns.append(("stale v24/v25 reference", r"filmsammlung-app-v2[45]|\(v2[45]\)|sw\.js v2[45]|\bv2[45]\b"))

    all_text_parts: list[str] = []
    for idx, page in enumerate(reader.pages):
        txt = page.extract_text() or ""
        all_text_parts.append(txt)
        for desc, pat in forbidden_patterns:
            m = re.search(pat, txt)
            if m:
                start = max(0, m.start() - 30)
                end = min(len(txt), m.end() + 30)
                snippet = txt[start:end].replace("\n", " ")
                raise AssertionError(
                    f"{pdf_path} page {idx + 1}: forbidden {desc} ({m.group(0)!r}) in {snippet!r}"
                )
        if expected_ver_num is not None:
            for ver_label, ver_rx in (
                ("sw.js version", r"sw\.js v(\d+)"),
                ("filmsammlung-app cache version", r"filmsammlung-app-v(\d+)"),
                ("Offline-Cache version", r"Offline-Cache \(v(\d+)\)"),
            ):
                for vm in re.finditer(ver_rx, txt):
                    found_ver = int(vm.group(1))
                    if found_ver != expected_ver_num:
                        start = max(0, vm.start() - 30)
                        end = min(len(txt), vm.end() + 30)
                        snippet = txt[start:end].replace("\n", " ")
                        raise AssertionError(
                            f"{pdf_path} page {idx + 1}: stale {ver_label} v{found_ver} (expected v{expected_ver_num}) in {snippet!r}"
                        )
    joined = "\n".join(all_text_parts)
    # Handle possible line wraps across hyphens in narrow columns (e.g. "youtube-\nnocookie.com")
    normalized_joined = re.sub(r"-\s*\n\s*", "-", joined)
    if "youtube-nocookie.com" not in joined and "youtube-nocookie.com" not in normalized_joined:
        raise AssertionError(f"{pdf_path}: missing opt-in youtube-nocookie.com notice in extracted text")
    print(f"PDF Text Hygiene Check PASSED ({len(reader.pages)} pages scanned, 0 artifacts)")


def verify_pdf_outlines(pdf_path: Path, expected_sections: Optional[list[dict[str, Any]]] = None) -> None:
    """Re-open saved PDF from disk and strictly verify raw /Outlines structure and page text."""
    reader = PdfReader(str(pdf_path))
    num_pages = len(reader.pages)
    page_map = _get_page_index_map(reader)
    root = reader.trailer.get("/Root")
    if isinstance(root, IndirectObject):
        root = root.get_object()
    if not isinstance(root, DictionaryObject):
        raise AssertionError("PDF missing /Root catalog dictionary")

    page_mode = str(root.get("/PageMode", ""))
    if page_mode != "/UseOutlines":
        raise AssertionError(f"Expected Catalog /PageMode /UseOutlines, got {page_mode!r}")

    outlines_ref = root.get("/Outlines")
    if outlines_ref is None:
        raise AssertionError("PDF missing /Outlines dictionary")
    outlines = outlines_ref.get_object() if isinstance(outlines_ref, IndirectObject) else outlines_ref
    if str(outlines.get("/Type")) != "/Outlines":
        raise AssertionError(f"Expected /Type /Outlines, got {outlines.get('/Type')!r}")
    root_count = int(outlines.get("/Count", 0))
    if root_count <= 0:
        raise AssertionError(f"Root /Outlines /Count must be > 0, got {root_count}")

    top_items: list[dict[str, Any]] = []
    cur = outlines.get("/First")
    seen: set[int] = set()
    prev_page = -1
    expected_root_visible = 0
    total_children = 0

    while cur is not None:
        if isinstance(cur, IndirectObject):
            if cur.idnum in seen:
                raise AssertionError("Cycle detected in top-level /Outlines")
            seen.add(cur.idnum)
            obj = cur.get_object()
        else:
            obj = cur
        title = str(obj.get("/Title", ""))
        dest = obj.get("/Dest")
        pos = _extract_dest_page_and_top(dest, reader, page_map)
        if pos is None:
            raise AssertionError(f"Top-level outline {title!r} has invalid /Dest: {dest!r}")
        p_idx = pos[0]
        if not (0 <= p_idx < num_pages):
            raise AssertionError(f"Outline {title!r} destination page {p_idx} out of range [0, {num_pages - 1}]")
        if p_idx < prev_page:
            raise AssertionError(f"Non-monotonic page destination for {title!r}: {p_idx} < {prev_page}")
        prev_page = p_idx

        # Walk children
        child_count = 0
        c_cur = obj.get("/First")
        c_seen: set[int] = set()
        c_prev_page = p_idx
        while c_cur is not None:
            if isinstance(c_cur, IndirectObject):
                if c_cur.idnum in c_seen:
                    raise AssertionError(f"Cycle detected in children of {title!r}")
                c_seen.add(c_cur.idnum)
                c_obj = c_cur.get_object()
            else:
                c_obj = c_cur
            c_title = str(c_obj.get("/Title", ""))
            c_pos = _extract_dest_page_and_top(c_obj.get("/Dest"), reader, page_map)
            if c_pos is None or not (0 <= c_pos[0] < num_pages):
                raise AssertionError(f"Child outline {c_title!r} has invalid page dest: {c_pos!r}")
            if c_pos[0] < c_prev_page:
                raise AssertionError(
                    f"Child outline {c_title!r} page {c_pos[0]} precedes previous {c_prev_page}"
                )
            c_prev_page = c_pos[0]
            child_count += 1
            c_cur = c_obj.get("/Next")

        declared_count = int(obj.get("/Count", 0)) if "/Count" in obj else 0
        if child_count > 0:
            if abs(declared_count) != child_count:
                raise AssertionError(
                    f"Section {title!r} /Count={declared_count} does not match {child_count} children"
                )
            state = "OPEN" if declared_count > 0 else "CLOSED"
            expected_root_visible += 1 + (child_count if declared_count > 0 else 0)
        else:
            state = "LEAF"
            expected_root_visible += 1

        total_children += child_count
        top_items.append({
            "title": title,
            "page_idx": p_idx,
            "child_count": child_count,
            "declared_count": declared_count,
            "state": state,
        })
        cur = obj.get("/Next")

    if root_count != expected_root_visible:
        raise AssertionError(
            f"Root /Outlines /Count={root_count} does not match expected visible count {expected_root_visible}"
        )

    if expected_sections is not None:
        if len(top_items) != len(expected_sections):
            raise AssertionError(
                f"Top-level outline count {len(top_items)} != expected {len(expected_sections)}"
            )
        exp_children = sum(len(s.get("children", [])) for s in expected_sections)
        if total_children != exp_children:
            raise AssertionError(
                f"Subsection outline count {total_children} != expected {exp_children}"
            )

    print("PDF Outline Verification PASSED")
    print(f"  File: {pdf_path} ({num_pages} pages, {pdf_path.stat().st_size} bytes)")
    print(f"  Catalog /PageMode: {page_mode}")
    print(f"  Root /Outlines /Count: {root_count} (visible entries when opened)")
    print(f"  Top-level sections: {len(top_items)} | Subsections: {total_children} | Total bookmarks: {len(top_items) + total_children}")
    for i, item in enumerate(top_items, 1):
        print(
            f"  [{i}] {item['title']} "
            f"(p. {item['page_idx'] + 1} / idx {item['page_idx']}, "
            f"children={item['child_count']}, /Count={item['declared_count']:+d} {item['state']})"
        )
    verify_pdf_text_hygiene(reader, pdf_path)


def main() -> int:
    parser = argparse.ArgumentParser(description="Add and verify PDF /Outlines bookmarks.")
    parser.add_argument("--verify-only", action="store_true", help="Only verify existing PDF outlines")
    parser.add_argument("--open-mode", choices=["first", "all", "none"], default="first",
                        help="Which top-level sections start expanded (default: first)")
    parser.add_argument("input_pdf", type=Path)
    parser.add_argument("headings_json", type=Path, nargs="?")
    parser.add_argument("output_pdf", type=Path, nargs="?")
    args = parser.parse_args()

    if args.verify_only:
        exp = None
        if args.headings_json and args.headings_json.exists():
            exp = json.loads(args.headings_json.read_text(encoding="utf-8")).get("sections")
        verify_pdf_outlines(args.input_pdf, exp)
        return 0

    if args.headings_json is None:
        parser.error("headings_json is required unless --verify-only is used")

    out_pdf = args.output_pdf or args.input_pdf
    manifest = json.loads(args.headings_json.read_text(encoding="utf-8"))
    sections = manifest.get("sections", [])
    if not sections:
        raise ValueError("Headings manifest contains no sections")

    reader = PdfReader(str(args.input_pdf))
    resolved = resolve_all_positions(reader, sections)

    writer = PdfWriter()
    writer.clone_document_from_reader(reader)
    build_outlines(writer, sections, resolved, open_mode=args.open_mode)

    # Atomic write so in-place replacement is completely safe
    out_pdf.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(suffix=".pdf", dir=str(out_pdf.parent))
    try:
        with os.fdopen(fd, "wb") as f:
            writer.write(f)
        os.replace(tmp_name, out_pdf)
    except Exception:
        if os.path.exists(tmp_name):
            os.unlink(tmp_name)
        raise

    print("Resolved bookmark source summary:")
    sources: dict[str, int] = {}
    for _, _, src in resolved.values():
        sources[src] = sources.get(src, 0) + 1
    for src, cnt in sorted(sources.items()):
        print(f"  {src}: {cnt}")

    verify_pdf_outlines(out_pdf, sections)
    return 0


if __name__ == "__main__":
    sys.exit(main())
