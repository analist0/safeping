"""
Haifa municipal shelter collector.

Sources tried in order:
  1. Haifa ArcGIS REST server (gis.haifa.muni.il)
  2. Haifa open data portal HTML page (fallback scraper)

Confidence: 0.8 (city source, slightly lower because HTML scraping is fragile)
"""

from __future__ import annotations
import logging
import re
from typing import Optional

import httpx
from bs4 import BeautifulSoup
from tenacity import retry, stop_after_attempt, wait_exponential, retry_if_exception_type

from core.models import Shelter
from core.normalize import normalize_address, normalize_city, extract_capacity, parse_bool

log = logging.getLogger(__name__)

_CONFIDENCE = 0.8
_CITY       = "חיפה"

# ── Source 1: Haifa ArcGIS REST ────────────────────────────────────────────
# Run scripts/discover_layers.py to verify layer IDs
_HAIFA_GIS   = "https://gis.haifa.muni.il/arcgis/rest/services"
_SHELTER_SVC = f"{_HAIFA_GIS}/Haifa_Emergency/MapServer"
_SHELTER_LYR = "0"   # update if wrong

# ── Source 2: Haifa HTML shelter page ─────────────────────────────────────
_HAIFA_HTML  = "https://www.haifa.muni.il/operation/security-and-emergency/safe-place/"

_HEADERS = {
    "User-Agent": "Mozilla/5.0 (compatible; SafePing/1.0)",
    "Accept": "application/json, text/html",
    "Referer": "https://www.haifa.muni.il/",
}
_PAGE_SIZE = 1000


@retry(stop=stop_after_attempt(3), wait=wait_exponential(min=2, max=10),
       retry=retry_if_exception_type(httpx.TransportError))
def _arcgis_page(offset: int) -> dict:
    url = f"{_SHELTER_SVC}/{_SHELTER_LYR}/query"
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

    address = (
        attrs.get("כתובת") or attrs.get("ADDRESS") or attrs.get("STREET") or
        attrs.get("STREET_NAME")
    )
    name = attrs.get("שם") or attrs.get("NAME") or attrs.get("SHELTER_NAME")

    return Shelter(
        external_id      = str(attrs.get("OBJECTID") or attrs.get("FID") or ""),
        source_type      = "arcgis",
        source_name      = "haifa",
        source_url       = f"{_SHELTER_SVC}/{_SHELTER_LYR}",
        city             = _CITY,
        name             = name,
        address          = normalize_address(address),
        lat              = float(lat),
        lng              = float(lng),
        shelter_type     = attrs.get("סוג") or attrs.get("TYPE") or "מרחב מוגן",
        capacity         = extract_capacity(attrs.get("קיבולת") or attrs.get("CAPACITY")),
        accessible       = parse_bool(attrs.get("נגיש") or attrs.get("ACCESSIBLE")),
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
            log.warning("haifa arcgis offset %d: %s", offset, e)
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


def _fetch_html() -> list[Shelter]:
    """
    Scrape Haifa municipal shelter page.
    Looks for a table or list of addresses; fragile but useful as fallback.
    """
    results: list[Shelter] = []
    try:
        with httpx.Client(timeout=15, headers=_HEADERS) as c:
            r = c.get(_HAIFA_HTML, follow_redirects=True)
            r.raise_for_status()
        soup = BeautifulSoup(r.text, "html.parser")

        # Look for table rows with address-like content
        for row in soup.find_all("tr"):
            cells = [td.get_text(strip=True) for td in row.find_all(["td", "th"])]
            if not cells:
                continue
            # Try to find a cell that looks like a Hebrew address
            address = next(
                (c for c in cells if re.search(r"[\u05d0-\u05ea].*\d", c)), None
            )
            if not address:
                continue
            results.append(Shelter(
                source_type      = "html_page",
                source_name      = "haifa",
                source_url       = _HAIFA_HTML,
                city             = _CITY,
                address          = normalize_address(address),
                shelter_type     = "מרחב מוגן",
                confidence_score = 0.7,    # HTML-scraped: lower confidence
                raw_json         = {"cells": cells},
            ))
    except Exception as e:
        log.warning("haifa HTML scrape failed: %s", e)
    return results


def fetch_haifa() -> list[Shelter]:
    """Try ArcGIS first, fall back to HTML scraper."""
    results = _fetch_arcgis()
    log.info("haifa arcgis: %d records", len(results))

    if not results:
        log.info("haifa arcgis returned 0 — falling back to HTML scraper")
        results = _fetch_html()
        log.info("haifa html: %d records", len(results))

    return results
