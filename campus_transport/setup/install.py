import frappe
from frappe.custom.doctype.custom_field.custom_field import create_custom_fields
from frappe.custom.doctype.property_setter.property_setter import make_property_setter


TRANSPORT_ROLES = [
	{"role_name": "Transport Super Admin", "desk_access": 1},
	{"role_name": "Transport Manager", "desk_access": 1},
	{"role_name": "Accounts Staff", "desk_access": 1},
	{"role_name": "Maintenance Staff", "desk_access": 1},
	{"role_name": "Driver", "desk_access": 1},
]


def after_install():
	ensure_roles()
	create_vehicle_custom_fields()
	create_vehicle_property_setters()
	configure_vehicle_permissions()
	ensure_workspace_dashboard_block()
	from campus_transport.setup.college_setup import setup_sona_college
	setup_sona_college()
	frappe.db.commit()


def ensure_workspace_dashboard_block():
	block_name = "Campus Transport Dashboard"
	html = (
		'<link rel="stylesheet" href="/assets/campus_transport/css/campus_transport.css">'
		'<div class="ct-workspace-dashboard-root"></div>'
	)
	style = """
.ct-workspace-dashboard-root { font-family: inherit; color: var(--text-color); }
.row { display: flex; flex-wrap: wrap; margin: 0 -8px; }
.col-md-6 { flex: 0 0 50%; max-width: 50%; padding: 0 8px; box-sizing: border-box; }
@media (max-width: 768px) { .col-md-6 { flex: 0 0 100%; max-width: 100%; } }
.mb-2 { margin-bottom: 8px; } .mb-3 { margin-bottom: 12px; } .mb-4 { margin-bottom: 16px; }
.p-3 { padding: 14px; } .h-100 { height: 100%; }
.d-flex { display: flex; } .justify-content-between { justify-content: space-between; } .align-items-center { align-items: center; }
.frappe-card { background: var(--card-bg, #fff); border: 1px solid var(--border-color, #e2e8f0); border-radius: 8px; }
.small { font-size: 12px; } .text-muted { color: var(--text-muted, #64748b); } .font-weight-bold { font-weight: 600; }
.text-blue { color: #1b6ef3; } .text-green { color: #16a34a; } .text-orange { color: #ea580c; } .text-red { color: #dc2626; } .text-gray { color: #64748b; }
.indicator-pill { display: inline-flex; align-items: center; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 600; }
.indicator-pill.green { background: #dcfce7; color: #166534; }
.indicator-pill.orange { background: #ffedd5; color: #9a3412; }
.indicator-pill.red { background: #fee2e2; color: #991b1b; }
.indicator-pill.blue { background: #dbeafe; color: #1e40af; }
.indicator-pill.gray { background: #f1f5f9; color: #475569; }
.ct-kpi-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(175px, 1fr)); gap: 12px; }
.ct-kpi-card { padding: 14px 16px; cursor: pointer; transition: transform 0.12s ease, box-shadow 0.12s ease; }
.ct-kpi-card:hover { transform: translateY(-2px); border-color: #1b6ef3; }
.ct-kpi-label { font-size: 12px; color: var(--text-muted, #64748b); margin-bottom: 6px; }
.ct-kpi-value { font-size: 24px; font-weight: 700; line-height: 1.1; }
.ct-alert-item { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 8px 6px; border-bottom: 1px solid var(--border-color, #e2e8f0); cursor: pointer; }
.ct-alert-item:last-child { border-bottom: none; }
.ct-alert-item:hover { background: rgba(27, 110, 243, 0.08); border-radius: 6px; }
.ct-fleet-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 14px; }
.ct-fleet-card { border: 1px solid var(--border-color, #e2e8f0); border-radius: 8px; overflow: hidden; background: var(--card-bg, #fff); cursor: pointer; transition: transform 0.12s ease; }
.ct-fleet-card:hover { transform: translateY(-2px); border-color: #1b6ef3; }
.ct-fleet-img-wrap { position: relative; height: 132px; background: #f8fafc; overflow: hidden; }
.ct-fleet-img-wrap img { width: 100%; height: 100%; object-fit: cover; }
.ct-fleet-status { position: absolute; top: 8px; right: 8px; }
.ct-fleet-body { padding: 10px 12px; }
.ct-fleet-meta { display: flex; justify-content: space-between; font-size: 11px; color: var(--text-muted, #64748b); margin-top: 8px; }
"""
	script = (
		'const el = root_element.querySelector(".ct-workspace-dashboard-root");\n'
		'let tries = 0;\n'
		'const boot = () => {\n'
		'  if (el && window.campus_transport && campus_transport.dashboard && campus_transport.dashboard.render_into) {\n'
		'    campus_transport.dashboard.render_into(el);\n'
		'  } else if (tries++ < 30) {\n'
		'    setTimeout(boot, 100);\n'
		'  }\n'
		'};\n'
		'boot();\n'
	)
	if frappe.db.exists("Custom HTML Block", block_name):
		doc = frappe.get_doc("Custom HTML Block", block_name)
		doc.html = html
		doc.style = style
		doc.script = script
		doc.save(ignore_permissions=True)
	else:
		frappe.get_doc(
			{
				"doctype": "Custom HTML Block",
				"name": block_name,
				"html": html,
				"style": style,
				"script": script,
			}
		).insert(ignore_permissions=True)

	if frappe.db.exists("Workspace", "Campus Transport"):
		ws = frappe.get_doc("Workspace", "Campus Transport")
		ws.content = (
			'[{"id":"ct_header","type":"header","data":{"text":"<span class=\\"h4\\"><b>Sona College Transport ERP</b></span>","col":12}},'
			'{"id":"ct_s1","type":"shortcut","data":{"shortcut_name":"Bus Details","col":3}},'
			'{"id":"ct_s2","type":"shortcut","data":{"shortcut_name":"Drivers","col":3}},'
			'{"id":"ct_s3","type":"shortcut","data":{"shortcut_name":"Complaints Inbox","col":3}},'
			'{"id":"ct_s4","type":"shortcut","data":{"shortcut_name":"Document Register","col":3}},'
			'{"id":"ct_dash_block","type":"custom_block","data":{"custom_block_name":"Campus Transport Dashboard","col":12}}]'
		)
		ws.custom_blocks = []
		ws.append("custom_blocks", {"custom_block_name": block_name, "label": block_name})
		ws.save(ignore_permissions=True)


