"""
Database configuration and session management for SafePing.
"""

from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
import os
from dotenv import load_dotenv

load_dotenv()

# Database URL from environment variable
DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://postgres:postgres@localhost:5432/safeping")

# Create SQLAlchemy engine
_is_sqlite = DATABASE_URL.startswith("sqlite")
engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False} if _is_sqlite else {},
    pool_pre_ping=not _is_sqlite,
)

# Create session factory
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Base class for models
Base = declarative_base()


def get_db():
    """
    Dependency function to get database session.
    Yields a session and ensures it's closed after use.
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    """
    Initialize database by creating all tables.
    Call this on application startup.
    """
    Base.metadata.create_all(bind=engine)
    _migrate_db()


def _migrate_db():
    """
    Apply schema migrations for columns added after initial release.
    Safe to run on every startup.
    """
    from sqlalchemy import text, inspect as sa_inspect
    insp = sa_inspect(engine)

    # Add invite_code to families table if missing
    if 'families' in insp.get_table_names():
        fam_cols = [c['name'] for c in insp.get_columns('families')]
        if 'invite_code' not in fam_cols:
            with engine.connect() as conn:
                conn.execute(text("ALTER TABLE families ADD COLUMN invite_code VARCHAR(10)"))
                conn.commit()
