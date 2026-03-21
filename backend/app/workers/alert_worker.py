"""
Alert Worker for SafePing.
Background worker that polls for new alerts and triggers emergency pings.
"""

import asyncio
import logging
from datetime import datetime, timezone
from typing import Optional

from ..database import SessionLocal
from ..models.alert import Alert
from ..models.family import Family, FamilyMember
from ..models.user import User
from ..services.alert_service import AlertService, MockAlertService
from ..services.notification_service import NotificationService
from ..services.supabase_realtime import broadcast

logger = logging.getLogger(__name__)


class AlertWorker:
    """
    Background worker that continuously polls for new alerts.
    
    When a new alert is detected, it:
    1. Stores the alert in the database
    2. Sends emergency ping notifications to all family members
    """

    def __init__(self, use_mock: bool = True):
        """
        Initialize the alert worker.
        
        Args:
            use_mock: If True, use MockAlertService for development
        """
        self.use_mock = use_mock
        self.alert_service = MockAlertService() if use_mock else AlertService()
        self.notification_service = NotificationService()
        self._running = False
        self._task: Optional[asyncio.Task] = None
        self._processed_alert_ids = set()  # Track processed external IDs

    async def start(self, poll_interval: int = 30):
        """
        Start the alert polling worker.
        
        Args:
            poll_interval: Seconds between polling (default: 30)
        """
        self._running = True
        logger.info(f"Alert Worker started (mock={self.use_mock}, interval={poll_interval}s)")
        
        while self._running:
            try:
                await self._poll_and_process()
            except Exception as e:
                logger.error(f"Error in alert polling: {e}")
            
            await asyncio.sleep(poll_interval)

    async def stop(self):
        """Stop the alert polling worker."""
        self._running = False
        logger.info("Alert Worker stopped")

    async def _poll_and_process(self):
        """
        Poll for new alerts and process them.
        """
        logger.debug("Polling for new alerts...")
        
        # Fetch alerts from external source
        alerts = await self.alert_service.fetch_alerts()
        
        if not alerts:
            logger.debug("No alerts found")
            return

        # Process each alert
        for alert_data in alerts:
            await self._process_alert(alert_data)

    async def _process_alert(self, alert_data: dict):
        """
        Process a single alert - store in DB and send notifications.
        
        Args:
            alert_data: Normalized alert dictionary
        """
        external_id = alert_data.get("external_id")
        
        # Skip if already processed
        if external_id and external_id in self._processed_alert_ids:
            logger.debug(f"Alert {external_id} already processed")
            return

        # Store alert in database
        db = SessionLocal()
        try:
            # Check if alert already exists
            existing = None
            if external_id:
                existing = db.query(Alert).filter(
                    Alert.external_id == external_id
                ).first()
            
            if existing:
                logger.debug(f"Alert {external_id} already in database")
                return

            # Create new alert
            new_alert = Alert(
                location=alert_data.get("location", "Unknown"),
                latitude=alert_data.get("latitude"),
                longitude=alert_data.get("longitude"),
                title=alert_data.get("title", "Emergency Alert"),
                description=alert_data.get("description"),
                severity=alert_data.get("severity", "medium"),
                source=alert_data.get("source", "worker"),
                external_id=external_id,
                timestamp=datetime.now(timezone.utc),
                expires_at=alert_data.get("expires_at")
            )
            
            db.add(new_alert)
            db.commit()
            db.refresh(new_alert)
            
            logger.info(f"New alert stored: {new_alert.id} - {new_alert.location}")

            # Broadcast to Supabase Realtime (instant frontend delivery)
            await broadcast("alerts", "new_alert", {
                "id": new_alert.id,
                "location": new_alert.location,
                "title": new_alert.title,
                "severity": new_alert.severity,
                "active": True,
                "timestamp": new_alert.timestamp.isoformat(),
            })

            # Mark as processed
            if external_id:
                self._processed_alert_ids.add(external_id)

            # Send emergency notifications
            await self._send_alert_notifications(db, new_alert)
            
        except Exception as e:
            logger.error(f"Error processing alert: {e}")
            db.rollback()
        finally:
            db.close()

    async def _send_alert_notifications(self, db, alert: Alert):
        """
        Send emergency ping notifications to all family members.
        
        Args:
            db: Database session
            alert: Alert object
        """
        if not self.notification_service.is_configured():
            logger.warning("FCM not configured, skipping notifications")
            return

        # Get all users in families
        family_members = db.query(FamilyMember).all()
        
        # Group users by family
        family_tokens = {}
        for fm in family_members:
            user = db.query(User).filter(User.id == fm.user_id).first()
            if user and user.device_token:
                if fm.family_id not in family_tokens:
                    family_tokens[fm.family_id] = {
                        "tokens": [],
                        "name": fm.family.family_name
                    }
                family_tokens[fm.family_id]["tokens"].append(user.device_token)

        # Send notifications to each family
        notifications_sent = 0
        for family_id, data in family_tokens.items():
            if data["tokens"]:
                result = await self.notification_service.send_emergency_ping(
                    device_tokens=data["tokens"],
                    family_name=data["name"]
                )
                if result.get("success"):
                    notifications_sent += result.get("sent_count", 0)

        logger.info(f"Sent {notifications_sent} notifications for alert {alert.id}")

    def run_sync(self, poll_interval: int = 30):
        """
        Run the worker synchronously (blocking).
        
        Args:
            poll_interval: Seconds between polling
        """
        asyncio.run(self.start(poll_interval))


def run_worker(use_mock: bool = True, poll_interval: int = 30):
    """
    Entry point to run the alert worker.
    
    Args:
        use_mock: Use mock alert service
        poll_interval: Polling interval in seconds
    """
    worker = AlertWorker(use_mock=use_mock)
    worker.run_sync(poll_interval=poll_interval)


if __name__ == "__main__":
    # Run worker when executed directly
    run_worker(use_mock=True, poll_interval=30)
