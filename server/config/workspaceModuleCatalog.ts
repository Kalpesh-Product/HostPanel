// @ts-nocheck

const PLAN_ORDER = ["basic", "professional", "custom"];

const MODULE_GROUPS = [
  {
    sectionId: "common-modules",
    sectionLabel: "Common Modules",
    items: [
      { id: "dashboard", label: "Dashboard", route: "/dashboard", implemented: true },
      { id: "customer-support", label: "Customer Support", route: "/company-settings/customer-support", implemented: true },
      { id: "attendance", label: "Attendance", implemented: false },
      { id: "tasks", label: "Tasks", route: "/extra-common-modules/tasks", implemented: true },
      { id: "tickets", label: "Tickets", route: "/tickets", implemented: true },
      { id: "leave-requests", label: "Leave Requests", implemented: false },
      // Co-working does NOT get this — it has its own Co-working Management
      // module instead; this generic hourly-booking common module is
      // meeting-rooms vertical only.
      { id: "meeting-room-system", label: "Meeting Room Booking", route: "/meetings/meeting-rooms", implemented: true, verticals: ["meeting-rooms"] },
      { id: "printouts", label: "Printouts", route: "/common-modules/printouts", implemented: true },
      { id: "calendar", label: "Calendar", route: "/calendar", implemented: true },
      { id: "cafe-orders", label: "Cafe Orders", route: "/common-modules/cafe-orders", implemented: true, verticals: ["cafe"] },
      { id: "hostel-booking", label: "Hostel Booking", route: "/common-modules/hostel-booking", implemented: true, verticals: ["hostel"] },
      { id: "room-booking", label: "Co-living Room Booking", route: "/common-modules/room-booking", implemented: true, verticals: ["co-living"] },
    ],
  },
  {
    sectionId: "extra-common-modules",
    sectionLabel: "Extra Common Modules",
    items: [
      { id: "assets", label: "Assets", route: "/extra-common-modules/assets", implemented: true },
      { id: "inventory", label: "Inventory", implemented: false },
      { id: "finance-management", label: "Finance Management", implemented: false },
      { id: "team-management", label: "Team Management", route: "/extra-common-modules/team-management", implemented: true },
      { id: "reports", label: "Reports", implemented: false },
    ],
  },
  {
    sectionId: "add-ons",
    sectionLabel: "Add-ons",
    items: [
      { id: "dashboard", label: "Dashboard", route: "/dashboard", implemented: true },
      { id: "customer-support", label: "Customer Support", route: "/company-settings/customer-support", implemented: true },
      { id: "attendance", label: "Attendance", implemented: false },
      { id: "tasks", label: "Tasks", route: "/extra-common-modules/tasks", implemented: true },
      { id: "tickets", label: "Tickets", route: "/tickets", implemented: true },
      { id: "leave-requests", label: "Leave Requests", implemented: false },
      { id: "meeting-room-system", label: "Meeting Room Booking", route: "/meetings/meeting-rooms", implemented: true },
      { id: "calendar", label: "Calendar", route: "/calendar", implemented: true },
      { id: "assets", label: "Assets", route: "/extra-common-modules/assets", implemented: true },
      { id: "inventory", label: "Inventory", implemented: false },
      { id: "finance-management", label: "Finance Management", implemented: false },
      { id: "reports", label: "Reports", implemented: false },
      // { id: "visitor-management", label: "Visitor Management", route: "/visitors/visitor-management", implemented: true },
      { id: "website-builder", label: "Website Builder", route: "/company-settings/website-builder", implemented: true },
      { id: "wono-nomad", label: "Wono Nomads", route: "/company-settings/wono-nomad", implemented: true },
      { id: "website-leads", label: "All Leads", route: "/company-settings/all-leads", implemented: true },
      { id: "website-review", label: "Website Review", route: "/company-settings/website-builder/dynamic/reviews", implemented: true },
      { id: "organization-management", label: "Organization Management", route: "/company-settings/organization-management", implemented: true },
      { id: "access-grants", label: "Access Grants", route: "/company-settings/access-grants", implemented: true },
      { id: "workspace-settings", label: "Unit Settings", route: "/company-settings/workspace-settings", implemented: true },
      { id: "workspace-management", label: "Unit Management", route: "/company-settings/workspace-management", implemented: true },
      { id: "analytics", label: "Analytics", implemented: false },
      { id: "employee-management", label: "Company Management", route: "/department-accesses/hr-department/company-management", implemented: true },
      { id: "hr-documents", label: "Documents", route: "/department-accesses/hr-department/documents", implemented: true },
      { id: "recruitment", label: "Recruitment", route: "/department-accesses/hr-department/recruitment", implemented: true },
      { id: "leave-request-processing", label: "Leave Request Processing", implemented: false },
      { id: "attendance-review", label: "Attendance Review", implemented: false },
      { id: "payroll-management", label: "Payroll Management", implemented: false },
      { id: "exit-management", label: "Resignation Management", implemented: true },
      { id: "tenant-companies-admin", label: "Tenant Companies", implemented: false },
      { id: "bookings", label: "Bookings", implemented: false },
      { id: "visitors-management", label: "Visitors Management", route: "/visitors/dashboard", implemented: true },
      { id: "resource-management", label: "Resource Management", route: "/department-accesses/administration-department/resource-management", implemented: true },
      { id: "house-keeping", label: "House Keeping", implemented: false },
      { id: "leads-management", label: "Leads Management", route: "/sales-crm/leads-management", implemented: true },
      { id: "tenant-companies-sales", label: "Tenant Companies", route: "/sales-crm/tenant-companies", implemented: true },
      { id: "virtual-office-sales", label: "Virtual Offices", route: "/sales-crm/virtual-offices", implemented: true },
      { id: "resource-pricing", label: "Resource & Pricing", route: "/sales-crm/resource-pricing", implemented: true },
      { id: "sales-architecture", label: "Sales Architecture", route: "/sales-crm/sales-architecture", implemented: true },
      { id: "finance-budget", label: "Expenses & Budget", implemented: false },
      { id: "billing-payments", label: "Billing & Payments", implemented: false },
      { id: "accounting", label: "Accounting", implemented: false },
      // Custom-plan-only finance add-ons — each rides on an existing finance
      // grant once enabled (see FINANCE_CHILD_MODULE_IDS in
      // client/src/components/Sidebar.tsx and dashboardUtils.ts) but is
      // listed here as its own add-on so it is selectable on its own in the
      // Custom plan / Upgrade-to-Customize picker and Master Panel's
      // per-host module toggle.
      { id: "landlord-payables", label: "Landlord Payables", route: "/department-accesses/finance-department/landlord-payables", implemented: true },
      { id: "statutory-payments", label: "Statutory Payments", route: "/department-accesses/finance-department/statutory-payments", implemented: true },
      { id: "cashflow", label: "Cashflow & Calendar", route: "/department-accesses/finance-department/cashflow", implemented: true },
      { id: "vendors", label: "Vendors & Payables", route: "/department-accesses/finance-department/vendors", implemented: true },
      { id: "client-invoices", label: "Client Invoices", route: "/department-accesses/finance-department/client-invoices", implemented: true },
      { id: "insights", label: "Finance Insights", route: "/department-accesses/finance-department/insights", implemented: true },
      { id: "maintenance-repair-logs", label: "Maintenance Repair Logs", implemented: false },
      { id: "amc-maintenance-scheduler", label: "AMC Maintenance Scheduler", implemented: false },
      { id: "tech-website-builder", label: "Website Builder", route: "/company-settings/website-builder", implemented: true },
      { id: "it-repair-logs", label: "IT Repair Logs", implemented: false },
    ],
  },
  {
    sectionId: "key-apps",
    sectionLabel: "Key Apps",
    items: [
      { id: "website-builder", label: "Website Builder", route: "/company-settings/website-builder", implemented: true },
      { id: "wono-nomad", label: "Nomad Listings", route: "/company-settings/wono-nomad", implemented: true },
      { id: "website-leads", label: "All Leads", route: "/company-settings/all-leads", implemented: true },
      { id: "visitor-management", label: "Visitor Management", route: "/visitors/dashboard", implemented: true },
    ],
  },
  {
    sectionId: "founder-core-modules",
    sectionLabel: "Core Modules",
    items: [
      { id: "organization-management", label: "Organization Management", route: "/company-settings/organization-management", implemented: true },
      { id: "access-grants", label: "Access Grants", route: "/company-settings/access-grants", implemented: true },
      { id: "workspace-settings", label: "Unit Settings", route: "/company-settings/workspace-settings", implemented: true },
      { id: "workspace-management", label: "Unit Management", route: "/company-settings/workspace-management", implemented: true },
      { id: "analytics", label: "Analytics", route: "/company-settings/analytics", implemented: true },
    ],
  },
  {
    sectionId: "department-accesses",
    sectionLabel: "Department Accesses",
    items: [
      {
        id: "hr-department",
        label: "HR Department",
        isGroup: true,
        tabs: [
          { id: "employee-management", label: "Company Management", route: "/department-accesses/hr-department/company-management", implemented: true },
          { id: "hr-documents", label: "Documents", route: "/department-accesses/hr-department/documents", implemented: true },
          { id: "recruitment", label: "Recruitment", route: "/department-accesses/hr-department/recruitment", implemented: true },
          { id: "leave-request-processing", label: "Leave Request Processing", implemented: false },
          { id: "attendance-review", label: "Attendance Review", implemented: false },
          { id: "payroll-management", label: "Payroll Management", implemented: false },
          { id: "exit-management", label: "Resignation Management", implemented: true },
        ],
      },
      {
        id: "administration-department",
        label: "Administration Department",
        isGroup: true,
        tabs: [
          // Tenant Companies is part of the Professional+ co-working setup.
          { id: "tenant-companies-admin", label: "Tenant Companies", implemented: false, verticals: ["co-working"] },
          // Bookings only makes sense once a workspace has more than one
          // vertical selected — a single-vertical workspace already manages
          // its bookings from within that vertical's own management page.
          { id: "bookings", label: "Bookings", implemented: false, requiresMultipleVerticals: true },
          { id: "visitors-management", label: "Visitors Management", route: "/visitors/dashboard", implemented: true },
          { id: "resource-management", label: "Resource Management", route: "/department-accesses/administration-department/resource-management", implemented: true, verticals: ["hostel", "co-living", "co-working"] },
          { id: "house-keeping", label: "House Keeping", implemented: false },
          { id: "printout-management", label: "Printout Management", route: "/department-accesses/administration-department/printouts", implemented: true },

        ],
      },
      {
        id: "sales-department",
        label: "Sales Department",
        isGroup: true,
        tabs: [
          // Tenant Companies is deliberately not here — reached from each
          // vertical management page's own Tenant Companies card instead.
          // Order: Leads Management, then whichever vertical management
          // module(s) this workspace has, then Resource & Pricing (common to
          // every vertical), then Virtual Offices (co-working only), then
          // Sales Architecture last.
          { id: "leads-management", label: "Leads Management", route: "/sales-crm/leads-management", implemented: true },
          { id: "cafe-management", label: "Cafe Management", route: "/key-apps/cafe-management", implemented: true, verticals: ["cafe"] },
          { id: "hostel-management", label: "Hostel Management", route: "/key-apps/hostel-management", implemented: true, verticals: ["hostel"] },
          { id: "co-living-management", label: "Co-living Management", route: "/key-apps/co-living-management", implemented: true, verticals: ["co-living"] },
          { id: "co-working-management", label: "Co-working Management", route: "/key-apps/co-working-management", implemented: true, verticals: ["co-working"] },
          { id: "meeting-room-management", label: "Meeting Room Management", route: "/key-apps/meeting-room-management", implemented: true, verticals: ["meeting-rooms"] },
          // Resource & Pricing remains the cross-vertical Sales view and is
          // only needed once a workspace spans more than one vertical.
          { id: "resource-pricing", label: "Resource & Pricing", route: "/sales-crm/resource-pricing", implemented: true, requiresMultipleVerticals: true },
          { id: "virtual-office-sales", label: "Virtual Offices", route: "/sales-crm/virtual-offices", implemented: true, verticals: ["co-working"] },
          { id: "sales-architecture", label: "Sales Architecture", route: "/sales-crm/sales-architecture", implemented: true, requiresMultipleVerticals: true },
        ],
      },
      {
        id: "finance-department",
        label: "Finance Department",
        isGroup: true,
        tabs: [
          { id: "finance-budget", label: "Expenses & Budget", implemented: false },
          { id: "billing-payments", label: "Billing & Payments", implemented: false },
          { id: "accounting", label: "Accounting", implemented: false },
          // Rent payable to property owners. It rides on the Billing & Payments
          // grant instead of being a separate module (see FINANCE_CHILD_MODULE_IDS
          // in client/src/components/Sidebar.tsx), so enabling finance once does
          // not require a second toggle from master panel.
          { id: "landlord-payables", label: "Landlord Payables", route: "/department-accesses/finance-department/landlord-payables", implemented: true },
          // Statutory filings, cashflow/calendar and the vendor master.
          // Each rides on an existing finance grant (see resolveIsUnlocked and
          // FINANCE_CHILD_MODULE_IDS in client/src/components/Sidebar.tsx) so no
          // workspace needs a second module toggle from Master Panel.
          {
            id: "statutory-payments",
            label: "Statutory Payments",
            route: "/department-accesses/finance-department/statutory-payments",
            implemented: true,
          },
          {
            id: "cashflow",
            label: "Cashflow & Calendar",
            route: "/department-accesses/finance-department/cashflow",
            implemented: true,
          },
          {
            id: "vendors",
            label: "Vendors & Payables",
            route: "/department-accesses/finance-department/vendors",
            implemented: true,
          },
          {
            id: "client-invoices",
            label: "Client Invoices",
            route: "/department-accesses/finance-department/client-invoices",
            implemented: true,
          },
          {
            id: "insights",
            label: "Finance Insights",
            route: "/department-accesses/finance-department/insights",
            implemented: true,
          },
        ],
      },
      {
        id: "maintenance-department",
        label: "Maintenance Department",
        isGroup: true,
        tabs: [
          { id: "maintenance-repair-logs", label: "Maintenance Repair Logs", implemented: false },
          { id: "amc-maintenance-scheduler", label: "AMC Maintenance Scheduler", implemented: false },
        ],
      },
      {
        id: "tech-department",
        label: "Tech Department",
        isGroup: true,
        tabs: [
          { id: "tech-website-builder", label: "Website Builder", route: "/company-settings/website-builder", implemented: true },
          { id: "website-leads", label: "Website Leads", route: "/company-settings/website-builder/leads", implemented: true },
          { id: "website-review", label: "Website Review", route: "/company-settings/website-builder/dynamic/reviews", implemented: true },
        ],
      },
      {
        id: "it-department",
        label: "IT Department",
        isGroup: true,
        tabs: [
          { id: "it-repair-logs", label: "IT Repair Logs", implemented: false },
        ],
      },
    ],
  },
];

