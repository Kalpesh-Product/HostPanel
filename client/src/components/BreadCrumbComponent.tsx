import { Breadcrumbs, Link, Typography } from "@mui/material";
import { Link as RouterLink, matchPath, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

type Crumb = {
  label: string;
  path?: string;
  state?: Record<string, unknown>;
};

type BreadcrumbMatcher = {
  pattern: string;
  fromSection?: string;
  end?: boolean;
  crumbs: Crumb[];
};

const SECTION_LABELS = {
  common: "Common Modules",
  extraCommon: "Extra Common Modules",
  keyApps: "Key Apps",
  founderCore: "Core Modules",
  addOns: "Add-Ons",
  departmentAccesses: "Department Accesses",
  profile: "Profile",
  general: "General",
} as const;

const TENANT_PANEL_PATH = "/dashboard/tenant";
const TENANT_PANEL_CRUMB: Crumb = { label: "Tenant Panel", path: TENANT_PANEL_PATH };
const TENANT_BREADCRUMB_MATCHERS: BreadcrumbMatcher[] = [
  { pattern: TENANT_PANEL_PATH, crumbs: [TENANT_PANEL_CRUMB, { label: "Dashboard" }] },
  ...[
    ["meeting-room-booking", "Meeting Rooms", "Browse & Book Rooms"],
    ["booking-history", "Booking History", "All Bookings"],
    ["printouts", "Printouts", "Printout Requests"],
    ["tickets", "Tickets", "Support Tickets"],
    ["buy-credits", "Buy Credits", "Credit Requests"],
    ["rent-payments", "Rent Payments", "Payments & History"],
  ].flatMap(([slug, moduleLabel, pageLabel]) => {
    const pagePath = `${TENANT_PANEL_PATH}/${slug}`;
    const modulePath = `${pagePath}/dashboard`;
    return [
      { pattern: modulePath, crumbs: [TENANT_PANEL_CRUMB, { label: moduleLabel }] },
      {
        pattern: pagePath,
        crumbs: [TENANT_PANEL_CRUMB, { label: moduleLabel, path: modulePath }, { label: pageLabel }],
      },
    ];
  }),
];

const BREADCRUMB_MATCHERS: BreadcrumbMatcher[] = [
  {
    pattern: "/common-modules",
    crumbs: [{ label: SECTION_LABELS.common }],
  },
  {
    pattern: "/extra-common-modules",
    crumbs: [{ label: SECTION_LABELS.extraCommon }],
  },
  {
    pattern: "/key-apps",
    crumbs: [{ label: SECTION_LABELS.keyApps }],
  },
  {
    pattern: "/core-modules",
    crumbs: [{ label: SECTION_LABELS.founderCore }],
  },
  {
    pattern: "/module-sections/add-ons",
    crumbs: [{ label: SECTION_LABELS.addOns }],
  },
  {
    pattern: "/department-accesses",
    crumbs: [{ label: SECTION_LABELS.departmentAccesses }],
  },
  {
    pattern: "/department-accesses/hr-department",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      { label: "HR Department" },
    ],
  },
  {
    pattern: "/department-accesses/administration-department",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      { label: "Administration Department" },
    ],
  },
  {
    pattern: "/department-accesses/sales-department",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      { label: "Sales Dashboard" },
    ],
  },
  {
    pattern: "/department-accesses/finance-department",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      { label: "Finance Department" },
    ],
  },
  {
    pattern: "/department-accesses/maintenance-department",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      { label: "Maintenance Department" },
    ],
  },
  {
    pattern: "/department-accesses/tech-department",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      { label: "Tech Department" },
    ],
  },
  {
    pattern: "/department-accesses/it-department",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      { label: "IT Department" },
    ],
  },
  {
    pattern: "/dashboard/website-builder/dynamic",
    crumbs: [
      { label: "Dashboard", path: "/dashboard" },
      { label: "Website Builder", path: "/dashboard/website-builder" },
      { label: "Create / Edit Website" },
    ],
  },
  {
    pattern: "/dashboard/website-builder/dynamic/reviews",
    crumbs: [
      { label: "Dashboard", path: "/dashboard" },
      { label: "Website Builder", path: "/dashboard/website-builder" },
      { label: "Website Reviews" },
    ],
  },
  {
    pattern: "/dashboard/website-builder/dynamic/careers",
    crumbs: [
      { label: "Dashboard", path: "/dashboard" },
      { label: "Website Builder", path: "/dashboard/website-builder" },
      { label: "Careers" },
    ],
  },
  {
    pattern: "/dashboard",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      { label: "Dashboard" },
    ],
  },
  {
    pattern: "/common-modules/calendar/manage",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      { label: "Calendar", path: "/common-modules/calendar" },
      { label: "Manage Calendar" },
    ],
  },
  {
    pattern: "/common-modules/calendar",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      { label: "Calendar" },
    ],
  },
  {
    pattern: "/common-modules/tickets/list",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      { label: "Tickets", path: "/common-modules/tickets" },
      { label: "Ticket Queue" },
    ],
  },
  {
    pattern: "/common-modules/tickets",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      { label: "Tickets" },
    ],
  },
  {
    pattern: "/common-modules/meeting-room-booking/list",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      {
        label: "Meeting Room Booking",
        path: "/common-modules/meeting-room-booking",
      },
      { label: "My Bookings" },
    ],
  },
  {
    pattern: "/common-modules/meeting-room-booking",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      { label: "Meeting Room Booking" },
    ],
  },
  {
    pattern: "/common-modules/cafe-orders/list",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      { label: "Cafe Orders", path: "/common-modules/cafe-orders" },
      { label: "Live Tables" },
    ],
  },
  {
    pattern: "/common-modules/cafe-orders",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      { label: "Cafe Orders" },
    ],
  },
  {
    pattern: "/common-modules/hostel-booking/list",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      { label: "Hostel Booking", path: "/common-modules/hostel-booking" },
      { label: "Availability" },
    ],
  },
  {
    pattern: "/common-modules/hostel-booking",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      { label: "Hostel Booking" },
    ],
  },
  {
    pattern: "/common-modules/room-booking/list",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      {
        label: "Co-living Room Booking",
        path: "/common-modules/room-booking",
      },
      { label: "Availability" },
    ],
  },
  {
    pattern: "/common-modules/room-booking",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      { label: "Co-living Room Booking" },
    ],
  },
  {
    pattern: "/common-modules/printouts",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      { label: "Printouts" },
    ],
  },
  {
    pattern: "/common-modules/printouts/list",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      { label: "Printouts", path: "/common-modules/printouts" },
      { label: "Printout Requests" },
    ],
  },
  {
    pattern: "/common-modules/customer-support",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      { label: "Customer Support" },
    ],
  },
  {
    // Label is refined to "Issues Raised" / "Resolved Issues" below based on
    // the `tab` navigation state the dashboard's module cards pass in.
    pattern: "/common-modules/customer-support/list",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      { label: "Customer Support", path: "/common-modules/customer-support" },
      { label: "Issues Raised" },
    ],
  },
  {
    pattern: "/common-modules/customer-support/raised",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      { label: "Customer Support", path: "/common-modules/customer-support" },
      { label: "Issues Raised" },
    ],
  },
  {
    pattern: "/common-modules/customer-support/resolved",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      { label: "Customer Support", path: "/common-modules/customer-support" },
      { label: "Resolved Issues" },
    ],
  },
  {
    pattern: "/common-modules/attendance/my-attendance",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      { label: "Attendance", path: "/common-modules/attendance" },
      { label: "My Attendance" },
    ],
  },
  {
    pattern: "/common-modules/attendance/team-attendance",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      { label: "Attendance", path: "/common-modules/attendance" },
      { label: "Team Attendance" },
    ],
  },
  {
    pattern: "/common-modules/attendance/corrections",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      { label: "Attendance", path: "/common-modules/attendance" },
      { label: "Attendance Corrections" },
    ],
  },
  {
    pattern: "/common-modules/attendance/manage",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      { label: "Attendance", path: "/common-modules/attendance" },
      { label: "My Attendance" },
    ],
  },
  {
    pattern: "/common-modules/attendance",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      { label: "Attendance" },
    ],
  },
  {
    pattern: "/common-modules/tasks/company-tasks",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      { label: "Tasks", path: "/common-modules/tasks" },
      { label: "Company Tasks" },
    ],
  },
  {
    pattern: "/common-modules/tasks/my-tasks",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      { label: "Tasks", path: "/common-modules/tasks" },
      { label: "My Tasks" },
    ],
  },
  {
    pattern: "/common-modules/tasks/my-assigned-tasks",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      { label: "Tasks", path: "/common-modules/tasks" },
      { label: "My Assigned Tasks" },
    ],
  },
  {
    pattern: "/common-modules/tasks/assigned-department-tasks",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      { label: "Tasks", path: "/common-modules/tasks" },
      { label: "Assigned Department Tasks" },
    ],
  },
  {
    pattern: "/common-modules/tasks/department-tasks",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      { label: "Tasks", path: "/common-modules/tasks" },
      { label: "Department Tasks" },
    ],
  },
  {
    pattern: "/common-modules/tasks",
    fromSection: "extra-common-modules",
    crumbs: [
      { label: SECTION_LABELS.extraCommon, path: "/extra-common-modules" },
      { label: "Tasks" },
    ],
  },
  {
    pattern: "/common-modules/tasks",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      { label: "Tasks" },
    ],
  },
  {
    pattern: "/extra-common-modules/assets/overall-assets",
    crumbs: [
      { label: SECTION_LABELS.extraCommon, path: "/extra-common-modules" },
      { label: "Assets", path: "/extra-common-modules/assets" },
      { label: "Overall Assets" },
    ],
  },
  {
    pattern: "/extra-common-modules/assets/asset-requests",
    crumbs: [
      { label: SECTION_LABELS.extraCommon, path: "/extra-common-modules" },
      { label: "Assets", path: "/extra-common-modules/assets" },
      { label: "Asset Requests" },
    ],
  },
  {
    pattern: "/extra-common-modules/assets",
    crumbs: [
      { label: SECTION_LABELS.extraCommon, path: "/extra-common-modules" },
      { label: "Assets" },
    ],
  },
  {
    pattern: "/extra-common-modules/inventory/manage",
    crumbs: [
      { label: SECTION_LABELS.extraCommon, path: "/extra-common-modules" },
      { label: "Inventory", path: "/extra-common-modules/inventory" },
      { label: "Inventory Management" },
    ],
  },
  {
    pattern: "/extra-common-modules/inventory",
    crumbs: [
      { label: SECTION_LABELS.extraCommon, path: "/extra-common-modules" },
      { label: "Inventory" },
    ],
  },
  {
    pattern: "/extra-common-modules/department-inventory",
    crumbs: [
      { label: SECTION_LABELS.extraCommon, path: "/extra-common-modules" },
      { label: "Department Inventory" },
    ],
  },
  {
    pattern: "/extra-common-modules/finance-management",
    crumbs: [
      { label: SECTION_LABELS.extraCommon, path: "/extra-common-modules" },
      { label: "Finance Management" },
    ],
  },
  {
    pattern: "/extra-common-modules/finance-management/month/:monthKey",
    crumbs: [
      { label: SECTION_LABELS.extraCommon, path: "/extra-common-modules" },
      {
        label: "Finance Management",
        path: "/extra-common-modules/finance-management",
      },
      { label: "Monthly Expenses" },
    ],
  },
  {
    pattern:
      "/extra-common-modules/finance-management/review/annual/:requestId",
    crumbs: [
      { label: SECTION_LABELS.extraCommon, path: "/extra-common-modules" },
      {
        label: "Finance Management",
        path: "/extra-common-modules/finance-management",
      },
      { label: "Annual Budget Review" },
    ],
  },
  {
    pattern:
      "/extra-common-modules/finance-management/review/annual/:requestId/month/:monthKey",
    crumbs: [
      { label: SECTION_LABELS.extraCommon, path: "/extra-common-modules" },
      {
        label: "Finance Management",
        path: "/extra-common-modules/finance-management",
      },
      { label: "Annual Budget Review" },
      { label: "Monthly Expenses" },
    ],
  },
  {
    pattern: "/extra-common-modules/finance-management/approvals",
    crumbs: [
      { label: SECTION_LABELS.extraCommon, path: "/extra-common-modules" },
      {
        label: "Finance Management",
        path: "/extra-common-modules/finance-management",
      },
      { label: "Approval Center" },
    ],
  },
  {
    pattern: "/extra-common-modules/finance-management/approvals-extra",
    crumbs: [
      { label: SECTION_LABELS.extraCommon, path: "/extra-common-modules" },
      {
        label: "Finance Management",
        path: "/extra-common-modules/finance-management",
      },
      { label: "Extra Budget Requests" },
    ],
  },
  {
    pattern: "/extra-common-modules/finance-management/overview",
    crumbs: [
      { label: SECTION_LABELS.extraCommon, path: "/extra-common-modules" },
      {
        label: "Finance Management",
        path: "/extra-common-modules/finance-management",
      },
      { label: "Budget Overview" },
    ],
  },
  {
    pattern: "/extra-common-modules/finance-management/projected",
    crumbs: [
      { label: SECTION_LABELS.extraCommon, path: "/extra-common-modules" },
      {
        label: "Finance Management",
        path: "/extra-common-modules/finance-management",
      },
      { label: "Projected Budget" },
    ],
  },
  {
    pattern: "/extra-common-modules/finance-management/extra",
    crumbs: [
      { label: SECTION_LABELS.extraCommon, path: "/extra-common-modules" },
      {
        label: "Finance Management",
        path: "/extra-common-modules/finance-management",
      },
      { label: "Extra Requested" },
    ],
  },
  {
    pattern: "/extra-common-modules/finance-management/history",
    crumbs: [
      { label: SECTION_LABELS.extraCommon, path: "/extra-common-modules" },
      {
        label: "Finance Management",
        path: "/extra-common-modules/finance-management",
      },
      { label: "Expense History" },
    ],
  },
  {
    pattern: "/extra-common-modules/reports/manage",
    crumbs: [
      { label: SECTION_LABELS.extraCommon, path: "/extra-common-modules" },
      { label: "Reports", path: "/extra-common-modules/reports" },
      { label: "Manage Reports" },
    ],
  },
  {
    pattern: "/extra-common-modules/reports",
    crumbs: [
      { label: SECTION_LABELS.extraCommon, path: "/extra-common-modules" },
      { label: "Reports" },
    ],
  },
  {
    pattern: "/common-modules/leave-requests/my-leaves",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      {
        label: "Leave Requests",
        path: "/common-modules/leave-requests",
      },
      { label: "My Leaves" },
    ],
  },
  {
    pattern: "/common-modules/leave-requests/approval-queue",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      {
        label: "Leave Requests",
        path: "/common-modules/leave-requests",
      },
      { label: "Approval Queue" },
    ],
  },
  {
    pattern: "/common-modules/leave-requests/assigned-department-leaves",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      {
        label: "Leave Requests",
        path: "/common-modules/leave-requests",
      },
      { label: "Assigned Department Leaves" },
    ],
  },
  {
    pattern: "/common-modules/leave-requests/company-leaves",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      {
        label: "Leave Requests",
        path: "/common-modules/leave-requests",
      },
      { label: "Company Leaves" },
    ],
  },
  {
    pattern: "/common-modules/leave-requests/manage",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      {
        label: "Leave Requests",
        path: "/common-modules/leave-requests",
      },
      { label: "My Leaves" },
    ],
  },
  {
    pattern: "/common-modules/leave-requests",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      { label: "Leave Requests" },
    ],
  },
  {
    pattern: "/visitors/dashboard",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Visitor Management" },
    ],
  },
  {
    pattern: "/visitors/visitor-management",
    fromSection: "department-accesses",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Administration Department",
        path: "/department-accesses/administration-department",
      },
      { label: "Visitor Management" },
    ],
  },
  {
    // Label is refined to the active tab (Daily Visitors / Visitor History /
    // Bookings / Clients) below, based on the dashboard's module-card routes
    // (?tab=...), mirroring how Nomad Listings' module cards each resolve to
    // their own crumb under the "Nomad Listings" dashboard parent.
    pattern: "/visitors/visitor-management",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Visitor Management", path: "/visitors/dashboard" },
      { label: "Daily Visitors" },
    ],
  },
  {
    pattern: "/visitors/visitor-management/daily",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Visitor Management", path: "/visitors/dashboard" },
      { label: "Daily Visitors" },
    ],
  },
  {
    pattern: "/visitors/visitor-management/history",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Visitor Management", path: "/visitors/dashboard" },
      { label: "Visitor History" },
    ],
  },
  {
    pattern: "/visitors/visitor-management/bookings",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Visitor Management", path: "/visitors/dashboard" },
      { label: "Bookings" },
    ],
  },
  {
    pattern: "/visitors/visitor-management/clients",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Visitor Management", path: "/visitors/dashboard" },
      { label: "Clients" },
    ],
  },
  {
    pattern: "/visitors/visitor-management/frontdesk-action",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Visitor Management", path: "/visitors/dashboard" },
      { label: "Frontdesk Action" },
    ],
  },
  {
    pattern: "/visitors/day-passes",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Visitor Management", path: "/visitors/dashboard" },
      { label: "Day Pass" },
    ],
  },
  {
    pattern: "/key-apps/wono-nomad",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Nomad Listings" },
    ],
  },
  {
    pattern: "/key-apps/nomad-listings/add",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Nomad Listings", path: "/key-apps/wono-nomad" },
      { label: "Listings", path: "/key-apps/nomad-listings" },
      { label: "Add Listing" },
    ],
  },
  {
    pattern: "/key-apps/nomad-listings/:listingId",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Nomad Listings", path: "/key-apps/wono-nomad" },
      { label: "Listings", path: "/key-apps/nomad-listings" },
      { label: "Edit Listing" },
    ],
  },
  {
    pattern: "/key-apps/nomad-listings",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Nomad Listings", path: "/key-apps/wono-nomad" },
      { label: "Listings" },
    ],
  },
  {
    pattern: "/key-apps/reviews",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Nomad Listings", path: "/key-apps/wono-nomad" },
      { label: "Reviews" },
    ],
  },
  {
    pattern: "/key-apps/nomads-leads",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Nomad Listings", path: "/key-apps/wono-nomad" },
      { label: "Leads" },
    ],
  },
  {
    pattern: "/key-apps/verify-business/payment-result",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Nomad Listings", path: "/key-apps/wono-nomad" },
      { label: "Verify Business", path: "/key-apps/verify-business" },
      { label: "Payment" },
    ],
  },
  {
    pattern: "/key-apps/verify-business",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Nomad Listings", path: "/key-apps/wono-nomad" },
      { label: "Verify Business" },
    ],
  },
  {
    pattern: "/key-apps/all-leads/list/request-payout",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "All Leads", path: "/key-apps/all-leads" },
      { label: "Leads", path: "/key-apps/all-leads/list" },
      { label: "Request Payout" },
    ],
  },
  {
    pattern: "/key-apps/all-leads",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "All Leads" },
    ],
  },
  {
    pattern: "/key-apps/all-leads/list",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "All Leads", path: "/key-apps/all-leads" },
      { label: "Leads" },
    ],
  },
  {
    pattern: "/key-apps/co-working-management/resource-pricing",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      {
        label: "Co-working Management",
        path: "/key-apps/co-working-management",
      },
      { label: "Resource & Pricing" },
    ],
  },
  {
    pattern: "/key-apps/hostel-management/resource-pricing",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      { label: "Hostel Management", path: "/key-apps/hostel-management" },
      { label: "Resource & Pricing" },
    ],
  },
  {
    pattern: "/key-apps/hostel-management",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      { label: "Hostel Management" },
    ],
  },
  {
    pattern: "/key-apps/hostel-management/dashboard",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      { label: "Hostel Management", path: "/key-apps/hostel-management" },
      { label: "Reservations & Reports" },
    ],
  },
  {
    pattern: "/key-apps/co-living-management/resource-pricing",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      { label: "Co-living Management", path: "/key-apps/co-living-management" },
      { label: "Resource & Pricing" },
    ],
  },
  {
    pattern: "/key-apps/co-living-management",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      { label: "Co-living Management" },
    ],
  },
  {
    pattern: "/key-apps/co-living-management/dashboard",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      { label: "Co-living Management", path: "/key-apps/co-living-management" },
      { label: "Reservations & Reports" },
    ],
  },
  {
    pattern: "/key-apps/cafe-management/dashboard",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      { label: "Cafe Management", path: "/key-apps/cafe-management" },
      { label: "Operations" },
    ],
  },
  {
    pattern: "/key-apps/cafe-management/reservations",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      {
        label: "Cafe Management",
        path: "/key-apps/cafe-management",
      },
      { label: "Reservations" },
    ],
  },
  {
    pattern: "/key-apps/cafe-management/orders",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      {
        label: "Cafe Management",
        path: "/key-apps/cafe-management",
      },
      { label: "Orders Management" },
    ],
  },
  {
    pattern: "/key-apps/cafe-management/tables-menu",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      {
        label: "Cafe Management",
        path: "/key-apps/cafe-management",
      },
      { label: "Tables & Menu Items" },
    ],
  },
  {
    pattern: "/key-apps/cafe-management/order-history",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      {
        label: "Cafe Management",
        path: "/key-apps/cafe-management",
      },
      { label: "Order History" },
    ],
  },
  {
    pattern: "/key-apps/cafe-management/reports-settings",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      {
        label: "Cafe Management",
        path: "/key-apps/cafe-management",
      },
      { label: "Reports & Settings" },
    ],
  },
  {
    pattern: "/key-apps/cafe-management",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      { label: "Cafe Management" },
    ],
  },
  {
    pattern: "/key-apps/co-working-management",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      { label: "Co-working Management" },
    ],
  },
  {
    pattern: "/key-apps/meeting-room-management/resource-pricing",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      {
        label: "Meeting Room Management",
        path: "/key-apps/meeting-room-management",
      },
      { label: "Resource & Pricing" },
    ],
  },
  {
    pattern: "/key-apps/meeting-room-management",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      { label: "Meeting Room Management" },
    ],
  },
  {
    pattern: "/meetings/meeting-rooms",
    fromSection: "meeting-room-management",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      {
        label: "Meeting Room Management",
        path: "/key-apps/meeting-room-management",
      },
      { label: "Meeting Room Booking" },
    ],
  },
  {
    pattern: "/meetings/meeting-rooms",
    crumbs: [
      { label: SECTION_LABELS.common, path: "/common-modules" },
      { label: "Meeting Room Booking" },
    ],
  },
  {
    pattern: "/key-apps/website-builder",
    fromSection: "department-accesses",
    end: false,
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Tech Department",
        path: "/department-accesses/tech-department",
      },
      { label: "Website Builder" },
    ],
  },
  {
    pattern: "/key-apps/website-builder/leads",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Website Builder", path: "/key-apps/website-builder" },
      { label: "Website Leads" },
    ],
  },
  {
    pattern: "/key-apps/website-builder/dynamic",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Website Builder", path: "/key-apps/website-builder" },
      { label: "Create / Edit Website" },
    ],
  },
  {
    pattern: "/key-apps/website-builder/dynamic/leads",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Website Builder", path: "/key-apps/website-builder" },
      { label: "Website Leads" },
    ],
  },
  {
    pattern: "/key-apps/website-builder/dynamic/reviews",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Website Builder", path: "/key-apps/website-builder" },
      { label: "Website Reviews" },
    ],
  },
  {
    pattern: "/key-apps/website-builder/dynamic/careers",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Website Builder", path: "/key-apps/website-builder" },
      { label: "Careers" },
    ],
  },
  {
    pattern: "/key-apps/website-builder/dynamic/select-template",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Website Builder", path: "/key-apps/website-builder" },
      { label: "Choose Template" },
    ],
  },
  {
    pattern: "/key-apps/website-builder/dynamic/create-website",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Website Builder", path: "/key-apps/website-builder" },
      { label: "Create Website" },
    ],
  },
  {
    pattern: "/key-apps/website-builder/select-theme",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Website Builder", path: "/key-apps/website-builder" },
      { label: "Select Theme" },
    ],
  },
  {
    pattern: "/key-apps/website-builder/view-theme",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Website Builder", path: "/key-apps/website-builder" },
      { label: "View Theme" },
    ],
  },
  {
    pattern: "/key-apps/website-builder/live-demo",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Website Builder", path: "/key-apps/website-builder" },
      { label: "Live Demo" },
    ],
  },
  {
    pattern: "/key-apps/website-builder/edit-website",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Website Builder", path: "/key-apps/website-builder" },
      { label: "Edit Website" },
    ],
  },
  {
    pattern: "/key-apps/website-builder/edit-website/:website",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Website Builder", path: "/key-apps/website-builder" },
      { label: "Edit Website" },
    ],
  },
  {
    pattern: "/key-apps/website-builder/edit-theme/:templateName/:pageName",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Website Builder", path: "/key-apps/website-builder" },
      { label: "Edit Theme" },
    ],
  },
  {
    pattern: "/key-apps/website-builder/data/leads",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Website Builder", path: "/key-apps/website-builder" },
      { label: "Leads" },
    ],
  },
  {
    pattern: "/key-apps/website-builder/data/website-issue-reports",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Website Builder", path: "/key-apps/website-builder" },
      { label: "Website Issue Reports" },
    ],
  },
  {
    pattern: "/key-apps/website-builder/data/monthly-invoice-reports",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Website Builder", path: "/key-apps/website-builder" },
      { label: "Monthly Invoice Reports" },
    ],
  },
  {
    pattern: "/key-apps/website-builder/data/vendor",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Website Builder", path: "/key-apps/website-builder" },
      { label: "Vendor" },
    ],
  },
  {
    pattern: "/key-apps/website-builder/data/vendor/vendor-onboard",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Website Builder", path: "/key-apps/website-builder" },
      { label: "Vendor Onboard" },
    ],
  },
  {
    pattern: "/key-apps/website-builder/data/vendor/:id",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Website Builder", path: "/key-apps/website-builder" },
      { label: "Vendor" },
    ],
  },
  {
    pattern: "/key-apps/website-builder/settings/bulk-upload",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Website Builder", path: "/key-apps/website-builder" },
      { label: "Bulk Upload" },
    ],
  },
  {
    pattern: "/key-apps/website-builder/settings/sops",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Website Builder", path: "/key-apps/website-builder" },
      { label: "SOPs" },
    ],
  },
  {
    pattern: "/key-apps/website-builder/settings/policies",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Website Builder", path: "/key-apps/website-builder" },
      { label: "Policies" },
    ],
  },
  {
    pattern: "/key-apps/website-builder/finance/budget",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Website Builder", path: "/key-apps/website-builder" },
      { label: "Budget" },
    ],
  },
  {
    pattern: "/key-apps/website-builder/finance/payment-schedule",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Website Builder", path: "/key-apps/website-builder" },
      { label: "Payment Schedule" },
    ],
  },
  {
    pattern: "/key-apps/website-builder/finance/voucher",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Website Builder", path: "/key-apps/website-builder" },
      { label: "Voucher" },
    ],
  },
  {
    pattern: "/key-apps/website-builder",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "Website Builder" },
    ],
  },
  {
    pattern: "/key-apps/poc-details",
    crumbs: [
      { label: SECTION_LABELS.keyApps, path: "/key-apps" },
      { label: "POC Details" },
    ],
  },
  {
    pattern: "/core-modules/organization-management/list",
    crumbs: [
      { label: SECTION_LABELS.founderCore, path: "/core-modules" },
      {
        label: "Organization Management",
        path: "/core-modules/organization-management",
      },
      { label: "Workspace" },
    ],
  },
  {
    pattern: "/core-modules/organization-management/users",
    crumbs: [
      { label: SECTION_LABELS.founderCore, path: "/core-modules" },
      {
        label: "Organization Management",
        path: "/core-modules/organization-management",
      },
      { label: "Platform Users" },
    ],
  },
  {
    pattern: "/core-modules/organization-management/departments",
    crumbs: [
      { label: SECTION_LABELS.founderCore, path: "/core-modules" },
      {
        label: "Organization Management",
        path: "/core-modules/organization-management",
      },
      { label: "Departments" },
    ],
  },
  {
    pattern: "/core-modules/organization-management",
    crumbs: [
      { label: SECTION_LABELS.founderCore, path: "/core-modules" },
      { label: "Organization Management" },
    ],
  },
  {
    pattern: "/core-modules/access-grants",
    crumbs: [
      { label: SECTION_LABELS.founderCore, path: "/core-modules" },
      { label: "Access Grants" },
    ],
  },
  {
    pattern: "/core-modules/access-grants/list",
    crumbs: [
      { label: SECTION_LABELS.founderCore, path: "/core-modules" },
      { label: "Access Grants", path: "/core-modules/access-grants" },
      { label: "Members" },
    ],
  },
  {
    pattern: "/core-modules/workspace-settings/list",
    crumbs: [
      { label: SECTION_LABELS.founderCore, path: "/core-modules" },
      { label: "Unit Settings", path: "/core-modules/workspace-settings" },
      { label: "Units & Profile" },
    ],
  },
  {
    pattern: "/core-modules/workspace-settings/business-hours",
    crumbs: [
      { label: SECTION_LABELS.founderCore, path: "/core-modules" },
      { label: "Unit Settings", path: "/core-modules/workspace-settings" },
      { label: "Business Hours" },
    ],
  },
  {
    pattern: "/core-modules/workspace-settings/fiscal-year",
    crumbs: [
      { label: SECTION_LABELS.founderCore, path: "/core-modules" },
      { label: "Unit Settings", path: "/core-modules/workspace-settings" },
      { label: "Financial Year" },
    ],
  },
  {
    pattern: "/core-modules/workspace-settings/billing",
    crumbs: [
      { label: SECTION_LABELS.founderCore, path: "/core-modules" },
      { label: "Unit Settings", path: "/core-modules/workspace-settings" },
      { label: "Billing & Payments" },
    ],
  },
  {
    pattern: "/core-modules/workspace-settings",
    crumbs: [
      { label: SECTION_LABELS.founderCore, path: "/core-modules" },
      { label: "Unit Settings" },
    ],
  },
  {
    pattern: "/core-modules/workspace-management/list",
    crumbs: [
      { label: SECTION_LABELS.founderCore, path: "/core-modules" },
      { label: "Unit Management", path: "/core-modules/workspace-management" },
      { label: "Unit Details" },
    ],
  },
  {
    pattern: "/core-modules/workspace-management/employees",
    crumbs: [
      { label: SECTION_LABELS.founderCore, path: "/core-modules" },
      { label: "Unit Management", path: "/core-modules/workspace-management" },
      { label: "Employees" },
    ],
  },
  {
    pattern: "/core-modules/workspace-management/roles",
    crumbs: [
      { label: SECTION_LABELS.founderCore, path: "/core-modules" },
      { label: "Unit Management", path: "/core-modules/workspace-management" },
      { label: "Roles & Access" },
    ],
  },
  {
    pattern: "/core-modules/workspace-management/work-items",
    crumbs: [
      { label: SECTION_LABELS.founderCore, path: "/core-modules" },
      { label: "Unit Management", path: "/core-modules/workspace-management" },
      { label: "Work Items" },
    ],
  },
  {
    pattern: "/core-modules/workspace-management/departments",
    crumbs: [
      { label: SECTION_LABELS.founderCore, path: "/core-modules" },
      { label: "Unit Management", path: "/core-modules/workspace-management" },
      { label: "Departments" },
    ],
  },
  {
    pattern: "/core-modules/workspace-management",
    crumbs: [
      { label: SECTION_LABELS.founderCore, path: "/core-modules" },
      { label: "Unit Management" },
    ],
  },
  {
    pattern: "/core-modules/analytics",
    crumbs: [
      { label: SECTION_LABELS.founderCore, path: "/core-modules" },
      { label: "Analytics" },
    ],
  },
  {
    pattern:
      "/department-accesses/administration-department/tenant-companies/manage",
    crumbs: [
      {
        label: "Administration Department",
        path: "/department-accesses/administration-department",
      },
      {
        label: "Tenant Companies",
        path: "/department-accesses/administration-department/tenant-companies",
      },
      { label: "Manage Tenant Companies" },
    ],
  },
  {
    pattern:
      "/department-accesses/administration-department/tenant-companies/:id",
    crumbs: [
      {
        label: "Administration Department",
        path: "/department-accesses/administration-department",
      },
      {
        label: "Tenant Companies",
        path: "/department-accesses/administration-department/tenant-companies",
      },
      {
        label: "Manage Tenant Companies",
        path: "/department-accesses/administration-department/tenant-companies/manage",
      },
      { label: "Tenant Details" },
    ],
  },
  {
    pattern: "/department-accesses/administration-department/tenant-companies",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Administration Department",
        path: "/department-accesses/administration-department",
      },
      { label: "Tenant Companies" },
    ],
  },
  {
    pattern: "/department-accesses/administration-department/bookings",
    fromSection: "meeting-room-management",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      {
        label: "Meeting Room Management",
        path: "/key-apps/meeting-room-management",
      },
      { label: "All Bookings" },
    ],
  },
  {
    pattern: "/department-accesses/administration-department/bookings",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Administration Department",
        path: "/department-accesses/administration-department",
      },
      { label: "Bookings" },
    ],
  },
  {
    pattern:
      "/department-accesses/administration-department/bookings/meeting-rooms",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Administration Department",
        path: "/department-accesses/administration-department",
      },
      {
        label: "Bookings",
        path: "/department-accesses/administration-department/bookings",
      },
      { label: "Meeting Room Bookings" },
    ],
  },
  {
    pattern: "/department-accesses/administration-department/bookings/hostel",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Administration Department",
        path: "/department-accesses/administration-department",
      },
      {
        label: "Bookings",
        path: "/department-accesses/administration-department/bookings",
      },
      { label: "Hostel Bookings" },
    ],
  },
  {
    pattern:
      "/department-accesses/administration-department/bookings/co-living",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Administration Department",
        path: "/department-accesses/administration-department",
      },
      {
        label: "Bookings",
        path: "/department-accesses/administration-department/bookings",
      },
      { label: "Co-living Bookings" },
    ],
  },
  {
    pattern: "/department-accesses/administration-department/bookings/cafe",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Administration Department",
        path: "/department-accesses/administration-department",
      },
      {
        label: "Bookings",
        path: "/department-accesses/administration-department/bookings",
      },
      { label: "Cafe Orders" },
    ],
  },
  {
    pattern: "/department-accesses/administration-department/bookings/history",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Administration Department",
        path: "/department-accesses/administration-department",
      },
      {
        label: "Bookings",
        path: "/department-accesses/administration-department/bookings",
      },
      { label: "All Booking History" },
    ],
  },
  {
    pattern: "/department-accesses/administration-department/printouts",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Administration Department",
        path: "/department-accesses/administration-department",
      },
      { label: "Printout Management" },
    ],
  },
  {
    pattern:
      "/department-accesses/administration-department/printouts/dashboard",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Administration Department",
        path: "/department-accesses/administration-department",
      },
      {
        label: "Printout Management",
        path: "/department-accesses/administration-department/printouts",
      },
      { label: "Requests Console" },
    ],
  },
  {
    pattern:
      "/department-accesses/administration-department/resource-management/manage",
    crumbs: [
      {
        label: "Administration Department",
        path: "/department-accesses/administration-department",
      },
      {
        label: "Resource Management",
        path: "/department-accesses/administration-department/resource-management",
      },
      { label: "Manage Resources" },
    ],
  },
  {
    pattern:
      "/department-accesses/administration-department/resource-management",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Administration Department",
        path: "/department-accesses/administration-department",
      },
      { label: "Resource Management" },
    ],
  },
  {
    pattern: "/department-accesses/administration-department/house-keeping",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Administration Department",
        path: "/department-accesses/administration-department",
      },
      { label: "House Keeping" },
    ],
  },
  {
    pattern:
      "/department-accesses/administration-department/house-keeping/dashboard",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Administration Department",
        path: "/department-accesses/administration-department",
      },
      {
        label: "House Keeping",
        path: "/department-accesses/administration-department/house-keeping",
      },
      { label: "Management Console" },
    ],
  },
  {
    pattern:
      "/department-accesses/administration-department/house-keeping/staff",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Administration Department",
        path: "/department-accesses/administration-department",
      },
      {
        label: "House Keeping",
        path: "/department-accesses/administration-department/house-keeping",
      },
      { label: "Housekeeping Staff" },
    ],
  },
  {
    pattern:
      "/department-accesses/administration-department/house-keeping/scheduled-tasks",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Administration Department",
        path: "/department-accesses/administration-department",
      },
      {
        label: "House Keeping",
        path: "/department-accesses/administration-department/house-keeping",
      },
      { label: "Daily Scheduled Tasks" },
    ],
  },
  {
    pattern:
      "/department-accesses/administration-department/house-keeping/booking-tasks",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Administration Department",
        path: "/department-accesses/administration-department",
      },
      {
        label: "House Keeping",
        path: "/department-accesses/administration-department/house-keeping",
      },
      { label: "Booking-Based Tasks" },
    ],
  },
  {
    pattern:
      "/department-accesses/administration-department/house-keeping/history",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Administration Department",
        path: "/department-accesses/administration-department",
      },
      {
        label: "House Keeping",
        path: "/department-accesses/administration-department/house-keeping",
      },
      { label: "Task History" },
    ],
  },
  {
    pattern:
      "/department-accesses/administration-department/house-keeping/performance",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Administration Department",
        path: "/department-accesses/administration-department",
      },
      {
        label: "House Keeping",
        path: "/department-accesses/administration-department/house-keeping",
      },
      { label: "Staff Performance" },
    ],
  },
  {
    pattern: "/department-accesses/sales-department/leads-management",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      { label: "Leads Management" },
    ],
  },
  {
    pattern: "/department-accesses/sales-department/leads-management/list",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      {
        label: "Leads Management",
        path: "/department-accesses/sales-department/leads-management",
      },
      { label: "All Leads" },
    ],
  },
  {
    pattern:
      "/department-accesses/sales-department/leads-management/website-leads",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      {
        label: "Leads Management",
        path: "/department-accesses/sales-department/leads-management",
      },
      { label: "Website & Nomad Leads" },
    ],
  },
  {
    pattern:
      "/department-accesses/sales-department/leads-management/unit-tour-leads",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      {
        label: "Leads Management",
        path: "/department-accesses/sales-department/leads-management",
      },
      { label: "Unit Tour Leads" },
    ],
  },
  {
    pattern: "/department-accesses/sales-department/tenant-companies/:id",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      {
        label: "Tenant Companies",
        path: "/department-accesses/sales-department/tenant-companies",
      },
      { label: "Tenant Details" },
    ],
  },
  {
    pattern: "/department-accesses/sales-department/tenant-companies",
    fromSection: "co-working-management",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      {
        label: "Co-working Management",
        path: "/key-apps/co-working-management",
      },
      { label: "Tenant Companies" },
    ],
  },
  {
    pattern: "/department-accesses/sales-department/tenant-companies",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      { label: "Tenant Companies" },
    ],
  },
  {
    // Must stay before /:id so "/virtual-offices/list" is not treated as a
    // company id and labelled "Company Details".
    pattern: "/department-accesses/sales-department/virtual-offices/list",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      {
        label: "Virtual Offices",
        path: "/department-accesses/sales-department/virtual-offices",
      },
      { label: "Companies & Payments" },
    ],
  },
  {
    pattern: "/department-accesses/sales-department/virtual-offices/:id",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      {
        label: "Virtual Offices",
        path: "/department-accesses/sales-department/virtual-offices",
      },
      {
        label: "Companies & Payments",
        path: "/department-accesses/sales-department/virtual-offices/list",
      },
      { label: "Company Details" },
    ],
  },
  {
    pattern: "/department-accesses/sales-department/virtual-offices",
    fromSection: "co-working-management",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      {
        label: "Co-working Management",
        path: "/key-apps/co-working-management",
      },
      { label: "Virtual Offices" },
    ],
  },
  {
    pattern: "/department-accesses/sales-department/virtual-offices",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      { label: "Virtual Offices" },
    ],
  },
  {
    pattern: "/department-accesses/sales-department/resource-pricing",
    fromSection: "meeting-room-management",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      {
        label: "Meeting Room Management",
        path: "/key-apps/meeting-room-management",
      },
      { label: "Resource & Pricing" },
    ],
  },
  {
    pattern: "/department-accesses/sales-department/resource-pricing",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      { label: "Resource & Pricing" },
    ],
  },
  {
    pattern: "/department-accesses/sales-department/resource-pricing/list",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      {
        label: "Resource & Pricing",
        path: "/department-accesses/sales-department/resource-pricing",
      },
      { label: "Resources & Packages" },
    ],
  },
  {
    pattern: "/department-accesses/sales-department/sales-architecture",
    fromSection: "co-working-management",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      {
        label: "Co-working Management",
        path: "/key-apps/co-working-management",
      },
      { label: "Coworking Architecture" },
    ],
  },
  {
    pattern: "/department-accesses/sales-department/sales-architecture",
    fromSection: "meeting-room-management",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      {
        label: "Meeting Room Management",
        path: "/key-apps/meeting-room-management",
      },
      { label: "Meeting Room Architecture" },
    ],
  },
  {
    pattern: "/department-accesses/sales-department/sales-architecture",
    fromSection: "cafe-management",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      { label: "Cafe Management", path: "/key-apps/cafe-management" },
      { label: "Cafe Architecture" },
    ],
  },
  {
    pattern: "/department-accesses/sales-department/sales-architecture",
    fromSection: "dorm-management",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      { label: "Hostel Management", path: "/key-apps/hostel-management" },
      { label: "Hostel Architecture" },
    ],
  },
  {
    pattern: "/department-accesses/sales-department/sales-architecture",
    fromSection: "room-management",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      { label: "Co-living Management", path: "/key-apps/co-living-management" },
      { label: "Co-living Architecture" },
    ],
  },
  {
    pattern: "/department-accesses/sales-department/sales-architecture",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Sales Dashboard",
        path: "/department-accesses/sales-department",
      },
      { label: "Sales Architecture" },
    ],
  },
  {
    pattern: "/department-accesses/sales-department/sales-architecture/architecture",
    crumbs: [
      { label: SECTION_LABELS.departmentAccesses, path: "/department-accesses" },
      { label: "Sales Dashboard", path: "/department-accesses/sales-department" },
      {
        label: "Sales Architecture",
        path: "/department-accesses/sales-department/sales-architecture",
      },
      { label: "Architecture" },
    ],
  },
  {
    pattern: "/department-accesses/sales-department/sales-architecture/tenants",
    crumbs: [
      { label: SECTION_LABELS.departmentAccesses, path: "/department-accesses" },
      { label: "Sales Dashboard", path: "/department-accesses/sales-department" },
      {
        label: "Sales Architecture",
        path: "/department-accesses/sales-department/sales-architecture",
      },
      { label: "Tenants" },
    ],
  },
  {
    pattern: "/department-accesses/sales-department/sales-architecture/virtual-offices",
    crumbs: [
      { label: SECTION_LABELS.departmentAccesses, path: "/department-accesses" },
      { label: "Sales Dashboard", path: "/department-accesses/sales-department" },
      {
        label: "Sales Architecture",
        path: "/department-accesses/sales-department/sales-architecture",
      },
      { label: "Virtual Offices" },
    ],
  },
  {
    pattern: "/department-accesses/sales-department/sales-architecture/departments",
    crumbs: [
      { label: SECTION_LABELS.departmentAccesses, path: "/department-accesses" },
      { label: "Sales Dashboard", path: "/department-accesses/sales-department" },
      {
        label: "Sales Architecture",
        path: "/department-accesses/sales-department/sales-architecture",
      },
      { label: "Departments" },
    ],
  },
  {
    pattern:
      "/department-accesses/hr-department/company-management/employee-management",
    crumbs: [
      { label: SECTION_LABELS.departmentAccesses, path: "/department-accesses" },
      { label: "HR Department", path: "/department-accesses/hr-department" },
      { label: "Company Management", path: "/department-accesses/hr-department/company-management" },
      { label: "Employee Management" },
    ],
  },
  {
    pattern:
      "/department-accesses/hr-department/company-management/company-sop",
    crumbs: [
      { label: SECTION_LABELS.departmentAccesses, path: "/department-accesses" },
      { label: "HR Department", path: "/department-accesses/hr-department" },
      { label: "Company Management", path: "/department-accesses/hr-department/company-management" },
      { label: "Company SOP" },
    ],
  },
  {
    pattern:
      "/department-accesses/hr-department/company-management/company-policies",
    crumbs: [
      { label: SECTION_LABELS.departmentAccesses, path: "/department-accesses" },
      { label: "HR Department", path: "/department-accesses/hr-department" },
      { label: "Company Management", path: "/department-accesses/hr-department/company-management" },
      { label: "Company Policies" },
    ],
  },
  {
    pattern:
      "/department-accesses/hr-department/company-management/birthdays",
    crumbs: [
      { label: SECTION_LABELS.departmentAccesses, path: "/department-accesses" },
      { label: "HR Department", path: "/department-accesses/hr-department" },
      { label: "Company Management", path: "/department-accesses/hr-department/company-management" },
      { label: "Month-wise Birthdays" },
    ],
  },
  {
    pattern: "/department-accesses/hr-department/company-management/list",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      { label: "HR Department", path: "/department-accesses/hr-department" },
      {
        label: "Company Management",
        path: "/department-accesses/hr-department/company-management",
      },
      { label: "Manage Employees" },
    ],
  },
  {
    pattern: "/department-accesses/hr-department/company-management",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      { label: "HR Department", path: "/department-accesses/hr-department" },
      { label: "Company Management" },
    ],
  },
  {
    pattern: "/department-accesses/hr-department/documents/active-employees",
    crumbs: [
      { label: SECTION_LABELS.departmentAccesses, path: "/department-accesses" },
      { label: "HR Department", path: "/department-accesses/hr-department" },
      { label: "Documents", path: "/department-accesses/hr-department/documents" },
      { label: "Active Employee Documents" },
    ],
  },
  {
    pattern: "/department-accesses/hr-department/documents/inactive-employees",
    crumbs: [
      { label: SECTION_LABELS.departmentAccesses, path: "/department-accesses" },
      { label: "HR Department", path: "/department-accesses/hr-department" },
      { label: "Documents", path: "/department-accesses/hr-department/documents" },
      { label: "Inactive Employee Documents" },
    ],
  },
  {
    pattern: "/department-accesses/hr-department/documents/list",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      { label: "HR Department", path: "/department-accesses/hr-department" },
      {
        label: "Documents",
        path: "/department-accesses/hr-department/documents",
      },
      { label: "Document Vault" },
    ],
  },
  {
    pattern: "/department-accesses/hr-department/documents",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      { label: "HR Department", path: "/department-accesses/hr-department" },
      { label: "Documents" },
    ],
  },
  {
    pattern: "/department-accesses/hr-department/attendance-review",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      { label: "HR Department", path: "/department-accesses/hr-department" },
      { label: "Attendance Review" },
    ],
  },
  {
    pattern:
      "/department-accesses/hr-department/attendance-review/attendance-master",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      { label: "HR Department", path: "/department-accesses/hr-department" },
      {
        label: "Attendance Review",
        path: "/department-accesses/hr-department/attendance-review",
      },
      { label: "Attendance Master" },
    ],
  },
  {
    pattern:
      "/department-accesses/hr-department/attendance-review/correction-requests",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      { label: "HR Department", path: "/department-accesses/hr-department" },
      {
        label: "Attendance Review",
        path: "/department-accesses/hr-department/attendance-review",
      },
      { label: "Correction Requests" },
    ],
  },
  {
    pattern: "/department-accesses/hr-department/attendance-review/:userId",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      { label: "HR Department", path: "/department-accesses/hr-department" },
      {
        label: "Attendance Review",
        path: "/department-accesses/hr-department/attendance-review",
      },
      { label: "Employee Attendance" },
    ],
  },
  {
    pattern: "/department-accesses/hr-department/leave-request-processing",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      { label: "HR Department", path: "/department-accesses/hr-department" },
      { label: "Leave Request Processing" },
    ],
  },
  {
    pattern: "/department-accesses/hr-department/recruitment/job-openings",
    crumbs: [
      { label: SECTION_LABELS.departmentAccesses, path: "/department-accesses" },
      { label: "HR Department", path: "/department-accesses/hr-department" },
      { label: "Recruitment", path: "/department-accesses/hr-department/recruitment" },
      { label: "Job Openings" },
    ],
  },
  {
    pattern: "/department-accesses/hr-department/recruitment/candidates",
    crumbs: [
      { label: SECTION_LABELS.departmentAccesses, path: "/department-accesses" },
      { label: "HR Department", path: "/department-accesses/hr-department" },
      { label: "Recruitment", path: "/department-accesses/hr-department/recruitment" },
      { label: "Candidates Tracking" },
    ],
  },
  {
    pattern: "/department-accesses/hr-department/recruitment/list",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      { label: "HR Department", path: "/department-accesses/hr-department" },
      {
        label: "Recruitment",
        path: "/department-accesses/hr-department/recruitment",
      },
      { label: "Manage Recruitment" },
    ],
  },
  {
    pattern: "/department-accesses/hr-department/recruitment",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      { label: "HR Department", path: "/department-accesses/hr-department" },
      { label: "Recruitment" },
    ],
  },
  {
    pattern: "/department-accesses/hr-department/payroll-management",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      { label: "HR Department", path: "/department-accesses/hr-department" },
      { label: "Payroll Management" },
    ],
  },
  {
    pattern: "/department-accesses/hr-department/resignation-management",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      { label: "HR Department", path: "/department-accesses/hr-department" },
      { label: "Resignation Management" },
    ],
  },
  {
    pattern: "/department-accesses/finance-department/expenses-budget",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Finance Department",
        path: "/department-accesses/finance-department",
      },
      { label: "Expenses & Budget" },
    ],
  },
  {
    pattern: "/department-accesses/finance-department/expenses-budget/:section",
    crumbs: [
      { label: SECTION_LABELS.departmentAccesses, path: "/department-accesses" },
      { label: "Finance Department", path: "/department-accesses/finance-department" },
      { label: "Expenses & Budget", path: "/department-accesses/finance-department/expenses-budget" },
      { label: "Manage" },
    ],
  },
  {
    pattern:
      "/department-accesses/finance-department/expenses-budget/review/annual/:requestId",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Finance Department",
        path: "/department-accesses/finance-department",
      },
      {
        label: "Expenses & Budget",
        path: "/department-accesses/finance-department/expenses-budget",
      },
      { label: "Annual Budget Review" },
    ],
  },
  {
    pattern:
      "/department-accesses/finance-department/expenses-budget/review/annual/:requestId/month/:monthKey",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Finance Department",
        path: "/department-accesses/finance-department",
      },
      {
        label: "Expenses & Budget",
        path: "/department-accesses/finance-department/expenses-budget",
      },
      { label: "Annual Budget Review" },
      { label: "Monthly Expenses" },
    ],
  },
  {
    pattern: "/department-accesses/finance-department/billing-payments",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Finance Department",
        path: "/department-accesses/finance-department",
      },
      { label: "Billing & Payments" },
    ],
  },
  ...[
    ["hostel", "Hostel"],
    ["coliving", "Co-Living"],
    ["cafe", "Café"],
    ["day-pass", "Day Pass"],
  ].map(([service, label]) => ({
    pattern: `/department-accesses/finance-department/billing-payments/bookings/${service}`,
    crumbs: [
      { label: SECTION_LABELS.departmentAccesses, path: "/department-accesses" },
      { label: "Finance Department", path: "/department-accesses/finance-department" },
      { label: "Billing & Payments", path: "/department-accesses/finance-department/billing-payments" },
      { label },
    ],
  })),
  {
    pattern: "/department-accesses/finance-department/billing-payments/:section",
    crumbs: [
      { label: SECTION_LABELS.departmentAccesses, path: "/department-accesses" },
      { label: "Finance Department", path: "/department-accesses/finance-department" },
      { label: "Billing & Payments", path: "/department-accesses/finance-department/billing-payments" },
      { label: "Manage" },
    ],
  },
  {
    pattern: "/department-accesses/finance-department/accounting",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Finance Department",
        path: "/department-accesses/finance-department",
      },
      { label: "Accounting" },
    ],
  },
  {
    pattern: "/department-accesses/finance-department/accounting/:section",
    crumbs: [
      { label: SECTION_LABELS.departmentAccesses, path: "/department-accesses" },
      { label: "Finance Department", path: "/department-accesses/finance-department" },
      { label: "Accounting", path: "/department-accesses/finance-department/accounting" },
      { label: "Manage" },
    ],
  },
  {
    pattern: "/department-accesses/finance-department/cashflow",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Finance Department",
        path: "/department-accesses/finance-department",
      },
      { label: "Cashflow & Calendar" },
    ],
  },
  {
    pattern: "/department-accesses/finance-department/cashflow/:section",
    crumbs: [
      { label: SECTION_LABELS.departmentAccesses, path: "/department-accesses" },
      { label: "Finance Department", path: "/department-accesses/finance-department" },
      { label: "Cashflow & Calendar", path: "/department-accesses/finance-department/cashflow" },
      { label: "Manage" },
    ],
  },
  {
    pattern: "/department-accesses/maintenance-department/repair-logs",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Maintenance Department",
        path: "/department-accesses/maintenance-department",
      },
      { label: "Repair Logs" },
    ],
  },
  {
    pattern: "/department-accesses/maintenance-department/repair-logs/:section",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Maintenance Department",
        path: "/department-accesses/maintenance-department",
      },
      {
        label: "Repair Logs",
        path: "/department-accesses/maintenance-department/repair-logs",
      },
      { label: "Manage" },
    ],
  },
  {
    pattern: "/department-accesses/maintenance-department/amc-scheduler",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Maintenance Department",
        path: "/department-accesses/maintenance-department",
      },
      { label: "AMC Scheduler" },
    ],
  },
  {
    pattern: "/department-accesses/maintenance-department/amc-scheduler/:section",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: "Maintenance Department",
        path: "/department-accesses/maintenance-department",
      },
      {
        label: "AMC Scheduler",
        path: "/department-accesses/maintenance-department/amc-scheduler",
      },
      { label: "Manage" },
    ],
  },
  {
    pattern: "/department-accesses/it-department/repair-logs",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      { label: "IT Department", path: "/department-accesses/it-department" },
      { label: "Repair Logs" },
    ],
  },
  {
    pattern: "/department-accesses/it-department/repair-logs/:section",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      { label: "IT Department", path: "/department-accesses/it-department" },
      {
        label: "Repair Logs",
        path: "/department-accesses/it-department/repair-logs",
      },
      { label: "Manage" },
    ],
  },
  {
    pattern: "/department-accesses/it-department/system-access",
    crumbs: [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      { label: "IT Department", path: "/department-accesses/it-department" },
      { label: "System Access" },
    ],
  },
  {
    pattern: "/profile",
    crumbs: [{ label: SECTION_LABELS.profile }],
  },
  {
    pattern: "/profile/company-profile",
    crumbs: [
      { label: SECTION_LABELS.profile, path: "/profile" },
      { label: "Company Profile" },
    ],
  },
  {
    pattern: "/profile/my-profile",
    crumbs: [
      { label: SECTION_LABELS.profile, path: "/profile" },
      { label: "My Profile" },
    ],
  },
  {
    pattern: "/profile/change-password",
    crumbs: [
      { label: SECTION_LABELS.profile, path: "/profile" },
      { label: "Change Password" },
    ],
  },
  {
    pattern: "/profile/assigned-assets",
    crumbs: [
      { label: SECTION_LABELS.profile, path: "/profile" },
      { label: "Assigned Assets" },
    ],
  },
  {
    pattern: "/profile/payslips",
    crumbs: [
      { label: SECTION_LABELS.profile, path: "/profile" },
      { label: "Payslips" },
    ],
  },
  {
    pattern: "/profile/resignation-request",
    crumbs: [
      { label: SECTION_LABELS.profile, path: "/profile" },
      { label: "Resignation Request" },
    ],
  },
  {
    pattern: "/plan-billing",
    crumbs: [{ label: "Plan & Billing" }],
  },
  {
    pattern: "/plan-billing/:section",
    crumbs: [{ label: "Plan & Billing", path: "/plan-billing" }, { label: "Manage" }],
  },
];

