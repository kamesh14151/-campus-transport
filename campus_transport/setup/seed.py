import os

import frappe
from frappe.utils import add_days, today


BUS_PALETTES = [
	("#1b6ef3", "#dbeafe", "BUS 01 · MAIN"),
	("#0f766e", "#ccfbf1", "BUS 02 · NORTH"),
	("#2563eb", "#e0e7ff", "BUS 03 · SOUTH"),
	("#b45309", "#fef3c7", "MINI 04 · CITY"),
	("#4338ca", "#e0e7ff", "BUS 05 · EXPRESS"),
	("#dc2626", "#fee2e2", "BUS 06 · HOLD"),
	("#6b7280", "#f3f4f6", "VAN 07 · STAFF"),
	("#047857", "#d1fae5", "EV 08 · GREEN"),
]

DRIVER_PALETTES = [
	("#1d4ed8", "#dbeafe", "RK", "Rajesh Kumar"),
	("#0f766e", "#ccfbf1", "SM", "Suresh Mani"),
	("#7c3aed", "#ede9fe", "AP", "Arun Pandian"),
	("#b45309", "#fef3c7", "KV", "Karthik Vel"),
	("#be123c", "#ffe4e6", "MS", "Murugan S"),
	("#0369a1", "#e0f2fe", "VN", "Vijay Nathan"),
]


def generate_mock_images():
	img_dir = frappe.get_app_path("campus_transport", "public", "images")
	os.makedirs(img_dir, exist_ok=True)

	# Generic bus placeholder
	_write_bus_svg(os.path.join(img_dir, "bus-placeholder.svg"), "#1b6ef3", "#dbeafe", "CAMPUS BUS")

	for idx, (primary, bg, label) in enumerate(BUS_PALETTES, start=1):
		_write_bus_svg(os.path.join(img_dir, f"bus-{idx:02d}.svg"), primary, bg, label)

	for idx, (primary, bg, initials, name) in enumerate(DRIVER_PALETTES, start=1):
		_write_driver_svg(os.path.join(img_dir, f"driver-{idx:02d}.svg"), primary, bg, initials, name)


def _write_bus_svg(path, primary, bg, label):
	svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 220" width="400" height="220">
  <rect width="400" height="220" fill="{bg}"/>
  <rect x="0" y="175" width="400" height="45" fill="#cbd5e1"/>
  <rect x="40" y="55" width="320" height="110" rx="14" fill="{primary}"/>
  <rect x="58" y="72" width="52" height="38" rx="4" fill="#eff6ff"/>
  <rect x="118" y="72" width="52" height="38" rx="4" fill="#eff6ff"/>
  <rect x="178" y="72" width="52" height="38" rx="4" fill="#eff6ff"/>
  <rect x="238" y="72" width="52" height="38" rx="4" fill="#eff6ff"/>
  <rect x="298" y="72" width="48" height="52" rx="4" fill="#bfdbfe"/>
  <rect x="40" y="122" width="250" height="12" fill="#ffffff" opacity="0.25"/>
  <circle cx="105" cy="168" r="22" fill="#1e293b"/>
  <circle cx="105" cy="168" r="10" fill="#94a3b8"/>
  <circle cx="295" cy="168" r="22" fill="#1e293b"/>
  <circle cx="295" cy="168" r="10" fill="#94a3b8"/>
  <text x="200" y="34" text-anchor="middle" font-family="system-ui, sans-serif" font-size="16" font-weight="700" fill="{primary}">{label}</text>
</svg>"""
	with open(path, "w") as f:
		f.write(svg)


def _write_driver_svg(path, primary, bg, initials, name):
	svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240">
  <rect width="240" height="240" fill="{bg}"/>
  <circle cx="120" cy="88" r="42" fill="{primary}" opacity="0.9"/>
  <path d="M52 215 C52 162, 188 162, 188 215 Z" fill="{primary}"/>
  <text x="120" y="100" text-anchor="middle" font-family="system-ui, sans-serif" font-size="30" font-weight="700" fill="#ffffff">{initials}</text>
  <text x="120" y="228" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" font-weight="600" fill="#ffffff">{name}</text>
</svg>"""
	with open(path, "w") as f:
		f.write(svg)


