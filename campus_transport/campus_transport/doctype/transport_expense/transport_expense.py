import frappe
from frappe import _
from frappe.model.document import Document

from campus_transport.utils.validators import validate_odometer_progression


class TransportExpense(Document):
	def validate(self):
		if self.amount is not None and self.amount <= 0:
			frappe.throw(_("Amount must be greater than zero."))
		if self.odometer is not None:
			validate_odometer_progression(self.vehicle, self.odometer)
		if self.approval_status == "Approved" and not self.approved_by:
			self.approved_by = frappe.session.user
