import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import useAxiosPrivate from "../../../hooks/useAxiosPrivate";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import PageShell from "../../../components/page/PageShell";
import ModuleHeader from "../../../components/page/ModuleHeader";
import MetricCardGrid, { type MetricCard, type MetricTone } from "../../../components/page/MetricCardGrid";
import DataTable, { type DataColumn } from "../../../components/page/DataTable";
import { toast } from "sonner";
import { MdVerified } from "react-icons/md";
import {
  AlertTriangle,
  BadgeCheck,
  BadgeX,
  Ban,
  CalendarClock,
  Clock,
  CreditCard,
  ExternalLink,
  Eye,
  FileText,
  Layers,
  Loader2,
  Receipt,
  RefreshCw,
} from "lucide-react";
import { statusPillClass } from "../../../lib/status-pill";
import VerifyBusinessForm from "./VerifyBusinessForm";
import { isAutopayLive, useBadgeAutopayPortal } from "../../../hooks/useBadgeAutopay";
import VerifyBusinessPlanModal from "../../../components/VerifyBusinessPlanModal";
import { TIER_OPTIONS } from "./verifyBusinessTiers";

type Tab = "listings" | "documents" | "history";

// Public page for a listing on wono.co — same helper/URL shape as the
// Listings page's own "Open this listing live on wono.co" link.
function getLiveListingUrl(item: any) {
  const name = String(item?.companyName || "").trim();
  if (!name) return "";
  const params = new URLSearchParams();
  const type = String(item?.companyType || "").trim();
  const city = String(item?.city || "").trim();
  const country = String(item?.country || "").trim();
  if (type) params.set("companyType", type);
  if (city) params.set("state", city);
  if (country) params.set("country", country);
  const query = params.toString();
  return `https://wono.co/listings/${encodeURIComponent(name)}${query ? `?${query}` : ""}`;
}

function getInitials(value: string) {
  return (
    String(value || "")
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0])
      .join("")
      .toUpperCase() || "N"
  );
}

const formatDate = (value?: string | null) => {
  if (!value) return "--";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "--";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
};

const tierLabel = (value?: string | null) =>
  TIER_OPTIONS.find((t) => t.value === value)?.label || value || "--";

const VERIFY_DISABLED_REASON =
  "Add and activate a listing — or get your existing wono.co listings approved — to enable verification.";

const NOTICE_TONES = {
  blue: "border-blue-200 bg-blue-50 text-blue-800",
  amber: "border-amber-200 bg-amber-50 text-amber-800",
  rose: "border-rose-200 bg-rose-50 text-rose-800",
};

const isBadgeShown = (item: any) =>
  item.verifiedBadgeVisible ?? (item.isVerified && !item.verifiedBadgeHidden);