def seed_all():
	generate_mock_images()
	ensure_campus()
	ensure_demo_users()
	seed_vehicles()
	seed_drivers()
	seed_documents()
	seed_complaints()
	frappe.db.commit()


def ensure_campus():
	if not frappe.db.exists("Transport Campus", "Sona Main Campus"):
		frappe.get_doc(
			{
				"doctype": "Transport Campus",
				"campus_name": "Sona Main Campus",
				"campus_code": "SCT-MAIN",
				"city": "Salem",
				"is_active": 1,
				"address": "Sona College of Technology, Junction Main Road, Salem, Tamil Nadu 636005",
			}
		).insert(ignore_permissions=True)


def _upsert_user(email, first_name, last_name, roles, password="Demo@User2026!"):
	if frappe.db.exists("User", email):
		user = frappe.get_doc("User", email)
	else:
		user = frappe.get_doc(
			{
				"doctype": "User",
				"email": email,
				"first_name": first_name,
				"last_name": last_name,
				"enabled": 1,
				"send_welcome_email": 0,
				"new_password": password,
			}
		)
	user.roles = []
	for r in roles:
		user.append("roles", {"role": r})
	if user.is_new():
		user.insert(ignore_permissions=True)
	else:
		user.save(ignore_permissions=True)
	return user.name


def ensure_demo_users():
	_upsert_user("transport.admin@college.edu", "Transport", "SuperAdmin", ["Transport Super Admin", "System Manager"])
	_upsert_user("transport.manager@college.edu", "Transport", "Manager", ["Transport Manager"])
	_upsert_user("accounts.transport@college.edu", "Accounts", "Staff", ["Accounts Staff"])
	_upsert_user("maintenance.transport@college.edu", "Maintenance", "Staff", ["Maintenance Staff"])


