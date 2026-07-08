from collections import defaultdict
from datetime import date, timedelta
from typing import Iterable

from dateutil.relativedelta import relativedelta
from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import PriceChange, Subscription, SubscriptionStatus
from ..schemas import (
    CalendarDay,
    CalendarOut,
    CategorySpend,
    PriceCreepItem,
    PriceCreepOut,
    SpendHistoryOut,
    SpendHistoryPoint,
    SummaryOut,
    TimelinePoint,
    UpcomingItem,
)
from ..seed import get_settings_row
from ..services import billing
from ..services.currency import convert

router = APIRouter(prefix="/api/analytics", tags=["analytics"])

UNCATEGORIZED_COLOR = "#8A8F98"


def _active_subs(db: Session) -> list[Subscription]:
    return list(
        db.scalars(
            select(Subscription).where(Subscription.status == SubscriptionStatus.active)
        )
        .unique()
        .all()
    )


def _upcoming_items(
    subs: list[Subscription],
    lo: date,
    hi: date,
    base_currency: str,
    rates: dict[str, float],
) -> list[UpcomingItem]:
    items: list[UpcomingItem] = []
    for sub in subs:
        price = float(sub.price)
        for occurrence in billing.occurrences_between(
            sub.start_date, sub.billing_interval, sub.billing_every, lo, hi
        ):
            items.append(
                UpcomingItem(
                    subscription_id=sub.id,
                    name=sub.name,
                    category=sub.category,
                    date=occurrence,
                    amount=round(price, 2),
                    currency=sub.currency,
                    amount_base=round(
                        convert(price, sub.currency, base_currency, rates), 2
                    ),
                )
            )
    items.sort(key=lambda i: (i.date, -i.amount_base, i.name.lower()))
    return items


@router.get("/summary", response_model=SummaryOut)
def summary(db: Session = Depends(get_db)) -> SummaryOut:
    settings = get_settings_row(db)
    base, rates = settings.base_currency, settings.exchange_rates

    all_subs = list(db.scalars(select(Subscription)).unique().all())
    active = [s for s in all_subs if s.status == SubscriptionStatus.active]

    monthly_total = sum(
        convert(
            billing.monthly_cost(float(s.price), s.billing_interval, s.billing_every),
            s.currency,
            base,
            rates,
        )
        for s in active
    )

    today = date.today()
    upcoming = _upcoming_items(active, today, today + timedelta(days=30), base, rates)

    return SummaryOut(
        base_currency=base,
        monthly_total=round(monthly_total, 2),
        yearly_total=round(monthly_total * 12, 2),
        active_count=len(active),
        paused_count=sum(1 for s in all_subs if s.status == SubscriptionStatus.paused),
        canceled_count=sum(
            1 for s in all_subs if s.status == SubscriptionStatus.canceled
        ),
        upcoming_30d_count=len(upcoming),
        upcoming_30d_total=round(sum(i.amount_base for i in upcoming), 2),
        next_renewal=upcoming[0] if upcoming else None,
    )


@router.get("/by-category", response_model=list[CategorySpend])
def spend_by_category(db: Session = Depends(get_db)) -> list[CategorySpend]:
    settings = get_settings_row(db)
    base, rates = settings.base_currency, settings.exchange_rates

    buckets: dict[int | None, CategorySpend] = {}
    for sub in _active_subs(db):
        monthly = convert(
            billing.monthly_cost(
                float(sub.price), sub.billing_interval, sub.billing_every
            ),
            sub.currency,
            base,
            rates,
        )
        key = sub.category_id
        if key not in buckets:
            buckets[key] = CategorySpend(
                category_id=key,
                name=sub.category.name if sub.category else "Uncategorized",
                color=sub.category.color if sub.category else UNCATEGORIZED_COLOR,
                monthly_total=0,
                count=0,
            )
        buckets[key].monthly_total = round(buckets[key].monthly_total + monthly, 2)
        buckets[key].count += 1

    return sorted(buckets.values(), key=lambda b: b.monthly_total, reverse=True)


@router.get("/upcoming", response_model=list[UpcomingItem])
def upcoming(
    days: int = Query(default=30, ge=1, le=365),
    db: Session = Depends(get_db),
) -> list[UpcomingItem]:
    settings = get_settings_row(db)
    today = date.today()
    return _upcoming_items(
        _active_subs(db),
        today,
        today + timedelta(days=days),
        settings.base_currency,
        settings.exchange_rates,
    )


