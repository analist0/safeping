"""
Pydantic data model for a single shelter record.
All collectors return List[Shelter].
"""

from __future__ import annotations
from pydantic import BaseModel, Field
from typing import Optional, Any
import hashlib


class Shelter(BaseModel):
    # Source provenance
    external_id: Optional[str] = None        # source's own ID; None for HTML-scraped rows
    source_type: str                          # 'govmap' | 'city_gis' | 'arcgis' | 'html_page'
    source_name: str                          # 'govmap' | 'tel_aviv' | 'haifa' | ...
    source_url: Optional[str] = None

    # Location
    city: str
    name: Optional[str] = None
    address: Optional[str] = None
    lat: Optional[float] = None
    lng: Optional[float] = None

    # Attributes
    shelter_type: Optional[str] = None       # "ממ\"ד" | "מקלט ציבורי" | "מרחב מוגן"
    capacity: Optional[int] = None
    accessible: Optional[bool] = None
    status: Optional[str] = "unknown"        # 'open' | 'closed' | 'unknown'

    # Quality
    confidence_score: float = Field(default=0.5, ge=0.0, le=1.0)
    raw_json: Optional[dict[str, Any]] = None

    def ensure_external_id(self) -> "Shelter":
        """
        If external_id is None (HTML-scraped), derive a stable one from
        source_name + city + address (or lat/lng) so upsert works correctly.
        """
        if self.external_id:
            return self
        key = f"{self.source_name}|{self.city}|{self.address or ''}|{self.lat or ''}|{self.lng or ''}"
        self.external_id = hashlib.md5(key.encode()).hexdigest()[:16]
        return self

    class Config:
        populate_by_name = True