def seed_vehicles():
	for uom_name in ("Litre", "Unit"):
		if not frappe.db.exists("UOM", uom_name):
			frappe.get_doc({"doctype": "UOM", "uom_name": uom_name}).insert(ignore_permissions=True)

	today_str = today()
	buses = [
		("TN-38-CT-1001", "Sona Bus 01", "Bus", "Ashok Leyland", "Lynx Smart", 2023, 52, "College-owned", "Diesel", 42500, "Active", "/assets/campus_transport/images/bus-01.svg"),
		("TN-38-CT-1002", "Sona Bus 02", "Bus", "Tata Motors", "Starbus Ultra", 2022, 50, "College-owned", "Diesel", 58100, "Active", "/assets/campus_transport/images/bus-02.svg"),
		("TN-38-CT-1003", "Sona Bus 03", "Bus", "Eicher", "Skyline Pro", 2024, 54, "College-owned", "Diesel", 18900, "Active", "/assets/campus_transport/images/bus-03.svg"),
		("TN-38-CT-1004", "Sona Mini Bus 04", "Mini Bus", "Force Motors", "Traveller 3350", 2021, 26, "Leased", "Diesel", 74200, "Under Maintenance", "/assets/campus_transport/images/bus-04.svg"),
		("TN-38-CT-1005", "Sona Bus 05", "Bus", "BharatBenz", "1017 Staff Bus", 2023, 48, "College-owned", "Diesel", 36400, "Active", "/assets/campus_transport/images/bus-05.svg"),
		("TN-38-CT-1006", "Sona Bus 06", "Bus", "Tata Motors", "LP 909", 2020, 44, "College-owned", "Natural Gas", 91300, "Accident Hold", "/assets/campus_transport/images/bus-06.svg"),
		("TN-38-CT-1007", "Sona Staff Van 07", "Van", "Mahindra", "Supro Van", 2019, 12, "Hired", "Petrol", 104500, "Inactive", "/assets/campus_transport/images/bus-07.svg"),
		("TN-38-CT-1008", "Sona Principal Car 08", "Car", "Toyota", "Innova Crysta", 2025, 7, "College-owned", "Diesel", 8200, "Active", "/assets/campus_transport/images/bus-08.svg"),
	]
	campus_link = "Sona Main Campus" if frappe.db.exists("Transport Campus", "Sona Main Campus") else "Main Campus"
	for idx, (plate, name, vtype, make, model, year, seats, cat, fuel, odo, status, img) in enumerate(buses, start=1):
		if not frappe.db.exists("Vehicle", plate):
			frappe.get_doc(
				{
					"doctype": "Vehicle",
					"license_plate": plate,
					"custom_vehicle_name": name,
					"custom_vehicle_type": vtype,
					"make": make,
					"model": model,
					"custom_model_year": year,
					"custom_seating_capacity": seats,
					"custom_vehicle_category": cat,
					"fuel_type": fuel,
					"uom": "Litre" if fuel != "Electric" else "Unit",
					"last_odometer": odo,
					"custom_operational_status": status,
					"custom_vehicle_image": img,
					"custom_home_campus": campus_link,
					"custom_registration_date": f"{year}-06-15",
					"custom_rc_number": f"RC-TN30-{1000 + idx}",
					"custom_fc_number": f"FC-TN30-{2000 + idx}",
					"custom_fc_expiry": add_days(today_str, 180 if status != "Under Maintenance" else -5),
					"custom_permit_type": "Educational Institution",
					"custom_permit_number": f"PRM-TN30-{3000 + idx}",
					"custom_permit_expiry": add_days(today_str, 240),
					"custom_puc_number": f"PUC-TN30-{4000 + idx}",
					"custom_puc_expiry": add_days(today_str, 90),
					"insurance_company": "New India Assurance",
					"policy_no": f"NIA-SCT-{5000 + idx}",
					"start_date": add_days(today_str, -180),
					"end_date": add_days(today_str, 185),
				}
			).insert(ignore_permissions=True)


def seed_drivers():
	today_str = today()
	drivers = [
		("DRV-001", "Rajesh Kumar", "driver1@college.edu", "9840100001", "Permanent", "TN38 20180010001", add_days(today_str, 420), "Available", "Verified", "TN-38-CT-1001", "/assets/campus_transport/images/driver-01.svg"),
		("DRV-002", "Suresh Mani", "driver2@college.edu", "9840100002", "Permanent", "TN38 20190020002", add_days(today_str, 24), "On Duty", "Verified", "TN-38-CT-1002", "/assets/campus_transport/images/driver-02.svg"),
		("DRV-003", "Arun Pandian", "driver3@college.edu", "9840100003", "Permanent", "TN38 20200030003", add_days(today_str, 310), "Available", "Verified", "TN-38-CT-1003", "/assets/campus_transport/images/driver-03.svg"),
		("DRV-004", "Karthik Vel", "driver4@college.edu", "9840100004", "Contract", "TN38 20210040004", add_days(today_str, 190), "On Leave", "Verified", None, "/assets/campus_transport/images/driver-04.svg"),
		("DRV-005", "Murugan S", "driver5@college.edu", "9840100005", "Outsourced", "TN38 20170050005", add_days(today_str, 12), "Available", "Pending", "TN-38-CT-1005", "/assets/campus_transport/images/driver-05.svg"),
		("DRV-006", "Vijay Nathan", "driver6@college.edu", "9840100006", "Permanent", "TN38 20220060006", add_days(today_str, 540), "Available", "Verified", "TN-38-CT-1008", "/assets/campus_transport/images/driver-06.svg"),
	]
	for code, name, email, mobile, cat, lic_no, lic_exp, avail, verify, bus, photo in drivers:
		first, *rest = name.split(" ")
		_upsert_user(email, first, " ".join(rest), ["Driver"])
		if not frappe.db.exists("Transport Driver Profile", code):
			frappe.get_doc(
				{
					"doctype": "Transport Driver Profile",
					"driver_code": code,
					"driver_name": name,
					"user": email,
					"mobile": mobile,
					"employment_category": cat,
					"joining_date": add_days(today_str, -700),
					"licence_number": lic_no,
					"licence_class": "HMV / Transport",
					"issuing_authority": "RTO Coimbatore South",
					"licence_issue_date": add_days(today_str, -1400),
					"licence_expiry_date": lic_exp,
					"availability_status": avail,
					"verification_status": verify,
					"assigned_bus": bus,
					"photo": photo,
					"home_campus": "Main Campus",
					"emergency_contact_name": f"Family of {first}",
					"emergency_contact_number": "9840999999",
					"emergency_contact_relationship": "Spouse",
				}
			).insert(ignore_permissions=True)


