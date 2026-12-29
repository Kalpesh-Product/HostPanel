import type { BasicPageTour, BasicPageTourStep } from "./basicPageTours";

const FINANCE_DEPARTMENT = "/department-accesses/finance-department";

interface FinanceGuidePage {
  title: string;
  description: string;
  introSelector?: string;
  steps: BasicPageTourStep[];
}

const step = (anchor: string, title: string, description: string): BasicPageTourStep => ({
  selector: `[data-tour="${anchor}"]`,
  title,
  description,
});

export const financeUnitScopeStep = step(
  "finance-unit-scope",
  "Choose a unit",
  "Select which unit’s data to show. If All Units is available, select it to combine the units you can access.",
);

export const financeExportStep = step(
  "finance-export",
  "Export finance data",
  "Select Export to save the report for this page. If an export dialog opens, choose the available format and reporting period.",
);

const expenseFiltersStep = step(
  "finance-expense-filters",
  "Filter by department, financial year, and status",
  "Choose a department, financial year, and status to narrow the records below. Select All in a filter to include every available option.",
);

const billingFiltersStep = step(
  "finance-billing-page-filters",
  "Filter by financial year and status",
  "Choose a financial year and a status to narrow the records below. Select All statuses to include every status.",
);

const billingHistoryFiltersStep = step(
  "finance-billing-page-filters",
  "Filter by financial year",
  "Choose a financial year to show only the transactions recorded in that year.",
);

const payoutSelector = '[data-tour="page-content"] section[aria-label="WoNo payouts"]';

// WoNo payout pages (Hostel, Co-Living, Café, Day Pass) share one layout and
// carry no data-tour hooks, so their steps target the payout section itself.
const payoutPage = (label: string): FinanceGuidePage => ({
  title: `${label} Revenue`,
  description: `Track what WoNo owes or has paid you for ${label} website bookings. If a unit selector shows in the header, use it to switch units.`,
  steps: [
    { selector: `${payoutSelector} > .grid`, title: "Payout totals", description: "Compare the net amount already received from WoNo with the amount still awaiting payout." },
    { selector: `${payoutSelector} input[type="search"]`, title: "Find a booking", description: "Search by booking code, guest, or resource." },
    { selector: `${payoutSelector} select[aria-label="Payout status"]`, title: "Filter by payout status", description: "Show all payouts, only those received, or only those awaiting payout." },
    { selector: `${payoutSelector} table`, title: "Payout records", description: "Check the net amount, payout status, and the requested and received dates. Where an invoice is available, use the link in the row to open it." },
  ],
});

