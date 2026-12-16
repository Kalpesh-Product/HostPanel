import type { BasicPageTour, BasicPageTourStep } from "./basicPageTours";

interface TourRoute extends BasicPageTour {
  matches: (pathname: string) => boolean;
}

const exact = (path: string) => (pathname: string) =>
  pathname === path || pathname === `${path}/`;

// Guides for the tenant portal pages (/dashboard/tenant/*). Tenant logins are
// not plan-gated like host workspaces, so this registry is consulted directly
// by usePageTour whenever the signed-in user carries a tenantRole.
const TENANT_PAGE_TOURS: TourRoute[] = [
  {
    id: "tenant-dashboard",
    version: 6,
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
      { selector: '[data-tour="tenant-dash-balance"]', title: "Balance and credits", description: "A compact roll-up of visible bookings, open tickets, and remaining credits. When credits run low, an alert offers a shortcut to request more.", side: "top" },
    ],
    matches: exact("/dashboard/tenant"),
  },
  {
    id: "tenant-meeting-room-booking",
    version: 4,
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
      { textOnly: true, title: "Inside the booking dialog", description: "Choose the date, purpose, start and end times, and attendees. Conflicts are checked live — if the slot is taken, free alternatives of the same duration are offered. You can invite coworkers while there is spare capacity, and the booking is confirmed only when validation passes." },
    ],
    matches: exact("/dashboard/tenant/meeting-room-booking"),
  },
  {
    id: "tenant-booking-history",
    version: 4,
    title: "Booking history",
    description: "Track every tenant booking, handle invites, and reschedule, extend, or cancel meetings that have not happened yet.",
    replayHint: true,
    introSelector: '[data-tour="tenant-history-header"]',
    steps: [
      { selector: '[data-tour="tenant-history-tabs"]', title: "Company, personal, invites", description: "Admins can review Company Bookings, and managers can review Department Bookings. My Bookings lists reservations you hosted or accepted. Invites shows invitations awaiting your response." },
      { selector: '[data-tour="tenant-history-summary"]', title: "Scope at a glance", description: "Counts for the selected tab — upcoming, past, cancelled, and pending invites." },
      { selector: '[data-tour="tenant-history-search"]', title: "Search bookings", description: "Search the current booking list by room, booking code, host, company, or date." },
      { selector: '[data-tour="tenant-history-subtabs"]', title: "Time filters", description: "Choose Upcoming, Past, or Cancelled. The options show counts for the current tab." },
      { selector: '[data-tour="tenant-history-refresh"]', title: "Refresh", description: "Reloads bookings immediately. The page also refreshes itself every 30 seconds to keep statuses current." },
      { selector: '[data-tour="tenant-history-book-btn"]', title: "Book a room", description: "Opens the meeting room booking page to reserve a new slot." },
      { selector: '[data-tour="tenant-history-table"]', title: "Booking records", description: "Each row shows the room, host, schedule, and live status.", side: "top" },
      { selector: '[data-tour="tenant-history-row-actions"]', title: "Booking actions", description: "Open details with the eye icon. Reschedule, cancel, extend, or respond to an invite when your role and the booking status allow it.", side: "top" },
      { textOnly: true, title: "Reschedule, extend, and cancel", description: "Reschedule picks a new date and time — overlap and business hours are validated, and credit differences are shown before saving. Extend adds 15–90 minutes to a running meeting. Cancel refunds the booked credits and asks for a reason." },
    ],
    matches: exact("/dashboard/tenant/booking-history"),
  },
  {
    id: "tenant-printouts",
    version: 3,
    title: "Printouts",
    description: "Send documents to the front desk and follow each request from submission to completion.",
    formDescription: "Describe what needs to be printed, set copies, color, paper size, and priority, then attach the documents.",
    recordsDescription: "Each request shows its code, title, copies, priority, attachments, status, and submitted date, with view, edit, and cancel actions.",
    replayHint: true,
    introSelector: '[data-tour="tenant-printouts-header"]',
    steps: [
      { selector: '[data-tour="tenant-printouts-summary"]', title: "Request overview", description: "Total requests plus how many are pending, in progress, rejected, and completed." },
      { selector: '[data-tour="tenant-printouts-search"]', title: "Search requests", description: "Find a request by title or request code." },
      { selector: '[data-tour="tenant-printouts-status-filters"]', title: "Filter by status", description: "Narrow the list to Pending, In Progress, Completed, Rejected, or Cancelled requests." },
      { selector: '[data-tour="tenant-printouts-new-request"]', title: "New request", description: "Opens the printout request form. Add the document details and attach up to five files for the front desk." },
      { selector: '[data-tour="tenant-printouts-table"]', title: "Request list", description: "Each row shows the request details, attachments, and status.", side: "top" },
      { selector: '[data-tour="tenant-printouts-row-actions"]', title: "Printout actions", description: "Use the eye icon for details. Pending requests can also be edited or cancelled.", side: "top" },
    ],
    matches: exact("/dashboard/tenant/printouts"),
  },
  {
    id: "tenant-buy-credits",
    version: 4,
    title: "Buy credits",
    description: "Request additional meeting-room credits for your company and track each request through approval, payment, and delivery.",
    formDescription: "Enter how many credits you need (minimum 50) and an optional reason for Sales.",
    recordsDescription: "Every request shows its amount, price, status, submitted date, and available actions such as uploading payment proof or viewing the invoice.",
    replayHint: true,
    introSelector: '[data-tour="tenant-credits-header"]',
    steps: [
      { selector: '[data-tour="tenant-credits-pricing"]', title: "Pricing and minimums", description: "Credits are priced per credit in your workspace currency, with a minimum order of 50 CR. The usage chip shows how much of the allocated balance has been consumed." },
      { selector: '[data-tour="tenant-credits-summary"]', title: "Credit overview", description: "Remaining credits against the total allocation, plus how many requests your company has raised so far." },
      { selector: '[data-tour="tenant-credits-search"]', title: "Search credit requests", description: "Find requests by credit quantity, request reason, status, or ID." },
      { selector: '[data-tour="tenant-credits-status-filter"]', title: "Filter by status", description: "Choose any stage present in your company’s request history." },
      { selector: '[data-tour="tenant-credits-new-request"]', title: "Start a credit request", description: "Opens the request form. Enter a whole number of credits (50 or more), add an optional reason, review the estimated price, then submit it to Sales for approval. Only tenant managers and admins can raise requests." },
      { selector: '[data-tour="tenant-credits-table"]', title: "Request history", description: "Follow requests through Pending Approval, Awaiting Payment, Payment Submitted, and Credits Added.", side: "top" },
      { selector: '[data-tour="tenant-credits-row-actions"]', title: "Credit request actions", description: "Use Upload Proof when a request awaits payment. The invoice becomes downloadable after the request is completed.", side: "top" },
    ],
    matches: exact("/dashboard/tenant/buy-credits"),
  },
  {
    id: "tenant-rent-payments",
    version: 3,
    title: "Rent payments",
    description: "Submit rent payment proof for your tenant company and review past, verified payments.",
    formDescription: "Enter the amount you are paying, upload a payment screenshot or PDF, and add an optional transaction reference.",
    recordsDescription: "Each record shows the period, due date, amount, status, and uploaded proof, with view and payment actions.",
    replayHint: true,
    introSelector: '[data-tour="tenant-rent-header"]',
    steps: [
      { selector: '[data-tour="tenant-rent-tabs"]', title: "Payments and history", description: "Rent Payments lists dues that still need payment; Rent History lists verified, paid records." },
      { selector: '[data-tour="tenant-rent-summary"]', title: "Rent overview", description: "Outstanding amount plus counts for Due, Proof Submitted, and Paid records." },
      { selector: '[data-tour="tenant-rent-search"]', title: "Search records", description: "Find a record by period, due date, or status." },
      { selector: '[data-tour="tenant-rent-status-filters"]', title: "Filter by status", description: "Narrow the list to Due, Proof Submitted, or Overdue records." },
      { selector: '[data-tour="tenant-rent-refresh"]', title: "Refresh rent records", description: "Reload the latest payment and verification statuses." },
      { selector: '[data-tour="tenant-rent-table"]', title: "Rent records", description: "Each row shows the period, due date, amount, status, and proof.", side: "top" },
      { selector: '[data-tour="tenant-rent-row-actions"]', title: "Rent payment actions", description: "Use the eye icon for details. When payment is available, use the payment action to submit proof.", side: "top" },
    ],
    matches: exact("/dashboard/tenant/rent-payments"),
  },
  {
    id: "tenant-tickets",
    version: 4,
    title: "Support tickets",
    description: "Raise issues to the HostPanel admin teams and follow them from submission to resolution.",
    formDescription: "Give the issue a clear title and describe it in detail — these are required before the ticket can be submitted.",
    recordsDescription: "Tickets show their code, routing department, priority, status, and last update, with a view action for full details.",
    replayHint: true,
    introSelector: '[data-tour="tenant-tickets-header"]',
    steps: [
      { selector: '[data-tour="tenant-tickets-tabs"]', title: "Ticket scopes", description: "Admins see Company Tickets and managers see Department Tickets. Raised Tickets lists your active submissions, and History shows resolved or closed tickets within your scope." },
      { selector: '[data-tour="tenant-tickets-summary"]', title: "Counts for this scope", description: "Total tickets plus how many are open, in progress, and closed." },
      { selector: '[data-tour="tenant-tickets-search"]', title: "Search tickets", description: "Find tickets by title, description, code, category, or department. Results update as you type." },
      { selector: '[data-tour="tenant-tickets-status-filters"]', title: "Filter by status", description: "Narrow the list to All, Open, In Progress, or Closed tickets within the selected tab." },
      { selector: '[data-tour="tenant-tickets-raise-btn"]', title: "Raise a ticket", description: "Opens the ticket form. Tap a suggested issue to autofill the title, pick a priority and target department, then submit. Validation highlights anything missing before sending.", side: "left" },
      { selector: '[data-tour="tenant-tickets-table"]', title: "Ticket list", description: "Each row shows the ticket details, who raised it, the department queue, priority, and status.", side: "top" },
      { selector: '[data-tour="tenant-tickets-row-actions"]', title: "Ticket details", description: "Use the eye icon to open the full ticket.", side: "top" },
      { textOnly: true, title: "What happens after submitting", description: "The ticket lands in the chosen department's queue. Admins accept it (moving it to In Progress) and resolve it with a note, which then appears under History for your reference." },
    ],
    matches: exact("/dashboard/tenant/tickets"),
  },
  ...([
    ["meeting-room-booking", "Meeting Rooms", "Browse & Book Rooms"],
    ["booking-history", "Booking History", "All Bookings"],
    ["printouts", "Printouts", "Printout Requests"],
    ["tickets", "Tickets", "Support Tickets"],
    ["buy-credits", "Buy Credits", "Credit Requests"],
    ["rent-payments", "Rent Payments", "Payments & History"],
  ] as const).map(([slug, title, page]): TourRoute => ({
    id: `tenant-${slug}-dashboard`,
    version: 3,
    title: `${title} dashboard`,
    description: `A quick overview of ${title.toLowerCase()} and the path to ${page}.`,
    replayHint: true,
    introSelector: `[data-tour="tenant-${slug}-dashboard-header"]`,
    steps: [
      { selector: `[data-tour="tenant-${slug}-dashboard-overview"]`, title: `${title} overview`, description: "Current counts for this module." },
      { selector: `[data-tour="tenant-${slug}-dashboard-summary-error"]`, title: "Summary unavailable", description: `You can still open ${page} from the card below.` },
      { selector: `[data-tour="tenant-${slug}-dashboard-modules"]`, title: `${title} pages`, description: `Open ${page} to view current records and take action.` },
      { selector: `[data-tour="tenant-${slug}-dashboard-chart"]`, title: slug === "meeting-room-booking" ? "Room type chart" : "Status chart", description: slug === "meeting-room-booking" ? "Compare the number of meeting and conference rooms offered on the booking page." : `See how the records in the ${title.toLowerCase()} summary are distributed by status.` },
      { selector: `[data-tour="tenant-${slug}-dashboard-details"]`, title: "Chart details", description: "Read the exact counts for each category shown in the chart.", side: "top" },
    ],
    matches: exact(`/dashboard/tenant/${slug}/dashboard`),
  })),
];

export function getTenantPageTour(pathname: string): BasicPageTour | null {
  const route = TENANT_PAGE_TOURS.find((tour) => tour.matches(pathname));
  if (!route) return null;
  const { matches: _matches, ...tour } = route;
  const steps = (tour.steps || []) as BasicPageTourStep[];
  return { ...tour, steps };
}
