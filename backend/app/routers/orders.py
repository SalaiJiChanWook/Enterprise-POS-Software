from datetime import date, datetime
import json
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from sqlalchemy.orm import Session, joinedload
from .. import auth, crud, models, schemas
from ..database import get_db

router = APIRouter(prefix="/api/orders", tags=["Orders"])


@router.post("/checkout", response_model=schemas.OrderResponse)
def checkout(
    order: schemas.OrderCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    return crud.process_checkout(db, order, actor=current_user)


@router.post("/purge", response_model=schemas.PurgeOrdersResponse)
def purge_old_orders(
    req: schemas.PurgeOrdersRequest,
    db: Session = Depends(get_db),
    current_admin: models.User = Depends(auth.require_roles("admin")),
):
    if req.confirm_phrase.strip() != "PURGE":
        raise HTTPException(
            status_code=400,
            detail="စာရင်းဖျက်ရန် အတည်ပြုစာသား 'PURGE' ကို တိတိကျကျ ရိုက်ထည့်ပါ။",
        )
    return crud.purge_orders_before_date(db=db, before_date_str=req.before_date, actor=current_admin)


@router.get("/backup.json")
def export_full_backup_json(
    db: Session = Depends(get_db),
    current_admin: models.User = Depends(auth.require_roles("admin")),
):
    products = db.query(models.Product).order_by(models.Product.id.asc()).all()
    orders = (
        db.query(models.Order)
        .options(joinedload(models.Order.items))
        .order_by(models.Order.id.asc())
        .all()
    )
    audit_logs = db.query(models.AuditLog).order_by(models.AuditLog.id.desc()).limit(200).all()

    snapshot = {
        "exported_at_utc": datetime.utcnow().isoformat(),
        "exported_by": current_admin.username,
        "products": [
            {
                "id": p.id,
                "barcode": p.barcode,
                "name": p.name,
                "price": p.price,
                "stock": p.stock,
                "time_restriction_enabled": p.time_restriction_enabled,
                "sale_start_time": p.sale_start_time,
                "sale_end_time": p.sale_end_time,
            }
            for p in products
        ],
        "orders": [
            {
                "id": o.id,
                "receipt_number": o.receipt_number,
                "total_amount": o.total_amount,
                "paid_amount": o.paid_amount,
                "change_amount": o.change_amount,
                "created_at": o.created_at.isoformat(),
                "items": [
                    {
                        "product_id": it.product_id,
                        "product_name": it.product_name,
                        "quantity": it.quantity,
                        "unit_price": it.unit_price,
                        "line_total": it.line_total,
                    }
                    for it in o.items
                ],
            }
            for o in orders
        ],
        "recent_audit_logs": [
            {
                "id": log.id,
                "actor_username": log.actor_username,
                "actor_role": log.actor_role,
                "action": log.action,
                "target_type": log.target_type,
                "target_id": log.target_id,
                "details": log.details,
                "created_at": log.created_at.isoformat(),
            }
            for log in audit_logs
        ],
    }

    crud.write_audit_log(
        db=db,
        actor=current_admin,
        action="SYSTEM_BACKUP_EXPORT",
        target_type="backup",
        target_id="json_snapshot",
        details=f"Exported backup with {len(products)} products and {len(orders)} orders",
    )
    db.commit()

    stamp = datetime.utcnow().strftime("%Y%m%d-%H%M%S")
    payload_str = json.dumps(snapshot, indent=2, ensure_ascii=False)
    return Response(
        content=payload_str,
        media_type="application/json; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="pos-backup-{stamp}.json"'},
    )


@router.get("/daily-report", response_model=schemas.DailySalesSummary)
def daily_report(
    report_date: Optional[date] = Query(default=None, description="YYYY-MM-DD"),
    search: Optional[str] = Query(default=None, description="Receipt number filter"),
    db: Session = Depends(get_db),
    _: models.User = Depends(auth.require_roles("admin")),
):
    return crud.get_daily_sales_report(db=db, target_date=report_date, search=search)


@router.get("/daily-report/export.csv")
def export_daily_report_csv(
    report_date: Optional[date] = Query(default=None, description="YYYY-MM-DD"),
    search: Optional[str] = Query(default=None, description="Receipt number filter"),
    db: Session = Depends(get_db),
    _: models.User = Depends(auth.require_roles("admin")),
):
    csv_text, filename = crud.build_daily_sales_csv(
        db=db,
        target_date=report_date,
        search=search,
    )
    return Response(
        content=csv_text,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/monthly-report", response_model=schemas.MonthlySalesSummary)
def monthly_report(
    year: Optional[int] = Query(default=None, ge=2000, le=2100),
    month: Optional[int] = Query(default=None, ge=1, le=12),
    db: Session = Depends(get_db),
    _: models.User = Depends(auth.require_roles("admin")),
):
    return crud.get_monthly_sales_report(db=db, year=year, month=month)


@router.get("/{receipt_number}", response_model=schemas.OrderResponse)
def get_receipt_detail(
    receipt_number: str,
    db: Session = Depends(get_db),
    _: models.User = Depends(auth.require_roles("admin")),
):
    return crud.get_order_by_receipt(db=db, receipt_number=receipt_number)