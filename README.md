# Sona College Transport ERP (`campus_transport`)

Internal, staff-only **College Transport Management ERP** for **Sona College of Technology** built on **Frappe Framework (`version-15`)**, **ERPNext (`version-15`)**, and **Frappe HRMS (`version-15`)** using **Frappe Desk UI** only.

- **Version 1 Screenshots**: See [`output/version-1/`](output/version-1/README.md) for all desktop and mobile UI captures.
- **No Core Forks**: Frappe, ERPNext, and HRMS remain untouched; `Vehicle` is extended exclusively via `Custom Field`, `Property Setter`, and `doc_events` hooks.

---

## 1. Prerequisites

Ensure the following are installed on your machine:
- **Python 3.11 / 3.12**
- **Node.js 18+ & Yarn**
- **MariaDB 10.6+** (configured with `utf8mb4` / `utf8mb4_unicode_ci`)
- **Redis**
- **Git** & **`frappe-bench`** (`pip install frappe-bench` or `uv tool install frappe-bench --python python3.12`)

### macOS (Homebrew) Quick Setup
```bash
brew install mariadb redis yarn python@3.12
brew services start mariadb
brew services start redis
uv tool install frappe-bench --python /opt/homebrew/bin/python3.12
```

---

## 2. Clone & Install Step-by-Step

### Step 1: Initialize Frappe Bench (`version-15`)
> **Note**: Create `frappe-bench` in a path **without spaces** (e.g., `~/frappe-bench`).
```bash
bench init ~/frappe-bench --frappe-branch version-15 --python python3.12
cd ~/frappe-bench
```

### Step 2: Fetch ERPNext, HRMS, and Clone This Repository
```bash
bench get-app erpnext --branch version-15
bench get-app hrms --branch version-15
bench get-app https://github.com/kamesh14151/-campus-transport.git --branch main
```
*(Or if you already cloned the repo locally, run `bench get-app /path/to/-campus-transport` or symlink it into `~/frappe-bench/apps/campus_transport` and run `uv pip install -e apps/campus_transport --python env/bin/python`.)*

### Step 3: Start Bench Redis & Create Site
```bash
redis-server config/redis_cache.conf --daemonize yes
redis-server config/redis_queue.conf --daemonize yes

bench new-site transport.localhost --mariadb-root-password <your-mariadb-root-pw> --admin-password admin
bench --site transport.localhost install-app erpnext
bench --site transport.localhost install-app hrms
bench --site transport.localhost install-app campus_transport
bench use transport.localhost
```

### Step 4: Migrate, Build Assets, and Seed Demo Data
```bash
bench --site transport.localhost migrate
bench build
bench --site transport.localhost execute campus_transport.setup.seed.seed_all
bench --site transport.localhost clear-cache
```

---

## 3. Running the Application

Start the development web server:
```bash
cd ~/frappe-bench
bench serve --port 8000
```
*(Or run `bench start` to start web, socketio, background workers, and scheduler together.)*

Open in your browser:
- **Login**: `http://127.0.0.1:8000/login`
- **Admin / Transport Incharge Home**: `http://127.0.0.1:8000/app/campus-transport`
- **Driver Portal**: `http://127.0.0.1:8000/app/driver-dashboard` (Drivers are redirected here automatically)

---

## 4. Demo Accounts (Development Only)

> **SECURITY WARNING**: Demo accounts are for local development/testing only. Force password changes and disable or remove all demo accounts before loading real institutional data. Never display demo passwords on the login page.

| Role | Email | Password | Landing Page |
| :--- | :--- | :--- | :--- |
| `Transport Super Admin` | `transport.admin@college.edu` | `Demo@User2026!` | `/app/campus-transport` |
| `Transport Manager` (Incharge) | `transport.manager@college.edu` | `Demo@User2026!` | `/app/campus-transport` |
| `Accounts Staff` | `accounts.transport@college.edu` | `Demo@User2026!` | `/app/campus-transport` |
| `Maintenance Staff` | `maintenance.transport@college.edu` | `Demo@User2026!` | `/app/campus-transport` |
| `Driver` (6 seeded) | `driver1@college.edu` .. `driver6@college.edu` | `Demo@User2026!` | `/app/driver-dashboard` |

---

## 5. Architecture & DocTypes

### Roles & Permissions
- **Transport Super Admin**: Full system access, `Users & Roles`, overrides, and audit.
- **Transport Manager**: Vehicles, drivers, compliance documents, assignments, maintenance release, and complaints inbox.
- **Accounts Staff**: Operational read access and `Transport Expense` management.
- **Maintenance Staff**: Vehicle/inspection read access, `Maintenance Job`, and complaints (cannot release vehicles independently if manager clearance is required).
- **Driver**: Strict server-side & UI isolation — sees only own profile, assigned bus, licence expiry countdown, and own complaints.

### DocTypes (`Campus Transport` Module)
- **V1 Implemented**: `Vehicle` (extended), `Transport Driver Profile`, `Transport Document` (central compliance register with private attachments & 30/15/7-day + expired daily alerts), `Transport Complaint`, `Transport Campus`.
- **V2-Ready (Schema & Validations)**: `Transport Route`, `Route Stop`, `Vehicle Assignment`, `Transport Trip`, `Trip Stop Log`, `Daily Vehicle Inspection`, `Driver Duty`, `Transport Expense`, `Maintenance Job`.

---

## 6. Running Automated Tests

```bash
cd ~/frappe-bench
bench --site transport.localhost set-config allow_tests true
bench --site transport.localhost run-tests --app campus_transport --module campus_transport.campus_transport.tests.test_v1
```

---

## 7. Backup, Restore & Deployment

```bash
# Backup database + public + private files together
bench --site transport.localhost backup --with-files

# Restore to staging/production
bench --site <site> restore <database.sql.gz> --with-public-files <files.tar> --with-private-files <private-files.tar>
```
- **Environments**: Maintain separate `dev`, `staging`, and `production` sites.
- **Rollback**: Tag releases in Git (`v1.0.0`, etc.), take a `backup --with-files` snapshot before deploying, and roll back with `git checkout <tag> && bench --site <site> restore ... && bench migrate && bench build`.

---

## 8. Roadmap
- **Phase 0 & V1 (`v1.0.0` — Complete)**: Bench/site/roles, Sona College Transport workspace with 12 number cards & 4 Frappe Charts, Bus Details (8 vehicles), Drivers (6 drivers), Driver Portal & Complaints, Admin Complaints Inbox, Profile Menu, Routes & Trips 404 V2 placeholder.
- **Phase 2–3 (V2)**: Routes & Stops UI, Effective-dated Vehicle Assignment & Driver Duty, Trip Operations & Stop Logs.
- **Phase 4–5 (V2)**: Daily Vehicle Inspection & Maintenance Job workflows, Transport Expense & ERPNext Accounts integration.
- **Phase 6–7 (V2)**: Native Frappe Reports & Charts, UAT & Production Rollout.
