frappe.provide("campus_transport.profile");

$(document).on("app_ready", function () {
	campus_transport.profile.setup_navbar_menu();
	setTimeout(() => campus_transport.profile.enforce_driver_landing(), 50);
});

if (frappe.router && frappe.router.on) {
	frappe.router.on("change", function () {
		campus_transport.profile.enforce_driver_landing();
	});
}

campus_transport.profile.is_driver_only = function () {
	return (
		frappe.user.has_role("Driver") &&
		!frappe.user.has_role("Transport Manager") &&
		!frappe.user.has_role("Transport Super Admin") &&
		!frappe.user.has_role("System Manager") &&
		!frappe.user.has_role("Accounts Staff") &&
		!frappe.user.has_role("Maintenance Staff")
	);
};

campus_transport.profile.enforce_driver_landing = function () {
	const route_arr = frappe.get_route ? frappe.get_route() : null;
	const route = Array.isArray(route_arr) ? route_arr.join("/") : "";
	if (campus_transport.profile.is_driver_only()) {
		$("body").addClass("ct-driver-only");
		const allowed_prefixes = ["driver-dashboard", "Form/Transport Complaint", "routes-and-trips"];
		const is_allowed = allowed_prefixes.some((p) => route === p || route.startsWith(p + "/"));
		if (!is_allowed) {
			frappe.set_route("driver-dashboard");
		}
		return;
	}
	$("body").removeClass("ct-driver-only");
	if (
		!route ||
		route === "Workspaces/Home" ||
		route === "setup-wizard" ||
		route === "welcome-workspace" ||
		route === "Workspaces/Welcome Workspace"
	) {
		frappe.set_route("Workspaces", "Campus Transport");
	}
};

campus_transport.profile.setup_navbar_menu = function () {
	const $menu = $("#toolbar-user");
	if (!$menu.length || $menu.data("ct-enhanced")) return;
	$menu.data("ct-enhanced", true);

	frappe.call({
		method: "campus_transport.api.profile.get_profile_menu_context",
		callback(r) {
			if (!r.message) return;
			const ctx = r.message;
			const items = [
				`<li>
					<div class="ct-profile-menu-header">
						<div class="ct-profile-menu-name">${frappe.utils.escape_html(ctx.full_name || ctx.user)}</div>
						<div class="ct-profile-menu-email">${frappe.utils.escape_html(ctx.email || ctx.user)}</div>
						<span class="ct-profile-role-badge">${frappe.utils.escape_html(ctx.primary_role)}</span>
					</div>
				</li>`,
				`<li><a class="dropdown-item ct-menu-my-profile" href="#" role="menuitem">${__("My Profile")}</a></li>`,
				`<li><a class="dropdown-item ct-menu-settings" href="#" role="menuitem">${__("Settings")}</a></li>`,
				`<li><a class="dropdown-item ct-menu-change-pw" href="#" role="menuitem">${__("Change Password")}</a></li>`,
			];

			if (ctx.is_admin) {
				items.push(
					`<li><a class="dropdown-item ct-menu-users-roles" href="/app/user" role="menuitem">${__("Users & Roles")}</a></li>`
				);
			}

			items.push(
				`<li class="dropdown-divider"></li>`,
				`<li><a class="dropdown-item text-danger ct-menu-logout" href="#" role="menuitem">${__("Log out")}</a></li>`
			);

			$menu.html(items.join(""));

			$menu.find(".ct-menu-my-profile").on("click", (e) => {
				e.preventDefault();
				campus_transport.profile.open_my_profile_dialog();
			});
			$menu.find(".ct-menu-settings").on("click", (e) => {
				e.preventDefault();
				campus_transport.profile.open_settings_dialog();
			});
			$menu.find(".ct-menu-change-pw").on("click", (e) => {
				e.preventDefault();
				campus_transport.profile.open_change_password_dialog();
			});
			$menu.find(".ct-menu-logout").on("click", (e) => {
				e.preventDefault();
				frappe.call({
					method: "logout",
					callback() {
						window.location.href = "/login";
					},
				});
			});
		},
	});
};

