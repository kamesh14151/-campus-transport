import frappe
from frappe import _
from frappe.model.document import Document
from frappe.utils import getdate, now_datetime, today

from campus_transport.utils.validators import validate_dispatch_eligibility


class VehicleAssignment(Document):
	def validate(self):
		if self.effective_from and self.effective_to:
			if getdate(self.effective_to) < getdate(self.effective_from):
				frappe.throw(_("Effective To cannot be before Effective From."))

		if self.is_active:
			validate_dispatch_eligibility(self.vehicle, self.driver)
			self.validate_no_overlap()
			if not self.approved_by:
				self.approved_by = frappe.session.user
				self.approved_on = now_datetime()

	def on_update(self):
		self.sync_driver_assignment()

	def validate_no_overlap(self):
		end_date = self.effective_to or "2099-12-31"
		for field, label, value in (
			("vehicle", "Vehicle", self.vehicle),
			("driver", "Driver", self.driver),
		):
			conflicts = frappe.db.sql(
				f"""
				SELECT name FROM `tabVehicle Assignment`
				WHERE name != %s
				  AND is_active = 1
				  AND {field} = %s
				  AND effective_from <= %s
				  AND COALESCE(effective_to, '2099-12-31') >= %s
				""",
				(self.name or "", value, end_date, self.effective_from or today()),
				as_dict=True,
			)
			if conflicts:
				frappe.throw(
					_("{0} {1} already has an overlapping active assignment ({2}).").format(
						label, value, conflicts[0].name
					)
				)

	def sync_driver_assignment(self):
		if self.is_active:
			frappe.db.set_value(
				"Transport Driver Profile",
				self.driver,
				{"assigned_bus": self.vehicle, "assigned_route": self.route},
				update_modified=False,
			)
		else:
			current_bus = frappe.db.get_value("Transport Driver Profile", self.driver, "assigned_bus")
			if current_bus == self.vehicle:
				frappe.db.set_value(
					"Transport Driver Profile",
					self.driver,
					{"assigned_bus": None, "assigned_route": None},
					update_modified=False,
				)
