"""
Check-in Events API for SafePing.
Handles planned group events — school trips, hikes, gatherings, etc.
Members voluntarily mark themselves present/absent/late.
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from datetime import datetime, timezone

from ..database import get_db
from ..models.user import User
from ..models.family import Family, FamilyMember
from ..models.checkin import CheckInEvent, CheckInResponse, CheckInStatus
from .schemas import (
    EventCreate, CheckInRequest,
    EventResponse, EventListResponse, CheckInResponseSchema,
)
from .dependencies import get_current_user
from ..services.notification_service import send_expo_push

router = APIRouter(prefix="/events", tags=["events"])


def _build_event_response(db: Session, event: CheckInEvent, family_member_count: int) -> EventResponse:
    """Build EventResponse including all check-in responses."""
    creator_name = None
    if event.creator:
        creator_name = event.creator.name

    responses = []
    for r in event.responses:
        user = db.query(User).filter(User.id == r.user_id).first()
        responses.append(CheckInResponseSchema(
            user_id=r.user_id,
            user_name=user.name if user else "Unknown",
            status=r.status.value,
            notes=r.notes,
            timestamp=r.timestamp,
        ))

    checked_in = sum(1 for r in event.responses if r.status == CheckInStatus.PRESENT)
    completion_percent = round(checked_in * 100 / family_member_count) if family_member_count > 0 else 0

    return EventResponse(
        id=event.id,
        family_id=event.family_id,
        title=event.title,
        description=event.description,
        starts_at=event.starts_at,
        ends_at=event.ends_at,
        active=event.active,
        created_at=event.created_at,
        created_by_name=creator_name,
        responses=responses,
        total_members=family_member_count,
        checked_in_count=checked_in,
        completion_percent=completion_percent,
    )


@router.post("/create", response_model=EventResponse)
async def create_event(
    event_data: EventCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Create a check-in event for the user's family (JWT required).
    The user must be a member of a family.
    """
    # Find the user's family (first active one)
    membership = db.query(FamilyMember).filter(FamilyMember.user_id == current_user.id).first()
    if not membership:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You must be in a family to create an event",
        )

    new_event = CheckInEvent(
        family_id=membership.family_id,
        created_by=current_user.id,
        title=event_data.title,
        description=event_data.description,
        starts_at=event_data.starts_at,
        ends_at=event_data.ends_at,
        active=True,
    )
    db.add(new_event)
    db.commit()
    db.refresh(new_event)

    # Notify all family members about the new event
    family = db.query(Family).filter(Family.id == membership.family_id).first()
    all_members = db.query(FamilyMember).filter(FamilyMember.family_id == membership.family_id).all()
    member_count = len(all_members)

    tokens = [
        m.user.device_token for m in all_members
        if m.user_id != current_user.id and m.user and m.user.device_token
    ]
    if tokens:
        await send_expo_push(
            tokens=tokens,
            title=f"📋 New Event: {new_event.title}",
            body=f"{current_user.name} created an event. Tap to check in.",
            data={"type": "new_event", "event_id": new_event.id},
        )

    return _build_event_response(db, new_event, member_count)


@router.get("/family/{family_id}", response_model=EventListResponse)
async def list_family_events(
    family_id: int,
    active_only: bool = True,
    db: Session = Depends(get_db),
):
    """List all check-in events for a family."""
    family = db.query(Family).filter(Family.id == family_id).first()
    if not family:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Family not found")

    query = db.query(CheckInEvent).filter(CheckInEvent.family_id == family_id)
    if active_only:
        query = query.filter(CheckInEvent.active == True)

    events = query.order_by(CheckInEvent.created_at.desc()).all()
    member_count = db.query(FamilyMember).filter(FamilyMember.family_id == family_id).count()

    return EventListResponse(
        events=[_build_event_response(db, e, member_count) for e in events],
        total=len(events),
    )


@router.get("/{event_id}", response_model=EventResponse)
async def get_event(event_id: int, db: Session = Depends(get_db)):
    """Get a single event with all check-in responses."""
    event = db.query(CheckInEvent).filter(CheckInEvent.id == event_id).first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    member_count = db.query(FamilyMember).filter(FamilyMember.family_id == event.family_id).count()
    return _build_event_response(db, event, member_count)


@router.post("/{event_id}/checkin", response_model=EventResponse)
async def checkin(
    event_id: int,
    checkin_data: CheckInRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Mark yourself as present/absent/late for an event (JWT required).
    Calling again updates your existing response.
    """
    event = db.query(CheckInEvent).filter(CheckInEvent.id == event_id).first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")
    if not event.active:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Event is no longer active")

    # Upsert: update existing response or create new
    existing = db.query(CheckInResponse).filter(
        CheckInResponse.event_id == event_id,
        CheckInResponse.user_id == current_user.id,
    ).first()

    status_enum = CheckInStatus(checkin_data.status.value)

    if existing:
        existing.status = status_enum
        existing.notes = checkin_data.notes
        existing.timestamp = datetime.now(timezone.utc)
    else:
        response = CheckInResponse(
            event_id=event_id,
            user_id=current_user.id,
            status=status_enum,
            notes=checkin_data.notes,
            timestamp=datetime.now(timezone.utc),
        )
        db.add(response)

    db.commit()

    member_count = db.query(FamilyMember).filter(FamilyMember.family_id == event.family_id).count()
    return _build_event_response(db, event, member_count)


@router.post("/{event_id}/close")
async def close_event(
    event_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Close/deactivate an event (creator or family admin only)."""
    event = db.query(CheckInEvent).filter(CheckInEvent.id == event_id).first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    if event.created_by != current_user.id:
        # Allow family admins too
        membership = db.query(FamilyMember).filter(
            FamilyMember.family_id == event.family_id,
            FamilyMember.user_id == current_user.id,
        ).first()
        from ..models.family import FamilyRole
        if not membership or membership.role != FamilyRole.ADMIN:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the creator or admin can close this event")

    event.active = False
    db.commit()
    return {"success": True, "message": "Event closed"}