// Flat id -> label lookup across every module/tab in MODULE_GROUPS, used to
// resolve display labels for a custom department's moduleIds (which are just
// plain string ids referencing this same catalog).
export const MODULE_LABEL_BY_ID = {};
// Same walk, but the section each id's own top-level item belongs to — used
// by the Plan & Billing tab to group the "included modules" table.
export const MODULE_SECTION_BY_ID = {};
for (const section of MODULE_GROUPS) {
  for (const item of section.items || []) {
    if (Array.isArray(item.tabs) && item.tabs.length) {
      for (const tab of item.tabs) {
        if (tab?.id) {
          const shouldKeepExisting =
            (section.sectionId === "add-ons" && MODULE_SECTION_BY_ID[tab.id]) ||
            MODULE_SECTION_BY_ID[tab.id] === "Key Apps";
          if (!shouldKeepExisting) {
            MODULE_LABEL_BY_ID[tab.id] = tab.label || tab.id;
            MODULE_SECTION_BY_ID[tab.id] = item.label || section.sectionLabel;
          }
        }
      }
    } else if (item?.id) {
      const shouldKeepExisting =
        (section.sectionId === "add-ons" && MODULE_SECTION_BY_ID[item.id]) ||
        MODULE_SECTION_BY_ID[item.id] === "Key Apps";
      if (!shouldKeepExisting) {
        MODULE_LABEL_BY_ID[item.id] = item.label || item.id;
        MODULE_SECTION_BY_ID[item.id] = section.sectionLabel;
      }
    }
  }
}

