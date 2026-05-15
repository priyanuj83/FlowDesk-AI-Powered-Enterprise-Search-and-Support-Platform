#!/usr/bin/env python3
"""Bulk-ingest markdown from data/knowledge_base/ (mirrors POST /documents/upload + Celery).

Usage from repo root (with API stack running: Postgres, Redis, MinIO, Qdrant, worker):

  cd backend && python scripts/bulk_ingest_knowledge_base.py

Dry run (no DB/S3):

  cd backend && python scripts/bulk_ingest_knowledge_base.py --dry-run

Requires DATABASE_URL_SYNC and object storage settings same as the API.
"""

from __future__ import annotations

import argparse
import logging
import sys
from pathlib import Path

_BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(_BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(_BACKEND_ROOT))

import yaml

from app.models.document import DocType

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("bulk_ingest_knowledge_base")

DEFAULT_KB_ROOT = _BACKEND_ROOT.parent / "data" / "knowledge_base"
MAP_PATH = Path(__file__).resolve().parent / "kb_folder_doc_types.yaml"


def _load_folder_map() -> dict[str, str]:
    raw = yaml.safe_load(MAP_PATH.read_text(encoding="utf-8"))
    if not isinstance(raw, dict):
        raise ValueError(f"Invalid YAML in {MAP_PATH}")
    return {k: v for k, v in raw.items() if isinstance(k, str) and isinstance(v, str)}


def _resolve_doc_type(relative_parent: Path, folder_map: dict[str, str]) -> DocType:
    key = relative_parent.as_posix()
    if key not in folder_map:
        raise KeyError(
            f"No doc_type mapping for folder '{key}'. Add it to {MAP_PATH} or move the file."
        )
    return DocType(folder_map[key])


def _iter_kb_files(base: Path, extensions: tuple[str, ...]) -> list[Path]:
    out: list[Path] = []
    for ext in extensions:
        out.extend(sorted(base.rglob(f"*{ext}")))
    # Exclude README and hidden
    return [p for p in out if p.is_file() and not p.name.startswith(".") and p.name.lower() != "readme.md"]


def main() -> int:
    parser = argparse.ArgumentParser(description="Bulk ingest knowledge_base markdown into FlowDesk.")
    parser.add_argument(
        "--base-path",
        type=Path,
        default=DEFAULT_KB_ROOT,
        help=f"Root of knowledge base (default: {DEFAULT_KB_ROOT})",
    )
    parser.add_argument("--dry-run", action="store_true", help="List files and resolved types only.")
    parser.add_argument("--limit", type=int, default=0, help="Process at most N files (0 = all).")
    args = parser.parse_args()

    base: Path = args.base_path.resolve()
    if not base.is_dir():
        logger.error("Base path is not a directory: %s", base)
        return 1

    folder_map = _load_folder_map()
    files = _iter_kb_files(base, (".md", ".txt"))
    if args.limit and args.limit > 0:
        files = files[: args.limit]

    planned: list[tuple[Path, DocType]] = []
    for path in files:
        try:
            rel = path.relative_to(base)
        except ValueError:
            logger.warning("skip (outside base): %s", path)
            continue
        parts = rel.parts
        if len(parts) < 2:
            logger.warning("skip (must live under a subfolder): %s", path)
            continue
        top = parts[0]
        try:
            dt = _resolve_doc_type(Path(top), folder_map)
        except KeyError as e:
            logger.warning("%s — skipping", e)
            continue
        planned.append((path, dt))

    if args.dry_run:
        for path, dt in planned:
            print(f"{dt.value}\t{path.relative_to(base)}")
        print(f"Total: {len(planned)} file(s). Dry run — no upload.")
        return 0

    from sqlalchemy import create_engine
    from sqlalchemy.orm import Session

    from app.config import settings
    from app.services.document_sync import register_document_sync

    engine = create_engine(settings.database_url_sync, pool_pre_ping=True)
    stats = {"ok": 0, "errors": 0}
    for path, doc_type in planned:
        filename = path.name
        try:
            content = path.read_bytes()
            with Session(engine) as db:
                doc, job, replaced = register_document_sync(db, filename, content, doc_type)
            logger.info(
                "queued %s job=%s doc=%s replaced=%s",
                filename,
                job.id,
                doc.id,
                replaced,
            )
            stats["ok"] += 1
        except Exception as exc:
            logger.exception("failed %s: %s", path, exc)
            stats["errors"] += 1

    logger.info("done: %s", stats)
    return 0 if stats["errors"] == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
