"""CSV export and import."""

import csv
import io
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import BillingInterval, Category, Subscription, SubscriptionStatus
from ..schemas import ImportResult
from ..seed import IMPORT_PALETTE, get_settings_row

router = APIRouter(prefix="/api", tags=["import-export"])

COLUMNS = [
    "name",
    "price",
    "currency",
    "billing_every",
    "billing_interval",
    "start_date",
    "category",
    "status",
    "url",
    "payment_method",
    "notes",
]

INTERVAL_ALIASES = {
    "day": "day",
    "daily": "day",
    "week": "week",
    "weekly": "week",
    "month": "month",
    "monthly": "month",
    "year": "year",
    "yearly": "year",
    "annual": "year",
    "annually": "year",
}

MAX_UPLOAD_BYTES = 5 * 1024 * 1024


def _guard_formula(value: str) -> str:
    """Blunt spreadsheet-formula-injection guard for exported cells."""
    if value and value[0] in "=+-@":
        return f"'{value}"
    return value


def _unguard_formula(value: str) -> str:
    if len(value) >= 2 and value[0] == "'" and value[1] in "=+-@":
        return value[1:]
    return value


@router.get("/export/csv")
def export_csv(db: Session = Depends(get_db)) -> StreamingResponse:
    buffer = io.StringIO()
    writer = csv.writer(buffer, lineterminator="\n")
    writer.writerow(COLUMNS)
    for sub in (
        db.scalars(select(Subscription).order_by(Subscription.name)).unique().all()
    ):
        writer.writerow(
            [
                _guard_formula(sub.name),
                f"{float(sub.price):.2f}",
                sub.currency,
                sub.billing_every,
                sub.billing_interval.value,
                sub.start_date.isoformat(),
                _guard_formula(sub.category.name) if sub.category else "",
                sub.status.value,
                sub.url or "",
                _guard_formula(sub.payment_method or ""),
                _guard_formula(sub.notes or ""),
            ]
        )
    buffer.seek(0)
    filename = f"outflow-export-{date.today().isoformat()}.csv"
    return StreamingResponse(
        iter([buffer.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


def _get_or_create_category(db: Session, name: str, cache: dict[str, int]) -> int:
    key = name.lower()
    if key in cache:
        return cache[key]
    existing = db.scalars(
        select(Category).where(func.lower(Category.name) == key)
    ).first()
    if existing is None:
        color = IMPORT_PALETTE[len(cache) % len(IMPORT_PALETTE)]
        existing = Category(name=name[:60], color=color)
        db.add(existing)
        db.flush()
    cache[key] = existing.id
    return existing.id


@router.post("/import/csv", response_model=ImportResult)
async def import_csv(file: UploadFile, db: Session = Depends(get_db)) -> ImportResult:
    raw = await file.read()
    if len(raw) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="CSV file is larger than 5 MB")
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise HTTPException(status_code=400, detail="File must be UTF-8 encoded CSV")

    reader = csv.DictReader(io.StringIO(text))
    if not reader.fieldnames or "name" not in [
        f.strip().lower() for f in reader.fieldnames
    ]:
        raise HTTPException(
            status_code=400,
            detail='CSV needs a header row with at least "name" and "price" columns',
        )

    settings = get_settings_row(db)
    category_cache: dict[str, int] = {}
    imported = 0
    skipped: list[str] = []

    for line_number, row in enumerate(reader, start=2):
        cells = {(k or "").strip().lower(): (v or "").strip() for k, v in row.items()}
        name = _unguard_formula(cells.get("name", ""))
        if not name:
            skipped.append(f"row {line_number}: missing name")
            continue
        try:
            price = float(cells.get("price", ""))
            if not (0 < price <= 1_000_000):
                raise ValueError
        except ValueError:
            skipped.append(f"row {line_number}: price must be a positive number")
            continue

        interval_raw = (cells.get("billing_interval") or "month").lower()
        interval = INTERVAL_ALIASES.get(interval_raw)
        if interval is None:
            skipped.append(
                f"row {line_number}: unknown billing interval '{interval_raw}'"
            )
            continue

        try:
            every = int(cells.get("billing_every") or 1)
            if not (1 <= every <= 120):
                raise ValueError
        except ValueError:
            skipped.append(
                f"row {line_number}: billing_every must be a whole number from 1 to 120"
            )
            continue

        start_raw = cells.get("start_date") or date.today().isoformat()
        try:
            start = date.fromisoformat(start_raw)
        except ValueError:
            skipped.append(f"row {line_number}: start_date must be YYYY-MM-DD")
            continue

        status_raw = (cells.get("status") or "active").lower()
        if status_raw not in SubscriptionStatus.__members__:
            skipped.append(
                f"row {line_number}: status must be active, paused or canceled"
            )
            continue

        currency = (cells.get("currency") or settings.base_currency).upper()[:3]
        category_name = _unguard_formula(cells.get("category", ""))
        category_id = (
            _get_or_create_category(db, category_name, category_cache)
            if category_name
            else None
        )

        db.add(
            Subscription(
                name=name[:120],
                price=round(price, 2),
                currency=currency,
                billing_every=every,
                billing_interval=BillingInterval(interval),
                start_date=start,
                status=SubscriptionStatus(status_raw),
                url=(cells.get("url") or None),
                payment_method=_unguard_formula(cells.get("payment_method", ""))[:80]
                or None,
                notes=_unguard_formula(cells.get("notes", ""))[:2000] or None,
                category_id=category_id,
            )
        )
        imported += 1

    db.commit()
    return ImportResult(imported=imported, skipped=skipped[:50])
