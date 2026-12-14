# Enterprise POS System

A full-stack Point of Sale (POS) web application built with **FastAPI**, **SQLAlchemy**, **React**, **TypeScript**, and **Tailwind CSS**, designed for fast counter checkout, inventory and barcode management, role-based access control (RBAC), time-restricted product sales, data backup/archival, and security audit logging.

---

## Key Features

- **Counter Checkout & Barcode Workflow**
  - Fast product search and barcode scan (`Enter` to add) with real-time stock validation.
  - Quick cash presets (`Exact`, `+1,000`, `+5,000`, `+10,000`), live change calculation, and print-ready receipts (`@media print`).
  - Mobile-responsive layout with a bottom checkout bar and drawer on smaller screens.
- **Time-Restricted Sales (7-Eleven Style Policy)**
  - Configure per-product sale windows (`sale_start_time` and `sale_end_time` in `HH:MM` format, e.g., restricting regulated items after midnight).
  - Enforced server-side during checkout (`403 Forbidden` outside allowed hours) and surfaced clearly in the inventory UI.
- **Inventory & Stock Management**
  - Add new products with manual or auto-generated barcodes, restock inventory atomically, and update prices.
  - Low-stock indicators (`<= 5` units) and search filtering.
- **Daily & Monthly Sales Analytics**
  - Daily sales summary (revenue, receipt count, total change given), receipt search, and CSV export (`/api/orders/daily-report/export.csv`).
  - Monthly sales summary (monthly revenue, units sold, order count, average order value) and best-selling product rankings.
- **Role-Based Access Control (RBAC) & Governance**
  - Token-based authentication (`admin` and `cashier` roles) with account activation/deactivation and admin user deletion protections (prevents self-deletion or removing the last active admin).
  - Full JSON snapshot backup export (`/api/orders/backup.json`), date-bounded old order purging (`/api/orders/purge` with confirmation), and a database-backed **Security Audit Log** (`/api/auth/audit-logs`).
- **Modern UI & Theme Persistence**
  - Responsive Bento-inspired interface with smooth CSS transitions, `tabular-nums` alignment, and persisted Light/Dark mode (`localStorage`) with Sun/Moon toggle.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Python, FastAPI, SQLAlchemy, Pydantic, Uvicorn |
| **Database** | SQLite (default local dev via `pos.db`, SQLAlchemy ORM) |
| **Frontend** | React, TypeScript, Vite, Tailwind CSS (`@tailwindcss/vite`), Axios |

---

## Project Structure

```text
POS/
├── backend/
│   ├── app/
│   │   ├── routers/
│   │   │   ├── auth.py
│   │   │   ├── products.py
│   │   │   └── orders.py
│   │   ├── auth.py
│   │   ├── crud.py
│   │   ├── database.py
│   │   ├── main.py
│   │   ├── models.py
│   │   └── schemas.py
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   │   └── client.ts
│   │   ├── components/
│   │   │   ├── InventoryTab.tsx
│   │   │   ├── LoginModal.tsx
│   │   │   ├── MonthlyReportTab.tsx
│   │   │   ├── SalesReportTab.tsx
│   │   │   └── UsersTab.tsx
│   │   ├── types/
│   │   │   └── pos.ts
│   │   ├── App.tsx
│   │   ├── index.css
│   │   └── main.tsx
│   ├── package.json
│   └── vite.config.ts
├── .gitignore
└── README.md
