# Campus Transport — College Transport Management (V1)


## Single source of truth

This GitHub repository is the **single source of truth** for Campus Transport design and code.
The Space live preview and this repo must use the same layout, sidebar, header, dashboard cards,
list/form styling, blue Frappe theme, profile menu and mock bus/driver images. Make design changes
here first, then mirror them to any preview — do not maintain a separate design elsewhere.

Mock bus/driver images are local SVG illustrations in `public/images/` (offline-safe, no external
photo licensing). Vehicle `image` and driver `photo` fields accept a `/images/...` path or an
http(s) URL; existing databases are migrated automatically (column added + mock images backfilled).

Internal college transport system, Version 1. Frappe Desk–style UI with a Frappe blue theme. Built from the functional specification
*College Transport Management ERP — Frappe / ERPNext Functional Specification*
(24 December 2026).

V1 is now a complete end-to-end app: Vite + React + TypeScript frontend,
Node/Express API backend, and SQLite database (`node:sqlite`, no native build).
Demo data is seeded into the database on first run only.

## Run locally

```bash
npm install
cp .env.example .env   # set JWT_SECRET to a long random value
npm run dev            # API :3001 + frontend http://localhost:5173 (proxies /api)
npm run build          # typecheck + production frontend build into dist/
npm start              # production: API + built frontend on PORT (default 3001)
```

Requires Node.js 22.5+ (built-in `node:sqlite`). Database file defaults to
`data/campus-transport.db` (gitignored); set `DATABASE_PATH` to change it.
Demo buses/drivers/complaints and demo users are seeded automatically when
the database is empty.

## Architecture & security

- **Backend** (`server/`): Express API, SQLite tables `users`, `vehicles`,
  `drivers`, `complaints`, `audit_log`. Parameterized SQL only.
- **Passwords**: bcrypt-hashed (cost 12), never returned by the API.
- **Sessions**: JWT in an `httpOnly`, `SameSite=Lax` cookie (`Secure` in
  production), 12-hour expiry. `JWT_SECRET` is required in production.
- **RBAC**: admin/manager = transport office (all buses, drivers, complaints,
  dashboard); driver = only own profile, assigned bus and own complaints.
  Enforced server-side on every route.
- **Hardening**: Helmet headers, CORS restricted to `CORS_ORIGIN`, login
  rate limiting (20 attempts / 15 min), Zod validation on every input,
  unique registration/driver-code/email/licence constraints, audit log for
  logins and create/update/delete actions.
- **Change password**: `POST /api/auth/change-password` (current + new).

## API

| Method | Route | Who |
| --- | --- | --- |
| POST | `/api/auth/login` · `/api/auth/logout` · `/api/auth/change-password` | any / logged-in |
| GET | `/api/auth/me` | logged-in |
| GET/POST | `/api/vehicles`, `/api/drivers` | staff |
| PUT/DELETE | `/api/vehicles/:id`, `/api/drivers/:id` | staff |
| GET | `/api/driver/me` | driver (own profile, bus, complaints) |
| GET/POST | `/api/complaints` | driver: own · staff: all / driver creates |
| PATCH | `/api/complaints/:id` | staff (status + reply) |
| GET | `/api/dashboard` | staff |
| GET | `/api/health` | public |

## Demo logins

> Fictional demo accounts for local/demo use only. They are **not** shown on
> the login page. Change every demo password (or set `SEED_*_PASSWORD` in
> `.env` before first run on a fresh DB) before entering any real data.

| Role | Email | Password |
| --- | --- | --- |
| Transport Super Admin | `admin@college.edu` | `admin123` |
| Transport Manager | `manager@college.edu` | `manager123` |
| Drivers (6 seeded) | `driver1@college.edu` … `driver6@college.edu` | `driver123` |

## Features (V1)

- **Login** — admin, manager and per-driver accounts.
- **Transport Overview (admin dashboard)** — number cards: total/active/
  maintenance/inactive-retired/accident-hold buses, total seats, documents
  expiring ≤30 days / expired, total & available drivers, licences expiring,
  open complaints, plus an Attention Required list.
