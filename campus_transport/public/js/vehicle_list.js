frappe.listview_settings["Vehicle"] = {
	add_fields: ["custom_operational_status", "custom_vehicle_image", "custom_seating_capacity", "custom_vehicle_type"],
	get_indicator(doc) {
		const map = {
			Active: [__("Active"), "green", "custom_operational_status,=,Active"],
			"Under Maintenance": [__("Under Maintenance"), "orange", "custom_operational_status,=,Under Maintenance"],
			"Accident Hold": [__("Accident Hold"), "red", "custom_operational_status,=,Accident Hold"],
			Inactive: [__("Inactive"), "gray", "custom_operational_status,=,Inactive"],
			Retired: [__("Retired"), "darkgrey", "custom_operational_status,=,Retired"],
		};
		return map[doc.custom_operational_status] || [__("Active"), "green", "custom_operational_status,=,Active"];
	},
};
