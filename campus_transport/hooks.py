app_name = "campus_transport"
app_title = "Campus Transport"
app_publisher = "Campus Transport Team"
app_description = "College Transport Management ERP"
app_email = "transport@college.edu"
app_license = "mit"

# Apps
# ------------------

# required_apps = []

# Each item in the list will be shown as an app in the apps page
# add_to_apps_screen = [
# 	{
# 		"name": "campus_transport",
# 		"logo": "/assets/campus_transport/logo.png",
# 		"title": "Campus Transport",
# 		"route": "/campus_transport",
# 		"has_permission": "campus_transport.api.permission.has_app_permission"
# 	}
# ]

# Includes in <head>
# ------------------

# include js, css files in header of desk.html
app_include_css = "/assets/campus_transport/css/campus_transport.css?v=2"
app_include_js = "/assets/campus_transport/js/campus_transport.js?v=2"

# include js, css files in header of web template
# web_include_css = "/assets/campus_transport/css/campus_transport.css"
# web_include_js = "/assets/campus_transport/js/campus_transport.js"

# include custom scss in every website theme (without file extension ".scss")
# website_theme_scss = "campus_transport/public/scss/website"

# include js, css files in header of web form
# webform_include_js = {"doctype": "public/js/doctype.js"}
# webform_include_css = {"doctype": "public/css/doctype.css"}

# include js in page
# page_js = {"page" : "public/js/file.js"}

# include js in doctype views
doctype_js = {
	"Vehicle": "public/js/vehicle.js",
}
doctype_list_js = {
	"Vehicle": "public/js/vehicle_list.js",
	"Transport Driver Profile": "public/js/driver_list.js",
}
# doctype_tree_js = {"doctype" : "public/js/doctype_tree.js"}
# doctype_calendar_js = {"doctype" : "public/js/doctype_calendar.js"}

# Svg Icons
# ------------------
# include app icons in desk
# app_include_icons = "campus_transport/public/icons.svg"

# Home Pages
# ----------

# application home page (will override Website Settings)
# home_page = "login"

# website user home page (by Role)
# role_home_page = {
# 	"Role": "home_page"
# }

# Generators
# ----------

# automatically create page for each record of this doctype
# website_generators = ["Web Page"]

# Jinja
# ----------

# add methods and filters to jinja environment
# jinja = {
# 	"methods": "campus_transport.utils.jinja_methods",
# 	"filters": "campus_transport.utils.jinja_filters"
# }

# Installation
# ------------

# before_install = "campus_transport.install.before_install"
after_install = "campus_transport.setup.install.after_install"
after_migrate = "campus_transport.setup.install.after_install"

doc_events = {
	"Vehicle": {
		"validate": "campus_transport.utils.vehicle_hooks.validate_vehicle",
	},
}

permission_query_conditions = {
	"Transport Driver Profile": "campus_transport.utils.permissions.driver_profile_query",
	"Transport Complaint": "campus_transport.utils.permissions.complaint_query",
	"Vehicle": "campus_transport.utils.permissions.vehicle_query",
	"Transport Document": "campus_transport.utils.permissions.document_query",
}

has_permission = {
	"Transport Driver Profile": "campus_transport.utils.permissions.driver_profile_has_permission",
	"Transport Complaint": "campus_transport.utils.permissions.complaint_has_permission",
	"Vehicle": "campus_transport.utils.permissions.vehicle_has_permission",
	"Transport Document": "campus_transport.utils.permissions.document_has_permission",
}

scheduler_events = {
	"daily": [
		"campus_transport.tasks.daily.check_document_expiries",
	],
}

fixtures = [
	{"dt": "Role", "filters": [["name", "in", [
		"Transport Super Admin",
		"Transport Manager",
		"Accounts Staff",
		"Maintenance Staff",
		"Driver"
	]]]},
	{"dt": "Custom Field", "filters": [["dt", "=", "Vehicle"], ["fieldname", "like", "custom_%"]]},
	{"dt": "Property Setter", "filters": [["doc_type", "=", "Vehicle"]]},
]

# Uninstallation
# ------------

# before_uninstall = "campus_transport.uninstall.before_uninstall"
# after_uninstall = "campus_transport.uninstall.after_uninstall"

# Integration Setup
# ------------------
# To set up dependencies/integrations with other apps
# Name of the app being installed is passed as an argument