- **Bus Details** — Frappe-style list (search) + form with every §4.1 vehicle
  field: registration, name, type, make/model/year, seating capacity, category
  (college-owned/leased/hired), fuel, odometer, operational status, campus,
  RC, insurance (provider/policy/expiry), FC, permit, PUC, service dates, notes.
  Add / edit / delete. Seeded with 8 demo buses.
- **Drivers (admin)** — list + form with every §4.2 driver-profile field: code,
  name, login email, mobile/alternate, address, emergency contact, category
  (permanent/contract/outsourced), joining/contract-end, department, licence
  number/class/authority/issue/expiry, badge, availability & verification
  status, assigned bus/route, remarks. Add / edit / delete. Seeded with
  6 demo drivers.
- **Driver login** — a driver sees only their own dashboard: assigned bus and
  route, licence expiry, profile, and can raise complaints/issues
  (category, priority, bus, description) and track status and the transport
  office reply.
- **Complaints inbox (admin)** — all driver complaints; update status
  (Open / In Progress / Resolved / Closed) and reply. Seeded with 3 complaints.
- **Routes & Trips** — 404 placeholder page in V1, by design.

Data persists in SQLite (`data/campus-transport.db` by default). Delete the
database file to reset to the demo seed.

## Project structure

```
server/
  index.ts    Express API: auth, RBAC, CRUD, complaints, dashboard
  db.ts       SQLite schema, seeding, audit log
  fields.ts   §4.1/§4.2 column lists
src/
  App.tsx     screens, auth, dashboard, list/form/complaint workflows (API-driven)
  data.ts     types, §4.1/§4.2 field definitions, demo seed data
  styles.css  Frappe Desk style, black premium theme
  main.tsx    entry point
```

## Roadmap — Frappe / ERPNext phase (per specification)

V1 screens map onto the spec's target architecture; nothing here is a claim
that these DocTypes already exist in standard Frappe apps.

1. **Foundation** — install compatible Frappe + ERPNext + HRMS branches on one
   bench/site; company, Transport cost centre, roles, email, tested backups.
2. **Custom app `campus_transport`** — transport DocTypes live here; never edit
   Frappe/ERPNext/HRMS core. Export fixtures for roles, custom fields,
   workflows and notifications.
3. **Masters** — reuse HRMS Vehicle / Vehicle Log (extend, don't fork),
   Transport Driver Profile linked to HRMS Employee (contract drivers without
   an Employee link), Transport Route + Route Stop, Transport Document
   register as the single compliance-expiry source of truth.
4. **Assignment & duty** — effective-dated Vehicle Assignment (history, never
   overwritten), Driver Duty referencing HRMS Attendance; overlap and
   availability validations server-side.
5. **Trip operations** — Transport Trip + Trip Stop Log, dispatch readiness
   (vehicle/driver status, licence, inspection), breakdown → maintenance job.
   This replaces the V1 404 Routes & Trips page.
6. **Inspection & maintenance** — Daily Vehicle Inspection blocking dispatch
   on failure until authorised clearance; maintenance workflow and release.
7. **Expenses & accounts** — HRMS Vehicle Log for fuel/service, ERPNext
   Purchase Invoice / Expense Claim for accounting; no shadow ledger.
8. **Reports & alerts** — dashboard, 30/15/7-day expiry reminders via
   scheduled jobs, operational and cost reports.
9. **Pilot & production** — data migration, staff training, UAT, security
   review (private attachments for RC/insurance/licence), deployment,
   monitoring, rollback/restore procedure.

Out of scope (spec §1.1): student/parent portal, public booking, Frappe CRM.
GPS/live tracking is a later phase requiring hardware/provider decisions.

## References

- Frappe Framework — DocTypes, Users & Permissions, Notifications, Field Types,
  Installation: https://docs.frappe.io/framework
- Frappe HR — Fleet Management, Vehicle, Vehicle Log: https://docs.frappe.io/hr
