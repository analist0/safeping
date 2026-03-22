#!/usr/bin/env python3
"""
Run all shelter collectors and sync to Supabase.

Collectors run sequentially (rate-limit friendly).
Each source is deduped before upsert, then stale records are marked.

Usage:
    python scripts/run_all.py
    python scripts/run_all.py --dry-run   # fetch + dedup only, no upsert
    python scripts/run_all.py --sources govmap tel_aviv

Cron (every 6 hours):
    0 */6 * * * cd /path/to/shelter-harvester && .venv/bin/python scripts/run_all.py >> /var/log/shelter-harvester.log 2>&1
"""

import sys
import logging
import argparse
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent))

from dotenv import load_dotenv
load_dotenv(Path(__file__).parent.parent / ".env")

from core.dedupe import deduplicate as dedupe
from core.storage import upsert_shelters, mark_stale
from collectors.govmap import fetch_govmap
from collectors.tel_aviv import fetch_tel_aviv
from collectors.haifa import fetch_haifa

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(name)s %(levelname)s  %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
log = logging.getLogger("run_all")

_ALL_SOURCES = {
    "govmap":   fetch_govmap,
    "tel_aviv": fetch_tel_aviv,
    "haifa":    fetch_haifa,
}


def run(sources: list[str], dry_run: bool = False) -> dict[str, int]:
    summary: dict[str, int] = {}

    for name in sources:
        if name not in _ALL_SOURCES:
            log.warning("Unknown source %s — skipping", name)
            continue

        log.info("=== %s ===", name)
        try:
            raw = _ALL_SOURCES[name]()
        except Exception as e:
            log.error("%s fetch failed: %s", name, e)
            summary[name] = 0
            continue

        log.info("%s: %d raw records", name, len(raw))
        deduped = dedupe(raw)
        log.info("%s: %d after dedup", name, len(deduped))

        if dry_run:
            log.info("%s: dry-run — skipping upsert", name)
            summary[name] = len(deduped)
        else:
            count = upsert_shelters(deduped)
            stale = mark_stale(name, stale_after_days=3)
            log.info("%s: upserted=%d stale_marked=%d", name, count, stale)
            summary[name] = count

    return summary


def main() -> None:
    parser = argparse.ArgumentParser(description="Run all shelter collectors")
    parser.add_argument(
        "--sources", nargs="+", default=list(_ALL_SOURCES),
        help="Which sources to run (default: all)",
    )
    parser.add_argument(
        "--dry-run", action="store_true",
        help="Fetch and dedup but do not write to Supabase",
    )
    args = parser.parse_args()

    log.info("Starting shelter harvest — sources: %s%s",
             ", ".join(args.sources), " [DRY RUN]" if args.dry_run else "")

    summary = run(args.sources, dry_run=args.dry_run)

    log.info("=== SUMMARY ===")
    total = 0
    for source, count in summary.items():
        log.info("  %-12s  %d records", source, count)
        total += count
    log.info("  %-12s  %d records", "TOTAL", total)


if __name__ == "__main__":
    main()
