import frappe
from frappe import _
from frappe.model.document import Document
from frappe.utils import now_datetime


class MaintenanceJob(Document):
	def validate(self):
		if self.status == "Released":
			roles = set(frappe.get_roles(frappe.session.user))
			if not (roles & {"System Manager", "Transport Super Admin", "Transport Manager"}):
				frappe.throw(_("Only Transport Manager or Super Admin can release a vehicle from maintenance."))
			if not self.released_by:
				self.released_by = frappe.session.user
				self.released_on = now_datetime()