const departmentPages: Record<string, FinanceGuidePage> = {
  "expenses-budget/estimated": {
    title: "Projected Annual Budget",
    description: "Review department projections and annual requests for the selected financial year.",
    steps: [
      step("finance-expenses-page-stats", "Summary", "Review the totals for the active budget or expense view."),
      step("finance-expenses-page-search", "Find a record", "Search the current list. Use available filters to narrow the results."),
      expenseFiltersStep,
      step("finance-historical-import", "Import a historical budget", "Select Historical to upload a finalized budget for a closed financial year. Choose the department and year, then use the downloadable template to prepare the file."),
      step("finance-expenses-page-records", "Projected Annual Budget", "Find a department plan, then open View Request to inspect its monthly breakdown and review history."),
    ],
  },
  "expenses-budget/extra": {
    title: "Extra Budget Requests",
    description: "Review requests for additional funding beyond a department’s annual plan.",
    steps: [
      step("finance-expenses-page-stats", "Summary", "Review the totals for the active budget or expense view."),
      step("finance-expenses-page-search", "Find a record", "Search the current list. Use available filters to narrow the results."),
      expenseFiltersStep,
      step("finance-expenses-page-records", "Extra Budget Requests", "Open a request to inspect the amount and reason. Use Discuss, Approve, or Reject where your permissions allow."),
    ],
  },
  "expenses-budget/ledger": {
    title: "Expense History & Invoices",
    description: "Track actual expense entries, payment state, and invoice attachments.",
    steps: [
      step("finance-expenses-page-stats", "Summary", "Review the totals for the active budget or expense view."),
      step("finance-expenses-page-search", "Find a record", "Search the current list. Use available filters to narrow the results."),
      expenseFiltersStep,
      step("finance-expenses-page-records", "Expense History & Invoices", "Open an expense to review its details. Use Mark Paid where available and View Invoice to open an attachment."),
    ],
  },
  "billing-payments/tenant": {
    title: "Tenant Security Deposits",
    description: "Track tenant deposits and open the payment details for each company.",
    steps: [
      step("finance-billing-page-stats", "Summary", "Review the totals for the records in this billing view."),
      step("finance-billing-page-search", "Find a record", "Search the current list. Use available filters to narrow the results."),
      billingFiltersStep,
      step("finance-billing-page-records", "Tenant Security Deposits", "Open View to inspect the deposit and its payment or invoice status."),
    ],
  },
  "billing-payments/rent": {
    title: "Tenant Rent",
    description: "Review tenant rent cycles and follow up on unpaid or unverified rent.",
    steps: [
      step("finance-billing-page-stats", "Summary", "Review the totals for the records in this billing view."),
      step("finance-billing-page-search", "Find a record", "Search the current list. Use available filters to narrow the results."),
      billingFiltersStep,
      step("finance-billing-page-records", "Tenant Rent", "Open View to inspect a cycle and its proof. Available actions depend on the payment state."),
    ],
  },
  "billing-payments/virtualOffice": {
    title: "Virtual Office",
    description: "Track virtual-office rent cycles and their payment status.",
    steps: [
      step("finance-billing-page-stats", "Summary", "Review the totals for the records in this billing view."),
      step("finance-billing-page-search", "Find a record", "Search the current list. Use available filters to narrow the results."),
      billingFiltersStep,
      step("finance-billing-page-records", "Virtual Office", "Open View to review the customer, billing cycle, and payment details."),
    ],
  },
  "billing-payments/workation": {
    title: "Workation Revenue",
    description: "Review and record revenue from workation packages, extensions, and add-ons.",
    steps: [
      step("finance-billing-page-stats", "Summary", "Review the totals for the records in this billing view."),
      step("finance-billing-page-search", "Find a record", "Search the current list. Use available filters to narrow the results."),
      billingFiltersStep,
      step("finance-billing-page-records", "Workation Revenue", "Use Add Revenue to record an entry. For pending entries, use the receive action when the money arrives."),
    ],
  },
  "billing-payments/alternateRevenue": {
    title: "Alternate Revenue",
    description: "Review income from sources such as events, day passes, and parking.",
    steps: [
      step("finance-billing-page-stats", "Summary", "Review the totals for the records in this billing view."),
      step("finance-billing-page-search", "Find a record", "Search the current list. Use available filters to narrow the results."),
      billingFiltersStep,
      step("finance-billing-page-records", "Alternate Revenue", "Use Add Revenue and choose a category. Open the row to review its details or recognize pending revenue when received."),
    ],
  },
  "billing-payments/bookings": {
    title: "Meeting Room Bookings",
    description: "Review booking invoices and their payment status.",
    steps: [
      step("finance-billing-page-stats", "Summary", "Review the totals for the records in this billing view."),
      { selector: `${payoutSelector} h2`, title: "WoNo payouts", description: "This section tracks the net amount WoNo owes or has paid you for website bookings. It has its own search and payout-status filter. Your meeting-room bookings are listed below it." },
      step("finance-billing-page-search", "Find a record", "Search the current list. Use available filters to narrow the results."),
      billingFiltersStep,
      step("finance-billing-page-records", "Meeting Room Bookings", "Open View to inspect the booking and available payment or invoice actions."),
    ],
  },
  "billing-payments/bookings/hostel": payoutPage("Hostel"),
  "billing-payments/bookings/coliving": payoutPage("Co-Living"),
  "billing-payments/bookings/cafe": payoutPage("Café"),
  "billing-payments/bookings/day-pass": payoutPage("Day Pass"),
  "billing-payments/payroll": {
    title: "Payroll",
    description: "Check the selected payroll cycle and see which payments have been processed.",
    steps: [
      step("finance-billing-page-stats", "Summary", "Review the totals for the records in this billing view."),
      step("finance-billing-page-search", "Find a record", "Search the current list. Use available filters to narrow the results."),
      billingFiltersStep,
      step("finance-billing-page-records", "Payroll", "Open View to inspect an employee’s net payable and payment details."),
    ],
  },
  "billing-payments/extraCredits": {
    title: "Extra Credit Requests",
    description: "Track tenant credit top-ups through invoicing and payment.",
    steps: [
      step("finance-billing-page-stats", "Summary", "Review the totals for the records in this billing view."),
      step("finance-billing-page-search", "Find a record", "Search the current list. Use available filters to narrow the results."),
      billingFiltersStep,
      step("finance-billing-page-records", "Extra Credit Requests", "Open View to check the requested credits, invoice, and payment state before taking the available action."),
    ],
  },
  "billing-payments/history": {
    title: "Transaction History",
    description: "Look up recorded billing and payment activity.",
    steps: [
      step("finance-billing-page-stats", "Summary", "Review the totals for the records in this billing view."),
      step("finance-billing-page-search", "Find a record", "Search the current list. Use available filters to narrow the results."),
      billingHistoryFiltersStep,
      step("finance-billing-page-records", "Transaction History", "Search the ledger to locate an entry and review its source, amount, date, and status."),
    ],
  },
  "accounting/ledger": {
    title: "General Ledger",
    description: "Review posted income and expense entries.",
    steps: [
      step("finance-accounting-page-stats", "Summary", "Review the headline ledger and budget totals for the selected scope."),
      step("finance-accounting-page-search", "Find a record", "Search the current list. Use available filters to narrow the results."),
      step("finance-accounting-page-filters", "Filter the ledger", "Choose a month, year, financial year, or entry type to narrow the ledger. The entry-type filter shows the Income and Expense counts."),
      step("finance-accounting-page-records", "Ledger entries", "Use View Entry to inspect the source, date, account, and amount behind a ledger row."),
    ],
  },
  "accounting/departments": {
    title: "Department Review",
    description: "Compare department projections and recorded spend.",
    steps: [
      step("finance-accounting-page-stats", "Summary", "Review the headline ledger and budget totals for the selected scope."),
      step("finance-accounting-page-search", "Find a record", "Search the current list. Use available filters to narrow the results."),
      step("finance-accounting-page-filters", "Filter the departments", "Choose a department, financial year, or budget category to narrow the department list."),
      step("finance-accounting-page-records", "Department Budgets", "Use View Department to inspect the plan and its spending breakdown."),
    ],
  },
  "accounting/pnl": {
    title: "Profit & Loss",
    description: "Review the operating result for the selected period.",
    steps: [
      step("finance-accounting-page-stats", "Summary", "Review the headline ledger and budget totals for the selected scope."),
      { selector: '[data-tour="finance-accounting-page-pnl"] select[aria-label="Filter by month"]', title: "Choose the period", description: "Choose a month and a year to change the period this report covers." },
      step("finance-accounting-page-pnl", "Profit & Loss", "Read revenue, cost of goods sold, and operating expenses to see how the period’s profit or loss was calculated."),
    ],
  },
  "landlord-payables/payables": {
    title: "Rent Payables Ledger",
    description: "Track monthly rent owed to property owners and payments against each obligation.",
    steps: [
      step("finance-landlord-page-stats", "Summary", "Review the lease and rent payable totals before opening a record."),
      step("finance-landlord-page-search", "Find a record", "Search the current list. Use available filters to narrow the results."),
      step("finance-landlord-page-filters", "Filter the payables", "Choose a month and a status (Due, Partially paid, Paid, or Overdue) to narrow the rent ledger."),
      step("finance-landlord-page-records", "Rent Payables Ledger", "Raise rent for a month, open the payment ledger, or record a payment against the current balance."),
    ],
  },
  "landlord-payables/landlords": {
    title: "Landlords & Leases",
    description: "Maintain landlord profiles and lease terms.",
    steps: [
      step("finance-landlord-page-stats", "Summary", "Review the lease and rent payable totals before opening a record."),
      step("finance-landlord-page-search", "Find a record", "Search the current list. Use available filters to narrow the results."),
      step("finance-landlord-page-filters", "Filter the landlords", "Choose a month and an agreement status (Active, Inactive, or Archived) to narrow the landlord list."),
      step("finance-landlord-page-records", "Landlords & Leases", "Open a landlord to edit contact, rent, deposit, due day, or agreement dates. Changes apply to future months."),
    ],
  },
  "statutory-payments/statutory": {
    title: "Statutory Filings",
    description: "Track filing obligations such as GST, TDS, PF, ESI, and PT.",
    steps: [
      step("finance-statutory-page-stats", "Summary", "Review the filing or agreement totals for the selected view."),
      step("finance-statutory-page-search", "Find a record", "Search the current list. Use available filters to narrow the results."),
      step("finance-statutory-page-filters", "Filter the filings", "Choose a filing type and a status to narrow the register. Select All in a filter to include every option."),
      step("finance-statutory-page-records", "Statutory Filings", "Review due dates and statuses, then file or record payment with the challan reference where applicable."),
    ],
  },
  "statutory-payments/documents": {
    title: "Compliance Documents",
    description: "Keep finance registrations and supporting documents in one register.",
    steps: [
      step("finance-statutory-page-documents", "Compliance Documents", "Find a document by its details, review the attachment, and add or update records where permitted."),
      step("finance-compliance-documents-filters", "Filter the documents", "Choose a document type, or include archived documents, to narrow the register."),
    ],
  },
  "statutory-payments/agreements": {
    title: "Agreement Vault",
    description: "Review tenant agreements and landlord leases arranged in two registers.",
    steps: [
      step("finance-statutory-page-stats", "Summary", "Review the filing or agreement totals for the selected view."),
      step("finance-statutory-page-agreements", "Agreement Vault", "Check client agreements for their dates, status, and available files."),
      step("finance-statutory-page-leases", "Landlord leases", "Review landlord lease dates and expiry alongside tenant agreements."),
    ],
  },
  "statutory-payments/activity": {
    title: "Audit Activity Trail",
    description: "Trace finance actions across records.",
    steps: [
      step("finance-statutory-page-stats", "Summary", "Review the filing or agreement totals for the selected view."),
      step("finance-statutory-page-search", "Find a record", "Search the current list. Use available filters to narrow the results."),
      step("finance-statutory-page-filters", "Filter the trail", "Choose a record type (landlord, rent, statutory, vendor, or SOP) to narrow the audit trail."),
      step("finance-statutory-page-activity", "Audit Activity Trail", "Review the action, record type, actor, and timestamp to see when a change was made."),
    ],
  },
  "statutory-payments/sops": {
    title: "Finance SOP Register",
    description: "Keep finance procedures and policy versions in one place.",
    steps: [
      step("finance-statutory-page-stats", "Summary", "Review the filing or agreement totals for the selected view."),
      step("finance-statutory-page-search", "Find a record", "Search the current list. Use available filters to narrow the results."),
      step("finance-statutory-page-filters", "Filter the register", "Choose a category to show only the procedures saved in that category."),
      step("finance-statutory-page-sops", "Finance SOP Register", "Review the current policy documents, including payment procedures and month-end checklists."),
    ],
  },
  "cashflow/ledger": {
    title: "Cashflow Ledger",
    description: "Compare recognized cash in and cash out by month.",
    steps: [
      step("finance-cashflow-page-stats", "Summary", "Check the headline figures for the selected cashflow view."),
      step("finance-cashflow-page-filters", "Change the reporting window", "Choose the last 3, 6, or 12 months to change the periods shown in the ledger."),
      step("finance-cashflow-page-records", "Cashflow Ledger", "Use the reporting window to review inflows, outflows, and net movement by period."),
    ],
  },
  "cashflow/calendar": {
    title: "Payment Calendar",
    description: "Review upcoming and overdue money in and out.",
    steps: [
      step("finance-cashflow-page-stats", "Summary", "Check the headline figures for the selected cashflow view."),
      step("finance-cashflow-page-search", "Find a record", "Search the current list. Use available filters to narrow the results."),
      step("finance-cashflow-page-filters", "Set the date range", "Choose a start date and an end date to change which due dates appear in the calendar."),
      step("finance-cashflow-page-calendar", "Payment Calendar", "Check the due date, direction, source, and amount to prioritize collections and payments."),
    ],
  },
  "cashflow/by-unit": {
    title: "Cash Out by Property / Unit",
    description: "Review landlord rent payments grouped by property or unit.",
    steps: [
      step("finance-cashflow-page-stats", "Summary", "Check the headline figures for the selected cashflow view."),
      step("finance-cashflow-page-filters", "Change the reporting window", "Choose the last 3, 6, or 12 months to change which paid rent months are grouped by unit."),
      step("finance-cashflow-page-units", "Cash Out by Property / Unit", "Compare the amounts paid by unit for the selected reporting window."),
    ],
  },
  "vendors/register": {
    title: "Vendor Master & Bills Ledger",
    description: "Maintain vendor profiles and review bills and outstanding balances.",
    steps: [
      step("finance-vendors-page-stats", "Summary", "Review active vendors, billed and paid values, and outstanding dues."),
      step("finance-vendors-page-search", "Find a record", "Search the current list. Use available filters to narrow the results."),
      step("finance-vendors-page-filters", "Filter the vendor list", "Choose Active vendors, or Include archived, to control which vendor records show."),
      step("finance-vendors-page-master", "Vendor Master & Bills Ledger", "Search for a vendor, open its bills ledger, or update its profile and payment details where permitted."),
      step("finance-vendors-page-unregistered", "Unregistered payees", "When present, this list shows names used on bills that have no vendor master record."),
    ],
  },
  "client-invoices/register": {
    title: "Client Invoice Register",
    description: "Track numbered invoices from draft through issue and collection.",
    steps: [
      step("finance-invoices-page-stats", "Summary", "Review invoice counts, billed value, collections, and outstanding amounts."),
      step("finance-invoices-page-search", "Find a record", "Search the current list. Use available filters to narrow the results."),
      step("finance-invoices-page-filters", "Filter the invoices", "Choose a month and a status to narrow the register. Select All months or All statuses to include every record."),
      { text: "New invoice", exactText: true, title: "Create an invoice", description: "Select New invoice to enter the customer, dates, and line items. Save it as a draft or issue it immediately." },
      step("finance-invoices-page-records", "Client Invoice Register", "Use the row actions to open, edit, or issue an invoice. Record a collection against an issued invoice and review the remaining balance. An invoice can be cancelled only before any payment is recorded."),
    ],
  },
  "insights/trend": {
    title: "P&L Trend",
    description: "Review monthly revenue, operating costs, and net result.",
    steps: [
      step("finance-insights-page-stats", "Summary", "Use the summary cards to read the totals for this analysis."),
      step("finance-insights-page-filters", "Change the reporting window", "Choose the last 3, 6, or 12 months to change the trend rows."),
      step("finance-insights-page-records", "P&L Trend", "Change the reporting window and compare revenue, rent, payroll, vendor bills, result, and margin."),
    ],
  },
  "insights/forecast": {
    title: "Committed Forecast",
    description: "Review committed inflows and outflows for the next three months.",
    steps: [
      step("finance-insights-page-stats", "Summary", "Use the summary cards to read the totals for this analysis."),
      step("finance-insights-page-records", "Committed Forecast", "Compare expected collections and payments by month and use the net figure to identify gaps."),
    ],
  },
  "insights/departments": {
    title: "Department View",
    description: "Compare budget plans and spend across departments.",
    steps: [
      step("finance-insights-page-stats", "Summary", "Use the summary cards to read the totals for this analysis."),
      step("finance-insights-page-records", "Department View", "Review each department’s projection, actual spending, and remaining budget."),
    ],
  },
  "insights/snapshot": {
    title: "3-Year Snapshot",
    description: "Compare financial results across three years.",
    steps: [
      step("finance-insights-page-stats", "Summary", "Use the summary cards to read the totals for this analysis."),
      step("finance-insights-page-records", "3-Year Snapshot", "Review annual revenue, costs, and net result across the years shown."),
    ],
  },
  "insights/space": {
    title: "Space Metrics",
    description: "Review workspace-level space and occupancy metrics.",
    steps: [
      step("finance-insights-page-stats", "Summary", "Use the summary cards to read the totals for this analysis."),
      step("finance-insights-page-records", "Space Metrics", "Use the summary rows to review capacity and utilization for the workspace."),
    ],
  },
  "insights/spaces": {
    title: "Space Detail",
    description: "Inspect space metrics at the individual space level.",
    steps: [
      step("finance-insights-page-stats", "Summary", "Use the summary cards to read the totals for this analysis."),
      step("finance-insights-page-records", "Space Detail", "Review the individual spaces and their capacity and usage figures."),
    ],
  },
  "insights/utilities": {
    title: "Utility Meters",
    description: "Manage sub-meters and review utility billing from recorded readings.",
    steps: [
      step("finance-insights-page-stats", "Summary", "Use the summary cards to read the totals for this analysis."),
      step("finance-insights-page-filters", "Choose the financial year", "Choose the financial year to change the meter readings and bills shown."),
      step("finance-insights-page-records", "Utility Meters", "Add a meter or record a reading. The bill uses meter movement, the tariff, and the fixed charge."),
    ],
  },
};

