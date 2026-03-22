#!/usr/bin/env python3
"""
ArcGIS layer discovery helper.

Prints all layers in a MapServer and marks those that look like shelter layers
based on common Hebrew/English keywords.

Usage:
    python scripts/discover_layers.py https://gis.haifa.muni.il/arcgis/rest/services/Haifa_Emergency/MapServer
    python scripts/discover_layers.py https://gisn.tel-aviv.gov.il/arcgis/rest/services/WM_COM/MapServer
    python scripts/discover_layers.py https://ags.govmap.gov.il/GovmapAppServer/rest/services/GovmapVectorLayers/MapServer
"""

import sys
import httpx

_SHELTER_KEYWORDS = {
    "מקלט", "מרחב", "מוגן", "ממ\"ד", "ממד", "shelter", "protected", "bomb", "safe",
    "emergency", "מוגן", "מקלטים",
}

_HEADERS = {
    "User-Agent": "Mozilla/5.0 (compatible; SafePing/1.0)",
    "Accept": "application/json",
}


def _is_shelter_layer(name: str) -> bool:
    name_lower = name.lower()
    return any(kw.lower() in name_lower for kw in _SHELTER_KEYWORDS)


def discover(url: str) -> None:
    url = url.rstrip("/")
    print(f"\nFetching layer list from: {url}?f=json\n")
    try:
        with httpx.Client(timeout=20, headers=_HEADERS) as c:
            r = c.get(f"{url}?f=json")
            r.raise_for_status()
            data = r.json()
    except Exception as e:
        print(f"ERROR: {e}")
        sys.exit(1)

    layers = data.get("layers") or data.get("tables") or []
    if not layers:
        print("No layers found — check URL or service type.")
        return

    print(f"{'ID':<6}  {'Type':<20}  {'Name'}")
    print("-" * 70)
    for layer in layers:
        lid  = layer.get("id", "?")
        name = layer.get("name", "")
        ltype = layer.get("type", "")
        marker = " ◀ SHELTER?" if _is_shelter_layer(name) else ""
        print(f"{str(lid):<6}  {ltype:<20}  {name}{marker}")

    shelter_layers = [l for l in layers if _is_shelter_layer(l.get("name", ""))]
    if shelter_layers:
        print(f"\nLikely shelter layers:")
        for l in shelter_layers:
            print(f"  Layer ID {l['id']}: {l['name']}")
    else:
        print("\nNo obvious shelter layers found — inspect manually.")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)
    discover(sys.argv[1])
