"""
StatusLog model for SafePing.
Tracks user safety status changes over time.
"""

from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text, Float
from sqlalchemy.orm import relationship
from datetime import datetime
import enum
from ..database import Base


class UserStatus(enum.Enum):
    """
    Possible safety statuses for a user.
    """
    SAFE = "SAFE"  # User is safe
    NEED_HELP = "NEED_HELP"  # User needs assistance
    NO_RESPONSE = "NO_RESPONSE"  # User hasn't responded yet


class StatusLog(Base):
    """
    Status log model tracking user safety status changes.
    
    Attributes:
        id: Primary key
        user_id: Foreign key to users table
        status: Current safety status (SAFE/NEED_HELP/NO_RESPONSE)
        location: Optional location data (lat,lng format)
        latitude: Optional latitude coordinate
        longitude: Optional longitude coordinate
        notes: Optional additional notes from user
        timestamp: When the status was recorded
    """
    __tablename__ = "status_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    status = Column(String(20), nullable=False)  # Using string for easier querying
    location = Column(Text, nullable=True)  # "lat,lng" format
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    notes = Column(Text, nullable=True)
    timestamp = Column(DateTime, default=datetime.utcnow, index=True)

    # Relationships
    user = relationship("User", back_populates="status_logs")

    def __repr__(self):
        return f"<StatusLog(id={self.id}, user_id={self.user_id}, status='{self.status}')>"