const toTitleCase = (value: string) => {
  const decoded = decodeURIComponent(value);
  // A "custom-department-<mongo id>" segment falls back here only while the
  // department's real name hasn't loaded yet — title-casing the raw id would
  // just show hex text, so show a generic placeholder instead.
  const withoutCustomDeptPrefix = decoded.startsWith("custom-department-")
    ? decoded.slice("custom-department-".length)
    : decoded;
  if (/^[a-f0-9]{12,}$/i.test(withoutCustomDeptPrefix)) return "Department";
  return decoded
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

const buildFallbackCrumbs = (pathname: string): Crumb[] => {
  const segments = pathname.split("/").filter(Boolean);
  if (!segments.length) return [];

  return segments.map((segment, index) => ({
    label: toTitleCase(segment),
    path:
      index === segments.length - 1
        ? undefined
        : `/${segments.slice(0, index + 1).join("/")}`,
  }));
};

const BreadCrumbComponent = ({ hasTenantRole = false }: { hasTenantRole?: boolean }) => {
  const location = useLocation();
  const navigate = useNavigate();

  const searchParams = new URLSearchParams(location.search);

  const matchedConfig = BREADCRUMB_MATCHERS.find((matcher) => {
    const end = matcher.end !== false;
    const pathMatch = Boolean(
      matchPath({ path: matcher.pattern, end }, location.pathname),
    );
    if (!pathMatch) return false;
    if (matcher.fromSection) {
      return (
        (location.state as Record<string, unknown>)?.fromSection ===
        matcher.fromSection
      );
    }
    return true;
  });

  const tenantModuleCrumbs = TENANT_BREADCRUMB_MATCHERS.find(({ pattern }) =>
    matchPath(pattern, location.pathname),
  )?.crumbs;
  const isTenantProfile = hasTenantRole && matchPath({ path: "/profile", end: false }, location.pathname);
  const tenantBreadcrumbs = tenantModuleCrumbs ??
    (isTenantProfile && matchedConfig ? [TENANT_PANEL_CRUMB, ...matchedConfig.crumbs] : undefined);
  const queryParamEntries = tenantBreadcrumbs ? [] : Array.from(searchParams.entries());
  const routeState = (location.state as Record<string, unknown>) || {};
  let breadcrumbs =
    tenantBreadcrumbs ?? matchedConfig?.crumbs ?? buildFallbackCrumbs(location.pathname);
  const dynamicDepartmentLabel = String(
    routeState.departmentLabel || "",
  ).trim();
  const dynamicDepartmentId = String(routeState.departmentId || "").trim();
  const dynamicTenantCompanyLabel = String(
    routeState.tenantCompanyName || routeState.companyName || "",
  ).trim();
  const isTenantCompanyDetailPath = Boolean(
    matchPath(
      {
        path: "/department-accesses/:departmentId/tenant-companies/:id",
        end: true,
      },
      location.pathname,
    ),
  );

  if (
    isTenantCompanyDetailPath &&
    dynamicTenantCompanyLabel &&
    breadcrumbs.length > 0
  ) {
    breadcrumbs = breadcrumbs.map((crumb, index) =>
      index === breadcrumbs.length - 1
        ? { ...crumb, label: dynamicTenantCompanyLabel }
        : crumb,
    );
  }

  // CustomerSupportDashboard's two module cards both land on the same list
  // route and tell it which tab to open via navigation state — mirror that
  // choice in the last crumb instead of always showing "Issues Raised".
  if (
    location.pathname === "/common-modules/customer-support/list" &&
    routeState.tab === "resolved" &&
    breadcrumbs.length > 0
  ) {
    breadcrumbs = breadcrumbs.map((crumb, index) =>
      index === breadcrumbs.length - 1
        ? { ...crumb, label: "Resolved Issues" }
        : crumb,
    );
  }

  if (
    location.pathname === "/common-modules/attendance/manage" &&
    breadcrumbs.length > 0
  ) {
    const attendanceLabels: Record<string, string> = {
      "my-attendance": "My Attendance",
      "team-attendance": "Team Attendance",
      corrections: "Attendance Corrections",
    };
    const label =
      attendanceLabels[String(searchParams.get("tab") || "my-attendance")] ||
      "My Attendance";
    breadcrumbs = breadcrumbs.map((crumb, index) =>
      index === breadcrumbs.length - 1 ? { ...crumb, label } : crumb,
    );
  }

  if (
    location.pathname === "/common-modules/leave-requests/manage" &&
    breadcrumbs.length > 0
  ) {
    const leaveLabels: Record<string, string> = {
      "my-leaves": "My Leaves",
      "leave-requests": "Approval Queue",
      "assigned-dept-leaves": "Assigned Department Leaves",
      "company-leaves": "Company Leaves",
    };
    const label =
      leaveLabels[String(searchParams.get("tab") || "my-leaves")] ||
      "My Leaves";
    breadcrumbs = breadcrumbs.map((crumb, index) =>
      index === breadcrumbs.length - 1 ? { ...crumb, label } : crumb,
    );
  }

  if (
    routeState.fromSection === "department-accesses" &&
    dynamicDepartmentLabel &&
    breadcrumbs.length > 0 &&
    location.pathname !== "/department-accesses"
  ) {
    const departmentPath = dynamicDepartmentId
      ? `/department-accesses/${dynamicDepartmentId}`
      : undefined;
    const departmentCrumbState = {
      fromSection: "department-accesses",
      departmentId: dynamicDepartmentId,
      departmentLabel: dynamicDepartmentLabel,
    };
    breadcrumbs = [
      {
        label: SECTION_LABELS.departmentAccesses,
        path: "/department-accesses",
      },
      {
        label: dynamicDepartmentLabel,
        path: location.pathname === departmentPath ? undefined : departmentPath,
        state:
          location.pathname === departmentPath
            ? undefined
            : departmentCrumbState,
      },
      ...(location.pathname === departmentPath
        ? []
        : [{ label: breadcrumbs[breadcrumbs.length - 1].label }]),
    ];
  }

  // VisitorsWorkspaceDashboard's module cards all resolve to the same route
  // with a different ?tab= query param — label the last crumb to match
  // whichever tab is actually open instead of a generic "Daily Visitors".
  const isVisitorManagementListPath =
    location.pathname === "/visitors/visitor-management";
  if (isVisitorManagementListPath && breadcrumbs.length > 0) {
    const visitorTab = searchParams.get("tab");
    const visitorTabLabels: Record<string, string> = {
      daily: "Daily Visitors",
      history: "Visitor History",
      bookings: "Bookings",
      clients: "Clients",
    };
    const label =
      visitorTabLabels[String(visitorTab || "daily")] || "Daily Visitors";
    breadcrumbs = breadcrumbs.map((crumb, index) =>
      index === breadcrumbs.length - 1 ? { ...crumb, label } : crumb,
    );
  }

  if (
    location.pathname === "/common-modules/tickets/list" &&
    breadcrumbs.length > 0
  ) {
    const ticketTab = searchParams.get("tab");
    const ticketTabLabels: Record<string, string> = {
      queue: "Ticket Queue",
      my_assigned: "Assigned Tickets",
      my_raised: "Raised Tickets",
      tenant_company: "Tenant Company Tickets",
    };
    const label =
      String(routeState.moduleTitle || "").trim() ||
      ticketTabLabels[String(ticketTab || "queue")] ||
      "Ticket Queue";
    breadcrumbs = breadcrumbs.map((crumb, index) =>
      index === breadcrumbs.length - 1 ? { ...crumb, label } : crumb,
    );
  }

  if (
    location.pathname === "/common-modules/meeting-room-booking/list" &&
    breadcrumbs.length > 0
  ) {
    const meetingModule = searchParams.get("module");
    const meetingModuleLabels: Record<string, string> = {
      my_bookings: "My Bookings",
      internal_booking: "Internal Booking",
      external_booking: "External Booking",
      tenant_bookings: "Tenant Bookings",
    };
    const label =
      String(routeState.moduleTitle || "").trim() ||
      meetingModuleLabels[String(meetingModule || "my_bookings")] ||
      "My Bookings";
    breadcrumbs = breadcrumbs.map((crumb, index) =>
      index === breadcrumbs.length - 1 ? { ...crumb, label } : crumb,
    );
  }

  if (
    location.pathname === "/common-modules/cafe-orders/list" &&
    breadcrumbs.length > 0
  ) {
    const cafeTab = searchParams.get("tab");
    const cafeTabLabels: Record<string, string> = {
      live: "Live Tables",
      reservations: "Reservations",
      insights: "Insights",
      history: "Order History",
    };
    const label =
      String(routeState.moduleTitle || "").trim() ||
      cafeTabLabels[String(cafeTab || "live")] ||
      "Live Tables";
    breadcrumbs = breadcrumbs.map((crumb, index) =>
      index === breadcrumbs.length - 1 ? { ...crumb, label } : crumb,
    );
  }

  if (
    location.pathname === "/common-modules/hostel-booking/list" &&
    breadcrumbs.length > 0
  ) {
    const hostelTab = searchParams.get("tab");
    const hostelTabLabels: Record<string, string> = {
      availability: "Availability",
      reservations: "Reservations",
      guests: "Current Guests",
      history: "Booking History",
    };
    const label =
      String(routeState.moduleTitle || "").trim() ||
      hostelTabLabels[String(hostelTab || "availability")] ||
      "Availability";
    breadcrumbs = breadcrumbs.map((crumb, index) =>
      index === breadcrumbs.length - 1 ? { ...crumb, label } : crumb,
    );
  }

  if (
    location.pathname === "/common-modules/room-booking/list" &&
    breadcrumbs.length > 0
  ) {
    const roomTab = searchParams.get("tab");
    const roomTabLabels: Record<string, string> = {
      availability: "Availability",
      reservations: "Reservations",
      guests: "Current Residents",
      history: "Booking History",
    };
    const label =
      String(routeState.moduleTitle || "").trim() ||
      roomTabLabels[String(roomTab || "availability")] ||
      "Availability";
    breadcrumbs = breadcrumbs.map((crumb, index) =>
      index === breadcrumbs.length - 1 ? { ...crumb, label } : crumb,
    );
  }

  // Modules opened from the Add-Ons page keep Add-Ons as their back link
  // instead of the module's home-section trail. Not on the Add-Ons page
  // itself, where that would duplicate its own crumb.
  if (
    !tenantBreadcrumbs &&
    routeState.fromSection === "add-ons" &&
    breadcrumbs.length > 0 &&
    location.pathname !== "/module-sections/add-ons"
  ) {
    breadcrumbs = [
      { label: SECTION_LABELS.addOns, path: "/module-sections/add-ons" },
      { label: breadcrumbs[breadcrumbs.length - 1].label },
    ];
  }

  const moduleSectionLabels: Record<string, Record<string, string>> = {
    "/department-accesses/finance-department/expenses-budget": {
      estimated: "Projected Annual Budget",
      extra: "Extra Budget Requests",
      ledger: "Expense History & Invoices",
    },
    "/department-accesses/finance-department/billing-payments": {
      tenant: "Tenant Security Deposits",
      rent: "Tenant Rent",
      virtualOffice: "Virtual Office",
      workation: "Workation Revenue",
      alternateRevenue: "Alternate Revenue",
      bookings: "Meeting Room Bookings",
      payroll: "Payroll",
      extraCredits: "Extra Credit Requests",
      history: "Transaction History",
    },
    "/department-accesses/finance-department/accounting": {
      ledger: "General Ledger",
      departments: "Department Review",
      pnl: "Profit & Loss",
    },
    "/department-accesses/finance-department/cashflow": {
      ledger: "Cashflow Ledger",
      calendar: "Payment Calendar",
      "by-unit": "Cash Out by Property / Unit",
    },
    "/department-accesses/maintenance-department/repair-logs": {
      "team-active": "Team Active Logs",
      "my-work": "My Work",
      history: "History",
    },
    "/department-accesses/maintenance-department/amc-scheduler": {
      schedules: "Master AMC Schedule",
      alerts: "Upcoming Alerts",
    },
    "/department-accesses/it-department/repair-logs": {
      active: "Active Logs",
      "my-work": "My Work",
      history: "History",
    },
    "/plan-billing": {
      modules: "Included Modules",
      payments: "Payment History",
    },
  };
  for (const [base, labels] of Object.entries(moduleSectionLabels)) {
    const sectionMatch = matchPath({ path: `${base}/:section`, end: true }, location.pathname);
    const sectionLabel = sectionMatch?.params.section ? labels[sectionMatch.params.section] : undefined;
    if (sectionLabel && breadcrumbs.length > 0) {
      breadcrumbs = breadcrumbs.map((crumb, index) => index === breadcrumbs.length - 1 ? { ...crumb, label: sectionLabel } : crumb);
      break;
    }
  }

  const breadcrumbsToRender = breadcrumbs.map((crumb, index) => {
    const isCurrent = index === breadcrumbs.length - 1;
    if (tenantBreadcrumbs && !isCurrent && crumb.path) {
      return (
        <Link key={crumb.path} component={RouterLink} to={crumb.path} underline="hover" color="inherit">
          {crumb.label}
        </Link>
      );
    }

    return isCurrent || !crumb.path ? (
      <Typography key={`${crumb.label}-${index}`} color="text.primary" aria-current={tenantBreadcrumbs && isCurrent ? "page" : undefined}>
        {crumb.label}
      </Typography>
    ) : (
      <Link
        key={`${crumb.label}-${index}`}
        underline="hover"
        color="inherit"
        onClick={() =>
          navigate(
            crumb.path!,
            crumb.state ? { state: crumb.state } : undefined,
          )
        }
        style={{ cursor: "pointer" }}
      >
        {crumb.label}
      </Link>
    );
  });

  const modeParam = searchParams.get("mode");
  queryParamEntries.forEach(([key, value], index) => {
    if (key === "mode") return;
    // Already represented as the last crumb's label above — skip so it
    // isn't duplicated as a trailing raw chip (e.g. "daily").
    if (
      (key === "tab" &&
        (isVisitorManagementListPath ||
          location.pathname === "/common-modules/tickets/list" ||
          location.pathname === "/common-modules/attendance/manage" ||
          location.pathname === "/common-modules/leave-requests/manage")) ||
      (key === "module" &&
        location.pathname === "/common-modules/meeting-room-booking/list") ||
      (key === "tab" &&
        (location.pathname === "/common-modules/cafe-orders/list" ||
          location.pathname === "/common-modules/hostel-booking/list" ||
          location.pathname === "/common-modules/room-booking/list"))
    )
      return;
    breadcrumbsToRender.push(
      <Typography key={`param-${index}-${key}`} color="text.primary">
        {value}
      </Typography>,
    );
  });

  if (!tenantBreadcrumbs && modeParam === "add") {
    breadcrumbsToRender.push(
      <Typography key="mode-add" color="text.primary">
        Add Employee
      </Typography>,
    );
  }

  const parentCrumb = breadcrumbs.slice(0, -1).reverse().find((crumb) => crumb.path);

  return (
    <div className="flex items-center gap-2.5 rounded-xl">
      {parentCrumb ? (
        <button
          type="button"
          onClick={() => navigate(parentCrumb.path!, parentCrumb.state ? { state: parentCrumb.state } : undefined)}
          aria-label={`Back to ${parentCrumb.label}`}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-blue-100 bg-blue-50 text-[#2563EB] active:bg-blue-100 lg:hidden"
        >
          <ArrowLeft size={17} />
        </button>
      ) : null}
      <Breadcrumbs
        className="min-w-0"
        separator=">"
        aria-label="breadcrumb"
        sx={{
          "& .MuiBreadcrumbs-li, & .MuiBreadcrumbs-li .MuiTypography-root, & .MuiBreadcrumbs-li a":
            {
              fontSize: "0.875rem !important",
              fontFamily: "Poppins-SemiBold, sans-serif !important",
            },
          // Below lg the trail stays on one line: parents shorten, the current page keeps its room.
          "@media not all and (min-width: 1024px)": {
            "& .MuiBreadcrumbs-ol": { flexWrap: "nowrap" },
            "& .MuiBreadcrumbs-li": { minWidth: 0 },
            "& .MuiBreadcrumbs-li:last-of-type": { flexShrink: 0, maxWidth: "65%" },
            "& .MuiBreadcrumbs-li > *": {
              display: "block",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            },
            "& .MuiBreadcrumbs-li, & .MuiBreadcrumbs-li .MuiTypography-root, & .MuiBreadcrumbs-li a":
              { fontSize: "0.8125rem !important" },
          },
        }}
      >
        {breadcrumbsToRender}
      </Breadcrumbs>
    </div>
  );
};

export default BreadCrumbComponent;
