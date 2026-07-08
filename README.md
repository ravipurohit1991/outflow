# Outflow

<p align="center">
  <strong>A self-hosted subscription tracker for seeing every recurring charge, catching price hikes, and knowing your true monthly spend.</strong>
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-8a6d20"></a>
  <img alt="Backend: FastAPI" src="https://img.shields.io/badge/backend-FastAPI-2f7d55">
  <img alt="Frontend: React + TypeScript" src="https://img.shields.io/badge/frontend-React%20%2B%20TypeScript-6e9bc5">
  <img alt="Database: SQLite" src="https://img.shields.io/badge/database-SQLite-64726a">
  <img alt="Docker ready" src="https://img.shields.io/badge/docker-ready-c9a24b">
</p>

<p align="center">
  <img alt="Outflow dashboard showing total monthly outflow, renewal ruler, charts, and upcoming subscription charges" src="docs/images/dashboard.png">
</p>

Outflow is a privacy-first finance tool for people who want the subscription sprawl under control without handing their spending data to another hosted service. It runs as a FastAPI backend with a React/TypeScript frontend, uses SQLite by default, and ships with Docker for a small self-hosted install.

## Why Outflow

| See the real number | Catch creep | Plan renewals | Keep it private |
| --- | --- | --- | --- |
| Normalize monthly and yearly spend across billing periods and currencies. | Price history records increases so quiet hikes are visible. | Calendar and upcoming views show exactly what renews next. | Self-hosted, SQLite by default, optional single-password auth. |

## Visual Tour

### Subscription Ledger

Filter by status, category, search text, and renewal order. Cards surface billing cycle, normalized monthly cost, renewal timing, payment method, and price-hike indicators.

<p align="center">
  <img alt="Outflow subscriptions page with recurring charges displayed as filterable cards" src="docs/images/subscriptions.png">
</p>

### Renewal Calendar

Month-by-month renewal planning with daily totals, a calendar grid, and a detail rail for upcoming charges.

<p align="center">
  <img alt="Outflow renewal calendar with July renewals and detailed charge list" src="docs/images/calendar.png">
</p>

### Settings, Data, and Import

Manage base currency, exchange rates, categories, demo data, CSV import/export, and local data erasure from one place.

<p align="center">
  <img alt="Outflow settings page with currency, CSV import export, demo data, and category controls" src="docs/images/settings.png">
</p>

## Features

- Dashboard with monthly total, yearly total, projected timeline, category breakdown, and upcoming renewals
- **Spend trends** showing historical monthly spend in the base currency, with the price in effect each month, a recent 3-month average, and a percent change vs. the first non-zero month
- Full subscription CRUD with billing interval, status, category, URL, payment method, notes, and price history
- Renewal calendar with per-day totals and renewal detail
- **Price creep report** that quantifies the annualized cost of every recorded price hike in the base currency
- Multi-currency normalization with editable exchange rates
- CSV import and export
- Demo dataset for first-run exploration
- Optional single-password auth via `OUTFLOW_PASSWORD`
- SQLite by default, with `OUTFLOW_DATABASE_URL` for other SQLAlchemy-supported databases
- Docker, Docker Compose, GitHub Actions CI, and backend tests

## Stack

| Layer | Tech |
| --- | --- |
| Backend | FastAPI, SQLAlchemy, Pydantic, python-dateutil |
| Frontend | React, TypeScript, Vite, Tailwind CSS, TanStack Query, Recharts |
| Storage | SQLite by default |
| Packaging | Docker, Docker Compose |
| CI | GitHub Actions |

## Quick Start

### Docker

```bash
docker compose up --build
```

Open:

```text
http://localhost:8000
```

To enable auth, set `OUTFLOW_PASSWORD`:

```yaml
services:
  outflow:
    environment:
      OUTFLOW_PASSWORD: change-me
```

### Local Development

Run the backend:

```bash
cd backend
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements-dev.txt
.\.venv\Scripts\python -m uvicorn app.main:app --reload
```

Run the frontend:

```bash
cd frontend
npm ci
npm run dev
```

Open:

```text
http://localhost:5173
```

Vite proxies `/api` to `http://localhost:8000`.

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `OUTFLOW_DATABASE_URL` | unset | Any SQLAlchemy database URL. Overrides SQLite data dir. |
| `OUTFLOW_DATA_DIR` | `data` | Directory for the default SQLite database. |
| `OUTFLOW_PASSWORD` | unset | Enables single-password auth when set. |
| `OUTFLOW_CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Allowed frontend origins for development. |
| `OUTFLOW_STATIC_DIR` | `frontend/dist` | Directory served by FastAPI for the built SPA. |

## CSV Format

CSV import accepts a header row with at least `name` and `price`.

```text
name,price,currency,billing_every,billing_interval,start_date,category,status,url,payment_method,notes
```

Supported values:

| Field | Values |
| --- | --- |
| `billing_interval` | `day`, `week`, `month`, `year` |
| `status` | `active`, `paused`, `canceled` |
| `currency` | Any three-letter code with an exchange rate configured |

## Tests and Build

Backend:

```bash
cd backend
pytest
```

Frontend:

```bash
cd frontend
npm run build
```

## API

Interactive docs are available at:

```text
http://localhost:8000/api/docs
```

Health check:

```text
GET /api/health
```

## License

Outflow is released under the [MIT License](LICENSE).
