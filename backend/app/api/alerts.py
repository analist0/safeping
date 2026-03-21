"""
Alert API endpoints for SafePing.
Handles incoming alerts and alert management.
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime, timezone, timedelta

from ..database import get_db
from ..models.alert import Alert
from ..models.family import Family, FamilyMember
from ..models.user import User
from ..services.notification_service import NotificationService
from ..services.alert_service import AlertService
from .schemas import (
    AlertCreate, AlertResponse, AlertReceiveResponse, AlertListResponse
)

router = APIRouter(prefix="/alerts", tags=["alerts"])


@router.post("/incoming", response_model=AlertReceiveResponse)
async def receive_alert(
    alert_data: AlertCreate,
    db: Session = Depends(get_db)
):
    """
    Receive an incoming alert from external alert provider.
    
    When an alert is received, it triggers emergency pings to all
    family members in the system.
    
    Args:
        alert_data: Alert data from external provider
        db: Database session
        
    Returns:
        AlertReceiveResponse: Alert info and notification count
        
    Example:
        POST /alerts/incoming
        {
            "location": "Tel Aviv",
            "title": "Rocket Alert",
            "severity": "high"
        }
    """
    # Create alert record
    new_alert = Alert(
        location=alert_data.location,
        latitude=alert_data.latitude,
        longitude=alert_data.longitude,
        title=alert_data.title or "Emergency Alert",
        description=alert_data.description,
        severity=alert_data.severity or "medium",
        source=alert_data.source or "external",
        external_id=alert_data.external_id,
        timestamp=datetime.now(timezone.utc)
    )
    
    # Set expiry based on severity
    if alert_data.severity == "critical":
        new_alert.expires_at = datetime.now(timezone.utc) + timedelta(minutes=10)
    elif alert_data.severity == "high":
        new_alert.expires_at = datetime.now(timezone.utc) + timedelta(minutes=15)
    else:
        new_alert.expires_at = datetime.now(timezone.utc) + timedelta(minutes=30)
    
    db.add(new_alert)
    db.commit()
    db.refresh(new_alert)

    # Send emergency pings to all family members
    notification_service = NotificationService()
    notifications_sent = 0
    
    if notification_service.is_configured():
        # Get all users who are in families
        all_family_members = db.query(FamilyMember).all()
        user_ids = set(fm.user_id for fm in all_family_members)
        
        # Collect device tokens
        device_tokens = []
        for user_id in user_ids:
            user = db.query(User).filter(User.id == user_id).first()
            if user and user.device_token:
                device_tokens.append(user.device_token)
        
        if device_tokens:
            # Group by family for personalized messages
            families = db.query(Family).all()
            for family in families:
                family_tokens = []
                for fm in family.members:
                    user = db.query(User).filter(User.id == fm.user_id).first()
                    if user and user.device_token:
                        family_tokens.append(user.device_token)
                
                if family_tokens:
                    result = await notification_service.send_emergency_ping(
                        device_tokens=family_tokens,
                        family_name=family.family_name
                    )
                    if result.get("success"):
                        notifications_sent += result.get("sent_count", 0)

    return AlertReceiveResponse(
        success=True,
        alert=AlertResponse(
            id=new_alert.id,
            location=new_alert.location,
            latitude=new_alert.latitude,
            longitude=new_alert.longitude,
            title=new_alert.title,
            description=new_alert.description,
            severity=new_alert.severity,
            active=new_alert.active,
            source=new_alert.source,
            timestamp=new_alert.timestamp,
            expires_at=new_alert.expires_at
        ),
        notifications_sent=notifications_sent,
        message=f"Alert received and {notifications_sent} notifications sent"
    )


@router.get("", response_model=AlertListResponse)
async def get_alerts(
    active_only: bool = True,
    limit: int = 50,
    db: Session = Depends(get_db)
):
    """
    Get list of alerts.
    
    Args:
        active_only: If True, only return active alerts
        limit: Maximum number of alerts to return
        db: Database session
        
    Returns:
        AlertListResponse: List of alerts
    """
    query = db.query(Alert)
    
    if active_only:
        query = query.filter(Alert.active == True)
    
    alerts = query.order_by(Alert.timestamp.desc()).limit(limit).all()
    
    active_count = db.query(Alert).filter(Alert.active == True).count()
    
    return AlertListResponse(
        alerts=[
            AlertResponse(
                id=a.id,
                location=a.location,
                latitude=a.latitude,
                longitude=a.longitude,
                title=a.title,
                description=a.description,
                severity=a.severity,
                active=a.active,
                source=a.source,
                timestamp=a.timestamp,
                expires_at=a.expires_at
            )
            for a in alerts
        ],
        total=len(alerts),
        active_count=active_count
    )


@router.get("/areas")
async def get_active_alert_areas_v2(db: Session = Depends(get_db)):
    """Alias so /areas resolves before /{alert_id}."""
    active_alerts = db.query(Alert).filter(Alert.active == True).all()
    areas: set = set()
    for alert in active_alerts:
        if alert.location:
            for city in alert.location.split(","):
                s = city.strip()
                if s:
                    areas.add(s)
    sorted_areas = sorted(areas)
    return {"areas": sorted_areas, "count": len(sorted_areas), "has_alerts": len(sorted_areas) > 0}


@router.get("/{alert_id}", response_model=AlertResponse)
async def get_alert(alert_id: int, db: Session = Depends(get_db)):
    """
    Get specific alert by ID.
    
    Args:
        alert_id: Alert ID
        db: Database session
        
    Returns:
        AlertResponse: Alert details
        
    Raises:
        HTTPException: If alert not found
    """
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Alert not found"
        )
    
    return AlertResponse(
        id=alert.id,
        location=alert.location,
        latitude=alert.latitude,
        longitude=alert.longitude,
        title=alert.title,
        description=alert.description,
        severity=alert.severity,
        active=alert.active,
        source=alert.source,
        timestamp=alert.timestamp,
        expires_at=alert.expires_at
    )


@router.post("/{alert_id}/deactivate")
async def deactivate_alert(alert_id: int, db: Session = Depends(get_db)):
    """
    Deactivate an alert (mark as resolved).
    
    Args:
        alert_id: Alert ID
        db: Database session
        
    Returns:
        dict: Success message
        
    Raises:
        HTTPException: If alert not found
    """
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Alert not found"
        )
    
    alert.active = False
    db.commit()
    
    return {"success": True, "message": "Alert deactivated"}


@router.get("/areas")
async def get_active_alert_areas(db: Session = Depends(get_db)):
    """
    Return list of all currently alerted areas/cities.

    Parses the comma-separated location field from active alerts
    and returns a deduplicated set of city names.

    Returns:
        dict: areas list, count, and has_alerts boolean
    """
    active_alerts = db.query(Alert).filter(Alert.active == True).all()
    areas = set()
    for alert in active_alerts:
        if alert.location:
            for city in alert.location.split(","):
                stripped = city.strip()
                if stripped:
                    areas.add(stripped)
    sorted_areas = sorted(areas)
    return {
        "areas": sorted_areas,
        "count": len(sorted_areas),
        "has_alerts": len(sorted_areas) > 0,
    }


@router.get("/active/count")
async def get_active_alert_count(db: Session = Depends(get_db)):
    """
    Get count of currently active alerts.
    
    Args:
        db: Database session
        
    Returns:
        dict: Count of active alerts
    """
    count = db.query(Alert).filter(Alert.active == True).count()
    return {"active_alerts": count}