campus_transport.profile.open_my_profile_dialog = function () {
	frappe.call({
		method: "campus_transport.api.profile.get_profile_menu_context",
		callback(r) {
			const ctx = r.message;
			if (!ctx) return;
			const fields = [
				{ fieldname: "first_name", label: __("First Name"), fieldtype: "Data", default: ctx.first_name, reqd: 1 },
				{ fieldname: "last_name", label: __("Last Name"), fieldtype: "Data", default: ctx.last_name },
				{ fieldname: "email", label: __("Email"), fieldtype: "Data", default: ctx.email, read_only: 1 },
				{ fieldname: "mobile_no", label: __("Mobile"), fieldtype: "Data", default: (ctx.driver_info && ctx.driver_info.mobile) || ctx.mobile_no },
			];
			if (ctx.driver_info) {
				fields.push(
					{ fieldtype: "Section Break", label: __("Driver Contact & Emergency") },
					{ fieldname: "alternate_mobile", label: __("Alternate Mobile"), fieldtype: "Data", default: ctx.driver_info.alternate_mobile },
					{ fieldname: "address", label: __("Address"), fieldtype: "Small Text", default: ctx.driver_info.address },
					{ fieldname: "emergency_contact_name", label: __("Emergency Contact Name"), fieldtype: "Data", default: ctx.driver_info.emergency_contact_name },
					{ fieldname: "emergency_contact_number", label: __("Emergency Contact Number"), fieldtype: "Data", default: ctx.driver_info.emergency_contact_number },
					{ fieldname: "emergency_contact_relationship", label: __("Relationship"), fieldtype: "Data", default: ctx.driver_info.emergency_contact_relationship }
				);
			}

			const dlg = new frappe.ui.Dialog({
				title: __("My Profile"),
				fields,
				primary_action_label: __("Save Profile"),
				primary_action(values) {
					frappe.call({
						method: "campus_transport.api.profile.update_my_profile",
						args: values,
						callback() {
							dlg.hide();
							frappe.show_alert({ message: __("Profile updated."), indicator: "green" });
						},
					});
				},
			});
			dlg.show();
		},
	});
};

campus_transport.profile.open_settings_dialog = function () {
	frappe.call({
		method: "campus_transport.api.profile.get_profile_menu_context",
		callback(r) {
			const ctx = r.message;
			if (!ctx) return;
			const dlg = new frappe.ui.Dialog({
				title: __("Settings"),
				fields: [
					{
						fieldname: "desk_theme",
						label: __("Theme"),
						fieldtype: "Select",
						options: "Light\nDark\nAutomatic",
						default: ctx.desk_theme || "Light",
						reqd: 1,
					},
					{ fieldtype: "Section Break", label: __("Account & Session Info") },
					{ fieldname: "role_info", label: __("Primary Role"), fieldtype: "Data", default: ctx.primary_role, read_only: 1 },
					{ fieldname: "last_login", label: __("Last Login"), fieldtype: "Data", default: ctx.last_login || "-", read_only: 1 },
					{ fieldname: "last_ip", label: __("Last IP"), fieldtype: "Data", default: ctx.last_ip || "-", read_only: 1 },
					{ fieldname: "active_sessions", label: __("Active Sessions"), fieldtype: "Int", default: ctx.active_sessions || 1, read_only: 1 },
				],
				primary_action_label: __("Apply"),
				primary_action(values) {
					frappe.call({
						method: "campus_transport.api.profile.update_theme_preference",
						args: { theme: values.desk_theme },
						callback() {
							frappe.ui.set_theme(values.desk_theme.toLowerCase());
							dlg.hide();
							frappe.show_alert({ message: __("Theme updated to {0}.", [values.desk_theme]), indicator: "green" });
						},
					});
				},
			});
			dlg.show();
		},
	});
};

