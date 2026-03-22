"""
Govmap nationwide shelter collector.

Govmap (govmap.gov.il) publishes shelter layers via an ArcGIS FeatureServer.
Layer IDs may shift — run scripts/discover_layers.py to find the current IDs.

Known working pattern (as of 2025):
  Base: https://ags.govmap.gov.il/GovmapAppServer/rest/services/GovmapVectorLayers/MapServer
  Shelters layer: query with where=1=1, outFields=*, f=json, resultOffset for pagination

Confidence: 0.9 (authoritative government source)
"""

from __future__ import annotations
import logging
from typing import Optional

import httpx
from tenacity import retry, stop_after_attempt, wait_exponential, retry_if_exception_type

from core.models import Shelter
from core.normalize import normalize_address, normalize_city, extract_capacity, parse_bool

log = logging.getLogger(__name__)

# ── Endpoint configuration ─────────────────────────────────────────────────
# Primary: ArcGIS FeatureServer (returns JSON with geometry + attributes)
# Govmap uses a proxy — real ArcGIS is behind ags.govmap.gov.il
_BASE = "https://ags.govmap.gov.il/GovmapAppServer/rest/services/GovmapVectorLayers/MapServer"

# Layer IDs for shelters / protected spaces — verify with /MapServer?f=json
_SHELTER_LAYER_IDS = [
    "0",   # ממ"ד / מרחב מוגן (update if wrong)
    "1",   # מקלט ציבורי (update if wrong)
]

_HEADERS = {
    "Referer": "https://www.govmap.gov.il/",
    "User-Agent": "Mozilla/5.0 (compatible; SafePing/1.0; +https://github.com/safeping)",
    "Accept": "application/json",
}

_CONFIDENCE = 0.9
_PAGE_SIZE  = 1000


@retry(
    stop=stop_after_attempt(3),
    wait=wait_exponential(multiplier=1, min=2, max=10),
    retry=retry_if_exception_type(httpx.TransportError),
)
def _query_layer(layer_id: str, offset: int = 0) -> dict:
    url = f"{_BASE}/{layer_id}/query"
    params = {
        "where": "1=1",
        "outFields": "*",
        "returnGeometry": "true",
        "f": "json",
        "resultOffset": offset,
        "resultRecordCount": _PAGE_SIZE,
        "outSR": "4326",          # WGS84 lat/lng
    }
    with httpx.Client(timeout=30, headers=_HEADERS) as client:
        resp = client.get(url, params=params)
        resp.raise_for_status()
        return resp.json()


def _feature_to_shelter(feat: dict, layer_id: str) -> Optional[Shelter]:
    attrs = feat.get("attributes") or {}
    geom  = feat.get("geometry") or {}

    lat = geom.get("y") or attrs.get("Y") or attrs.get("lat")
    lng = geom.get("x") or attrs.get("X") or attrs.get("lon") or attrs.get("lng")

    # Skip records without coordinates
    if not lat or not lng:
        return None

    # Try common Hebrew field names for address/city/name
    address = (
        attrs.get("STREET_NAME") or attrs.get("ADDRESS") or
        attrs.get("כתובת") or attrs.get("רחוב") or attrs.get("כתובת_מלאה")
    )
    city = (
        attrs.get("CITY_NAME") or attrs.get("CITY") or
        attrs.get("שם_עיר") or attrs.get("עיר") or attrs.get("ישוב") or "לא ידוע"
    )
    name = (
        attrs.get("NAME") or attrs.get("SHELTER_NAME") or
        attrs.get("שם") or attrs.get("שם_מקלט")
    )
    capacity = extract_capacity(
        attrs.get("CAPACITY") or attrs.get("קיבולת")
    )
    accessible = parse_bool(
        attrs.get("ACCESSIBLE") or attrs.get("נגיש")
    )
    shelter_type = (
        attrs.get("SHELTER_TYPE") or attrs.get("סוג_מקלט") or
        attrs.get("TYPE") or ("ממ\"ד" if layer_id == "0" else "מקלט ציבורי")
    )
    ext_id = str(attrs.get("OBJECTID") or attrs.get("FID") or attrs.get("ObjectID") or "")

    return Shelter(
        external_id   = ext_id or None,
        source_type   = "govmap",
        source_name   = "govmap",
        source_url    = f"{_BASE}/{layer_id}",
        city          = normalize_city(city) or "לא ידוע",
        name          = name,
        address       = normalize_address(address),
        lat           = float(lat),
        lng           = float(lng),
        shelter_type  = shelter_type,
        capacity      = capacity,
        accessible    = accessible,
        confidence_score = _CONFIDENCE,
        raw_json      = attrs,
    )


def fetch_govmap() -> list[Shelter]:
    """Fetch all shelter records from Govmap ArcGIS layers."""
    results: list[Shelter] = []

    for layer_id in _SHELTER_LAYER_IDS:
        offset = 0
        while True:
            try:
                data = _query_layer(layer_id, offset)
            except Exception as e:
                log.warning("govmap layer %s offset %d failed: %s", layer_id, offset, e)
                break

            features = data.get("features") or []
            if not features:
                break

            for feat in features:
                shelter = _feature_to_shelter(feat, layer_id)
                if shelter:
                    results.append(shelter)

            # Check if more pages exist
            exceeded = data.get("exceededTransferLimit", False)
            if not exceeded or len(features) < _PAGE_SIZE:
                break
            offset += _PAGE_SIZE

        log.info("govmap layer %s: collected %d records so far", layer_id, len(results))

    log.info("govmap total: %d shelters", len(results))
    return results