export const COMMON_MODULE_IDS = [
  "dashboard",
  "customer-support",
  "attendance",
  "tasks",
  "tickets",
  "leave-requests",
  "meeting-room-system",
  "printouts",
  "calendar",
];

export const EXTRA_COMMON_MODULE_IDS = [
  "assets",
  "inventory",
  "finance-management",
  "reports",
];

export const KEY_APPS_IDS = [
  "website-builder",
  "wono-nomad",
  "website-leads",
  "visitor-management",
]

// Maps a Department document's `name` (as seeded by DEFAULT_DEPARTMENTS in
// organizationControllers.ts) to its corresponding "Department Accesses"
// group in the sidebar, so a department's default moduleIds always match
// exactly what the sidebar groups under that department's name — single
// source of truth, no duplicated id lists to drift out of sync.
const DEPARTMENT_NAME_TO_GROUP_ID: Record<string, string> = {
  hr: "hr-department",
  administration: "administration-department",
  sales: "sales-department",
  "Sales": "sales-department",
  finance: "finance-department",
  maintenance: "maintenance-department",
  technology: "tech-department",
  it: "it-department",
};

export const getDefaultDepartmentModuleIds = (departmentName = ""): string[] => {
  const key = String(departmentName || "").trim().toLowerCase();
  const groupId = DEPARTMENT_NAME_TO_GROUP_ID[key];
  if (!groupId) return [];

  const deptSection = MODULE_GROUPS.find((section) => section.sectionId === "department-accesses");
  const group = (deptSection?.items || []).find((item) => item.id === groupId);
  return Array.isArray(group?.tabs) ? group.tabs.map((tab) => String(tab?.id || "")).filter(Boolean) : [];
};

