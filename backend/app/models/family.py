"""
Family and FamilyMember models for SafePing.
Manages family groups and their members.
"""

from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Enum as SQLEnum
from sqlalchemy.orm import relationship
from datetime import datetime
import enum
import secrets
import string
from ..database import Base


def _generate_invite_code() -> str:
    """Generate a random 6-character alphanumeric invite code."""
    alphabet = string.ascii_uppercase + string.digits
    return ''.join(secrets.choice(alphabet) for _ in range(6))


class FamilyRole(enum.Enum):
    """
    Roles within a family group.
    """
    ADMIN = "admin"  # Can manage family members
    MEMBER = "member"  # Regular family member


class Family(Base):
    """
    Family group model.
    
    Attributes:
        id: Primary key
        family_name: Display name for the family group
        created_at: Timestamp of family creation
    """
    __tablename__ = "families"

    id = Column(Integer, primary_key=True, index=True)
    family_name = Column(String(100), nullable=False)
    invite_code = Column(String(10), unique=True, nullable=True, index=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    members = relationship("FamilyMember", back_populates="family", cascade="all, delete-orphan")

    def ensure_invite_code(self, db):
        """Generate and save invite_code if missing."""
        if not self.invite_code:
            self.invite_code = _generate_invite_code()
            db.commit()

    def __repr__(self):
        return f"<Family(id={self.id}, name='{self.family_name}')>"


class FamilyMember(Base):
    """
    Association table linking users to families with roles.
    
    Attributes:
        id: Primary key
        user_id: Foreign key to users table
        family_id: Foreign key to families table
        role: User's role in the family (admin/member)
        joined_at: Timestamp when user joined the family
    """
    __tablename__ = "family_members"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    family_id = Column(Integer, ForeignKey("families.id", ondelete="CASCADE"), nullable=False)
    role = Column(SQLEnum(FamilyRole), default=FamilyRole.MEMBER)
    joined_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    user = relationship("User", back_populates="family_members")
    family = relationship("Family", back_populates="members")

    def __repr__(self):
        return f"<FamilyMember(user_id={self.user_id}, family_id={self.family_id}, role='{self.role}')>"
