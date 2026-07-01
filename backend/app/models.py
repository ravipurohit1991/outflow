from __future__ import annotations

import enum
from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Optional

from sqlalchemy import JSON, Date, DateTime
from sqlalchemy import Enum as SAEnum
from sqlalchemy import ForeignKey, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


class BillingInterval(str, enum.Enum):
    day = "day"
    week = "week"
    month = "month"
    year = "year"


class SubscriptionStatus(str, enum.Enum):
    active = "active"
    paused = "paused"
    canceled = "canceled"


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Category(Base):
    __tablename__ = "categories"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(60), unique=True, index=True)
    color: Mapped[str] = mapped_column(String(7), default="#8A8F98")

    subscriptions: Mapped[list[Subscription]] = relationship(back_populates="category")


class Subscription(Base):
    __tablename__ = "subscriptions"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120), index=True)
    url: Mapped[Optional[str]] = mapped_column(String(300))
    price: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    currency: Mapped[str] = mapped_column(String(3), default="USD")
    billing_every: Mapped[int] = mapped_column(default=1)
    billing_interval: Mapped[BillingInterval] = mapped_column(
        SAEnum(BillingInterval), default=BillingInterval.month
    )
    start_date: Mapped[date] = mapped_column(Date)
    status: Mapped[SubscriptionStatus] = mapped_column(
        SAEnum(SubscriptionStatus), default=SubscriptionStatus.active, index=True
    )
    payment_method: Mapped[Optional[str]] = mapped_column(String(80))
    notes: Mapped[Optional[str]] = mapped_column(Text)
    category_id: Mapped[Optional[int]] = mapped_column(ForeignKey("categories.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=utcnow, onupdate=utcnow
    )

    category: Mapped[Optional[Category]] = relationship(
        back_populates="subscriptions", lazy="joined"
    )
    price_changes: Mapped[list[PriceChange]] = relationship(
        back_populates="subscription",
        cascade="all, delete-orphan",
        order_by="PriceChange.changed_at",
        lazy="selectin",
    )


class PriceChange(Base):
    __tablename__ = "price_changes"

    id: Mapped[int] = mapped_column(primary_key=True)
    subscription_id: Mapped[int] = mapped_column(
        ForeignKey("subscriptions.id"), index=True
    )
    old_price: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    new_price: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    changed_at: Mapped[date] = mapped_column(Date, default=date.today)

    subscription: Mapped[Subscription] = relationship(back_populates="price_changes")


class AppSettings(Base):
    """Single-row table holding instance-wide settings."""

    __tablename__ = "app_settings"

    id: Mapped[int] = mapped_column(primary_key=True)
    base_currency: Mapped[str] = mapped_column(String(3), default="USD")
    exchange_rates: Mapped[dict] = mapped_column(JSON, default=dict)
    app_secret: Mapped[str] = mapped_column(String(64))
