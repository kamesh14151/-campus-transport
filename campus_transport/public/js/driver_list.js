frappe.listview_settings["Transport Driver Profile"] = {
	add_fields: ["availability_status", "verification_status", "photo", "assigned_bus"],
	get_indicator(doc) {
		const map = {
			Available: [__("Available"), "green", "availability_status,=,Available"],
			"On Duty": [__("On Duty"), "blue", "availability_status,=,On Duty"],
			"On Leave": [__("On Leave"), "orange", "availability_status,=,On Leave"],
			Suspended: [__("Suspended"), "red", "availability_status,=,Suspended"],
			Inactive: [__("Inactive"), "gray", "availability_status,=,Inactive"],
		};
		return map[doc.availability_status] || [__("Available"), "green", "availability_status,=,Available"];
	},
};
