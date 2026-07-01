"""Billing-cycle math.

All occurrence dates are anchored to the subscription's start date, so a
subscription started on Jan 31 renews on the last day of short months
(Feb 28/29) but returns to the 31st in months that have one. This matches
how real billing systems behave.
"""

from datetime import date, timedelta

from dateutil.relativedelta import relativedelta

from ..models import BillingInterval

DAYS_PER_YEAR = 365.25


def occurrence_at(start: date, interval: BillingInterval, every: int, k: int) -> date:
    """The k-th billing date (k=0 is the start date itself)."""
    if k < 0:
        raise ValueError("occurrence index must be >= 0")
    n = every * k
    if interval == BillingInterval.day:
        return start + timedelta(days=n)
    if interval == BillingInterval.week:
        return start + timedelta(weeks=n)
    if interval == BillingInterval.month:
        return start + relativedelta(months=n)
    return start + relativedelta(years=n)


def first_index_on_or_after(
    start: date, interval: BillingInterval, every: int, target: date
) -> int:
    """Smallest k such that occurrence_at(k) >= target."""
    if target <= start:
        return 0
    if interval in (BillingInterval.day, BillingInterval.week):
        step_days = every * (1 if interval == BillingInterval.day else 7)
        return -(-(target - start).days // step_days)  # ceil division

    if interval == BillingInterval.month:
        approx_units = (target.year - start.year) * 12 + (target.month - start.month)
    else:
        approx_units = target.year - start.year
    k = max(0, approx_units // every - 1)
    while occurrence_at(start, interval, every, k) < target:
        k += 1
    return k


def next_renewal(
    start: date, interval: BillingInterval, every: int, today: date
) -> date:
    """Next billing date on or after `today`."""
    k = first_index_on_or_after(start, interval, every, today)
    return occurrence_at(start, interval, every, k)


def occurrences_between(
    start: date,
    interval: BillingInterval,
    every: int,
    lo: date,
    hi: date,
    limit: int = 400,
) -> list[date]:
    """All billing dates within [lo, hi], capped at `limit` entries."""
    if hi < lo:
        return []
    out: list[date] = []
    k = first_index_on_or_after(start, interval, every, lo)
    while len(out) < limit:
        occ = occurrence_at(start, interval, every, k)
        if occ > hi:
            break
        out.append(occ)
        k += 1
    return out


def monthly_cost(price: float, interval: BillingInterval, every: int) -> float:
    """Cost normalized to a calendar month (365.25-day year)."""
    if interval == BillingInterval.day:
        return price * DAYS_PER_YEAR / 12 / every
    if interval == BillingInterval.week:
        return price * DAYS_PER_YEAR / 7 / 12 / every
    if interval == BillingInterval.month:
        return price / every
    return price / 12 / every


def yearly_cost(price: float, interval: BillingInterval, every: int) -> float:
    return monthly_cost(price, interval, every) * 12
