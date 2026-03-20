"""
Alert service for SafePing.
Handles fetching and processing alerts from external sources.
"""

import httpx
import os
import logging
from typing import List, Optional, Dict, Any
from datetime import datetime, timedelta

logger = logging.getLogger(__name__)

# Alert API configuration
ALERT_API_URL = os.getenv("ALERT_API_URL", "https://api.example.com/alerts")
ALERT_POLL_INTERVAL = int(os.getenv("ALERT_POLL_INTERVAL", "30"))  # seconds


class AlertService:
    """
    Service for fetching and processing emergency alerts.
    
    This service handles:
    - Polling external alert APIs (e.g., Red Alert Israel)
    - Parsing and normalizing alert data
    - Storing alerts in the database
    """

    def __init__(self, api_url: Optional[str] = None):
        """
        Initialize the alert service.
        
        Args:
            api_url: External alert API URL. If not provided, uses ALERT_API_URL env var.
        """
        self.api_url = api_url or ALERT_API_URL
        self._last_poll_time: Optional[datetime] = None

    async def fetch_alerts(self) -> List[Dict[str, Any]]:
        """
        Fetch current alerts from the Pikud HaOref API.

        The API returns either:
        - Empty string "" when no active alerts
        - JSON object: {"id":"133413","cat":"1","title":"...","data":["city1","city2"],"desc":"..."}

        Returns:
            List[Dict]: List of normalized alert dictionaries
        """
        try:
            headers = {
                "Referer": "https://www.oref.org.il/",
                "X-Requested-With": "XMLHttpRequest",
                "User-Agent": "Mozilla/5.0",
                "Accept": "application/json",
            }
            async with httpx.AsyncClient(timeout=10.0) as client:
                response = await client.get(self.api_url, headers=headers)
                response.raise_for_status()

                self._last_poll_time = datetime.utcnow()

                # Pikud HaOref returns empty string "" when no alerts
                raw_text = response.text.strip()
                if not raw_text or raw_text == '""' or raw_text == "''":
                    logger.debug("No active alerts from Pikud HaOref")
                    return []

                # Strip BOM if present
                if raw_text.startswith('\ufeff'):
                    raw_text = raw_text[1:]

                try:
                    data = response.json()
                except Exception:
                    # Sometimes response is not valid JSON (e.g., empty/corrupt)
                    logger.debug(f"Non-JSON response from Pikud HaOref: {raw_text[:100]}")
                    return []

                return self._normalize_oref_alert(data)

        except httpx.HTTPError as e:
            logger.error(f"Pikud HaOref API HTTP error: {e}")
            return []
        except Exception as e:
            logger.error(f"Pikud HaOref API error: {e}")
            return []

    def _normalize_oref_alert(self, data: Any) -> List[Dict[str, Any]]:
        """
        Normalize Pikud HaOref alert format.

        Pikud HaOref format:
        {"id":"133413","cat":"1","title":"ירי רקטות וטילים","data":["תל אביב","רמת גן"],"desc":"היכנסו למרחב המוגן"}

        Args:
            data: Raw alert data from Pikud HaOref API

        Returns:
            List[Dict]: Normalized alert dictionaries
        """
        if not data:
            return []

        # Handle single alert object or list of alerts
        if isinstance(data, dict):
            alerts_list = [data]
        elif isinstance(data, list):
            alerts_list = data
        else:
            return []

        results = []
        for alert_obj in alerts_list:
            try:
                external_id = str(alert_obj.get("id", ""))
                cat = str(alert_obj.get("cat", ""))
                title = alert_obj.get("title", "התראה")
                desc = alert_obj.get("desc", "")
                cities = alert_obj.get("data", [])

                if not external_id:
                    continue

                # Join all cities as comma-separated location string
                location = ", ".join(cities) if isinstance(cities, list) else str(cities)

                # Severity: cat=1 is missiles (critical), others are high
                severity = "critical" if cat == "1" else "high"

                now = datetime.utcnow()
                results.append({
                    "location": location or "Unknown",
                    "latitude": None,
                    "longitude": None,
                    "title": title,
                    "description": desc,
                    "severity": severity,
                    "external_id": external_id,
                    "source": "pikud_haoref",
                    "timestamp": now,
                    "expires_at": now + timedelta(minutes=10),
                })
            except Exception as e:
                logger.error(f"Error normalizing Pikud HaOref alert: {e}")
                continue

        if results:
            logger.info(f"Parsed {len(results)} alert(s) from Pikud HaOref")
        return results

    def _normalize_alerts(self, data: Any) -> List[Dict[str, Any]]:
        """Legacy normalize method - delegates to Pikud HaOref parser."""
        return self._normalize_oref_alert(data)

    def _normalize_single_alert(self, raw_alert: Dict) -> Optional[Dict[str, Any]]:
        """Legacy single alert normalizer - kept for backward compatibility."""
        try:
            return {
                "location": raw_alert.get("location", raw_alert.get("city", raw_alert.get("area", "Unknown"))),
                "latitude": raw_alert.get("lat", raw_alert.get("latitude")),
                "longitude": raw_alert.get("lng", raw_alert.get("lon", raw_alert.get("longitude"))),
                "title": raw_alert.get("title", raw_alert.get("headline", "Emergency Alert")),
                "description": raw_alert.get("description", raw_alert.get("details", raw_alert.get("text", ""))),
                "severity": raw_alert.get("severity", raw_alert.get("level", "medium")),
                "external_id": raw_alert.get("id", raw_alert.get("alert_id", raw_alert.get("external_id"))),
                "source": raw_alert.get("source", "red_alert_israel"),
                "timestamp": self._parse_timestamp(raw_alert.get("timestamp", raw_alert.get("time", raw_alert.get("created_at")))),
                "expires_at": self._parse_timestamp(raw_alert.get("expires", raw_alert.get("expires_at", raw_alert.get("end_time")))),
            }
        except Exception as e:
            logger.error(f"Error normalizing alert: {e}")
            return None

    def _parse_timestamp(self, timestamp: Any) -> Optional[datetime]:
        """
        Parse timestamp from various formats.
        
        Args:
            timestamp: Timestamp in various formats (string, int, datetime)
            
        Returns:
            datetime or None: Parsed datetime
        """
        if timestamp is None:
            return None
            
        if isinstance(timestamp, datetime):
            return timestamp
            
        if isinstance(timestamp, (int, float)):
            # Unix timestamp
            return datetime.fromtimestamp(timestamp)
            
        if isinstance(timestamp, str):
            # Try common ISO formats
            formats = [
                "%Y-%m-%dT%H:%M:%S.%fZ",
                "%Y-%m-%dT%H:%M:%SZ",
                "%Y-%m-%dT%H:%M:%S",
                "%Y-%m-%d %H:%M:%S",
                "%Y-%m-%d"
            ]
            for fmt in formats:
                try:
                    return datetime.strptime(timestamp, fmt)
                except ValueError:
                    continue
                    
        return datetime.utcnow()

    def should_poll(self) -> bool:
        """
        Check if it's time to poll for new alerts.
        
        Returns:
            bool: True if polling should occur
        """
        if self._last_poll_time is None:
            return True
            
        elapsed = datetime.utcnow() - self._last_poll_time
        return elapsed.total_seconds() >= ALERT_POLL_INTERVAL

    def get_poll_interval(self) -> int:
        """Get the configured poll interval in seconds."""
        return ALERT_POLL_INTERVAL