const moduleAnchors: Record<string, string> = {
  "expenses-budget": "expenses",
  "billing-payments": "billing",
  "accounting": "accounting",
  "landlord-payables": "landlord",
  "statutory-payments": "statutory",
  "cashflow": "cashflow",
  "vendors": "vendors",
  "client-invoices": "invoices",
  insights: "insights",
};

const budgetReview: FinanceGuidePage = {
  title: "Annual Budget Review",
  description: "Review a department’s annual request and inspect its monthly budget breakdown.",
  introSelector: '[data-tour="finance-review-page-header"]',
  steps: [
    step("finance-review-page-stats", "Request summary", "Check the total requested, who submitted it, and its approval status."),
    step("finance-review-page-decision", "Your decision", "This banner confirms the decision you have already recorded for this request."),
    step("finance-review-page-justification", "Business justification", "Read the reason the department gave for this budget, when one was provided."),
    step("finance-review-page-search", "Search months", "Find a month in the breakdown by typing its name."),
    step("finance-review-page-filters", "Filter the months", "Choose a month status (Not Started, In Progress, or Over Budget) to narrow the monthly breakdown."),
    { ...step("finance-review-page-records", "Monthly breakdown", "Compare projected and actual amounts, the expense count, and the status for each month."), side: "top" },
    { ...step("finance-review-page-row-actions", "Open a month", "Use the eye action to inspect that month's individual expense entries."), side: "top" },
  ],
};

