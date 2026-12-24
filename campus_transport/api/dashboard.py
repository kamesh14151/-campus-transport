import frappe
from frappe import _
from frappe.utils import add_days, date_diff, today

from campus_transport.utils.permissions import is_driver_only


@frappe.whitelist()
def get_overview_metrics():
	if is_driver_only():
		frappe.throw(_("Not permitted to access Transport Overview."), frappe.PermissionError)

	today_str = today()
	in_30_days = add_days(today_str, 30)

	vehicles = frappe.get_all(
		"Vehicle",
		fields=[
			"name",
			"license_plate",
			"custom_vehicle_name",
			"custom_vehicle_type",
			"make",
			"model",
			"custom_model_year",
			"custom_vehicle_image",
			"custom_seating_capacity",
			"custom_vehicle_category",
			"fuel_type",
			"last_odometer",
			"custom_operational_status",
			"end_date",
			"custom_fc_expiry",
			"custom_permit_expiry",
			"custom_puc_expiry",
		],
		order_by="custom_vehicle_name asc, license_plate asc",
	)

	status_counts = {
		"Active": 0,
		"Under Maintenance": 0,
		"Inactive": 0,
		"Retired": 0,
		"Accident Hold": 0,
	}
	fuel_counts = {}
	total_seats = 0

	for v in vehicles:
		st = v.custom_operational_status or "Active"
		status_counts[st] = status_counts.get(st, 0) + 1
		if st == "Active":
			total_seats += int(v.custom_seating_capacity or 0)
		ft = v.fuel_type or "Unspecified"
		fuel_counts[ft] = fuel_counts.get(ft, 0) + 1

	docs_valid = frappe.db.count(
		"Transport Document",
		filters={"expiry_date": [">", in_30_days]},
	)
	docs_expiring = frappe.db.count(
		"Transport Document",
		filters={"expiry_date": ["between", [today_str, in_30_days]]},
	)
	docs_expired = frappe.db.count(
		"Transport Document",
		filters={"expiry_date": ["<", today_str]},
	)

	complaint_status_counts = {
		"Open": frappe.db.count("Transport Complaint", {"status": "Open"}),
		"In Progress": frappe.db.count("Transport Complaint", {"status": "In Progress"}),
		"Resolved": frappe.db.count("Transport Complaint", {"status": "Resolved"}),
		"Closed": frappe.db.count("Transport Complaint", {"status": "Closed"}),
	}

	total_drivers = frappe.db.count("Transport Driver Profile")
	drivers_available = frappe.db.count(
		"Transport Driver Profile",
		filters={"availability_status": "Available"},
	)
	licences_expiring = frappe.db.count(
		"Transport Driver Profile",
		filters={"licence_expiry_date": ["between", [today_str, in_30_days]]},
	)
	open_complaints = frappe.db.count(
		"Transport Complaint",
		filters={"status": ["in", ["Open", "In Progress"]]},
	)

	attention_docs = frappe.get_all(
		"Transport Document",
		filters={"expiry_date": ["<=", in_30_days]},
		fields=[
			"name",
			"document_for",
			"vehicle",
			"driver",
			"document_type",
			"document_number",
			"expiry_date",
			"status",
		],
		order_by="expiry_date asc",
		limit=10,
	)
	for d in attention_docs:
		d["days_left"] = date_diff(d.expiry_date, today_str)

	recent_complaints = frappe.get_all(
		"Transport Complaint",
		filters={"status": ["in", ["Open", "In Progress"]]},
		fields=["name", "subject", "driver_name", "vehicle", "priority", "status", "creation"],
		order_by="creation desc",
		limit=6,
	)

	return {
		"cards": {
			"total_buses": len(vehicles),
			"active_buses": status_counts.get("Active", 0),
			"under_maintenance": status_counts.get("Under Maintenance", 0),
			"inactive_retired": status_counts.get("Inactive", 0) + status_counts.get("Retired", 0),
			"accident_hold": status_counts.get("Accident Hold", 0),
			"total_seats": total_seats,
			"docs_expiring_30": docs_expiring,
			"docs_expired": docs_expired,
			"total_drivers": total_drivers,
			"drivers_available": drivers_available,
			"licences_expiring_30": licences_expiring,
			"open_complaints": open_complaints,
		},
		"status_breakdown": status_counts,
		"fuel_breakdown": fuel_counts,
		"compliance_breakdown": {
			"Valid": docs_valid,
			"Expiring Soon": docs_expiring,
			"Expired": docs_expired,
		},
		"complaint_breakdown": complaint_status_counts,
		"attention_docs": attention_docs,
		"recent_complaints": recent_complaints,
		"fleet": vehicles,
	}
