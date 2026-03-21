"""
Supabase Realtime broadcast helper.
Pushes events to Supabase Realtime channels so the frontend
receives them instantly without polling.
"""
import logging
import httpx
from ..config import settings

logger = logging.getLogger(__name__)

_BROADCAST_URL = f"{settings.SUPABASE_URL}/realtime/v1/api/broadcast"


async def broadcast(channel: str, event: str, payload: dict) -> bool:
    """
    Push a broadcast message to a Supabase Realtime channel.

    Args:
        channel: Channel name, e.g. "alerts" or "family-42"
        event:   Event name, e.g. "new_alert" or "status_update"
        payload: Arbitrary JSON payload

    Returns True on success, False if Supabase is not configured or call fails.
    """
    if not settings.SUPABASE_SERVICE_KEY:
        return False  # Service key not set — silently skip

    try:
        async with httpx.AsyncClient(timeout=5) as client:
            resp = await client.post(
                _BROADCAST_URL,
                json={"messages": [{"topic": channel, "event": event, "payload": payload}]},
                headers={
                    "Authorization": f"Bearer {settings.SUPABASE_SERVICE_KEY}",
                    "Content-Type": "application/json",
                    "apikey": settings.SUPABASE_SERVICE_KEY,
                },
            )
            if resp.status_code not in (200, 202):
                logger.warning(f"Supabase broadcast returned {resp.status_code}: {resp.text[:200]}")
                return False
            return True
    except Exception as e:
        logger.warning(f"Supabase broadcast error: {e}")
        return False
