from __future__ import annotations

from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from .models import BillingInterval, SubscriptionStatus

HEX_COLOR = r"^#[0-9a-fA-F]{6}$"


# --------------------------------------------------------------------------- categories


class CategoryBase(BaseModel):
    name: str = Field(min_length=1, max_length=60)
    color: str = Field(default="#8A8F98", pattern=HEX_COLOR)

    @field_validator("name")
    @classmethod
    def _strip_name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("name cannot be empty")
        return v


class CategoryCreate(CategoryBase):
    pass


class CategoryUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=60)
    color: Optional[str] = Field(default=None, pattern=HEX_COLOR)


class CategoryOut(CategoryBase):
    model_config = ConfigDict(from_attributes=True)

    id: int


# --------------------------------------------------------------------------- subscriptions


class PriceChangeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    old_price: float
    new_price: float
    changed_at: date


class SubscriptionBase(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    url: Optional[str] = Field(default=None, max_length=300)
    price: float = Field(gt=0, le=1_000_000)
    currency: str = Field(default="USD", min_length=3, max_length=3)
    billing_every: int = Field(default=1, ge=1, le=120)
    billing_interval: BillingInterval = BillingInterval.month
    start_date: date
    status: SubscriptionStatus = SubscriptionStatus.active
    payment_method: Optional[str] = Field(default=None, max_length=80)
    notes: Optional[str] = Field(default=None, max_length=2000)
    category_id: Optional[int] = None

    @field_validator("name")
    @classmethod
    def _strip_name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("name cannot be empty")
        return v

    @field_validator("currency")
    @classmethod
    def _currency_code(cls, v: str) -> str:
        v = v.strip().upper()
        if not v.isalpha():
            raise ValueError("currency must be a 3-letter code like USD")
        return v

    @field_validator("url")
    @classmethod
    def _http_url(cls, v: Optional[str]) -> Optional[str]:
        if v is None or not v.strip():
            return None
        v = v.strip()
        if not v.startswith(("http://", "https://")):
            v = f"https://{v}"
        return v

    @field_validator("start_date")
    @classmethod
    def _sane_date(cls, v: date) -> date:
        if v.year < 1970 or v.year > 2100:
            raise ValueError("start date must be between 1970 and 2100")
        return v


class SubscriptionCreate(SubscriptionBase):
    pass


class SubscriptionUpdate(SubscriptionBase):
    pass


class SubscriptionOut(SubscriptionBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    category: Optional[CategoryOut] = None
    created_at: datetime
    # Computed fields
    next_renewal: Optional[date] = None
    monthly_cost: float = 0
    yearly_cost: float = 0
    monthly_cost_base: float = 0
    base_currency: str = "USD"
    price_history: list[PriceChangeOut] = []


# --------------------------------------------------------------------------- settings


class SettingsOut(BaseModel):
    base_currency: str
    exchange_rates: dict[str, float]
    auth_enabled: bool
    version: str


class SettingsUpdate(BaseModel):
    base_currency: str = Field(min_length=3, max_length=3)
    exchange_rates: dict[str, float]

    @field_validator("base_currency")
    @classmethod
    def _upper(cls, v: str) -> str:
        return v.strip().upper()

    @field_validator("exchange_rates")
    @classmethod
    def _positive_rates(cls, v: dict[str, float]) -> dict[str, float]:
        cleaned: dict[str, float] = {}
        for code, rate in v.items():
            code = code.strip().upper()
            if len(code) != 3 or not code.isalpha():
                raise ValueError(f"invalid currency code: {code}")
            if not (0 < rate < 1_000_000):
                raise ValueError(f"rate for {code} must be a positive number")
            cleaned[code] = float(rate)
        return cleaned

    @model_validator(mode="after")
    def _base_has_rate(self):
        self.exchange_rates.setdefault("USD", 1.0)
        if self.base_currency not in self.exchange_rates:
            raise ValueError(
                f"add an exchange rate for {self.base_currency} before making it the base currency"
            )
        return self


# --------------------------------------------------------------------------- analytics


class UpcomingItem(BaseModel):
    subscription_id: int
    name: str
    category: Optional[CategoryOut] = None
    date: date
    amount: float
    currency: str
    amount_base: float


class SummaryOut(BaseModel):
    base_currency: str
    monthly_total: float
    yearly_total: float
    active_count: int
    paused_count: int
    canceled_count: int
    upcoming_30d_count: int
    upcoming_30d_total: float
    next_renewal: Optional[UpcomingItem] = None


class CategorySpend(BaseModel):
    category_id: Optional[int] = None
    name: str
    color: str
    monthly_total: float
    count: int


class PriceCreepItem(BaseModel):
    """One subscription's price-creep impact."""

    subscription_id: int
    name: str
    category: Optional[CategoryOut] = None
    currency: str
    first_price: float
    current_price: float
    first_annual_cost: float
    current_annual_cost: float
    annual_impact: float
    percent_change: float
    change_count: int
    last_changed_at: Optional[date] = None
    base_currency: str


class PriceCreepOut(BaseModel):
    base_currency: str
    total_annual_impact: float
    hiked_count: int
    biggest_hike: Optional[PriceCreepItem] = None
    items: list[PriceCreepItem]


class TimelinePoint(BaseModel):
    month: str  # "2026-07"
    total: float


class SpendHistoryPoint(BaseModel):
    """One calendar month of historical (or near-current) spending."""

    month: str  # "2025-09"
    total: float  # normalized to base currency
    subscription_count: int


class SpendHistoryOut(BaseModel):
    base_currency: str
    start_month: str  # "2024-01"
    end_month: str  # "2026-06" (inclusive)
    average_monthly: float
    average_recent: float  # average over the most recent 3 months with data
    change_pct: float  # (recent - earliest) / earliest * 100, 0 when undefined
    points: list[SpendHistoryPoint]


class CalendarDay(BaseModel):
    date: date
    items: list[UpcomingItem]


class CalendarOut(BaseModel):
    year: int
    month: int
    days: list[CalendarDay]


# --------------------------------------------------------------------------- misc


class ImportResult(BaseModel):
    imported: int
    skipped: list[str]


class WipeResult(BaseModel):
    subscriptions_deleted: int


class LoginIn(BaseModel):
    password: str = Field(min_length=1, max_length=200)


class TokenOut(BaseModel):
    token: str


class AuthStatusOut(BaseModel):
    enabled: bool


class MessageOut(BaseModel):
    detail: str


class DemoResult(BaseModel):
    created: int
