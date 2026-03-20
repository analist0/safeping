"""
User model for SafePing.
Represents a registered user in the system.
"""

from sqlalchemy import Column, Integer, String, Text, DateTime
from sqlalchemy.orm import relationship
from datetime import datetime
from ..database import Base


class User(Base):
    """
    User model storing information about registered users.

    Attributes:
        id: Primary key
        name: User's display name
        phone: User's phone number (unique identifier)
        device_token: FCM device token for push notifications
        avatar_url: Base64 data URL for user's profile picture
        created_at: Timestamp of user registration
    """
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    phone = Column(String(20), unique=True, index=True, nullable=False)
    device_token = Column(String(500), nullable=True)  # FCM token
    avatar_url = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    family_members = relationship("FamilyMember", back_populates="user", cascade="all, delete-orphan")
    status_logs = relationship("StatusLog", back_populates="user", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<User(id={self.id}, name='{self.name}', phone='{self.phone}')>"