const monthlyReview: FinanceGuidePage = {
  title: "Monthly Expense Review",
  description: "Review the expense entries for a month in the annual request.",
  introSelector: '[data-tour="finance-month-page-header"]',
  steps: [
    step("finance-month-page-stats", "Month summary", "Check the projected and actual amounts and the number of expenses for the month."),
    step("finance-month-page-search", "Search expenses", "Find an expense entry in this month."),
    step("finance-month-page-filters", "Filter the expenses", "Choose a payment status to narrow the expense entries. This filter shows only when payment details are visible."),
    { ...step("finance-month-page-records", "Expense entries", "Review the individual expenses planned for this month."), side: "top" },
    { ...step("finance-month-page-row-actions", "View an expense", "Use the eye action to inspect the line item and its available invoice details."), side: "top" },
  ],
};

const departmentMonth: FinanceGuidePage = {
  title: "Department Monthly Expenses",
  description: "Review and manage the selected month’s expenses for your department.",
  introSelector: '[data-tour="finance-department-month-header"]',
  steps: [
    step("finance-department-month-stats", "Month summary", "Check the projected and actual amounts and the number of expenses for the month."),
    step("finance-department-month-search", "Search expenses", "Find an expense by its title, payment status, or vendor."),
    { ...step("finance-department-month-records", "Monthly expense entries", "Compare the projected and actual amount of each expense and check its payment status."), side: "top" },
    { ...step("finance-department-month-row-actions", "Open an expense", "The eye icon opens the expense, where you can print a voucher, link a vendor and record the actual amount, and add invoices. Mark as Paid appears only for Finance and founders."), side: "top" },
  ],
};