export const getAllModuleIds = (): string[] => {
  const ids = new Set<string>();
  for (const section of MODULE_GROUPS) {
    for (const item of section.items) {
      if (Array.isArray(item.tabs) && item.tabs.length) {
        for (const tab of item.tabs) ids.add(tab.id);
      } else {
        ids.add(item.id);
      }
    }
  }
  // Organization Management sub-permission ids (org_tab_users,
  // org_users_invite_member, etc.) only exist as flat entries in
  // BASIC_DEFAULT_IDS/PROFESSIONAL_DEFAULT_IDS, never as MODULE_GROUPS tree
  // nodes, so the walk above misses them. Without this, owner/super_admin
  // (whose "full access" is computed from this function) never actually get
  // org_users_invite_member in their granted list, so the Organization
  // Management "Add User" button shows disabled for them on the frontend.
  BASIC_DEFAULT_IDS.forEach((id) => ids.add(id));
  PROFESSIONAL_DEFAULT_IDS.forEach((id) => ids.add(id));
  return Array.from(ids);
};

const normalizePlan = (value = "") => {
  const plan = String(value || "").trim().toLowerCase();
  if (PLAN_ORDER.includes(plan)) return plan;
  return "basic";
};

// These two sets are hand-synced against the plan/module tracking sheet
// ("INC PLAN" column: All / Professional / Custom). "All" -> in Basic (and
// therefore every higher tier too, since Professional/Custom build on top
// of Basic). "Professional" -> added on top of Basic's set here, not in
// Basic. "Custom" -> deliberately NOT in either set below — those modules
// are only ever added per-customer on top of whichever plan they're on
// (staff enables them individually via master panel's workspace module
// toggle), they are never part of a plan's own default list.
const BASIC_DEFAULT_IDS = new Set([
  "dashboard",
  "customer-support",
  "visitor-management",
  // NOT "visitors-management" (plural) — that's the same
  // /visitors/visitor-management page duplicated as a tab id under the
  // Administration Department group (see MODULE_GROUPS above). Administration
  // Department (including this tab) is a Professional+ default, not a Basic
  // one — see PROFESSIONAL_DEFAULT_IDS below. "visitor-management" (singular,
  // Key Apps' own entry) already covers the real feature at every tier.
  "visitors_manage_internal_visitors",
  // Visitor Management start page (VisitorManagement.tsx) grants: Standard
  // visitor logging only, matching Basic = "Standard" visitor access.
  "visitors_tab_daily",
  "visitors_tab_history",
  "visitors_mode_standard",
  "visitors_standard_type_standard",
  "wono-nomad",
  "website-builder",
  "website-leads",
  "website-review",
  "organization-management",
  "org_tab_users",
  "org_users_invite_member",
  "org_users_change_role",
  "org_users_toggle_access",
  "access-grants",
  // Analytics is a read-only rollup of whatever modules the workspace already
  // has enabled, so it ships with Basic and inherits upward to every tier.
  "analytics",
]);