campus_transport.profile.open_change_password_dialog = function () {
	const dlg = new frappe.ui.Dialog({
		title: __("Change Password"),
		fields: [
			{ fieldname: "current_password", label: __("Current Password"), fieldtype: "Password", reqd: 1 },
			{ fieldname: "new_password", label: __("New Password"), fieldtype: "Password", reqd: 1 },
			{ fieldname: "confirm_password", label: __("Confirm New Password"), fieldtype: "Password", reqd: 1 },
			{
				fieldname: "logout_other_sessions",
				label: __("Sign out all other active sessions"),
				fieldtype: "Check",
				default: 1,
			},
		],
		primary_action_label: __("Update Password"),
		primary_action(values) {
			if (values.new_password !== values.confirm_password) {
				frappe.msgprint(__("New password and confirmation do not match."));
				return;
			}
			frappe.call({
				method: "campus_transport.api.profile.change_my_password",
				args: {
					current_password: values.current_password,
					new_password: values.new_password,
					logout_other_sessions: values.logout_other_sessions,
				},
				callback(r) {
					dlg.hide();
					frappe.show_alert({
						message: __("Password updated. {0} other session(s) signed out.", [
							(r.message && r.message.signed_out_other_sessions) || 0,
						]),
						indicator: "green",
					});
				},
			});
		},
	});
	dlg.show();
};

frappe.provide("campus_transport.dashboard");

campus_transport.dashboard.status_badge_class = function (status) {
	const map = {
		Active: "green",
		Available: "green",
		"Under Maintenance": "orange",
		"Accident Hold": "red",
		Inactive: "gray",
		Retired: "gray",
		Expired: "red",
		"Expiring Soon": "orange",
		Open: "red",
		"In Progress": "blue",
		Resolved: "green",
		Closed: "gray",
	};
	return map[status] || "blue";
};