@router.get("/timeline", response_model=list[TimelinePoint])
def timeline(
    months: int = Query(default=12, ge=1, le=36),
    db: Session = Depends(get_db),
) -> list[TimelinePoint]:
    """Projected cash out per calendar month, starting with the current month."""
    settings = get_settings_row(db)
    base, rates = settings.base_currency, settings.exchange_rates

    month_start = date.today().replace(day=1)
    window_end = month_start + relativedelta(months=months) - timedelta(days=1)

    totals: dict[str, float] = defaultdict(float)
    for sub in _active_subs(db):
        amount = convert(float(sub.price), sub.currency, base, rates)
        for occurrence in billing.occurrences_between(
            sub.start_date,
            sub.billing_interval,
            sub.billing_every,
            month_start,
            window_end,
            limit=1200,
        ):
            totals[occurrence.strftime("%Y-%m")] += amount

    points = []
    cursor = month_start
    for _ in range(months):
        key = cursor.strftime("%Y-%m")
        points.append(TimelinePoint(month=key, total=round(totals.get(key, 0.0), 2)))
        cursor += relativedelta(months=1)
    return points


def _active_price_during(
    price_changes: Iterable[PriceChange], current_price: float, year: int, month: int
) -> float:
    """Return the subscription's price that was in effect during (year, month).

    ``price_changes`` is expected to be ordered by ``changed_at`` ascending.
    A ``PriceChange`` row records a move from ``old_price`` to ``new_price`` on
    ``changed_at``. The price during a month is the ``new_price`` of the most
    recent change at or before that month, or ``price_changes[0].old_price`` if
    no change has happened yet this month. When there is no history at all, we
    return the current price.
    """
    changes = list(price_changes)
    if not changes:
        return float(current_price)
    cutoff = date(year, month, 1)
    if changes[0].changed_at.replace(day=1) > cutoff:
        return float(changes[0].old_price)
    active = float(changes[0].old_price)
    for change in changes:
        if change.changed_at.replace(day=1) <= cutoff:
            active = float(change.new_price)
        else:
            break
    return active


def _month_keys(start: date, end: date) -> list[tuple[int, int]]:
    """Inclusive list of (year, month) tuples between start and end months."""
    if end < start:
        return []
    cursor = start.replace(day=1)
    last = end.replace(day=1)
    keys: list[tuple[int, int]] = []
    while cursor <= last:
        keys.append((cursor.year, cursor.month))
        cursor += relativedelta(months=1)
    return keys


@router.get("/spend-history", response_model=SpendHistoryOut)
def spend_history(
    months: int = Query(
        default=12,
        ge=1,
        le=60,
        description="Number of past months to include, ending the month before today.",
    ),
    category_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
) -> SpendHistoryOut:
    """Per-month historical spend in the base currency.

    Each month uses the price that was active at the start of that month
    (resolved from the subscription's price history). The most recent month
    returned is the month before the current one — the current month is still
    in progress and is shown separately by the timeline endpoint.
    """
    settings = get_settings_row(db)
    base, rates = settings.base_currency, settings.exchange_rates

    query = select(Subscription)
    if category_id is not None:
        query = query.where(Subscription.category_id == category_id)
    subs = list(db.scalars(query).unique().all())

    today = date.today()
    this_month_start = today.replace(day=1)
    # The most recent completed month is the day before this one started.
    end = this_month_start - timedelta(days=1)
    start = (end - relativedelta(months=months - 1)).replace(day=1)

    keys = _month_keys(start, end)
    totals: dict[tuple[int, int], float] = defaultdict(float)
    counts: dict[tuple[int, int], set[int]] = defaultdict(set)
    for sub in subs:
        for (year, month) in keys:
            price = _active_price_during(
                sub.price_changes, sub.price, year, month
            )
            if price <= 0:
                continue
            # Only count months at or after the subscription's start date.
            if date(year, month, 1) < sub.start_date.replace(day=1):
                continue
            monthly = convert(
                billing.monthly_cost(price, sub.billing_interval, sub.billing_every),
                sub.currency,
                base,
                rates,
            )
            totals[(year, month)] += monthly
            counts[(year, month)].add(sub.id)

    points: list[SpendHistoryPoint] = []
    for (year, month) in keys:
        total = round(totals.get((year, month), 0.0), 2)
        points.append(
            SpendHistoryPoint(
                month=f"{year:04d}-{month:02d}",
                total=total,
                subscription_count=len(counts.get((year, month), set())),
            )
        )

    values = [p.total for p in points]
    if values:
        average_monthly = round(sum(values) / len(values), 2)
        recent_window = values[-3:] if len(values) >= 3 else values
        average_recent = round(sum(recent_window) / len(recent_window), 2)
        first_nonzero = next((v for v in values if v > 0), 0.0)
        if first_nonzero > 0:
            change_pct = round((average_recent - first_nonzero) / first_nonzero * 100, 1)
        else:
            change_pct = 0.0
    else:
        average_monthly = 0.0
        average_recent = 0.0
        change_pct = 0.0

    if points:
        start_month = points[0].month
        end_month = points[-1].month
    else:
        start_month = start.strftime("%Y-%m")
        end_month = end.strftime("%Y-%m")

    return SpendHistoryOut(
        base_currency=base,
        start_month=start_month,
        end_month=end_month,
        average_monthly=average_monthly,
        average_recent=average_recent,
        change_pct=change_pct,
        points=points,
    )


