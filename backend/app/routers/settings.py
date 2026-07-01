from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from .. import __version__
from ..database import get_db
from ..models import PriceChange, Subscription
from ..schemas import DemoResult, SettingsOut, SettingsUpdate, WipeResult
from ..seed import create_demo_data, get_settings_row
from .auth import auth_enabled

router = APIRouter(prefix="/api", tags=["settings"])


@router.get("/settings", response_model=SettingsOut)
def get_settings(db: Session = Depends(get_db)) -> SettingsOut:
    settings = get_settings_row(db)
    return SettingsOut(
        base_currency=settings.base_currency,
        exchange_rates=settings.exchange_rates,
        auth_enabled=auth_enabled(),
        version=__version__,
    )


@router.put("/settings", response_model=SettingsOut)
def update_settings(body: SettingsUpdate, db: Session = Depends(get_db)) -> SettingsOut:
    settings = get_settings_row(db)
    settings.base_currency = body.base_currency
    settings.exchange_rates = body.exchange_rates
    db.commit()
    return get_settings(db)


@router.post("/demo-data", response_model=DemoResult, status_code=201)
def load_demo_data(db: Session = Depends(get_db)) -> DemoResult:
    if db.scalars(select(Subscription)).first() is not None:
        raise HTTPException(
            status_code=409,
            detail="Demo data can only be loaded into an empty library. Erase all data first.",
        )
    return DemoResult(created=create_demo_data(db))


@router.delete("/data", response_model=WipeResult)
def wipe_data(db: Session = Depends(get_db)) -> WipeResult:
    """Delete every subscription and its price history. Categories and settings stay."""
    db.execute(delete(PriceChange))
    result = db.execute(delete(Subscription))
    db.commit()
    return WipeResult(subscriptions_deleted=result.rowcount or 0)