const PROFESSIONAL_DEFAULT_IDS = new Set([
  ...Array.from(BASIC_DEFAULT_IDS),
  // Basic has no department access — the Tech Department's Website Builder and
  // the Organization Management Departments tab (with its actions) are
  // Professional+.
  "tech-website-builder",
  "org_tab_departments",
  "org_departments_create",
  "org_departments_edit",
  "org_departments_assign_manager",
  "org_departments_assign_acting_manager",
  "org_departments_remove_acting_manager",
  "visitors_manage_external_clients",
  // Complete Visitor Management access: the rest of the start-page tabs and
  // New Frontdesk Action modes/subtabs, on top of Basic's Standard-only set.
  "visitors_tab_bookings",
  "visitors_tab_clients",
  "visitors_mode_workspace_tour",
  "visitors_mode_walkin_booking",
  "visitors_mode_verify_booking",
  "visitors_standard_type_department",
  "visitors_standard_type_tenant",
  "tickets",
  // NOT "meeting-room-system" — that's granted per-vertical now (see
  // getVerticalModuleIds), not a flat Professional default, so it stops
  // showing for verticals that don't use it.
  "printouts",
  // "printout-management" (the Administration Department admin console) is
  // a separate id from "printouts" (the common self-service module) so
  // master panel can toggle them independently — both default on at
  // Professional though, since Administration needs it to process requests.
  "printout-management",
  "calendar",
  "workspace-settings",
  "workspace-management",
  // Administration Department is granted by default at Professional (on top
  // of "printout-management" above, which already defaulted on here).
  // NOT "tenant-companies-admin" — granted only for the co-working vertical.
  // NOT "resource-management" — granted only for hostel, co-living, or
  // co-working verticals.
  // NOT "bookings" — requires more than one vertical selected (see
  // requiresMultipleVerticals on its catalog entry).
  "visitors-management",
  "house-keeping",
  "leads-management",
  "tenant-companies-sales",
  // NOT "virtual-office-sales" — co-working vertical only now (see
  // getVerticalModuleIds).
  // NOT "resource-pricing" / "sales-architecture" — both require more than
  // one vertical (see requiresMultipleVerticals on their catalog entries).
]);

