"""
Configuration settings for SafePing backend.
Loads environment variables and provides typed configuration.
"""

import os
from typing import Optional
from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv()


class Settings:
    """
    Application settings loaded from environment variables.
    """
    
    # Database
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL",
        "postgresql://postgres:postgres@localhost:5432/safeping"
    )
    
    # JWT Authentication
    JWT_SECRET_KEY: str = os.getenv("JWT_SECRET_KEY", "safeping-secret-change-in-production")
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_HOURS: int = int(os.getenv("JWT_EXPIRE_HOURS", "720"))  # 30 days

    # Legacy (kept for reference, replaced by Expo Push)
    FCM_SERVER_KEY: Optional[str] = os.getenv("FCM_SERVER_KEY")
    
    # Alert Service
    ALERT_API_URL: str = os.getenv(
        "ALERT_API_URL",
        "https://api.example.com/alerts"
    )
    ALERT_POLL_INTERVAL: int = int(os.getenv("ALERT_POLL_INTERVAL", "30"))
    USE_MOCK_ALERTS: bool = os.getenv("USE_MOCK_ALERTS", "true").lower() == "true"
    
    # Supabase Realtime
    SUPABASE_URL: str = os.getenv("SUPABASE_URL", "https://nveqdvgykitrtzlkaqat.supabase.co")
    SUPABASE_SERVICE_KEY: str = os.getenv("SUPABASE_SERVICE_KEY", "")

    # Server
    HOST: str = os.getenv("HOST", "0.0.0.0")
    PORT: int = int(os.getenv("PORT", "8000"))
    RELOAD: bool = os.getenv("RELOAD", "true").lower() == "true"
    
    # Application
    APP_NAME: str = "SafePing API"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = os.getenv("DEBUG", "false").lower() == "true"
    
    def is_fcm_configured(self) -> bool:
        """Check if FCM is properly configured."""
        return bool(self.FCM_SERVER_KEY)
    
    def is_mock_alerts(self) -> bool:
        """Check if mock alerts are enabled."""
        return self.USE_MOCK_ALERTS


# Global settings instance
settings = Settings()
