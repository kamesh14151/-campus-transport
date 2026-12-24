frappe.pages["driver-dashboard"].on_page_load = function (wrapper) {
	const page = frappe.ui.make_app_page({
		parent: wrapper,
		title: __("My Transport Dashboard"),
		single_column: true,
	});

	page.set_primary_action(__("Raise Complaint / Issue"), () => open_raise_complaint_dialog(page), "add");
	page.add_inner_button(__("Refresh"), () => load_driver_dashboard(page));

	$(wrapper).find(".layout-main-section").html(`<div class="ct-driver-root p-3"></div>`);
	load_driver_dashboard(page);
};

frappe.pages["driver-dashboard"].on_page_show = function (wrapper) {
	load_driver_dashboard(wrapper.page);
};

function load_driver_dashboard(page) {
	const $root = $(page.wrapper).find(".ct-driver-root");
	$root.html(`<div class="text-muted py-5 text-center">${__("Loading your transport details...")}</div>`);
	frappe.call({
		method: "campus_transport.api.driver_portal.get_my_driver_summary",
		callback(r) {
			if (!r.message) return;
			render_driver_dashboard($root, r.message, page);
		},
	});
}

function render_driver_dashboard($root, data, page) {
	if (!data.driver) {
		$root.html(`
			<div class="frappe-card p-4 text-center">
				<h5>${__("No Driver Profile Linked")}</h5>
				<p class="text-muted mb-0">${__("Please contact the Transport Office to link your Driver Profile.")}</p>
			</div>`);
		return;
	}

	const d = data.driver;
	const v = data.vehicle;
	const days = d.licence_days_left;
	let licence_banner = "";
	if (days !== null && days !== undefined) {
		if (days < 0) {
			licence_banner = `<div class="alert alert-danger mb-3">${__("Driving Licence expired {0} day(s) ago! Please renew and submit to the Transport Office.", [Math.abs(days)])}</div>`;
		} else if (days <= 30) {
			licence_banner = `<div class="alert alert-warning mb-3">${__("Driving Licence expires in {0} day(s) ({1}).", [days, frappe.datetime.str_to_user(d.licence_expiry_date)])}</div>`;
		} else {
			licence_banner = `<div class="alert alert-success mb-3">${__("Driving Licence valid — {0} day(s) remaining (expires {1}).", [days, frappe.datetime.str_to_user(d.licence_expiry_date)])}</div>`;
		}
	}

	const bus_card = v
		? `
		<div class="frappe-card p-3 h-100">
			<h6 class="mb-3">${__("Assigned Bus")}</h6>
			<div class="ct-driver-bus-img mb-3">
				<img src="${frappe.utils.escape_html(v.custom_vehicle_image || "/assets/campus_transport/images/bus-placeholder.svg")}" alt="${frappe.utils.escape_html(v.license_plate)}" />
			</div>
			<div class="font-weight-bold" style="font-size:16px;">${frappe.utils.escape_html(v.custom_vehicle_name || v.license_plate)}</div>
			<div class="text-muted small mb-2">${frappe.utils.escape_html(v.license_plate)} · ${frappe.utils.escape_html(v.make || "")} ${frappe.utils.escape_html(v.model || "")}</div>
			<div class="d-flex flex-wrap gap-2 small">
				<span class="indicator-pill ${v.custom_operational_status === "Active" ? "green" : "orange"}">${frappe.utils.escape_html(v.custom_operational_status)}</span>
				<span class="badge badge-light">${v.custom_seating_capacity || 0} ${__("Seats")}</span>
				<span class="badge badge-light">${frappe.utils.escape_html(v.fuel_type || "-")}</span>
			</div>
			<hr class="my-2"/>
			<div class="small text-muted">
				<div>${__("Assigned Route")}: <strong>${frappe.utils.escape_html(d.assigned_route || __("Route Assignment (Coming in Version 2)"))}</strong></div>
				<div>${__("Last Odometer")}: <strong>${frappe.format(v.last_odometer || 0, { fieldtype: "Int" })} km</strong></div>
			</div>
		</div>`
		: `
		<div class="frappe-card p-3 h-100">
			<h6 class="mb-2">${__("Assigned Bus")}</h6>
			<p class="text-muted small mb-0">${__("No bus is currently assigned to you.")}</p>
		</div>`;

	const profile_card = `
		<div class="frappe-card p-3 h-100">
			<div class="d-flex align-items-center mb-3" style="gap:12px;">
				<img src="${frappe.utils.escape_html(d.photo || "/assets/frappe/images/default-avatar.png")}" class="ct-driver-avatar" alt="${frappe.utils.escape_html(d.driver_name)}" />
				<div>
					<div class="font-weight-bold" style="font-size:16px;">${frappe.utils.escape_html(d.driver_name)}</div>
					<div class="text-muted small">${frappe.utils.escape_html(d.driver_code)} · <span class="indicator-pill green">${frappe.utils.escape_html(d.availability_status)}</span></div>
				</div>
			</div>
			<div class="small">
				<div class="mb-1"><strong>${__("Mobile")}:</strong> ${frappe.utils.escape_html(d.mobile || "-")}</div>
				<div class="mb-1"><strong>${__("Licence No")}:</strong> ${frappe.utils.escape_html(d.licence_number || "-")} (${frappe.utils.escape_html(d.licence_class || "-")})</div>
				<div class="mb-1"><strong>${__("Emergency Contact")}:</strong> ${frappe.utils.escape_html(d.emergency_contact_name || "-")} (${frappe.utils.escape_html(d.emergency_contact_number || "-")})</div>
			</div>
			<div class="mt-3">
				<button class="btn btn-default btn-xs ct-edit-contact-btn">${__("Edit Contact / Emergency Info")}</button>
			</div>
		</div>`;

	const complaints_html =
		data.complaints.length === 0
			? `<div class="text-muted small py-3">${__("You have not raised any complaints yet.")}</div>`
			: data.complaints
					.map((c) => {
						const color =
							c.status === "Resolved" || c.status === "Closed"
								? "green"
								: c.status === "In Progress"
								? "blue"
								: "red";
						return `
						<div class="ct-complaint-item">
							<div class="d-flex justify-content-between align-items-start">
								<div>
									<div class="font-weight-bold">${frappe.utils.escape_html(c.subject)}</div>
									<div class="text-muted small">${frappe.utils.escape_html(c.name)} · ${frappe.utils.escape_html(c.category)} · ${__("Priority")}: ${frappe.utils.escape_html(c.priority)}</div>
								</div>
								<span class="indicator-pill ${color}">${frappe.utils.escape_html(c.status)}</span>
							</div>
							<div class="small mt-2">${frappe.utils.escape_html(c.description)}</div>
							${
								c.office_reply
									? `<div class="ct-office-reply mt-2"><strong>${__("Transport Office Reply")}:</strong> ${frappe.utils.escape_html(c.office_reply)}</div>`
									: `<div class="text-muted small mt-2"><em>${__("Awaiting Transport Office response...")}</em></div>`
							}
						</div>`;
					})
					.join("");

	$root.html(`
		${licence_banner}
		<div class="row mb-4">
			<div class="col-md-6 mb-3">${bus_card}</div>
			<div class="col-md-6 mb-3">${profile_card}</div>
		</div>
		<div class="frappe-card p-3">
			<div class="d-flex justify-content-between align-items-center mb-3">
				<h6 class="mb-0">${__("My Complaints & Issues")}</h6>
				<button class="btn btn-primary btn-xs ct-new-complaint-btn">${__("Raise Complaint")}</button>
			</div>
			${complaints_html}
		</div>
	`);

	$root.find(".ct-new-complaint-btn").on("click", () => open_raise_complaint_dialog(page, d.assigned_bus));
	$root.find(".ct-edit-contact-btn").on("click", () => open_edit_contact_dialog(page, d));
}

