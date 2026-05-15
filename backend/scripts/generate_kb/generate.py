#!/usr/bin/env python3
"""Generate synthetic FlowDesk markdown from Jinja templates + manifest.

Usage from repo root:

  cd backend && python scripts/generate_kb/generate.py

Writes files under data/knowledge_base/generated_product_docs/, generated_faqs/, generated_operational/.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

_BACKEND_ROOT = Path(__file__).resolve().parents[2]
_REPO_ROOT = _BACKEND_ROOT.parent
if str(_BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(_BACKEND_ROOT))

import yaml
from jinja2 import Environment, FileSystemLoader, select_autoescape

SCRIPT_DIR = Path(__file__).resolve().parent
DEFAULT_MANIFEST = SCRIPT_DIR / "manifest.yaml"


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate KB markdown from templates.")
    parser.add_argument("--manifest", type=Path, default=DEFAULT_MANIFEST)
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    raw = yaml.safe_load(args.manifest.read_text(encoding="utf-8"))
    entries = raw.get("documents", [])
    env = Environment(
        loader=FileSystemLoader(SCRIPT_DIR / "templates"),
        autoescape=select_autoescape(enabled_extensions=()),
        trim_blocks=True,
        lstrip_blocks=True,
    )

    for entry in entries:
        template_name = entry["template"]
        out_rel = Path(entry["output_path"])
        out_abs = _REPO_ROOT / "data" / "knowledge_base" / out_rel
        tpl = env.get_template(template_name)
        text = tpl.render(**entry.get("vars", {}))
        if args.dry_run:
            print(f"would write {out_abs}")
            continue
        out_abs.parent.mkdir(parents=True, exist_ok=True)
        out_abs.write_text(text.rstrip() + "\n", encoding="utf-8")
        print(f"wrote {out_abs}")

    if args.dry_run:
        print(f"Total: {len(entries)} (dry run)")
    else:
        print(f"Done. {len(entries)} file(s).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
