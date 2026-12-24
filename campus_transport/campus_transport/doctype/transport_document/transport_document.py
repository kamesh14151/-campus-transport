import frappe
from frappe import _
from frappe.model.document import Document
from frappe.utils import date_diff, getdate, now_datetime, today


class TransportDocument(Document):
	def validate(self):
		self.validate_target()
		self.validate_dates()
		self.compute_expiry_status()
		self.track_verification()
		self.ensure_private_attachment()

	def on_update(self):
		self.sync_summary_to_master()

	def validate_target(self):
		if self.document_for == "Vehicle":
			if not self.vehicle:
				frappe.throw(_("Vehicle is required when Document For is Vehicle."))
			self.driver = None
			if not self.home_campus:
				self.home_campus = frappe.db.get_value("Vehicle", self.vehicle, "custom_home_campus")
		elif self.document_for == "Driver":
			if not self.driver:
				frappe.throw(_("Driver is required when Document For is Driver."))
			self.vehicle = None
			if not self.home_campus:
				self.home_campus = frappe.db.get_value(
					"Transport Driver Profile", self.driver, "home_campus"
				)

	def validate_dates(self):
		if self.issue_date and self.expiry_date:
			if getdate(self.expiry_date) <= getdate(self.issue_date):
				frappe.throw(_("Expiry Date must be after Issue Date."))

	def compute_expiry_status(self):
		if not self.expiry_date:
			return
		diff = date_diff(self.expiry_date, today())
		self.days_to_expiry = diff
		if diff < 0:
			self.status = "Expired"
		elif diff <= 30:
			self.status = "Expiring Soon"
		else:
			self.status = "Valid"

	def track_verification(self):
		if self.verification_status == "Verified" and not self.verified_by:
			self.verified_by = frappe.session.user
			self.verified_on = now_datetime()
		elif self.verification_status != "Verified":
			self.verified_by = None
			self.verified_on = None

	def ensure_private_attachment(self):
		if self.attachment and self.attachment.startswith("/files/"):
			file_name = frappe.db.get_value("File", {"file_url": self.attachment}, "name")
			if file_name:
				file_doc = frappe.get_doc("File", file_name)
				if not file_doc.is_private:
					file_doc.is_private = 1
					file_doc.save(ignore_permissions=True)
					self.attachment = file_doc.file_url

	def sync_summary_to_master(self):
		if self.document_for == "Vehicle" and self.vehicle:
			updates = {}
			if self.document_type == "RC":
				updates["custom_rc_number"] = self.document_number
			elif self.document_type == "Insurance":
				updates["policy_no"] = self.document_number
				if self.issue_date:
					updates["start_date"] = self.issue_date
				updates["end_date"] = self.expiry_date
			elif self.document_type == "Fitness Certificate (FC)":
				updates["custom_fc_number"] = self.document_number
				updates["custom_fc_expiry"] = self.expiry_date
			elif self.document_type == "Permit":
				updates["custom_permit_number"] = self.document_number
				updates["custom_permit_expiry"] = self.expiry_date
			elif self.document_type == "PUC":
				updates["custom_puc_number"] = self.document_number
				updates["custom_puc_expiry"] = self.expiry_date
			if updates:
				frappe.db.set_value("Vehicle", self.vehicle, updates, update_modified=False)

		elif self.document_for == "Driver" and self.driver:
			updates = {}
			if self.document_type == "Driving Licence":
				updates["licence_number"] = self.document_number
				if self.issue_date:
					updates["licence_issue_date"] = self.issue_date
				updates["licence_expiry_date"] = self.expiry_date
			elif self.document_type == "Driver Badge":
				updates["badge_number"] = self.document_number
				updates["badge_expiry_date"] = self.expiry_date
			if updates:
				frappe.db.set_value("Transport Driver Profile", self.driver, updates, update_modified=False)
