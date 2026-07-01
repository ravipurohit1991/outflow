from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import (
    Category,
    PriceChange,
    Subscription,
    SubscriptionStatus,
)
from ..schemas import SubscriptionCreate, SubscriptionOut, SubscriptionUpdate
from ..seed import get_settings_row
from ..services import billing
from ..services.currency import convert

router = APIRouter(prefix="/api/subscriptions", tags=["subscriptions"])

SORT_OPTIONS = {"next_renewal", "name", "price", "created"}


def to_out(
    sub: Subscription, base_currency: str, rates: dict[str, float]
) -> SubscriptionOut:
    price = float(sub.price)
    monthly = billing.monthly_cost(price, sub.billing_interval, sub.billing_every)
    next_date = None
    if sub.status == SubscriptionStatus.active:
        next_date = billing.next_renewal(
            sub.start_date, sub.billing_interval, sub.billing_every, date.today()
        )
    return SubscriptionOut(
        id=sub.id,
        name=sub.name,
        url=sub.url,
        price=price,
        currency=sub.currency,
        billing_every=sub.billing_every,
        billing_interval=sub.billing_interval,
        start_date=sub.start_date,
        status=sub.status,
        payment_method=sub.payment_method,
        notes=sub.notes,
        category_id=sub.category_id,
        category=sub.category,
        created_at=sub.created_at,
        next_renewal=next_date,
        monthly_cost=round(monthly, 2),
        yearly_cost=round(monthly * 12, 2),
        monthly_cost_base=round(
            convert(monthly, sub.currency, base_currency, rates), 2
        ),
        base_currency=base_currency,
        price_history=sub.price_changes,
    )


def _get_or_404(db: Session, subscription_id: int) -> Subscription:
    sub = db.get(Subscription, subscription_id)
    if sub is None:
        raise HTTPException(status_code=404, detail="Subscription not found")
    return sub


def _check_category(db: Session, category_id: int | None) -> None:
    if category_id is not None and db.get(Category, category_id) is None:
        raise HTTPException(status_code=422, detail="Category does not exist")


@router.get("", response_model=list[SubscriptionOut])
def list_subscriptions(
    status: SubscriptionStatus | None = None,
    category_id: int | None = None,
    search: str | None = Query(default=None, max_length=120),
    sort: str = Query(default="next_renewal"),
    db: Session = Depends(get_db),
) -> list[SubscriptionOut]:
    if sort not in SORT_OPTIONS:
        raise HTTPException(
            status_code=422, detail=f"sort must be one of {sorted(SORT_OPTIONS)}"
        )

    query = select(Subscription)
    if status is not None:
        query = query.where(Subscription.status == status)
    if category_id is not None:
        query = query.where(Subscription.category_id == category_id)
    if search:
        escaped = search.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        query = query.where(Subscription.name.ilike(f"%{escaped}%", escape="\\"))

    settings = get_settings_row(db)
    items = [
        to_out(s, settings.base_currency, settings.exchange_rates)
        for s in db.scalars(query).unique().all()
    ]

    if sort == "name":
        items.sort(key=lambda s: s.name.lower())
    elif sort == "price":
        items.sort(key=lambda s: s.monthly_cost_base, reverse=True)
    elif sort == "created":
        items.sort(key=lambda s: s.created_at, reverse=True)
    else:  # next_renewal: active subs first, soonest renewal first
        items.sort(
            key=lambda s: (
                s.next_renewal is None,
                s.next_renewal or date.max,
                s.name.lower(),
            )
        )
    return items


@router.post("", response_model=SubscriptionOut, status_code=201)
def create_subscription(
    body: SubscriptionCreate, db: Session = Depends(get_db)
) -> SubscriptionOut:
    _check_category(db, body.category_id)
    sub = Subscription(**body.model_dump())
    db.add(sub)
    db.commit()
    db.refresh(sub)
    settings = get_settings_row(db)
    return to_out(sub, settings.base_currency, settings.exchange_rates)


@router.get("/{subscription_id}", response_model=SubscriptionOut)
def get_subscription(
    subscription_id: int, db: Session = Depends(get_db)
) -> SubscriptionOut:
    sub = _get_or_404(db, subscription_id)
    settings = get_settings_row(db)
    return to_out(sub, settings.base_currency, settings.exchange_rates)


@router.put("/{subscription_id}", response_model=SubscriptionOut)
def update_subscription(
    subscription_id: int, body: SubscriptionUpdate, db: Session = Depends(get_db)
) -> SubscriptionOut:
    sub = _get_or_404(db, subscription_id)
    _check_category(db, body.category_id)

    old_price = float(sub.price)
    if abs(old_price - body.price) >= 0.005 and sub.currency == body.currency.upper():
        db.add(
            PriceChange(
                subscription_id=sub.id,
                old_price=old_price,
                new_price=body.price,
                changed_at=date.today(),
            )
        )

    for field, value in body.model_dump().items():
        setattr(sub, field, value)
    db.commit()
    db.refresh(sub)
    settings = get_settings_row(db)
    return to_out(sub, settings.base_currency, settings.exchange_rates)


@router.delete("/{subscription_id}", status_code=204)
def delete_subscription(
    subscription_id: int, db: Session = Depends(get_db)
) -> Response:
    sub = _get_or_404(db, subscription_id)
    db.delete(sub)
    db.commit()
    return Response(status_code=204)
