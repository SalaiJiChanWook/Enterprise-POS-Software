from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from .. import auth, crud, models, schemas
from ..database import get_db

router = APIRouter(prefix="/api/products", tags=["Products"])


@router.get("/", response_model=List[schemas.ProductResponse])
def read_products(
    search: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    _: models.User = Depends(auth.get_current_user),
):
    return crud.get_products(db, search=search)


@router.post("/", response_model=schemas.ProductResponse)
def add_product(
    product: schemas.ProductCreate,
    db: Session = Depends(get_db),
    current_admin: models.User = Depends(auth.require_roles("admin")),
):
    return crud.create_product(db, product, actor=current_admin)


@router.patch("/{product_id}/schedule", response_model=schemas.ProductResponse)
def set_product_schedule(
    product_id: int,
    schedule: schemas.ProductScheduleUpdate,
    db: Session = Depends(get_db),
    current_admin: models.User = Depends(auth.require_roles("admin")),
):
    return crud.update_product_schedule(db, product_id=product_id, schedule=schedule, actor=current_admin)


@router.post("/{product_id}/restock", response_model=schemas.ProductResponse)
def restock(
    product_id: int,
    restock_data: schemas.ProductRestock,
    db: Session = Depends(get_db),
    current_admin: models.User = Depends(auth.require_roles("admin")),
):
    return crud.restock_product(db, product_id=product_id, restock_data=restock_data, actor=current_admin)