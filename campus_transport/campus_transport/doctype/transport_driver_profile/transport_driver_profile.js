frappe.ui.form.on("Transport Driver Profile", {
	refresh(frm) {
		if (!frm.is_new() && frm.doc.licence_expiry_date) {
			const days = frappe.datetime.get_diff(frm.doc.licence_expiry_date, frappe.datetime.get_today());
			if (days < 0) {
				frm.dashboard.add_comment(
					__("Driving Licence expired {0} day(s) ago.", [Math.abs(days)]),
					"red",
					true
				);
			} else if (days <= 30) {
				frm.dashboard.add_comment(
					__("Driving Licence expires in {0} day(s).", [days]),
					"orange",
					true
				);
			}
		}
	},
});
