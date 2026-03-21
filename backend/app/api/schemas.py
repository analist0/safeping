"""
Pydantic schemas for SafePing API request/response validation.
"""

from pydantic import BaseModel, Field, EmailStr
from typing import Optional, List
from datetime import datetime
from enum import Enum


class UserStatusEnum(str, Enum):
    """User safety status options."""
    SAFE = "SAFE"
    NEED_HELP = "NEED_HELP"
    NO_RESPONSE = "NO_RESPONSE"
    HEADING_TO_SHELTER = "HEADING_TO_SHELTER"
    IN_SHELTER = "IN_SHELTER"
    IN_MAMAD = "IN_MAMAD"
    PANIC = "PANIC"


class FamilyRoleEnum(str, Enum):
    """Family member roles."""
    ADMIN = "admin"
    MEMBER = "member"


# ============== User Schemas ==============

class UserCreate(BaseModel):
    """Schema for creating a new user."""
    name: str = Field(..., min_length=1, max_length=100, description="User's display name")
    phone: str = Field(..., min_length=10, max_length=20, description="User's phone number")
    device_token: Optional[str] = Field(None, max_length=500, description="FCM device token")


class UserResponse(BaseModel):
    """Schema for user response."""
    id: int
    name: str
    phone: str
    avatar_url: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class UserRegisterResponse(BaseModel):
    """Schema for user registration response."""
    success: bool
    user: UserResponse
    message: str


# ============== Family Schemas ==============

class FamilyCreate(BaseModel):
    """Schema for creating a new family."""
    family_name: str = Field(..., min_length=1, max_length=100, description="Family group name")
    admin_user_id: int = Field(..., description="ID of the user creating the family")


class FamilyJoin(BaseModel):
    """Schema for joining an existing family (legacy, kept for backward compat)."""
    family_id: int = Field(..., description="ID of the family to join")
    user_id: int = Field(..., description="ID of the user joining")
    role: Optional[FamilyRoleEnum] = Field(FamilyRoleEnum.MEMBER, description="User's role in family")


class FamilyJoinByCode(BaseModel):
    """Schema for joining a family via invite code."""
    invite_code: str = Field(..., min_length=6, max_length=10, description="Family invite code")


class FamilyCreateAuth(BaseModel):
    """Schema for creating a family (JWT-protected, no admin_user_id needed)."""
    family_name: str = Field(..., min_length=1, max_length=100)


class FamilyMemberResponse(BaseModel):
    """Schema for family member response."""
    id: int
    user_id: int
    user_name: str
    role: str
    joined_at: datetime
    current_status: Optional[str] = None
    status_timestamp: Optional[datetime] = None
    location: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None


class FamilyResponse(BaseModel):
    """Schema for family response."""
    id: int
    family_name: str
    invite_code: Optional[str] = None
    created_at: datetime
    members: List[FamilyMemberResponse] = []


class FamilyCreateResponse(BaseModel):
    """Schema for family creation response."""
    success: bool
    family: FamilyResponse
    message: str


# ============== Status Schemas ==============

class StatusUpdate(BaseModel):
    """Schema for updating user status (legacy, user_id optional for backward compat)."""
    user_id: Optional[int] = Field(None, description="ID of the user (deprecated: use JWT)")
    status: UserStatusEnum = Field(..., description="Safety status")
    location: Optional[str] = Field(None, description="Location as 'lat,lng' string")
    latitude: Optional[float] = Field(None, description="Latitude coordinate")
    longitude: Optional[float] = Field(None, description="Longitude coordinate")
    notes: Optional[str] = Field(None, max_length=500, description="Optional notes")


class StatusLogResponse(BaseModel):
    """Schema for status log response."""
    id: int
    user_id: int
    status: str
    location: Optional[str]
    latitude: Optional[float]
    longitude: Optional[float]
    notes: Optional[str]
    timestamp: datetime

    class Config:
        from_attributes = True


class StatusUpdateResponse(BaseModel):
    """Schema for status update response."""
    success: bool
    status_log: StatusLogResponse
    message: str


