"""Database engine and session setup.

Outflow uses SQLite by default so a self-hosted install needs zero external
services. Set OUTFLOW_DATABASE_URL to point at any SQLAlchemy-supported
database instead, or OUTFLOW_DATA_DIR to relocate the SQLite file.
"""

import os
from pathlib import Path

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker


def _database_url() -> str:
    override = os.environ.get("OUTFLOW_DATABASE_URL")
    if override:
        return override
    data_dir = Path(os.environ.get("OUTFLOW_DATA_DIR", "data"))
    data_dir.mkdir(parents=True, exist_ok=True)
    return f"sqlite:///{data_dir / 'outflow.db'}"


def _connect_args(url: str) -> dict:
    if url.startswith("sqlite"):
        return {"check_same_thread": False}
    return {}


DATABASE_URL = _database_url()
engine = create_engine(DATABASE_URL, connect_args=_connect_args(DATABASE_URL))
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
