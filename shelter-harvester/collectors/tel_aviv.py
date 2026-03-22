"""
Tel Aviv municipal shelter collector.

Tel Aviv publishes shelter data via two routes:
  1. data.gov.il (CKAN API) — national open data portal
  2. gisn.tel-aviv.gov.il (ArcGIS REST) — city GIS server

We try both and merge results.

Confidence: 0.95 (city GIS, high-quality geometries)
"""

from __future__ import annotations
import logging
from typing import Optional

import httpx
from tenacity import retry, stop_after_attempt, wait_exponential, retry_if_exception_type

from core.models import Shelter
from core.normalize import normalize_address, normalize_city, extract_capacity, parse_bool

log = logging.getLogger(__name__)

_CONFIDENCE = 0.95
_CITY       = "תל אביב"

# ── Source 1: data.gov.il CKAN API ────────────────────────────────────────
# Dataset: "מרחבים מוגנים בתל-אביב-יפו"
# Resource IDs can be found at https://data.gov.il/dataset/migrashim
# The resource ID below is a known shelter-related dataset — verify at data.gov.il
_DATAGOV_API  = "https://data.gov.il/api/action/datastore_search"
_DATAGOV_RID  = "be5b13b1-e7d2-47bc-b7c3-df26a8cf41b4"   # update if dataset changes
_PAGE_SIZE    = 100

# ── Source 2: Tel Aviv ArcGIS ──────────────────────────────────────────────
# https://gisn.tel-aviv.gov.il/arcgis/rest/services/
# Layer for shelters — run discover_layers.py to find current layer ID
_TAVIA_GIS    = "https://gisn.tel-aviv.gov.il/arcgis/rest/services/WM_COM/MapServer"
_TAVIA_LAYER  = "14"   # "מרחבים מוגנים" — update if wrong

_HEADERS = {
    "User-Agent": "Mozilla/5.0 (compatible; SafePing/1.0)",
    "Accept": "application/json",
    "Referer": "https://www.tel-aviv.gov.il/",
}


@retry(stop=stop_after_attempt(3), wait=wait_exponential(min=2, max=10),
       retry=retry_if_exception_type(httpx.TransportError))
def _datagov_page(offset: int) -> dict:
    with httpx.Client(timeout=20, headers=_HEADERS) as c:
        r = c.get(_DATAGOV_API, params={
            "resource_id": _DATAGOV_RID,
            "limit": _PAGE_SIZE,
            "offset": offset,
        })
        r.raise_for_status()
        return r.json()


def _from_datagov_record(rec: dict) -> Optional[Shelter]:
    lat = rec.get("Y") or rec.get("lat") or rec.get("LAT")
    lng = rec.get("X") or rec.get("lon") or rec.get("LNG") or rec.get("lng")
    if not lat or not lng:
        return None

    address = rec.get("כתובת") or rec.get("STREET") or rec.get("address")
    name    = rec.get("שם") or rec.get("NAME") or rec.get("name")

    return Shelter(
        external_id      = str(rec.get("_id") or rec.get("ID") or ""),
        source_type      = "city_gis",
        source_name      = "tel_aviv",
        source_url       = f"https://data.gov.il/dataset/migrashim",
        city             = _CITY,
        name             = name,
        address          = normalize_address(address),
        lat              = float(lat),
        lng              = float(lng),
        shelter_type     = rec.get("סוג") or "מרחב מוגן",
        capacity         = extract_capacity(rec.get("קיבולת")),
        accessible       = parse_bool(rec.get("נגישות") or rec.get("accessible")),
        confidence_score = _CONFIDENCE,
        raw_json         = rec,
    )


def _fetch_datagov() -> list[Shelter]:
    results: list[Shelter] = []
    offset = 0
    while True:
        try:
            data = _datagov_page(offset)
        except Exception as e:
            log.warning("tel_aviv datagov offset %d: %s", offset, e)
            break
        records = (data.get("result") or {}).get("records") or []
        if not records:
            break
        for r in records:
            s = _from_datagov_record(r)
            if s:
                results.append(s)
        if len(records) < _PAGE_SIZE:
            break
        offset += _PAGE_SIZE
    return results


@retry(stop=stop_after_attempt(3), wait=wait_exponential(min=2, max=10),
       retry=retry_if_exception_type(httpx.TransportError))
def _arcgis_page(offset: int) -> dict:
    url = f"{_TAVIA_GIS}/{_TAVIA_LAYER}/query"
    with httpx.Client(timeout=20, headers=_HEADERS) as c:
        r = c.get(url, params={
            "where": "1=1", "outFields": "*", "returnGeometry": "true",
            "f": "json", "resultOffset": offset, "resultRecordCount": _PAGE_SIZE,
            "outSR": "4326",
        })
        r.raise_for_status()
        return r.json()


def _from_arcgis_feature(feat: dict) -> Optional[Shelter]:
    attrs = feat.get("attributes") or {}
    geom  = feat.get("geometry") or {}
    lat = geom.get("y") or attrs.get("Y")
    lng = geom.get("x") or attrs.get("X")
    if not lat or not lng:
        return None

    address = attrs.get("כתובת") or attrs.get("STREET_NAME") or attrs.get("ADDRESS")
    name    = attrs.get("שם") or attrs.get("NAME")

    return Shelter(
        external_id      = str(attrs.get("OBJECTID") or ""),
        source_type      = "city_gis",
        source_name      = "tel_aviv",
        source_url       = f"{_TAVIA_GIS}/{_TAVIA_LAYER}",
        city             = _CITY,
        name             = name,
        address          = normalize_address(address),
        lat              = float(lat),
        lng              = float(lng),
        shelter_type     = attrs.get("סוג") or "מרחב מוגן",
        capacity         = extract_capacity(attrs.get("קיבולת")),
        accessible       = parse_bool(attrs.get("נגיש")),
        confidence_score = _CONFIDENCE,
        raw_json         = attrs,
    )


def _fetch_arcgis() -> list[Shelter]:
    results: list[Shelter] = []
    offset = 0
    while True:
        try:
            data = _arcgis_page(offset)
        except Exception as e:
            log.warning("tel_aviv arcgis offset %d: %s", offset, e)
            break
        features = data.get("features") or []
        if not features:
            break
        for f in features:
            s = _from_arcgis_feature(f)
            if s:
                results.append(s)
        if not data.get("exceededTransferLimit") or len(features) < _PAGE_SIZE:
            break
        offset += _PAGE_SIZE
    return results


def fetch_tel_aviv() -> list[Shelter]:
    """Try data.gov.il first, fall back to city ArcGIS, merge both."""
    results: list[Shelter] = []

    dg = _fetch_datagov()
    log.info("tel_aviv datagov: %d records", len(dg))
    results.extend(dg)

    ag = _fetch_arcgis()
    log.info("tel_aviv arcgis: %d records", len(ag))
    results.extend(ag)

    log.info("tel_aviv total (pre-dedup): %d", len(results))
    return results
