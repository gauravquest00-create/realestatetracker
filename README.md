# Real Estate Tracker — Personal Real Estate CRM & Performance Management System

**Plan Smart. Track Everything. Never Miss a Follow-up. Close More Deals.**


For Live Demo : https://realestatetrackers.vercel.app/

Real Estate Tracker is a full-stack Personal Real Estate CRM and Performance Management System built with a strict two-folder architecture:
- **`Client/`** — Next.js App Router (React, JavaScript/JSX, Plain CSS with dedicated per-page & per-component CSS files, Mobile PWA + Offline Sync Queue, and Electron Windows EXE wrapper sharing the exact same Client app & Backend APIs).
- **`Backend/`** — Node.js + Express.js (100% ES Modules), MongoDB Atlas (Mongoose), optional Cloudinary media storage, Smart CSV/XLSX/XLS Import & Export engine, and automated `node-cron` jobs in `Asia/Kolkata` timezone.

---

## Architecture Overview

```text
real-estate-tracker/
├── Backend/                 # Express.js REST API (ES Modules only) + MongoDB Atlas + Cron Engine
│   ├── src/
│   │   ├── config/          # environment.js, database.js, cloudinary.js
│   │   ├── models/          # 16 Mongoose schemas (User, Prospect, Lead, FollowUp, Meeting, SiteVisit, Deal, Activity, DailyReport, WeeklyPerformance, Project, Notification, AuditLog, ImportJob, Setting, Counter)
│   │   ├── services/        # Business logic & weekly performance engine
│   │   ├── controllers/     # HTTP handlers
│   │   ├── routes/          # Modular REST routes under /api
│   │   ├── middleware/      # JWT auth, rate limiting, validation, uploads, error handler
│   │   ├── imports/         # CSV/XLSX/XLS parser, Smart Mapper, Validator, Import Service
│   │   ├── exports/         # CSV & Excel export generators
│   │   ├── jobs/            # Morning, Evening, Friday, Sunday, Monday weekly audit jobs
│   │   ├── schedulers/      # node-cron scheduler (Asia/Kolkata)
│   │   ├── integrations/    # Optional Cloudinary media & notification dispatcher
│   │   └── scripts/seed.js  # Initial consultant account & sample CRM records
│   └── .env.example
└── Client/                  # Next.js 14 App Router + Plain CSS + PWA + Electron Windows EXE
    ├── electron/            # Secure Electron main.cjs, preload.cjs, builder-config.json
    ├── public/              # Logo SVG/PNG, PWA icons, manifest.json, sw.js, offline.html
    ├── src/
    │   ├── app/             # Login-first (auth) + 14 (protected) CRM routes (each with its own .css)
    │   ├── components/      # Reusable UI components (each with its own .css)
    │   ├── services/api/    # Centralized apiClient + module API services
    │   ├── contexts/        # AuthContext, ThemeContext, ToastContext
    │   ├── hooks/           # useOfflineQueue, useDebounce
    │   └── styles/tokens.css
    └── .env.example
```

---

## Quick Start (Windows `cmd.exe` / PowerShell / macOS / Linux)

### 1. Configure & Start Backend
```cmd
cd Backend
copy .env.example .env
```
Open `Backend/.env` and set:
- `MONGODB_URI` — your MongoDB Atlas connection string
- `JWT_SECRET` — a strong random secret string
- (Optional) `CLOUDINARY_*` — only if you want to upload client/property attachments

Install dependencies, seed your consultant account, and start the backend:
```cmd
npm install
npm run seed
npm run dev
```
Default seeded login (customizable in `Backend/.env`):
- **Email:** `gaurav@realestatetracker.in`
- **Password:** `ChangeMe@123`

Backend runs on `http://localhost:5000` (health check: `GET http://localhost:5000/api/health`).

### 2. Configure & Start Client (Web & Mobile PWA)
Open a second terminal:
```cmd
cd Client
copy .env.example .env.local
npm install
npm run dev
```
Open `http://localhost:3000`. Unauthenticated visitors are automatically routed to `/login`.

