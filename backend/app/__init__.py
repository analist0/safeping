"""
SafePing Backend API
Main FastAPI application entry point.
"""

import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .database import init_db
from .api import users, families, status, alerts, auth, stream, events, location, shelters
from .workers.cleanup_worker import run_cleanup_worker

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup: init DB, run migrations, start background workers."""
    logger.info("Starting SafePing Backend...")
    init_db()
    logger.info("Database initialized and migrated")

    # Start alert expiry cleanup task
    cleanup_task = asyncio.create_task(run_cleanup_worker())
    logger.info("Alert cleanup worker started")
    logger.info("SafePing Backend is ready!")

    yield

    # Shutdown
    cleanup_task.cancel()
    try:
        await cleanup_task
    except asyncio.CancelledError:
        pass
    logger.info("Shutting down SafePing Backend...")


app = FastAPI(
    title="SafePing API",
    description="Family Safety Check API for emergency alerts",
    version="1.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:19006",
        "http://localhost:8081",
        "exp://192.168.*:*",
        "*",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
app.include_router(auth.router, prefix="/api/v1")
app.include_router(users.router, prefix="/api/v1")
app.include_router(families.router, prefix="/api/v1")
app.include_router(status.router, prefix="/api/v1")
app.include_router(alerts.router, prefix="/api/v1")
app.include_router(stream.router, prefix="/api/v1")
app.include_router(events.router, prefix="/api/v1")
app.include_router(location.router, prefix="/api/v1")
app.include_router(shelters.router, prefix="/api/v1")


@app.get("/")
async def root():
    return {
        "name": "SafePing API",
        "version": "1.1.0",
        "status": "running",
        "description": "Family Safety Check System",
    }


@app.get("/health")
async def health_check():
    return {"status": "healthy", "service": "safeping-backend"}


@app.get("/api/v1")
async def api_info():
    return {
        "version": "1.1.0",
        "endpoints": {
            "auth": "/api/v1/auth",
            "users": "/api/v1/users",
            "families": "/api/v1/families",
            "status": "/api/v1/status",
            "alerts": "/api/v1/alerts",
            "stream": "/api/v1/stream",
            "events": "/api/v1/events",
            "location": "/api/v1/location",
        },
        "docs": "/docs",
    }