# before_app_install = "campus_transport.utils.before_app_install"
# after_app_install = "campus_transport.utils.after_app_install"

# Integration Cleanup
# -------------------
# To clean up dependencies/integrations with other apps
# Name of the app being uninstalled is passed as an argument

# before_app_uninstall = "campus_transport.utils.before_app_uninstall"
# after_app_uninstall = "campus_transport.utils.after_app_uninstall"

# Build
# ------------------
# To hook into the build process

# after_build = "campus_transport.build.after_build"

# To hook into the build process of other apps
# The list of apps being built is passed as an argument

# after_app_build = "campus_transport.build.after_app_build"

# Desk Notifications
# ------------------
# See frappe.core.notifications.get_notification_config

# notification_config = "campus_transport.notifications.get_notification_config"

# Awesome Bar
# -----------
# Extra search results: list of dicts with label, description, route, index.
# route: ["List", "ToDo"], "/desk/docs/some/page", or "https://example.com"
# awesomebar_search = ["campus_transport.search.awesomebar_results"]

# Permissions
# -----------
# Permissions evaluated in scripted ways

# permission_query_conditions = {
# 	"Event": "frappe.desk.doctype.event.event.get_permission_query_conditions",
# }
#
# has_permission = {
# 	"Event": "frappe.desk.doctype.event.event.has_permission",
# }

# DocType Class
# ---------------
# Override standard doctype classes

# override_doctype_class = {
# 	"ToDo": "custom_app.overrides.CustomToDo"
# }

# Document Events
# ---------------
# Hook on document methods and events

# doc_events = {
# 	"*": {
# 		"on_update": "method",
# 		"on_cancel": "method",
# 		"on_trash": "method"
# 	}
# }

# Scheduled Tasks
# ---------------

# scheduler_events = {
# 	"all": [
# 		"campus_transport.tasks.all"
# 	],
# 	"daily": [
# 		"campus_transport.tasks.daily"
# 	],
# 	"hourly": [
# 		"campus_transport.tasks.hourly"
# 	],
# 	"weekly": [
# 		"campus_transport.tasks.weekly"
# 	],
# 	"monthly": [
# 		"campus_transport.tasks.monthly"
# 	],
# }

# Testing
# -------

# before_tests = "campus_transport.install.before_tests"

# Overriding Methods
# ------------------------------
#
# override_whitelisted_methods = {
# 	"frappe.desk.doctype.event.event.get_events": "campus_transport.event.get_events"
# }
#
# each overriding function accepts a `data` argument;
# generated from the base implementation of the doctype dashboard,
# along with any modifications made in other Frappe apps
# override_doctype_dashboards = {
# 	"Task": "campus_transport.task.get_dashboard_data"
# }

# exempt linked doctypes from being automatically cancelled
#
# auto_cancel_exempted_doctypes = ["Auto Repeat"]

# Ignore links to specified DocTypes when deleting documents
# -----------------------------------------------------------

# ignore_links_on_delete = ["Communication", "ToDo"]

# Request Events
# ----------------
# before_request = ["campus_transport.utils.before_request"]
# after_request = ["campus_transport.utils.after_request"]

# Job Events
# ----------
# before_job = ["campus_transport.utils.before_job"]
# after_job = ["campus_transport.utils.after_job"]

# User Data Protection
# --------------------

# user_data_fields = [
# 	{
# 		"doctype": "{doctype_1}",
# 		"filter_by": "{filter_by}",
# 		"redact_fields": ["{field_1}", "{field_2}"],
# 		"partial": 1,
# 	},
# 	{
# 		"doctype": "{doctype_2}",
# 		"filter_by": "{filter_by}",
# 		"partial": 1,
# 	},
# 	{
# 		"doctype": "{doctype_3}",
# 		"strict": False,
# 	},
# 	{
# 		"doctype": "{doctype_4}"
# 	}
# ]

# Authentication and authorization
# --------------------------------

# auth_hooks = [
# 	"campus_transport.auth.validate"
# ]

# Automatically update python controller files with type annotations for this app.
# export_python_type_annotations = True

# default_log_clearing_doctypes = {
# 	"Logging DocType Name": 30  # days to retain logs
# }

# Translation
# ------------
# List of apps whose translatable strings should be excluded from this app's translations.
# ignore_translatable_strings_from = []

