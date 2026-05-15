"""Run Alembic migrations at application startup (replaces metadata.create_all for schema)."""

from __future__ import annotations

import logging
from pathlib import Path

from alembic import command
from alembic.config import Config

logger = logging.getLogger(__name__)


def run_alembic_upgrade() -> None:
    """Apply all pending migrations to head using sync Postgres URL from settings."""
    backend_root = Path(__file__).resolve().parent.parent
    ini_path = backend_root / "alembic.ini"
    if not ini_path.is_file():
        raise FileNotFoundError(f"Alembic config not found: {ini_path}")

    cfg = Config(str(ini_path))
    cfg.set_main_option("script_location", str((backend_root / "alembic").resolve()))
    logger.info("Running Alembic migrations (upgrade head)...")
    command.upgrade(cfg, "head")
    logger.info("Alembic migrations complete.")
