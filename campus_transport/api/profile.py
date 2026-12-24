import frappe
from frappe import _
from frappe.utils.password import check_password, update_password


ROLE_PRIORITY = [
	"Transport Super Admin",
	"Transport Manager",
	"Accounts Staff",
	"Maintenance Staff",
	"Driver",
	"System Manager",
]


@frappe.whitelist()
def get_profile_menu_context():
	user_id = frappe.session.user
	user = frappe.get_doc("User", user_id)
	roles = frappe.get_roles(user_id)

	primary_role = next((r for r in ROLE_PRIORITY if r in roles), roles[0] if roles else "User")
	is_admin = bool(set(roles) & {"System Manager", "Transport Super Admin"})
	is_driver = "Driver" in roles and not bool(
		set(roles) & {"System Manager", "Transport Super Admin", "Transport Manager"}
	)

	active_sessions = frappe.db.sql(
		"SELECT COUNT(*) FROM `tabSessions` WHERE user = %s", (user_id,)
	)[0][0]
	driver_info = None
	if is_driver:
		driver_info = frappe.db.get_value(
			"Transport Driver Profile",
			{"user": user_id},
			[
				"name",
				"mobile",
				"alternate_mobile",
				"address",
				"emergency_contact_name",
				"emergency_contact_number",
				"emergency_contact_relationship",
			],
			as_dict=True,
		)

	return {
		"user": user_id,
		"full_name": user.full_name,
		"first_name": user.first_name,
		"last_name": user.last_name,
		"email": user.email,
		"mobile_no": user.mobile_no,
		"user_image": user.user_image,
		"desk_theme": user.desk_theme or "Light",
		"primary_role": primary_role,
		"is_admin": is_admin,
		"is_driver": is_driver,
		"last_login": user.last_login,
		"last_ip": user.last_ip,
		"active_sessions": active_sessions,
		"driver_info": driver_info,
	}


@frappe.whitelist()
def update_my_profile(
	first_name,
	last_name=None,
	mobile_no=None,
	alternate_mobile=None,
	address=None,
	emergency_contact_name=None,
	emergency_contact_number=None,
	emergency_contact_relationship=None,
):
	user_id = frappe.session.user
	user = frappe.get_doc("User", user_id)
	user.first_name = first_name
	user.last_name = last_name or ""
	if mobile_no is not None:
		user.mobile_no = mobile_no
	user.save(ignore_permissions=True)

	driver_name = frappe.db.get_value("Transport Driver Profile", {"user": user_id}, "name")
	if driver_name:
		drv = frappe.get_doc("Transport Driver Profile", driver_name)
		if mobile_no:
			drv.mobile = mobile_no
		if alternate_mobile is not None:
			drv.alternate_mobile = alternate_mobile
		if address is not None:
			drv.address = address
		if emergency_contact_name is not None:
			drv.emergency_contact_name = emergency_contact_name
		if emergency_contact_number is not None:
			drv.emergency_contact_number = emergency_contact_number
		if emergency_contact_relationship is not None:
			drv.emergency_contact_relationship = emergency_contact_relationship
		drv.save()

	return {"status": "ok", "full_name": user.full_name}


@frappe.whitelist()
def update_theme_preference(theme):
	if theme not in ("Light", "Dark", "Automatic"):
		frappe.throw(_("Invalid theme. Choose Light, Dark, or Automatic."))
	frappe.db.set_value("User", frappe.session.user, "desk_theme", theme)
	return {"desk_theme": theme}


@frappe.whitelist()
def change_my_password(current_password, new_password, logout_other_sessions=1):
	user_id = frappe.session.user
	if not current_password or not new_password:
		frappe.throw(_("Current password and new password are required."))
	if len(new_password) < 8:
		frappe.throw(_("New password must be at least 8 characters long."))

	try:
		check_password(user_id, current_password)
	except frappe.AuthenticationError:
		frappe.throw(_("Current password is incorrect."), frappe.AuthenticationError)

	update_password(user_id, new_password)

	signed_out_count = 0
	if int(logout_other_sessions or 0):
		current_sid = frappe.session.sid or ""
		other_sids = frappe.db.sql(
			"SELECT sid FROM `tabSessions` WHERE user = %s AND sid != %s",
			(user_id, current_sid),
			pluck=True,
		)
		if other_sids:
			frappe.db.sql(
				"DELETE FROM `tabSessions` WHERE user = %s AND sid != %s",
				(user_id, current_sid),
			)
			signed_out_count = len(other_sids)

	frappe.db.commit()
	return {"status": "ok", "signed_out_other_sessions": signed_out_count}
