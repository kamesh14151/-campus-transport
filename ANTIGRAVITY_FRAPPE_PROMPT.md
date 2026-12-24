# Antigravity Prompt — College Transport Management ERP (Frappe)

Copy-paste everything below into Antigravity.

---

Build a complete, production-ready **College Transport Management ERP** using the **Frappe Framework** (Frappe Desk UI only — no separate React frontend). Follow Frappe CRM / ERPNext design and UX patterns exactly: Desk sidebar/workspace, list views, form views with sections, number cards, status indicators, top header with search (Ctrl+K), notifications, and top-right profile avatar dropdown (My Profile, Settings, Change Password, Users & Roles, Log out — all working).

## Context
- Internal, staff-only college transport department system. No student login, no parent portal, no public booking.
- One college initially, multi-campus fields kept optional.
- Use Frappe Framework + ERPNext (Accounts/Suppliers only as needed) + Frappe HRMS (Employee, Vehicle, Vehicle Log) + one custom app named `campus_transport`. Do NOT fork or edit Frappe/ERPNext/HRMS core. Pin compatible major-version branches.
- Do NOT use Frappe CRM (sales pipeline does not fit internal transport).
- Single canonical driver master: custom `Transport Driver Profile` linked to HRMS Employee (optional for contract drivers). Do not duplicate with ERPNext Driver.
- Vehicle: reuse HRMS Vehicle, extend with custom fields/companion DocTypes only.
- All expiry alerts, approvals, financial actions auditable. Assignment history effective-dated, never overwritten.
- Theme: Frappe blue. Premium, clean Desk look.

## Version 1 scope (build this first, complete end-to-end)
1. **Login** — Frappe login, role-based redirect.
2. **Dashboard / Transport Overview workspace** — number cards: Total Buses, Active, Under Maintenance, Inactive/Retired, Accident Hold, Total Seats, Documents Expiring ≤30 days, Documents Expired, Total Drivers, Drivers Available, Licences Expiring ≤30 days, Open Complaints. Shortcuts, status/fuel breakdowns, Attention Required alerts, Fleet-at-a-glance with bus images.
3. **Bus Details (Vehicle)** — list view with search/filters/thumbnails + full form:
   - Identity: License Plate/Registration Number (unique, required), Vehicle Name, Vehicle Type (Bus/Mini Bus/Van/Car/Other), Make, Model, Model Year, Vehicle Image
   - Capacity: Seating Capacity (required, >0), Vehicle Category (College-owned/Leased/Hired)
   - Fuel & Operation: Fuel Type, Fuel UOM, Last Odometer (updated via logs, not manual edits)
   - Registration: Registration Date, RC Number + attachment
   - Insurance: Provider, Policy Number, Start/Expiry
   - Compliance: FC Number/Expiry, Permit Type/Number/Expiry, PUC Number/Expiry
   - Operations: Operational Status (Active/Inactive/Under Maintenance/Retired/Accident Hold), Home Campus, Notes
   - Seed 8 mock buses with distinct mock bus images.
4. **Drivers (Transport Driver Profile)** — list with photo avatars + full form:
   - Person: Employee link (optional), Driver Name, Driver Code (unique), Photo
   - Contact: Mobile (required, validated), Alternate, Address, Emergency Contact Name/Number/Relationship
   - Employment: Category (Permanent/Contract/Outsourced), Joining Date, Contract End Date, Department
   - Licence: Licence Number (unique), Licence Class, Issuing Authority, Issue/Expiry, Badge Number/Expiry
   - Status: Availability (Available/On Duty/On Leave/Suspended/Inactive), Verification (Pending/Verified/Rejected), Assigned Bus, Assigned Route, Remarks
   - Seed 6 mock drivers with distinct mock portrait images and driver login users.
5. **Driver login** — driver sees only own dashboard: assigned bus (with image)/route, own profile, licence expiry countdown; can raise **Complaints/Issues** (category: Vehicle/Route/Passenger/Other, priority, bus, description, optional photo) and track status + office reply. Driver must never access other drivers' data or admin pages (server-side permission checks).
6. **Complaints inbox (admin)** — all complaints, change status (Open/In Progress/Resolved/Closed), reply to driver.
7. **Routes & Trips page** — for V1, show a clean **404 / Coming in Version 2** placeholder page only.
8. **Profile menu** — top-right avatar dropdown exactly like Frappe CRM/ERPNext: name/email/role header, My Profile (view/edit account; drivers edit contact/emergency), Settings (theme Light/Dark/Automatic, account/session info), Change Password (verify current, sign out other sessions), Users & Roles (admin only), Log out. Closes on outside click/Escape, keyboard accessible, mobile responsive.

