frappe.pages["routes-and-trips"].on_page_load = function (wrapper) {
	const page = frappe.ui.make_app_page({
		parent: wrapper,
		title: __("Routes & Trips"),
		single_column: true,
	});

	$(wrapper).find(".layout-main-section").html(`
		<div class="frappe-card p-5 text-center my-4 mx-auto" style="max-width: 560px;">
			<div style="font-size: 56px; font-weight: 700; color: var(--primary); line-height: 1.1;">404</div>
			<h4 class="mt-2 mb-2">${__("Routes & Trips — Coming in Version 2")}</h4>
			<p class="text-muted mb-4">
				${__("Route planning, stop schedules, live trip logging, and daily boarding/odometer tracking are scheduled for Version 2 of the College Transport Management ERP.")}
			</p>
			<div class="d-flex justify-content-center" style="gap: 10px;">
				<button class="btn btn-primary btn-sm ct-back-home">${__("Back to Dashboard")}</button>
			</div>
		</div>
	`);

	$(wrapper).find(".ct-back-home").on("click", () => {
		if (
			frappe.user.has_role("Driver") &&
			!frappe.user.has_role("Transport Manager") &&
			!frappe.user.has_role("Transport Super Admin") &&
			!frappe.user.has_role("System Manager")
		) {
			frappe.set_route("driver-dashboard");
		} else {
			frappe.set_route("transport-overview");
		}
	});
};
