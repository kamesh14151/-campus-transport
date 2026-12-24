import frappe


KEEP_WORKSPACES = {"Campus Transport"}


def setup_sona_college():
	create_college_company()
	configure_system_settings()
	hide_non_transport_workspaces()
	frappe.db.commit()


def create_college_company():
	company_name = "Sona College of Technology"
	if not frappe.db.exists("Company", company_name):
		from erpnext.setup.setup_wizard.operations.install_fixtures import install_company
		try:
			install_company(
				frappe._dict(
					{
						"company_name": company_name,
						"company_abbr": "SCT",
						"country": "India",
						"currency": "INR",
						"fy_start_date": "2026-04-01",
						"fy_end_date": "2027-03-31",
						"chart_of_accounts": "India - Chart of Accounts",
					}
				)
			)
		except Exception:
			if not frappe.db.exists("Company", company_name):
				frappe.get_doc(
					{
						"doctype": "Company",
						"company_name": company_name,
						"abbr": "SCT",
						"default_currency": "INR",
						"country": "India",
					}
				).insert(ignore_permissions=True)

	frappe.db.set_default("company", company_name)
	frappe.db.set_default("currency", "INR")
	frappe.db.set_default("country", "India")


def configure_system_settings():
	logo_url = "/assets/campus_transport/images/app-logo.svg"
	frappe.db.set_single_value("System Settings", "setup_complete", 1)
	frappe.db.set_single_value("System Settings", "time_zone", "Asia/Kolkata")
	frappe.db.set_single_value("System Settings", "country", "India")
	frappe.db.set_single_value("Navbar Settings", "app_logo", logo_url)
	frappe.db.set_single_value("Website Settings", "app_name", "Sona College Transport ERP")
	frappe.db.set_single_value("Website Settings", "app_logo", logo_url)
	frappe.db.set_single_value("Website Settings", "favicon", logo_url)


def hide_non_transport_workspaces():
	workspaces = frappe.get_all("Workspace", filters={"public": 1}, pluck="name")
	for ws in workspaces:
		is_hidden = 0 if ws in KEEP_WORKSPACES else 1
		frappe.db.set_value("Workspace", ws, "is_hidden", is_hidden, update_modified=False)
