"""
Supabase storage layer for shelter records.
Uses service role key for upsert + stale marking.
"""

from __future__ import annotations
import os
import logging
from datetime import datetime, timezone, timedelta
from typing import Optional
from dotenv import load_dotenv

load_dotenv()

log = logging.getLogger(__name__)

try:
    from supabase import create_client, Client
    _supabase: Optional[Client] = create_client(
        os.environ["SUPABASE_URL"],
        os.environ["SUPABASE_SERVICE_ROLE_KEY"],
    )
except Exception as e:
    log.warning("Supabase client init failed: %s — storage calls will be no-ops", e)
    _supabase = None

from .models import Shelter


def _row(s: Shelter) -> dict:
    d = s.model_dump(exclude_none=False)
    # Supabase expects ISO strings for timestamptz, not None
    d.pop("first_seen_at", None)   # let DB default handle first insert
    d["last_seen_at"] = datetime.now(timezone.utc).isoformat()
    return d


def upsert_shelters(shelters: list[Shelter]) -> int:
    """
    Upsert records into the shelters table.
    Conflict resolution: on (source_name, external_id) — update all fields.
    Returns number of rows upserted.
    """
    if not shelters:
        return 0
    if _supabase is None:
        log.error("Supabase not configured — skipping upsert")
        return 0

    # Ensure all records have an external_id
    rows = [_row(s.ensure_external_id()) for s in shelters]

    try:
        _supabase.table("shelters").upsert(
            rows,
            on_conflict="source_name,external_id",
        ).execute()
        log.info("Upserted %d shelter records", len(rows))
        return len(rows)
    except Exception as e:
        log.error("Upsert failed: %s", e)
        return 0


def mark_stale(source_name: str, stale_after_days: int = 3) -> int:
    """
    Mark records from source_name as 'stale' if last_seen_at < now - stale_after_days.
    Returns count of marked rows.
    """
    if _supabase is None:
        return 0
    cutoff = (datetime.now(timezone.utc) - timedelta(days=stale_after_days)).isoformat()
    try:
        resp = (
            _supabase.table("shelters")
            .update({"status": "stale"})
            .eq("source_name", source_name)
            .lt("last_seen_at", cutoff)
            .neq("status", "stale")
            .execute()
        )
        count = len(resp.data) if resp.data else 0
        if count:
            log.info("Marked %d records stale for source=%s", count, source_name)
        return count
    except Exception as e:
        log.error("mark_stale failed: %s", e)
        return 0


def get_nearest(lat: float, lng: float, limit: int = 5) -> list[dict]:
    """
    Pure-SQL Haversine nearest-shelter query via Supabase RPC.
    Falls back to bounding-box approximation if RPC not available.
    """
    if _supabase is None:
        return []
    try:
        resp = _supabase.rpc(
            "nearest_shelters",
            {"_lat": lat, "_lng": lng, "_limit": limit},
        ).execute()
        return resp.data or []
    except Exception:
        # Fallback: bounding box ±0.05° (~5km) ordered by rough distance
        delta = 0.05
        try:
            resp = (
                _supabase.table("shelters")
                .select("*")
                .gte("lat", lat - delta)
                .lte("lat", lat + delta)
                .gte("lng", lng - delta)
                .lte("lng", lng + delta)
                .neq("status", "stale")
                .limit(limit * 3)   # over-fetch for client-side sort
                .execute()
            )
            rows = resp.data or []
            # Sort by approximate distance in Python
            rows.sort(key=lambda r: (r.get("lat", 0) - lat) ** 2 + (r.get("lng", 0) - lng) ** 2)
            return rows[:limit]
        except Exception as e2:
            log.error("get_nearest fallback failed: %s", e2)
            return []
