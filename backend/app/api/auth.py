"""
Authentication endpoints for SafePing.
Phone-based login — no OTP for MVP.
Returns JWT access token valid for 30 days.
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from datetime import datetime, timedelta, timezone
from jose import jwt

from ..database import get_db
from ..models.user import User
from ..config import settings
from .schemas import LoginRequest, LoginResponse, UserResponse

router = APIRouter(prefix="/auth", tags=["auth"])


def create_access_token(user_id: int) -> str:
    """Create a signed JWT for the given user ID. sub must be a string per JWT spec."""
    expire = datetime.now(timezone.utc) + timedelta(hours=settings.JWT_EXPIRE_HOURS)
    return jwt.encode(
        {"sub": str(user_id), "exp": expire},
        settings.JWT_SECRET_KEY,
        algorithm=settings.JWT_ALGORITHM,
    )


@router.post("/login", response_model=LoginResponse)
async def login(login_data: LoginRequest, db: Session = Depends(get_db)):
    """
    Login with phone number.
    If the user exists, return a JWT.
    If not, return 404 (user must register first via /users/register).

    Optionally updates device_token on login so push tokens stay fresh.
    """
    user = db.query(User).filter(User.phone == login_data.phone).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found. Please register first.",
        )

    # Update device token if provided (token may change after reinstall)
    if login_data.device_token:
        user.device_token = login_data.device_token
        db.commit()
        db.refresh(user)

    token = create_access_token(user.id)

    return LoginResponse(
        success=True,
        access_token=token,
        token_type="bearer",
        user=UserResponse(
            id=user.id,
            name=user.name,
            phone=user.phone,
            avatar_url=user.avatar_url,
            created_at=user.created_at,
        ),
        message="Login successful",
    )
