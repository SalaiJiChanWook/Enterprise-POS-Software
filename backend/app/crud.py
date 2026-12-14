import csv
import io
from datetime import date, datetime, time, timedelta
from typing import Optional
from fastapi import HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload
from . import models, schemas


def write_audit_log(
    db: Session,
    actor: models.User,
    action: str,
    target_type: str,
    target_id: Optional[str] = None,
    details: Optional[str] = None,
) -> None:
    entry = models.AuditLog(
        actor_username=actor.username,
        actor_role=actor.role,
        action=action,
        target_type=target_type,
        target_id=str(target_id) if target_id is not None else None,
        details=details,
    )
    db.add(entry)


def _parse_hhmm(hhmm: Optional[str]) -> Optional[time]:
    if not hhmm:
        return None
    parts = hhmm.split(":")
    if len(parts) != 2:
        return None
    return time(hour=int(parts[0]), minute=int(parts[1]))


def check_product_sale_window(product: models.Product, now_dt: Optional[datetime] = None) -> None:
    """
    7-Eleven style time window guard:
    If time_restriction_enabled is True, current local time must fall inside [start, end].
    For example, if sale_start_time='00:00' and sale_end_time='23:59' is NOT used,
    or if sale_start_time='08:00' and sale_end_time='23:59' is set, sales outside that window are blocked.
    """
    if not product.time_restriction_enabled:
        return

    current_time = (now_dt or datetime.now()).time()
    start_t = _parse_hhmm(product.sale_start_time) or time(0, 0)
    end_t = _parse_hhmm(product.sale_end_time) or time(23, 59)

    if start_t <= end_t:
        allowed = start_t <= current_time <= end_t
    else:
        # Overnight window (e.g., 18:00 to 23:59)
        allowed = current_time >= start_t or current_time <= end_t

    if not allowed:
        raise HTTPException(
            status_code=403,
            detail=f"'{product.name}' ကို သတ်မှတ်ရောင်းချိန် ({start_t.strftime('%H:%M')} - {end_t.strftime('%H:%M')}) ပြင်ပတွင် ရောင်းချခွင့်မရှိပါ။",
        )


def get_products(db: Session, search: Optional[str] = None):
    query = db.query(models.Product)
    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            (models.Product.name.ilike(term)) | (models.Product.barcode.ilike(term))
        )
    return query.order_by(models.Product.id.desc()).all()


def create_product(db: Session, product: schemas.ProductCreate, actor: Optional[models.User] = None):
    existing = db.query(models.Product).filter(models.Product.barcode == product.barcode.strip()).first()
    if existing:
        raise HTTPException(status_code=400, detail="ဤ Barcode ဖြင့် ပစ္စည်းရှိပြီးသား ဖြစ်ပါသည်။")

    db_product = models.Product(
        barcode=product.barcode.strip(),
        name=product.name.strip(),
        price=product.price,
        stock=product.stock,
        time_restriction_enabled=product.time_restriction_enabled,
        sale_start_time=product.sale_start_time if product.time_restriction_enabled else None,
        sale_end_time=product.sale_end_time if product.time_restriction_enabled else None,
    )
    db.add(db_product)
    db.flush()

    if actor:
        write_audit_log(
            db=db,
            actor=actor,
            action="PRODUCT_CREATE",
            target_type="product",
            target_id=db_product.id,
            details=f"Created '{db_product.name}' ({db_product.barcode}) price={db_product.price}, stock={db_product.stock}",
        )

    db.commit()
    db.refresh(db_product)
    return db_product


def update_product_schedule(
    db: Session,
    product_id: int,
    schedule: schemas.ProductScheduleUpdate,
    actor: models.User,
):
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="ပစ္စည်း ရှာမတွေ့ပါ။")

    if schedule.time_restriction_enabled and (not schedule.sale_start_time or not schedule.sale_end_time):
        raise HTTPException(
            status_code=400,
            detail="ရောင်းချိန်ကန့်သတ်ချက် ဖွင့်ထားပါက Start Time နှင့် End Time နှစ်ခုလုံး ဖြည့်သွင်းပါ။",
        )

    product.time_restriction_enabled = schedule.time_restriction_enabled
    product.sale_start_time = schedule.sale_start_time if schedule.time_restriction_enabled else None
    product.sale_end_time = schedule.sale_end_time if schedule.time_restriction_enabled else None

    write_audit_log(
        db=db,
        actor=actor,
        action="PRODUCT_SCHEDULE_UPDATE",
        target_type="product",
        target_id=product.id,
        details=f"'{product.name}' restriction={product.time_restriction_enabled} ({product.sale_start_time} - {product.sale_end_time})",
    )
    db.commit()
    db.refresh(product)
    return product


