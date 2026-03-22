#!/usr/bin/env python3
"""
Sync a single city's shelter data to Supabase.

Usage:
    python scripts/sync_city.py govmap
    python scripts/sync_city.py tel_aviv
    python scripts/sync_city.py haifa
    python scripts/sync_city.py beer_sheva   # uses generic ArcGIS

Env (in .env):
    SUPABASE_URL
    SUPABASE_SERVICE_ROLE_KEY
    BEER_SHEVA_GIS_URL   (optional — only for custom cities)
"""

import sys
import logging
import argparse
from pathlib import Path

# Make sure we can import from parent directory
sys.path.insert(0, str(Path(__file__).parent.parent))

from dotenv import load_dotenv
load_dotenv(Path(__file__).parent.parent / ".env")

from core.dedupe import deduplicate as dedupe
from core.storage import upsert_shelters, mark_stale
from collectors.govmap import fetch_govmap
from collectors.tel_aviv import fetch_tel_aviv
from collectors.haifa import fetch_haifa
from collectors.generic_arcgis import fetch_arcgis_city

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(name)s %(levelname)s  %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
log = logging.getLogger("sync_city")

# Registry of known cities and their fetch functions
_COLLECTORS = {
    "govmap":   fetch_govmap,
    "tel_aviv": fetch_tel_aviv,
    "haifa":    fetch_haifa,
}

# Generic ArcGIS cities — add here when a new municipality is found
# Format: source_name -> (base_url, layer_id, city_hebrew, confidence, referer)
_GENERIC_CITIES: dict[str, tuple] = {
    # "beer_sheva": (
    #     "https://gis.beersheva.muni.il/arcgis/rest/services/Emergency/MapServer",
    #     "0", "באר שבע", 0.8, "https://www.beer-sheva.muni.il/",
    # ),
}


def sync_city(name: str) -> None:
    if name in _COLLECTORS:
        log.info("Fetching %s …", name)
        raw = _COLLECTORS[name]()
    elif name in _GENERIC_CITIES:
        base_url, layer_id, city, confidence, referer = _GENERIC_CITIES[name]
        log.info("Fetching %s via generic ArcGIS …", name)
        raw = fetch_arcgis_city(base_url, layer_id, city, name, confidence, referer)
    else:
        log.error("Unknown city: %s. Available: %s", name, sorted(_COLLECTORS) + sorted(_GENERIC_CITIES))
        sys.exit(1)

    log.info("Fetched %d raw records", len(raw))
    deduped = dedupe(raw)
    log.info("After dedup: %d records", len(deduped))

    upserted = upsert_shelters(deduped)
    stale    = mark_stale(name, stale_after_days=3)
    log.info("Upserted %d, marked %d stale — done", upserted, stale)


def main() -> None:
    parser = argparse.ArgumentParser(description="Sync a single city's shelter data")
    parser.add_argument("city", help="City/source name (govmap, tel_aviv, haifa, …)")
    args = parser.parse_args()
    sync_city(args.city)


if __name__ == "__main__":
    main()
