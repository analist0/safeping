"""
Alert model for SafePing.
Stores incoming emergency alerts from external sources.
"""

from sqlalchemy import Column, Integer, String, DateTime, Boolean, Text, Float
from datetime import datetime
from ..database import Base


class Alert(Base):
    """
    Alert model for emergency alerts.
    
    Attributes:
        id: Primary key
        location: Location description of the alert
        latitude: Optional latitude coordinate
        longitude: Optional longitude coordinate
        title: Alert title/headline
        description: Detailed alert description
        severity: Alert severity level (low/medium/high/critical)
        active: Whether the alert is currently active
        source: Source of the alert (e.g., "red_alert_israel")
        external_id: External ID from the alert source
        timestamp: When the alert was received
        expires_at: When the alert expires
    """
    __tablename__ = "alerts"

    id = Column(Integer, primary_key=True, index=True)
    location = Column(String(200), nullable=False)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    title = Column(String(200), nullable=True)
    description = Column(Text, nullable=True)
    severity = Column(String(20), default="medium")  # low, medium, high, critical
    active = Column(Boolean, default=True, index=True)
    source = Column(String(50), default="manual")
    external_id = Column(String(100), nullable=True, index=True)
    timestamp = Column(DateTime, default=datetime.utcnow)
    expires_at = Column(DateTime, nullable=True)

    def __repr__(self):
        return f"<Alert(id={self.id}, location='{self.location}', active={self.active})>"
