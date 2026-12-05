"""Validate exported DXF files with ezdxf, the reference Python DXF library.

Usage:  python scripts/validate_dxf.py <file-or-folder> [...]

For every .dxf file (folders are searched recursively) this checks that:
  - ezdxf can read it (structure, group codes, sections),
  - ezdxf's auditor finds no errors,
  - model space contains only closed LWPOLYLINE / POLYLINE entities,
  - the file is pure ASCII (MagicART lesson: no non-Latin text anywhere).

Auditor "fixes" (things ezdxf would add for AutoCAD, such as missing optional
table entries) are printed as warnings; they do not fail the run.
Exit code 1 if any file fails. Runs in GitHub Actions (see .github/workflows/ci.yml).
"""
import pathlib
import sys

import ezdxf


def dxf_files(args):
    for a in args:
        p = pathlib.Path(a)
        if p.is_dir():
            yield from sorted(p.rglob("*.dxf"))
        else:
            yield p


def check(path: pathlib.Path):
    problems, warnings = [], []
    raw = path.read_bytes()
    if any(b > 0x7E or (b < 0x20 and b not in (9, 10, 13)) for b in raw):
        problems.append("file contains non-ASCII bytes")
    doc = ezdxf.readfile(str(path))
    auditor = doc.audit()
    problems += [f"audit error: {e.message}" for e in auditor.errors]
    warnings += [f"audit fix: {f.message}" for f in auditor.fixes]
    entities = list(doc.modelspace())
    if not entities:
        problems.append("model space is empty")
    for e in entities:
        kind = e.dxftype()
        if kind == "LWPOLYLINE":
            if not e.closed:
                problems.append(f"open LWPOLYLINE {e.dxf.handle}")
        elif kind == "POLYLINE":
            if not e.is_closed:
                problems.append(f"open POLYLINE {e.dxf.handle}")
        else:
            problems.append(f"unexpected entity type {kind}")
    return doc.dxfversion, len(entities), problems, warnings


def main(args):
    files = list(dxf_files(args))
    if not files:
        print("No DXF files found", file=sys.stderr)
        return 1
    failed = 0
    for f in files:
        try:
            version, count, problems, warnings = check(f)
        except Exception as exc:  # unreadable file
            version, count, problems, warnings = "?", 0, [f"cannot read: {exc}"], []
        status = "FAIL" if problems else "ok"
        print(f"[{status}] {f} ({version}, {count} entities)")
        for w in warnings:
            print(f"    warning: {w}")
        for p in problems:
            print(f"    error: {p}")
        failed += bool(problems)
    print(f"\n{len(files) - failed}/{len(files)} DXF files passed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