const VerifyBusiness = () => {
  const axiosPrivate = useAxiosPrivate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>("listings");
  const [formOpen, setFormOpen] = useState(false);
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const { data: overview, isPending, isError, refetch } = useQuery({
    queryKey: ["verify-business-overview"],
    queryFn: async () => {
      const response = await axiosPrivate.get("/api/verify-business/overview");
      return response.data;
    },
  });

  const { data: history = [], isPending: isHistoryPending } = useQuery({
    queryKey: ["verify-business-history"],
    queryFn: async () => {
      const response = await axiosPrivate.get("/api/verify-business/history");
      return response.data?.data || [];
    },
    enabled: tab === "history",
  });

  const payMutation = useMutation({
    mutationFn: async (tier: string) => {
      const response = await axiosPrivate.post("/api/verify-business/pay", {
        requestedTier: tier,
      });
      return response.data;
    },
    onSuccess: (data) => {
      if (data?.paymentLinkUrl) {
        window.location.href = data.paymentLinkUrl;
      } else {
        toast.error("Payment link wasn't returned — please try again.");
      }
    },
    onError: (error: any) => {
      toast.error(
        error?.response?.data?.message || "Failed to start payment",
      );
    },
  });

  const autopayPortal = useBadgeAutopayPortal();

  const badgeVisibilityMutation = useMutation({
    mutationFn: async ({
      businessId,
      hidden,
    }: {
      businessId: string;
      hidden: boolean;
    }) => {
      const response = await axiosPrivate.patch(
        "/api/verify-business/badge-visibility",
        { businessId, hidden },
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["verify-business-overview"] });
    },
    onError: (error: any) => {
      toast.error(
        error?.response?.data?.message || "Failed to update badge visibility",
      );
    },
  });

  const verification = overview?.verification;
  const reqStatus: string | undefined = verification?.status;
  const isApproved = reqStatus === "approved";
  const isPaid = isApproved && verification?.paymentStatus === "paid";
  const endsAt: string | null = verification?.verificationExpiresAt || null;
  const daysLeft = endsAt
    ? Math.ceil((new Date(endsAt).getTime() - Date.now()) / (24 * 60 * 60 * 1000))
    : 0;
  const expired = isPaid && daysLeft <= 0;
  // First payment after approval uses the plan already chosen in the form -
  // no second plan prompt.
  const firstPaymentDue = isApproved && !isPaid;
  // Every approved request starts with a free 3-month period (isFreePeriod);
  // the first paid renewal turns it off.
  const isFreePeriod = Boolean(verification?.isFreePeriod);
  const canVerify = Boolean(overview?.eligible);
  const autopay = verification?.autopay;
  const autopayLive = isAutopayLive(autopay);
  const chargeFailed = autopay?.status === "past_due";
  const autopayCancelled = autopay?.status === "canceling";
  const listings = overview?.listings || [];
  const documents = verification?.proofDocuments || [];
  const paidHistory = history.filter((entry: any) => entry.status === "paid");

  const query = searchQuery.trim().toLowerCase();
  const visibleListings = listings.filter((item: any) =>
    [item.companyName, item.companyTitle, item.companyType, item.city, item.state, item.country].some((value) =>
      String(value || "").toLowerCase().includes(query),
    ),
  );

  const openPlanModal = () => setPlanModalOpen(true);

  // Renewal emails, and HostPanel's post-login redirect for an
  // owner/super_admin whose company's verification has expired, link here
  // with ?action=renew|change - open the plan picker straight away.
  useEffect(() => {
    const action = searchParams.get("action");
    if (!action || !overview) return;
    if (isPaid && !autopayLive && (action === "renew" || action === "change")) openPlanModal();
    setSearchParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [overview]);

  const handleEnableClick = (item: any) => {
    if (item.isVerified) {
      // Already actively verified - just re-show the badge, no payment needed.
      badgeVisibilityMutation.mutate({ businessId: item.businessId, hidden: false });
    } else if (firstPaymentDue) {
      payMutation.mutate(verification?.requestedTier || "1m");
    } else if (isApproved) {
      openPlanModal();
    } else {
      setFormOpen(true);
    }
  };

  const enableTitle = (item: any) => {
    if (item.isVerified) return "Show the verified badge on this listing";
    if (firstPaymentDue) return `Pay now - ${tierLabel(verification?.requestedTier)} plan`;
    if (isApproved) return "Bring the badge back - choose a plan";
    return "Submit this business for verification";
  };

  const status: { value: string; tone: MetricTone } = expired
    ? { value: "Expired", tone: "rose" }
    : isPaid
      ? { value: "Verified", tone: "emerald" }
      : isApproved
        ? { value: "Payment Due", tone: "amber" }
        : reqStatus === "pending"
          ? { value: "Under Review", tone: "amber" }
          : reqStatus === "rejected"
            ? { value: "Rejected", tone: "rose" }
            : { value: "Not Verified", tone: "slate" };

  const periodDays = isPaid
    ? (new Date(endsAt || 0).getTime() -
        new Date(verification.verificationStartsAt || verification.paidAt || 0).getTime()) /
      (24 * 60 * 60 * 1000)
    : 0;

  const cards: MetricCard[] = [
    {
      label: "Badge Status",
      value: status.value,
      tone: status.tone,
      icon: BadgeCheck,
      note: verification
        ? `Submitted ${formatDate(verification.createdAt || verification.updatedAt)}`
        : "Not submitted yet",
    },
    {
      label: "Badge Plan",
      value: !isPaid ? "--" : isFreePeriod ? "Free" : tierLabel(verification.activeTier),
      tone: "blue",
      icon: Layers,
      note: !isPaid
        ? "First 3 months are free"
        : `Since ${formatDate(verification.verificationStartsAt || verification.paidAt)}`,
      badge: isPaid && isFreePeriod ? "3 months" : undefined,
    },
    {
      label: expired ? "Ended On" : "Valid Until",
      value: isPaid ? formatDate(endsAt) : "--",
      tone: expired ? "rose" : "violet",
      icon: CalendarClock,
      note: !isPaid
        ? "Starts when approved"
        : expired
          ? "Badge is off your listings"
          : `${daysLeft} day${daysLeft === 1 ? "" : "s"} left`,
      progress: isPaid && periodDays > 0 ? (daysLeft / periodDays) * 100 : 0,
    },
    {
      label: "Auto-pay",
      value: chargeFailed ? "Card Failed" : autopayLive ? "On" : autopayCancelled ? "Cancelled" : "Off",
      tone: chargeFailed ? "rose" : autopayLive ? "emerald" : "cyan",
      icon: CreditCard,
      note: chargeFailed
        ? "Update your card"
        : autopayLive
          ? `$${autopay.amount} on ${formatDate(autopay.nextChargeAt)}`
          : autopayCancelled
            ? "No more charges"
            : isPaid
              ? "Turn it on anytime"
              : "Available once verified",
    },
  ];

  const every = autopay?.tier === "1y" ? "year" : "month";
  const notice: { tone: "blue" | "amber" | "rose"; text: string } = !verification
    ? canVerify
      ? {
          tone: "blue",
          text: "Your verified badge is free for the first 3 months once our team approves your documents. You can turn on auto-pay then.",
        }
      : { tone: "amber", text: VERIFY_DISABLED_REASON }
    : reqStatus === "pending"
      ? {
          tone: "amber",
          text: "Our team is reviewing your details and documents. Once approved, your verified badge is free for 3 months.",
        }
      : reqStatus === "rejected"
        ? {
            tone: "rose",
            text: `Your request was rejected: ${verification.rejectionReason || "no reason was provided"}. Fix it and submit again.`,
          }
        : firstPaymentDue
          ? {
              tone: "amber",
              text: `Approved. Pay for your ${tierLabel(verification.requestedTier)} plan to get your verified badge. The payment link is also emailed to ${verification.email}.`,
            }
          : chargeFailed
            ? {
                tone: "rose",
                text: `Your last auto-pay charge failed. Update your card to ${expired ? "bring the badge back" : "keep the badge"}.`,
              }
            : expired
              ? {
                  tone: "rose",
                  text: "Your verified badge has expired. Turn on auto-pay or pay once to bring it back on your listings.",
                }
              : autopayLive
                ? {
                    tone: "blue",
                    text: `Auto-pay is on. We'll charge $${autopay.amount} on ${formatDate(autopay.nextChargeAt)}, then every ${every}. Cancel anytime from Manage Auto-pay.`,
                  }
                : autopayCancelled
                  ? {
                      tone: "amber",
                      text: `Auto-pay is cancelled, so your card won't be charged again. The badge stays until ${formatDate(endsAt)}.`,
                    }
                  : {
                      tone: daysLeft <= 30 && isFreePeriod ? "amber" : "blue",
                      text: `Your ${isFreePeriod ? "free " : ""}badge is live until ${formatDate(endsAt)}. Turn on auto-pay to keep it after that: ${TIER_OPTIONS.map((t) => `$${t.price} for ${t.label}`).join(" or ")}${autopay?.firstChargeAt ? ", and you pay $0 today" : ""}.`,
                    };

  const primaryAction = !verification
    ? { label: "Verify Business", icon: BadgeCheck, disabled: !canVerify, onClick: () => setFormOpen(true) }
    : reqStatus === "rejected"
      ? { label: "Edit & Resubmit", icon: BadgeCheck, onClick: () => setFormOpen(true) }
      : firstPaymentDue
        ? {
            label: `Pay Now - ${tierLabel(verification.requestedTier)}`,
            icon: CreditCard,
            disabled: payMutation.isPending,
            onClick: () => payMutation.mutate(verification.requestedTier || "1m"),
          }
        : isApproved
          ? { label: autopayLive ? "Change Plan" : "Turn On Auto-pay", icon: RefreshCw, onClick: openPlanModal }
          : null;

  const listingColumns: DataColumn<any>[] = [
    {
      key: "company",
      header: "Company",
      render: (item) => (
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-[9px] font-pmedium text-white">
            {getInitials(item.companyName)}
          </div>
          <span className="inline-flex items-center gap-1 text-slate-900">
            {item.companyName || "--"}
            {isBadgeShown(item) ? <MdVerified size={14} className="text-[#1d9bf0]" /> : null}
          </span>
        </div>
      ),
    },
    { key: "title", header: "Title", render: (item) => item.companyTitle || "--" },
    { key: "type", header: "Type", render: (item) => <span className="capitalize">{item.companyType || "--"}</span> },
    {
      key: "location",
      header: "Location",
      render: (item) => [item.city, item.state, item.country].filter(Boolean).join(" · ") || "--",
    },
    {
      key: "master",
      header: "Master Status",
      render: (item) => (
        <span className={statusPillClass(item.isActive ? "Active" : "Inactive")}>{item.isActive ? "Active" : "Inactive"}</span>
      ),
    },
    {
      key: "visibility",
      header: "Visibility",
      render: (item) => (
        <span className={statusPillClass(item.isPublic ? "Active" : "Inactive")}>{item.isPublic ? "Public" : "Hidden"}</span>
      ),
    },
    {
      key: "badge",
      header: "Verified Badge",
      render: (item) =>
        isBadgeShown(item) ? (
          <span className={statusPillClass("Active")}>Showing</span>
        ) : (
          <span className={statusPillClass("")}>{item.isVerified ? "Turned off" : "Not verified"}</span>
        ),
    },
  ];

  const listingActions = (item: any) => {
    const isBusy =
      (badgeVisibilityMutation.isPending && badgeVisibilityMutation.variables?.businessId === item.businessId) ||
      (firstPaymentDue && !item.isVerified && payMutation.isPending);
    if (!item.isActive || !item.isPublic) {
      return (
        <span title="Not eligible - activate and publish this listing first" className="inline-flex p-2 text-slate-300">
          <Ban size={14} />
        </span>
      );
    }
    return (
      <>
        {getLiveListingUrl(item) ? (
          <a
            href={getLiveListingUrl(item)}
            target="_blank"
            rel="noopener noreferrer"
            title="Open live listing"
            aria-label="Open live listing"
            className="rounded-lg bg-emerald-50 p-2 text-emerald-600 hover:bg-emerald-100"
          >
            <ExternalLink size={14} />
          </a>
        ) : null}
        {isBadgeShown(item) ? (
          <button
            type="button"
            data-readonly-write
            disabled={isBusy}
            onClick={() => badgeVisibilityMutation.mutate({ businessId: item.businessId, hidden: true })}
            title="Hide the verified badge on this listing"
            aria-label="Hide the verified badge on this listing"
            className="rounded-lg bg-rose-50 p-2 text-rose-600 hover:bg-rose-100 disabled:opacity-50"
          >
            {isBusy ? <Loader2 size={14} className="animate-spin" /> : <BadgeX size={14} />}
          </button>
        ) : !item.isVerified && reqStatus === "pending" ? (
          <span title="Under review by our team" className="inline-flex rounded-lg bg-amber-50 p-2 text-amber-600">
            <Clock size={14} />
          </span>
        ) : (
          <button
            type="button"
            data-readonly-write
            disabled={isBusy}
            onClick={() => handleEnableClick(item)}
            title={enableTitle(item)}
            aria-label={enableTitle(item)}
            className="rounded-lg bg-blue-50 p-2 text-[#2563EB] hover:bg-blue-100 disabled:opacity-50"
          >
            {isBusy ? <Loader2 size={14} className="animate-spin" /> : <BadgeCheck size={14} />}
          </button>
        )}
      </>
    );
  };

  const openLink = (url: string, label: string) => (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      title={label}
      aria-label={label}
      className="rounded-lg bg-slate-100 p-2 text-slate-600 hover:bg-blue-100 hover:text-blue-700"
    >
      <Eye size={14} />
    </a>
  );

  const documentColumns: DataColumn<any>[] = [
    {
      key: "name",
      header: "Document",
      render: (doc) => (
        <span className="inline-flex items-center gap-2 text-slate-900">
          <FileText size={14} className="text-slate-400" /> {doc.label || "Document"}
        </span>
      ),
    },
    {
      key: "submitted",
      header: "Submitted On",
      render: () => formatDate(verification?.createdAt || verification?.updatedAt),
    },
    {
      key: "review",
      header: "Review",
      render: () => (
        <span className={statusPillClass(reqStatus)}>{reqStatus === "pending" ? "Under review" : reqStatus}</span>
      ),
    },
  ];

  const historyColumns: DataColumn<any>[] = [
    { key: "date", header: "Paid On", render: (entry) => formatDate(entry.paidAt) },
    { key: "plan", header: "Plan", render: (entry) => tierLabel(entry.tier) },
    { key: "type", header: "Type", render: (entry) => <span className="capitalize">{entry.changeType}</span> },
    { key: "amount", header: "Amount", render: (entry) => `$${entry.amount}` },
    { key: "valid", header: "Valid Until", render: (entry) => formatDate(entry.verificationExpiresAt) },
  ];

  const tabs: { key: Tab; label: string; icon: typeof Layers }[] = [
    { key: "listings", label: `Listings (${listings.length})`, icon: Layers },
    { key: "documents", label: `Documents (${documents.length})`, icon: FileText },
    { key: "history", label: "Payment History", icon: Receipt },
  ];

  return (
    <>
      <PageShell>
        <ModuleHeader
          tourId="verify-header"
          icon={BadgeCheck}
          title="Verify Business"
          subtitle="Get a blue verified badge on your active, public Nomads listings."
          actions={
            primaryAction ? (
              <div data-tour="verify-actions" className="flex flex-wrap items-center gap-2">
                {autopayLive || autopayCancelled ? (
                  <button
                    type="button"
                    data-readonly-write
                    disabled={autopayPortal.isPending}
                    onClick={() => autopayPortal.mutate()}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[11px] font-pmedium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                  >
                    <CreditCard size={13} />
                    {autopayPortal.isPending ? "Opening..." : chargeFailed ? "Update Card" : "Manage Auto-pay"}
                  </button>
                ) : null}
                <button
                  type="button"
                  data-readonly-write
                  disabled={primaryAction.disabled}
                  onClick={primaryAction.onClick}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-[11px] font-pmedium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <primaryAction.icon size={13} />
                  {primaryAction.label}
                </button>
              </div>
            ) : null
          }
        />

        {isPending ? (
          <div className="flex justify-center py-16">
            <Loader2 className="animate-spin text-slate-300" size={28} />
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-100 bg-white px-6 py-16 text-center shadow-sm">
            <AlertTriangle size={28} className="text-amber-500" />
            <p className="text-[15px] text-slate-900">Couldn&apos;t load your verification status</p>
            <button
              type="button"
              onClick={() => refetch()}
              className="rounded-xl bg-[#2563EB] px-4 py-2.5 text-[11px] font-pmedium text-white transition hover:bg-blue-700"
            >
              Try Again
            </button>
          </div>
        ) : (
          <>
            <div data-tour="verify-notice" className={`rounded-2xl border px-4 py-3 text-[12px] ${NOTICE_TONES[notice.tone]}`}>
              {notice.text}
            </div>

            <MetricCardGrid tourId="verify-summary" columns={4} cards={cards} />

            <div data-tour="verify-tabs" data-active-tab={tab} className="rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3" role="tablist" aria-label="Verify business sections">
                {tabs.map(({ key, label, icon: Icon }) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={tab === key}
                    onClick={() => setTab(key)}
                    className={`flex min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2.5 text-[10px] font-pmedium uppercase tracking-widest transition-all ${
                      tab === key
                        ? "bg-[#2563EB] text-white shadow-sm"
                        : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                  >
                    <Icon size={14} className="shrink-0" /> {label}
                  </button>
                ))}
              </div>
            </div>

            {tab === "listings" ? (
              <DataTable
                key="listings"
                tableTourId="verify-listings-table"
                searchTourId="verify-search"
                columns={listingColumns}
                rows={visibleListings}
                rowKey={(item: any) => String(item._id || item.businessId)}
                searchValue={searchQuery}
                onSearchChange={setSearchQuery}
                searchPlaceholder="Search by name, type, city..."
                emptyIcon={Layers}
                emptyText={
                  listings.length
                    ? "No listings match your search."
                    : "The badge shows on your active, public listings. Add a listing first."
                }
                emptyAction={listings.length ? undefined : { label: "Open Listings", to: "/key-apps/nomad-listings" }}
                actions={listingActions}
              />
            ) : tab === "documents" ? (
              <DataTable
                key="documents"
                tableTourId="verify-documents-table"
                columns={documentColumns}
                rows={documents}
                rowKey={(doc: any) => String(doc.url)}
                emptyIcon={FileText}
                emptyText="No documents submitted yet."
                actions={(doc: any) => openLink(doc.url, "Open document")}
              />
            ) : (
              <DataTable
                key="history"
                tableTourId="verify-history-table"
                loading={isHistoryPending}
                columns={historyColumns}
                rows={paidHistory}
                rowKey={(entry: any) => String(entry._id)}
                emptyIcon={Receipt}
                emptyText="No badge payments yet."
                actions={(entry: any) => {
                  const invoiceUrl = entry.hostedInvoiceUrl || entry.invoicePdfUrl;
                  return invoiceUrl ? openLink(invoiceUrl, "Open invoice") : <span className="text-slate-300">--</span>;
                }}
              />
            )}
          </>
        )}
      </PageShell>

      {formOpen && overview ? (
        <VerifyBusinessForm
          companyName={overview.companyName}
          prefill={overview.prefill}
          onboardingDocuments={overview.onboardingDocuments || []}
          previous={reqStatus === "rejected" ? verification : undefined}
          onClose={() => setFormOpen(false)}
          onSubmitted={() => {
            setFormOpen(false);
            queryClient.invalidateQueries({ queryKey: ["verify-business-overview"] });
          }}
        />
      ) : null}

      {planModalOpen ? (
        <VerifyBusinessPlanModal
          companyName={overview?.companyName}
          verification={verification}
          onClose={() => setPlanModalOpen(false)}
        />
      ) : null}
    </>
  );
};

export default VerifyBusiness;