const VERTICAL_KEY_BY_BUSINESS_TYPE = {
  "co-working": "co-working",
  "co-living": "co-living",
  hostels: "hostel",
  hostel: "hostel",
  workation: "workation",
  "meeting rooms": "meeting-rooms",
  cafe: "cafe",
};

export const getWorkspaceVerticalKeys = (businessTypes = []) => {
  const keys = new Set();
  for (const businessType of Array.isArray(businessTypes) ? businessTypes : []) {
    const key = VERTICAL_KEY_BY_BUSINESS_TYPE[String(businessType || "").trim().toLowerCase()];
    if (key) keys.add(key);
  }
  return Array.from(keys);
};

// A module can be gated by specific named verticals ("verticals": [...]),
// by needing more than one vertical selected at all ("requiresMultipleVerticals"),
// or both. Either condition that's present on the item must be satisfied.
const isVisibleForVerticals = (item, verticalKeys = []) => {
  if (item?.requiresMultipleVerticals && verticalKeys.length <= 1) return false;
  if (Array.isArray(item?.verticals) && !item.verticals.some((key) => verticalKeys.includes(key))) return false;
  return true;
};

export const getVerticalModuleIds = (verticalKeys = []) => {
  const ids = new Set();
  for (const section of MODULE_GROUPS) {
    for (const module of collectLeafModules(section.items || [])) {
      const isGated = Array.isArray(module.verticals) || Boolean(module.requiresMultipleVerticals);
      if (isGated && isVisibleForVerticals(module, verticalKeys)) {
        ids.add(module.id);
      }
    }
  }
  return Array.from(ids);
};

const canPlanAccess = (plan = "basic", moduleId = "") => {
  const normalizedPlan = normalizePlan(plan);
  if (normalizedPlan === "custom") return PROFESSIONAL_DEFAULT_IDS.has(moduleId);
  if (normalizedPlan === "professional") return PROFESSIONAL_DEFAULT_IDS.has(moduleId);
  if (normalizedPlan === "basic") return BASIC_DEFAULT_IDS.has(moduleId);
  return false;
};

const resolveIsUnlocked = ({
  selectedPlan,
  workspaceEnabledIds,
  moduleId,
}) => {
  if (workspaceEnabledIds.has(moduleId)) return true;
  if (moduleId === "landlord-payables" && workspaceEnabledIds.has("billing-payments")) return true;
  if (moduleId === "statutory-payments" && workspaceEnabledIds.has("billing-payments")) return true;
  if (moduleId === "cashflow" && workspaceEnabledIds.has("accounting")) return true;
  if (moduleId === "vendors" && workspaceEnabledIds.has("finance-budget")) return true;
  if (moduleId === "client-invoices" && workspaceEnabledIds.has("billing-payments")) return true;
  if (moduleId === "insights" && workspaceEnabledIds.has("accounting")) return true;
  return canPlanAccess(selectedPlan, moduleId);
};

