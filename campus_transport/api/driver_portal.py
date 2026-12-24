import frappe
from frappe import _
from frappe.utils import date_diff, today


@frappe.whitelist()
def get_my_driver_summary():
	user = frappe.session.user
	driver_name = frappe.db.get_value("Transport Driver Profile", {"user": user}, "name")
	if not driver_name:
		return {"driver": None, "vehicle": None, "complaints": []}

	driver = frappe.get_doc("Transport Driver Profile", driver_name)
	licence_days_left = (
		date_diff(driver.licence_expiry_date, today()) if driver.licence_expiry_date else None
	)

	vehicle = None
	if driver.assigned_bus:
		vehicle = frappe.db.get_value(
			"Vehicle",
			driver.assigned_bus,
			[
				"name",
				"license_plate",
				"custom_vehicle_name",
				"custom_vehicle_type",
				"make",
				"model",
				"custom_model_year",
				"custom_vehicle_image",
				"custom_seating_capacity",
				"fuel_type",
				"last_odometer",
				"custom_operational_status",
				"end_date",
				"custom_fc_expiry",
				"custom_permit_expiry",
				"custom_puc_expiry",
			],
			as_dict=True,
		)

	complaints = frappe.get_all(
		"Transport Complaint",
		filters={"raised_by_driver": driver.name},
		fields=[
			"name",
			"subject",
			"category",
			"priority",
			"vehicle",
			"status",
			"description",
			"office_reply",
			"resolved_by",
			"resolved_on",
			"creation",
		],
		order_by="creation desc",
	)

	return {
		"driver": {
			"name": driver.name,
			"driver_name": driver.driver_name,
			"driver_code": driver.driver_code,
			"photo": driver.photo,
			"mobile": driver.mobile,
			"alternate_mobile": driver.alternate_mobile,
			"address": driver.address,
			"emergency_contact_name": driver.emergency_contact_name,
			"emergency_contact_number": driver.emergency_contact_number,
			"emergency_contact_relationship": driver.emergency_contact_relationship,
			"licence_number": driver.licence_number,
			"licence_class": driver.licence_class,
			"licence_expiry_date": driver.licence_expiry_date,
			"licence_days_left": licence_days_left,
			"availability_status": driver.availability_status,
			"verification_status": driver.verification_status,
			"assigned_bus": driver.assigned_bus,
			"assigned_route": driver.assigned_route,
		},
		"vehicle": vehicle,
		"complaints": complaints,
	}


@frappe.whitelist()
def raise_driver_complaint(category, priority, subject, description, vehicle=None, photo=None):
	user = frappe.session.user
	driver = frappe.db.get_value(
		"Transport Driver Profile",
		{"user": user},
		["name", "assigned_bus", "home_campus"],
		as_dict=True,
	)
	if not driver:
		frappe.throw(_("No Driver Profile is linked to your account."))

	doc = frappe.get_doc(
		{
			"doctype": "Transport Complaint",
			"raised_by_driver": driver.name,
			"raised_by_user": user,
			"vehicle": vehicle or driver.assigned_bus,
			"home_campus": driver.home_campus,
			"category": category,
			"priority": priority,
			"subject": subject,
			"description": description,
			"photo": photo,
			"status": "Open",
		}
	)
	doc.insert()
	return doc.name


@frappe.whitelist()
def update_my_contact_info(
	mobile,
	alternate_mobile=None,
	address=None,
	emergency_contact_name=None,
	emergency_contact_number=None,
	emergency_contact_relationship=None,
):
	user = frappe.session.user
	driver_name = frappe.db.get_value("Transport Driver Profile", {"user": user}, "name")
	if not driver_name:
		frappe.throw(_("No Driver Profile is linked to your account."))

	doc = frappe.get_doc("Transport Driver Profile", driver_name)
	doc.mobile = mobile
	doc.alternate_mobile = alternate_mobile
	doc.address = address
	doc.emergency_contact_name = emergency_contact_name
	doc.emergency_contact_number = emergency_contact_number
	doc.emergency_contact_relationship = emergency_contact_relationship
	doc.save()
	return {"status": "ok"}
