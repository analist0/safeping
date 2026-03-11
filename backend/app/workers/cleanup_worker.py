"""
Alert expiry cleanup worker for SafePing.
Runs as a background asyncio task on server startup.
Every 60 seconds, marks expired alerts as inactive.
"""

import asyncio
import logging
from datetime import datetime, timezone

from ..database import SessionLocal
from ..models.alert import Alert

logger = logging.getLogger(__name__)


async def run_cleanup_worker():
    """
    Background coroutine — deactivates alerts whose expires_at has passed.
    Intended to be run via asyncio.create_task() on startup.
    """
    logger.info("Alert cleanup worker started")
    while True:
        try:
            _deactivate_expired_alerts()
        except Exception as e:
            logger.error(f"Cleanup worker error: {e}")
        await asyncio.sleep(60)


def _deactivate_expired_alerts():
    """Sync DB operation: set active=False for all expired alerts."""
    db = SessionLocal()
    try:
        now = datetime.now(timezone.utc)
        updated = (
            db.query(Alert)
            .filter(Alert.active == True, Alert.expires_at != None, Alert.expires_at < now)
            .update({"active": False})
        )
        if updated:
            db.commit()
            logger.info(f"Deactivated {updated} expired alert(s)")
    except Exception as e:
        db.rollback()
        logger.error(f"Error deactivating alerts: {e}")
    finally:
        db.close()