def ensure_roles():
	for role_def in TRANSPORT_ROLES:
		if not frappe.db.exists("Role", role_def["role_name"]):
			doc = frappe.get_doc(
				{
					"doctype": "Role",
					"role_name": role_def["role_name"],
					"desk_access": role_def["desk_access"],
				}
			)
			doc.insert(ignore_permissions=True)


def create_vehicle_custom_fields():
	custom_fields = {
		"Vehicle": [
			{
				"fieldname": "custom_vehicle_name",
				"label": "Vehicle Name",
				"fieldtype": "Data",
				"insert_after": "license_plate",
				"in_list_view": 1,
				"bold": 1,
			},
			{
				"fieldname": "custom_vehicle_type",
				"label": "Vehicle Type",
				"fieldtype": "Select",
				"options": "Bus\nMini Bus\nVan\nCar\nOther",
				"default": "Bus",
				"reqd": 1,
				"in_list_view": 1,
				"in_standard_filter": 1,
				"insert_after": "custom_vehicle_name",
			},
			{
				"fieldname": "custom_model_year",
				"label": "Model Year",
				"fieldtype": "Int",
				"insert_after": "model",
			},
			{
				"fieldname": "custom_vehicle_image",
				"label": "Vehicle Image",
				"fieldtype": "Attach Image",
				"insert_after": "custom_model_year",
			},
			{
				"fieldname": "custom_seating_capacity",
				"label": "Seating Capacity",
				"fieldtype": "Int",
				"reqd": 1,
				"default": "50",
				"in_list_view": 1,
				"insert_after": "vehicle_details",
			},
			{
				"fieldname": "custom_vehicle_category",
				"label": "Vehicle Category",
				"fieldtype": "Select",
				"options": "College-owned\nLeased\nHired",
				"default": "College-owned",
				"reqd": 1,
				"in_standard_filter": 1,
				"insert_after": "custom_seating_capacity",
			},
			{
				"fieldname": "custom_registration_section",
				"label": "Registration & Compliance Summary",
				"fieldtype": "Section Break",
				"insert_after": "end_date",
			},
			{
				"fieldname": "custom_registration_date",
				"label": "Registration Date",
				"fieldtype": "Date",
				"insert_after": "custom_registration_section",
			},
			{
				"fieldname": "custom_rc_number",
				"label": "RC Number",
				"fieldtype": "Data",
				"insert_after": "custom_registration_date",
			},
			{
				"fieldname": "custom_rc_attachment",
				"label": "RC Attachment (Private)",
				"fieldtype": "Attach",
				"insert_after": "custom_rc_number",
			},
			{
				"fieldname": "custom_fc_number",
				"label": "FC Number",
				"fieldtype": "Data",
				"insert_after": "custom_rc_attachment",
			},
			{
				"fieldname": "custom_fc_expiry",
				"label": "FC Expiry Date",
				"fieldtype": "Date",
				"insert_after": "custom_fc_number",
			},
			{
				"fieldname": "custom_compliance_col_break",
				"fieldtype": "Column Break",
				"insert_after": "custom_fc_expiry",
			},
			{
				"fieldname": "custom_permit_type",
				"label": "Permit Type",
				"fieldtype": "Select",
				"options": "\nEducational Institution\nContract Carriage\nStage Carriage\nNational Permit\nAll India Permit\nOther",
				"insert_after": "custom_compliance_col_break",
			},
			{
				"fieldname": "custom_permit_number",
				"label": "Permit Number",
				"fieldtype": "Data",
				"insert_after": "custom_permit_type",
			},
			{
				"fieldname": "custom_permit_expiry",
				"label": "Permit Expiry Date",
				"fieldtype": "Date",
				"insert_after": "custom_permit_number",
			},
			{
				"fieldname": "custom_puc_number",
				"label": "PUC Number",
				"fieldtype": "Data",
				"insert_after": "custom_permit_expiry",
			},
			{
				"fieldname": "custom_puc_expiry",
				"label": "PUC Expiry Date",
				"fieldtype": "Date",
				"insert_after": "custom_puc_number",
			},
			{
				"fieldname": "custom_operations_section",
				"label": "Operations",
				"fieldtype": "Section Break",
				"insert_after": "doors",
			},
			{
				"fieldname": "custom_operational_status",
				"label": "Operational Status",
				"fieldtype": "Select",
				"options": "Active\nInactive\nUnder Maintenance\nRetired\nAccident Hold",
				"default": "Active",
				"reqd": 1,
				"in_list_view": 1,
				"in_standard_filter": 1,
				"insert_after": "custom_operations_section",
			},
			{
				"fieldname": "custom_home_campus",
				"label": "Home Campus",
				"fieldtype": "Link",
				"options": "Transport Campus",
				"in_standard_filter": 1,
				"insert_after": "custom_operational_status",
			},
			{
				"fieldname": "custom_notes",
				"label": "Notes",
				"fieldtype": "Small Text",
				"insert_after": "custom_home_campus",
			},
		]
	}
	create_custom_fields(custom_fields, update=True)


