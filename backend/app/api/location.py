"""
Location ping endpoint for SafePing.
Broadcasts real-time GPS position to family channels WITHOUT creating a DB record.
Used by HEADING_TO_SHELTER members to share live movement with family.
JWT-protected.
"""

from fastapi import APIRouter, Depends, Body
from sqlalchemy.orm import Session
from typing import Optional
from datetime import datetime, timezone
from pydantic import BaseModel

from ..database import get_db
from ..models.user import User
from ..models.family import FamilyMember
from ..services.supabase_realtime import broadcast
from .dependencies import get_current_user

router = APIRouter(prefix="/location", tags=["location"])


class LocationPing(BaseModel):
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    location: Optional[str] = None


@router.post("/ping")
async def ping_location(
    data: LocationPing = Body(default=LocationPing()),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Broadcast current GPS position to all family channels.
    Does NOT write to DB — used for live movement tracking only.
    Clients listening on 'location_ping' events update member markers in real-time.
    """
    now = datetime.now(timezone.utc)

    # Find all families this user belongs to
    family_memberships = db.query(FamilyMember).filter(
        FamilyMember.user_id == current_user.id
    ).all()

    payload = {
        "user_id": current_user.id,
        "user_name": current_user.name,
        "latitude": data.latitude,
        "longitude": data.longitude,
        "location": data.location,
        "timestamp": now.isoformat(),
    }

    for fm in family_memberships:
        await broadcast(f"family-{fm.family_id}", "location_ping", payload)

    return {"success": True, "timestamp": now.isoformat()}
