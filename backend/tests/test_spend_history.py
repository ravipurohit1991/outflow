"""Tests for the historical /api/analytics/spend-history endpoint.

These tests build subscriptions directly through the ORM so we can anchor a
sub's ``start_date`` in the past and seed ``PriceChange`` rows at known dates.
The conftest fixture wipes the library before each test, so the only rows we
insert are ours.
"""

from datetime import date, timedelta

import pytest
from dateutil.relativedelta import relativedelta
from sqlalchemy import delete

from app.database import SessionLocal
from app.models import Category, PriceChange, Subscription, SubscriptionStatus


def _wipe():
    with SessionLocal() as db:
        db.execute(delete(PriceChange))
        db.execute(delete(Subscription))
        db.execute(delete(Category).where(Category.name.in_(("Music", "Food"))))
        db.commit()


def _insert_sub(
    *,
    name: str,
    price: float,
    currency: str = "USD",
    billing_every: int = 1,
    billing_interval: str = "month",
    start_date: date,
    status: SubscriptionStatus = SubscriptionStatus.active,
    category_id: int | None = None,
) -> int:
    with SessionLocal() as db:
        sub = Subscription(
            name=name,
            price=price,
            currency=currency,
            billing_every=billing_every,
            billing_interval=billing_interval,
            start_date=start_date,
            status=status,
            category_id=category_id,
        )
        db.add(sub)
        db.commit()
        db.refresh(sub)
        return sub.id


def _add_change(subscription_id: int, old: float, new: float, changed_at: date) -> None:
    with SessionLocal() as db:
        db.add(
            PriceChange(
                subscription_id=subscription_id,
                old_price=old,
                new_price=new,
                changed_at=changed_at,
            )
        )
        db.commit()


def _make_category(name: str, color: str = "#AABBCC") -> int:
    with SessionLocal() as db:
        cat = Category(name=name, color=color)
        db.add(cat)
        db.commit()
        db.refresh(cat)
        return cat.id


@pytest.fixture()
def library():
    """Each test gets a clean DB; we register an explicit teardown for safety."""
    _wipe()
    yield
    _wipe()


# --------------------------------------------------------------------- empty


def test_spend_history_empty_library(client, library):
    response = client.get("/api/analytics/spend-history").json()
    assert response["base_currency"] == "USD"
    # Default window is 12 months ending the month before today. The first
    # point's month is the day-before-today minus 11 calendar months.
    today = date.today()
    end = today.replace(day=1) - timedelta(days=1)
    expected_start = (end - relativedelta(months=11)).replace(day=1)
    assert response["start_month"] == expected_start.strftime("%Y-%m")
    assert response["end_month"] == end.strftime("%Y-%m")
    assert len(response["points"]) == 12
    assert all(point["total"] == 0.0 for point in response["points"])
    assert all(point["subscription_count"] == 0 for point in response["points"])
    assert response["average_monthly"] == 0.0
    assert response["average_recent"] == 0.0
    assert response["change_pct"] == 0.0


# --------------------------------------------------------------- single sub


def test_spend_history_single_sub_no_history(client, library):
    today = date.today()
    # A sub that started two years ago must contribute to every month in the
    # default 12-month window. Use mid-month so start_date.day is not 1.
    start = date(today.year - 2, today.month, 15)
    _insert_sub(name="Stable", price=10.0, start_date=start)

    response = client.get(
        "/api/analytics/spend-history", params={"months": 12}
    ).json()

    assert response["base_currency"] == "USD"
    assert len(response["points"]) == 12
    # All 12 months are within the sub's life, so every month should be $10.
    assert all(point["total"] == pytest.approx(10.0) for point in response["points"])
    assert all(point["subscription_count"] == 1 for point in response["points"])
    assert response["average_monthly"] == pytest.approx(10.0)
    assert response["average_recent"] == pytest.approx(10.0)
    assert response["change_pct"] == 0.0