def restock_product(
    db: Session,
    product_id: int,
    restock_data: schemas.ProductRestock,
    actor: Optional[models.User] = None,
):
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="ပစ္စည်း ရှာမတွေ့ပါ။")

    product.stock += restock_data.add_quantity
    price_msg = ""
    if restock_data.new_price is not None:
        product.price = restock_data.new_price
        price_msg = f", new_price={restock_data.new_price}"

    if actor:
        write_audit_log(
            db=db,
            actor=actor,
            action="PRODUCT_RESTOCK",
            target_type="product",
            target_id=product.id,
            details=f"'{product.name}' +{restock_data.add_quantity} -> stock={product.stock}{price_msg}",
        )

    db.commit()
    db.refresh(product)
    return product


def process_checkout(db: Session, order: schemas.OrderCreate, actor: Optional[models.User] = None):
    now_local = datetime.now()
    total_amount = 0.0
    prepared_items = []

    for item in order.items:
        product = db.query(models.Product).filter(models.Product.id == item.product_id).first()
        if not product:
            raise HTTPException(status_code=404, detail=f"Product ID {item.product_id} မရှိပါ။")

        check_product_sale_window(product, now_local)

        if product.stock < item.quantity:
            raise HTTPException(
                status_code=400,
                detail=f"'{product.name}' လက်ကျန် ({product.stock}) မလုံလောက်ပါ။",
            )

        line_total = round(product.price * item.quantity, 2)
        total_amount = round(total_amount + line_total, 2)
        product.stock -= item.quantity

        prepared_items.append(
            models.OrderItem(
                product_id=product.id,
                product_name=product.name,
                quantity=item.quantity,
                unit_price=product.price,
                line_total=line_total,
            )
        )

    if order.paid_amount < total_amount:
        raise HTTPException(
            status_code=400,
            detail="ပေးချေငွေသည် ကျသင့်ငွေထက် နည်းနေပါသည်။",
        )

    change_amount = round(order.paid_amount - total_amount, 2)
    receipt_no = f"INV-{datetime.utcnow().strftime('%Y%m%d%H%M%S%f')[-14:]}"

    db_order = models.Order(
        receipt_number=receipt_no,
        total_amount=total_amount,
        paid_amount=order.paid_amount,
        change_amount=change_amount,
        items=prepared_items,
    )
    db.add(db_order)
    db.flush()

    if actor:
        write_audit_log(
            db=db,
            actor=actor,
            action="ORDER_CHECKOUT",
            target_type="order",
            target_id=receipt_no,
            details=f"total={total_amount}, paid={order.paid_amount}, change={change_amount}",
        )

    db.commit()
    db.refresh(db_order)
    return db_order


def purge_orders_before_date(
    db: Session,
    before_date_str: str,
    actor: models.User,
) -> schemas.PurgeOrdersResponse:
    try:
        cutoff_date = date.fromisoformat(before_date_str)
    except ValueError:
        raise HTTPException(status_code=400, detail="ရက်စွဲပုံစံကို YYYY-MM-DD ဖြင့် ထည့်သွင်းပါ။")

    cutoff_dt = datetime.combine(cutoff_date, time.min)
    deleted_count = (
        db.query(models.Order)
        .filter(models.Order.created_at < cutoff_dt)
        .delete(synchronize_session=False)
    )

    write_audit_log(
        db=db,
        actor=actor,
        action="ORDERS_PURGE",
        target_type="order",
        target_id=before_date_str,
        details=f"Purged {deleted_count} orders created before {before_date_str}",
    )
    db.commit()

    return schemas.PurgeOrdersResponse(
        deleted_orders=deleted_count,
        before_date=before_date_str,
        message=f"{before_date_str} မတိုင်မီ Order {deleted_count} ခုကို ရှင်းလင်းပြီးပါပြီ။",
    )