class FamilyStatusResponse(BaseModel):
    """Schema for family status dashboard response."""
    family_id: int
    family_name: str
    members: List[FamilyMemberResponse]
    last_updated: datetime


# ============== Alert Schemas ==============

class AlertCreate(BaseModel):
    """Schema for creating/receiving an alert."""
    location: str = Field(..., description="Alert location")
    latitude: Optional[float] = Field(None, description="Latitude coordinate")
    longitude: Optional[float] = Field(None, description="Longitude coordinate")
    title: Optional[str] = Field(None, description="Alert title")
    description: Optional[str] = Field(None, description="Alert description")
    severity: Optional[str] = Field("medium", description="Alert severity")
    source: Optional[str] = Field("manual", description="Alert source")
    external_id: Optional[str] = Field(None, description="External alert ID")


class AlertResponse(BaseModel):
    """Schema for alert response."""
    id: int
    location: str
    latitude: Optional[float]
    longitude: Optional[float]
    title: Optional[str]
    description: Optional[str]
    severity: str
    active: bool
    source: str
    timestamp: datetime
    expires_at: Optional[datetime]

    class Config:
        from_attributes = True


class AlertReceiveResponse(BaseModel):
    """Schema for alert receive response."""
    success: bool
    alert: AlertResponse
    notifications_sent: int
    message: str


class AlertListResponse(BaseModel):
    """Schema for list of alerts response."""
    alerts: List[AlertResponse]
    total: int
    active_count: int


# ============== Panic Button Schemas ==============

class PanicRequest(BaseModel):
    """Schema for panic button request (user_id optional, use JWT instead)."""
    user_id: Optional[int] = Field(None, description="ID of the user (deprecated: use JWT)")
    location: Optional[str] = Field(None, description="Location as 'lat,lng' string")
    latitude: Optional[float] = Field(None, description="Latitude coordinate")
    longitude: Optional[float] = Field(None, description="Longitude coordinate")
    notes: Optional[str] = Field(None, description="Optional notes")


class PanicResponse(BaseModel):
    """Schema for panic button response."""
    success: bool
    message: str
    notifications_sent: int
    family_notified: List[int]  # List of family member IDs notified


# ============== Auth Schemas ==============

# ============== Check-in Event Schemas ==============

class CheckInStatusEnum(str, Enum):
    PRESENT = "PRESENT"
    ABSENT = "ABSENT"
    LATE = "LATE"


class EventCreate(BaseModel):
    """Schema for creating a check-in event."""
    title: str = Field(..., min_length=1, max_length=200)
    description: Optional[str] = Field(None, max_length=1000)
    starts_at: Optional[datetime] = None
    ends_at: Optional[datetime] = None


class CheckInRequest(BaseModel):
    """Schema for a member checking in to an event."""
    status: CheckInStatusEnum = CheckInStatusEnum.PRESENT
    notes: Optional[str] = Field(None, max_length=500)


class CheckInResponseSchema(BaseModel):
    """Schema for a single member's check-in response."""
    user_id: int
    user_name: str
    status: str
    notes: Optional[str]
    timestamp: datetime

    class Config:
        from_attributes = True


class EventResponse(BaseModel):
    """Schema for a check-in event."""
    id: int
    family_id: int
    title: str
    description: Optional[str]
    starts_at: Optional[datetime]
    ends_at: Optional[datetime]
    active: bool
    created_at: datetime
    created_by_name: Optional[str]
    responses: List[CheckInResponseSchema] = []
    total_members: int = 0
    checked_in_count: int = 0
    completion_percent: int = 0

    class Config:
        from_attributes = True


class EventListResponse(BaseModel):
    """Schema for list of events."""
    events: List[EventResponse]
    total: int


# ============== Auth Schemas ==============

class LoginRequest(BaseModel):
    """Schema for phone-based login."""
    phone: str = Field(..., min_length=10, max_length=20)
    device_token: Optional[str] = Field(None, description="Expo push token to store on login")


class LoginResponse(BaseModel):
    """Schema for login response."""
    success: bool
    access_token: str
    token_type: str = "bearer"
    user: UserResponse
    message: str
