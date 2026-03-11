"""
Server-Sent Events (SSE) streaming endpoint for SafePing.
Provides real-time family dashboard updates without WebSockets.
"""

import asyncio
import json
import logging
from datetime import datetime, timezone

from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from sqlalchemy import desc

from ..database import SessionLocal
from ..models.family import Family
from ..models.status_log import StatusLog

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/stream", tags=["stream"])


@router.get("/family/{family_id}")
async def stream_family_status(family_id: int):
    """
    SSE endpoint — streams family dashboard state every 5 seconds.
    Connect with EventSource on mobile/web:
        const es = new EventSource(`/api/v1/stream/family/${familyId}`)
        es.onmessage = (e) => updateUI(JSON.parse(e.data))
    """

    async def event_generator():
        tick = 0
        while True:
            tick += 1
            db = SessionLocal()
            try:
                family = db.query(Family).filter(Family.id == family_id).first()
                if not family:
                    yield f"data: {json.dumps({'error': 'Family not found'})}\n\n"
                    break

                # Fetch latest status per member in one query (no N+1)
                from sqlalchemy import func
                member_ids = [fm.user_id for fm in family.members]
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
                status_by_user = {log.user_id: log for log in latest_logs}

                members = []
                for fm in family.members:
                    log = status_by_user.get(fm.user_id)
                    members.append({
                        "user_id": fm.user_id,
                        "user_name": fm.user.name,
                        "role": fm.role.value,
                        "current_status": log.status if log else "NO_RESPONSE",
                        "status_timestamp": log.timestamp.isoformat() if log else None,
                    })

                payload = json.dumps({
                    "family_id": family.id,
                    "family_name": family.family_name,
                    "members": members,
                    "server_time": datetime.now(timezone.utc).isoformat(),
                })
                yield f"data: {payload}\n\n"

            except Exception as e:
                logger.error(f"SSE stream error: {e}")
                yield f"data: {json.dumps({'error': str(e)})}\n\n"
            finally:
                db.close()

            # Heartbeat every 3 ticks (~15s) to keep connection alive
            await asyncio.sleep(5)
            if tick % 3 == 0:
                yield f": heartbeat {datetime.now(timezone.utc).isoformat()}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive",
        },
    )
