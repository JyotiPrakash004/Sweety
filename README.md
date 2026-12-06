# Sweety – Blood Glucose Tracker

A PERN-style web app (PostgreSQL, Express, React, Node.js) where a diabetes patient can record up to **4 blood glucose readings per day** and view **daily**, **month-to-date**, and **monthly** reports.

Theme: **black / yellow / lavender**.

## Features

### Required
- Sign up and log in (bcryptjs + JWT)
- Users only see their own readings
- Add / view / edit / delete readings for four slots
- Validation with clear UI error messages
- Reports with highest, lowest, average (1 decimal), and count
- Backend unit + API tests

### Bonus
- **Pagination** on `GET /api/readings?page=1&limit=20`
- **Recharts** line chart of daily averages on month / month-to-date reports
- **Docker Compose** for Postgres + Redis (+ optional full app profile)
- **React Testing Library** tests for the reading form
- **Redis** report caching (invalidated when readings change)
- **BullMQ** daily reminder job for patients with fewer than 4 readings
- **Doctor role** — assign patients and view their reports

## Project structure

```
Sweety/
├── backend/          # Express API + PostgreSQL + Redis/BullMQ
├── frontend/         # React (Vite) + Recharts
├── docker-compose.yml
└── README.md
```

## Prerequisites

- Node.js 18+
- Docker Desktop (Postgres + Redis), **or** local Postgres 16 + Redis

## Setup (local npm + Docker infra)

### 1. Start Postgres + Redis

```powershell
cd C:\Users\darkh\Sweety
docker compose up -d
```

This starts:

| Service | Host port | Notes |
|---------|-----------|--------|
| Postgres | `5432` | user/password/db: `sweety` |
| Redis | `6379` | report cache + BullMQ |

### 2. Backend

```powershell
cd C:\Users\darkh\Sweety\backend
npm install
npm run db:init
npm run dev
```

API: `http://localhost:5000`

### 3. Frontend (new terminal)

```powershell
cd C:\Users\darkh\Sweety\frontend
npm install
npm run dev
```

App: `http://localhost:5173`

> PowerShell tip: older Windows PowerShell does not support `&&`. Run commands on separate lines, or use `;`.

## Full stack in Docker (optional)

```powershell
docker compose --profile app up -d --build
```

- Web UI: `http://localhost:8080`
- API: `http://localhost:5000`

## API overview

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/auth/register` | No | Create account (`role`: `patient` \| `doctor`) |
| POST | `/api/auth/login` | No | Log in, receive JWT |
| GET | `/api/auth/me` | Yes | Current user |
| GET | `/api/readings?date=&page=&limit=` | Yes | List readings (paginated when no date) |
| POST | `/api/readings` | Yes | Create reading |
| PUT | `/api/readings/:id` | Yes | Update reading |
| DELETE | `/api/readings/:id` | Yes | Delete reading |
| GET | `/api/reports?type=&date=&patientId=` | Yes | Report (+ chart series for month views) |
| GET | `/api/doctor/patients` | Doctor | List assigned patients |
| POST | `/api/doctor/patients` | Doctor | Assign patient by email |
| DELETE | `/api/doctor/patients/:id` | Doctor | Unassign patient |

### Reading body

```json
{
  "date": "2026-10-15",
  "slot": "after_lunch",
  "value": 140
}
```

Slots: `morning_fasting`, `after_breakfast`, `after_lunch`, `after_dinner`.

## Validation rules

| Rule | Example message |
|------|-----------------|
| Value required | Please enter a glucose value. |
| Whole number 40–600 | Value must be between 40 and 600 mg/dl. |
| One reading per slot per day | You already have an After lunch reading for this date. |
| Max 4 readings per day | You can add only 4 readings per day. |
| Date not in the future | Date cannot be in the future. |

## Reports (selected date example: 15 Oct 2026)

| Report | Range |
|--------|-------|
| Daily | 15 Oct 2026 |
| Month-to-date | 1 Oct – 15 Oct 2026 |
| Monthly | whole previous month: 1 Sep – 30 Sep 2026 |

Month / month-to-date responses also include a `chart` array of daily averages for Recharts.

## Tests

```powershell
cd backend
npm test

cd ..\frontend
npm test
```

## Assumptions

- Glucose unit is **mg/dl**.
- “Monthly” means the **entire previous calendar month** relative to the selected date.
- Dates use the server’s local calendar day for “future date” checks.
- Password minimum length is **6 characters**.
- JWT is stored in `localStorage` on the client.
- Redis is optional: without `REDIS_URL`, the API still runs (no cache / no reminder worker).

## Tech choices

- **PostgreSQL** (assignment requirement) → PERN-style stack.
- Unique DB constraint `(user_id, reading_date, slot)` as a safety net.
- Redis cache keys `report:{userId}:{type}:{date}`, cleared on reading create/update/delete.
- BullMQ repeatable job at 20:00 (+ a short boot demo job) logs incomplete daily reading reminders.