def get_daily_sales_report(
    db: Session,
    target_date: Optional[date] = None,
    search: Optional[str] = None,
) -> schemas.DailySalesSummary:
    report_day = target_date or date.today()
    start_dt = datetime.combine(report_day, time.min)
    end_dt = start_dt + timedelta(days=1)

    query = (
        db.query(models.Order)
        .options(joinedload(models.Order.items))
        .filter(models.Order.created_at >= start_dt, models.Order.created_at < end_dt)
    )

    if search and search.strip():
        query = query.filter(models.Order.receipt_number.ilike(f"%{search.strip()}%"))

    orders = query.order_by(models.Order.created_at.desc()).all()
    total_revenue = round(sum(o.total_amount for o in orders), 2)
    total_change = round(sum(o.change_amount for o in orders), 2)

    return schemas.DailySalesSummary(
        report_date=report_day.isoformat(),
        total_orders=len(orders),
        total_revenue=total_revenue,
        total_change_given=total_change,
        orders=orders,
    )


def build_daily_sales_csv(
    db: Session,
    target_date: Optional[date] = None,
    search: Optional[str] = None,
) -> tuple[str, str]:
    summary = get_daily_sales_report(db=db, target_date=target_date, search=search)
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Receipt Number", "Created At", "Total Amount", "Paid Amount", "Change Amount"])
    for o in summary.orders:
        writer.writerow([o.receipt_number, o.created_at.isoformat(), o.total_amount, o.paid_amount, o.change_amount])
    filename = f"sales-report-{summary.report_date}.csv"
    return output.getvalue(), filename


def get_monthly_sales_report(
    db: Session,
    year: Optional[int] = None,
    month: Optional[int] = None,
) -> schemas.MonthlySalesSummary:
    today = date.today()
    y = year or today.year
    m = month or today.month
    start_dt = datetime(y, m, 1, 0, 0, 0)
    if m == 12:
        end_dt = datetime(y + 1, 1, 1, 0, 0, 0)
    else:
        end_dt = datetime(y, m + 1, 1, 0, 0, 0)

    orders = (
        db.query(models.Order)
        .options(joinedload(models.Order.items))
        .filter(models.Order.created_at >= start_dt, models.Order.created_at < end_dt)
        .order_by(models.Order.created_at.desc())
        .all()
    )

    total_orders = len(orders)
    total_revenue = round(sum(o.total_amount for o in orders), 2)
    total_units_sold = sum(
        item.quantity for o in orders for item in o.items
    )
    avg_order_value = round(total_revenue / total_orders, 2) if total_orders > 0 else 0.0

    prod_map: dict[int, schemas.BestSellingProduct] = {}
    for o in orders:
        seen_in_order = set()
        for item in o.items:
            if item.product_id not in prod_map:
                prod_map[item.product_id] = schemas.BestSellingProduct(
                    product_id=item.product_id,
                    product_name=item.product_name,
                    barcode=str(item.product_id),
                    total_quantity_sold=0,
                    total_revenue=0.0,
                    order_count=0,
                )
            entry = prod_map[item.product_id]
            entry.total_quantity_sold += item.quantity
            entry.total_revenue = round(entry.total_revenue + item.line_total, 2)
            if item.product_id not in seen_in_order:
                entry.order_count += 1
                seen_in_order.add(item.product_id)

    top_products = sorted(
        prod_map.values(),
        key=lambda x: x.total_quantity_sold,
        reverse=True,
    )

    return schemas.MonthlySalesSummary(
        report_month=f"{y:04d}-{m:02d}",
        total_orders=total_orders,
        total_revenue=total_revenue,
        total_units_sold=total_units_sold,
        average_order_value=avg_order_value,
        top_products=top_products,
        orders=orders,
    )


def get_order_by_receipt(db: Session, receipt_number: str):
    order = (
        db.query(models.Order)
        .options(joinedload(models.Order.items))
        .filter(models.Order.receipt_number == receipt_number)
        .first()
    )
    if not order:
        raise HTTPException(status_code=404, detail="ပြေစာ ရှာမတွေ့ပါ။")
    return order