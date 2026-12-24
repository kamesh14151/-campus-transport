import frappe
from frappe import _
from frappe.model.document import Document

from campus_transport.utils.validators import validate_dispatch_eligibility, validate_odometer_progression


class TransportTrip(Document):
	def validate(self):
		if self.status in ("In Progress", "Completed"):
			validate_dispatch_eligibility(self.vehicle, self.driver)

		if self.start_odometer is not None:
			validate_odometer_progression(self.vehicle, self.start_odometer)

		if self.start_odometer is not None and self.end_odometer is not None:
			if self.end_odometer < self.start_odometer:
				frappe.throw(_("End Odometer ({0}) cannot be less than Start Odometer ({1}).").format(
					self.end_odometer, self.start_odometer
				))
			self.distance_km = float(self.end_odometer - self.start_odometer)

	def on_update(self):
		if self.status == "Completed" and self.end_odometer is not None:
			last_odo = frappe.db.get_value("Vehicle", self.vehicle, "last_odometer") or 0
			if self.end_odometer > last_odo:
				frappe.db.set_value("Vehicle", self.vehicle, "last_odometer", self.end_odometer)
