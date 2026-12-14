# Enterprise POS System

![Python](https://img.shields.io/badge/Python-3.11+-3776AB?style=for-the-badge&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)

A modern, full-stack **Point of Sale (POS)** web application built with **FastAPI**, **SQLAlchemy**, **React**, **TypeScript**, and **Tailwind CSS**. Designed for retail and convenience store operations, it combines a high-speed counter checkout workflow with role-based access control (RBAC), 7-Eleven style time-restricted product sales, automated backup snapshots, and tamper-evident security audit logs.

---

## Table of Contents

- [Core Features](#core-features)
- [Architecture & Tech Stack](#architecture--tech-stack)
- [Directory Structure](#directory-structure)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Backend Installation](#backend-installation)
  - [Frontend Installation](#frontend-installation)
- [Default Credentials](#default-credentials)
- [API Reference Overview](#api-reference-overview)
- [Security & Governance](#security--governance)
- [Roadmap](#roadmap)

---

## Core Features

### 1. High-Speed Counter & Barcode Checkout
- **Instant Barcode Scanning:** Focus-locked search bar supporting hardware USB/Bluetooth barcode scanners (`Enter` to add directly to cart) alongside live fuzzy name search.
- **Ergonomic Cart & Payment Rail:** Real-time stock boundary validation, quick-tender cash presets (`Exact`, `+1,000`, `+5,000`, `+10,000`), automatic change calculation, and `tabular-nums` alignment to prevent layout shift.
- **Thermal & A4 Print-Ready Receipts:** Dedicated `@media print` stylesheet that isolates the receipt modal for clean physical or PDF printing.
- **Responsive Multi-Device Layout:** Desktop sticky checkout sidebar and mobile/tablet floating checkout bar with an expandable slide-up cart drawer.

### 2. Time-Restricted Product Sales (7-Eleven Policy)
- **Per-Product Sale Windows:** Administrators can configure `sale_start_time` and `sale_end_time` (`HH:MM` 24-hour format) on regulated items (e.g., restricting alcohol sales after midnight).
- **Server-Side Enforcement:** Validated against the server clock during `/api/orders/checkout`, returning `403 Forbidden` if a cashier attempts to sell a restricted item outside its permitted window.

### 3. Inventory & Stock Control
- **Product Onboarding:** Create items with manual or auto-generated barcodes (`BC...`), pricing, initial stock, and optional sale-time restrictions.
- **Atomic Restocking:** Add stock quantities and optionally update unit prices in a single transaction, with low-stock warning badges (`<= 5` units).

### 4. Sales Analytics & Reporting
- **Daily Sales Report:** Filter by date or receipt number (`INV-...`), inspect line-item receipts, and export filtered records to CSV.
- **Monthly Performance Dashboard:** Tracks monthly revenue, total units sold, order volume, average order value (AOV), and animated best-selling product rankings.

### 5. Role-Based Access Control (RBAC), Backup & Audit Logs
- **Strict Role Separation:** `cashier` accounts are restricted to the POS checkout terminal; `admin` accounts manage inventory, reports, staff accounts, backups, and system governance.
- **Account Safety Guards:** Prevents administrators from deactivating or deleting their own active session or removing the last active admin account.
- **Data Governance:** One-click full JSON system backup export (`pos-backup-YYYY-MM-DD.json`) and date-bounded order purging (`PURGE` confirmation required).
- **Security Audit Trail:** Logs logins, user creation/status/deletion, product additions/restocks/schedule updates, backups, and data purges with actor identity and timestamps.

### 6. Modern Bento UI & Persistent Theme
- **Light & Dark Mode:** Class-based Tailwind CSS v4 dark theme persisted in `localStorage` with an animated Sun/Moon switcher and smooth micro-interactions.

---

## Architecture & Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Backend API** | Python 3.11+, FastAPI, Uvicorn | RESTful API, validation, RBAC dependencies |
| **ORM & Database** | SQLAlchemy, SQLite (`pos.db`) | Relational data modeling & transactional checkout |
| **Authentication** | PBKDF2-SHA256 + HMAC-SHA256 JWT | Password hashing & stateless bearer tokens |
| **Frontend UI** | React 19, TypeScript, Vite | Component-driven SPA & strict type safety |
| **Styling** | Tailwind CSS v4 (`@tailwindcss/vite`) | Responsive Bento layout, dark mode & print styles |
| **HTTP Client** | Axios | Centralized API client with automatic token injection |

---

## Directory Structure

```text
POS/
├── backend/
│   ├── app/
│   │   ├── routers/
│   │   │   ├── auth.py          # Login, user management, audit logs
│   │   │   ├── products.py      # Product CRUD, restock, sale-time schedules
│   │   │   └── orders.py        # Checkout, daily/monthly reports, CSV/JSON backup, purge
│   │   ├── auth.py              # Password hashing, JWT signing, RBAC guards
│   │   ├── crud.py              # Business logic, sale-window checks, audit logger
│   │   ├── database.py          # SQLAlchemy engine & session dependency
│   │   ├── main.py              # FastAPI app initialization, CORS, startup seeding
│   │   ├── models.py            # User, Product, Order, OrderItem, AuditLog models
│   │   └── schemas.py           # Pydantic request/response schemas & validators
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   │   └── client.ts        # Axios instance & localStorage token helpers
│   │   ├── components/
│   │   │   ├── InventoryTab.tsx     # Stock table, restock & time-restriction modals
│   │   │   ├── LoginModal.tsx       # Split-screen authentication view
│   │   │   ├── MonthlyReportTab.tsx # Monthly KPIs & best-selling product bars
│   │   │   ├── SalesReportTab.tsx   # Daily sales table, receipt search & CSV export
│   │   │   └── UsersTab.tsx         # Staff RBAC, JSON backup, purge & audit log viewer
│   │   ├── types/
│   │   │   └── pos.ts           # Shared TypeScript interfaces
│   │   ├── App.tsx              # Main POS register, navigation & theme state
│   │   ├── index.css            # Tailwind v4 config, animations & print media rules
│   │   └── main.tsx             # React root entry point
│   ├── index.html
│   ├── package.json
│   └── vite.config.ts
├── .gitignore
└── README.md
```

---

## Getting Started

### Prerequisites

- **Python** `3.11` or higher
- **Node.js** `18` or higher and **npm**

### Backend Installation

1. Navigate to the `backend` directory and create a virtual environment:
   ```bash
   cd backend
   python -m venv .venv
   ```

2. Activate the virtual environment:
   - **Windows (PowerShell):**
     ```powershell
     .\.venv\Scripts\Activate.ps1
     ```
   - **macOS / Linux:**
     ```bash
     source .venv/bin/activate
     ```

3. Install Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```

4. Configure a secret key and start the FastAPI server:
   ```powershell
   $env:POS_JWT_SECRET="replace-with-a-long-random-secret-key"
   uvicorn app.main:app --reload
   ```
   The API will be available at `http://127.0.0.1:8000` (interactive docs at `/docs`).

### Frontend Installation

1. Open a new terminal, navigate to the `frontend` directory, and install dependencies:
   ```bash
   cd frontend
   npm install
   ```

2. Start the Vite development server:
   ```bash
   npm run dev
   ```
   Open `http://localhost:5173` in your browser.

---

## Default Credentials

On initial startup, the backend seeds two default accounts if the database is empty:

| Role | Username | Password | Permissions |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin` | `Admin@123` | Full access (POS, Inventory, Reports, Users, Backups, Logs) |
| **Cashier** | `cashier` | `Cashier@123` | POS Register checkout only |

> **Security Notice:** Rotate or deactivate these demo credentials immediately before deploying to a live store environment.

---

## API Reference Overview

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Public | Authenticate user and issue JWT bearer token |
| `GET` | `/api/auth/me` | Authenticated | Retrieve current logged-in user profile |
| `GET` | `/api/auth/users` | Admin | List all staff accounts |
| `POST` | `/api/auth/users` | Admin | Create a new `admin` or `cashier` account |
| `PATCH` | `/api/auth/users/{id}/status` | Admin | Activate or deactivate a user account |
| `DELETE` | `/api/auth/users/{id}` | Admin | Permanently delete a non-self, non-last-admin user |
| `GET` | `/api/auth/audit-logs` | Admin | Fetch recent security audit log entries |
| `GET` | `/api/products/` | Authenticated | List/search products and sale schedules |
| `POST` | `/api/products/` | Admin | Register a new product and barcode |
| `PATCH` | `/api/products/{id}/schedule` | Admin | Update product sale-time restrictions |
| `POST` | `/api/products/{id}/restock` | Admin | Add stock quantity and optionally update price |
| `POST` | `/api/orders/checkout` | Authenticated | Process cart checkout with stock & time validation |
| `GET` | `/api/orders/daily-report` | Admin | Retrieve daily sales summary and receipts |
| `GET` | `/api/orders/daily-report/export.csv` | Admin | Download daily sales report as CSV |
| `GET` | `/api/orders/monthly-report` | Admin | Retrieve monthly KPIs and top-selling items |
| `GET` | `/api/orders/backup.json` | Admin | Export full JSON backup snapshot |
| `POST` | `/api/orders/purge` | Admin | Purge historical orders prior to a given date |

---

## Security & Governance

- **Environment Secrets:** Always set `POS_JWT_SECRET` via environment variables in production rather than relying on the local development fallback.
- **Database & Artifacts:** Ensure `*.db`, `.env`, `node_modules/`, and `__pycache__/` are excluded via `.gitignore` before pushing to GitHub.
- **Audit Accountability:** Every sensitive administrative operation is recorded in the `audit_logs` table and surfaced in the Admin `Users` dashboard.

---

## Roadmap

- [ ] PostgreSQL production adapter with Alembic schema migrations
- [ ] Refund / void receipt workflow with supervisor PIN approval
- [ ] Category filtering and product image thumbnails
- [ ] Direct ESC/POS thermal receipt printer integration
- [ ] Automated backend (`pytest`) and frontend (`Vitest`) test coverage
