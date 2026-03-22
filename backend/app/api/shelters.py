"""
Shelters endpoint for SafePing.
Returns nearest public shelters from Supabase.
No auth required — public data.
"""

import logging
from fastapi import APIRouter, Query, HTTPException

log = logging.getLogger(__name__)

router = APIRouter(prefix="/shelters", tags=["shelters"])

# Lazy Supabase client — initialized once on first request
_supabase = None


def _get_supabase():
    global _supabase
    if _supabase is None:
        from ..config import settings
        url = settings.SUPABASE_URL
        key = settings.SUPABASE_SERVICE_KEY
        if not url or not key:
            return None
        try:
            from supabase import create_client
            _supabase = create_client(url, key)
        except Exception as e:
            log.warning("Supabase init failed: %s", e)
    return _supabase


@router.get("/nearest")
async def get_nearest_shelters(
    lat: float = Query(..., description="Latitude"),
    lng: float = Query(..., description="Longitude"),
    limit: int = Query(5, ge=1, le=50, description="Max results"),
):
    """
    Return the N nearest public shelters to the given coordinates.
    Tries Supabase RPC 'nearest_shelters' first, falls back to bounding-box query.
    Returns empty list if Supabase is not configured.
    """
    sb = _get_supabase()
    if sb is None:
        return {"shelters": [], "total": 0, "message": "Shelter data not configured"}

    # Try RPC first (requires nearest_shelters function in Supabase)
    try:
        resp = sb.rpc("nearest_shelters", {"_lat": lat, "_lng": lng, "_limit": limit}).execute()
        shelters = resp.data or []
        return {"shelters": shelters, "total": len(shelters)}
    except Exception:
        pass  # fall through to bounding box

    # Fallback: bounding box ±0.05° (~5km), sort by distance in Python
    delta = 0.05
    try:
        resp = (
            sb.table("shelters")
            .select("id,city,name,address,lat,lng,shelter_type,capacity,accessible,status,confidence_score")
            .gte("lat", lat - delta)
            .lte("lat", lat + delta)
            .gte("lng", lng - delta)
            .lte("lng", lng + delta)
            .neq("status", "stale")
            .limit(limit)
            .execute()
        )
        rows = resp.data or []
        rows.sort(key=lambda r: (r.get("lat", 0) - lat) ** 2 + (r.get("lng", 0) - lng) ** 2)
        return {"shelters": rows, "total": len(rows)}
    except Exception as e:
        log.error("get_nearest_shelters fallback failed: %s", e)
        raise HTTPException(status_code=503, detail="Shelter lookup temporarily unavailable")