function open_raise_complaint_dialog(page, default_bus) {
	const dlg = new frappe.ui.Dialog({
		title: __("Raise Complaint / Issue"),
		fields: [
			{ fieldname: "category", label: __("Category"), fieldtype: "Select", options: "Vehicle\nRoute\nPassenger\nOther", default: "Vehicle", reqd: 1 },
			{ fieldname: "priority", label: __("Priority"), fieldtype: "Select", options: "Low\nMedium\nHigh\nUrgent", default: "Medium", reqd: 1 },
			{ fieldname: "vehicle", label: __("Bus / Vehicle"), fieldtype: "Link", options: "Vehicle", default: default_bus || "" },
			{ fieldname: "subject", label: __("Subject"), fieldtype: "Data", reqd: 1 },
			{ fieldname: "description", label: __("Description"), fieldtype: "Small Text", reqd: 1 },
		],
		primary_action_label: __("Submit Complaint"),
		primary_action(values) {
			frappe.call({
				method: "campus_transport.api.driver_portal.raise_driver_complaint",
				args: values,
				callback() {
					dlg.hide();
					frappe.show_alert({ message: __("Complaint submitted to Transport Office."), indicator: "green" });
					load_driver_dashboard(page);
				},
			});
		},
	});
	dlg.show();
}

function open_edit_contact_dialog(page, driver) {
	const dlg = new frappe.ui.Dialog({
		title: __("Edit Contact & Emergency Details"),
		fields: [
			{ fieldname: "mobile", label: __("Mobile"), fieldtype: "Data", default: driver.mobile, reqd: 1 },
			{ fieldname: "alternate_mobile", label: __("Alternate Mobile"), fieldtype: "Data", default: driver.alternate_mobile },
			{ fieldname: "address", label: __("Address"), fieldtype: "Small Text", default: driver.address },
			{ fieldname: "emergency_contact_name", label: __("Emergency Contact Name"), fieldtype: "Data", default: driver.emergency_contact_name },
			{ fieldname: "emergency_contact_number", label: __("Emergency Contact Number"), fieldtype: "Data", default: driver.emergency_contact_number },
			{ fieldname: "emergency_contact_relationship", label: __("Relationship"), fieldtype: "Data", default: driver.emergency_contact_relationship },
		],
		primary_action_label: __("Save"),
		primary_action(values) {
			frappe.call({
				method: "campus_transport.api.driver_portal.update_my_contact_info",
				args: values,
				callback() {
					dlg.hide();
					frappe.show_alert({ message: __("Contact details updated."), indicator: "green" });
					load_driver_dashboard(page);
				},
			});
		},
	});
	dlg.show();
}