export const buildWorkspaceModuleCatalog = ({
  selectedPlan = "basic",
  enabledModuleIds = [],
  customDepartments = [],
  verticalKeys = [],
} = {}) => {
  const normalizedPlan = normalizePlan(selectedPlan);
  const workspaceEnabledIds = new Set(
    Array.isArray(enabledModuleIds)
      ? enabledModuleIds.map((item) => String(item || "").trim()).filter(Boolean)
      : [],
  );
  const effectiveWorkspaceEnabledIds = new Set([
    ...workspaceEnabledIds,
    ...(workspaceEnabledIds.has("billing-payments") ? ["landlord-payables"] : []),
    ...(workspaceEnabledIds.has("billing-payments") ? ["statutory-payments"] : []),
    ...(workspaceEnabledIds.has("accounting") ? ["cashflow"] : []),
    ...(workspaceEnabledIds.has("finance-budget") ? ["vendors"] : []),
    ...(workspaceEnabledIds.has("billing-payments") ? ["client-invoices"] : []),
    ...(workspaceEnabledIds.has("accounting") ? ["insights"] : []),
    ...(normalizedPlan === "basic" ? [] : getVerticalModuleIds(verticalKeys)),
  ]);

  // Custom (non-default) departments get their own dynamic group in
  // "Department Accesses", named after the actual department, instead of
  // silently disappearing into the generic tab list. Default/seeded
  // department names already have a static group above (see
  // DEPARTMENT_NAME_TO_GROUP_ID) so they're excluded here to avoid a
  // duplicate group.
  const customDepartmentItems = (Array.isArray(customDepartments) ? customDepartments : [])
    .filter((department) => {
      const key = String(department?.name || "").trim().toLowerCase();
      return Boolean(key) && !DEPARTMENT_NAME_TO_GROUP_ID[key];
    })
    .map((department) => {
      const moduleIds = Array.isArray(department?.moduleIds) ? department.moduleIds : [];
      return {
        id: `custom-department-${String(department?.id || department?.name || "").trim()}`,
        label: String(department?.name || "").trim(),
        isGroup: true,
        isCustomDepartment: true,
        tabs: moduleIds.map((moduleId) => ({
          id: moduleId,
          label: MODULE_LABEL_BY_ID[moduleId] || moduleId,
          implemented: true,
          accessibleByPlan: canPlanAccess(normalizedPlan, moduleId),
          unlockedInWorkspace: resolveIsUnlocked({
            selectedPlan: normalizedPlan,
            workspaceEnabledIds: effectiveWorkspaceEnabledIds,
            moduleId,
          }),
        })),
      };
    });

  const isShown = (node) =>
    isVisibleForVerticals(node, verticalKeys) || effectiveWorkspaceEnabledIds.has(node.id);

  const sections = MODULE_GROUPS.map((section) => {
    const items = (section.items || []).filter(isShown).map((item) => {
      if (Array.isArray(item.tabs) && item.tabs.length) {
        return {
          ...item,
          tabs: item.tabs.filter(isShown).map((tab) => ({
            ...tab,
            accessibleByPlan: canPlanAccess(normalizedPlan, tab.id),
            unlockedInWorkspace: resolveIsUnlocked({
              selectedPlan: normalizedPlan,
              workspaceEnabledIds: effectiveWorkspaceEnabledIds,
              moduleId: tab.id,
            }),
          })),
        };
      }

      return {
        ...item,
        accessibleByPlan: canPlanAccess(normalizedPlan, item.id),
        unlockedInWorkspace: resolveIsUnlocked({
          selectedPlan: normalizedPlan,
          workspaceEnabledIds: effectiveWorkspaceEnabledIds,
          moduleId: item.id,
        }),
      };
    });

    if (section.sectionId === "department-accesses" && customDepartmentItems.length > 0) {
      return { ...section, items: [...items, ...customDepartmentItems] };
    }

    return { ...section, items };
  });

  return {
    selectedPlan: normalizedPlan,
    sections,
  };
};

const collectLeafModules = (items = []) => {
  const result = [];
  for (const item of items) {
    if (Array.isArray(item.tabs) && item.tabs.length) {
      for (const tab of item.tabs) {
        result.push(tab);
      }
      continue;
    }
    result.push(item);
  }
  return result;
};

