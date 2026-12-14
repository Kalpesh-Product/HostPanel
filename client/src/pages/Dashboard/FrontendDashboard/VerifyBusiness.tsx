import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import useAxiosPrivate from "../../../hooks/useAxiosPrivate";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import PageShell from "../../../components/page/PageShell";
import ModuleHeader from "../../../components/page/ModuleHeader";
import DataTable, { type DataColumn } from "../../../components/page/DataTable";
import { toast } from "sonner";
import { MdVerified } from "react-icons/md";
import {
  AlertTriangle,
  BadgeCheck,
  Ban,
  BadgeX,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  FileText,
  Layers,
  Loader2,
  RefreshCw,
  Target,
  XCircle,
} from "lucide-react";
import { statusPillClass } from "../../../lib/status-pill";
import VerifyBusinessForm from "./VerifyBusinessForm";
import VerifyBusinessPlanModal from "../../../components/VerifyBusinessPlanModal";
import { TIER_OPTIONS } from "./verifyBusinessTiers";

type Tab = "listings" | "status" | "history";

const TAB_LABELS: Record<Tab, string> = {
  listings: "Listings",
  status: "Status",
  history: "Payment History",
};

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

// Shared empty-state action styling — mirrors the CompanyLeads empty state.
const EMPTY_PRIMARY_ACTION_CLASS =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-[11px] font-pmedium uppercase tracking-wider text-white transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2";

