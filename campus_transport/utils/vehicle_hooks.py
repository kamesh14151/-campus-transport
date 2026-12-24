import frappe
from frappe import _
from frappe.utils import getdate


def validate_vehicle(doc, method=None):
	if doc.license_plate:
		doc.license_plate = doc.license_plate.strip().upper()

	if doc.custom_seating_capacity is None or int(doc.custom_seating_capacity) <= 0:
		frappe.throw(_("Seating Capacity must be greater than zero."))

	if doc.last_odometer is not None and int(doc.last_odometer) < 0:
		frappe.throw(_("Odometer value cannot be negative."))

	if not doc.is_new():
		prev = frappe.db.get_value(
			"Vehicle",
			doc.name,
			["last_odometer", "custom_operational_status"],
			as_dict=True,
		)
		if prev:
			if doc.last_odometer is not None and prev.last_odometer is not None:
				if int(doc.last_odometer) < int(prev.last_odometer):
					frappe.throw(
						_("Odometer ({0}) cannot move backwards (previous: {1}).").format(
							doc.last_odometer, prev.last_odometer
						)
					)
			if (
				prev.custom_operational_status in ("Under Maintenance", "Accident Hold")
				and doc.custom_operational_status == "Active"
			):
				roles = set(frappe.get_roles(frappe.session.user))
				if not (roles & {"System Manager", "Transport Super Admin", "Transport Manager"}):
					frappe.throw(
						_("Only a Transport Manager or Super Admin can release a vehicle from '{0}' to 'Active'.").format(
							prev.custom_operational_status
						)
					)

	if doc.start_date and doc.end_date:
		if getdate(doc.end_date) <= getdate(doc.start_date):
			frappe.throw(_("Insurance End Date must be after Start Date."))

	if doc.get("custom_rc_attachment") and doc.custom_rc_attachment.startswith("/files/"):
		file_name = frappe.db.get_value("File", {"file_url": doc.custom_rc_attachment}, "name")
		if file_name:
			file_doc = frappe.get_doc("File", file_name)
			if not file_doc.is_private:
				file_doc.is_private = 1
				file_doc.save(ignore_permissions=True)
				doc.custom_rc_attachment = file_doc.file_url
