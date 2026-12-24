import frappe


ADMIN_ROLES = {"Administrator", "System Manager", "Transport Super Admin", "Transport Manager"}
STAFF_ROLES = ADMIN_ROLES | {"Accounts Staff", "Maintenance Staff"}


def is_driver_only(user: str | None = None) -> bool:
	user = user or frappe.session.user
	if user == "Administrator":
		return False
	roles = set(frappe.get_roles(user))
	return "Driver" in roles and not bool(roles & STAFF_ROLES)


def get_driver_for_user(user: str | None = None):
	user = user or frappe.session.user
	return frappe.db.get_value(
		"Transport Driver Profile",
		{"user": user},
		["name", "assigned_bus", "assigned_route"],
		as_dict=True,
	)


# --- Permission Query Conditions (List & Report SQL filters) ---

def driver_profile_query(user):
	if not is_driver_only(user):
		return ""
	return f"`tabTransport Driver Profile`.`user` = {frappe.db.escape(user)}"


def complaint_query(user):
	if not is_driver_only(user):
		return ""
	drv = get_driver_for_user(user)
	if not drv:
		return "1=0"
	return (
		f"(`tabTransport Complaint`.`raised_by_user` = {frappe.db.escape(user)}"
		f" OR `tabTransport Complaint`.`raised_by_driver` = {frappe.db.escape(drv.name)})"
	)


def vehicle_query(user):
	if not is_driver_only(user):
		return ""
	drv = get_driver_for_user(user)
	if not drv or not drv.assigned_bus:
		return "1=0"
	return f"`tabVehicle`.`name` = {frappe.db.escape(drv.assigned_bus)}"


def document_query(user):
	if not is_driver_only(user):
		return ""
	drv = get_driver_for_user(user)
	if not drv:
		return "1=0"
	conds = [f"`tabTransport Document`.`driver` = {frappe.db.escape(drv.name)}"]
	if drv.assigned_bus:
		conds.append(f"`tabTransport Document`.`vehicle` = {frappe.db.escape(drv.assigned_bus)}")
	return "(" + " OR ".join(conds) + ")"


# --- Document-level has_permission hooks (Direct URL / API enforcement) ---

def driver_profile_has_permission(doc, ptype="read", user=None):
	user = user or frappe.session.user
	if not is_driver_only(user):
		return None
	if ptype in ("create", "delete", "export", "print", "email", "share"):
		return False
	return doc.user == user


def complaint_has_permission(doc, ptype="read", user=None):
	user = user or frappe.session.user
	if not is_driver_only(user):
		return None
	if ptype == "create":
		return True
	if ptype == "delete":
		return False
	drv = get_driver_for_user(user)
	return doc.raised_by_user == user or (drv and doc.raised_by_driver == drv.name)


def vehicle_has_permission(doc, ptype="read", user=None):
	user = user or frappe.session.user
	if not is_driver_only(user):
		return None
	if ptype != "read":
		return False
	drv = get_driver_for_user(user)
	return bool(drv and drv.assigned_bus == doc.name)


def document_has_permission(doc, ptype="read", user=None):
	user = user or frappe.session.user
	if not is_driver_only(user):
		return None
	if ptype != "read":
		return False
	drv = get_driver_for_user(user)
	if not drv:
		return False
	return doc.driver == drv.name or (drv.assigned_bus and doc.vehicle == drv.assigned_bus)


def get_home_page(user=None):
	user = user or frappe.session.user
	if is_driver_only(user):
		return "/app/driver-dashboard"
	return "/app/transport-overview"