def test_spend_history_excludes_months_before_start(client, library):
    today = date.today()
    this_month = today.replace(day=1)
    # Sub started 2 months ago. In a 6-month window, the sub only contributes
    # to the 2 most recent months; the 4 earlier months should be $0.
    start = (this_month - relativedelta(months=2)).replace(day=1)
    _insert_sub(name="Recent", price=15.0, start_date=start)

    response = client.get(
        "/api/analytics/spend-history", params={"months": 6}
    ).json()
    assert len(response["points"]) == 6
    # Map points by month string and look at which months fall before/after
    # the sub's start.
    start_key = start.strftime("%Y-%m")
    before = [p for p in response["points"] if p["month"] < start_key]
    after = [p for p in response["points"] if p["month"] >= start_key]
    assert len(before) == 4, f"expected 4 months before start, got {len(before)}"
    assert len(after) == 2, f"expected 2 months at/after start, got {len(after)}"
    assert all(p["total"] == 0.0 for p in before)
    assert all(p["total"] == pytest.approx(15.0) for p in after)


# ------------------------------------------------------------- price hikes


def test_spend_history_interpolates_price_changes(client, library):
    today = date.today()
    this_month = today.replace(day=1)
    # Sub started 30 months ago, with two hikes.
    start = (this_month - relativedelta(months=30)).replace(day=1)
    sub_id = _insert_sub(name="Hikey", price=30.0, start_date=start)
    # First change: 10 -> 20, 18 months ago.
    first_change = (this_month - relativedelta(months=18)).replace(day=1)
    _add_change(sub_id, 10.0, 20.0, first_change)
    # Second change: 20 -> 30, 6 months ago.
    second_change = (this_month - relativedelta(months=6)).replace(day=1)
    _add_change(sub_id, 20.0, 30.0, second_change)

    response = client.get(
        "/api/analytics/spend-history", params={"months": 24}
    ).json()
    assert len(response["points"]) == 24
    # Look up per-month totals by month string so the test is robust to where
    # "today" lands in the calendar.
    by_month = {p["month"]: p["total"] for p in response["points"]}
    first_change_key = first_change.strftime("%Y-%m")
    second_change_key = second_change.strftime("%Y-%m")
    start_key = start.strftime("%Y-%m")
    earlier_months = [
        m for m in by_month if start_key <= m < first_change_key
    ]
    between_months = [
        m for m in by_month if first_change_key <= m < second_change_key
    ]
    later_months = [m for m in by_month if m >= second_change_key]
    assert earlier_months, "expected at least one month before the first change"
    assert between_months, "expected at least one month between the two changes"
    assert later_months, "expected at least one month after the second change"
    assert all(by_month[m] == pytest.approx(10.0) for m in earlier_months)
    assert all(by_month[m] == pytest.approx(20.0) for m in between_months)
    assert all(by_month[m] == pytest.approx(30.0) for m in later_months)
    # Recent average should match the current price; the change_pct compares the
    # recent average to the first non-zero month ($10), so it should be 200%.
    assert response["average_recent"] == pytest.approx(30.0)
    assert response["change_pct"] == pytest.approx(200.0, abs=0.1)


# ----------------------------------------------------- windows & currency


def test_spend_history_excludes_current_month(client, library):
    today = date.today()
    this_month = today.replace(day=1)
    start = (this_month - relativedelta(months=5)).replace(day=1)
    _insert_sub(name="Already here", price=5.0, start_date=start)

    response = client.get(
        "/api/analytics/spend-history", params={"months": 3}
    ).json()
    assert len(response["points"]) == 3
    # The window ends the month before today, so the current month is excluded.
    assert response["end_month"] < today.strftime("%Y-%m")
    # Every month in the window is within the sub's life, so $5 each.
    assert all(p["total"] == pytest.approx(5.0) for p in response["points"])


def test_spend_history_window_respects_months_param(client, library):
    today = date.today()
    this_month = today.replace(day=1)
    start = (this_month - relativedelta(months=23)).replace(day=1)
    _insert_sub(name="Long-timer", price=7.0, start_date=start)

    for n in (1, 6, 12, 24):
        response = client.get(
            "/api/analytics/spend-history", params={"months": n}
        ).json()
        assert len(response["points"]) == n, f"expected {n} points for months={n}"


