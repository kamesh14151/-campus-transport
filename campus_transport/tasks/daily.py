import frappe
from frappe import _
from frappe.utils import date_diff, getdate, now_datetime, today


REMINDER_DAYS = {30, 15, 7, 0}


def check_document_expiries():
	"""Daily scheduled job: update Transport Document status and emit 30/15/7/expired alerts."""
	current_date = getdate(today())
	docs = frappe.get_all(
		"Transport Document",
		fields=[
			"name",
			"document_for",
			"vehicle",
			"driver",
			"document_type",
			"document_number",
			"expiry_date",
			"status",
			"days_to_expiry",
		],
	)

	recipients = _get_transport_alert_recipients()
	alerts_created = 0

	for d in docs:
		if not d.expiry_date:
			continue
		diff = date_diff(d.expiry_date, current_date)
		new_status = "Expired" if diff < 0 else ("Expiring Soon" if diff <= 30 else "Valid")

		if d.status != new_status or d.days_to_expiry != diff:
			frappe.db.set_value(
				"Transport Document",
				d.name,
				{"status": new_status, "days_to_expiry": diff},
				update_modified=False,
			)

		if diff in REMINDER_DAYS or diff < 0:
			target_label = d.vehicle if d.document_for == "Vehicle" else d.driver
			if diff < 0:
				subject = _("EXPIRED: {0} ({1}) for {2} expired on {3}").format(
					d.document_type, d.document_number, target_label, d.expiry_date
				)
			elif diff == 0:
				subject = _("EXPIRES TODAY: {0} ({1}) for {2}").format(
					d.document_type, d.document_number, target_label
				)
			else:
				subject = _("Expiring in {0} days: {1} ({2}) for {3}").format(
					diff, d.document_type, d.document_number, target_label
				)

			for user in recipients:
				if _create_notification_once(user, "Transport Document", d.name, subject):
					alerts_created += 1

			if d.document_for == "Driver" and d.driver:
				driver_user = frappe.db.get_value("Transport Driver Profile", d.driver, "user")
				if driver_user and driver_user not in recipients:
					if _create_notification_once(driver_user, "Transport Document", d.name, subject):
						alerts_created += 1

	return alerts_created


def _get_transport_alert_recipients():
	users = frappe.get_all(
		"Has Role",
		filters={"role": ["in", ["Transport Super Admin", "Transport Manager"]], "parenttype": "User"},
		pluck="parent",
	)
	enabled = frappe.get_all(
		"User",
		filters={"name": ["in", list(set(users))], "enabled": 1},
		pluck="name",
	)
	return enabled or ["Administrator"]


def _create_notification_once(for_user: str, doc_type: str, doc_name: str, subject: str) -> bool:
	today_str = today()
	exists = frappe.db.exists(
		"Notification Log",
		{
			"for_user": for_user,
			"document_type": doc_type,
			"document_name": doc_name,
			"subject": subject,
			"creation": [">=", f"{today_str} 00:00:00"],
		},
	)
	if exists:
		return False

	frappe.get_doc(
		{
			"doctype": "Notification Log",
			"for_user": for_user,
			"from_user": "Administrator",
			"type": "Alert",
			"document_type": doc_type,
			"document_name": doc_name,
			"subject": subject,
		}
	).insert(ignore_permissions=True)
	return True
