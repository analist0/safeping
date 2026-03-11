"""
Expo Push Notification service for SafePing.
Replaces Firebase FCM with Expo's push API — no server key required.
"""

import httpx
import logging
from typing import List, Optional
from datetime import datetime, timezone

logger = logging.getLogger(__name__)

EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send"


async def send_expo_push(
    tokens: List[str],
    title: str,
    body: str,
    data: Optional[dict] = None,
) -> dict:
    """
    Send push notifications via Expo Push API.

    Args:
        tokens: List of Expo push tokens (ExponentPushToken[...])
        title: Notification title
        body: Notification body text
        data: Optional extra data payload

    Returns:
        dict with success, sent_count, errors
    """
    if not tokens:
        return {"success": False, "message": "No tokens provided", "sent_count": 0}

    messages = [
        {
            "to": token,
            "title": title,
            "body": body,
            "data": data or {},
            "sound": "default",
            "priority": "high",
            "channelId": "default",
        }
        for token in tokens
    ]

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.post(
                EXPO_PUSH_URL,
                json=messages,
                headers={
                    "Accept": "application/json",
                    "Accept-Encoding": "gzip, deflate",
                    "Content-Type": "application/json",
                },
            )
            response.raise_for_status()
            result = response.json()

            # Count successes vs errors
            data_list = result.get("data", [])
            errors = [r for r in data_list if r.get("status") == "error"]
            sent = len(data_list) - len(errors)

            if errors:
                logger.warning(f"Expo push errors: {errors}")

            logger.info(f"Expo push: {sent} sent, {len(errors)} errors")
            return {"success": True, "sent_count": sent, "errors": errors}

    except httpx.HTTPError as e:
        logger.error(f"Expo push HTTP error: {e}")
        return {"success": False, "error": str(e), "sent_count": 0}
    except Exception as e:
        logger.error(f"Expo push error: {e}")
        return {"success": False, "error": str(e), "sent_count": 0}


class NotificationService:
    """
    Notification service wrapper using Expo Push API.
    Keeps the same public interface as the old FCM-based service.
    """

    def is_configured(self) -> bool:
        """Expo Push requires no server key — always available."""
        return True

    async def send_emergency_ping(
        self,
        device_tokens: List[str],
        family_name: str = "Your Family",
    ) -> dict:
        """Send emergency alert ping to all family members."""
        return await send_expo_push(
            tokens=device_tokens,
            title="🚨 Emergency Alert",
            body=f"Alert in {family_name} — Are you safe?",
            data={
                "type": "emergency_ping",
                "family_name": family_name,
                "timestamp": datetime.now(timezone.utc).isoformat(),
            },
        )

    async def send_panic_alert(
        self,
        device_tokens: List[str],
        user_name: str,
        location: Optional[str] = None,
    ) -> dict:
        """Send panic button alert to family members."""
        body = f"{user_name} needs help!"
        if location:
            body += f" Location: {location}"

        return await send_expo_push(
            tokens=device_tokens,
            title="🆘 PANIC ALERT",
            body=body,
            data={
                "type": "panic_alert",
                "user_name": user_name,
                "location": location or "",
                "timestamp": datetime.now(timezone.utc).isoformat(),
            },
        )

    async def send_status_request(
        self,
        device_token: str,
        user_name: str,
    ) -> dict:
        """Send a status check request to a specific user."""
        return await send_expo_push(
            tokens=[device_token],
            title="Status Check",
            body=f"{user_name}, please update your safety status",
            data={"type": "status_request", "timestamp": datetime.now(timezone.utc).isoformat()},
        )