def seed_documents():
	if frappe.db.count("Transport Document") > 0:
		return
	today_str = today()
	docs = [
		("Vehicle", "TN-38-CT-1001", None, "Insurance", "INS-1001", add_days(today_str, 185)),
		("Vehicle", "TN-38-CT-1001", None, "Fitness Certificate (FC)", "FC-1001", add_days(today_str, 30)),
		("Vehicle", "TN-38-CT-1002", None, "Permit", "PRM-1002", add_days(today_str, 15)),
		("Vehicle", "TN-38-CT-1003", None, "PUC", "PUC-1003", add_days(today_str, 7)),
		("Vehicle", "TN-38-CT-1004", None, "Fitness Certificate (FC)", "FC-1004", add_days(today_str, -5)),
		("Vehicle", "TN-38-CT-1005", None, "RC", "RC-1005", add_days(today_str, 900)),
		("Driver", None, "DRV-002", "Driving Licence", "TN38 20190020002", add_days(today_str, 24)),
		("Driver", None, "DRV-005", "Driving Licence", "TN38 20170050005", add_days(today_str, 12)),
	]
	for dfor, veh, drv, dtype, dnum, exp in docs:
		frappe.get_doc(
			{
				"doctype": "Transport Document",
				"document_for": dfor,
				"vehicle": veh,
				"driver": drv,
				"document_type": dtype,
				"document_number": dnum,
				"issue_date": add_days(today_str, -365),
				"expiry_date": exp,
				"verification_status": "Verified",
			}
		).insert(ignore_permissions=True)


def seed_complaints():
	if frappe.db.count("Transport Complaint") > 0:
		return
	samples = [
		("DRV-001", "TN-38-CT-1001", "Vehicle", "High", "AC compressor making noise", "Cabin AC compressor rattles at idle RPM near main gate.", "Open", None),
		("DRV-002", "TN-38-CT-1002", "Route", "Medium", "Traffic diversion at Peelamedu", "Morning route delayed by 15 mins due to metro roadwork.", "In Progress", "Noted. Alternate bypass route under review for V2 schedule."),
		("DRV-006", "TN-38-CT-1008", "Vehicle", "Low", "Charging port latch loose", "Rear charging flap latch needs tightening.", "Resolved", "Workshop tightened latch on 22-Dec. Verified working."),
	]
	for drv, veh, cat, prio, subj, desc, status, reply in samples:
		drv_user = frappe.db.get_value("Transport Driver Profile", drv, "user")
		frappe.get_doc(
			{
				"doctype": "Transport Complaint",
				"raised_by_driver": drv,
				"raised_by_user": drv_user,
				"vehicle": veh,
				"category": cat,
				"priority": prio,
				"subject": subj,
				"description": desc,
				"status": status,
				"office_reply": reply,
			}
		).insert(ignore_permissions=True)
