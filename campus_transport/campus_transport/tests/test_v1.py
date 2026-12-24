import frappe
from frappe.tests.utils import FrappeTestCase
from frappe.utils import add_days, today

from campus_transport.api.dashboard import get_overview_metrics
from campus_transport.api.driver_portal import get_my_driver_summary, raise_driver_complaint
from campus_transport.api.profile import change_my_password
from campus_transport.setup.seed import seed_all
from campus_transport.tasks.daily import check_document_expiries


class TestCampusTransportV1(FrappeTestCase):
	@classmethod
	def setUpClass(cls):
		super().setUpClass()
		seed_all()

	def tearDown(self):
		frappe.set_user("Administrator")

	def test_dashboard_metrics_and_driver_denied(self):
		frappe.set_user("transport.manager@college.edu")
		res = get_overview_metrics()
		cards = res["cards"]
		self.assertGreaterEqual(cards["total_buses"], 8)
		self.assertGreaterEqual(cards["total_drivers"], 6)
		self.assertGreaterEqual(cards["docs_expiring_30"], 1)
		self.assertGreaterEqual(cards["docs_expired"], 1)

		frappe.set_user("driver1@college.edu")
		with self.assertRaises(frappe.PermissionError):
			get_overview_metrics()

	def test_vehicle_and_driver_validations(self):
		frappe.set_user("Administrator")
		# Seating capacity <= 0 rejected
		with self.assertRaises(frappe.ValidationError):
			frappe.get_doc(
				{
					"doctype": "Vehicle",
					"license_plate": "TN-38-CT-9991",
					"custom_vehicle_name": "Bad Bus",
					"custom_vehicle_type": "Bus",
					"make": "Tata",
					"model": "Test",
					"custom_seating_capacity": 0,
					"custom_vehicle_category": "College-owned",
					"last_odometer": 100,
					"custom_operational_status": "Active",
				}
			).insert()

		# Odometer backwards rejected
		veh = frappe.get_doc("Vehicle", "TN-38-CT-1001")
		orig_odo = veh.last_odometer
		veh.last_odometer = max(0, orig_odo - 100)
		with self.assertRaises(frappe.ValidationError):
			veh.save()

		# Invalid mobile rejected
		with self.assertRaises(frappe.ValidationError):
			frappe.get_doc(
				{
					"doctype": "Transport Driver Profile",
					"driver_code": "DRV-999",
					"driver_name": "Invalid Phone",
					"mobile": "12345",
					"employment_category": "Permanent",
					"licence_number": "TN99-BAD-001",
					"licence_expiry_date": add_days(today(), 100),
				}
			).insert()

	def test_driver_permission_isolation(self):
		frappe.set_user("driver1@college.edu")
		summary = get_my_driver_summary()
		self.assertEqual(summary["driver"]["driver_code"], "DRV-001")
		self.assertEqual(summary["vehicle"]["name"], "TN-38-CT-1001")

		# Direct read on another driver's profile must be denied
		self.assertFalse(frappe.has_permission("Transport Driver Profile", "read", "DRV-002"))
		with self.assertRaises(frappe.PermissionError):
			frappe.get_doc("Transport Driver Profile", "DRV-002").check_permission("read")

		# Direct read on another bus must be denied
		self.assertFalse(frappe.has_permission("Vehicle", "read", "TN-38-CT-1002"))

	def test_complaint_workflow_driver_to_admin(self):
		frappe.set_user("driver1@college.edu")
		cmp_name = raise_driver_complaint(
			category="Vehicle",
			priority="High",
			subject="Test Brake Squeak",
			description="Slight squeak when braking on slope.",
		)
		self.assertTrue(frappe.db.exists("Transport Complaint", cmp_name))

		frappe.set_user("transport.manager@college.edu")
		cmp_doc = frappe.get_doc("Transport Complaint", cmp_name)
		cmp_doc.status = "Resolved"
		cmp_doc.office_reply = "Brake pads inspected and adjusted."
		cmp_doc.save()

		frappe.set_user("driver1@college.edu")
		summary = get_my_driver_summary()
		matched = [c for c in summary["complaints"] if c["name"] == cmp_name]
		self.assertEqual(len(matched), 1)
		self.assertEqual(matched[0]["status"], "Resolved")
		self.assertEqual(matched[0]["office_reply"], "Brake pads inspected and adjusted.")

	def test_change_password_validation(self):
		frappe.set_user("driver1@college.edu")
		with self.assertRaises(frappe.AuthenticationError):
			change_my_password("WrongPassword!", "NewValidPass@2026", logout_other_sessions=1)

		res = change_my_password("Demo@User2026!", "NewValidPass@2026", logout_other_sessions=1)
		self.assertEqual(res["status"], "ok")

		# Restore original demo password
		change_my_password("NewValidPass@2026", "Demo@User2026!", logout_other_sessions=0)

	def test_expiry_alerts_job(self):
		frappe.set_user("Administrator")
		alerts = check_document_expiries()
		self.assertGreaterEqual(alerts, 1)

	def test_blocking_assignment_and_trip_validations(self):
		frappe.set_user("Administrator")
		# Vehicle Under Maintenance (TN-38-CT-1004) must block Vehicle Assignment
		with self.assertRaises(frappe.ValidationError):
			frappe.get_doc(
				{
					"doctype": "Vehicle Assignment",
					"vehicle": "TN-38-CT-1004",
					"driver": "DRV-001",
					"effective_from": today(),
					"is_active": 1,
				}
			).insert()

		# Driver On Leave (DRV-004) must block Vehicle Assignment
		with self.assertRaises(frappe.ValidationError):
			frappe.get_doc(
				{
					"doctype": "Vehicle Assignment",
					"vehicle": "TN-38-CT-1001",
					"driver": "DRV-004",
					"effective_from": today(),
					"is_active": 1,
				}
			).insert()
