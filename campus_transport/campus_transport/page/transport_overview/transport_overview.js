frappe.pages["transport-overview"].on_page_load = function (wrapper) {
	const page = frappe.ui.make_app_page({
		parent: wrapper,
		title: __("Transport Overview"),
		single_column: true,
	});

	if (frappe.user.has_role("Transport Manager") || frappe.user.has_role("Transport Super Admin") || frappe.user.has_role("System Manager")) {
		page.set_primary_action(__("Add Bus"), () => frappe.new_doc("Vehicle"), "add");
		page.add_inner_button(__("Add Driver"), () => frappe.new_doc("Transport Driver Profile"));
	}
	page.add_inner_button(__("Complaints Inbox"), () => frappe.set_route("List", "Transport Complaint"));
	page.add_inner_button(__("Refresh"), () => load_overview(page));

	$(wrapper).find(".layout-main-section").html(`<div class="ct-overview-root p-3"></div>`);
	load_overview(page);
};

frappe.pages["transport-overview"].on_page_show = function (wrapper) {
	if (campus_transport.profile && campus_transport.profile.is_driver_only()) {
		frappe.set_route("driver-dashboard");
		return;
	}
	load_overview(wrapper.page);
};

function load_overview(page) {
	const $root = $(page.wrapper).find(".ct-overview-root");
	$root.html(`<div class="text-muted py-5 text-center">${__("Loading Transport Overview...")}</div>`);

	frappe.call({
		method: "campus_transport.api.dashboard.get_overview_metrics",
		callback(r) {
			if (!r.message) return;
			render_overview($root, r.message);
		},
	});
}

function status_badge_class(status) {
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
}

function get_role_shortcuts() {
	const is_admin = frappe.user.has_role("Transport Super Admin") || frappe.user.has_role("System Manager");
	const is_manager = is_admin || frappe.user.has_role("Transport Manager");
	const is_accounts = frappe.user.has_role("Accounts Staff");
	const is_maint = frappe.user.has_role("Maintenance Staff");

	const shortcuts = [
		{ label: __("Bus Details"), icon: "bus", route: ["List", "Vehicle"] },
		{ label: __("Drivers"), icon: "users", route: ["List", "Transport Driver Profile"] },
		{ label: __("Document Register"), icon: "file", route: ["List", "Transport Document"] },
		{ label: __("Complaints Inbox"), icon: "support", route: ["List", "Transport Complaint"] },
	];

	if (is_manager || is_maint) {
		shortcuts.push({ label: __("Maintenance Jobs"), icon: "tool", route: ["List", "Maintenance Job"] });
		shortcuts.push({ label: __("Daily Inspections"), icon: "check", route: ["List", "Daily Vehicle Inspection"] });
	}
	if (is_manager || is_accounts) {
		shortcuts.push({ label: __("Transport Expenses"), icon: "accounting", route: ["List", "Transport Expense"] });
	}
	if (is_admin) {
		shortcuts.push({ label: __("Users & Roles"), icon: "lock", route: ["List", "User"] });
	}
	shortcuts.push({ label: __("Routes & Trips (V2)"), icon: "milestone", route: ["routes-and-trips"] });
	return shortcuts;
}

function render_overview($root, data) {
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

	const shortcuts = get_role_shortcuts();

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
							<span class="indicator-pill ${status_badge_class(cmp.status)}">${frappe.utils.escape_html(cmp.status)}</span>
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
					<span class="indicator-pill ${status_badge_class(st)} ct-fleet-status">${frappe.utils.escape_html(st)}</span>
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
		<div class="ct-shortcuts mb-4">
			${shortcuts
				.map(
					(s, idx) => `
				<button class="btn btn-default btn-sm ct-shortcut-btn" data-idx="${idx}">
					${frappe.utils.icon(s.icon, "sm")} <span>${s.label}</span>
				</button>`
				)
				.join("")}
		</div>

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
					<div id="ct-chart-fleet-status"></div>
				</div>
			</div>
			<div class="col-md-6 mb-3">
				<div class="frappe-card p-3 h-100">
					<h6 class="mb-2">${__("Fleet by Fuel Type")}</h6>
					<div id="ct-chart-fuel-type"></div>
				</div>
			</div>
			<div class="col-md-6 mb-3">
				<div class="frappe-card p-3 h-100">
					<h6 class="mb-2">${__("Document Compliance Health")}</h6>
					<div id="ct-chart-compliance"></div>
				</div>
			</div>
			<div class="col-md-6 mb-3">
				<div class="frappe-card p-3 h-100">
					<h6 class="mb-2">${__("Driver Complaints by Status")}</h6>
					<div id="ct-chart-complaints"></div>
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

	render_dashboard_charts($root, data);

	$root.find(".ct-shortcut-btn").on("click", function () {
		const idx = $(this).data("idx");
		frappe.set_route(...shortcuts[idx].route);
	});
	$root.find(".ct-kpi-card").on("click", function () {
		const idx = $(this).data("idx");
		frappe.set_route(...number_cards[idx].route);
	});
	$root.find(".ct-alert-item").on("click", function () {
		frappe.set_route("Form", $(this).data("doctype"), $(this).data("name"));
	});
	$root.find(".ct-fleet-card").on("click", function () {
		frappe.set_route("Form", "Vehicle", $(this).data("vehicle"));
	});
}

function render_dashboard_charts($root, data) {
	if (typeof frappe.Chart === "undefined") return;

	const statusEntries = Object.entries(data.status_breakdown || {});
	new frappe.Chart($root.find("#ct-chart-fleet-status")[0], {
		data: {
			labels: statusEntries.map(([k]) => __(k)),
			datasets: [{ values: statusEntries.map(([, v]) => v) }],
		},
		type: "donut",
		height: 260,
		colors: ["#28a745", "#fd7e14", "#6c757d", "#495057", "#dc3545"],
	});

	const fuelEntries = Object.entries(data.fuel_breakdown || {});
	new frappe.Chart($root.find("#ct-chart-fuel-type")[0], {
		data: {
			labels: fuelEntries.map(([k]) => __(k)),
			datasets: [{ name: __("Vehicles"), values: fuelEntries.map(([, v]) => v) }],
		},
		type: "bar",
		height: 240,
		colors: ["#1b6ef3"],
		barOptions: { spaceRatio: 0.45 },
	});

	const comp = data.compliance_breakdown || {};
	new frappe.Chart($root.find("#ct-chart-compliance")[0], {
		data: {
			labels: [__("Valid"), __("Expiring <=30d"), __("Expired")],
			datasets: [{ values: [comp.Valid || 0, comp["Expiring Soon"] || 0, comp.Expired || 0] }],
		},
		type: "donut",
		height: 260,
		colors: ["#28a745", "#fd7e14", "#dc3545"],
	});

	const cmp = data.complaint_breakdown || {};
	new frappe.Chart($root.find("#ct-chart-complaints")[0], {
		data: {
			labels: [__("Open"), __("In Progress"), __("Resolved"), __("Closed")],
			datasets: [{ name: __("Complaints"), values: [cmp.Open || 0, cmp["In Progress"] || 0, cmp.Resolved || 0, cmp.Closed || 0] }],
		},
		type: "bar",
		height: 240,
		colors: ["#dc3545", "#1b6ef3", "#28a745", "#6c757d"],
		barOptions: { spaceRatio: 0.45 },
	});
}