export const getDefaultEnabledModuleIdsForPlan = (selectedPlan = "basic") => {
  const normalizedPlan = normalizePlan(selectedPlan);
  const ids = new Set();
  for (const section of MODULE_GROUPS) {
    const leafModules = collectLeafModules(section.items || []);
    for (const module of leafModules) {
      if (canPlanAccess(normalizedPlan, module.id)) {
        ids.add(module.id);
      }
    }
  }
  // BASIC_DEFAULT_IDS / PROFESSIONAL_DEFAULT_IDS include some ids (the
  // Organization Management sub-permissions: org_tab_users,
  // org_tab_departments, org_users_invite_member, etc.) that have no
  // corresponding node anywhere in MODULE_GROUPS — they only ever exist as
  // flat entries in those id sets and in Sidebar.tsx's role-permission
  // checks. The tree-walk above can never discover them, so a plan's
  // defaults would silently omit them at workspace creation. Union them in
  // directly so a plan's promised defaults are actually complete.
  const allKnownIds = new Set([...BASIC_DEFAULT_IDS, ...PROFESSIONAL_DEFAULT_IDS]);
  allKnownIds.forEach((id) => {
    if (canPlanAccess(normalizedPlan, id)) ids.add(id);
  });
  return Array.from(ids);
};

export const buildWorkspaceModulesStructure = ({
  selectedPlan = "basic",
  enabledModuleIds = [],
} = {}) => {
  const normalizedPlan = normalizePlan(selectedPlan);
  const enabledSet = new Set(
    Array.isArray(enabledModuleIds)
      ? enabledModuleIds.map((item) => String(item || "").trim()).filter(Boolean)
      : [],
  );

  return MODULE_GROUPS.map((section) => {
    const leafModules = collectLeafModules(section.items || []);
    return {
      category: section.sectionLabel,
      items: leafModules.map((module) => {
        const defaultAllowed = canPlanAccess(normalizedPlan, module.id);
        const active = defaultAllowed || enabledSet.has(module.id);
        return {
          id: module.id,
          name: module.label,
          active,
        };
      }),
    };
  });
};

export const getEffectiveEnabledModuleIds = ({
  selectedPlan = "basic",
  existingEnabledModuleIds = [],
  verticalKeys = [],
} = {}) => {
  const normalizedPlan = normalizePlan(selectedPlan);
  const defaultIds = getDefaultEnabledModuleIdsForPlan(normalizedPlan);
  const existingIds = Array.isArray(existingEnabledModuleIds)
    ? existingEnabledModuleIds.map((item) => String(item || "").trim()).filter(Boolean)
    : [];
  const verticalIds = getVerticalModuleIds(verticalKeys);

  // Vertical modules (Cafe Management, Cafe Orders, etc.) are a Professional+
  // perk — a Basic workspace only gets a fresh grant here if it's Professional
  // or Custom. A Basic workspace that already had one enabled (granted before
  // this rule existed, or via a manual MasterPanel override) keeps it: we only
  // gate NEW grants, never claw back what's already in existingIds, so this
  // never silently strips access from an existing workspace.
  const grantedVerticalIds =
    normalizedPlan === "basic"
      ? verticalIds.filter((id) => existingIds.includes(id))
      : verticalIds;

  if (normalizedPlan === "custom") {
    return Array.from(new Set([...defaultIds, ...existingIds, ...grantedVerticalIds]));
  }

  return Array.from(new Set([...defaultIds, ...grantedVerticalIds]));
};

// Same union getWorkspaceModuleAccessMap uses: the workspace's own stored
// enabledModuleIds plus the current plan's defaults (e.g. org_tab_departments
// on Professional). Reading workspace.enabledModuleIds alone goes stale right
// after a plan upgrade/trial start, since that raw field is only updated by
// whatever wrote it last, not by the plan change itself.
export const effectiveWorkspaceEnabledModuleIds = (workspace) => {
  const storedIds = Array.isArray(workspace?.enabledModuleIds) ? workspace.enabledModuleIds : [];
  return Array.from(new Set([
    ...storedIds,
    ...getEffectiveEnabledModuleIds({
      selectedPlan: workspace?.selectedPlan || "basic",
      existingEnabledModuleIds: storedIds,
      verticalKeys: getWorkspaceVerticalKeys(workspace?.businessTypes),
    }),
  ]));
};
