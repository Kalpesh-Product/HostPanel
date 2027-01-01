import type { BasicPageTour, BasicPageTourStep } from "./basicPageTours";

interface TourRoute extends BasicPageTour {
  matches: (pathname: string) => boolean;
}

const exact = (path: string) => (pathname: string) =>
  pathname === path || pathname === `${path}/`;

const tenantBreadcrumbStep: BasicPageTourStep = {
  selector: '[data-tour="breadcrumb"]',
  title: "Your current location",
  description: "Tenant Panel leads back to the main dashboard. From an inside page, use the module name to return to its dashboard.",
};

// Guides for the tenant portal pages (/dashboard/tenant/*). Tenant logins are
// not plan-gated like host workspaces, so this registry is consulted directly
// by usePageTour whenever the signed-in user carries a tenantRole.
const TENANT_PAGE_TOURS: TourRoute[] = [
  {
    id: "tenant-dashboard",
    version: 8,
    title: "Tenant dashboard",
    description: "The tenant home dashboard shows your company overview, quick actions, module dashboards, and recent activity.",
    replayHint: true,
    introSelector: '[data-tour="tenant-dash-header"]',
    steps: [
      { selector: '[data-tour="tenant-dash-summary"]', title: "Today at a glance", description: "Available Rooms counts bookable rooms right now, Upcoming Bookings counts all upcoming reservations in your scope, Open Tickets tracks unresolved support requests, and Credits Remaining shows your balance against the allocation." },
      { selector: '[data-tour="tenant-dash-actions"]', title: "Quick actions", description: "Book Room opens the room booking page, Raise Ticket opens support, and Booking History shows every past and upcoming reservation." },
      { selector: '[data-tour="tenant-dash-rent-due"]', title: "Rent reminder", description: "During the payment window, managers and admins can open Rent Payments from this reminder." },
      { selector: '[data-tour="tenant-dash-modules"]', title: "Tenant modules", description: "Each module card opens its dashboard, with an inside page for live records and actions. Meeting Room Booking, Booking History, Printouts, and Tickets are open to all tenant users. Buy Credits and Rent Payments need a manager or admin role." },
      { selector: '[data-tour="tenant-dash-activity"]', title: "Bookings activity", description: "Monthly totals for the last six months. Booking previews and workspace details follow the charts." },
      { selector: '[data-tour="tenant-dash-status"]', title: "Booking status", description: "Compare recorded booking statuses, then scroll down to see upcoming reservations and workspace details." },
      { selector: '[data-tour="tenant-dash-upcoming"]', title: "Upcoming bookings", description: "Review your next reservations. Managers also see department bookings, and admins see company bookings. Each row shows the room, time window, host, and status.", side: "top" },
      { selector: '[data-tour="tenant-dash-rooms"]', title: "Room pool", description: "Meeting rooms that are active and free right now. Select Book Room on any card in the booking page to reserve one.", side: "top" },
      { selector: '[data-tour="tenant-dash-visitor-requests"]', title: "Visitor requests", description: "Visitor requests raised for your company. Managers can approve or reject pending requests here; the front desk is notified.", side: "top" },
      { selector: '[data-tour="tenant-dash-tickets"]', title: "Support tickets", description: "Your latest tickets with their status. Managers and admins see company support requests in their scope, and employees see their own.", side: "top" },
      { selector: '[data-tour="tenant-dash-team"]', title: "Team snapshot", description: "Your plan, company contact, credit usage meter, assigned manager, and recent team members from the tenant record.", side: "top" },
      { selector: '[data-tour="tenant-dash-balance"]', title: "Balance and credits", description: "Review your bookings, open tickets, and remaining credits. Managers and admins can use Request Credits here to ask for more.", side: "top" },
    ],
    matches: exact("/dashboard/tenant"),
  },
  {
    id: "tenant-meeting-room-booking",
    version: 6,
    title: "Meeting room booking",
    description: "Browse active meeting and conference rooms grouped by floor and wing, then reserve a slot using your company's credits.",
    formDescription: "Pick a date and a start/end time within business hours — the estimated cost in credits updates as you choose.",
    recordsDescription: "Each room card shows capacity, hourly credit rate, floor, and wing so you can pick the right space before booking.",
    replayHint: true,
    introSelector: '[data-tour="tenant-rooms-header"]',
    steps: [
      { selector: '[data-tour="tenant-rooms-summary"]', title: "Availability summary", description: "Counts of bookable rooms by type and how many floors they are spread across." },
      { selector: '[data-tour="tenant-rooms-search"]', title: "Search rooms", description: "Find a room by name, location, assignment, or description. Results update as you type." },
      { selector: '[data-tour="tenant-rooms-type-filter"]', title: "Filter by room type", description: "Choose All Room Types, Meeting Room, or Conference Room to focus on the kind of space you need." },
      { selector: '[data-tour="tenant-rooms-floor-filter"], [data-tour="tenant-rooms-wing-filter"]', title: "Filter by location", description: "Narrow the list to a specific floor or wing when you know where you want to meet." },
      { selector: '[data-tour="tenant-rooms-clear-filters"]', title: "Clear filters", description: "Clear the search and reset room type, floor, and wing in one step." },
      { selector: '[data-tour="tenant-rooms-grid"]', title: "Room cards", description: "Each card shows the room type, capacity, hourly credit rate, and location. Only active, currently-free rooms with pricing appear here." },
      { selector: '[data-tour="tenant-rooms-book-action"]', title: "Start a booking", description: "Select Book Room to open the booking dialog for that room.", side: "top" },
      { textOnly: true, title: "Inside the booking dialog", description: "Choose a date, purpose, time, and attendees. If the slot is taken, the dialog offers alternatives when available. Invite coworkers if there is spare capacity. After confirmation, My Bookings opens with the All filter selected." },
    ],
    matches: exact("/dashboard/tenant/meeting-room-booking"),
  },
  {
    id: "tenant-booking-history",
    version: 9,
    title: "Booking history",
    description: "Track every tenant booking, handle invites, and reschedule, extend, or cancel meetings that have not happened yet.",
    replayHint: true,
    introSelector: '[data-tour="tenant-history-header"]',
    steps: [
      { selector: '[data-tour="tenant-history-tabs"]', title: "Company, personal, invites", description: "Admins can review Company Bookings, and managers can review Department Bookings. My Bookings lists reservations you hosted or accepted. Invites shows pending and declined invitations." },
      { selector: '[data-tour="tenant-history-summary"]', title: "Scope at a glance", description: "Counts for the selected tab — upcoming, past, cancelled, and pending invites." },
      { selector: '[data-tour="tenant-history-search"]', title: "Search bookings", description: "Search the current booking list by room, booking code, host, company, or date." },
      { selector: '[data-tour="tenant-history-subtabs"]', title: "Time filters", description: "All is selected by default. Choose Upcoming, Past, or Cancelled to narrow the current list." },
      { selector: '[data-tour="tenant-history-refresh"]', title: "Refresh", description: "Reloads bookings immediately. The page also refreshes itself every 30 seconds to keep statuses current." },
      { selector: '[data-tour="tenant-history-book-btn"]', title: "Book a room", description: "Opens the meeting room booking page to reserve a new slot." },
      { selector: '[data-tour="tenant-history-table"]', title: "Booking records", description: "Check the booking ID, room, host, start and end times, booking status, and invite status. Scroll sideways for more columns. Actions stay on the right. On phones and tablets, each record is a card with every detail.", side: "top" },
      { selector: '[data-tour="tenant-history-row-actions"]', title: "Booking actions", description: "Use the eye icon to open details. You can accept or decline a pending invite until the meeting ends. Unanswered invites retain their Pending status.", side: "top" },
      { textOnly: true, title: "Reschedule, extend, and cancel", description: "Reschedule picks a new date and time — overlap and business hours are validated, and credit differences are shown before saving. Extend adds 15–90 minutes to a running meeting. Cancel refunds the booked credits and asks for a reason." },
    ],
    matches: exact("/dashboard/tenant/booking-history"),
  },
  {
    id: "tenant-printouts",
    version: 7,
    title: "Printouts",
    description: "Send documents to the front desk and follow each request from submission to completion.",
    formDescription: "Describe what needs to be printed, set copies, color, paper size, and priority, then attach the documents.",
    recordsDescription: "Review the request code, print settings, priority, attachment count, status, and submission date.",
    replayHint: true,
    introSelector: '[data-tour="tenant-printouts-header"]',
    steps: [
      { selector: '[data-tour="tenant-printouts-summary"]', title: "Request overview", description: "Total requests plus how many are pending, in progress, rejected, and completed." },
      { selector: '[data-tour="tenant-printouts-search"]', title: "Search requests", description: "Find a request by title or request code." },
      { selector: '[data-tour="tenant-printouts-status-filters"]', title: "Filter by status", description: "Narrow the list to Pending, In Progress, Completed, Rejected, or Cancelled requests." },
      { selector: '[data-tour="tenant-printouts-new-request"]', title: "New request", description: "Opens the printout request form. Add the document details and attach up to five files for the front desk." },
      { selector: '[data-tour="tenant-printouts-table"]', title: "Request list", description: "Review copies, paper size, color, sides, priority, and status. Scroll sideways for more columns. Actions stay on the right. On phones and tablets, each record is a card with every detail.", side: "top" },
      { selector: '[data-tour="tenant-printouts-row-actions"]', title: "Printout actions", description: "Use the eye icon to open attachments and see processing details. You can also edit or cancel a pending request.", side: "top" },
    ],
    matches: exact("/dashboard/tenant/printouts"),
  },
  {
    id: "tenant-buy-credits",
    version: 8,
    title: "Buy credits",
    description: "Request additional meeting-room credits for your company and track each request through approval, payment, and delivery.",
    formDescription: "Enter how many credits you need (minimum 50) and an optional reason for Sales.",
    recordsDescription: "Compare requested and approved credits, the rate per credit, total amount, reason, and request status.",
    replayHint: true,
    introSelector: '[data-tour="tenant-credits-header"]',
    steps: [
      { selector: '[data-tour="tenant-credits-pricing"]', title: "Pricing and minimums", description: "Credits are priced per credit in your workspace currency, with a minimum order of 50 CR. The usage chip shows how much of the allocated balance has been consumed." },
      { selector: '[data-tour="tenant-credits-summary"]', title: "Credit overview", description: "Remaining credits against the total allocation, plus how many requests your company has raised so far." },
      { selector: '[data-tour="tenant-credits-search"]', title: "Search credit requests", description: "Find requests by credit quantity, request reason, status, or ID." },
      { selector: '[data-tour="tenant-credits-status-filter"]', title: "Filter by status", description: "Choose any stage present in your company’s request history." },
      { selector: '[data-tour="tenant-credits-new-request"]', title: "Start a credit request", description: "Opens the request form. Enter a whole number of credits (50 or more), add an optional reason, review the estimated price, then submit it to Sales for approval. Only tenant managers and admins can raise requests." },
      { selector: '[data-tour="tenant-credits-table"]', title: "Request history", description: "Compare requested credits, approvals, and charges in separate columns. Scroll sideways for the reason, status, and date. Actions stay on the right. On phones and tablets, each record is a card with every detail.", side: "top" },
      { selector: '[data-tour="tenant-credits-row-actions"]', title: "Credit request actions", description: "Use Upload Proof when a request awaits payment. The invoice becomes downloadable after the request is completed.", side: "top" },
    ],
    matches: exact("/dashboard/tenant/buy-credits"),
  },
  {
    id: "tenant-rent-payments",
    version: 7,
    title: "Rent payments",
    description: "Submit rent payment proof for your tenant company and review past, verified payments.",
    formDescription: "Enter the amount you are paying, upload a payment screenshot or PDF, and add an optional transaction reference.",
    recordsDescription: "Each record shows the billing period, payment window, rent amount, balance due, status, and uploaded proof.",
    replayHint: true,
    introSelector: '[data-tour="tenant-rent-header"]',
    steps: [
      { selector: '[data-tour="tenant-rent-tabs"]', title: "Payments and history", description: "Rent Payments lists dues that still need payment; Rent History lists verified, paid records." },
      { selector: '[data-tour="tenant-rent-summary"]', title: "Rent overview", description: "Outstanding amount plus counts for Due, Proof Submitted, and Paid records." },
      { selector: '[data-tour="tenant-rent-search"]', title: "Search records", description: "Find a record by period, due date, or status." },
      { selector: '[data-tour="tenant-rent-status-filters"]', title: "Filter by status", description: "Narrow the list to Due, Proof Submitted, or Overdue records." },
      { selector: '[data-tour="tenant-rent-refresh"]', title: "Refresh rent records", description: "Reload the latest payment and verification statuses." },
      { selector: '[data-tour="tenant-rent-table"]', title: "Rent records", description: "Check the due date, payment window, total rent, outstanding balance, and any payment proof. Scroll sideways for more columns. Actions stay on the right. On phones and tablets, each record is a card with every detail.", side: "top" },
      { selector: '[data-tour="tenant-rent-row-actions"]', title: "Rent payment actions", description: "Use the eye icon for details. When payment is available, use the payment action to submit proof.", side: "top" },
    ],
    matches: exact("/dashboard/tenant/rent-payments"),
  },
  {
    id: "tenant-tickets",
    version: 11,
    title: "Support tickets",
    description: "Raise issues to the HostPanel admin teams and follow them from submission to resolution.",
    formDescription: "Give the issue a clear title and describe it in detail — these are required before the ticket can be submitted.",
    recordsDescription: "Tickets show their code, routing department, priority, status, and last update, with a view action for full details.",
    replayHint: true,
    introSelector: '[data-tour="tenant-tickets-header"]',
    steps: [
      { selector: '[data-tour="tenant-tickets-tabs"]', title: "Ticket scopes", description: "Raised Tickets contains your active submissions and drafts. Admins see tickets from the rest of the company in Company Tickets. Managers see their department's tickets in Department Tickets. History shows resolved and closed tickets you can access." },
      { selector: '[data-tour="tenant-tickets-summary"]', title: "Counts for this scope", description: "Review total, open, in-progress, and completed tickets. Raised Tickets also shows the number of drafts saved in this browser." },
      { selector: '[data-tour="tenant-tickets-search"]', title: "Search tickets", description: "Find tickets by title, description, code, category, or department. Results update as you type." },
      { selector: '[data-tour="tenant-tickets-status-filters"]', title: "Filter by status", description: "Use the status menu to narrow the current list. In Raised Tickets, select Drafts to see saved drafts only." },
      { selector: '[data-tour="tenant-tickets-raise-btn"]', title: "Raise a ticket", description: "Choose a department, describe the issue, and attach files if helpful. Select Submit Ticket to send it, or Save Draft to finish it later in this browser.", side: "left" },
      { selector: '[data-tour="tenant-tickets-table"]', title: "Ticket list", description: "Find the ticket ID, issue title, who raised it, the department, priority, dates, and status in separate columns. Scroll sideways for more columns. Actions stay on the right. On phones and tablets, each record is a card with every detail.", side: "top" },
      { selector: '[data-tour="tenant-tickets-row-actions"]', title: "Ticket details", description: "Use the eye icon to open the full ticket and view its attachments.", side: "top" },
      { selector: '[data-tour="tenant-tickets-edit-draft"]', title: "Resume a draft", description: "In Raised Tickets, edit the draft to restore its fields and attachments. You can save it again, submit it, or remove it using the trash icon.", side: "top" },
      { textOnly: true, title: "What happens after submitting", description: "The ticket lands in the chosen department's queue. Admins accept it (moving it to In Progress) and resolve it with a note, which then appears under History for your reference." },
    ],
    matches: exact("/dashboard/tenant/tickets"),
  },
  ...([
    ["meeting-room-booking", "Meeting Rooms", "Browse & Book Rooms", "Rooms by floor", "Compare how many bookable rooms are listed on each floor."],
    ["booking-history", "Booking History", "All Bookings", "Booking activity", "Compare reservations by scheduled meeting month across the last six calendar months."],
    ["printouts", "Printouts", "Printout Requests", "Print request activity", "See how many print requests were submitted each month."],
    ["tickets", "Tickets", "Support Tickets", "Ticket activity", "See when the latest tickets available to your role were raised."],
    ["buy-credits", "Buy Credits", "Credit Requests", "Credit request activity", "Compare the number of credit requests created each month."],
    ["rent-payments", "Rent Payments", "Payments & History", "Rent by billing month", "Compare paid and outstanding rent periods by billing month."],
  ] as const).map(([slug, title, page, barTitle, barDescription]): TourRoute => ({
    id: `tenant-${slug}-dashboard`,
    version: 5,
    title: `${title} dashboard`,
    description: `A quick overview of ${title.toLowerCase()} and the path to ${page}.`,
    replayHint: true,
    introSelector: `[data-tour="tenant-${slug}-dashboard-header"]`,
    steps: [
      { selector: `[data-tour="tenant-${slug}-dashboard-overview"]`, title: `${title} overview`, description: "Six cards summarize the key numbers for this module." },
      { selector: `[data-tour="tenant-${slug}-dashboard-summary-error"]`, title: "Summary unavailable", description: `You can still open ${page} from the card below.` },
      { selector: `[data-tour="tenant-${slug}-dashboard-modules"]`, title: `${title} pages`, description: `Open ${page} to view current records and take action.` },
      { selector: `[data-tour="tenant-${slug}-dashboard-activity"]`, title: barTitle, description: barDescription, side: "top" },
      { selector: `[data-tour="tenant-${slug}-dashboard-chart"]`, title: slug === "meeting-room-booking" ? "Room type chart" : "Status chart", description: slug === "meeting-room-booking" ? "Compare the number of meeting and conference rooms offered on the booking page." : `Read the count and share of each status in the ${title.toLowerCase()} summary.`, side: "top" },
    ],
    matches: exact(`/dashboard/tenant/${slug}/dashboard`),
  })),
];

export function getTenantPageTour(pathname: string): BasicPageTour | null {
  const route = TENANT_PAGE_TOURS.find((tour) => tour.matches(pathname));
  if (!route) return null;
  const { matches: _matches, ...tour } = route;
  const steps = [tenantBreadcrumbStep, ...(tour.steps || [])];
  return { ...tour, steps };
}
