import frappe
from frappe import _
from frappe.model.document import Document

from campus_transport.utils.validators import validate_odometer_progression


class DailyVehicleInspection(Document):
	def validate(self):
		if self.odometer is not None:
			validate_odometer_progression(self.vehicle, self.odometer)
		if self.overall_status == "Cleared" and not self.override_reason:
			frappe.throw(_("Authorised Override Reason is required when marking inspection as Cleared."))
		if self.overall_status == "Cleared" and not self.cleared_by:
			self.cleared_by = frappe.session.user