def create_vehicle_property_setters():
	setters = [
		("Vehicle", None, "image_field", "custom_vehicle_image", "Data"),
		("Vehicle", None, "title_field", "custom_vehicle_name", "Data"),
		("Vehicle", None, "search_fields", "license_plate,custom_vehicle_name,make,model", "Data"),
		("Vehicle", "last_odometer", "read_only", "1", "Check"),
		("Vehicle", "last_odometer", "default", "0", "Text"),
		("Vehicle", "vehicle_value", "in_list_view", "0", "Check"),
	]
	for doctype, fieldname, prop, value, prop_type in setters:
		make_property_setter(
			doctype,
			fieldname,
			prop,
			value,
			prop_type,
			for_doctype=(fieldname is None),
		)


def configure_vehicle_permissions():
	role_perms = {
		"Transport Super Admin": {"read": 1, "write": 1, "create": 1, "delete": 1, "report": 1, "export": 1},
		"Transport Manager": {"read": 1, "write": 1, "create": 1, "delete": 0, "report": 1, "export": 1},
		"Accounts Staff": {"read": 1, "write": 0, "create": 0, "delete": 0, "report": 1, "export": 1},
		"Maintenance Staff": {"read": 1, "write": 0, "create": 0, "delete": 0, "report": 1, "export": 0},
		"Driver": {"read": 1, "write": 0, "create": 0, "delete": 0, "report": 0, "export": 0},
	}
	for role, perms in role_perms.items():
		existing = frappe.db.exists("Custom DocPerm", {"parent": "Vehicle", "role": role, "permlevel": 0})
		if not existing:
			doc = frappe.get_doc(
				{
					"doctype": "Custom DocPerm",
					"parent": "Vehicle",
					"parenttype": "DocType",
					"parentfield": "permissions",
					"role": role,
					"permlevel": 0,
					**perms,
				}
			)
			doc.insert(ignore_permissions=True)