### 3. Run or Package Windows Desktop App (Electron EXE)
The Electron app wraps the exact same Next.js Client and connects to the same Backend APIs:
```cmd
cd Client
npm run electron:dev
```
To build an installable Windows `.exe` (NSIS installer in `Client/dist/`):
```cmd
cd Client
npm run electron:build
```

---

## Core Business Rules Implemented

- **Login-First Security:** All protected routes require valid JWT authentication (HTTP-only cookie + Bearer token support). Passwords are hashed with `bcryptjs` (cost 12).
- **Permanent Client Lifecycle (`P-001 → L-001 → D-001`):** Converting a Prospect to a Lead runs in a transaction-safe service, preserves the original Prospect permanently, records exact IST timestamp and weekday, and links all prior Prospect activities to the Lead timeline.
- **Weekly Target & Performance Engine (Tue–Sun working days, Mon review):**
  - Daily target: `4–5` prospects/day; Weekly minimum: `24`, Stretch: `30`.
  - Daily consistency and weekly achievement are evaluated **separately** — a missed individual day never penalizes weekly target achievement if the 6-day total reaches `>= 24`.
  - Weighted score: Prospect Generation (30%), Follow-up Discipline (20%), Meetings & Site Visits (20%), Deals & Revenue (20%), Reporting Discipline (10%).
- **Automated Cron Jobs (`Asia/Kolkata`, idempotent):**
  - `08:30 AM` daily — Morning briefing & daily tracker initialization
  - `07:30 PM` daily — Daily target check, overdue follow-ups, missing report reminder
  - `11:00 AM` Friday — Weekend site visit & meeting confirmation alert
  - `09:00 PM` Sunday — Weekly activity aggregation
  - `08:00 AM` Monday — Previous week audit & immutable `WeeklyPerformance` snapshot
- **Smart Import & Export:**
  - Upload CSV, XLSX, or XLS → Smart auto-suggested column mapping → **Mandatory Validate & Preview step** → Choose duplicate strategy (`Skip`, `Update Existing`, or `Import as New`) → Execute import.
  - Export any module as `.xlsx` or `.csv`, plus full authenticated JSON backup & validated restore.

---

## REST API Reference (Base: `/api`)

| Module | Endpoints |
| :--- | :--- |
| Auth | `POST /auth/login`, `POST /auth/register`, `GET /auth/me`, `POST /auth/logout`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `POST /auth/change-password` |
| Dashboard | `GET /dashboard/summary` |
| Prospects | `GET /prospects`, `POST /prospects`, `GET /prospects/:id`, `PUT /prospects/:id`, `POST /prospects/:id/notes`, `POST /prospects/:id/convert`, `DELETE /prospects/:id` |
| Leads | `GET /leads`, `GET /leads/:id`, `PUT /leads/:id`, `POST /leads/:id/notes` |
| Follow-ups | `GET /follow-ups`, `POST /follow-ups`, `PUT /follow-ups/:id`, `DELETE /follow-ups/:id` |
| Meetings | `GET /meetings`, `POST /meetings`, `PUT /meetings/:id`, `DELETE /meetings/:id` |
| Site Visits | `GET /site-visits`, `POST /site-visits`, `PUT /site-visits/:id`, `DELETE /site-visits/:id` |
| Deals | `GET /deals`, `POST /deals`, `PUT /deals/:id`, `DELETE /deals/:id` |
| Daily Tracker | `GET /daily-tracker`, `POST /daily-tracker/submit`, `GET /daily-tracker/history` |
| Performance | `GET /performance`, `POST /performance/audit-now` |
| Activities & Projects | `GET /activities`, `GET/POST/PUT/DELETE /projects` |
| Import / Export / Backup | `POST /data/import/upload`, `POST /data/import/:jobId/preview`, `POST /data/import/:jobId/confirm`, `GET /data/import/jobs`, `GET /data/export`, `GET /data/backup`, `POST /data/restore` |
| Settings & Notifications | `GET/PUT /settings`, `GET /notifications`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all` |
| Optional Media | `POST /uploads/media` |