@router.get("/calendar", response_model=CalendarOut)
def calendar(
    year: int = Query(ge=1970, le=2100),
    month: int = Query(ge=1, le=12),
    db: Session = Depends(get_db),
) -> CalendarOut:
    settings = get_settings_row(db)
    first = date(year, month, 1)
    last = first + relativedelta(months=1) - timedelta(days=1)

    items = _upcoming_items(
        _active_subs(db), first, last, settings.base_currency, settings.exchange_rates
    )
    by_day: dict[date, list[UpcomingItem]] = defaultdict(list)
    for item in items:
        by_day[item.date].append(item)

    days = [
        CalendarDay(date=d, items=day_items) for d, day_items in sorted(by_day.items())
    ]
    return CalendarOut(year=year, month=month, days=days)


@router.get("/price-creep", response_model=PriceCreepOut)
def price_creep(db: Session = Depends(get_db)) -> PriceCreepOut:
    """Per-subscription price-creep impact and the total annual cost of price hikes.

    Only subscriptions with at least one recorded price change contribute to the
    totals. Each item reports the difference between the current annual cost and
    what the annual cost would have been at the very first recorded price, both
    normalized into the instance's base currency.
    """
    settings = get_settings_row(db)
    base, rates = settings.base_currency, settings.exchange_rates

    items: list[PriceCreepItem] = []
    for sub in db.scalars(select(Subscription)).unique().all():
        if not sub.price_changes:
            continue
        first = sub.price_changes[0]
        first_price = float(first.old_price)
        current_price = float(sub.price)
        first_monthly = billing.monthly_cost(
            first_price, sub.billing_interval, sub.billing_every
        )
        current_monthly = billing.monthly_cost(
            current_price, sub.billing_interval, sub.billing_every
        )
        first_annual = first_monthly * 12
        current_annual = current_monthly * 12
        first_base = convert(first_annual, sub.currency, base, rates)
        current_base = convert(current_annual, sub.currency, base, rates)
        impact = round(current_base - first_base, 2)
        if impact <= 0:
            # Decreases count as a win, not a creep; report them separately later.
            continue
        percent = (
            round((current_price - first_price) / first_price * 100, 1)
            if first_price > 0
            else 0.0
        )
        items.append(
            PriceCreepItem(
                subscription_id=sub.id,
                name=sub.name,
                category=sub.category,
                currency=sub.currency,
                first_price=first_price,
                current_price=current_price,
                first_annual_cost=round(first_base, 2),
                current_annual_cost=round(current_base, 2),
                annual_impact=impact,
                percent_change=percent,
                change_count=len(sub.price_changes),
                last_changed_at=sub.price_changes[-1].changed_at,
                base_currency=base,
            )
        )

    items.sort(key=lambda i: i.annual_impact, reverse=True)
    total_impact = round(sum(i.annual_impact for i in items), 2)
    return PriceCreepOut(
        base_currency=base,
        total_annual_impact=total_impact,
        hiked_count=len(items),
        biggest_hike=items[0] if items else None,
        items=items,
    )
