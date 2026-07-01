"""First-run bootstrap (settings row, default categories) and demo data."""

import secrets
from datetime import date

from dateutil.relativedelta import relativedelta
from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import AppSettings, Category, PriceChange, Subscription
from .services.currency import DEFAULT_RATES

DEFAULT_CATEGORIES: list[tuple[str, str]] = [
    ("Streaming", "#D4756B"),
    ("Music", "#A98CC8"),
    ("Software", "#6E9BC5"),
    ("AI Tools", "#5FB0A5"),
    ("Cloud & Storage", "#64A8B8"),
    ("Gaming", "#8FBF6F"),
    ("Fitness & Health", "#58A87C"),
    ("Food & Delivery", "#D9A554"),
    ("News & Reading", "#C98A5E"),
    ("Utilities & Web", "#93A29B"),
    ("Insurance & Finance", "#CC7B96"),
    ("Other", "#8A8F98"),
]

# Colors handed to categories created on the fly during CSV import.
IMPORT_PALETTE = [color for _, color in DEFAULT_CATEGORIES]


def get_settings_row(db: Session) -> AppSettings:
    settings = db.scalars(select(AppSettings)).first()
    if settings is None:
        settings = AppSettings(
            base_currency="USD",
            exchange_rates=dict(DEFAULT_RATES),
            app_secret=secrets.token_hex(32),
        )
        db.add(settings)
        db.commit()
        db.refresh(settings)
    return settings


def ensure_categories(db: Session) -> None:
    if db.scalars(select(Category)).first() is not None:
        return
    for name, color in DEFAULT_CATEGORIES:
        db.add(Category(name=name, color=color))
    db.commit()


def _day_anchor(months_ago: int, day: int) -> date:
    """A date `months_ago` months back, on the given day of month (<=28)."""
    today = date.today()
    return (today.replace(day=1) - relativedelta(months=months_ago)).replace(day=day)


def create_demo_data(db: Session) -> int:
    """Insert a realistic sample dataset. Assumes the database has no subscriptions."""
    categories = {c.name: c.id for c in db.scalars(select(Category)).all()}

    def cat(name: str) -> int | None:
        return categories.get(name)

    # (name, price, currency, every, interval, months_ago, day, category,
    #  status, payment_method, url, price_history)
    rows = [
        (
            "Netflix Premium",
            24.99,
            "USD",
            1,
            "month",
            26,
            3,
            "Streaming",
            "active",
            "Visa ···· 4242",
            "https://netflix.com",
            [(15.49, 19.99, 20), (19.99, 22.99, 12), (22.99, 24.99, 4)],
        ),
        (
            "Spotify Family",
            19.99,
            "USD",
            1,
            "month",
            18,
            9,
            "Music",
            "active",
            "Visa ···· 4242",
            "https://spotify.com",
            [(16.99, 19.99, 8)],
        ),
        (
            "YouTube Premium",
            13.99,
            "USD",
            1,
            "month",
            10,
            14,
            "Streaming",
            "active",
            "PayPal",
            "https://youtube.com",
            [],
        ),
        (
            "iCloud+ 2TB",
            9.99,
            "USD",
            1,
            "month",
            30,
            1,
            "Cloud & Storage",
            "active",
            "Apple Pay",
            "https://icloud.com",
            [],
        ),
        (
            "ChatGPT Plus",
            20.00,
            "USD",
            1,
            "month",
            14,
            17,
            "AI Tools",
            "active",
            "Amex ···· 1005",
            "https://chat.openai.com",
            [],
        ),
        (
            "Claude Pro",
            20.00,
            "USD",
            1,
            "month",
            9,
            11,
            "AI Tools",
            "active",
            "Amex ···· 1005",
            "https://claude.ai",
            [],
        ),
        (
            "GitHub Copilot",
            10.00,
            "USD",
            1,
            "month",
            22,
            21,
            "Software",
            "active",
            "Visa ···· 4242",
            "https://github.com/features/copilot",
            [],
        ),
        (
            "1Password Families",
            4.99,
            "USD",
            1,
            "month",
            34,
            24,
            "Software",
            "active",
            "Visa ···· 4242",
            "https://1password.com",
            [],
        ),
        (
            "Adobe Creative Cloud",
            59.99,
            "USD",
            1,
            "month",
            15,
            6,
            "Software",
            "active",
            "Mastercard ···· 8833",
            "https://adobe.com",
            [(54.99, 59.99, 6)],
        ),
        (
            "Amazon Prime",
            139.00,
            "USD",
            1,
            "year",
            5,
            15,
            "Other",
            "active",
            "Visa ···· 4242",
            "https://amazon.com",
            [],
        ),
        (
            "Disney+",
            13.99,
            "USD",
            1,
            "month",
            11,
            27,
            "Streaming",
            "paused",
            "PayPal",
            "https://disneyplus.com",
            [],
        ),
        (
            "HBO Max",
            16.99,
            "USD",
            1,
            "month",
            20,
            5,
            "Streaming",
            "canceled",
            "PayPal",
            "https://max.com",
            [],
        ),
        (
            "Iron Works Gym",
            45.00,
            "USD",
            1,
            "month",
            27,
            1,
            "Fitness & Health",
            "active",
            "Debit ···· 2210",
            None,
            [],
        ),
        (
            "Car insurance",
            620.00,
            "USD",
            6,
            "month",
            7,
            12,
            "Insurance & Finance",
            "active",
            "Bank transfer",
            None,
            [],
        ),
        (
            "Hetzner VPS",
            4.51,
            "EUR",
            1,
            "month",
            23,
            20,
            "Cloud & Storage",
            "active",
            "Visa ···· 4242",
            "https://hetzner.com",
            [],
        ),
        (
            "outflow.dev domain",
            15.00,
            "USD",
            1,
            "year",
            19,
            8,
            "Utilities & Web",
            "active",
            "Visa ···· 4242",
            "https://porkbun.com",
            [],
        ),
        (
            "NYT All Access",
            25.00,
            "USD",
            1,
            "month",
            13,
            2,
            "News & Reading",
            "active",
            "Visa ···· 4242",
            "https://nytimes.com",
            [],
        ),
        (
            "Farm veggie box",
            32.00,
            "USD",
            1,
            "week",
            3,
            4,
            "Food & Delivery",
            "active",
            "Debit ···· 2210",
            None,
            [],
        ),
    ]

    created = 0
    for (
        name,
        price,
        currency,
        every,
        interval,
        months_ago,
        day,
        category,
        status,
        payment,
        url,
        history,
    ) in rows:
        sub = Subscription(
            name=name,
            price=price,
            currency=currency,
            billing_every=every,
            billing_interval=interval,
            start_date=_day_anchor(months_ago, day),
            category_id=cat(category),
            status=status,
            payment_method=payment,
            url=url,
            notes=None,
        )
        db.add(sub)
        db.flush()
        for old, new, changed_months_ago in history:
            db.add(
                PriceChange(
                    subscription_id=sub.id,
                    old_price=old,
                    new_price=new,
                    changed_at=_day_anchor(changed_months_ago, day),
                )
            )
        created += 1
    db.commit()
    return created
