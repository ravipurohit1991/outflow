from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Category, Subscription
from ..schemas import CategoryCreate, CategoryOut, CategoryUpdate

router = APIRouter(prefix="/api/categories", tags=["categories"])


def _get_or_404(db: Session, category_id: int) -> Category:
    category = db.get(Category, category_id)
    if category is None:
        raise HTTPException(status_code=404, detail="Category not found")
    return category


def _name_taken(db: Session, name: str, exclude_id: int | None = None) -> bool:
    query = select(Category).where(func.lower(Category.name) == name.lower())
    if exclude_id is not None:
        query = query.where(Category.id != exclude_id)
    return db.scalars(query).first() is not None


@router.get("", response_model=list[CategoryOut])
def list_categories(db: Session = Depends(get_db)) -> list[Category]:
    return list(db.scalars(select(Category).order_by(Category.name)).all())


@router.post("", response_model=CategoryOut, status_code=201)
def create_category(body: CategoryCreate, db: Session = Depends(get_db)) -> Category:
    if _name_taken(db, body.name):
        raise HTTPException(
            status_code=409, detail="A category with that name already exists"
        )
    category = Category(name=body.name, color=body.color)
    db.add(category)
    db.commit()
    db.refresh(category)
    return category


@router.put("/{category_id}", response_model=CategoryOut)
def update_category(
    category_id: int, body: CategoryUpdate, db: Session = Depends(get_db)
) -> Category:
    category = _get_or_404(db, category_id)
    if body.name is not None:
        name = body.name.strip()
        if not name:
            raise HTTPException(status_code=422, detail="name cannot be empty")
        if _name_taken(db, name, exclude_id=category_id):
            raise HTTPException(
                status_code=409, detail="A category with that name already exists"
            )
        category.name = name
    if body.color is not None:
        category.color = body.color
    db.commit()
    db.refresh(category)
    return category


@router.delete("/{category_id}", status_code=204)
def delete_category(category_id: int, db: Session = Depends(get_db)) -> Response:
    category = _get_or_404(db, category_id)
    # Subscriptions keep existing, just uncategorized.
    db.execute(
        update(Subscription)
        .where(Subscription.category_id == category_id)
        .values(category_id=None)
    )
    db.delete(category)
    db.commit()
    return Response(status_code=204)
