#!/usr/bin/env python3
"""Validate markdown files under data/knowledge_base/.

- Each .md (except README.md) must contain at least one '#' heading line.
- Filenames must be unique across the tree (Document.filename is global in the app).

Exit 0 if OK, 1 if any check fails.

Usage:

  cd backend && python scripts/validate_kb_markdown.py
"""

from __future__ import annotations

import argparse
import sys
from collections import defaultdict
from pathlib import Path

_BACKEND_ROOT = Path(__file__).resolve().parents[1]
_REPO_ROOT = _BACKEND_ROOT.parent
DEFAULT_ROOT = _REPO_ROOT / "data" / "knowledge_base"


def _has_heading(text: str) -> bool:
    for line in text.splitlines():
        if line.strip().startswith("#"):
            return True
    return False


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--base", type=Path, default=DEFAULT_ROOT)
    args = parser.parse_args()
    base = args.base.resolve()
    if not base.is_dir():
        print(f"ERROR: not a directory: {base}", file=sys.stderr)
        return 1

    errors: list[str] = []
    by_name: dict[str, list[Path]] = defaultdict(list)

    for path in sorted(base.rglob("*.md")):
        if path.name.lower() == "readme.md":
            continue
        by_name[path.name].append(path.relative_to(base))
        try:
            text = path.read_text(encoding="utf-8")
        except OSError as exc:
            errors.append(f"{path}: read failed: {exc}")
            continue
        if not _has_heading(text):
            errors.append(f"{path.relative_to(base)}: no markdown heading (#) found")

    for name, paths in sorted(by_name.items()):
        if len(paths) > 1:
            errors.append(f"duplicate filename '{name}': " + ", ".join(str(p) for p in paths))

    if errors:
        print("Validation failed:", file=sys.stderr)
        for e in errors:
            print(f"  {e}", file=sys.stderr)
        return 1

    n = sum(1 for _ in base.rglob("*.md") if _.name.lower() != "readme.md")
    print(f"OK: {n} markdown file(s) under {base}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
