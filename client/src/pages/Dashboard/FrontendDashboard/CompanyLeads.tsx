// @ts-nocheck
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  AlertTriangle, ArrowLeft, Bed, Building2, CalendarDays, CheckCircle2, Coffee, Eye, Download, FileText, Globe, Printer, RefreshCw, Search, Send, Sparkles, Target, UserCheck, Users, X, Wallet, Ticket,
} from "lucide-react";
import { toast } from "sonner";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSelector } from "react-redux";
import useAxiosPrivate from "../../../hooks/useAxiosPrivate";
import useAuth from "../../../hooks/useAuth";
import useDashboardAccess from "../../../hooks/useDashboardAccess";
import useWorkspacePreferences from "../../../hooks/useWorkspacePreferences";
import { canExportReports } from "../../../utils/workspacePlanAccess";
import PageFrame from "../../../components/Pages/PageFrame";
import { statusPillClass } from '../../../lib/status-pill';
import { createReport } from "../../../services/reports";
import ExportReportModal, { type ExportParams } from "../../../components/ExportReportModal";
import ReportExportButton from "@/components/ReportExportButton";
import { isDateInExportPeriod } from '@/utils/export-period';
import { downloadReportFile } from "../../../utils/report-download";
import { WebsiteLeadsSkeleton } from "../../../components/ui/Skeleton";

const HOST_PANEL_STATUSES = ["Pending", "Accepted", "Rejected", "Closed"];

const STAGE_PILL_STYLES = {
  Pending: "bg-amber-50 text-amber-700 border-amber-100",
  Accepted: "bg-blue-50 text-blue-700 border-blue-100",
  Rejected: "bg-rose-50 text-rose-700 border-rose-100",
  Closed: "bg-emerald-50 text-emerald-700 border-emerald-100",
};

const PAYMENT_PILL_STYLES = {
  Pending: "bg-amber-50 text-amber-700 border-amber-100",
  Paid: "bg-emerald-50 text-emerald-700 border-emerald-100",
  Rejected: "bg-rose-50 text-rose-700 border-rose-100",
  Failed: "bg-rose-50 text-rose-700 border-rose-100",
};

function formatMoney(amount, currency) {
  const value = Number(amount) || 0;
  const code = String(currency || "USD").toUpperCase();
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: code, currencyDisplay: "narrowSymbol" }).format(value);
  } catch {
    return `${code} ${value.toFixed(2)}`;
  }
}

function paymentPillLead(lead) {
  const paymentStatus = lead.paymentStatus || (lead.hostPanelStatus === "Rejected" ? "Rejected" : "Pending");
  if (paymentStatus === "Paid") {
    return `Paid · ${formatMoney(lead.paymentBaseAmount, lead.paymentCurrency)}`;
  }
  return paymentStatus;
}

function formatDateLabel(value) {
  if (!value) return "--";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
}

// A "Schedule a Visit" lead is a pre-registered arrival, not a booking. The
// backend stamps a VIS- code when Accept creates the VisitorLog, and the
// website form's inquiryType is "Tour Visit".
function isTourVisitLead(lead) {
  const inquiry = String(lead?.inquiryType || lead?.leadMeta?.inquiryType || "").toLowerCase();
  if (inquiry.includes("tour") || inquiry.includes("visit")) return true;
  return /^VIS-/i.test(String(lead?.bookingCode || ""));
}

// A cafe table reservation. Mirrors the backend's isCafeLeadText so the two
// can never disagree about which leads skip the priced-accept step: the
// backend turns a cafe lead straight into a CafeReservation (free) or a
// cover-charge payment link, never an hourly rate x duration charge.
function isCafeLead(lead) {
  const meta = lead?.leadMeta || {};
  const text = [
    lead?.productType,
    meta.roomType ?? lead?.roomType,
    meta.packageName ?? lead?.packageName,
    meta.product,
    meta.inquiryType ?? lead?.inquiryType,
    meta.websiteUrl,
  ]
    .filter(Boolean)
    .map((value) => String(value).trim())
    .join(" ");
  if (/cafe|coffee shop|table reservation|reserved table|book\s*(?:a\s*)?table/i.test(text)) return true;
  return String(meta.vertical ?? lead?.vertical ?? "").trim().toLowerCase() === "cafe";
}

// A workation package ("7-Day Focus") is sold by consultation: the guest is
// contacted, may visit the property, then gets booked offline. It is not a
// room-night and not a desk tenancy, so the popup must never offer "Onboard as
// Tenant" or a priced Accept for it. Mirrors the backend's isWorkationLead;
// the text check also covers leads mirrored before inquiryType was sent.
function isWorkationLead(lead) {
  const meta = lead?.leadMeta || {};
  if (meta.workationInquiry === true) return true;
  const text = [
    meta.inquiryType ?? lead?.inquiryType ?? "",
    meta.vertical ?? lead?.vertical ?? "",
    lead?.productType,
    meta.packageName,
    meta.product,
    meta.roomType,
    meta.websiteUrl,
  ]
    .filter(Boolean)
    .map((value) => String(value).trim())
    .join(" ");
  return /work[\s-]*ation/i.test(text);
}

// The website stores slots as 24h "11:00"; the CRM/badge should not show that.
function formatSlotLabel(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const match = raw.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return raw;
  const hours = Number(match[1]);
  if (!Number.isFinite(hours) || hours > 23) return raw;
  return `${hours % 12 || 12}:${match[2]} ${hours >= 12 ? "PM" : "AM"}`;
}

function printBookingBadge(lead) {
  const guestName = lead.fullName || "Guest";
  const isTour = isTourVisitLead(lead);
  const bookingCode = lead.bookingCode || "--";
  // DP- codes are Coworking Day Passes — the badge is titled "Day Pass" and
  // names the flexi-desk product, never a meeting room.
  const isDayPass = /^DP-/i.test(bookingCode);
  const roomName = isDayPass
    ? `${lead.roomType || lead.productType || "Day Pass"} — Coworking Flex Desk`
    : lead.roomType || lead.productType || "Room";
  const dateTime = [formatDateLabel(lead.startDate), formatSlotLabel(lead.timeSlot)].filter(Boolean).join(" · ") || "--";
  const printHtml = `
    <html>
      <head>
        <title>${isDayPass ? "Day Pass" : "Booking"} Badge</title>
        <style>
          * { box-sizing: border-box; }
          body { font-family: Arial, sans-serif; padding: 24px; color: #0f172a; }
          .badge { max-width: 360px; border: 1px solid #e2e8f0; border-radius: 16px; padding: 24px; }
          h1 { font-size: 14px; letter-spacing: 0.08em; text-transform: uppercase; color: #64748b; margin: 0 0 16px; }
          .row { margin-bottom: 12px; }
          .label { font-size: 10px; letter-spacing: 0.08em; text-transform: uppercase; color: #94a3b8; margin: 0 0 2px; }
          .value { font-size: 14px; font-weight: 600; margin: 0; }
          .code { font-size: 18px; font-weight: 700; color: #047857; }
        </style>
      </head>
      <body>
        <div class="badge">
          <h1>${isTour ? "Visitor Pass" : isDayPass ? "Day Pass Confirmed" : "Booking Confirmed"}</h1>
          <div class="row"><p class="label">Guest Name</p><p class="value">${guestName}</p></div>
          <div class="row"><p class="label">${isTour ? "Visiting" : isDayPass ? "Pass" : "Room Name"}</p><p class="value">${roomName}</p></div>
          <div class="row"><p class="label">${isTour ? "Visitor Code" : isDayPass ? "Day Pass Code" : "Booking Code"}</p><p class="value code">${bookingCode}</p></div>
          <div class="row"><p class="label">${isDayPass ? "Date (09:00 AM - 07:00 PM)" : "Date / Time"}</p><p class="value">${dateTime}</p></div>
        </div>
        <script>window.onload = function () { window.focus(); window.print(); };</script>
      </body>
    </html>`;
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);
  const iframeDoc = iframe.contentWindow?.document;
  if (!iframeDoc) {
    toast.error("Unable to open print preview right now. Please try again.");
    document.body.removeChild(iframe);
    return;
  }
  iframeDoc.open();
  iframeDoc.write(printHtml);
  iframeDoc.close();
  setTimeout(() => document.body.removeChild(iframe), 2000);
}

function getInitials(value) {
  return String(value || "").trim().split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "LD";
}

function isSameCompanyWebsite(website, companyId, workspaceId, companyName) {
  const websiteCompanyId = String(website?.companyId || "").trim();
  const websiteWorkspaceId = String(website?.workspaceId || "").trim();
  const websiteCompanyName = String(website?.companyName || "").trim().toLowerCase();

  if (companyId && websiteCompanyId) return websiteCompanyId === String(companyId).trim();
  if (workspaceId && websiteWorkspaceId) return websiteWorkspaceId === String(workspaceId).trim();
  return Boolean(companyName) && websiteCompanyName === String(companyName).trim().toLowerCase();
}