def test_spend_history_currency_conversion(client, library, monkeypatch):
    # Switch the base currency to EUR with a 2:1 USD->EUR rate.
    client.put(
        "/api/settings",
        json={"base_currency": "EUR", "exchange_rates": {"USD": 1.0, "EUR": 2.0}},
    )
    today = date.today()
    this_month = today.replace(day=1)
    start = (this_month - relativedelta(months=3)).replace(day=1)
    _insert_sub(name="USD sub", price=10.0, currency="USD", start_date=start)

    response = client.get(
        "/api/analytics/spend-history", params={"months": 3}
    ).json()
    assert response["base_currency"] == "EUR"
    # 10 USD * 2 = 20 EUR per month.
    assert all(p["total"] == pytest.approx(20.0) for p in response["points"])
    # Restore the default base currency for downstream tests.
    client.put(
        "/api/settings",
        json={"base_currency": "USD", "exchange_rates": {"USD": 1.0, "EUR": 0.92}},
    )


def test_spend_history_paused_sub_still_counted_in_window(client, library):
    """A sub that was paused in the past is still recorded for months when it
    was active. This matches how Outflow treats price history: past truth is
    preserved regardless of the current status."""
    today = date.today()
    this_month = today.replace(day=1)
    start = (this_month - relativedelta(months=4)).replace(day=1)
    _insert_sub(
        name="On sabbatical",
        price=8.0,
        start_date=start,
        status=SubscriptionStatus.paused,
    )

    response = client.get(
        "/api/analytics/spend-history", params={"months": 3}
    ).json()
    # The sub has been alive for every month in the window, so its price still
    # contributes to the historical totals regardless of current status.
    assert all(p["total"] == pytest.approx(8.0) for p in response["points"])
    assert all(p["subscription_count"] == 1 for p in response["points"])


# ----------------------------------------------------------- category filter


def test_spend_history_category_scoping(client, library):
    today = date.today()
    this_month = today.replace(day=1)
    start = (this_month - relativedelta(months=3)).replace(day=1)
    cat_music = _make_category("Music")
    cat_food = _make_category("Food")
    _insert_sub(name="Spotify", price=10.0, start_date=start, category_id=cat_music)
    _insert_sub(name="Apple Music", price=12.0, start_date=start, category_id=cat_music)
    _insert_sub(name="Hello Fresh", price=60.0, start_date=start, category_id=cat_food)

    music_only = client.get(
        "/api/analytics/spend-history",
        params={"months": 3, "category_id": cat_music},
    ).json()
    food_only = client.get(
        "/api/analytics/spend-history",
        params={"months": 3, "category_id": cat_food},
    ).json()
    all_cats = client.get(
        "/api/analytics/spend-history", params={"months": 3}
    ).json()

    assert all(p["total"] == pytest.approx(22.0) for p in music_only["points"])
    assert all(p["subscription_count"] == 2 for p in music_only["points"])
    assert all(p["total"] == pytest.approx(60.0) for p in food_only["points"])
    assert all(p["subscription_count"] == 1 for p in food_only["points"])
    assert all(p["total"] == pytest.approx(82.0) for p in all_cats["points"])
    assert all(p["subscription_count"] == 3 for p in all_cats["points"])


# ------------------------------------------------------------- validation


def test_spend_history_validates_months_param(client, library):
    # 0 and 61 should be rejected by the FastAPI Query bounds.
    assert client.get("/api/analytics/spend-history", params={"months": 0}).status_code == 422
    assert client.get("/api/analytics/spend-history", params={"months": 61}).status_code == 422


# ----------------------------------------------------- internal helper test


def test_spend_history_requires_auth_when_enabled(client, library, monkeypatch):
    monkeypatch.setenv("OUTFLOW_PASSWORD", "history-test-pass")
    assert client.get("/api/analytics/spend-history").status_code == 401
