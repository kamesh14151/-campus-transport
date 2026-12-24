frappe.ui.form.on("Vehicle", {
	refresh(frm) {
		if (frm.is_new()) return;
		const checks = [
			{ field: "end_date", label: __("Insurance") },
			{ field: "custom_fc_expiry", label: __("Fitness Certificate (FC)") },
			{ field: "custom_permit_expiry", label: __("Permit") },
			{ field: "custom_puc_expiry", label: __("PUC") },
		];
		checks.forEach((c) => {
			const val = frm.doc[c.field];
			if (!val) return;
			const diff = frappe.datetime.get_diff(val, frappe.datetime.get_today());
			if (diff < 0) {
				frm.dashboard.add_comment(
					__("{0} expired {1} day(s) ago ({2}).", [c.label, Math.abs(diff), frappe.datetime.str_to_user(val)]),
					"red",
					true
				);
			} else if (diff <= 30) {
				frm.dashboard.add_comment(
					__("{0} expires in {1} day(s) ({2}).", [c.label, diff, frappe.datetime.str_to_user(val)]),
					"orange",
					true
				);
			}
		});
	},
});
