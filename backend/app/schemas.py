from datetime import datetime
from typing import List, Literal, Optional
from pydantic import BaseModel, Field, field_validator
import re

TIME_HHMM_RE = re.compile(r"^([01]\d|2[0-3]):([0-5]\d)$")


class LoginRequest(BaseModel):
    username: str = Field(..., min_length=1, max_length=64)
    password: str = Field(..., min_length=1, max_length=128)


class UserCreateRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=64)
    password: str = Field(..., min_length=6, max_length=128)
    role: Literal["admin", "cashier"] = "cashier"


class UserStatusUpdateRequest(BaseModel):
    is_active: bool


class UserResponse(BaseModel):
    id: int
    username: str
    role: Literal["admin", "cashier"]
    is_active: bool

    class Config:
        from_attributes = True


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in_seconds: int
    user: UserResponse


class ProductBase(BaseModel):
    barcode: str = Field(..., min_length=1, max_length=64)
    name: str = Field(..., min_length=1, max_length=120)
    price: float = Field(..., gt=0)
    stock: int = Field(..., ge=0)
    time_restriction_enabled: bool = False
    sale_start_time: Optional[str] = None
    sale_end_time: Optional[str] = None

    @field_validator("sale_start_time", "sale_end_time")
    @classmethod
    def validate_hhmm(cls, v: Optional[str]) -> Optional[str]:
        if v is None or v.strip() == "":
            return None
        val = v.strip()
        if not TIME_HHMM_RE.match(val):
            raise ValueError("အချိန်ပုံစံကို HH:MM (ဥပမာ 08:00, 23:59) ဖြင့် ဖြည့်သွင်းပါ။")
        return val


class ProductCreate(ProductBase):
    pass


class ProductScheduleUpdate(BaseModel):
    time_restriction_enabled: bool
    sale_start_time: Optional[str] = None
    sale_end_time: Optional[str] = None

    @field_validator("sale_start_time", "sale_end_time")
    @classmethod
    def validate_hhmm(cls, v: Optional[str]) -> Optional[str]:
        if v is None or v.strip() == "":
            return None
        val = v.strip()
        if not TIME_HHMM_RE.match(val):
            raise ValueError("အချိန်ပုံစံကို HH:MM (ဥပမာ 08:00, 23:59) ဖြင့် ဖြည့်သွင်းပါ။")
        return val


class ProductRestock(BaseModel):
    add_quantity: int = Field(..., gt=0)
    new_price: Optional[float] = Field(default=None, gt=0)


class ProductResponse(BaseModel):
    id: int
    barcode: str
    name: str
    price: float
    stock: int
    time_restriction_enabled: bool
    sale_start_time: Optional[str] = None
    sale_end_time: Optional[str] = None

    class Config:
        from_attributes = True


class OrderItemCreate(BaseModel):
    product_id: int
    quantity: int = Field(..., gt=0)


class OrderCreate(BaseModel):
    items: List[OrderItemCreate] = Field(..., min_length=1)
    paid_amount: float = Field(..., ge=0)


class OrderItemResponse(BaseModel):
    product_id: int
    product_name: str
    quantity: int
    unit_price: float
    line_total: float

    class Config:
        from_attributes = True


class OrderResponse(BaseModel):
    id: int
    receipt_number: str
    total_amount: float
    paid_amount: float
    change_amount: float
    created_at: datetime
    items: List[OrderItemResponse] = []

    class Config:
        from_attributes = True


class DailySalesSummary(BaseModel):
    report_date: str
    total_orders: int
    total_revenue: float
    total_change_given: float
    orders: List[OrderResponse]


class BestSellingProduct(BaseModel):
    product_id: int
    product_name: str
    barcode: str
    total_quantity_sold: int
    total_revenue: float
    order_count: int


class MonthlySalesSummary(BaseModel):
    report_month: str
    total_orders: int
    total_revenue: float
    total_units_sold: int
    average_order_value: float
    top_products: List[BestSellingProduct]
    orders: List[OrderResponse]


class PurgeOrdersRequest(BaseModel):
    before_date: str = Field(..., description="YYYY-MM-DD — ဤရက်မတိုင်မီ Order များကို ရှင်းလင်းမည်")
    confirm_phrase: str = Field(..., min_length=1)


class PurgeOrdersResponse(BaseModel):
    deleted_orders: int
    before_date: str
    message: str


class AuditLogResponse(BaseModel):
    id: int
    actor_username: str
    actor_role: str
    action: str
    target_type: str
    target_id: Optional[str] = None
    details: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True