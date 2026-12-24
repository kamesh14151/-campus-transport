import re

import frappe
from frappe import _
from frappe.model.document import Document
from frappe.utils import getdate, today


MOBILE_PATTERN = re.compile(r"^(\+91[\-\s]?)?[6-9]\d{9}$|^\+?\d{10,15}$")


class TransportDriverProfile(Document):
	def validate(self):
		self.normalize_codes()
		self.validate_mobile_numbers()
		self.validate_dates()
		self.validate_licence_status()

	def normalize_codes(self):
		if self.driver_code:
			self.driver_code = self.driver_code.strip().upper()
		if self.licence_number:
			self.licence_number = self.licence_number.strip().upper()

	def validate_mobile_numbers(self):
		for fieldname, label in (
			("mobile", "Mobile"),
			("alternate_mobile", "Alternate Mobile"),
			("emergency_contact_number", "Emergency Contact Number"),
		):
			value = (self.get(fieldname) or "").strip()
			if value and not MOBILE_PATTERN.match(value):
				frappe.throw(
					_("{0} '{1}' is not a valid phone number. Enter a 10-digit mobile or E.164 number.").format(
						label, value
					)
				)

	def validate_dates(self):
		if self.licence_issue_date and self.licence_expiry_date:
			if getdate(self.licence_expiry_date) <= getdate(self.licence_issue_date):
				frappe.throw(_("Licence Expiry Date must be after Licence Issue Date."))

		if self.joining_date and self.contract_end_date:
			if getdate(self.contract_end_date) < getdate(self.joining_date):
				frappe.throw(_("Contract End Date cannot be before Joining Date."))

	def validate_licence_status(self):
		if self.licence_expiry_date and getdate(self.licence_expiry_date) < getdate(today()):
			if self.availability_status in ("Available", "On Duty"):
				frappe.msgprint(
					_("Warning: Driver licence expired on {0}. Driver cannot be dispatched or assigned.").format(
						self.licence_expiry_date
					),
					indicator="orange",
					alert=True,
				)
