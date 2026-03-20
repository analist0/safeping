"""
Check-in Event models for SafePing.
Supports planned group events (school trips, hikes, etc.)
where members voluntarily mark their presence.
"""

import enum
from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text, Boolean, Enum as SQLEnum, UniqueConstraint
from sqlalchemy.orm import relationship
from ..database import Base


class CheckInStatus(enum.Enum):
    PRESENT = "PRESENT"       # I'm here / all good
    ABSENT = "ABSENT"         # Can't make it
    LATE = "LATE"             # Coming late


class CheckInEvent(Base):
    """
    A planned group event that family members check in to.
    e.g. school trip, day hike, family gathering.
    """
    __tablename__ = "checkin_events"

    id = Column(Integer, primary_key=True, index=True)
    family_id = Column(Integer, ForeignKey("families.id", ondelete="CASCADE"), nullable=False)
    created_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    title = Column(String(200), nullable=False)
    description = Column(Text, nullable=True)
    starts_at = Column(DateTime, nullable=True)
    ends_at = Column(DateTime, nullable=True)
    active = Column(Boolean, default=True, index=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    # Relationships
    family = relationship("Family")
    creator = relationship("User", foreign_keys=[created_by])
    responses = relationship("CheckInResponse", back_populates="event", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<CheckInEvent(id={self.id}, title='{self.title}', family_id={self.family_id})>"


class CheckInResponse(Base):
    """
    A member's response to a check-in event.
    One response per user per event (upserted on repeated check-in).
    """
    __tablename__ = "checkin_responses"
    __table_args__ = (UniqueConstraint("event_id", "user_id", name="uq_checkin_response_event_user"),)

    id = Column(Integer, primary_key=True, index=True)
    event_id = Column(Integer, ForeignKey("checkin_events.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    status = Column(SQLEnum(CheckInStatus), default=CheckInStatus.PRESENT)
    notes = Column(Text, nullable=True)
    timestamp = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    # Relationships
    event = relationship("CheckInEvent", back_populates="responses")
    user = relationship("User")

    def __repr__(self):
        return f"<CheckInResponse(event={self.event_id}, user={self.user_id}, status={self.status})>"
