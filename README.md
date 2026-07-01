# Outflow

Outflow is a self-hosted subscription tracker for recurring charges. It gives you a private dashboard for monthly spend, upcoming renewals, price history, category analytics, multi-currency normalization, CSV import/export, and optional single-password auth.

## Features

- FastAPI backend with SQLite by default
- React, TypeScript, Vite, and Tailwind frontend
- Dashboard with monthly/yearly totals, renewal ruler, category chart, and projected timeline
- Subscription CRUD with billing intervals, status, payment method, notes, and price history
- Renewal calendar with monthly totals
- Multi-currency settings with editable exchange rates
- CSV import/export
- Demo data loader and wipe-data control
- Optional auth via `OUTFLOW_PASSWORD`
- Docker, Docker Compose, CI, and backend tests

## Quick Start

### Docker

```bash
docker compose up --build
```

Open `http://localhost:8000`.

To enable auth, uncomment `OUTFLOW_PASSWORD` in `docker-compose.yml` or pass it as an environment variable.

### Local Development

Backend:

```bash
cd backend
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements-dev.txt
.\.venv\Scripts\python -m uvicorn app.main:app --reload
```

Frontend:

```bash
cd frontend
npm ci
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api` to `http://localhost:8000`.

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `OUTFLOW_DATABASE_URL` | unset | Any SQLAlchemy database URL. Overrides SQLite data dir. |
| `OUTFLOW_DATA_DIR` | `data` | Directory for the default SQLite database. |
| `OUTFLOW_PASSWORD` | unset | Enables single-password auth when set. |
| `OUTFLOW_CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Allowed frontend origins for development. |
| `OUTFLOW_STATIC_DIR` | `frontend/dist` | Directory served by FastAPI for the built SPA. |

## CSV Format

CSV import accepts a header row with at least `name` and `price`. Supported columns:

```text
name,price,currency,billing_every,billing_interval,start_date,category,status,url,payment_method,notes
```

`billing_interval` can be `day`, `week`, `month`, or `year`. `status` can be `active`, `paused`, or `canceled`.

## Tests and Build

```bash
cd backend
pytest

cd ../frontend
npm run build
```

## License

MIT
