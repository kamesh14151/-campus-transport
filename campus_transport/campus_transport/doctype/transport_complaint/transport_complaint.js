frappe.ui.form.on("Transport Complaint", {
	refresh(frm) {
		const is_driver_only =
			frappe.user.has_role("Driver") &&
			!frappe.user.has_role("Transport Manager") &&
			!frappe.user.has_role("Transport Super Admin") &&
			!frappe.user.has_role("System Manager");

		if (is_driver_only && frm.is_new()) {
			frappe.call({
				method: "campus_transport.api.driver_portal.get_my_driver_summary",
				callback(r) {
					if (r.message && r.message.driver) {
						frm.set_value("raised_by_driver", r.message.driver.name);
						frm.set_df_property("raised_by_driver", "read_only", 1);
						if (r.message.driver.assigned_bus) {
							frm.set_value("vehicle", r.message.driver.assigned_bus);
						}
					}
				},
			});
		}
	},
});
