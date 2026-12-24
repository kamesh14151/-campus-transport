import frappe
from frappe import _
from frappe.utils import getdate, today


BLOCKED_VEHICLE_STATUSES = ("Under Maintenance", "Retired", "Accident Hold", "Inactive")
BLOCKED_DRIVER_STATUSES = ("On Leave", "Suspended", "Inactive")


def validate_dispatch_eligibility(vehicle: str, driver: str | None = None):
	"""Block dispatch/assignment if vehicle or driver is ineligible or compliance docs are expired."""
	if vehicle:
		veh = frappe.db.get_value(
			"Vehicle",
			vehicle,
			[
				"custom_operational_status",
				"end_date",
				"custom_fc_expiry",
				"custom_permit_expiry",
				"custom_puc_expiry",
			],
			as_dict=True,
		)
		if not veh:
			frappe.throw(_("Vehicle {0} not found.").format(vehicle))

		if veh.custom_operational_status in BLOCKED_VEHICLE_STATUSES:
			frappe.throw(
				_("Vehicle {0} cannot be assigned/dispatched because its status is '{1}'.").format(
					vehicle, veh.custom_operational_status
				)
			)

		today_date = getdate(today())
		for field, label in (
			("end_date", "Insurance"),
			("custom_fc_expiry", "Fitness Certificate (FC)"),
			("custom_permit_expiry", "Permit"),
			("custom_puc_expiry", "PUC"),
		):
			expiry = veh.get(field)
			if expiry and getdate(expiry) < today_date:
				frappe.throw(
					_("Vehicle {0} cannot be assigned/dispatched because its {1} expired on {2}.").format(
						vehicle, label, expiry
					)
				)

		# Also check central Transport Document register for any expired vehicle document
		expired_docs = frappe.db.get_all(
			"Transport Document",
			filters={
				"document_for": "Vehicle",
				"vehicle": vehicle,
				"expiry_date": ["<", today()],
			},
			fields=["document_type", "expiry_date"],
			limit=1,
		)
		if expired_docs:
			doc = expired_docs[0]
			frappe.throw(
				_("Vehicle {0} has an expired {1} (expired on {2}) in Transport Document register.").format(
					vehicle, doc.document_type, doc.expiry_date
				)
			)

	if driver:
		drv = frappe.db.get_value(
			"Transport Driver Profile",
			driver,
			["availability_status", "licence_expiry_date", "contract_end_date"],
			as_dict=True,
		)
		if not drv:
			frappe.throw(_("Driver {0} not found.").format(driver))

		if drv.availability_status in BLOCKED_DRIVER_STATUSES:
			frappe.throw(
				_("Driver {0} cannot be assigned/dispatched because availability is '{1}'.").format(
					driver, drv.availability_status
				)
			)

		today_date = getdate(today())
		if drv.licence_expiry_date and getdate(drv.licence_expiry_date) < today_date:
			frappe.throw(
				_("Driver {0} cannot be assigned/dispatched because Driving Licence expired on {1}.").format(
					driver, drv.licence_expiry_date
				)
			)

		if drv.contract_end_date and getdate(drv.contract_end_date) < today_date:
			frappe.throw(
				_("Driver {0} cannot be assigned/dispatched because contract ended on {1}.").format(
					driver, drv.contract_end_date
				)
			)


def validate_odometer_progression(vehicle: str, odometer_value: int):
	"""Ensure odometer never moves backwards."""
	if not vehicle or odometer_value is None:
		return
	last_odo = frappe.db.get_value("Vehicle", vehicle, "last_odometer") or 0
	if int(odometer_value) < int(last_odo):
		frappe.throw(
			_("Odometer reading ({0}) for Vehicle {1} cannot be less than last recorded odometer ({2}).").format(
				odometer_value, vehicle, last_odo
			)
		)