campus_transport.dashboard.render_into = function (container) {
	const $root = $(container);
	if (!$root.length) return;
	$root.html(`<div class="text-muted py-4 text-center">${__("Loading Transport Dashboard...")}</div>`);

	frappe.call({
		method: "campus_transport.api.dashboard.get_overview_metrics",
		callback(r) {
			if (!r.message) return;
			const data = r.message;
			const c = data.cards;
			const number_cards = [
				{ label: __("Total Buses"), value: c.total_buses, color: "blue", route: ["List", "Vehicle"] },
				{ label: __("Active Buses"), value: c.active_buses, color: "green", route: ["List", "Vehicle", { custom_operational_status: "Active" }] },
				{ label: __("Under Maintenance"), value: c.under_maintenance, color: "orange", route: ["List", "Vehicle", { custom_operational_status: "Under Maintenance" }] },
				{ label: __("Inactive / Retired"), value: c.inactive_retired, color: "gray", route: ["List", "Vehicle"] },
				{ label: __("Accident Hold"), value: c.accident_hold, color: "red", route: ["List", "Vehicle", { custom_operational_status: "Accident Hold" }] },
				{ label: __("Total Seats (Active)"), value: c.total_seats, color: "blue", route: ["List", "Vehicle", { custom_operational_status: "Active" }] },
				{ label: __("Docs Expiring <= 30d"), value: c.docs_expiring_30, color: "orange", route: ["List", "Transport Document", { status: "Expiring Soon" }] },
				{ label: __("Docs Expired"), value: c.docs_expired, color: "red", route: ["List", "Transport Document", { status: "Expired" }] },
				{ label: __("Total Drivers"), value: c.total_drivers, color: "blue", route: ["List", "Transport Driver Profile"] },
				{ label: __("Drivers Available"), value: c.drivers_available, color: "green", route: ["List", "Transport Driver Profile", { availability_status: "Available" }] },
				{ label: __("Licences Expiring <= 30d"), value: c.licences_expiring_30, color: "orange", route: ["List", "Transport Driver Profile"] },
				{ label: __("Open Complaints"), value: c.open_complaints, color: "red", route: ["List", "Transport Complaint", { status: ["in", ["Open", "In Progress"]] }] },
			];

			const attention_rows =
				data.attention_docs.length === 0
					? `<div class="text-muted small py-3">${__("All compliance documents are valid beyond 30 days.")}</div>`
					: data.attention_docs
							.map((d) => {
								const target = d.document_for === "Vehicle" ? d.vehicle : d.driver;
								const label =
									d.days_left < 0
										? __("Expired {0}d ago", [Math.abs(d.days_left)])
										: __("{0}d left", [d.days_left]);
								return `
								<div class="ct-alert-item" data-doctype="Transport Document" data-name="${frappe.utils.escape_html(d.name)}">
									<div>
										<div class="font-weight-bold small">${frappe.utils.escape_html(d.document_type)} — ${frappe.utils.escape_html(target || "")}</div>
										<div class="text-muted" style="font-size:11px;">${frappe.utils.escape_html(d.document_number)} · ${__("Expiry")}: ${frappe.datetime.str_to_user(d.expiry_date)}</div>
									</div>
									<span class="indicator-pill ${d.days_left < 0 ? "red" : "orange"}">${label}</span>
								</div>`;
							})
							.join("");

			const complaint_rows =
				data.recent_complaints.length === 0
					? `<div class="text-muted small py-3">${__("No open complaints.")}</div>`
					: data.recent_complaints
							.map(
								(cmp) => `
								<div class="ct-alert-item" data-doctype="Transport Complaint" data-name="${frappe.utils.escape_html(cmp.name)}">
									<div>
										<div class="font-weight-bold small">${frappe.utils.escape_html(cmp.subject)}</div>
										<div class="text-muted" style="font-size:11px;">${frappe.utils.escape_html(cmp.driver_name || "")} · ${frappe.utils.escape_html(cmp.vehicle || __("General"))}</div>
									</div>
									<span class="indicator-pill ${campus_transport.dashboard.status_badge_class(cmp.status)}">${frappe.utils.escape_html(cmp.status)}</span>
								</div>`
							)
							.join("");

			const fleet_cards = data.fleet
				.map((v) => {
					const img = v.custom_vehicle_image || "/assets/campus_transport/images/bus-placeholder.svg";
					const st = v.custom_operational_status || "Active";
					return `
					<div class="ct-fleet-card" data-vehicle="${frappe.utils.escape_html(v.name)}">
						<div class="ct-fleet-img-wrap">
							<img src="${frappe.utils.escape_html(img)}" alt="${frappe.utils.escape_html(v.custom_vehicle_name || v.license_plate)}" />
							<span class="indicator-pill ${campus_transport.dashboard.status_badge_class(st)} ct-fleet-status">${frappe.utils.escape_html(st)}</span>
						</div>
						<div class="ct-fleet-body">
							<div class="font-weight-bold">${frappe.utils.escape_html(v.custom_vehicle_name || v.license_plate)}</div>
							<div class="text-muted small">${frappe.utils.escape_html(v.license_plate)} · ${frappe.utils.escape_html(v.make || "")} ${frappe.utils.escape_html(v.model || "")}</div>
							<div class="ct-fleet-meta mt-2">
								<span>${v.custom_seating_capacity || 0} ${__("Seats")}</span>
								<span>${frappe.utils.escape_html(v.fuel_type || "-")}</span>
								<span>${frappe.format(v.last_odometer || 0, { fieldtype: "Int" })} km</span>
							</div>
						</div>
					</div>`;
				})
				.join("");

			$root.html(`
				<div class="ct-kpi-grid mb-4">
					${number_cards
						.map(
							(card, idx) => `
						<div class="frappe-card ct-kpi-card" data-idx="${idx}">
							<div class="ct-kpi-label">${card.label}</div>
							<div class="ct-kpi-value text-${card.color}">${card.value}</div>
						</div>`
						)
						.join("")}
				</div>

				<div class="row mb-4">
					<div class="col-md-6 mb-3">
						<div class="frappe-card p-3 h-100">
							<h6 class="mb-2">${__("Fleet Operational Status")}</h6>
							<div class="ct-chart-fleet-status"></div>
						</div>
					</div>
					<div class="col-md-6 mb-3">
						<div class="frappe-card p-3 h-100">
							<h6 class="mb-2">${__("Fleet by Fuel Type")}</h6>
							<div class="ct-chart-fuel-type"></div>
						</div>
					</div>
					<div class="col-md-6 mb-3">
						<div class="frappe-card p-3 h-100">
							<h6 class="mb-2">${__("Document Compliance Health")}</h6>
							<div class="ct-chart-compliance"></div>
						</div>
					</div>
					<div class="col-md-6 mb-3">
						<div class="frappe-card p-3 h-100">
							<h6 class="mb-2">${__("Driver Complaints by Status")}</h6>
							<div class="ct-chart-complaints"></div>
						</div>
					</div>
				</div>

				<div class="row mb-4">
					<div class="col-md-6 mb-3">
						<div class="frappe-card p-3 h-100">
							<div class="d-flex justify-content-between align-items-center mb-2">
								<h6 class="mb-0">${__("Attention Required — Documents")}</h6>
								<a class="small" href="/app/transport-document">${__("View All")}</a>
							</div>
							${attention_rows}
						</div>
					</div>
					<div class="col-md-6 mb-3">
						<div class="frappe-card p-3 h-100">
							<div class="d-flex justify-content-between align-items-center mb-2">
								<h6 class="mb-0">${__("Open Driver Complaints")}</h6>
								<a class="small" href="/app/transport-complaint">${__("Inbox")}</a>
							</div>
							${complaint_rows}
						</div>
					</div>
				</div>

				<div class="frappe-card p-3">
					<div class="d-flex justify-content-between align-items-center mb-3">
						<h6 class="mb-0">${__("Fleet at a Glance")}</h6>
						<a class="small" href="/app/vehicle">${__("Open Bus List")}</a>
					</div>
					<div class="ct-fleet-grid">${fleet_cards}</div>
				</div>
			`);

			if (typeof frappe.Chart !== "undefined") {
				const statusEntries = Object.entries(data.status_breakdown || {});
				new frappe.Chart($root.find(".ct-chart-fleet-status")[0], {
					data: { labels: statusEntries.map(([k]) => __(k)), datasets: [{ values: statusEntries.map(([, v]) => v) }] },
					type: "donut",
					height: 260,
					colors: ["#28a745", "#fd7e14", "#6c757d", "#495057", "#dc3545"],
				});
				const fuelEntries = Object.entries(data.fuel_breakdown || {});
				new frappe.Chart($root.find(".ct-chart-fuel-type")[0], {
					data: { labels: fuelEntries.map(([k]) => __(k)), datasets: [{ name: __("Vehicles"), values: fuelEntries.map(([, v]) => v) }] },
					type: "bar",
					height: 240,
					colors: ["#1b6ef3"],
					barOptions: { spaceRatio: 0.45 },
				});
				const comp = data.compliance_breakdown || {};
				new frappe.Chart($root.find(".ct-chart-compliance")[0], {
					data: { labels: [__("Valid"), __("Expiring <=30d"), __("Expired")], datasets: [{ values: [comp.Valid || 0, comp["Expiring Soon"] || 0, comp.Expired || 0] }] },
					type: "donut",
					height: 260,
					colors: ["#28a745", "#fd7e14", "#dc3545"],
				});
				const cmp = data.complaint_breakdown || {};
				new frappe.Chart($root.find(".ct-chart-complaints")[0], {
					data: { labels: [__("Open"), __("In Progress"), __("Resolved"), __("Closed")], datasets: [{ name: __("Complaints"), values: [cmp.Open || 0, cmp["In Progress"] || 0, cmp.Resolved || 0, cmp.Closed || 0] }] },
					type: "bar",
					height: 240,
					colors: ["#dc3545", "#1b6ef3", "#28a745", "#6c757d"],
					barOptions: { spaceRatio: 0.45 },
				});
			}

			$root.find(".ct-kpi-card").on("click", function () {
				frappe.set_route(...number_cards[$(this).data("idx")].route);
			});
			$root.find(".ct-alert-item").on("click", function () {
				frappe.set_route("Form", $(this).data("doctype"), $(this).data("name"));
			});
			$root.find(".ct-fleet-card").on("click", function () {
				frappe.set_route("Form", "Vehicle", $(this).data("vehicle"));
			});
		},
	});
};
