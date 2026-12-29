import { getProfessionalPageTour } from "./professionalPageTours";
import { financeUnitScopeStep } from "./financePageTours";
import type { BasicPageTour, BasicPageTourStep } from "./basicPageTours";

interface CustomTourRoute extends BasicPageTour {
  matches: (pathname: string) => boolean;
}

const CUSTOM_TOUR_VERSION = 1;

const exact = (path: string) => (pathname: string) =>
  pathname === path || pathname === `${path}/`;

// Overrides for Professional tours whose copy states a Professional-only
// fact (a numeric limit, a restricted department set, a filter that's absent
// on Professional but present on Custom) that a plain word swap would get
// wrong. Everything not listed here reuses the matching Professional tour
// via customCopy() below.
const CUSTOM_PAGE_TOURS: CustomTourRoute[] = [
  {
    id: "custom-organization",
    version: 7,
    title: "Organization management",
    description: "Manage Custom-plan platform users and your workspace's full department structure.",
    introSelector: '[data-tour="organization-header"]',
    replayHint: true,
    steps: [
      { selector: '[data-tour="organization-unit-scope"]', title: "Unit selector", description: "Appears when a founder or super admin belongs to more than one unit. Pick one unit to review and manage its users and departments without switching session, or All Units to read every unit together with a Unit column. In All Units the access switches and row actions stay off, and Add User is disabled, because a change must land on one unit." },
      { selector: '[data-tour="organization-tabs"]', title: "Platform users and departments", description: "Platform Users holds every member, invitation, role, and access control. Departments opens the full department structure for managers, members, and module assignments. The Custom plan has no fixed user cap — access is controlled by role permissions." },
      { selector: '[data-tour="organization-stats"]', title: "Totals for the open tab", description: "On Platform Users these cards count Total Platform Users, Enabled users, Disabled users, and Total Depts. On Departments the same row switches to Total Departments, Managers Assigned, Need Manager, and Total Members." },
      { selector: '[data-tour="organization-create-department"]', title: "Create a department", description: "Select Create Department to define a new workspace department — set its name, describe its responsibility, and pick the core modules its manager will receive alongside the common modules. This control appears while the Departments tab is open." },
      { selector: '[data-tour="organization-departments-grid"]', title: "Department cards", description: "Each card shows the department, its core modules, the assigned manager, and its member count. Select a card to open its detail and manage the roster." },
      { selector: '[data-tour="organization-status-filters"]', title: "Filter onboarding status", description: "Separate invited, registered, pending, joined, or disabled members so you can follow onboarding and account access." },
      { selector: '[data-tour="organization-search"]', title: "Search platform users", description: "Find a member by name, email address, or other details shown in the list." },
      { selector: '[data-tour="organization-department-filter"]', title: "Filter by department or role", description: "Narrow the member list to a single department or to one workspace role such as Super Admin, Admin, Manager, or Employee." },
      { selector: '[data-tour="organization-add-user"]', title: "Add a platform user", description: "Open the member form, choose an available role and department access, then send the invitation." },
      { selector: '[data-tour="organization-members-table"]', title: "Member records and access", description: "Review identity, role, departments, status, and access. Authorized users can toggle account access and open View Details for the complete member record.", side: "top" },
    ],
    matches: (path) => /^\/core-modules\/organization-management\/(?:list|users|departments)\/?$/.test(path),
  },
  {
    id: "custom-calendar-dashboard",
    version: 1,
    title: "Calendar dashboard",
    description: "Your Calendar card opens this overview of everything scheduled in the workspace. This tour covers the schedule totals, the month view opened from here, and each breakdown below.",
    introSelector: '[data-tour="calendar-dashboard-banner"]',
    steps: [
      { selector: '[data-tour="calendar-dashboard-stats"]', title: "Schedule totals", description: "Eight totals summarize the calendar items you can see: total schedule, today, the next seven days, invites awaiting your response, bookings, tasks, tickets, and collaborative items with attendees." },
      { selector: '[data-tour="calendar-dashboard-modules"]', title: "Open the monthly calendar", description: "The Calendar card opens the full month view, where events can be filtered, opened for their details, and created on any future date." },
      { selector: '[data-tour="calendar-dashboard-trend"]', title: "Schedule trend", description: "How many calendar items were recorded in each of the last six months, so a filling schedule is easy to spot." },
      { selector: '[data-tour="calendar-dashboard-event-mix"]', title: "Event mix", description: "The visible calendar items grouped by their source — bookings, tasks, tickets, leave, holidays, company events, and personal events." },
      { selector: '[data-tour="calendar-dashboard-status"]', title: "Schedule status", description: "The same items grouped by their latest recorded status. Items with no status recorded are counted as Scheduled." },
      { selector: '[data-tour="calendar-dashboard-agenda"]', title: "Upcoming agenda", description: "The next ten commitments from today onwards in date and time order, each with its type, date, time and status. Where no location is recorded, the room or department is shown instead.", side: "top" },
    ],
    matches: exact("/common-modules/calendar"),
  },
  {
    id: "custom-calendar",
    version: 2,
    title: "Calendar",
    description: "The monthly calendar unifies bookings, tickets, tasks, leave, company events, holidays and the events you create. This tour covers the summary cards, navigation, filters, the month grid, and the upcoming list.",
    introSelector: '[data-tour="calendar-header"]',
    steps: [
      { selector: '[data-tour="calendar-summary"]', title: "Calendar summary", description: "Five cards count what is on the calendar — Holidays, Bookings, Tasks, Tickets and Events — for everything your access and the workspace plan include." },
      { selector: '[data-tour="calendar-month-nav"]', title: "Move between months", description: "Step through months with the arrows, or pick a month and year from the dropdowns. Today returns straight to the current month." },
      { selector: '[data-tour="calendar-search"]', title: "Search events", description: "Filter the visible events by title, description, location, room, department, status, priority, or the people involved." },
      { selector: '[data-tour="calendar-filters"]', title: "Filter event types", description: "Show everything, or limit the month to Bookings, Tasks, Tickets, Events, My Events — the entries you create yourself — or Holiday." },
      { selector: '[data-tour="calendar-legend"]', title: "Colour legend", description: "Every event type has its own colour on the calendar, and the legend names the ones currently in view." },
      { selector: '[data-tour="calendar-grid"]', title: "The month grid", description: "Each day shows up to two events, and +N more opens the full list for that day. Select a future date to create an event for it, or select an event to open its details. Today is highlighted, and past dates cannot be booked." },
      { selector: '[data-tour="calendar-upcoming"]', title: "Upcoming this month", description: "Everything still ahead in the visible month with its type, priority, time, date and location, plus each invitee's response on bookings. Select an item for the full details, where a pending booking or personal-event invitation can be accepted or declined." },
    ],
    matches: exact("/common-modules/calendar/manage"),
  },
  {
    id: "custom-tasks",
    version: CUSTOM_TOUR_VERSION,
    title: "Tasks",
    description: "Delegate work across your workspace's full department structure and follow every task from assignment through acceptance, execution, completion, and approval.",
    steps: [
      { selector: '[data-tour="tasks-page-tabs"]', title: "Task queues", description: "My Tasks opens first with everything assigned to you personally. Department Tasks collects work routed to the departments you manage or belong to, and leadership roles also see the tasks they raised for others. Employees see the My Tasks queue only." },
      { selector: '[data-tour="tasks-page-summary"]', title: "Counts at a glance", description: "The cards total every task in the active queue and break them down by Pending, In Progress, and Resolved / Done so the state of the workload is readable instantly." },
      { selector: '[data-tour="tasks-page-status-filter"]', title: "Filter by status", description: "Focus the queue on All, Pending, In Progress, Completed, or Approved tasks without leaving the tab." },
      { selector: '[data-tour="tasks-page-search"]', title: "Search tasks", description: "Find tasks by their title or by the people involved — results narrow as you type." },
      { selector: '[data-tour="tasks-page-department-filter"]', title: "Filter by department", description: "Narrow the queue to one department. On the Custom plan every department you have created is available here." },
      { selector: '[data-tour="tasks-page-assign-btn"]', title: "Assign a new task", description: "Opens the Delegate Task form. Choose Standard Execution for direct work or Formal Approval Request when sign-off is needed first, write the title and detailed instructions, route it to a department, optionally pick a specific assignee, set the deadline, and attach reference files." },
      { selector: '[data-tour="tasks-page-table"]', title: "Task list and full workflow", description: "Each row shows type and department, who raised and who received it, priority with live progress, due date, and an overdue warning. Open any task to read instructions, accept it, update progress as work advances, complete it with a note and attachments, comment for clarification, and approve or reject formal approval requests.", side: "top" },
    ],
    matches: exact("/common-modules/tasks"),
  },
  {
    id: "custom-dashboard",
    version: CUSTOM_TOUR_VERSION,
    title: "Custom dashboard",
    description: "Review every module enabled for your Custom-plan workspace, its live operational numbers, direct shortcuts, and trends from one overview.",
    steps: [
      { selector: '[data-tour="sidebar"]', title: "Your workspace navigation", description: "Use the sidebar to move between the modules available to your Custom-plan role. Other page tours will focus only on their own functionality." },
      { selector: '[data-tour="breadcrumb"]', title: "Your current location", description: "The breadcrumb shows the active workspace section and page." },
      { selector: '[data-tour="workspace-switcher"]', title: "Switch workspaces", description: "If you belong to multiple workspaces, switch here. Your automatic guides are remembered across all of your units." },
      { selector: '[data-notification-trigger]', title: "Unit notifications", description: "Open notifications to review recent activity and updates requiring attention." },
      { selector: '[data-tour="custom-attendance"]', title: "Clock in and out", description: "Log your attendance for the day directly from the dashboard." },
      { selector: '[data-tour="custom-overview"]', title: "Founder overview", description: "Live, actionable numbers for the core modules your workspace uses most — tenants, bookings, tickets, visitors, leads, and leave requests. Select a card to open its complete module." },
      { selector: '[data-tour="custom-finance-snapshot"]', title: "Financial snapshot", description: "Booking revenue, security deposits, and payroll or booking status in one row, linking straight into Billing & Payments." },
      { selector: '[data-tour="custom-team-status"]', title: "Team status and visitors", description: "Team Live Status shows who is currently working, and Recent Visitors with Visitor Type summarizes today's foot traffic." },
      { selector: '[data-tour="custom-quick-links"]', title: "Quick Links", description: "Direct shortcuts into every module enabled for your workspace, built automatically from your actual module access." },
      { selector: '[data-tour="custom-profile"]', title: "Profile", description: "Jump to your personal profile, company profile, or password settings." },
      { selector: '[data-tour="custom-status-charts"]', title: "Status breakdown", description: "Tenant, booking, and ticket status charts show how work is distributed across each stage." },
      { selector: '[data-tour="custom-bookings-tickets"]', title: "Bookings and tickets activity", description: "Recent Bookings and Recent Tickets list the latest activity, and View all opens the complete module for each." },
      { selector: '[data-tour="custom-leads"]', title: "Lead activity", description: "Recent Leads tracks the latest website enquiries and View all opens the complete Website Leads page. Lead Status summarizes new versus contacted leads." },
      { selector: '[data-tour="custom-leave-requests"]', title: "Leave request activity", description: "Recent Leave Requests tracks pending time-off and View all opens the complete Leave Requests page. Leave Status summarizes pending, approved, and rejected requests." },
      { selector: '[data-tour="custom-tenants"]', title: "Tenant activity", description: "Recent Tenants lists the latest companies, and an expiry alert appears here when any agreement is nearing its end so it can be reviewed and renewed in time." },
      { selector: '[data-tour="custom-booking-trend"]', title: "Monthly booking trend", description: "Compare meeting-room booking volume across the current financial year." },
      { selector: '[data-tour="custom-ticket-trend"]', title: "Monthly ticket trend", description: "Review how customer-support ticket volume changes month by month." },
      { selector: '[data-tour="custom-tenant-trend"]', title: "Monthly tenant trend", description: "Track tenant-company activity across the financial year." },
    ],
    matches: exact("/dashboard"),
  },
  {
    id: "custom-finance-department-dashboard",
    version: 2,
    title: "Finance department dashboard",
    description: "The Finance dashboard brings budgets, collections, payroll, accounting and approvals into one working view. This tour walks the totals, the finance modules, the budget and revenue charts, and each ledger below.",
    introSelector: '[data-tour="finance-dept-banner"]',
    steps: [
      financeUnitScopeStep,
      { selector: '[data-tour="finance-dept-stats"]', title: "Finance totals", description: "Eight live cards summarize projected budget, actual spend, budget remaining, revenue collected, receivables pending, deposits received, payroll payable, and the approval queue. Budget figures cover the current financial year. The other cards use the finance records available for the selected unit." },
      { selector: '[data-tour="finance-dept-team"]', title: "Team Live Status", description: "Shows who in Finance is currently clocked in and working, so you can see the department's live coverage at a glance." },
      { selector: '[data-tour="finance-dept-visitors"]', title: "Finance Visitors", description: "Summarizes today's foot traffic for the Finance department — the visitors currently in or expected at the department." },
      { selector: '[data-tour="finance-dept-modules"]', title: "Manage finance operations", description: "Every enabled finance module is available here as a direct entry — Expenses & Budget, Billing & Payments, Accounting, Landlord Payables, Statutory Payments, Cashflow & Calendar, Vendors & Payables, Client Invoices, and Finance Insights. The grid follows the plan and your department access." },
      { selector: '[data-tour="finance-dept-budget"]', title: "Workspace budget", description: "Compares projected and actual spending for every approved department plan in the current financial year. Expenses & Budget opens the full module to review or act on the plans." },
      { selector: '[data-tour="finance-dept-revenue-trend"]', title: "Revenue collection trend", description: "Collected revenue from the finance ledger and confirmed revenue entries over the last twelve months, so collection momentum is easy to read." },
      { selector: '[data-tour="finance-dept-revenue-sources"]', title: "Revenue sources", description: "Collected entries grouped by their source, category, or vertical, showing which finance lines bring the most money in." },
      { selector: '[data-tour="finance-dept-rent-status"]', title: "Rent collection status", description: "Tenant and virtual-office rent cycles split between paid and pending, so the outstanding rent book is visible at a glance." },
      { selector: '[data-tour="finance-dept-payroll-status"]', title: "Payroll status", description: "Employees in the current payroll cycle grouped by whether their pay is processed or still pending." },
      { selector: '[data-tour="finance-dept-recent-revenue"]', title: "Recent revenue entries", description: "The latest ledger and manual revenue activity with source, amount, date, and status." },
      { selector: '[data-tour="finance-dept-receivables"]', title: "Outstanding receivables", description: "The latest tenant and virtual-office rent cycles still to collect, with their amount, due or paid date, and status." },
      { selector: '[data-tour="finance-dept-payroll-cycle"]', title: "Current payroll cycle", description: "Each employee's net payable and payment processing state for the cycle in view." },
      { selector: '[data-tour="finance-dept-control"]', title: "Finance control snapshot", description: "Quick operational checks for the finance team — approved department plans, security deposits paid, budget utilization, and active rent cycles.", side: "top" },
    ],
    matches: exact("/department-accesses/finance-department"),
  },
  {
    id: "custom-finance-expenses-budget",
    version: 1,
    title: "Expenses & Budget dashboard",
    description: "Plan department budgets, follow approvals, and audit actual spending against what was projected. This tour walks the budget totals, the working areas, and every chart and utilisation table.",
    introSelector: '[data-tour="finance-expenses-banner"]',
    steps: [
      financeUnitScopeStep,
      { selector: '[data-tour="finance-expenses-stats"]', title: "Budget totals", description: "Eight cards summarize projected budget, actual spend, budget remaining, departments with plans, annual requests, extra requests, requests awaiting approval, and spent entries still missing an invoice." },
      { selector: '[data-tour="finance-expenses-modules"]', title: "Expenses & Budget modules", description: "Projected Annual Budget holds the department annual plans and monthly projections. Extra Budget Requests is the approval area for additional funding, and Expense History & Invoices tracks actual spend, payment state, and attachments." },
      { selector: '[data-tour="finance-expenses-budget-control"]', title: "Department budget control", description: "Projected against actual spending for every department plan, so the department carrying spend pressure stands out immediately." },
      { selector: '[data-tour="finance-expenses-decisions"]', title: "Request decisions", description: "Annual and extra-budget requests grouped by finance outcome — approved, pending, and rejected — for the selected scope." },
      { text: "Projected vs actual spend by unit", exactText: true, title: "Compare units", description: "Shown when All Units is selected. Compare projected and actual spend for each unit, with each unit's share of total spend beside it." },
      { selector: '[data-tour="finance-expenses-utilisation"]', title: "Department utilisation", description: "One row per department with projected, actual, remaining, expense-entry count, and percentage used. Open a module above to work with the full records, filters, and invoices.", side: "top" },
    ],
    matches: exact("/department-accesses/finance-department/expenses-budget"),
  },
  {
    id: "custom-finance-billing-payments",
    version: 1,
    title: "Billing & Payments dashboard",
    description: "Track deposits, rent, payroll, booking invoices, tenant credit top-ups, and collections from one live control surface. This tour walks the totals, the billing modules, and every status chart and activity ledger.",
    introSelector: '[data-tour="finance-billing-banner"]',
    steps: [
      financeUnitScopeStep,
      { selector: '[data-tour="finance-billing-stats"]', title: "Billing totals", description: "Eight cards summarize deposits paid, rent outstanding, revenue received, payroll payable, payroll processed, booking invoices awaiting action, tenant credit requests, and the recent transaction count." },
      { selector: '[data-tour="finance-billing-modules"]', title: "Billing & Payments modules", description: "Each working tab is a direct entry: tenant security deposits, tenant rent, virtual office, workation revenue, alternate revenue, meeting-room bookings, WoNo payout revenue for hostel, co-living, café, and day-pass bookings, payroll, extra credit requests, and transaction history." },
      { selector: '[data-tour="finance-billing-collection"]', title: "Six-month collection activity", description: "Received and pending values across revenue and rent records for the last six months, so the collection gap is visible month by month." },
      { selector: '[data-tour="finance-billing-payment-status"]', title: "Payment workflow status", description: "Billing records grouped as settled, needing attention, and failed or overdue so follow-up work is easy to prioritize." },
      { selector: '[data-tour="finance-billing-rent-status"]', title: "Rent collection status", description: "Tenant and virtual-office rent cycles split between paid and pending." },
      { selector: '[data-tour="finance-billing-payroll-status"]', title: "Payroll payment status", description: "Current-cycle employees grouped by whether their salary has been processed or is still pending." },
      { text: "Collected vs outstanding by unit", exactText: true, title: "Compare units", description: "Shown when All Units is selected. Compare collected and outstanding amounts for each unit, with each unit's share of collections beside it." },
      { selector: '[data-tour="finance-billing-recent"]', title: "Recent billing activity", description: "The latest collection, invoice, booking, and rent records with account, type, amount, date, and settlement status.", side: "top" },
    ],
    matches: exact("/department-accesses/finance-department/billing-payments"),
  },
  {
    id: "custom-finance-accounting",
    version: 1,
    title: "Accounting dashboard",
    description: "A reconciled view of revenue, expenses, department spend, payroll cost, and profit performance. This tour walks the headline numbers, the ledger modules, and the charts and entries below.",
    introSelector: '[data-tour="finance-accounting-banner"]',
    steps: [
      financeUnitScopeStep,
      { selector: '[data-tour="finance-accounting-stats"]', title: "Accounting totals", description: "Eight cards summarize revenue, expenses, net profit, margin, ledger entries, payroll expense, department spend, and pending payables. The figures come from posted finance records." },
      { selector: '[data-tour="finance-accounting-modules"]', title: "Accounting modules", description: "General Ledger lists income and expense entries with their source. Department Review compares allocated budgets, spend, and utilisation. Profit & Loss explains revenue, COGS, OPEX, margin, and net profit." },
      { selector: '[data-tour="finance-accounting-trend"]', title: "Monthly revenue and expenses", description: "Twelve months of accounting movement from posted finance records, with revenue and expenses side by side." },
      { selector: '[data-tour="finance-accounting-entry-mix"]', title: "Entry mix", description: "The ledger split between income and expense postings, so the balance of entries is visible at a glance." },
      { selector: '[data-tour="finance-accounting-departments"]', title: "Department budget position", description: "Projected against actual spend for the busiest department plans." },
      { text: "Projected vs actual spend by unit", exactText: true, title: "Compare units", description: "Shown when All Units is selected. Compare projected and actual spend for each unit, with each unit's share of total spend beside it." },
      { selector: '[data-tour="finance-accounting-recent"]', title: "Recent ledger activity", description: "The latest posted income and expense entries with source, type, account, amount, and date.", side: "top" },
    ],
    matches: exact("/department-accesses/finance-department/accounting"),
  },
  {
    id: "custom-finance-landlord-payables",
    version: 1,
    title: "Landlord Payables dashboard",
    description: "Track the rent the workspace owes to property owners — commitments, settlements, deposits held, and leases nearing expiry. This tour covers the totals, the registers, and the obligation charts below.",
    introSelector: '[data-tour="finance-landlord-banner"]',
    steps: [
      financeUnitScopeStep,
      { selector: '[data-tour="finance-landlord-stats"]', title: "Payables totals", description: "Eight cards summarize active landlords, the monthly rent commitment, what has been paid this month, pending payables, deposits held, agreements expiring within 60 days, overdue value, and open rent months." },
      { selector: '[data-tour="finance-landlord-modules"]', title: "Landlord Payables modules", description: "Rent Payables Ledger raises monthly rent, records part payments, and voids mistakes with a reason. Landlords & Leases is the owner master with rent, deposit, due day, and the agreement window." },
      { selector: '[data-tour="finance-landlord-committed"]', title: "Committed versus paid rent", description: "Every lease's raised obligation against what has actually been settled, for the largest landlords." },
      { selector: '[data-tour="finance-landlord-status"]', title: "Payable status", description: "Rent months grouped as paid, partially paid, due, and overdue, so the outstanding rent book is easy to read." },
      { selector: '[data-tour="finance-landlord-obligations"]', title: "Upcoming and overdue obligations", description: "Open rent months ordered by due date with the balance still to pay and a status flag. Open the ledger module above to record a payment or void a row.", side: "top" },
    ],
    matches: exact("/department-accesses/finance-department/landlord-payables"),
  },
  {
    id: "custom-finance-statutory-payments",
    version: 1,
    title: "Statutory & Compliance dashboard",
    description: "Track statutory filings, compliance documents, agreement expiry, and audit activity. This tour walks the filing totals, the registers, and every compliance chart and deadline below.",
    introSelector: '[data-tour="finance-statutory-banner"]',
    steps: [
      financeUnitScopeStep,
      { selector: '[data-tour="finance-statutory-stats"]', title: "Compliance totals", description: "Seven cards summarize pending and overdue filings, statutory paid this year, the agreement vault, audit events, payments missing a challan reference, and leases expiring within 90 days." },
      { selector: '[data-tour="finance-statutory-modules"]', title: "Statutory & Compliance modules", description: "Statutory Filings holds GST, TDS, PF, ESI, and PT obligations with challan references. Compliance Documents keeps registrations, PAN, GST, and TDS records. Agreement Vault holds tenant leases and landlord agreements, and Audit Activity Trail shows who recorded, paid, voided, or cancelled a record." },
      { selector: '[data-tour="finance-statutory-outflow"]', title: "Statutory outflow by type", description: "Settled filings against obligations still open, split by each statutory head." },
      { selector: '[data-tour="finance-statutory-status"]', title: "Filing compliance status", description: "Every obligation grouped as paid or filed, pending, overdue, and cancelled." },
      { selector: '[data-tour="finance-statutory-deadlines"]', title: "Upcoming and overdue deadlines", description: "Open filings ordered by due date so nothing lapses into a penalty. Open the statutory register above to file or pay an obligation.", side: "top" },
    ],
    matches: exact("/department-accesses/finance-department/statutory-payments"),
  },
  {
    id: "custom-finance-cashflow",
    version: 1,
    title: "Cashflow & Calendar dashboard",
    description: "See money in against money out, what is still owed in either direction, and every open due date ahead. This tour walks the cashflow totals, the modules, and the movement, mix, and calendar views.",
    introSelector: '[data-tour="finance-cashflow-banner"]',
    steps: [
      financeUnitScopeStep,
      { selector: '[data-tour="finance-cashflow-stats"]', title: "Cashflow totals", description: "Eight cards summarize cash in and cash out over twelve months, net movement, this month's net, receivables outstanding, landlord outstanding, what is due out in 45 days, and overdue items." },
      { selector: '[data-tour="finance-cashflow-modules"]', title: "Cashflow & Calendar modules", description: "Cashflow Ledger shows month-by-month movement split by source. Payment Calendar lists every open due date in and out with overdue items flagged. Cash Out by Property / Unit shows landlord rent actually paid, grouped by unit." },
      { selector: '[data-tour="finance-cashflow-trend"]', title: "Cash in versus cash out", description: "The last twelve months of recognised money — not promises. The latest bar is the current month so far, so it can still change." },
      { selector: '[data-tour="finance-cashflow-mix"]', title: "What the money leaves for", description: "The outflow mix over the same twelve months: landlord rent, payroll, vendor bills, and statutory payments." },
      { selector: '[data-tour="finance-cashflow-calendar"]', title: "Next 45 days of due dates", description: "Open tenant rent in, and landlord rent, statutory filings, and vendor bills out, soonest first. Overdue rows are highlighted, and the payment calendar module holds the full list.", side: "top" },
    ],
    matches: exact("/department-accesses/finance-department/cashflow"),
  },
  {
    id: "custom-finance-vendors",
    version: 1,
    title: "Vendors & Payables dashboard",
    description: "Know who the workspace buys from, what has been billed, what is settled, and which bills still need payment. This tour covers the vendor totals, the master, and the spend and balance views.",
    introSelector: '[data-tour="finance-vendors-banner"]',
    steps: [
      financeUnitScopeStep,
      { selector: '[data-tour="finance-vendors-stats"]', title: "Vendor totals", description: "Eight cards summarize active vendors, total billed, total paid, outstanding dues, archived vendors, bill payees missing a vendor record, vendors carrying dues, and the total bills recorded." },
      { selector: '[data-tour="finance-vendors-modules"]', title: "Vendors & Payables modules", description: "Vendor Master & Bills Ledger keeps tax, bank, and contact details together with every bill raised against the vendor. Open it to review a vendor's bills, edit its details, or archive it. New vendors and bills are entered with department expenses, not here." },
      { selector: '[data-tour="finance-vendors-spend"]', title: "Top vendors by spend", description: "Billed value against settled value for the eight largest vendors, making the biggest payables obvious." },
      { selector: '[data-tour="finance-vendors-status"]', title: "Payment status", description: "Vendors grouped as fully paid, partly paid, unpaid, and those with no bills yet." },
      { selector: '[data-tour="finance-vendors-outstanding"]', title: "Vendors with an open balance", description: "Largest outstanding vendor payables, highest first, with billed, paid, outstanding, and the last bill date.", side: "top" },
    ],
    matches: exact("/department-accesses/finance-department/vendors"),
  },
  {
    id: "custom-finance-client-invoices",
    version: 1,
    title: "Client Invoices dashboard",
    description: "Manage numbered receivables with tax, ageing, and collections that post to the books as cash arrives. This tour walks the invoice totals, the register, and the collection and status views.",
    introSelector: '[data-tour="finance-invoices-banner"]',
    steps: [
      financeUnitScopeStep,
      { selector: '[data-tour="finance-invoices-stats"]', title: "Invoice totals", description: "Eight cards summarize total invoices, total billed, collected, outstanding receivables, overdue invoices, drafts, partially collected invoices, and the number of customers billed." },
      { selector: '[data-tour="finance-invoices-modules"]', title: "Client Invoices modules", description: "The Invoice Register is the single working area for creating, issuing, and collecting numbered invoices, and for filtering the register by status." },
      { selector: '[data-tour="finance-invoices-billed"]', title: "Billed versus collected", description: "Billed value against collected value for the eight largest customers, so collection lag is visible per client." },
      { selector: '[data-tour="finance-invoices-status"]', title: "Invoice status", description: "Every invoice on the register grouped as paid, partially paid, issued, draft, and cancelled." },
      { selector: '[data-tour="finance-invoices-open"]', title: "Overdue and upcoming invoices", description: "Open invoices ordered by due date with the balance still to collect. Overdue and partially paid rows are flagged; open the register above to record a payment.", side: "top" },
    ],
    matches: exact("/department-accesses/finance-department/client-invoices"),
  },
  {
    id: "custom-finance-insights",
    version: 1,
    title: "Finance Insights dashboard",
    description: "Read the cash-basis operating result month by month, the cost mix, and the money already committed forward. This tour walks the insight totals, the analysis modules, and every trend, mix, and result view.",
    introSelector: '[data-tour="finance-insights-banner"]',
    steps: [
      financeUnitScopeStep,
      { selector: '[data-tour="finance-insights-stats"]', title: "Insight totals", description: "Eight cards summarize revenue and operating cost over twelve months, net operating result, margin, committed money out and in for the next three months, coverage, and the three-month run-rate net." },
      { selector: '[data-tour="finance-insights-modules"]', title: "Finance Insights modules", description: "Each analysis is also a direct entry: P&L Trend, Committed Forecast, Department View, 3-Year Snapshot, Space Metrics, Space Detail, and Utility Meters." },
      { selector: '[data-tour="finance-insights-trend"]', title: "Revenue, cost and net result", description: "Revenue, operating cost, and net result month by month. The subtitle names the best and weakest month in the window." },
      { selector: '[data-tour="finance-insights-mix"]', title: "Where the money goes", description: "The cost mix over the same window, split by the ledger it came from — landlord rent, payroll, vendor bills, and statutory." },
      { selector: '[data-tour="finance-insights-utility"]', title: "Utility billing by month", description: "Computed from sub-meter reading deltas — units used multiplied by the tariff plus the fixed charge — never a typed total." },
      { selector: '[data-tour="finance-insights-table"]', title: "Monthly operating result", description: "The latest ten months with revenue, landlord rent, payroll, vendor bills, result, and margin. Statutory deposits sit in cashflow but are excluded here because they are liabilities, not expenses.", side: "top" },
    ],
    matches: exact("/department-accesses/finance-department/insights"),
  },
  {
    id: "custom-finance-management",
    version: 4,
    autoStart: false,
    title: "Finance Management dashboard",
    description: "Founders get company-wide budget control, approval queues, and department audits; department users get their projected budget, extra requests, and expense history. This tour walks the totals, the finance modules, the comparisons, and the recent requests.",
    introSelector: '[data-tour="finance-management-banner"]',
    steps: [
      financeUnitScopeStep,
      { selector: '[data-tour="finance-management-summary"]', title: "Your finance numbers", description: "Founders see approved budget, actual spend, remaining balance, requests needing action, approved requests, departments audited, and the selected financial year. Department users see their own approved budget, spend, pending extras, and invoice status for the departments they manage." },
      { selector: '[data-tour="finance-management-modules"]', title: "Finance modules", description: "Only the real finance areas are shown. Founders get Approval Center, Extra Budget Requests, and Budget Overview; department users get Projected Budget, Extra Requested, and Expense History. Each card opens its own working page." },
      { selector: '[data-tour="finance-management-unit-comparison"]', title: "Unit comparison", description: "Appears for founders when All Units is selected: approved budget against spend per unit, plus each unit's share of total spend." },
      { selector: '[data-tour="finance-management-charts"]', title: "Live finance trends", description: "Monthly budget versus actual for the selected financial year, and the request workflow donut showing approved, needing action, and rejected requests." },
      { selector: '[data-tour="finance-management-table"]', title: "Department budgets and recent requests", description: "The budget allocation table audits each department's approved budget, spend, utilization, and health. Recent finance requests lists the latest annual and extra-fund submissions with amount and status.", side: "top" },
    ],
    matches: exact("/extra-common-modules/finance-management"),
  },
];

const customCopy = (value: string) =>
  value
    .replace(/Professional-plan/g, "Custom-plan")
    .replace(/Professional plan/g, "Custom plan")
    .replace(/Professional/g, "Custom");

const cloneStep = (step: BasicPageTourStep): BasicPageTourStep => ({
  ...step,
  title: customCopy(step.title),
  description: customCopy(step.description),
});

export const getCustomPageTour = (pathname: string): BasicPageTour | null => {
  const normalizedPath = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;

  const customTour = CUSTOM_PAGE_TOURS.find((tour) => tour.matches(normalizedPath));
  if (customTour) {
    const { matches: _matches, ...tour } = customTour;
    return tour;
  }

  const professionalTour = getProfessionalPageTour(normalizedPath);
  if (!professionalTour) return null;

  return {
    ...professionalTour,
    id: professionalTour.id.replace(/^professional-/, "custom-"),
    title: customCopy(professionalTour.title),
    description: customCopy(professionalTour.description),
    formDescription: professionalTour.formDescription
      ? customCopy(professionalTour.formDescription)
      : undefined,
    recordsDescription: professionalTour.recordsDescription
      ? customCopy(professionalTour.recordsDescription)
      : undefined,
    steps: professionalTour.steps?.map(cloneStep),
  };
};
