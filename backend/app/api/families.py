"""
Family API endpoints for SafePing.
Handles family group creation and management.
"""

import secrets
import string
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..models.user import User
from ..models.family import Family, FamilyMember, FamilyRole
from .schemas import (
    FamilyCreate, FamilyCreateAuth, FamilyJoin, FamilyJoinByCode,
    FamilyResponse, FamilyMemberResponse, FamilyCreateResponse
)
from .dependencies import get_current_user

router = APIRouter(prefix="/families", tags=["families"])


def _unique_invite_code(db: Session) -> str:
    """Generate a unique 6-character invite code."""
    alphabet = string.ascii_uppercase + string.digits
    for _ in range(10):
        code = ''.join(secrets.choice(alphabet) for _ in range(6))
        if not db.query(Family).filter(Family.invite_code == code).first():
            return code
    raise RuntimeError("Could not generate unique invite code")


def _build_family_response(db: Session, family: Family, members_objs) -> FamilyResponse:
    """Helper to build FamilyResponse with current member statuses (single-query N+1 fix)."""
    from ..models.status_log import StatusLog
    from sqlalchemy import func

    member_ids = [fm.user_id for fm in members_objs]

    # Fetch latest status for all members in one query
    if member_ids:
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
    else:
        latest_logs = []

    status_by_user = {log.user_id: log for log in latest_logs}

    members = []
    for fm in members_objs:
        log = status_by_user.get(fm.user_id)
        user = fm.user
        members.append(FamilyMemberResponse(
            id=fm.id,
            user_id=fm.user_id,
            user_name=user.name if user else "Unknown",
            role=fm.role.value,
            joined_at=fm.joined_at,
            current_status=log.status if log else None,
            status_timestamp=log.timestamp if log else None,
        ))

    return FamilyResponse(
        id=family.id,
        family_name=family.family_name,
        invite_code=family.invite_code,
        created_at=family.created_at,
        members=members,
    )


@router.post("/create", response_model=FamilyCreateResponse)
async def create_family(
    family_data: FamilyCreateAuth,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Create a new family group (JWT required).
    The authenticated user becomes admin.
    Returns family with invite_code for sharing.
    """
    existing = db.query(Family).filter(Family.family_name == family_data.family_name).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Family with this name already exists",
        )

    invite_code = _unique_invite_code(db)
    new_family = Family(family_name=family_data.family_name, invite_code=invite_code)
    db.add(new_family)
    db.commit()
    db.refresh(new_family)

    member = FamilyMember(
        user_id=current_user.id,
        family_id=new_family.id,
        role=FamilyRole.ADMIN,
    )
    db.add(member)
    db.commit()

    family_response = _build_family_response(db, new_family, [member])

    return FamilyCreateResponse(
        success=True,
        family=family_response,
        message="Family created successfully",
    )


@router.post("/join", response_model=FamilyCreateResponse)
async def join_family_by_code(
    join_data: FamilyJoinByCode,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Join a family using an invite code (JWT required).
    """
    family = db.query(Family).filter(
        Family.invite_code == join_data.invite_code.upper()
    ).first()
    if not family:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invalid invite code",
        )

    # Prevent duplicate membership
    existing = db.query(FamilyMember).filter(
        FamilyMember.family_id == family.id,
        FamilyMember.user_id == current_user.id,
    ).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Already a member of this family",
        )

    new_member = FamilyMember(
        user_id=current_user.id,
        family_id=family.id,
        role=FamilyRole.MEMBER,
    )
    db.add(new_member)
    db.commit()

    family_response = _build_family_response(db, family, family.members)

    return FamilyCreateResponse(
        success=True,
        family=family_response,
        message=f"Joined {family.family_name} successfully",
    )


@router.post("/{family_id}/remove")
async def remove_member(
    family_id: int,
    user_id: int,
    db: Session = Depends(get_db),
):
    """Remove a member from a family."""
    family = db.query(Family).filter(Family.id == family_id).first()
    if not family:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Family not found")

    member = db.query(FamilyMember).filter(
        FamilyMember.family_id == family_id,
        FamilyMember.user_id == user_id,
    ).first()
    if not member:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found")

    if member.role == FamilyRole.ADMIN:
        admin_count = db.query(FamilyMember).filter(
            FamilyMember.family_id == family_id,
            FamilyMember.role == FamilyRole.ADMIN,
        ).count()
        if admin_count <= 1:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot remove the only admin",
            )

    db.delete(member)
    db.commit()
    return {"success": True, "message": "Member removed successfully"}


@router.get("/{family_id}", response_model=FamilyResponse)
async def get_family(family_id: int, db: Session = Depends(get_db)):
    """Get family info with all members and their latest statuses."""
    family = db.query(Family).filter(Family.id == family_id).first()
    if not family:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Family not found")

    # Ensure invite_code exists for legacy families that predate this field
    if not family.invite_code:
        from ..models.family import _generate_invite_code
        family.invite_code = _generate_invite_code()
        db.commit()

    return _build_family_response(db, family, family.members)


@router.get("/{family_id}/members")
async def get_family_members(family_id: int, db: Session = Depends(get_db)):
    """Get all members of a family."""
    family = db.query(Family).filter(Family.id == family_id).first()
    if not family:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Family not found")

    members = [
        {
            "id": fm.id,
            "user_id": fm.user_id,
            "user_name": fm.user.name,
            "role": fm.role.value,
            "joined_at": fm.joined_at,
        }
        for fm in family.members
    ]
    return {"family_id": family_id, "members": members}
