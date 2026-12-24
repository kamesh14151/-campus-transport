# Campus Transport — College Transport Management (V1)

Internal college transport system, Version 1. Frappe Desk–style UI with a premium
black theme. Built from the functional specification
*College Transport Management ERP — Frappe / ERPNext Functional Specification*
(24 December 2026).

V1 is a Vite + React + TypeScript front-end prototype: data is seeded demo data
persisted in `localStorage`. It proves the screens and workflows before the
Frappe/ERPNext build (see Roadmap).

## Run locally

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build into dist/
npm run preview  # preview the production build
```

Requires Node.js 18+.

## Demo logins

> Fictional demo accounts, shown on the login page for the college demo.
> Change/remove them before entering any real driver data.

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

Data persists in `localStorage` (`campus-transport:*:v1` keys). Clear site data
to reset to the demo seed.

## Project structure

```
src/
  App.tsx     screens, auth, dashboard, list/form/complaint workflows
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