const VerifyBusiness = () => {
  const axiosPrivate = useAxiosPrivate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>("listings");
  const [formOpen, setFormOpen] = useState(false);
  const [planModalOpen, setPlanModalOpen] = useState(false);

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
  const isPaid = verification?.paymentStatus === "paid";
  const expired = Boolean(
    verification?.verificationExpiresAt &&
      new Date(verification.verificationExpiresAt) <= new Date(),
  );
  const listings = overview?.listings || [];
  const paidHistory = history.filter((h: any) => h.status === "paid");
  const canPay = reqStatus === "approved";
  // First payment after approval uses the plan already chosen in the form —
  // no second plan prompt. Renew / change plan (already paid before) still
  // lets the host pick a different plan.
  const firstPaymentDue = canPay && !isPaid;
  const verifiedNow = isPaid && !expired;
  // Every approved request starts with a free 3-month period (isFreePeriod);
  // the first paid renewal turns it off.
  const isFreePeriod = Boolean(verification?.isFreePeriod);
  const canVerify = Boolean(overview?.eligible);
  const daysLeft = verification?.verificationExpiresAt
    ? Math.ceil(
        (new Date(verification.verificationExpiresAt).getTime() - Date.now()) /
          (24 * 60 * 60 * 1000),
      )
    : null;

  let statusLabel = "Not Verified";
  if (isPaid && !expired) {
    statusLabel = `${isFreePeriod ? "Verified (free) until" : "Verified until"} ${formatDate(verification.verificationExpiresAt)}`;
  } else if (isPaid && expired) {
    statusLabel = "Expired";
  } else if (reqStatus === "approved") {
    statusLabel = "Approved — Payment Pending";
  } else if (reqStatus === "pending") {
    statusLabel = "Under Review";
  } else if (reqStatus === "rejected") {
    statusLabel = "Rejected";
  }

  const openPlanModal = () => setPlanModalOpen(true);

  // Renewal emails, and HostPanel's post-login redirect for an
  // owner/super_admin whose company's verification has expired, link here
  // with ?action=renew|change — land on Status and open the plan picker.
  useEffect(() => {
    const action = searchParams.get("action");
    if (!action || !overview) return;
    if (isPaid && (action === "renew" || action === "change")) {
      setTab("status");
      openPlanModal();
    }
    setSearchParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [overview]);

  const handleEnableClick = (item: any) => {
    if (item.isVerified) {
      // Already actively verified — just re-show the badge, no payment needed.
      badgeVisibilityMutation.mutate({
        businessId: item.businessId,
        hidden: false,
      });
      return;
    }
    if (reqStatus === "pending") {
      setTab("status");
      return;
    }
    if (firstPaymentDue) {
      payMutation.mutate(verification?.requestedTier || "1m");
      return;
    }
    if (canPay) {
      openPlanModal();
      return;
    }
    setFormOpen(true);
  };

  const handleDisableClick = (item: any) => {
    badgeVisibilityMutation.mutate({
      businessId: item.businessId,
      hidden: true,
    });
  };

  const enableTitle = (item: any) => {
    if (item.isVerified) return "Enable - show the verified badge on this listing";
    if (reqStatus === "pending")
      return "Pending review - see the Status tab";
    if (firstPaymentDue)
      return `Pay Now - ${tierLabel(verification?.requestedTier)} plan`;
    if (canPay) return "Approved - choose a plan and pay";
    return "Enable - submit this business for verification";
  };

  const listingColumns: DataColumn<any>[] = [
    {
      key: "srNo",
      header: "Sr No",
      className: "whitespace-nowrap",
      render: (_item, index) => <span className="text-[12px] font-pmedium text-slate-400">{index + 1}</span>,
    },
    {
      key: "companyName",
      header: "Company Name",
      className: "whitespace-nowrap",
      render: (item) => {
        const badgeVisible = item.verifiedBadgeVisible ?? (item.isVerified && !item.verifiedBadgeHidden);
        return (
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-[9px] font-pmedium text-white shadow-sm">
              {getInitials(item.companyName)}
            </div>
            <p className="flex items-center gap-1 text-[12px] font-pmedium text-slate-900">
              {item.companyName || "—"}
              {badgeVisible && (
                <span
                  title={item.verificationExpiresAt ? `Verified · expires ${formatDate(item.verificationExpiresAt)}` : "Verified"}
                  className="inline-flex items-center"
                >
                  <MdVerified size={14} className="text-[#1d9bf0]" />
                </span>
              )}
            </p>
          </div>
        );
      },
    },
    { key: "companyTitle", header: "Title", className: "whitespace-nowrap", render: (item) => <span className="text-[12px] font-pmedium text-slate-600">{item.companyTitle || "—"}</span> },
    { key: "companyType", header: "Type", className: "whitespace-nowrap", render: (item) => <span className="text-[12px] font-pmedium capitalize text-slate-600">{item.companyType || "—"}</span> },
    { key: "country", header: "Country", className: "whitespace-nowrap", render: (item) => <span className="text-[12px] font-pmedium text-slate-600">{item.country || "—"}</span> },
    { key: "state", header: "State", className: "whitespace-nowrap", render: (item) => <span className="text-[12px] font-pmedium text-slate-600">{item.state || "—"}</span> },
    { key: "city", header: "City", className: "whitespace-nowrap", render: (item) => <span className="text-[12px] font-pmedium text-slate-600">{item.city || "—"}</span> },
    {
      key: "masterStatus",
      header: "Master Status",
      className: "whitespace-nowrap",
      render: (item) => <span className={statusPillClass(item.isActive ? "Active" : "Inactive")}>{item.isActive ? "Active" : "Inactive"}</span>,
    },
    {
      key: "visibility",
      header: "Visibility",
      className: "whitespace-nowrap",
      render: (item) => <span className={statusPillClass(item.isPublic ? "Active" : "Inactive")}>{item.isPublic ? "Active" : "Inactive"}</span>,
    },
  ];

  const historyColumns: DataColumn<any>[] = [
    { key: "date", header: "Date", render: (entry) => <span className="text-[12px] font-pmedium text-slate-700">{formatDate(entry.paidAt)}</span> },
    { key: "type", header: "Type", render: (entry) => <span className="text-[12px] font-pmedium capitalize text-slate-700">{entry.changeType}</span> },
    { key: "plan", header: "Plan", render: (entry) => <span className="text-[12px] font-pmedium text-slate-700">{tierLabel(entry.tier)}</span> },
    { key: "amount", header: "Amount", render: (entry) => <span className="text-[12px] font-pmedium text-slate-700">${entry.amount}</span> },
    {
      key: "invoice",
      header: "Invoice",
      render: (entry) =>
        entry.hostedInvoiceUrl || entry.invoicePdfUrl ? (
          <a href={entry.hostedInvoiceUrl || entry.invoicePdfUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-blue-600 underline">
            Invoice <ExternalLink size={11} />
          </a>
        ) : (
          <span className="text-slate-400">--</span>
        ),
    },
  ];

  return (
    <>
      <PageShell>
        <ModuleHeader icon={BadgeCheck} title="Verify Business" subtitle="Get a blue verified badge on your active, public Nomads listings." />

          {isPending ? (
            <div className="flex justify-center py-16">
              <Loader2 className="animate-spin text-slate-300" size={28} />
            </div>
          ) : isError ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-slate-100 bg-white px-6 py-16 text-center shadow-sm">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-amber-50 text-amber-500"><AlertTriangle size={28} /></div>
              <p className="text-[15px] font-pmedium text-slate-900">Couldn&apos;t load your verification status</p>
              <p className="mx-auto max-w-md text-[12px] font-pmedium leading-relaxed text-slate-500">
                We couldn&apos;t confirm your verification status just now. This doesn&apos;t mean nothing is set up — try again or open your listings.
              </p>
              <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
                <button type="button" onClick={() => refetch()} className={EMPTY_PRIMARY_ACTION_CLASS}>
                  Try Again
                </button>
                <Link to="/key-apps/nomad-listings" className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-[11px] font-pmedium text-slate-600 transition-colors hover:border-blue-200 hover:bg-blue-50 hover:text-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2">
                  <Layers size={14} /> Open Listings
                </Link>
              </div>
            </div>
          ) : (
            <>
              {/* STATUS BAR */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
                <div>
                  <p className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500 mb-1">
                    {overview?.companyName}
                  </p>
                  <span
                    className={statusPillClass(
                      isPaid ? (expired ? "expired" : "active") : reqStatus || "not verified",
                    )}
                  >
                    {statusLabel}
                  </span>
                </div>
                {!verification && (
                  <div className="flex flex-col items-start gap-1 sm:items-end">
                    <button
                      type="button"
                      disabled={!canVerify}
                      title={canVerify ? undefined : VERIFY_DISABLED_REASON}
                      onClick={() => setFormOpen(true)}
                      className="bg-[#2563EB] text-white px-5 py-2.5 rounded-2xl font-pmedium text-[11px] shadow-sm hover:bg-blue-700 transition-colors disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-[#2563EB]"
                    >
                      Verify Business
                    </button>
                    {!canVerify && (
                      <p className="max-w-[280px] text-[10px] font-pmedium text-slate-500 sm:text-right">
                        {VERIFY_DISABLED_REASON}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* TABS - same pill style as the shared TabLayout */}
              <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-100 bg-white p-1 shadow-sm">
                {(Object.keys(TAB_LABELS) as Tab[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTab(key)}
                    className={`flex-1 min-w-[120px] rounded-xl px-4 py-2 text-center text-[10px] font-pmedium uppercase tracking-widest transition-all ${
                      tab === key
                        ? "bg-[#2563EB] text-white shadow-sm"
                        : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                  >
                    {TAB_LABELS[key]}
                  </button>
                ))}
              </div>

              {tab === "listings" && (
                <DataTable
                  compact
                  columns={listingColumns}
                  rows={listings}
                  rowKey={(item: any) => String(item._id || item.businessId)}
                  emptyText="Verification applies to your active, public Nomads listings. Add a listing, then activate and publish it to enable verification."
                  emptyIcon={Target}
                  actions={(item: any) => {
                    const eligible = item.isActive && item.isPublic;
                    const badgeVisible = item.verifiedBadgeVisible ?? (item.isVerified && !item.verifiedBadgeHidden);
                    const isMutatingThisRow =
                      (badgeVisibilityMutation.isPending && badgeVisibilityMutation.variables?.businessId === item.businessId) ||
                      (firstPaymentDue && !item.isVerified && payMutation.isPending);
                    const pendingReview = !item.isVerified && reqStatus === "pending";
                    return (
                      <>
                        {item.isActive && item.isPublic && getLiveListingUrl(item) ? (
                          <a
                            href={getLiveListingUrl(item)}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Open this listing live on wono.co"
                            className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-100 transition-all"
                          >
                            <ExternalLink size={15} strokeWidth={2.5} />
                          </a>
                        ) : null}
                        {!eligible ? (
                          <span title="Not eligible - activate and publish this listing first" className="inline-flex p-1.5 text-slate-300">
                            <Ban size={15} strokeWidth={2.5} />
                          </span>
                        ) : (
                          <>
                            {badgeVisible ? (
                              <button
                                type="button"
                                disabled={isMutatingThisRow}
                                onClick={() => handleDisableClick(item)}
                                title="Disable - hide the verified badge on this listing"
                                aria-label="Disable verified badge"
                                className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 transition-all disabled:opacity-50"
                              >
                                {isMutatingThisRow ? <Loader2 size={15} className="animate-spin" /> : <BadgeX size={15} strokeWidth={2.5} />}
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={isMutatingThisRow}
                                onClick={() => handleEnableClick(item)}
                                title={enableTitle(item)}
                                aria-label={enableTitle(item)}
                                className={`p-1.5 rounded-lg transition-all disabled:opacity-50 ${
                                  pendingReview ? "bg-amber-50 text-amber-600 hover:bg-amber-100" : "bg-blue-50 text-[#2563EB] hover:bg-blue-100"
                                }`}
                              >
                                {isMutatingThisRow ? (
                                  <Loader2 size={15} className="animate-spin" />
                                ) : pendingReview ? (
                                  <Clock size={15} strokeWidth={2.5} />
                                ) : firstPaymentDue && !item.isVerified ? (
                                  <CreditCard size={15} strokeWidth={2.5} />
                                ) : (
                                  <BadgeCheck size={15} strokeWidth={2.5} />
                                )}
                              </button>
                            )}
                            {item.isVerified && (
                              <button
                                type="button"
                                disabled={isMutatingThisRow}
                                onClick={() => openPlanModal()}
                                title="Renew / Change Plan"
                                aria-label="Renew or change plan"
                                className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 transition-all disabled:opacity-50"
                              >
                                <RefreshCw size={15} strokeWidth={2.5} />
                              </button>
                            )}
                          </>
                        )}
                      </>
                    );
                  }}
                />
              )}

              {tab === "status" && (
                <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
                  {!verification ? (
                    <div className="py-10 text-center">
                      <BadgeCheck size={32} className="mx-auto text-slate-300 mb-3" />
                      <p className="text-slate-500 font-pmedium mb-4">
                        You haven't submitted this business for verification yet.
                      </p>
                      <button
                        type="button"
                        disabled={!canVerify}
                        onClick={() => setFormOpen(true)}
                        title={canVerify ? undefined : VERIFY_DISABLED_REASON}
                        className="bg-[#2563EB] text-white px-5 py-2.5 rounded-2xl font-pmedium text-[11px] shadow-sm hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Verify Business
                      </button>
                      {!canVerify && (
                        <p className="mx-auto mt-3 max-w-sm text-[11px] font-pmedium text-slate-500">
                          {VERIFY_DISABLED_REASON}
                        </p>
                      )}
                      {canVerify && (
                        <p className="mx-auto mt-3 max-w-sm text-[11px] font-pmedium text-emerald-700">
                          Your verified badge is free for the first 3 months once approved.
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-5">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-2">
                          {reqStatus === "approved" ? (
                            <CheckCircle2 size={18} className="text-emerald-500" />
                          ) : reqStatus === "rejected" ? (
                            <XCircle size={18} className="text-rose-500" />
                          ) : (
                            <Clock size={18} className="text-amber-500" />
                          )}
                          <span className={statusPillClass(reqStatus || "pending")}>
                            {reqStatus === "pending" ? "Pending Review" : reqStatus}
                          </span>
                        </div>
                        <p className="text-[11px] font-pmedium text-slate-500">
                          Submitted {formatDate(verification.updatedAt || verification.createdAt)}
                        </p>
                      </div>

                      {isPaid && (
                        <div
                          className={`rounded-xl border p-4 ${
                            isFreePeriod && !expired && daysLeft !== null && daysLeft <= 30
                              ? "border-amber-200 bg-amber-50/60"
                              : expired
                                ? "border-rose-200 bg-rose-50/60"
                                : "border-slate-100 bg-slate-50/60"
                          }`}
                        >
                          <p className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500 mb-3">
                            Verification period
                          </p>
                          <dl className="grid grid-cols-2 gap-3 text-[12px] font-pmedium sm:grid-cols-4">
                            <div>
                              <dt className="text-slate-500">Plan</dt>
                              <dd className="text-slate-900">
                                {isFreePeriod ? "Free · 3 months" : tierLabel(verification.activeTier)}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-slate-500">Started</dt>
                              <dd className="text-slate-900">
                                {formatDate(verification.verificationStartsAt || verification.paidAt)}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-slate-500">Ends</dt>
                              <dd className="text-slate-900">{formatDate(verification.verificationExpiresAt)}</dd>
                            </div>
                            <div>
                              <dt className="text-slate-500">Time left</dt>
                              <dd className={expired ? "text-rose-600" : "text-slate-900"}>
                                {expired
                                  ? "Expired"
                                  : daysLeft !== null
                                    ? `${daysLeft} day${daysLeft === 1 ? "" : "s"}`
                                    : "--"}
                              </dd>
                            </div>
                          </dl>
                          {isFreePeriod && !expired && (
                            <p className="mt-3 text-[11px] font-pmedium text-slate-600">
                              The badge is free for the first 3 months. Renew for{" "}
                              {TIER_OPTIONS.map((t) => `${t.label} ($${t.price})`).join(" or ")}{" "}
                              before it ends to keep it — we&apos;ll remind you a month ahead.
                            </p>
                          )}
                        </div>
                      )}

                      {reqStatus === "pending" && (
                        <p className="text-[12px] font-pmedium text-slate-600">
                          Our team is reviewing your details and documents. Once
                          approved, your verified badge is activated free for 3 months.
                        </p>
                      )}

                      {reqStatus === "rejected" && (
                        <div className="rounded-xl border border-rose-100 bg-rose-50/60 p-4">
                          <p className="text-[10px] font-pmedium uppercase tracking-widest text-rose-500 mb-1">
                            Reason
                          </p>
                          <p className="text-[12px] font-pmedium text-rose-700">
                            {verification.rejectionReason || "No reason was provided."}
                          </p>
                          <button
                            type="button"
                            onClick={() => setFormOpen(true)}
                            className="mt-3 bg-[#2563EB] text-white px-4 py-2 rounded-xl font-pmedium text-[11px] shadow-sm hover:bg-blue-700"
                          >
                            Edit &amp; Resubmit
                          </button>
                        </div>
                      )}

                      {reqStatus === "approved" && (
                        <div className="flex flex-col gap-3 rounded-xl border border-emerald-100 bg-emerald-50/50 p-4 sm:flex-row sm:items-center sm:justify-between">
                          <p className="text-[12px] font-pmedium text-emerald-800">
                            {verifiedNow
                              ? isFreePeriod
                                ? `Your free verified badge is active until ${formatDate(verification.verificationExpiresAt)}. Renew before then to keep it.`
                                : `Verified until ${formatDate(verification.verificationExpiresAt)}.`
                              : expired
                                ? "Your verified badge has expired. Renew to bring it back."
                                : `Approved. Pay for your ${tierLabel(verification.requestedTier)} plan to get your verified badge. The payment link is also emailed to ${verification.email}.`}
                          </p>
                          <button
                            type="button"
                            disabled={payMutation.isPending}
                            onClick={() =>
                              firstPaymentDue
                                ? payMutation.mutate(verification?.requestedTier || "1m")
                                : openPlanModal()
                            }
                            className="inline-flex items-center gap-2 bg-[#2563EB] text-white px-4 py-2 rounded-xl font-pmedium text-[11px] shadow-sm hover:bg-blue-700 disabled:opacity-60"
                          >
                            {payMutation.isPending && firstPaymentDue ? (
                              <Loader2 size={13} className="animate-spin" />
                            ) : null}
                            {isPaid
                              ? isFreePeriod
                                ? "Renew"
                                : "Renew / Change Plan"
                              : `Pay Now — ${tierLabel(verification?.requestedTier)}`}
                          </button>
                        </div>
                      )}

                      <div>
                        <p className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500 mb-2">
                          Submitted Documents
                        </p>
                        {Array.isArray(verification.proofDocuments) &&
                        verification.proofDocuments.length ? (
                          <div className="flex flex-col gap-1.5">
                            {verification.proofDocuments.map((doc: any) => (
                              <a
                                key={doc.url}
                                href={doc.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex w-max items-center gap-1.5 text-[12px] font-pmedium text-blue-600 underline"
                              >
                                <FileText size={13} /> {doc.label || "Document"}
                                <ExternalLink size={11} />
                              </a>
                            ))}
                          </div>
                        ) : (
                          <p className="text-[12px] font-pmedium text-slate-400">
                            No documents on file.
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {tab === "history" && (
                <DataTable
                  compact
                  loading={isHistoryPending}
                  columns={historyColumns}
                  rows={paidHistory}
                  rowKey={(entry: any) => String(entry._id)}
                  emptyText="No payments yet."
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
            setTab("status");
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
