import frappe
from frappe import _
from frappe.model.document import Document


class TransportRoute(Document):
	def validate(self):
		if self.route_code:
			self.route_code = self.route_code.strip().upper()
		if self.distance_km is not None and self.distance_km < 0:
			frappe.throw(_("Distance (km) cannot be negative."))
