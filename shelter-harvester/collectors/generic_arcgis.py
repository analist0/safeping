"""
Generic ArcGIS REST collector for any Israeli municipality.

Pass in the ArcGIS MapServer URL, layer ID, city name, and source name.
Used for cities that have a standard ArcGIS endpoint but no dedicated collector.

Example usage:
    from collectors.generic_arcgis import fetch_arcgis_city
    shelters = fetch_arcgis_city(
        base_url="https://gis.example-city.gov.il/arcgis/rest/services/Emergency/MapServer",
        layer_id="0",
        city="באר שבע",
        source_name="beer_sheva",
        confidence=0.8,
    )
"""

from __future__ import annotations
import logging
from typing import Optional

import httpx
from tenacity import retry, stop_after_attempt, wait_exponential, retry_if_exception_type

from core.models import Shelter
from core.normalize import normalize_address, normalize_city, extract_capacity, parse_bool

log = logging.getLogger(__name__)

_PAGE_SIZE = 1000
_HEADERS = {
    "User-Agent": "Mozilla/5.0 (compatible; SafePing/1.0)",
    "Accept": "application/json",
}


def _make_fetcher(base_url: str, layer_id: str, headers: dict):
    @retry(
        stop=stop_after_attempt(3),
        wait=wait_exponential(min=2, max=10),
        retry=retry_if_exception_type(httpx.TransportError),
    )
    def _fetch_page(offset: int) -> dict:
        url = f"{base_url}/{layer_id}/query"
        with httpx.Client(timeout=20, headers=headers) as c:
            r = c.get(url, params={
                "where": "1=1", "outFields": "*", "returnGeometry": "true",
                "f": "json", "resultOffset": offset, "resultRecordCount": _PAGE_SIZE,
                "outSR": "4326",
            })
            r.raise_for_status()
            return r.json()
    return _fetch_page


def _feature_to_shelter(feat: dict, city: str, source_name: str,
                         source_url: str, confidence: float) -> Optional[Shelter]:
    attrs = feat.get("attributes") or {}
    geom  = feat.get("geometry") or {}

    lat = geom.get("y") or attrs.get("Y") or attrs.get("lat")
    lng = geom.get("x") or attrs.get("X") or attrs.get("lon") or attrs.get("lng")
    if not lat or not lng:
        return None

    address = (
        attrs.get("כתובת") or attrs.get("ADDRESS") or attrs.get("STREET") or
        attrs.get("STREET_NAME") or attrs.get("כתובת_מלאה")
    )
    name = (
        attrs.get("שם") or attrs.get("NAME") or attrs.get("SHELTER_NAME") or
        attrs.get("שם_מקלט")
    )
    shelter_type = (
        attrs.get("סוג") or attrs.get("TYPE") or attrs.get("SHELTER_TYPE") or "מרחב מוגן"
    )

    return Shelter(
        external_id      = str(attrs.get("OBJECTID") or attrs.get("FID") or attrs.get("ObjectID") or ""),
        source_type      = "arcgis",
        source_name      = source_name,
        source_url       = source_url,
        city             = normalize_city(city) or city,
        name             = name,
        address          = normalize_address(address),
        lat              = float(lat),
        lng              = float(lng),
        shelter_type     = shelter_type,
        capacity         = extract_capacity(attrs.get("קיבולת") or attrs.get("CAPACITY")),
        accessible       = parse_bool(attrs.get("נגיש") or attrs.get("ACCESSIBLE")),
        confidence_score = confidence,
        raw_json         = attrs,
    )


def fetch_arcgis_city(
    base_url: str,
    layer_id: str,
    city: str,
    source_name: str,
    confidence: float = 0.8,
    referer: Optional[str] = None,
) -> list[Shelter]:
    """
    Fetch all shelters from a single ArcGIS MapServer layer.

    Args:
        base_url:    ArcGIS MapServer base URL (no trailing slash, no layer ID)
        layer_id:    Layer ID string, e.g. "0"
        city:        Hebrew city name, e.g. "באר שבע"
        source_name: Short identifier for source dedup, e.g. "beer_sheva"
        confidence:  Confidence score 0.0-1.0 (default 0.8)
        referer:     Optional Referer header to spoof (city website)
    """
    headers = dict(_HEADERS)
    if referer:
        headers["Referer"] = referer

    fetch_page = _make_fetcher(base_url, layer_id, headers)
    source_url = f"{base_url}/{layer_id}"
    results: list[Shelter] = []
    offset = 0

    while True:
        try:
            data = fetch_page(offset)
        except Exception as e:
            log.warning("%s arcgis offset %d: %s", source_name, offset, e)
            break

        features = data.get("features") or []
        if not features:
            break

        for feat in features:
            s = _feature_to_shelter(feat, city, source_name, source_url, confidence)
            if s:
                results.append(s)

        if not data.get("exceededTransferLimit") or len(features) < _PAGE_SIZE:
            break
        offset += _PAGE_SIZE

    log.info("%s arcgis: %d records", source_name, len(results))
    return results
