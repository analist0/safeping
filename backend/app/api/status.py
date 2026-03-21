"""
Status API endpoints for SafePing.
Handles user safety status updates and family status dashboard.
JWT-protected: user identity comes from token, not request body.
"""

from fastapi import APIRouter, Depends, HTTPException, status, Body
from sqlalchemy.orm import Session
from typing import Optional
from datetime import datetime, timezone
from sqlalchemy import desc, func

from ..database import get_db
from ..models.user import User
from ..models.family import Family, FamilyMember
from ..models.status_log import StatusLog, UserStatus
from ..services.notification_service import NotificationService
from ..services.supabase_realtime import broadcast
from .schemas import (
    StatusUpdate, StatusLogResponse, StatusUpdateResponse,
    FamilyStatusResponse, FamilyMemberResponse, PanicRequest, PanicResponse
)
from .dependencies import get_current_user

router = APIRouter(prefix="/status", tags=["status"])


@router.post("/update", response_model=StatusUpdateResponse)
async def update_status(
    status_data: StatusUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Update safety status (JWT required).
    User identity is taken from the JWT token.
    """
    new_status = StatusLog(
        user_id=current_user.id,
        status=status_data.status.value,
        location=status_data.location,
        latitude=status_data.latitude,
        longitude=status_data.longitude,
        notes=status_data.notes,
        timestamp=datetime.now(timezone.utc),
    )
    db.add(new_status)
    db.commit()
    db.refresh(new_status)

    # Broadcast to all family channels so the dashboard updates instantly
    family_memberships = db.query(FamilyMember).filter(
        FamilyMember.user_id == current_user.id
    ).all()
    for fm in family_memberships:
        await broadcast(f"family-{fm.family_id}", "status_update", {
            "user_id": current_user.id,
            "user_name": current_user.name,
            "status": new_status.status,
            "location": new_status.location,
            "latitude": new_status.latitude,
            "longitude": new_status.longitude,
            "timestamp": new_status.timestamp.isoformat(),
        })

    return StatusUpdateResponse(
        success=True,
        status_log=StatusLogResponse(
            id=new_status.id,
            user_id=new_status.user_id,
            status=new_status.status,
            location=new_status.location,
            latitude=new_status.latitude,
            longitude=new_status.longitude,
            notes=new_status.notes,
            timestamp=new_status.timestamp,
        ),
        message="Status updated successfully",
    )


@router.get("/family/{family_id}", response_model=FamilyStatusResponse)
async def get_family_status(family_id: int, db: Session = Depends(get_db)):
    """
    Get current safety status of all family members (no auth required for dashboard reads).
    """
    family = db.query(Family).filter(Family.id == family_id).first()
    if not family:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Family not found")

    member_ids = [fm.user_id for fm in family.members]

    # Single query for latest status per member (avoids N+1)
    latest_sub = (
        db.query(StatusLog.user_id, func.max(StatusLog.timestamp).label("latest"))
        .filter(StatusLog.user_id.in_(member_ids))
        .group_by(StatusLog.user_id)
        .subquery()
    )
    latest_logs = (
        db.query(StatusLog)
        .join(latest_sub, (StatusLog.user_id == latest_sub.c.user_id)
              & (StatusLog.timestamp == latest_sub.c.latest))
        .all()
    )
    status_by_user = {log.user_id: log for log in latest_logs}

    members = []
    for fm in family.members:
        log = status_by_user.get(fm.user_id)
        members.append(FamilyMemberResponse(
            id=fm.id,
            user_id=fm.user_id,
            user_name=fm.user.name,
            role=fm.role.value,
            joined_at=fm.joined_at,
            current_status=log.status if log else UserStatus.NO_RESPONSE.value,
            status_timestamp=log.timestamp if log else None,
            location=log.location if log else None,
            latitude=log.latitude if log else None,
            longitude=log.longitude if log else None,
        ))

    last_updated = max((log.timestamp for log in latest_logs), default=datetime.now(timezone.utc))

    return FamilyStatusResponse(
        family_id=family.id,
        family_name=family.family_name,
        members=members,
        last_updated=last_updated,
    )


@router.post("/panic", response_model=PanicResponse)
async def trigger_panic(
    panic_data: PanicRequest = Body(default=PanicRequest()),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Trigger panic button (JWT required).
    Creates NEED_HELP status and notifies all family members.
    """
    # Server-side cooldown: block repeated panic within 60 seconds
    last_panic = (
        db.query(StatusLog)
        .filter(StatusLog.user_id == current_user.id, StatusLog.status == "PANIC")
        .order_by(desc(StatusLog.timestamp))
        .first()
    )
    if last_panic:
        elapsed = (datetime.now(timezone.utc) - last_panic.timestamp.replace(tzinfo=timezone.utc)).total_seconds()
        if elapsed < 60:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Panic cooldown active. Wait {int(60 - elapsed)}s.",
            )

    panic_status = StatusLog(
        user_id=current_user.id,
        status="PANIC",
        location=panic_data.location,
        latitude=panic_data.latitude,
        longitude=panic_data.longitude,
        notes=panic_data.notes or "PANIC BUTTON TRIGGERED",
        timestamp=datetime.now(timezone.utc),
    )
    db.add(panic_status)

    # Collect all family members to notify
    family_members = db.query(FamilyMember).filter(
        FamilyMember.user_id == current_user.id
    ).all()

    notified_user_ids: set = set()
    for fm in family_members:
        others = db.query(FamilyMember).filter(
            FamilyMember.family_id == fm.family_id,
            FamilyMember.user_id != current_user.id,
        ).all()
        for other in others:
            notified_user_ids.add(other.user_id)

    # Send notifications via Expo Push
    notification_service = NotificationService()
    notifications_sent = 0

    device_tokens = []
    for uid in notified_user_ids:
        member_user = db.query(User).filter(User.id == uid).first()
        if member_user and member_user.device_token:
            device_tokens.append(member_user.device_token)

    if device_tokens:
        location_str = panic_data.location or (
            f"Lat: {panic_data.latitude}, Lng: {panic_data.longitude}"
            if panic_data.latitude else None
        )
        result = await notification_service.send_panic_alert(
            device_tokens=device_tokens,
            user_name=current_user.name,
            location=location_str,
        )
        if result.get("success"):
            notifications_sent = result.get("sent_count", 0)

    db.commit()

    # Broadcast PANIC to all family channels
    for fm in family_members:
        await broadcast(f"family-{fm.family_id}", "status_update", {
            "user_id": current_user.id,
            "user_name": current_user.name,
            "status": "PANIC",
            "location": panic_data.location,
            "latitude": panic_data.latitude,
            "longitude": panic_data.longitude,
            "timestamp": panic_status.timestamp.isoformat(),
        })

    return PanicResponse(
        success=True,
        message="Panic alert sent to family members",
        notifications_sent=notifications_sent,
        family_notified=list(notified_user_ids),
    )


@router.get("/user/{user_id}/history")
async def get_status_history(
    user_id: int,
    limit: int = 10,
    db: Session = Depends(get_db),
):
    """Get status history for a user."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    logs = (
        db.query(StatusLog)
        .filter(StatusLog.user_id == user_id)
        .order_by(desc(StatusLog.timestamp))
        .limit(limit)
        .all()
    )

    return {
        "user_id": user_id,
        "history": [
            {
                "id": log.id,
                "status": log.status,
                "location": log.location,
                "latitude": log.latitude,
                "longitude": log.longitude,
                "notes": log.notes,
                "timestamp": log.timestamp,
            }
            for log in logs
        ],
    }
