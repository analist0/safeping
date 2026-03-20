"""
User API endpoints for SafePing.
Handles user registration and management.
"""

import base64
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from sqlalchemy.orm import Session
from typing import List

from ..database import get_db
from ..models.user import User
from .schemas import UserCreate, UserResponse, UserRegisterResponse
from .dependencies import get_current_user

router = APIRouter(prefix="/users", tags=["users"])


@router.post("/register", response_model=UserRegisterResponse)
async def register_user(user_data: UserCreate, db: Session = Depends(get_db)):
    """
    Register a new user in the system.
    
    Creates a new user record with the provided information and stores
    the FCM device token for push notifications.
    
    Args:
        user_data: User registration data (name, phone, device_token)
        db: Database session
        
    Returns:
        UserRegisterResponse: Created user information
        
    Raises:
        HTTPException: If phone number already exists
    """
    # Check if user with this phone already exists
    existing_user = db.query(User).filter(User.phone == user_data.phone).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User with this phone number already exists"
        )

    # Create new user
    new_user = User(
        name=user_data.name,
        phone=user_data.phone,
        device_token=user_data.device_token
    )
    
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    return UserRegisterResponse(
        success=True,
        user=UserResponse(
            id=new_user.id,
            name=new_user.name,
            phone=new_user.phone,
            avatar_url=new_user.avatar_url,
            created_at=new_user.created_at
        ),
        message="User registered successfully"
    )


@router.get("/me")
async def get_me(current_user: User = Depends(get_current_user)):
    """Get the currently authenticated user's profile."""
    return {
        "id": current_user.id,
        "name": current_user.name,
        "phone": current_user.phone,
        "avatar_url": current_user.avatar_url,
        "created_at": current_user.created_at,
    }


@router.post("/me/avatar")
async def upload_avatar(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Upload a profile picture. Stores as base64 data URL."""
    content = await file.read()
    if len(content) > 2 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Image too large (max 2MB)")
    mime = file.content_type or "image/jpeg"
    data_url = f"data:{mime};base64,{base64.b64encode(content).decode()}"
    current_user.avatar_url = data_url
    db.commit()
    return {"success": True, "avatar_url": data_url}


@router.get("/me/avatar")
async def get_avatar(current_user: User = Depends(get_current_user)):
    """Get the currently authenticated user's avatar URL."""
    return {"avatar_url": current_user.avatar_url}


@router.get("/{user_id}", response_model=UserResponse)
async def get_user(user_id: int, db: Session = Depends(get_db)):
    """
    Get user by ID.
    
    Args:
        user_id: User ID
        db: Database session
        
    Returns:
        UserResponse: User information
        
    Raises:
        HTTPException: If user not found
    """
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    return UserResponse(
        id=user.id,
        name=user.name,
        phone=user.phone,
        avatar_url=user.avatar_url,
        created_at=user.created_at
    )


@router.put("/{user_id}/device-token")
async def update_device_token(
    user_id: int,
    device_token: str,
    db: Session = Depends(get_db)
):
    """
    Update user's FCM device token.
    
    Call this when the user's device token changes (e.g., app reinstall).
    
    Args:
        user_id: User ID
        device_token: New FCM device token
        db: Database session
        
    Returns:
        dict: Success message
        
    Raises:
        HTTPException: If user not found
    """
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    user.device_token = device_token
    db.commit()
    
    return {"success": True, "message": "Device token updated successfully"}


@router.get("/{user_id}/families")
async def get_user_families(user_id: int, db: Session = Depends(get_db)):
    """
    Get all families a user belongs to.
    
    Args:
        user_id: User ID
        db: Database session
        
    Returns:
        List of family information
        
    Raises:
        HTTPException: If user not found
    """
    from ..models.family import FamilyMember, Family
    
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    family_members = db.query(FamilyMember).filter(FamilyMember.user_id == user_id).all()
    
    families = []
    for fm in family_members:
        family = db.query(Family).filter(Family.id == fm.family_id).first()
        if family:
            families.append({
                "id": family.id,
                "family_name": family.family_name,
                "role": fm.role.value,
                "joined_at": fm.joined_at
            })
    
    return {"user_id": user_id, "families": families}