## Roles & permissions (enforce server-side, not just hidden buttons)
- Transport Super Admin: full access, users/roles, overrides, audit.
- Transport Manager: vehicles, drivers, routes, assignments, trips, inspections, documents, maintenance, complaints.
- Accounts Staff: expenses/accounting, read operational data, no compliance master edits.
- Maintenance Staff: vehicle/inspection read, maintenance jobs, no independent vehicle release if policy requires manager.
- Driver: own profile/bus/complaints only.
- Use Role Permission Manager, permission levels for sensitive fields, User Permissions for campus restriction. Private file attachments for RC/insurance/licence (no public URLs).

## Security & backend rules
- Server-side Python validation hooks for all critical rules; client scripts only for UX.
- Unique registration number, driver code, licence number, route code.
- No overlapping active vehicle/driver assignments (V2-ready validation).
- Block dispatch/assignment when vehicle Under Maintenance/Retired/Accident Hold, driver inactive/suspended/on leave, or licence/insurance/FC/permit/PUC expired.
- Odometer never moves backwards; trip distance calculated.
- Expiry reminders at 30/15/7 days + expired alert (scheduled daily job, test timezone).
- Audit: Created/Modified/Approved By + timestamps, status history, comments.
- Backups: database + private files together, test restore.
- Demo accounts only for development; force password change before real data. Never display demo passwords on login page.

## Data model to create (custom app `campus_transport`, Transport module)
Transport Route, Route Stop (child), Transport Driver Profile, Vehicle Assignment, Transport Trip, Trip Stop Log (child), Daily Vehicle Inspection, Transport Document (central compliance register — single source of truth for expiry; vehicle/driver forms show summaries only), Driver Duty, Transport Complaint, Transport Expense, Maintenance Job (only if ERPNext Asset Maintenance/Repair insufficient).
- V1 must fully implement: Vehicle, Driver Profile, Complaint, Dashboard, Profile/Settings.
- Create remaining DocTypes with fields/workflows ready for V2, but keep Routes/Trips UI as 404 in V1.
- Naming series for transactions, stable unique codes for masters, Link fields, child tables, fixtures for roles/custom fields/workflows/notifications exported to Git.

## Workflows
- Vehicle: create → verify documents → Active; maintenance/accident/retired blocks assignment; release clearance required to return Active.
- Driver: create → verify licence → Available; expired/suspended licence blocks assignment; contract end alerts + blocks future assignment.
- Inspection (V2): failed inspection blocks dispatch until clearance; authorised override with reason only.
- Complaint: Open → In Progress → Resolved/Closed with office reply visible to driver.

## Reports (native Frappe reports/charts first; Insights optional later)
Fleet Register, Document Expiry, Daily Trip Operations, Vehicle Utilisation, Driver Duty & Attendance, Inspection Defects, Maintenance History, Fuel Efficiency (only with trustworthy odometer/fuel data), Transport Expense Summary, Route Performance.

## Implementation phases
0 Foundation (bench/site/company/cost centre/email/backups/roles) → 1 Masters (Vehicle, Driver, Route/Stops, Document Register) → 2 Assignment & Duty → 3 Trip Operations → 4 Inspection & Maintenance → 5 Expenses & Accounts → 6 Reports & Alerts → 7 Pilot/UAT/training/production.
V1 deliverable = login, dashboard cards, Bus Details, Drivers, driver login + complaints, profile menu, Routes 404.

## Acceptance tests (must pass and show proof)
- Admin login → dashboard cards correct counts; bus/driver CRUD with validation errors on duplicates/missing required fields.
- Driver login → sees only own bus/profile/complaints; direct URL/API access to admin/other driver data is denied.
- Driver raises complaint → admin sees it, replies, changes status → driver sees reply/status.
- Profile dropdown, My Profile edit, Settings theme, Change Password (wrong current rejected, correct works, other sessions signed out), Logout.
- Expiry test records trigger 30/15/7-day and expired alerts.
- Mobile + desktop screenshots of login, dashboard, bus list/form, drivers list/form, complaints, profile menu, Routes 404.
- Backup + restore tested.

## Deliverables
- Git repo with custom app `campus_transport`, README (setup, bench commands, demo accounts with warning, architecture, DocType list, roles, roadmap), `.gitignore`, fixtures, automated tests for blocking validations.
- Separate dev/staging/production sites; document deployment + rollback.
- Confirm Indian/Tamil Nadu compliance document types with transport admin before finalising mandatory fields.

Start with Phase 0 + V1, show screenshots and test results, then continue phase by phase. Ask me only for decisions that change scope; otherwise use the defaults above.
