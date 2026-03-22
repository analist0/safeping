"""
Deduplication for shelter records.

Strategy (two-pass):
  1. Exact key: (city, normalized_address) — O(n) hash map
  2. Geo proximity: within 50m + rapidfuzz name similarity > 80 — O(n²) fallback
     applied only to records that didn't match in pass 1.

When merging two records, the one with higher confidence_score wins;
the winner absorbs missing fields from the loser.
"""

from __future__ import annotations
import math
from typing import Optional
from .models import Shelter
from .normalize import normalize_address, normalize_city

try:
    from rapidfuzz import fuzz
    _HAS_RAPIDFUZZ = True
except ImportError:
    _HAS_RAPIDFUZZ = False


_GEO_THRESHOLD_KM = 0.05   # 50 metres
_NAME_THRESHOLD    = 80     # rapidfuzz ratio 0–100


def _haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    R = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlng = math.radians(lng2 - lng1)
    a = math.sin(dlat / 2) ** 2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlng / 2) ** 2
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def _address_key(s: Shelter) -> Optional[str]:
    city = normalize_city(s.city)
    addr = normalize_address(s.address)
    if city and addr:
        return f"{city}|{addr}"
    return None


def _merge(winner: Shelter, loser: Shelter) -> Shelter:
    """Fill None fields in winner from loser."""
    for field in winner.model_fields:
        if getattr(winner, field) is None and getattr(loser, field) is not None:
            object.__setattr__(winner, field, getattr(loser, field))
    return winner


def _pick_winner(a: Shelter, b: Shelter) -> tuple[Shelter, Shelter]:
    """Return (winner, loser) by confidence score."""
    if a.confidence_score >= b.confidence_score:
        return a, b
    return b, a


def deduplicate(shelters: list[Shelter]) -> list[Shelter]:
    """
    Return a deduplicated list.  Does not mutate the input list.
    """
    records = [s.model_copy(deep=True).ensure_external_id() for s in shelters]

    # ── Pass 1: exact address key ──────────────────────────────────────────
    seen: dict[str, Shelter] = {}
    no_key: list[Shelter] = []

    for s in records:
        key = _address_key(s)
        if key is None:
            no_key.append(s)
            continue
        if key in seen:
            winner, loser = _pick_winner(seen[key], s)
            seen[key] = _merge(winner, loser)
        else:
            seen[key] = s

    result = list(seen.values())

    # ── Pass 2: geo + name proximity for keyless records ──────────────────
    if not _HAS_RAPIDFUZZ:
        result.extend(no_key)
        return result

    for candidate in no_key:
        if candidate.lat is None or candidate.lng is None:
            result.append(candidate)
            continue

        merged = False
        for existing in result:
            if existing.lat is None or existing.lng is None:
                continue
            dist = _haversine_km(candidate.lat, candidate.lng, existing.lat, existing.lng)
            if dist > _GEO_THRESHOLD_KM:
                continue
            # Close enough — check name similarity
            name_a = candidate.name or ""
            name_b = existing.name or ""
            if name_a and name_b:
                score = fuzz.ratio(name_a, name_b)
                if score < _NAME_THRESHOLD:
                    continue
            # Merge
            winner, loser = _pick_winner(existing, candidate)
            idx = result.index(existing)
            result[idx] = _merge(winner, loser)
            merged = True
            break

        if not merged:
            result.append(candidate)

    return result