class MockAlertService(AlertService):
    """
    Mock alert service for development and testing.
    Generates simulated alerts instead of calling external API.
    """

    def __init__(self):
        super().__init__(api_url="mock://localhost")
        self._alert_counter = 0

    async def fetch_alerts(self) -> List[Dict[str, Any]]:
        """
        Generate mock alerts for testing.
        
        Returns:
            List[Dict]: List of mock alert dictionaries
        """
        self._alert_counter += 1
        
        # Generate mock alerts for Israeli cities
        mock_alerts = [
            {
                "location": "Tel Aviv",
                "latitude": 32.0853,
                "longitude": 34.7818,
                "title": "Rocket Alert",
                "description": "Rocket alert detected in Tel Aviv area",
                "severity": "high",
                "external_id": f"mock-{self._alert_counter}-1",
                "source": "mock_service",
                "timestamp": datetime.utcnow(),
                "expires_at": datetime.utcnow() + timedelta(minutes=15)
            },
            {
                "location": "Jerusalem",
                "latitude": 31.7683,
                "longitude": 35.2137,
                "title": "Security Alert",
                "description": "Security situation in Jerusalem",
                "severity": "medium",
                "external_id": f"mock-{self._alert_counter}-2",
                "source": "mock_service",
                "timestamp": datetime.utcnow(),
                "expires_at": datetime.utcnow() + timedelta(minutes=30)
            }
        ]
        
        logger.info(f"Generated {len(mock_alerts)} mock alerts")
        return mock_alerts
