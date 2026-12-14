from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .database import engine, Base, SessionLocal
from .routers import auth as auth_router, products, orders
from . import auth as auth_utils, models

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Enterprise POS API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router.router)
app.include_router(products.router)
app.include_router(orders.router)


@app.on_event("startup")
def seed_data():
    db = SessionLocal()
    try:
        if db.query(models.User).count() == 0:
            default_users = [
                models.User(
                    username="admin",
                    password_hash=auth_utils.hash_password("Admin@123"),
                    role="admin",
                    is_active=True,
                ),
                models.User(
                    username="cashier",
                    password_hash=auth_utils.hash_password("Cashier@123"),
                    role="cashier",
                    is_active=True,
                ),
            ]
            db.add_all(default_users)

        if db.query(models.Product).count() == 0:
            samples = [
                models.Product(barcode="1001", name="ကော်ဖီအေး (Iced Latte)", price=3500, stock=50),
                models.Product(barcode="1002", name="လက်ဖက်ရည် (Milk Tea)", price=2500, stock=40),
                models.Product(barcode="1003", name="ကိတ်မုန့် (Cheesecake)", price=4500, stock=15),
                models.Product(barcode="1004", name="ရေသန့် (Mineral Water)", price=800, stock=100),
            ]
            db.add_all(samples)

        db.commit()
    finally:
        db.close()