# Campus Transport — College Transport Management ERP

Production-ready internal **College Transport Management ERP** built on the **Frappe Framework (v15)**, **ERPNext (v15)**, and **Frappe HRMS (v15)** using **Frappe Desk UI** only.

## Architecture
- **Core Stack**: Frappe Framework `version-15`, ERPNext `version-15` (Accounts/Suppliers/Vehicle), Frappe HRMS `version-15` (Employee, Vehicle Log), and custom app `campus_transport`.
- **Zero Core Forks**: Frappe, ERPNext, and HRMS are unmodified. `Vehicle` is extended exclusively via `Custom Field` and `Property Setter` fixtures and `doc_events` hooks.
- **Single Canonical Driver Master**: `Transport Driver Profile` (linked optionally to HRMS `Employee` and `User`).
- **Central Compliance Register**: `Transport Document` is the single source of truth for expiry (RC, Insurance, FC, Permit, PUC, Driving Licence, Badge, Road Tax) with private file attachments and daily scheduled alerts at 30/15/7 days and expired.
- **Server-Side Security**: `has_permission`, `permission_query_conditions`, `permlevel` field restrictions, and `validate` hooks enforce role isolation on both Desk and REST APIs.

## DocTypes (`Campus Transport` module)
- **V1 Implemented**: `Vehicle` (extended), `Transport Driver Profile`, `Transport Document`, `Transport Complaint`, `Transport Campus`
- **V2-Ready (Schema & Validations)**: `Transport Route`, `Route Stop`, `Vehicle Assignment`, `Transport Trip`, `Trip Stop Log`, `Daily Vehicle Inspection`, `Driver Duty`, `Transport Expense`, `Maintenance Job`

## Roles
- `Transport Super Admin`: Full access, users/roles, overrides, audit.
- `Transport Manager`: Fleet, drivers, compliance documents, assignments, maintenance release, complaints inbox.
- `Accounts Staff`: Read operational data, manage transport expenses/suppliers.
- `Maintenance Staff`: Read fleet/inspections, manage maintenance jobs (cannot release vehicles if manager clearance required).
- `Driver`: Own profile/bus/complaints only (`driver-dashboard`).

## Setup & Bench Commands
```bash
# 1. Start MariaDB & Redis, then initialize bench (version-15)
bench init frappe-bench --frappe-branch version-15 --python python3.12
cd frappe-bench
bench get-app erpnext --branch version-15
bench get-app hrms --branch version-15
bench get-app /path/to/campus_transport

# 2. Create site & install apps
bench new-site transport.localhost
bench --site transport.localhost install-app erpnext hrms campus_transport
bench use transport.localhost

# 3. Migrate, build assets, and seed demo data
bench --site transport.localhost migrate
bench build --app campus_transport
bench --site transport.localhost execute campus_transport.setup.seed.seed_all

# 4. Run automated tests
bench --site transport.localhost set-config allow_tests true
bench --site transport.localhost run-tests --app campus_transport
```

## Demo Accounts (Development Only)
> **WARNING**: Demo accounts are for local development/testing only. Force password changes and disable/remove demo accounts before loading real institutional data. Never display passwords on the login page.

- `transport.admin@college.edu` — `Transport Super Admin` (Password: `Demo@User2026!`)
- `transport.manager@college.edu` — `Transport Manager` (Password: `Demo@User2026!`)
- `accounts.transport@college.edu` — `Accounts Staff` (Password: `Demo@User2026!`)
- `maintenance.transport@college.edu` — `Maintenance Staff` (Password: `Demo@User2026!`)
- `driver1@college.edu` .. `driver6@college.edu` — `Driver` (Password: `Demo@User2026!`)

## Backup, Restore & Deployment
```bash
# Backup database + public + private files together
bench --site transport.localhost backup --with-files

# Restore to staging/production
bench --site <site> restore <database.sql.gz> --with-public-files <files.tar> --with-private-files <private-files.tar>
```
- **Environments**: Maintain separate `dev`, `staging`, and `production` sites (`transport.localhost`, `staging.transport.college.edu`, `transport.college.edu`).
- **Rollback**: Tag releases in Git, keep pre-deploy `backup --with-files` snapshots, and roll back via `git checkout <tag> && bench --site <site> restore ... && bench migrate && bench build`.

## Roadmap
- **Phase 0 & V1 (Complete)**: Bench/site/roles, Transport Overview dashboard, Bus Details (8 seeded buses), Drivers (6 seeded drivers), Driver Login & Complaints, Admin Complaints Inbox, Profile Menu (My Profile, Settings, Change Password, Users & Roles, Log out), Routes & Trips 404 V2 placeholder.
- **Phase 2–3 (V2)**: Routes & Stops UI, Effective-dated Vehicle Assignment & Driver Duty, Trip Operations & Stop Logs.
- **Phase 4–5 (V2)**: Daily Vehicle Inspection & Maintenance Job workflows, Transport Expense & ERPNext Accounts integration.
- **Phase 6–7 (V2)**: Native Frappe Reports & Charts, UAT & Production Rollout.
