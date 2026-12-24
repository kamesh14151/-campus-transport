import frappe
from frappe import _
from frappe.model.document import Document
from frappe.utils import now_datetime


class TransportComplaint(Document):
	def before_insert(self):
		roles = frappe.get_roles(frappe.session.user)
		if "Driver" in roles and not (
			{"System Manager", "Transport Super Admin", "Transport Manager"} & set(roles)
		):
			driver = frappe.db.get_value(
				"Transport Driver Profile",
				{"user": frappe.session.user},
				["name", "assigned_bus", "home_campus"],
				as_dict=True,
			)
			if not driver:
				frappe.throw(_("No Driver Profile is linked to your user account."))
			self.raised_by_driver = driver.name
			self.raised_by_user = frappe.session.user
			if not self.vehicle and driver.assigned_bus:
				self.vehicle = driver.assigned_bus
			if not self.home_campus and driver.home_campus:
				self.home_campus = driver.home_campus
			self.status = "Open"
			self.office_reply = None

	def validate(self):
		if self.raised_by_driver and not self.raised_by_user:
			self.raised_by_user = frappe.db.get_value(
				"Transport Driver Profile", self.raised_by_driver, "user"
			)
		if self.raised_by_driver and not self.home_campus:
			self.home_campus = frappe.db.get_value(
				"Transport Driver Profile", self.raised_by_driver, "home_campus"
			)

		if self.status in ("Resolved", "Closed") and not self.resolved_by:
			self.resolved_by = frappe.session.user
			self.resolved_on = now_datetime()
		elif self.status in ("Open", "In Progress"):
			self.resolved_by = None
			self.resolved_on = None