export const getFinancePageTour = (pathname: string): BasicPageTour | null => {
  const path = pathname.replace(/\/+$/, "");
  const section = path.startsWith(`${FINANCE_DEPARTMENT}/`)
    ? path.slice(FINANCE_DEPARTMENT.length + 1)
    : "";
  const page = Object.prototype.hasOwnProperty.call(departmentPages, section) ? departmentPages[section] : undefined;

  if (page) {
    return {
      ...page,
      id: `finance-${section.replace(/\//g, "-")}`,
      introSelector: `[data-tour="finance-${moduleAnchors[section.split("/")[0]]}-page-header"]`,
      steps: [financeUnitScopeStep, financeExportStep, ...page.steps],
      version: 3,
      autoStart: false,
    };
  }

  if (/^\/(?:department-accesses\/finance-department\/expenses-budget|extra-common-modules\/finance-management)\/review\/annual\/[^/]+\/month\/[^/]+$/.test(path)) {
    return { ...monthlyReview, id: "finance-month-review", version: 3, autoStart: false };
  }
  if (/^\/(?:department-accesses\/finance-department\/expenses-budget|extra-common-modules\/finance-management)\/review\/annual\/[^/]+$/.test(path)) {
    return { ...budgetReview, id: "finance-budget-review", version: 3, autoStart: false };
  }
  if (/^\/extra-common-modules\/finance-management\/month\/[^/]+$/.test(path)) {
    return { ...departmentMonth, id: "finance-department-month", version: 3, autoStart: false };
  }

  return null;
};