export default function CompanyLeads({ leadScope = "website", payoutPage = false }) {
  const location = useLocation();
  const navigate = useNavigate();
  const selectedCompany = useSelector((state) => state.company.selectedCompany);
  const axiosPrivate = useAxiosPrivate();
  const { auth } = useAuth();
  const { plan } = useDashboardAccess();
  const showReportExports = canExportReports(plan);
  const queryClient = useQueryClient();
  // The unit's own currency (Unit Settings) presets every lead payment field on
  // this page — the eye-icon dialog's currency select, its payment summary and
  // the header totals — so a lead is never quoted in a hard-coded default.
  const workspacePreferences = useWorkspacePreferences();
  const workspaceCurrency = String(workspacePreferences.currency || "").trim().toUpperCase();

  const [searchQuery, setSearchQuery] = useState("");
  const [stageFilter, setStageFilter] = useState("All");
  const [selectedLeadId, setSelectedLeadId] = useState(null);
  // Consolidated-payout selection — "Request Payout" swaps the page into the
  // payout view listing every paid, not-yet-invoiced booking; the host
  // ticks the bookings to bundle into the payout request.
  // Selection state for the Request Payout page — derived totals follow
  // the ticked rows, so the button always shows exactly what will be sent.
  // Deep-linked via /key-apps/all-leads/list/request-payout (`payoutPage`) for
  // the All Leads scope; other scopes fall back to local view state.
  const [payoutViewLocal, setPayoutViewLocal] = useState(false);
  const showPayoutView = Boolean(payoutPage) || payoutViewLocal;
  const closePayoutView = () => {
    setPayoutSelectedIds([]);
    if (payoutPage) navigate("/key-apps/all-leads");
    else setPayoutViewLocal(false);
  };
  const openPayoutView = () => {
    const selectedIds = unclaimedLeads.map((l) => String(l._id));
    setPayoutSelectedIds(selectedIds);
    if (isAllLeads) navigate("/key-apps/all-leads/list/request-payout", { state: { payoutLeadIds: selectedIds } });
    else setPayoutViewLocal(true);
  };
  const [payoutSelectedIds, setPayoutSelectedIds] = useState(() =>
    // Selection carried from the leads page through router state — the
    // route change remounts this component, so the tick boxes would
    // otherwise reset. Ticking/deticking still all happens on the page.
    Array.isArray(location.state?.payoutLeadIds) ? location.state.payoutLeadIds.map(String) : [],
  );
  const [isExportingReport, setIsExportingReport] = useState("");
  const [showExportModal, setShowExportModal] = useState(false);
  const [manualAmountPrompt, setManualAmountPrompt] = useState(null); // { leadId } | null
  const onboardingDocsInputRef = useRef(null);
  const [manualAmountValue, setManualAmountValue] = useState("");
  // Empty means "follow Unit Settings"; opening a lead only overrides it for
  // that lead (see acceptLead), never silently for the whole page.
  const [manualCurrencyValue, setManualCurrencyValue] = useState("");
  const [discountType, setDiscountType] = useState("amount"); // "amount" | "percent"
  const [discountValue, setDiscountValue] = useState("");
  const [availabilityInfo, setAvailabilityInfo] = useState(null); // { checked, available, conflictBookingCode } | null
  const [showBookingBadge, setShowBookingBadge] = useState(false);
  const effectiveLeadCurrency = manualCurrencyValue || workspaceCurrency || "USD";
  // The workspace's own code is always selectable (and first), so a unit billing
  // in something outside the common four is still preset correctly.
  const leadCurrencyOptions = useMemo(() => {
    const codes = [manualCurrencyValue, workspaceCurrency, "INR", "USD", "EUR", "GBP"].filter(Boolean);
    return Array.from(new Set(codes));
  }, [manualCurrencyValue, workspaceCurrency]);

  const workspaceId = selectedCompany?.workspaceId || auth?.user?.primaryWorkspace || auth?.user?.workspaceMembership?.workspace || auth?.user?.workspaceId || "";
  const companyId = selectedCompany?.companyId || auth?.user?.companyId || "";
  const companyName = selectedCompany?.companyName || auth?.user?.companyName || "";
  const isAllLeads = String(leadScope).toLowerCase() === "all";
  const isNomadsLeads = String(leadScope).toLowerCase() === "nomads";
  const pageTitle = isAllLeads ? "All Leads" : isNomadsLeads ? "Leads" : "Website Leads";
  const pageDescription = isAllLeads
    ? "All website and nomads leads in one place."
    : isNomadsLeads
    ? "Enquiries received from your Nomads Listings."
    : "Website enquiries received from your published site.";
  const leadLabel = isAllLeads ? "Lead" : isNomadsLeads ? "Nomads lead" : "Website lead";

  const { data: leads = [], isPending, isError } = useQuery({
    queryKey: ["leadCompany", leadScope, companyId, workspaceId],
    enabled: !!(companyId || workspaceId),
    queryFn: async () => {
      if (isAllLeads) {
        const [websiteRes, nomadsRes] = await Promise.all([
          axiosPrivate.get("/api/leads/get-leads", {
            params: { companyId, workspaceId, leadScope: "website" },
            headers: { "Cache-Control": "no-cache" },
          }),
          axiosPrivate.get("/api/leads/get-leads", {
            params: { companyId, workspaceId, leadScope: "nomads" },
            headers: { "Cache-Control": "no-cache" },
          }),
        ]);
        const websiteLeads = (Array.isArray(websiteRes?.data) ? websiteRes.data : []).map((l) => ({ ...l, _leadType: "Website" }));
        const nomadsLeads = (Array.isArray(nomadsRes?.data) ? nomadsRes.data : []).map((l) => ({ ...l, _leadType: "Nomads" }));
        return [...websiteLeads, ...nomadsLeads].sort((a, b) => {
          const aDate = new Date(a.recievedDate || a.receivedDate || a.createdAt || 0).getTime();
          const bDate = new Date(b.recievedDate || b.receivedDate || b.createdAt || 0).getTime();
          return bDate - aDate;
        });
      }
      const response = await axiosPrivate.get("/api/leads/get-leads", {
        params: { companyId, workspaceId, leadScope },
        headers: { "Cache-Control": "no-cache" },
      });
      const rawLeads = Array.isArray(response?.data) ? response.data : [];
      return [...rawLeads].sort((a, b) => {
        const aDate = new Date(a.recievedDate || a.receivedDate || a.createdAt || 0).getTime();
        const bDate = new Date(b.recievedDate || b.receivedDate || b.createdAt || 0).getTime();
        return bDate - aDate;
      });
    },
  });

  const { data: leadPlan } = useQuery({
    queryKey: ["leadPlanLimit", workspaceId],
    enabled: !!workspaceId,
    queryFn: async () => {
      const res = await axiosPrivate.get("/api/leads/plan-limit", { params: { workspaceId } });
      return res.data; // { plan, limit } — limit null means unlimited (custom plan)
    },
  });

  // A cafe lead is accepted into a CafeReservation, not a priced booking: free
  // unless CafeSettings sets a cover charge, in which case Accept creates a
  // Stripe link and emails it. Reading the policy here lets the Accept button
  // say which of those will happen instead of promising a "Confirm & Accept"
  // pricing step that the cafe path never takes.
  const { data: cafePolicy = null } = useQuery({
    queryKey: ["cafeReservationPolicy", workspaceId],
    enabled: !!workspaceId,
    queryFn: async () => {
      const res = await axiosPrivate.get("/api/v1/cafe/settings");
      return res.data?.data?.reservationPolicy || null;
    },
    retry: false,
  });
  const leadLimit = leadPlan?.limit ?? null;
  const planCappedLeads = Number.isFinite(leadLimit) ? leads.slice(0, leadLimit) : leads;
  const lockedLeadsCount = Number.isFinite(leadLimit) ? Math.max(leads.length - leadLimit, 0) : 0;

  const { data: hostInvoices = [] } = useQuery({
    queryKey: ["hostInvoices", workspaceId],
    enabled: !!workspaceId,
    queryFn: async () => {
      const res = await axiosPrivate.get("/api/leads/invoices", { params: { workspaceId } });
      return res.data?.invoices || [];
    },
  });
  // "Received from WONO" can sit at 0 for a long time — WONO pays by bank
  // transfer, nothing flips an invoice's status to "Paid" automatically.
  // Staff mark it Paid manually in Master Panel.
  const receivedFromWonoTotal = hostInvoices
    .filter((i) => i.status === "Paid")
    .reduce((sum, i) => sum + (Number(i.amount) || 0), 0);
  // Issued invoices WONO hasn't paid yet (accounts receivable). Staff flip an
  // invoice to "Paid" in Master Panel when the bank transfer lands; "Rejected"
  // is not receivable, so only "Requested" invoices belong in this bucket.
  const invoicedNotReceivedTotal = hostInvoices
    .filter((i) => i.status === "Requested")
    .reduce((sum, i) => sum + (Number(i.amount) || 0), 0);
  const hostInvoicesCurrency = hostInvoices[0]?.currency || workspaceCurrency || "USD";
  // Unclaimed Payout Balance — every paid, finalized booking not yet rolled
  // into a payout request. "Request Payout" below bundles all of these into
  // one consolidated invoice instead of one per booking.
  const unclaimedLeads = leads.filter((l) => l.paymentStatus === "Paid" && l.bookingCode && !l.invoiceSentToWono);
  const unclaimedPayoutTotal = unclaimedLeads.reduce((sum, l) => sum + (Number(l.paymentBaseAmount) || 0), 0);
  const unclaimedPayoutCurrency = unclaimedLeads[0]?.paymentCurrency || hostInvoicesCurrency;

  // Selection state for the Request Payout panel — derived totals follow
  // the ticked rows, so the button always shows exactly what will be sent.
  const payoutSelectedLeads = unclaimedLeads.filter((l) => payoutSelectedIds.includes(String(l._id)));
  const payoutSelectedTotal = payoutSelectedLeads.reduce((sum, l) => sum + (Number(l.paymentBaseAmount) || 0), 0);
  const payoutCurrency = payoutSelectedLeads[0]?.paymentCurrency || unclaimedPayoutCurrency;
  const allPayoutSelected = unclaimedLeads.length > 0 && payoutSelectedIds.length === unclaimedLeads.length;
  const togglePayoutLead = (leadId) => {
    setPayoutSelectedIds((prev) => prev.includes(leadId) ? prev.filter((id) => id !== leadId) : [...prev, leadId]);
  };
  const toggleAllPayoutLeads = () => {
    setPayoutSelectedIds(allPayoutSelected ? [] : unclaimedLeads.map((l) => String(l._id)));
  };
  // Deep-link without router state (bookmark / direct URL) — tick everything
  // pending as the sensible default once leads are loaded. The derived
  // totals above already intersect with eligibility, so a stale carried-over
  // id can never inflate what actually gets sent.
  useEffect(() => {
    if (!showPayoutView || isPending || unclaimedLeads.length === 0) return;
    setPayoutSelectedIds((prev) => (prev.length === 0 ? unclaimedLeads.map((l) => String(l._id)) : prev));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showPayoutView, isPending, unclaimedLeads.length]);

  const requestMoreLeadsMutation = useMutation({
    mutationFn: async () => {
      const res = await axiosPrivate.post("/api/leads/request-more-leads", { workspaceId });
      return res.data;
    },
    onSuccess: (data) => toast.success(data.message || "Request sent"),
    onError: (err) => toast.error(err.response?.data?.message || "Failed to send request"),
  });

  const { data: website = null, isPending: isWebsitePending, isError: isWebsiteError } = useQuery({
    queryKey: ["companyWebsite", companyId, workspaceId, companyName],
    enabled: !!(companyId || workspaceId || companyName),
    queryFn: async () => {
      const response = await axiosPrivate.get("/api/editor/get-websites", {
        params: { companyId, workspaceId, businessName: companyName },
      });
      const websites = Array.isArray(response?.data) ? response.data : [];
      return websites.find((item) => isSameCompanyWebsite(item, companyId, workspaceId, companyName)) || null;
    },
  });

  const websiteSearchKey = String(website?.searchKey || "").trim();
  const publishedWebsiteUrl = String(website?.deployedUrl || website?.publishedProjectUrl || "").trim();
  const isWebsitePublished = Boolean(website?.isPublished === true || publishedWebsiteUrl);
  const websiteAction = website
    ? {
        label: "Edit Website",
        to: websiteSearchKey
          ? `/key-apps/website-builder/edit-website/${encodeURIComponent(websiteSearchKey)}`
          : "/key-apps/website-builder/dynamic/create-website",
      }
    : {
        label: isWebsiteError ? "Open Website Builder" : "Create Website",
        to: "/key-apps/website-builder",
      };

  const updateLeadMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await axiosPrivate.patch("/api/leads/update-lead", payload);
      return res.data;
    },
    onSuccess: (data) => {
      toast.success(data.message || "Lead updated");
      queryClient.invalidateQueries({ queryKey: ["leadCompany"] });
      setManualAmountPrompt(null);
      setManualAmountValue("");
      setManualCurrencyValue("");
      setDiscountType("amount");
      setDiscountValue("");
      setAvailabilityInfo(null);
    },
    onError: (err, variables) => {
      if (err.response?.data?.requiresManualAmount) {
        setManualAmountPrompt({ leadId: variables.leadId });
        return;
      }
      toast.error(err.response?.data?.message || "Update failed");
    },
  });

  const handleStatusChange = (leadId, newStatus) => {
    updateLeadMutation.mutate({ leadId, hostPanelStatus: newStatus });
  };

  // Safety-net/manual retry — handlePaymentWebhook already finalizes the
  // booking the instant payment is confirmed, so this almost always finds
  // the lead already has a bookingCode and just returns it. Runs in place,
  // no redirect to Visitor Management.
  const finalizeBookingMutation = useMutation({
    mutationFn: async (leadId) => {
      const res = await axiosPrivate.post("/api/leads/finalize-booking", { leadId });
      return res.data;
    },
    onSuccess: (data) => {
      toast.success(data?.message || "Booking finalized");
      queryClient.invalidateQueries({ queryKey: ["leadCompany"] });
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || "Unable to finalize the booking");
    },
  });

  const previewPaymentMutation = useMutation({
    mutationFn: async (leadId) => {
      const res = await axiosPrivate.get("/api/leads/preview-payment", { params: { leadId } });
      return res.data;
    },
  });

  // A lead with no matched Meeting Room / Room / Dorm resource (e.g.
  // co-working) isn't a payable booking — the backend accepts it directly,
  // no amount/payment link, so skip the amount modal entirely for those and
  // just accept. Otherwise open the modal, prefilled with the
  // auto-calculated price when one could be resolved. The host can edit it
  // either way; whatever is in the field is what gets sent.
  const acceptLead = async (lead) => {
    const leadId = lead?._id;
    // A tour/visit has no bookable resource, so there is no amount to collect.
    // Skip the preview call entirely: a coworking tour's productType can match
    // a real Resource name, which would otherwise pop the payment modal.
    if (isTourVisitLead(lead)) {
      updateLeadMutation.mutate({ leadId, hostPanelStatus: "Accepted" });
      return;
    }
    // A cafe table reservation is never priced per hour: the backend
    // creates the CafeReservation (free) or a cover-charge payment link from
    // CafeSettings and ignores manualAmount. Opening the amount stepper here
    // would take a price the server throws away.
    if (isCafeLead(lead)) {
      updateLeadMutation.mutate({ leadId, hostPanelStatus: "Accepted" });
      return;
    }
    // A workation lead is a package sold by consultation: no preview pricing,
    // no amount step, no payment link. Accept just records the enquiry — the
    // host contacts the guest, may schedule a visit, and books offline.
    if (isWorkationLead(lead)) {
      updateLeadMutation.mutate({ leadId, hostPanelStatus: "Accepted" });
      return;
    }
    let preview = null;
    try {
      preview = await previewPaymentMutation.mutateAsync(leadId);
    } catch {
      // Preview failed — fall back to the manual-amount modal so the host
      // can still enter a price by hand.
    }
    if (preview && !preview.resourceId) {
      updateLeadMutation.mutate({ leadId, hostPanelStatus: "Accepted" });
      return;
    }
    setManualAmountPrompt({ leadId });
    setManualAmountValue(Number(preview?.base) > 0 ? String(preview.base) : "");
    // preview.currency is resolved by the server from Unit Settings. When it is
    // blank the field stays empty and the server resolves the currency itself,
    // so a not-yet-loaded client preference can never override the real setting.
    setManualCurrencyValue(preview?.currency || "");
    setDiscountType("amount");
    setDiscountValue("");
    setAvailabilityInfo(preview?.availability || null);
  };

  const manualFeePreview = useMemo(() => {
    const subtotal = Number(manualAmountValue) || 0;
    const rawDiscountValue = Math.max(0, Number(discountValue) || 0);
    const discountAmount = Math.round(
      (discountType === "percent" ? (subtotal * Math.min(rawDiscountValue, 100)) / 100 : Math.min(rawDiscountValue, subtotal)) * 100,
    ) / 100;
    const base = Math.round((subtotal - discountAmount) * 100) / 100;
    const platformFeeAmount = Math.round(base * 0.07 * 100) / 100;
    return {
      subtotal, discountAmount, base, platformFeeAmount,
      total: Math.round((base + platformFeeAmount) * 100) / 100,
    };
  }, [manualAmountValue, discountType, discountValue]);

  const submitManualAmount = () => {
    if (!manualAmountPrompt) return;
    const amount = Number(manualAmountValue);
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error("Enter a valid amount");
      return;
    }
    updateLeadMutation.mutate({
      leadId: manualAmountPrompt.leadId,
      hostPanelStatus: "Accepted",
      manualAmount: amount,
      manualCurrency: manualCurrencyValue,
      discountType,
      discountValue: Number(discountValue) || 0,
    });
  };

  const renderAcceptStepper = (activeStep) => (
    <div className="flex items-center justify-center gap-2 mb-4">
      {[["1", "Lead Details"], ["2", "Confirm & Accept"]].map(([num, label], i) => (
        <div key={num} className="flex items-center gap-2">
          <div className="flex items-center gap-1.5">
            <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-pmedium ${
              Number(num) === activeStep ? "bg-[#2563EB] text-white" : Number(num) < activeStep ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-400"
            }`}>{num}</span>
            <span className={`text-[11px] font-pmedium ${Number(num) === activeStep ? "text-slate-900" : "text-slate-400"}`}>{label}</span>
          </div>
          {i === 0 && <span className="w-6 h-px bg-slate-200" />}
        </div>
      ))}
    </div>
  );

  const notifySlotUnavailableMutation = useMutation({
    mutationFn: async (leadId) => {
      const res = await axiosPrivate.post("/api/leads/notify-slot-unavailable", { leadId });
      return res.data;
    },
    onSuccess: (data) => {
      toast.success(data.message || "Client notified");
      queryClient.invalidateQueries({ queryKey: ["leadCompany"] });
      setManualAmountPrompt(null);
      setAvailabilityInfo(null);
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || "Failed to notify client");
    },
  });

  const sendOnboardingDocsMutation = useMutation({
    mutationFn: async ({ leadId, files }) => {
      const formData = new FormData();
      formData.append("leadId", leadId);
      formData.append("workspaceId", workspaceId);
      files.forEach((file) => formData.append("documents", file));
      const res = await axiosPrivate.post("/api/leads/send-onboarding-docs", formData);
      return res.data;
    },
    onSuccess: (data) => {
      toast.success(data?.message || "Documents emailed to the client");
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || "Failed to send documents");
    },
  });

  const requestPayoutMutation = useMutation({
    mutationFn: async (leadIds) => {
      const res = await axiosPrivate.post("/api/leads/send-invoice-to-wono", {
        workspaceId,
        leadIds,
      });
      return res.data;
    },
    onSuccess: (data) => {
      toast.success(data.message || "Payout requested");
      queryClient.invalidateQueries({ queryKey: ["leadCompany"] });
      queryClient.invalidateQueries({ queryKey: ["hostInvoices", workspaceId] });
      closePayoutView();
      setPayoutSelectedIds([]);
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || "Failed to request payout");
    },
  });

  // Preview counterpart to requestPayoutMutation — hits a read-only
  // endpoint that runs the SAME PDF generator on the ticked selection and
  // streams the draft back (nothing saved, nothing marked as sent), so the
  // host opens it in a browser tab before committing the payout request.
  const previewPayoutMutation = useMutation({
    mutationFn: async (leadIds) => {
      const res = await axiosPrivate.post(
        "/api/leads/preview-payout-invoice",
        { workspaceId, leadIds },
        { responseType: "blob" },
      );
      return res.data;
    },
    onSuccess: (pdfBlob) => {
      const url = URL.createObjectURL(new Blob([pdfBlob], { type: "application/pdf" }));
      window.open(url, "_blank");
      // Give the viewer time to load before the blob is reclaimed.
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    },
    onError: async (err) => {
      let message = "Failed to preview invoice";
      const data = err?.response?.data;
      if (data instanceof Blob) {
        try {
          message = JSON.parse(await data.text())?.message || message;
        } catch { /* not JSON — keep the generic message */ }
      }
      toast.error(message);
    },
  });

  // Per-row counterpart to requestPayoutMutation above — same endpoint,
  // scoped to one lead instead of every unbilled booking in the workspace.
  const sendIndividualInvoiceMutation = useMutation({
    mutationFn: async (leadId) => {
      const res = await axiosPrivate.post("/api/leads/send-invoice-to-wono", { workspaceId, leadId });
      return res.data;
    },
    onSuccess: (data) => {
      toast.success(data.message || "Invoice sent to WONO");
      queryClient.invalidateQueries({ queryKey: ["leadCompany"] });
      queryClient.invalidateQueries({ queryKey: ["hostInvoices", workspaceId] });
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || "Failed to send invoice");
    },
  });

  const leadStats = useMemo(() => {
    const total = leads.length;
    const pending = leads.filter((l) => (l.hostPanelStatus || "Pending") === "Pending").length;
    const closed = leads.filter((l) => l.hostPanelStatus === "Closed").length;
    const paidLeads = leads.filter((l) => l.paymentStatus === "Paid");
    // Host's net take — base amount only, excludes the 7% WoNo platform fee
    // the client's total payment also covers.
    const paymentsReceivedTotal = paidLeads.reduce((sum, l) => sum + (Number(l.paymentBaseAmount) || 0), 0);
    const paymentsReceivedCurrency = paidLeads[0]?.paymentCurrency || workspaceCurrency || "USD";
    return [
      { label: "Pending", value: pending, icon: Sparkles },
      { label: "Closed", value: closed, icon: CheckCircle2 },
      { label: "Payments Received", value: formatMoney(paymentsReceivedTotal, paymentsReceivedCurrency), icon: Wallet },
      {
        label: "Leads Remaining",
        value: Number.isFinite(leadLimit) ? `${Math.max(leadLimit - total, 0)} / ${leadLimit}` : "Unlimited",
        icon: Target,
      },
      { label: "Yet to Received from WONO", value: formatMoney(invoicedNotReceivedTotal, hostInvoicesCurrency), icon: FileText },
      { label: "Received from WONO", value: formatMoney(receivedFromWonoTotal, hostInvoicesCurrency), icon: Wallet },
    ];
  }, [leads, pageTitle, leadLimit, invoicedNotReceivedTotal, receivedFromWonoTotal, hostInvoicesCurrency, workspaceCurrency]);

  const visibleLeads = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return planCappedLeads.filter((lead) => {
      const matchesStage = stageFilter === "All" || (lead.hostPanelStatus || "Pending") === stageFilter;
      const matchesQuery = !query || [lead.fullName, lead.mobileNumber, lead.email, lead.source, lead.vertical, lead.productType, lead.companyName, lead._leadType]
        .filter(Boolean).some((v) => String(v).toLowerCase().includes(query));
      return matchesStage && matchesQuery;
    });
  }, [planCappedLeads, searchQuery, stageFilter]);

  const selectedLead = useMemo(
    () => leads.find((l) => l._id === selectedLeadId) || null,
    [leads, selectedLeadId],
  );

  useEffect(() => {
    const searchRecord = location.state?.globalSearchRecord;
    if (searchRecord?.type !== "lead" || isPending) return;
    const recordId = String(searchRecord?.record?._id || searchRecord?.record?.id || "");
    const matchingLead = leads.find((lead) => String(lead?._id || lead?.id || "") === recordId);
    setSearchQuery(String(location.state?.globalSearchQuery || searchRecord?.record?.fullName || ""));
    if (matchingLead) setSelectedLeadId(matchingLead._id || matchingLead.id);
    navigate(`${location.pathname}${location.search}`, { replace: true, state: {} });
  }, [isPending, leads, location.pathname, location.search, location.state, navigate]);

  const handleExportReport = async ({ format, dataWindow, period, reportMonth, dateFrom, dateTo }: ExportParams) => {
    const reportFormat = format === "Excel" ? "Excel" : "PDF";
    const exportLeads = visibleLeads.filter((lead) => isDateInExportPeriod(lead.recievedDate || lead.receivedDate || lead.createdAt || lead.updatedAt, { dateFrom, dateTo }));
    if (!exportLeads.length) { toast.error(`There are no ${pageTitle.toLowerCase()} to export for the selected period.`); return; }
    setIsExportingReport(reportFormat);
    try {
      const response = await createReport({
        title: `${pageTitle} Report`, department: "Sales", category: "Other", dataWindow,
        reportMonth, period: period || pageTitle,
        generatedBy: auth?.user?.fullName || auth?.user?.name || (isNomadsLeads ? "Nomads Team" : "Website Team"), format: reportFormat,
        description: pageDescription, sourceType: "custom", sourceRef: isNomadsLeads ? "nomads-leads" : "website-leads",
        reportRows: exportLeads.slice(0, 100).map((lead, index) => ({
          label: `${index + 1}. ${lead.fullName || leadLabel}`,
          value: [lead.mobileNumber || "No phone", lead.email || "No email", lead.source || (isNomadsLeads ? "Nomad" : "Website"), lead.productType || lead.vertical || "No product", lead.hostPanelStatus || "Pending", formatDateLabel(lead.recievedDate || lead.receivedDate || lead.createdAt)].join(" | "),
        })),
        monthlyData: [],
      });
      await downloadReportFile(response?.data?.download?.url, { openInNewTab: false });
      toast.success(`${reportFormat} report saved to Reports.`);
      window.dispatchEvent(new Event("reports:refresh"));
    } catch (error) { toast.error(error?.message || `Failed to export ${pageTitle.toLowerCase()} report.`); }
    finally { setIsExportingReport(""); }
  };

  if (isPending) {
    return (
      <div className="p-2 lg:p-2.5 min-h-full text-[#0F172A] font-sans text-[12px]">
        <PageFrame>
          <WebsiteLeadsSkeleton label={`Loading ${pageTitle.toLowerCase()}`} />
        </PageFrame>
      </div>
    );
  }

  if (isError) return <span className="text-red-500">Error Loading Leads</span>;

  // REQUEST PAYOUT PAGE — an in-page view (not a popup) listing every paid
  // booking that hasn't been invoiced to WONO yet. Tick boxes pick which
  // ones to bundle into the consolidated invoice; "Select all" ticks every
  // pending one. Back returns to the leads list untouched.
  if (showPayoutView) {
    return (
      <div className="p-2 lg:p-2.5 min-h-full text-[#0F172A] font-sans text-[12px]">
        <PageFrame>
          <div className="flex flex-col gap-4 text-slate-700 font-sans">

            {/* HEADER */}
            <div className="mb-1">
              {/* <button type="button" onClick={closePayoutView}
                className="flex items-center gap-1.5 text-[11px] font-pmedium text-slate-400 hover:text-slate-600 mb-2"
              ><ArrowLeft size={13} /> Back to {pageTitle}</button> */}
              {/* <p className="text-[10px] font-pmedium text-slate-400 uppercase tracking-widest">Settlement &amp; Payouts</p> */}
              <h1 className="text-title font-pmedium text-primary uppercase mt-0.5">Request Payout</h1>
              <p className="text-xs font-pmedium text-slate-500 mt-1">
                Tick the paid bookings to bundle into one consolidated invoice to WONO.
              </p>
            </div>

            {/* STAT CARDS */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-1 shrink-0">
              <div className="bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm flex justify-between items-center transition-all hover:shadow-md border-l-4 border-l-blue-500">
                <div className="min-w-0">
                  <p className="text-[10px] font-pmedium text-blue-600 uppercase tracking-widest mb-1">Total Unclaimed</p>
                  <p className="text-[15px] font-pmedium text-slate-900">{formatMoney(unclaimedPayoutTotal, unclaimedPayoutCurrency)}</p>
                </div>
                <div className="p-2 rounded-2xl bg-blue-50 text-blue-600 shrink-0"><FileText size={16} /></div>
              </div>
              <div className="bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm flex justify-between items-center transition-all hover:shadow-md border-l-4 border-l-emerald-500">
                <div className="min-w-0">
                  <p className="text-[10px] font-pmedium text-emerald-600 uppercase tracking-widest mb-1">Selected Amount</p>
                  <p className="text-[15px] font-pmedium text-slate-900">{formatMoney(payoutSelectedTotal, payoutCurrency)}</p>
                </div>
                <div className="p-2 rounded-2xl bg-emerald-50 text-emerald-600 shrink-0"><Wallet size={16} /></div>
              </div>
              <div className="bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm flex justify-between items-center transition-all hover:shadow-md border-l-4 border-l-violet-500">
                <div className="min-w-0">
                  <p className="text-[10px] font-pmedium text-violet-600 uppercase tracking-widest mb-1">Bookings Selected</p>
                  <p className="text-[15px] font-pmedium text-slate-900">{payoutSelectedLeads.length} / {unclaimedLeads.length}</p>
                </div>
                <div className="p-2 rounded-2xl bg-violet-50 text-violet-600 shrink-0"><CheckCircle2 size={16} /></div>
              </div>
            </div>

            {/* INVOICE LIST */}
            <div className="bg-white/80 backdrop-blur-md rounded-2xl border border-slate-100 shadow-sm overflow-hidden flex flex-col min-h-[400px]">
              {unclaimedLeads.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
                  <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600"><CheckCircle2 size={28} /></div>
                  <h3 className="text-[15px] font-pmedium text-slate-900">Nothing pending</h3>
                  <p className="mt-2 max-w-md text-[12px] font-pmedium leading-relaxed text-slate-500">
                    Every paid booking has already been invoiced to WONO.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto flex-1">
                  <table className="w-full text-left min-w-[900px]">
                    <thead className="bg-slate-50/50 text-[10px] font-pmedium text-slate-500 uppercase tracking-widest border-b border-slate-100/60">
                      <tr>
                        <th className="px-5 py-4 w-10">
                          <input
                            type="checkbox"
                            className="h-4 w-4 accent-[#2563EB]"
                            checked={allPayoutSelected}
                            onChange={toggleAllPayoutLeads}
                            disabled={requestPayoutMutation.isPending}
                            aria-label={`Select all ${unclaimedLeads.length} pending invoices`}
                          />
                        </th>
                        <th className="px-5 py-4">Booking Code</th>
                        <th className="px-5 py-4">Guest</th>
                        <th className="px-5 py-4">Product</th>
                        <th className="px-5 py-4">Received Date</th>
                        <th className="px-5 py-4">Payment Status</th>
                        <th className="px-5 py-4 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100/60">
                      {unclaimedLeads.map((lead) => {
                        const isChecked = payoutSelectedIds.includes(String(lead._id));
                        const pt = (lead.productType || "").trim();
                        const v = (lead.vertical || "").trim();
                        const product = pt && pt.toLowerCase() !== "co-working" ? pt : (v && v.toLowerCase() !== "co-working" ? v : "co-working");
                        return (
                          <tr key={lead._id} className={`transition-colors ${isChecked ? "bg-blue-50/40" : "hover:bg-slate-50/50"}`}>
                            <td className="px-5 py-4">
                              <input
                                type="checkbox"
                                className="h-4 w-4 accent-[#2563EB]"
                                checked={isChecked}
                                onChange={() => togglePayoutLead(String(lead._id))}
                                disabled={requestPayoutMutation.isPending}
                              />
                            </td>
                            <td className="px-5 py-4"><span className="text-[12px] font-pmedium text-slate-900">{lead.bookingCode}</span></td>
                            <td className="px-5 py-4">
                              <div className="flex items-center gap-2.5">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-[10px] font-pmedium text-white shadow-sm">{getInitials(lead.fullName)}</div>
                                <p className="text-[12px] font-pmedium text-slate-900">{lead.fullName}</p>
                              </div>
                            </td>
                            <td className="px-5 py-4"><span className="text-[12px] font-pmedium text-slate-700">{product}</span></td>
                            <td className="px-5 py-4"><p className="text-[12px] font-pmedium text-slate-700">{formatDateLabel(lead.recievedDate || lead.receivedDate || lead.createdAt)}</p></td>
                            <td className="px-5 py-4">
                              <span className="rounded-full border px-2.5 py-1 whitespace-nowrap text-[10px] font-pmedium uppercase tracking-wider bg-emerald-50 text-emerald-700 border-emerald-100">
                                Paid
                              </span>
                            </td>
                            <td className="px-5 py-4 text-right"><span className="text-[12px] font-pmedium text-slate-900">{formatMoney(lead.paymentBaseAmount, lead.paymentCurrency)}</span></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* FOOTER */}
              <div className="px-5 py-4 border-t border-slate-100/60 flex items-center justify-between gap-3 bg-white">
                <div>
                  <p className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Selected ({payoutSelectedLeads.length})</p>
                  <p className="text-[15px] font-pmedium text-slate-900">{formatMoney(payoutSelectedTotal, payoutCurrency)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={closePayoutView}
                    disabled={requestPayoutMutation.isPending}
                    className="px-4 py-2.5 rounded-xl text-[12px] font-pmedium border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-60"
                  >Cancel</button>
                  <button
                    type="button"
                    onClick={() => previewPayoutMutation.mutate(payoutSelectedIds)}
                    disabled={payoutSelectedIds.length === 0 || previewPayoutMutation.isPending || requestPayoutMutation.isPending}
                    title="Open the same PDF this payout request would send to WONO"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-[12px] font-pmedium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  ><FileText size={14} /> {previewPayoutMutation.isPending ? "Building PDF..." : "Preview Invoice"}</button>
                  <button
                    type="button"
                    onClick={() => requestPayoutMutation.mutate(payoutSelectedIds)}
                    disabled={payoutSelectedIds.length === 0 || requestPayoutMutation.isPending}
                    className="px-4 py-2.5 rounded-xl text-[12px] font-pmedium bg-[#2563EB] text-white hover:bg-blue-700 disabled:opacity-60"
                  >{requestPayoutMutation.isPending ? "Requesting..." : `Send Invoice — ${formatMoney(payoutSelectedTotal, payoutCurrency)}`}</button>
                </div>
              </div>
            </div>

          </div>
        </PageFrame>
      </div>
    );
  }


  return (
    <div className="p-2 lg:p-2.5 min-h-full text-[#0F172A] font-sans text-[12px]">
      <PageFrame>
        <div className="flex flex-col gap-4 text-slate-700 font-sans">

          {/* HEADER */}
          <div className="mb-1 flex flex-col md:flex-row justify-between items-start md:items-end gap-1.5" data-tour="wb-leads-header">
            <div>
              <h2 className="text-title font-pmedium text-primary uppercase flex items-center gap-1.5">
                {pageTitle}
              </h2>
              <p className="text-xs font-pmedium text-slate-500 mt-1">
                {pageDescription}
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap self-end md:self-auto">
              {unclaimedPayoutTotal > 0 && (
                <button type="button"
                  onClick={() => {
                    // Enter the payout selection page with everything ticked —
                    // "Request Payout" on all pending bookings remains the
                    // one-click default, the host just unticks to slim it down.
                    openPayoutView();
                  }}
                  title="Bundle unbilled, paid bookings into one consolidated payout request."
                  className="px-4 py-2.5 rounded-xl text-[12px] font-pmedium bg-[#2563EB] text-white hover:bg-blue-700 disabled:opacity-60"
                >Request Payout — {formatMoney(unclaimedPayoutTotal, unclaimedPayoutCurrency)}</button>
              )}
              {showReportExports && (
                <>
                  <ReportExportButton onClick={() => setShowExportModal(true)} isExporting={Boolean(isExportingReport)} aria-label={`Export ${pageTitle.toLowerCase()}`} />
                </>
              )}
            </div>
          </div>

          {/* STAT CARDS */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 mb-1 shrink-0">
            <div className="bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm flex justify-between items-center transition-all hover:shadow-md border-l-4 border-l-amber-500">
              <div className="min-w-0">
                <p className="text-[10px] font-pmedium text-amber-600 uppercase tracking-widest mb-1">Pending</p>
                <p className="text-[15px] font-pmedium text-slate-900">{leadStats[0]?.value ?? 0}</p>
              </div>
              <div className="p-2 rounded-2xl bg-amber-50 text-amber-600 shrink-0"><Sparkles size={16} /></div>
            </div>
            <div className="bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm flex justify-between items-center transition-all hover:shadow-md border-l-4 border-l-emerald-500">
              <div className="min-w-0">
                <p className="text-[10px] font-pmedium text-emerald-600 uppercase tracking-widest mb-1">Closed</p>
                <p className="text-[15px] font-pmedium text-slate-900">{leadStats[1]?.value ?? 0}</p>
              </div>
              <div className="p-2 rounded-2xl bg-emerald-50 text-emerald-600 shrink-0"><CheckCircle2 size={16} /></div>
            </div>
            <div className="bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm flex justify-between items-center transition-all hover:shadow-md border-l-4 border-l-violet-500">
              <div className="min-w-0">
                <p className="text-[10px] font-pmedium text-violet-600 uppercase tracking-widest mb-1">Leads Remaining</p>
                <p className="text-[15px] font-pmedium text-slate-900">{leadStats[3]?.value ?? "-"}</p>
              </div>
              <div className="p-2 rounded-2xl bg-violet-50 text-violet-600 shrink-0"><Target size={16} /></div>
            </div>
            <div className="bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm flex justify-between items-center transition-all hover:shadow-md border-l-4 border-l-blue-500">
              <div className="min-w-0">
                <p className="text-[10px] font-pmedium text-blue-600 uppercase tracking-widest mb-1">Yet to Received from WONO</p>
                <p className="text-[15px] font-pmedium text-slate-900">{leadStats[4]?.value ?? 0}</p>
              </div>
              <div className="p-2 rounded-2xl bg-blue-50 text-blue-600 shrink-0"><FileText size={16} /></div>
            </div>
            <div className="bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm flex justify-between items-center transition-all hover:shadow-md border-l-4 border-l-teal-500">
              <div className="min-w-0">
                <p className="text-[10px] font-pmedium text-teal-600 uppercase tracking-widest mb-1">Received from WONO</p>
                <p className="text-[15px] font-pmedium text-slate-900">{leadStats[5]?.value ?? 0}</p>
              </div>
              <div className="p-2 rounded-2xl bg-teal-50 text-teal-600 shrink-0"><Wallet size={16} /></div>
            </div>
          </div>

          {lockedLeadsCount > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[12px] font-pmedium text-amber-800">
                Showing {planCappedLeads.length} of {leads.length} leads on your <span className="capitalize">{leadPlan?.plan || "basic"}</span> plan.
                {" "}{lockedLeadsCount} more {lockedLeadsCount === 1 ? "lead is" : "leads are"} locked — upgrade to see them.
              </p>
              <button type="button" onClick={() => requestMoreLeadsMutation.mutate()} disabled={requestMoreLeadsMutation.isPending}
                className="px-4 py-2 rounded-xl text-[12px] font-pmedium bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-60"
              >{requestMoreLeadsMutation.isPending ? "Sending..." : "Request More Leads"}</button>
            </div>
          )}

          {/* TABLE */}
          <div className="bg-white/80 backdrop-blur-md rounded-2xl border border-slate-100 shadow-sm overflow-hidden flex flex-col min-h-[500px]">
            <div className="p-3 sm:p-4 lg:p-5 border-b border-slate-100/60 flex flex-col xl:flex-row justify-between items-start xl:items-center gap-3 sm:gap-4 bg-slate-50/50">
              {/* STATUS FILTER PILLS */}
              <div className="w-full overflow-x-auto mb-3 [&::-webkit-scrollbar]:hidden" data-tour="wb-leads-status-filter">
                <div className="flex items-center gap-1.5 overflow-x-auto">
                  <button onClick={() => setStageFilter("All")}
                    className={`px-3 py-1.5 rounded-lg text-[11px] sm:text-[12px] font-pmedium whitespace-nowrap transition-all ${stageFilter === "All" ? "bg-[#2563EB] text-white shadow-sm shadow-blue-200" : "bg-slate-100/70 text-slate-500 hover:bg-slate-200/70 hover:text-slate-700"}`}
                  >All</button>
                  {HOST_PANEL_STATUSES.map((status) => {
                    return (
                      <button key={status} onClick={() => setStageFilter(status)}
                        className={`px-3 py-1.5 rounded-lg text-[11px] sm:text-[12px] font-pmedium whitespace-nowrap transition-all ${stageFilter === status ? "bg-[#2563EB] text-white shadow-sm shadow-blue-200" : "bg-slate-100/70 text-slate-500 hover:bg-slate-200/70 hover:text-slate-700"}`}
                      >{status}</button>
                    );
                  })}
                </div>
              </div>
              <div />
              <div className="flex items-center gap-3 w-full xl:w-auto flex-wrap sm:flex-nowrap">
                <div className="relative flex-1 min-w-[180px]">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" size={15} />
                  <input type="text" placeholder="Search" data-tour="wb-leads-search"
                    value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-4 py-2.5 bg-slate-100/70 border-0 rounded-lg text-[12px] font-pmedium text-slate-500 focus:ring-2 focus:ring-[#2563EB]/20 outline-none transition-all placeholder:text-slate-500" />
                </div>
              </div>
            </div>

            {visibleLeads.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center" data-tour="wb-leads-empty-state">
                <div className={`mb-4 flex h-16 w-16 items-center justify-center rounded-full ${leads.length === 0 ? "bg-blue-50 text-[#2563EB]" : "bg-slate-50 text-slate-400"}`}>
                  <Target size={28} />
                </div>
                <h3 className="text-[15px] font-pmedium text-slate-900">
                  {leads.length === 0 ? "No leads yet" : `No matching ${pageTitle.toLowerCase()} found`}
                </h3>
                <p className="mt-2 max-w-md text-[12px] font-pmedium leading-relaxed text-slate-500">
                  {leads.length === 0
                    ? isWebsitePending
                      ? "Checking your website so we can show the right next step."
                      : isWebsiteError
                        ? "Open Website Builder to check your website and choose the next step."
                        : !website
                          ? "Create your website to start receiving enquiries. New submissions will appear here automatically."
                          : isWebsitePublished
                            ? "Your website is live and ready to receive enquiries. New submissions will appear here automatically."
                            : "Your website is saved but not live yet. Finish editing and publish it to start receiving enquiries."
                    : "Try another search term or clear the current status and search filters."}
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                  {leads.length === 0 ? (
                    <Link
                      to={websiteAction.to}
                      aria-disabled={isWebsitePending}
                      className={`inline-flex items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-[11px] font-pmedium uppercase tracking-wider text-white transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 ${isWebsitePending ? "pointer-events-none opacity-60" : ""}`}
                    >
                      <Globe size={14} /> {isWebsitePending ? "Checking Website" : websiteAction.label}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setStageFilter("All");
                      }}
                      className="inline-flex items-center justify-center rounded-lg bg-[#2563EB] px-4 py-2.5 text-[11px] font-pmedium uppercase tracking-wider text-white transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
                    >
                      Clear Filters
                    </button>
                  )}
                  {leads.length === 0 && isWebsitePublished && publishedWebsiteUrl && (
                    <a
                      href={publishedWebsiteUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-[11px] font-pmedium text-slate-600 transition-colors hover:border-blue-200 hover:bg-blue-50 hover:text-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
                    >
                      <Eye size={14} /> View Live Website
                    </a>
                  )}
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left min-w-[1040px]" data-tour="wb-leads-table">
                  <thead className="bg-slate-50/50 text-[10px] font-pmedium text-slate-500 uppercase tracking-widest border-b border-slate-100/60">
                    <tr>
                      <th className="px-5 py-4">Lead Names</th>
                      <th className="px-5 py-4">Source</th>
                      <th className="px-5 py-4">Product</th>
                      <th className="px-5 py-4">Status</th>
                      <th className="px-5 py-4">Payment Status</th>
                      <th className="px-5 py-4">Received Date</th>
                      <th className="px-5 py-4 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100/60">
                    {visibleLeads.map((lead) => {
                      const websiteStageStyle = STAGE_PILL_STYLES[lead.hostPanelStatus || "Pending"] || "bg-slate-50 text-slate-600 border-slate-200";
                      const paymentStyle = PAYMENT_PILL_STYLES[lead.paymentStatus || "Pending"] || "bg-slate-50 text-slate-600 border-slate-200";
                      return (
                        <tr key={lead._id} className="hover:bg-slate-50/50 transition-colors group">
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-2.5">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-[10px] font-pmedium text-white shadow-sm">{getInitials(lead.fullName)}</div>
                              <div>
                                <p className="text-[12px] font-pmedium text-slate-900">{lead.fullName}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-4"><span className="text-[12px] font-pmedium text-slate-700">{lead._leadType || lead.source || "Website"}</span></td>
                          <td className="px-5 py-4">
                            {(() => {
                              const pt = (lead.productType || "").trim();
                              const v = (lead.vertical || "").trim();
                              const product = pt && pt.toLowerCase() !== "co-working" ? pt : (v && v.toLowerCase() !== "co-working" ? v : "co-working");
                              return <p className="text-[12px] font-pmedium text-slate-700">{product}</p>;
                            })()}
                          </td>
                          <td className="px-5 py-4">
                            <span className={`rounded-full border px-2.5 py-1 text-[10px] font-pmedium uppercase tracking-wider ${websiteStageStyle}`}>
                              {lead.hostPanelStatus || "Pending"}
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            <span className={`rounded-full border px-2.5 py-1 whitespace-nowrap text-[10px] font-pmedium uppercase tracking-wider ${paymentStyle}`}>
                              {paymentPillLead(lead)}
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            <p className="text-[12px] font-pmedium text-slate-700">{formatDateLabel(lead.recievedDate || lead.receivedDate || lead.createdAt)}</p>
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex items-center justify-center gap-1.5">
                              <button type="button" onClick={() => setSelectedLeadId(lead._id)} data-tour="wb-leads-view"
                                title="View details" aria-label={`View details for ${lead.fullName}`}
                                className="p-1.5 bg-slate-100 text-slate-600 hover:bg-blue-100 hover:text-blue-700 rounded-lg transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"><Eye size={15} strokeWidth={2.5} aria-hidden="true" /></button>
                              {lead.paymentStatus === "Paid" && lead.bookingCode && !lead.invoiceSentToWono && (
                                <button type="button"
                                  onClick={() => sendIndividualInvoiceMutation.mutate(lead._id)}
                                  disabled={sendIndividualInvoiceMutation.isPending}
                                  title="Send invoice to WONO" aria-label={`Send invoice to WONO for ${lead.fullName}`}
                                  className="p-1.5 bg-slate-100 text-slate-600 hover:bg-emerald-100 hover:text-emerald-700 rounded-lg transition-all disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"><Send size={15} strokeWidth={2.5} aria-hidden="true" /></button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* DETAIL MODAL */}
          {selectedLead && (
            <div className="fixed inset-0 bg-[#0F172A]/40 backdrop-blur-sm flex items-center justify-center z-50 p-3">
              <div
                className="bg-white rounded-[2rem] max-w-xl w-full shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-200 border border-white/70 max-h-[90vh]"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Header */}
                <div className="p-5 sm:p-6 border-b border-slate-100 bg-blue-50/30 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-full flex items-center justify-center text-[12px] font-pmedium shadow-sm shrink-0 bg-[#2563EB] text-white">
                      {getInitials(selectedLead.fullName)}
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base lg:text-lg font-pmedium tracking-tight text-slate-800 truncate">{selectedLead.fullName}</h2>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <span className={statusPillClass(selectedLead.hostPanelStatus || "Pending")}>{selectedLead.hostPanelStatus || "Pending"}</span>
                        <span className={statusPillClass(paymentPillLead(selectedLead))}>{paymentPillLead(selectedLead)}</span>
                        {(() => {
                          const pt = (selectedLead.productType || "").trim();
                          const v = (selectedLead.vertical || "").trim();
                          const label = pt && pt.toLowerCase() !== "co-working" ? pt : (v && v.toLowerCase() !== "co-working" ? v : "");
                          return label ? (
                            <span className={statusPillClass(label)}>{label}</span>
                          ) : null;
                        })()}
                      </div>
                    </div>
                  </div>
                  <button type="button" onClick={() => { setSelectedLeadId(null); setShowBookingBadge(false); }} className="w-8 h-8 bg-white border border-slate-200 rounded-xl flex items-center justify-center text-slate-400 shadow-sm hover:text-slate-700 hover:bg-slate-50 transition-colors shrink-0"><X size={16} /></button>
                </div>

                {/* Body */}
                <div className="p-5 sm:p-6 space-y-5 overflow-y-auto bg-white">
                {manualAmountPrompt ? (
                  <>
                    {renderAcceptStepper(2)}
                    <button type="button" onClick={() => setManualAmountPrompt(null)} className="text-[11px] font-pmedium text-slate-400 hover:text-slate-600 mb-2 flex items-center gap-1">&larr; Back to Lead Details</button>
                    <h3 className="text-[13px] font-pmedium text-slate-900 mb-1">Confirm Booking Amount</h3>
                    <p className="text-[11px] text-slate-500 mb-4">
                      {previewPaymentMutation.isPending
                        ? "Calculating price…"
                        : Number(manualAmountValue) > 0
                          ? "Pre-filled from the listed price — change it if needed."
                          : "Couldn't auto-calculate this price (e.g. co-working isn't priced by the hour or night). Enter the amount."}
                    </p>

                    {availabilityInfo?.checked && (
                      availabilityInfo.available ? (
                        <div className="flex items-center gap-1.5 text-[11px] font-pmedium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 mb-3">
                          <CheckCircle2 size={13} /> Slot available
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 text-[11px] font-pmedium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2 mb-3">
                          <X size={13} /> Already booked ({availabilityInfo.conflictBookingCode || "another booking"}) for this slot
                        </div>
                      )
                    )}

                    <label className="block text-[10px] uppercase tracking-widest font-pmedium text-slate-500 mb-1">Amount</label>
                    <input type="number" min="0" step="0.01" autoFocus value={manualAmountValue}
                      onChange={(e) => setManualAmountValue(e.target.value)}
                      placeholder="e.g. 15000"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-[12px] font-pmedium mb-3 outline-none focus:border-blue-400"
                    />
                    <label className="block text-[10px] uppercase tracking-widest font-pmedium text-slate-500 mb-1">Currency</label>
                    <select value={effectiveLeadCurrency} onChange={(e) => setManualCurrencyValue(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-[12px] font-pmedium mb-3 outline-none focus:border-blue-400"
                    >
                      {leadCurrencyOptions.map((code) => <option key={code} value={code}>{code}</option>)}
                    </select>

                    <label className="block text-[10px] uppercase tracking-widest font-pmedium text-slate-500 mb-1">Discount (optional)</label>
                    <div className="flex items-center gap-2 mb-4">
                      <input type="number" min="0" step="0.01" value={discountValue}
                        onChange={(e) => setDiscountValue(e.target.value)}
                        placeholder="0"
                        className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-[12px] font-pmedium outline-none focus:border-blue-400"
                      />
                      <select value={discountType} onChange={(e) => setDiscountType(e.target.value)}
                        className="rounded-xl border border-slate-200 px-2 py-2 text-[12px] font-pmedium outline-none focus:border-blue-400"
                      >
                        <option value="amount">{effectiveLeadCurrency}</option>
                        <option value="percent">%</option>
                      </select>
                    </div>

                    {manualFeePreview.subtotal > 0 && (
                      <div className="bg-slate-50/60 border border-slate-100 rounded-xl p-3 mb-2 space-y-1.5">
                        <div className="flex justify-between text-[11px] font-pmedium text-slate-600">
                          <span>Subtotal</span>
                          <span>{formatMoney(manualFeePreview.subtotal, effectiveLeadCurrency)}</span>
                        </div>
                        {manualFeePreview.discountAmount > 0 && (
                          <div className="flex justify-between text-[11px] font-pmedium text-rose-600">
                            <span>Discount</span>
                            <span>-{formatMoney(manualFeePreview.discountAmount, effectiveLeadCurrency)}</span>
                          </div>
                        )}
                        <div className="flex justify-between text-[11px] font-pmedium text-slate-600">
                          <span>WoNo platform fee (7%)</span>
                          <span>{formatMoney(manualFeePreview.platformFeeAmount, effectiveLeadCurrency)}</span>
                        </div>
                        <div className="flex justify-between text-[12px] font-pmedium text-slate-900 pt-1.5 border-t border-slate-200">
                          <span>Total payable</span>
                          <span>{formatMoney(manualFeePreview.total, effectiveLeadCurrency)}</span>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                  {(selectedLead.hostPanelStatus || "Pending") === "Pending" && !isCafeLead(selectedLead) && !isWorkationLead(selectedLead) && renderAcceptStepper(1)}
                  <div>
                    <h3 className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest border-b border-slate-100 pb-2 mb-3 flex items-center gap-2">
                      <Users size={14} /> Contact Information
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50/60 p-4 rounded-2xl border border-slate-100">
                      <div>
                        <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1">Received On</p>
                        <p className="text-[12px] font-pmedium text-slate-900">{formatDateLabel(selectedLead.recievedDate || selectedLead.receivedDate || selectedLead.createdAt)}</p>
                      </div>
                      <div>
                        <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1">Received Via</p>
                        <p className="text-[12px] font-pmedium text-slate-900">
                          {selectedLead._leadType || (() => {
                            const s = (selectedLead.source || "").toLowerCase();
                            if (s === "nomad" || s === "nomads") return "Nomads Listings";
                            if (s.includes("preview")) return "Website Preview";
                            if (s.includes("hosted") || s.includes("live") || s.includes("wono")) return "Hosted Website";
                            if (s.includes("direct")) return "Direct";
                            return selectedLead.source || "Website";
                          })()}
                        </p>
                      </div>
                    </div>
                  </div>

                  {(() => {
                    const norm = (v) => String(v || "").toLowerCase().trim();
                    const vertical = norm(selectedLead.vertical);
                    const product = norm(selectedLead.productType);
                    const nop = norm(selectedLead.noOfPeople);

                    const isRedundant = (val) => {
                      const s = norm(val);
                      return !s || s === vertical || s === product || (vertical && product && s === `${vertical} · ${product}`);
                    };
                    const sameAsNop = (val) => { const s = norm(val); return !s || s === nop; };

                    const pt = (selectedLead.productType || "").trim();
                    const v = (selectedLead.vertical || "").trim();
                    const productLabel = pt && pt.toLowerCase() !== "co-working" ? pt : (v && v.toLowerCase() !== "co-working" ? v : "");

                    const sd = selectedLead.startDate || null;
                    const ed = selectedLead.endDate || null;
                    const dur = selectedLead.stayDuration && !(sd && ed) ? selectedLead.stayDuration : null;
                    const room = !isRedundant(selectedLead.roomType) ? selectedLead.roomType : null;
                    const dorm = !isRedundant(selectedLead.dormType) && norm(selectedLead.dormType) !== norm(selectedLead.roomType) ? selectedLead.dormType : null;
                    const att = !sameAsNop(selectedLead.attendees) ? selectedLead.attendees : null;
                    const inq = !isRedundant(selectedLead.inquiryType) ? selectedLead.inquiryType : null;
                    const slot = selectedLead.timeSlot || null;
                    const endTime = selectedLead.endTime || null;
                    const seating = selectedLead.seating || null;
                    const meetingLength = selectedLead.duration || null;
                    const bud = selectedLead.budget || null;
                    const loc = selectedLead.location || null;
                    // A tour lead's date/slot is when the guest is expected, not a
                    // stay range — label it the way the guest filled it in.
                    const isTour = isTourVisitLead(selectedLead);

                    const fields = [
                      productLabel && { label: "Product / Service", value: productLabel },
                      selectedLead.noOfPeople && { label: "No. of People", value: selectedLead.noOfPeople },
                      sd && { label: isTour ? "Visit Date" : "Start Date", value: formatDateLabel(sd) },
                      ed && { label: "End Date", value: formatDateLabel(ed) },
                      dur && { label: "Stay Duration", value: dur },
                      room && { label: "Room Type", value: room },
                      dorm && { label: "Bed / Dorm Type", value: dorm },
                      att && { label: "Attendees / Team Size", value: att },
                      inq && { label: "Inquiry Type", value: inq },
                      slot && { label: isTour ? "Visit Time" : "Preferred Time / Slot", value: endTime ? `${slot} – ${endTime}` : slot },
                      meetingLength && { label: "Duration", value: meetingLength },
                      seating && { label: "Seating", value: seating },
                      bud && { label: "Budget", value: bud },
                      loc && { label: "Location", value: loc },
                    ].filter(Boolean);

                    if (!fields.length) return null;
                    return (
                      <div>
                        <h3 className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest border-b border-slate-100 pb-2 mb-3 flex items-center gap-2">
                          <Target size={14} /> Booking / Enquiry Details
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50/60 p-4 rounded-2xl border border-slate-100">
                          {fields.map(({ label, value }) => (
                            <div key={label}>
                              <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1">{label}</p>
                              <p className="text-[12px] font-pmedium text-slate-900">{value}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Only a payable booking has a payment summary. A tour/visit
                      (and any other non-payable enquiry) is "Not Required" — showing
                      it would print ₹0 booking amount, ₹0 platform fee and
                      "Total payable ₹0" for something nobody is paying for. */}
                  {selectedLead.hostPanelStatus === "Accepted" && (selectedLead.paymentStatus || "Pending") !== "Not Required" && (
                    <div>
                      <h3 className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest border-b border-slate-100 pb-2 mb-3 flex items-center gap-2">
                        <CheckCircle2 size={14} /> Payment Summary
                      </h3>
                      <div className="bg-slate-50/60 p-4 rounded-2xl border border-slate-100 space-y-2.5">
                        {(() => {
                          const currency = selectedLead.paymentCurrency || workspaceCurrency || "USD";
                          const subtotal = Number(selectedLead.paymentSubtotalAmount) || 0;
                          const discountAmount = Number(selectedLead.discountAmount) || 0;
                          const base = Number(selectedLead.paymentBaseAmount) || 0;
                          const fee = Number(selectedLead.paymentPlatformFeeAmount) || 0;
                          const total = Number(selectedLead.paymentTotalAmount) || 0;
                          const isPaid = (selectedLead.paymentStatus || "Pending") === "Paid";
                          return (
                            <>
                              {discountAmount > 0 && (
                                <>
                                  <div className="flex justify-between items-center gap-3 text-[12px] font-pmedium">
                                    <span className="text-slate-500">Subtotal</span>
                                    <span className="text-slate-900">{formatMoney(subtotal, currency)}</span>
                                  </div>
                                  <div className="flex justify-between items-center gap-3 text-[12px] font-pmedium">
                                    <span className="text-slate-500">Discount</span>
                                    <span className="text-rose-600">-{formatMoney(discountAmount, currency)}</span>
                                  </div>
                                </>
                              )}
                              <div className="flex justify-between items-center gap-3 text-[12px] font-pmedium">
                                <span className="text-slate-500">Booking amount</span>
                                <span className="text-slate-900">{formatMoney(base, currency)}</span>
                              </div>
                              <div className="flex justify-between items-center gap-3 text-[12px] font-pmedium">
                                <span className="text-slate-500">Platform fee</span>
                                <span className="text-slate-900">{selectedLead.paymentPlatformFeePercent ?? 7}% — {formatMoney(fee, currency)}</span>
                              </div>
                              <div className="flex justify-between items-center gap-3 text-[12px] font-pmedium">
                                <span className="text-slate-500">Booking status</span>
                                <span className={statusPillClass(selectedLead.paymentStatus || "Pending")}>{isPaid ? "Paid" : "Awaiting Payment"}</span>
                              </div>
                              <div className="flex justify-between items-center gap-3 bg-white border border-slate-100 rounded-xl px-3.5 py-3">
                                <span className="text-[9px] uppercase font-pmedium tracking-widest text-slate-500">Total payable</span>
                                <span className="text-[15px] font-pmedium text-slate-900">{formatMoney(total, currency)}</span>
                              </div>
                            </>
                          );
                        })()}
                      </div>
                    </div>
                  )}

                  {selectedLead.message && (
                    <div>
                      <h3 className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest border-b border-slate-100 pb-2 mb-3 flex items-center gap-2">
                        <FileText size={14} /> Message
                      </h3>
                      <div className="bg-slate-50/60 p-4 rounded-2xl border border-slate-100">
                        <p className="text-[12px] font-pmedium leading-5 text-slate-700">{selectedLead.message}</p>
                      </div>
                    </div>
                  )}
                  </>
                )}
                </div>

                {/* Footer — decision actions per reference flow */}
                {manualAmountPrompt ? (
                  <div className="p-4 sm:p-5 bg-slate-50 border-t border-slate-100 shrink-0 flex items-center gap-2.5">
                    <button type="button" onClick={() => setManualAmountPrompt(null)} disabled={updateLeadMutation.isPending}
                      className="flex-1 py-2.5 rounded-xl text-[12px] font-pmedium bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-60"
                    >Cancel</button>
                    {availabilityInfo?.checked && !availabilityInfo.available ? (
                      <button type="button"
                        onClick={() => notifySlotUnavailableMutation.mutate(manualAmountPrompt.leadId)}
                        disabled={notifySlotUnavailableMutation.isPending}
                        title="Rejects the lead and emails the client to pick another slot."
                        className="flex-1 py-2.5 rounded-xl text-[12px] font-pmedium bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-60"
                      >{notifySlotUnavailableMutation.isPending ? "Notifying..." : "Notify Client — Slot Unavailable"}</button>
                    ) : (
                      <button type="button" onClick={submitManualAmount}
                        disabled={updateLeadMutation.isPending}
                        className="flex-1 py-2.5 rounded-xl text-[12px] font-pmedium bg-[#2563EB] text-white hover:bg-blue-700 disabled:opacity-60"
                      >{updateLeadMutation.isPending ? "confirming..." : "confirm"}</button>
                    )}
                  </div>
                ) : (
                  (() => {
                    const hostStatus = selectedLead.hostPanelStatus || "Pending";
                    const paymentStatus = selectedLead.paymentStatus || "Pending";
                    const isBusy = updateLeadMutation.isPending || previewPaymentMutation.isPending || finalizeBookingMutation.isPending;
                    const openAccept = () => acceptLead(selectedLead);
                    const rejectLead = () => handleStatusChange(selectedLead._id, "Rejected");
                    // Coworking / monthly-tenancy enquiries are accepted without a
                    // payment link (the backend marks them "Not Required") — there is
                    // no bookable room, so instead of creating a booking the host
                    // onboards the client as a tenant company on the Sales page.
                    // `vertical` alone isn't a reliable signal here — Day Pass is
                    // also tagged vertical "Co-Working" on the website builder, but
                    // IS payable, so only trust paymentStatus (set by the backend's
                    // isNonBookingInquiry check).
                    // A workation package is "Not Required" too, but it is not a
                    // co-working tenancy — it is a package sold by consultation.
                    const isWorkationInquiry = isWorkationLead(selectedLead);
                    const isCoworkingInquiry = paymentStatus === "Not Required";
                    // A tour is also "Not Required", but it is an expected
                    // arrival — show the visitor pass, not a tenant upsell.
                    const isTourVisit = isTourVisitLead(selectedLead);
                    // A cafe lead has no amount step — Accept either creates the
                    // table reservation or emails a cover-charge payment link,
                    // so the button has to name the outcome.
                    const isCafeInquiry = isCafeLead(selectedLead);
                    const cafePartySize = Math.max(1, Number(selectedLead.noOfPeople) || 1);
                    const cafeCoverCharge = cafePolicy?.type === "cover_charge"
                      ? (Number(cafePolicy.coverChargeAmount) || 0) * (cafePolicy.chargeBasis === "per_person" ? cafePartySize : 1)
                      : 0;
                    // DP- codes mark Coworking Day Passes — their modal shows a
                    // day-pass register link instead of the meeting-room one.
                    const isDayPassBooking = /^DP-/i.test(String(selectedLead.bookingCode || ""));
                    // CR- codes mark a Cafe table reservation.
                    const isCafeReservation = /^CR-/i.test(String(selectedLead.bookingCode || ""));
                    // HS- codes mark a hostel dorm stay, CL- codes a co-living
                    // room stay — each deep-links to its own booking page's
                    // Reservations tab where the check-in row is waiting. Any
                    // other booking code falls back to the meeting-room page.
                    const isHostelBooking = /^HS-/i.test(String(selectedLead.bookingCode || ""));
                    const isCoLivingBooking = /^CL-/i.test(String(selectedLead.bookingCode || ""));
                    const isMeetingRoomBooking = Boolean(selectedLead.bookingCode) && !isTourVisit && !isDayPassBooking && !isCafeReservation && !isHostelBooking && !isCoLivingBooking;
                    // Paid and bookable, but no booking ID — either the automatic
                    // finalize failed (the backend now records why) or this lead
                    // predates auto-finalize. Either way the host must be able to
                    // act on it, not just read "Payment received".
                    const needsBooking = paymentStatus === "Paid" && !selectedLead.bookingCode && !isCoworkingInquiry && !isTourVisit;
                    const sendOnboardingDocs = (e) => {
                      const files = Array.from(e.target.files || []);
                      e.target.value = "";
                      if (!files.length) return;
                      sendOnboardingDocsMutation.mutate({ leadId: selectedLead._id, files });
                    };
                    const onboardAsTenant = () => {
                      navigate("/department-accesses/sales-department/tenant-companies", {
                        state: {
                          openAddModal: true,
                          prefillLead: {
                            leadId: selectedLead._id,
                            companyName: selectedLead.companyName || "",
                            clientName: selectedLead.fullName || "",
                            email: selectedLead.email || "",
                            contactNumber: selectedLead.mobileNumber || "",
                            startDate: selectedLead.startDate || "",
                            openDesks: Number(selectedLead.noOfPeople) || 1,
                          },
                        },
                      });
                    };
                    const baseButton = "flex-1 py-2.5 rounded-xl font-pmedium text-[12px] transition-colors shadow-sm flex items-center justify-center gap-1.5 min-w-[110px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1";
                    const actionButton = "py-2.5 px-3.5 rounded-xl font-pmedium text-[12px] transition-colors shadow-sm flex items-center justify-center gap-1.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1";
                    const StatusIcon = isTourVisit ? CalendarDays : isDayPassBooking ? Ticket : isCafeReservation ? Coffee : isHostelBooking ? Bed : isCoLivingBooking ? Building2 : FileText;
                    if (hostStatus !== "Pending" && hostStatus !== "Accepted") return null;
                    return (
                      <div className="p-4 sm:p-5 bg-slate-50 border-t border-slate-100 shrink-0 flex flex-wrap items-center gap-2.5">
                        {hostStatus === "Pending" && (
                          <>
                            <button type="button" onClick={rejectLead} disabled={isBusy}
                              className={`${baseButton} bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 focus-visible:ring-rose-300 disabled:opacity-60`}
                            ><X size={14} /> Reject</button>
                            <button type="button" onClick={openAccept} disabled={isBusy}
                              title={isCafeInquiry
                                ? cafeCoverCharge > 0
                                  ? `Accepts the lead and emails the guest a ${formatMoney(cafeCoverCharge, "INR")} cover-charge payment link.`
                                  : "Accepts the lead and creates the table reservation — no payment is collected."
                                : undefined}
                              className={`${baseButton} bg-[#2563EB] text-white hover:bg-blue-700 focus-visible:ring-[#2563EB]/40 disabled:opacity-60`}
                            >{isCafeInquiry && cafeCoverCharge <= 0
                              ? <><CheckCircle2 size={14} /> Accept &amp; reserve table</>
                              : isCafeInquiry
                                ? <><CheckCircle2 size={14} /> Accept &amp; send {formatMoney(cafeCoverCharge, "INR")} link</>
                                : <><CheckCircle2 size={14} /> Accept</>}</button>
                          </>
                        )}
                        {hostStatus === "Accepted" && (
                          <div className="w-full space-y-3">
                            {selectedLead.bookingFailureReason && (
                              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[11px] text-rose-700">
                                <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                                <div className="min-w-0">
                                  <p className="font-pmedium text-rose-800">Payment received, booking not created</p>
                                  <p className="mt-0.5 break-words text-rose-600">
                                    {selectedLead.bookingFailureReason}
                                    {selectedLead.bookingFailedAt ? ` — ${formatDateLabel(selectedLead.bookingFailedAt)}` : ""}
                                  </p>
                                </div>
                              </div>
                            )}
                            {/* Tier 1: full-width status banner — the schedule/code
                                never competes with the action buttons for space. */}
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-100/80 bg-blue-50/70 px-3.5 py-2.5 text-[11px] font-pmedium text-slate-700">
                              <div className="flex min-w-0 items-center gap-2">
                                <StatusIcon size={14} className="shrink-0 text-[#2563EB]" />
                                <span className="min-w-0">
                                  {isWorkationInquiry ? (
                                    <>
                                      Workation package enquiry — contact the guest to confirm
                                      {selectedLead.visitorId ? " · visit pass issued" : ""}
                                    </>
                                  ) : isTourVisit ? (
                                    <>
                                      Tour scheduled for <strong className="font-pmedium text-slate-900">{formatDateLabel(selectedLead.startDate)}</strong>
                                      {selectedLead.timeSlot ? ` at ${formatSlotLabel(selectedLead.timeSlot)}` : ""}
                                    </>
                                  ) : selectedLead.bookingCode ? (
                                    <>{isDayPassBooking ? "Day pass" : isCafeReservation ? "Reservation" : "Booking"} confirmed</>
                                  ) : isCoworkingInquiry ? (
                                    "Coworking enquiry — ready to onboard as a tenant"
                                  ) : paymentStatus !== "Paid" ? (
                                    `Awaiting payment — ${formatMoney(selectedLead.paymentTotalAmount, selectedLead.paymentCurrency || workspaceCurrency)} payable`
                                  ) : (
                                    "Payment received — ready to finalize"
                                  )}
                                </span>
                              </div>
                              {selectedLead.bookingCode && (
                                <span className="shrink-0 rounded-md border border-blue-200 bg-white px-2 py-0.5 font-mono text-[11px] tracking-wide text-[#2563EB]">
                                  {selectedLead.bookingCode}
                                </span>
                              )}
                            </div>

                            {/* Tier 2: buttons get a row of their own, and wrap
                                cleanly when a lead has multiple destinations. */}
                            <div className="flex flex-wrap items-center justify-between gap-2.5">
                              <button type="button"
                                onClick={() => { setSelectedLeadId(null); setShowBookingBadge(false); }}
                                className={`${actionButton} border border-slate-200 bg-white text-slate-600 hover:bg-slate-50`}
                              >Close</button>
                              <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
                                {selectedLead.bookingCode && (
                                  <>
                                    <button type="button" onClick={() => setShowBookingBadge(true)} disabled={isBusy}
                                      className={`${actionButton} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-60`}
                                    ><Printer size={14} /> {isTourVisit ? "Print / View Visitor Badge" : "Print / View Badge"}</button>
                                    {/* A visit is scheduled by Accept (VisitorLog with a
                                        VIS- code). Open that pass directly; the button
                                        only creates one for leads accepted before this
                                        existed, so a tour never ends up with two
                                        passes for the same person. */}
                                    {isTourVisit && (
                                      selectedLead.visitorId ? (
                                        <button type="button"
                                          onClick={() => navigate(`/visitors/visitor-management?tab=daily&visitorCode=${encodeURIComponent(selectedLead.bookingCode || "")}`)}
                                          disabled={isBusy}
                                          className={`${actionButton} border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-60`}
                                        ><UserCheck size={14} /> View Visitor Pass</button>
                                      ) : (
                                        <button type="button"
                                          onClick={() => updateLeadMutation.mutate({ leadId: selectedLead._id, hostPanelStatus: "Accepted" })}
                                          disabled={isBusy}
                                          className={`${actionButton} border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-60`}
                                        ><UserCheck size={14} /> Create a Visit</button>
                                      )
                                    )}
                                    {isDayPassBooking && (
                                      <button type="button"
                                        onClick={() => navigate("/key-apps/co-working-management/day-passes")}
                                        disabled={isBusy}
                                        className={`${actionButton} border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-60`}
                                      ><Ticket size={14} /> View in Coworking Register</button>
                                    )}
                                    {isCafeReservation && (
                                      <button type="button"
                                        onClick={() => navigate("/key-apps/cafe-management/reservations")}
                                        disabled={isBusy}
                                        className={`${actionButton} border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-60`}
                                      ><Coffee size={14} /> View in Cafe Reservations</button>
                                    )}
                                    {/* Hostel dorm stay — lands straight on the
                                        Reservations tab where the check-in row is. */}
                                    {isHostelBooking && (
                                      <button type="button"
                                        onClick={() => navigate("/common-modules/hostel-booking/list?tab=reservations")}
                                        disabled={isBusy}
                                        className={`${actionButton} border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-60`}
                                      ><Bed size={14} /> View in Hostel Bookings</button>
                                    )}
                                    {/* Co-living room stay. */}
                                    {isCoLivingBooking && (
                                      <button type="button"
                                        onClick={() => navigate("/common-modules/room-booking/list?tab=reservations")}
                                        disabled={isBusy}
                                        className={`${actionButton} border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-60`}
                                      ><Building2 size={14} /> View in Room Bookings</button>
                                    )}
                                    {/* Any other booking code is a meeting-room booking. */}
                                    {isMeetingRoomBooking && (
                                      <button type="button"
                                        onClick={() => navigate("/common-modules/meeting-room-booking/list?module=external_booking")}
                                        disabled={isBusy}
                                        className={`${actionButton} border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-60`}
                                      ><CalendarDays size={14} /> View in Meeting Rooms</button>
                                    )}
                                  </>
                                )}
                                {!selectedLead.bookingCode && isCoworkingInquiry && !isWorkationInquiry && (
                                  <>
                                    <input type="file" ref={onboardingDocsInputRef} multiple hidden
                                      accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,image/jpeg,image/png,image/webp"
                                      onChange={sendOnboardingDocs} />
                                    <button type="button"
                                      onClick={() => onboardingDocsInputRef.current?.click()}
                                      disabled={isBusy || sendOnboardingDocsMutation.isPending}
                                      className={`${actionButton} border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-60`}
                                    >
                                      {sendOnboardingDocsMutation.isPending
                                        ? <><RefreshCw size={14} className="animate-spin" /> Sending…</>
                                        : <><FileText size={14} /> Send Documents</>}
                                    </button>
                                    <button type="button" onClick={onboardAsTenant} disabled={isBusy}
                                      className={`${actionButton} border border-[#2563EB] bg-[#2563EB] text-white hover:bg-blue-700 focus-visible:ring-[#2563EB]/40 disabled:opacity-60`}
                                    ><Users size={14} /> Onboard as Tenant</button>
                                  </>
                                )}
                                {/* No inline form here: the visit itself (who, when,
                                    purpose) belongs to the front desk's visitor form.
                                    Send them there with this lead's details already
                                    filled in instead of re-keying them here. */}
                                {isWorkationInquiry && !selectedLead.bookingCode && (
                                  <button type="button"
                                    onClick={() => navigate("/visitors/visitor-management?tab=daily", {
                                      state: {
                                        openVisitorForm: true,
                                        visitorMode: "tour",
                                        prefillVisitor: {
                                          leadId: selectedLead._id,
                                          pocName: selectedLead.fullName || "",
                                          pocPhone: selectedLead.mobileNumber || "",
                                          pocEmail: selectedLead.email || "",
                                          company: selectedLead.companyName || "",
                                          teamSize: String(selectedLead.noOfPeople || ""),
                                          preferredSpace: selectedLead.productType || "",
                                          budgetRange: selectedLead.budget || "",
                                          tourNotes: [
                                            selectedLead.productType
                                              ? `Workation package: ${selectedLead.productType}`
                                              : "Workation package enquiry",
                                            selectedLead.startDate
                                              ? `Stay ${formatDateLabel(selectedLead.startDate)} → ${formatDateLabel(selectedLead.endDate)}`
                                              : "",
                                            selectedLead.noOfPeople ? `${selectedLead.noOfPeople} guest(s)` : "",
                                            `Lead ${selectedLead._id}`,
                                          ].filter(Boolean).join(" · "),
                                        },
                                      },
                                    })}
                                    className={`${actionButton} border border-[#2563EB] bg-[#2563EB] text-white hover:bg-blue-700 focus-visible:ring-[#2563EB]/40`}
                                  ><UserCheck size={14} /> Schedule a Visit</button>
                                )}
                                {needsBooking && (
                                  <button type="button"
                                    onClick={() => finalizeBookingMutation.mutate(selectedLead._id)}
                                    disabled={isBusy}
                                    className={`${actionButton} border ${selectedLead.bookingFailureReason ? "border-rose-600 bg-rose-600 hover:bg-rose-700" : "border-[#2563EB] bg-[#2563EB] hover:bg-blue-700"} text-white focus-visible:ring-[#2563EB]/40 disabled:opacity-60`}
                                  >
                                    {finalizeBookingMutation.isPending
                                      ? <><RefreshCw size={14} className="animate-spin" /> Creating…</>
                                      : <><RefreshCw size={14} /> {selectedLead.bookingFailureReason ? "Retry booking" : "Create booking"}</>}
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()
                )}
              </div>
            </div>
          )}

        </div>
      </PageFrame>

      {showBookingBadge && selectedLead && (() => {
        const isDayPassBadge = /^DP-/i.test(String(selectedLead.bookingCode || ""));
        const isTourBadge = isTourVisitLead(selectedLead);
        return (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-[#0F172A]/85 backdrop-blur-sm" onClick={() => setShowBookingBadge(false)}>
          <div className="w-full max-w-lg overflow-hidden rounded-[32px] border border-emerald-200 bg-white shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="bg-emerald-50 px-6 py-5 border-b border-emerald-100 flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
                  <CheckCircle2 size={20} />
                </div>
                <div>
                  <p className="text-[10px] font-pmedium uppercase tracking-widest text-emerald-600">{isTourBadge ? "Visitor Pre-Registered" : isDayPassBadge ? "Day Pass Confirmed" : "Booking Confirmed"}</p>
                  <h3 className="mt-0.5 text-lg font-pmedium text-emerald-950">{isTourBadge ? "Tour visit scheduled" : isDayPassBadge ? "Coworking day pass confirmed" : "Website booking confirmed"}</h3>
                  <p className="mt-0.5 text-[12px] font-pmedium text-emerald-900/70">{isTourBadge ? "The visitor pass is ready — the guest checks in at the front desk on the visit date." : "A confirmation email with this booking ID has been sent to the guest."}</p>
                </div>
              </div>
              <button type="button" onClick={() => setShowBookingBadge(false)} aria-label="Close badge preview"
                className="w-9 h-9 rounded-full bg-white text-emerald-700 shadow-sm hover:bg-emerald-100 transition-all flex items-center justify-center"
              ><X size={16} /></button>
            </div>
            <div className="p-6 space-y-3.5">
              <div className="rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/60 p-4 text-center">
                <p className="text-[9px] font-pmedium uppercase tracking-widest text-emerald-600">{isTourBadge ? "Visitor Code" : isDayPassBadge ? "Day Pass Code" : "Booking Code"}</p>
                <p className="mt-1 text-3xl font-pmedium tracking-[0.15em] text-emerald-700">{selectedLead.bookingCode}</p>
                <p className="mt-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">Saved and ready to verify at the front desk</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-slate-100 bg-slate-50 p-3.5">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Guest Name</p>
                  <p className="mt-1 text-[13px] font-pmedium text-slate-900">{selectedLead.fullName || "Guest"}</p>
                </div>
                <div className="rounded-2xl border border-slate-100 bg-slate-50 p-3.5">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">{isTourBadge ? "Visiting" : isDayPassBadge ? "Pass" : "Room"}</p>
                  <p className="mt-1 text-[13px] font-pmedium text-slate-900">
                    {isDayPassBadge
                      ? `${selectedLead.roomType || selectedLead.productType || "Day Pass"} — Coworking Flex Desk`
                      : selectedLead.roomType || selectedLead.productType || "Room"}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-100 bg-slate-50 p-3.5 sm:col-span-2">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Date / Time</p>
                  <p className="mt-1 text-[13px] font-pmedium text-slate-900">
                    {[formatDateLabel(selectedLead.startDate), formatSlotLabel(selectedLead.timeSlot) || (isDayPassBadge ? "09:00 AM - 07:00 PM" : "")].filter(Boolean).join(" · ") || "--"}
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => printBookingBadge(selectedLead)}
                className="w-full rounded-2xl bg-[#2563EB] px-5 py-3 text-[10px] font-pmedium uppercase tracking-wider text-white shadow-sm transition-all hover:bg-blue-700 active:scale-95 flex items-center justify-center gap-1.5"
              ><Printer size={13} /> Print Badge</button>
            </div>
          </div>
        </div>
        );
      })()}

      <ExportReportModal
        isOpen={showExportModal}
        onClose={() => setShowExportModal(false)}
        title={`Export ${pageTitle}`}
        subtitle="Select format and date range to export."
        department="Sales"
        category="Other"
        sourceRef={isNomadsLeads ? "nomads-leads" : "website-leads"}
        reportTitle={`${pageTitle} Report`}
        defaultDataWindow="Custom"
        onExport={handleExportReport}
      />

    </div>
  );
}
