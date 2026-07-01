from datetime import date

import pytest

from app.models import BillingInterval
from app.services import billing
from app.services.currency import convert


class TestOccurrences:
    def test_monthly_anchored_to_start_day(self):
        start = date(2025, 1, 31)
        assert billing.occurrence_at(start, BillingInterval.month, 1, 1) == date(
            2025, 2, 28
        )
        # Anchoring means March gets its 31st back (not carried-forward Feb 28).
        assert billing.occurrence_at(start, BillingInterval.month, 1, 2) == date(
            2025, 3, 31
        )

    def test_leap_year_february(self):
        start = date(2024, 2, 29)
        assert billing.occurrence_at(start, BillingInterval.year, 1, 1) == date(
            2025, 2, 28
        )
        assert billing.occurrence_at(start, BillingInterval.year, 1, 4) == date(
            2028, 2, 29
        )

    def test_weekly_step(self):
        start = date(2026, 6, 1)
        assert billing.occurrence_at(start, BillingInterval.week, 2, 3) == date(
            2026, 7, 13
        )


class TestNextRenewal:
    def test_today_counts_as_renewal_day(self):
        today = date(2026, 7, 2)
        start = date(2026, 6, 2)
        assert billing.next_renewal(start, BillingInterval.month, 1, today) == today

    def test_future_start_returns_start(self):
        today = date(2026, 7, 2)
        start = date(2026, 8, 15)
        assert billing.next_renewal(start, BillingInterval.month, 1, today) == start

    def test_every_three_months(self):
        start = date(2025, 1, 10)
        today = date(2026, 7, 2)
        # Cycle: Jan 10, Apr 10, Jul 10, Oct 10...
        assert billing.next_renewal(start, BillingInterval.month, 3, today) == date(
            2026, 7, 10
        )

    def test_daily_long_history(self):
        start = date(2015, 3, 14)
        today = date(2026, 7, 2)
        renewal = billing.next_renewal(start, BillingInterval.day, 30, today)
        assert renewal >= today
        assert (renewal - start).days % 30 == 0

    def test_yearly(self):
        start = date(2023, 9, 5)
        today = date(2026, 7, 2)
        assert billing.next_renewal(start, BillingInterval.year, 1, today) == date(
            2026, 9, 5
        )


class TestOccurrencesBetween:
    def test_weekly_in_july_2026(self):
        start = date(2026, 6, 3)  # a Wednesday
        occurrences = billing.occurrences_between(
            start, BillingInterval.week, 1, date(2026, 7, 1), date(2026, 7, 31)
        )
        assert occurrences == [
            date(2026, 7, 1),
            date(2026, 7, 8),
            date(2026, 7, 15),
            date(2026, 7, 22),
            date(2026, 7, 29),
        ]

    def test_empty_window(self):
        start = date(2026, 1, 1)
        assert (
            billing.occurrences_between(
                start, BillingInterval.month, 1, date(2026, 7, 10), date(2026, 7, 20)
            )
            == []
        )

    def test_inverted_window(self):
        start = date(2026, 1, 1)
        assert (
            billing.occurrences_between(
                start, BillingInterval.month, 1, date(2026, 7, 20), date(2026, 7, 10)
            )
            == []
        )


class TestCosts:
    def test_monthly_passthrough(self):
        assert billing.monthly_cost(9.99, BillingInterval.month, 1) == pytest.approx(
            9.99
        )

    def test_yearly_divided(self):
        assert billing.monthly_cost(120, BillingInterval.year, 1) == pytest.approx(10.0)

    def test_weekly_uses_real_year(self):
        # 52.18 weeks per year, not 52.
        assert billing.monthly_cost(10, BillingInterval.week, 1) == pytest.approx(
            43.48, abs=0.01
        )

    def test_every_six_months(self):
        assert billing.monthly_cost(600, BillingInterval.month, 6) == pytest.approx(
            100.0
        )

    def test_yearly_cost_is_twelve_months(self):
        assert billing.yearly_cost(10, BillingInterval.month, 1) == pytest.approx(120.0)


class TestCurrency:
    RATES = {"USD": 1.0, "EUR": 0.92, "GBP": 0.78}

    def test_identity(self):
        assert convert(10, "USD", "USD", self.RATES) == 10

    def test_eur_to_usd(self):
        assert convert(9.2, "EUR", "USD", self.RATES) == pytest.approx(10.0)

    def test_cross_rate(self):
        assert convert(92, "EUR", "GBP", self.RATES) == pytest.approx(78.0)

    def test_unknown_currency_passes_through(self):
        assert convert(10, "XXX", "USD", self.RATES) == 10
