import React, { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import useAxiosPrivate from "../../hooks/useAxiosPrivate";
import PlanRenewModal from "../../components/PlanRenewModal";
import {
  CalendarClock,
  ChevronDown,
  CreditCard,
  Eye,
  FileText,
  Layers,
  Receipt,
  RefreshCw,
  ShieldCheck,
  X,
} from "lucide-react";
import PageShell from "../../components/page/PageShell";
import ModuleHeader from "../../components/page/ModuleHeader";
import MetricCardGrid, { type MetricCard, type MetricTone } from "../../components/page/MetricCardGrid";
import DataTable, { type DataColumn } from "../../components/page/DataTable";
import { uniqueDisplayableModules, type IncludedModule } from "./planBillingModules";

const MASTER_PANEL_BASE_URL =
  String(import.meta.env.VITE_MASTER_PANEL_BE_URL || "").trim() || "https://masterpanel.wono.co";

const PLAN_LABELS: Record<string, string> = {
  basic: "Basic Plan",
  professional: "Professional Plan",
  custom: "Custom Plan",
};

const formatDate = (value?: string | null) => {
  if (!value) return "--";
  return new Date(value).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
};

const formatAmount = (amount?: number | string | null, currency = "USD") => {
  const numeric = Number(amount || 0);
  if (!Number.isFinite(numeric) || numeric <= 0) return "--";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(numeric);
};

// Same visual order the Sidebar shows its sections in — mirrors the
// server's PLAN_BILLING_SECTION_ORDER (planBillingControllers.ts), which
// in turn mirrors workspaceModuleCatalog.ts's MODULE_GROUPS array order.
// Anything not listed here sorts to the end instead of breaking the page.
const SECTION_ORDER = [
  "Common Modules",
  "Extra Common Modules",
  "Key Apps",
  "Core Modules",
  "HR Department",
  "Administration Department",
  "Sales Department",
  "Finance Department",
  "Maintenance Department",
  "Tech Department",
  "IT Department",
];
const sectionOrderIndex = (section: string) => {
  const index = SECTION_ORDER.indexOf(section);
  return index === -1 ? SECTION_ORDER.length : index;
};

const statusMetricTone = (status: string): MetricTone => {
  if (status === "active") return "emerald";
  if (status === "expiring_soon") return "amber";
  if (status === "expired_downgraded") return "rose";
  return "slate";
};

const FILTER_SELECT_CLASS =
  "h-10 cursor-pointer appearance-none rounded-xl border border-slate-200 bg-white pl-3 pr-9 text-[11px] font-pmedium text-slate-600 outline-none transition focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20";

const TABS = [
  { key: "modules", label: "Included Modules" },
  { key: "payments", label: "Payment History" },
] as const;

export type PlanBillingModulePage = (typeof TABS)[number]["key"];

type TabKey = (typeof TABS)[number]["key"];

type ModuleGroup = {
  section: string;
  modules: IncludedModule[];
};

const getInvoiceUrl = (invoice: any) => invoice?.hostedInvoiceUrl || invoice?.invoicePdfUrl || "";

const PlanBillingTab = ({
  modulePage,
}: {
  modulePage?: PlanBillingModulePage;
}) => {
  const axios = useAxiosPrivate();
  const [activeTab, setActiveTab] = useState<TabKey>(modulePage || "modules");
  const [searchQuery, setSearchQuery] = useState("");
  const [moduleFilter, setModuleFilter] = useState("All");
  const [paymentFilter, setPaymentFilter] = useState("All");
  const [selectedInvoice, setSelectedInvoice] = useState<any>(null);
  const [isRenewModalOpen, setIsRenewModalOpen] = useState(false);
  const [isOpeningBillingPortal, setIsOpeningBillingPortal] = useState(false);

  // Stripe's own hosted page for updating the card or canceling — only
  // available for a company that started its trial through the
  // card-backed checkout flow (see hasBillingPortal, planBillingControllers.ts).
  const handleManageSubscription = async () => {
    try {
      setIsOpeningBillingPortal(true);
      const { data } = await axios.post("/api/plan-billing/billing-portal");
      if (data?.url) {
        window.location.href = data.url;
        return;
      }
      toast.error("Could not open billing portal — please try again.");
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Failed to open billing portal.");
    } finally {
      setIsOpeningBillingPortal(false);
    }
  };

  useEffect(() => {
    if (modulePage) setActiveTab(modulePage);
  }, [modulePage]);

  const { data: summary, isLoading } = useQuery({
    queryKey: ["planBillingSummary"],
    queryFn: async () => {
      const res = await axios.get("/api/plan-billing/summary");
      return res?.data?.data;
    },
  });

  const { data: invoicesData, isLoading: invoicesLoading } = useQuery({
    queryKey: ["planBillingInvoices"],
    queryFn: async () => {
      const res = await axios.get("/api/plan-billing/invoices");
      return res?.data?.invoices || [];
    },
    enabled: Boolean(summary && summary.selectedPlan !== "basic"),
  });

  const planId = summary?.selectedPlan || "basic";
  const planLabel = PLAN_LABELS[planId] || planId;
  // The plan "Renew Now" buys: the current one, or the one that expired.
  const renewPlanId = summary?.renewPlan || "";
  const planStatus = summary?.planStatus || "none";
  const isTrialing = Boolean(summary?.isTrialing);
  // Expired, but not moved to Basic yet.
  const isInGrace = summary?.expiryState === "grace";
  const isSubscriptionCancelled = ["canceling", "canceled"].includes(
    String(summary?.subscriptionStatus || "").toLowerCase(),
  );

  const includedModules = useMemo<IncludedModule[]>(() => summary?.includedModules || [], [summary]);
  const invoices = useMemo(() => invoicesData || [], [invoicesData]);

  const visibleModules = useMemo(() => {
    return uniqueDisplayableModules(includedModules).sort((a, b) =>
      sectionOrderIndex(String(a.section || "Other")) - sectionOrderIndex(String(b.section || "Other")) ||
      String(a.label || "").localeCompare(String(b.label || "")),
    );
  }, [includedModules]);

  const filteredModuleGroups = useMemo<ModuleGroup[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    const groups = new Map<string, IncludedModule[]>();
    visibleModules
      .filter((module) => {
        if (moduleFilter === "Plan Modules" && module.source !== "plan") return false;
        if (moduleFilter === "Custom Add-ons" && module.source !== "addon") return false;
        if (!q) return true;
        return (
          String(module.label || "").toLowerCase().includes(q) ||
          String(module.section || "").toLowerCase().includes(q)
        );
      })
      .forEach((module) => {
        const section = String(module.section || "Other").trim() || "Other";
        const existing = groups.get(section) || [];
        existing.push(module);
        groups.set(section, existing);
      });

    return Array.from(groups.entries()).map(([section, modules]) => ({
      section,
      modules: modules.sort((a, b) => String(a.label || "").localeCompare(String(b.label || ""))),
    }));
  }, [moduleFilter, searchQuery, visibleModules]);

  const filteredInvoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return invoices.filter((invoice: any) => {
      const normalizedStatus = String(invoice.status || "Paid").trim().toLowerCase();
      if (paymentFilter !== "All" && normalizedStatus !== paymentFilter.toLowerCase()) return false;
      if (!q) return true;
      return [
        PLAN_LABELS[invoice.plan] || invoice.plan,
        invoice.amount,
        invoice.status,
        invoice.invoiceNumber,
        getInvoiceUrl(invoice),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [invoices, paymentFilter, searchQuery]);

  if (isLoading) {
    return <div className="p-6 text-sm text-slate-500">Loading plan details...</div>;
  }

  const planMetricCards: MetricCard[] = [
    {
      icon: ShieldCheck,
      label: "Current Plan",
      value: planLabel,
      note: isInGrace
        ? isTrialing ? "Free trial ended" : "Plan ended"
        : isTrialing ? "Free trial in progress" : "Workspace subscription",
      badge: isTrialing ? "Trial" : "Current",
      progress: 100,
      tone: "blue",
    },
    {
      icon: CreditCard,
      label: "Status",
      // Readable label: "none" -> "None", "expiring_soon" -> "Expiring Soon".
      value: isInGrace ? "Expired" : planStatus.replace(/_/g, " ").replace(/\b\w/g, (letter: string) => letter.toUpperCase()),
      note: isInGrace
        ? "Renew now to keep access"
        : isSubscriptionCancelled ? "Auto renewal is off" : "Current billing state",
      badge: planStatus === "active" ? "Active" : "Review",
      progress: planStatus === "active" ? 100 : planStatus === "none" ? 0 : 50,
      tone: statusMetricTone(planStatus),
    },
    {
      icon: CalendarClock,
      label: "Started On",
      value: planId === "basic" ? "--" : formatDate(summary?.planStartDate),
      note: "Current billing period start",
      badge: planId === "basic" ? "Not set" : "Started",
      progress: planId === "basic" ? 0 : 100,
      tone: "slate",
    },
    {
      icon: Layers,
      label: planStatus === "expired_downgraded" ? "Expired" : "Expires On",
      value: planId === "basic" ? "--" : formatDate(summary?.planExpiryDate),
      note: "Renewal or plan expiry date",
      badge: planStatus === "expiring_soon" ? "Soon" : "Renewal",
      progress: planId === "basic" ? 0 : 100,
      tone: planStatus === "expiring_soon" ? "amber" : "violet",
    },
  ];

  const paymentColumns: DataColumn<any>[] = [
    {
      key: "plan",
      header: "Plan",
      render: (invoice) => PLAN_LABELS[invoice.plan] || invoice.plan || "Plan Payment",
    },
    {
      key: "amount",
      header: "Amount",
      render: (invoice) => formatAmount(invoice.amount, invoice.currency || "USD"),
    },
    {
      key: "paidOn",
      header: "Paid On",
      render: (invoice) => formatDate(invoice.paidAt || invoice.createdAt),
    },
    {
      key: "status",
      header: "Status",
      render: (invoice) => {
        const status = String(invoice.status || "Paid");
        const normalized = status.toLowerCase();
        const classes =
          normalized === "paid"
            ? "bg-emerald-50 text-emerald-700"
            : normalized === "pending"
              ? "bg-amber-50 text-amber-700"
              : normalized === "failed"
                ? "bg-rose-50 text-rose-700"
                : "bg-slate-100 text-slate-600";
        return (
          <span className={`inline-flex rounded-full px-2.5 py-1 text-[9px] font-pmedium uppercase tracking-wide ${classes}`}>
            {status}
          </span>
        );
      },
    },
    {
      key: "invoice",
      header: "Invoice",
      className: "text-center",
      render: (invoice) =>
        getInvoiceUrl(invoice) ? (
          <a
            href={getInvoiceUrl(invoice)}
            target="_blank"
            rel="noreferrer"
            title="Open invoice"
            aria-label="Open invoice"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-blue-100 bg-blue-50 text-blue-600 transition-colors hover:border-blue-200 hover:bg-blue-100"
          >
            <FileText size={14} />
          </a>
        ) : (
          <span className="text-[11px] text-slate-300">--</span>
        ),
    },
  ];

  return (
    <PageShell>
      <ModuleHeader
        tourId="plan-billing-header"
        icon={activeTab === "modules" ? Layers : Receipt}
        title={
          modulePage
            ? TABS.find((tab) => tab.key === modulePage)?.label || "Plan & Billing"
            : "Plan & Billing"
        }
        subtitle={
          modulePage
            ? `Plan & Billing • ${TABS.find((tab) => tab.key === modulePage)?.label}`
            : "Your current plan, included modules, and payment history."
        }
        actions={
          <div data-tour="plan-billing-actions" className="flex flex-wrap items-center gap-2">
          {summary?.hasBillingPortal ? (
            <button
              type="button"
              onClick={handleManageSubscription}
              data-readonly-write
              disabled={isOpeningBillingPortal}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[11px] font-pmedium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <CreditCard size={13} />
              {isOpeningBillingPortal ? "Opening..." : "Manage Subscription"}
            </button>
          ) : null}
          {renewPlanId ? (
            <button
              type="button"
              onClick={() => setIsRenewModalOpen(true)}
              data-readonly-write
              className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-[11px] font-pmedium text-white transition hover:bg-blue-700"
            >
              <RefreshCw size={13} />
              Renew Now
            </button>
          ) : null}
          </div>
        }
      />

      <MetricCardGrid tourId="plan-billing-summary" columns={4} cards={planMetricCards} />

      {/* {planStatus === "expiring_soon" && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-[12px] text-amber-800">
          {isTrialing ? (
            <>
              Your free trial ends on <b>{formatDate(summary?.planExpiryDate)}</b>. Renew now to keep it,
              or you'll be downgraded to Basic and lose access to:{" "}
              {(summary?.modulesLostOnDowngrade || []).join(", ") || "the modules included in this plan"}.
            </>
          ) : (
            <>
              Your plan expires on <b>{formatDate(summary?.planExpiryDate)}</b>. If it is not renewed,
              you will be downgraded to Basic and lose access to:{" "}
              {(summary?.modulesLostOnDowngrade || []).join(", ") || "the modules included in this plan"}.
            </>
          )}
        </div>
      )} */}
      {isInGrace && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-[12px] text-rose-800">
          Your {planLabel} expired on <b>{formatDate(summary?.planExpiryDate)}</b>. Renew now to keep
          all modules and access active. Otherwise your workspace moves to the Basic plan, and your team and tenants can't sign in.
        </div>
      )}
      {isTrialing && !isInGrace && planStatus !== "expiring_soon" && (
        <div
          className={`rounded-2xl border px-4 py-3 text-[12px] ${
            isSubscriptionCancelled
              ? "bg-amber-50 border-amber-200 text-amber-800"
              : "bg-blue-50 border-blue-200 text-blue-800"
          }`}
        >
          You're on a free trial of the {planLabel}, active until <b>{formatDate(summary?.planExpiryDate)}</b>.
          {isSubscriptionCancelled
            ? " Your subscription is set to cancel and won't be charged — after that date your workspace moves to the Basic plan. Changed your mind? You can resume anytime from Manage Subscription."
            : summary?.hasBillingPortal
              ? " Your card will be charged automatically when the trial ends — cancel anytime from Manage Subscription if you don't want to continue."
              : " Renew now to continue on this plan after the trial ends."}
        </div>
      )}
      {!isTrialing && isSubscriptionCancelled && !isInGrace && planStatus !== "expired_downgraded" && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] text-amber-800">
          <p className="font-pmedium text-amber-900">Payment cancelled — auto renewal is off.</p>
          <p className="mt-1">
            Your {planLabel} is still active, but it will not renew after expiry on{" "}
            <b>{formatDate(summary?.planExpiryDate)}</b>. Your workspace will then move to the Basic plan
            and lose access to:{" "}
            {(summary?.modulesLostOnDowngrade || []).join(", ") || "the modules included in this plan"}.
          </p>
        </div>
      )}
      {planStatus === "expired_downgraded" && (
        <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-[12px] text-red-700">
          Your plan expired and this workspace is now on Basic, and your team and tenants can't sign in.
          Your data is safe. Renew to bring back their access and: {(summary?.modulesLostOnDowngrade || []).join(", ") || "your previous modules"}.
        </div>
      )}

      {!modulePage ? (
        <div className="w-full rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          <div className="grid w-full grid-cols-2 gap-1.5" role="tablist" aria-label="Plan and billing sections">
            {TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.key}
                onClick={() => {
                  setActiveTab(tab.key);
                  setSearchQuery("");
                  setModuleFilter("All");
                  setPaymentFilter("All");
                }}
                className={`flex w-full min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2.5 text-[10px] font-pmedium uppercase tracking-widest transition-all ${
                  activeTab === tab.key
                    ? "bg-[#2563EB] text-white shadow-sm"
                    : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                {tab.key === "modules" ? <Layers size={14} className="shrink-0" /> : <Receipt size={14} className="shrink-0" />}
                {tab.label}
                {tab.key === "modules" && ` (${visibleModules.length})`}
                {tab.key === "payments" && ` (${invoices.length})`}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {activeTab === "modules" ? (
        <div className="min-h-[380px] overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
          <div
            data-tour="plan-billing-filters"
            className="flex flex-col gap-3 border-b border-slate-100/60 bg-slate-50/50 p-3 sm:flex-row sm:items-center sm:p-4 lg:p-5"
          >
            <div className="relative min-w-[220px] flex-1">
              <input
                data-tour="plan-billing-search"
                type="search"
                placeholder="Search modules or categories..."
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                className="w-full rounded-lg border border-slate-200/60 bg-white py-2.5 pl-4 pr-4 text-[12px] font-pmedium text-[#0F172A] outline-none placeholder:text-slate-400 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
              />
            </div>
            <div className="relative flex items-center">
              <select
                aria-label="Filter included modules"
                value={moduleFilter}
                onChange={(event) => setModuleFilter(event.target.value)}
                className={FILTER_SELECT_CLASS}
              >
                <option value="All">All modules</option>
                <option value="Plan Modules">Plan modules</option>
                {planId === "custom" ? <option value="Custom Add-ons">Custom add-ons</option> : null}
              </select>
              <ChevronDown
                size={13}
                aria-hidden="true"
                className="pointer-events-none absolute right-3 text-slate-400"
              />
            </div>
          </div>
          <div className="p-4 sm:p-5">
            {filteredModuleGroups.length === 0 ? (
              <div className="flex min-h-[220px] items-center justify-center text-sm font-pmedium text-slate-400">
                No modules found.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
                {filteredModuleGroups.map((group) => (
                  <section
                    key={group.section}
                    data-tour="plan-billing-module-group"
                    className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-4 py-3">
                      <h3 className="text-[12px] font-pmedium uppercase tracking-widest text-slate-700">
                        {group.section}
                      </h3>
                      <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-pmedium text-slate-500 shadow-sm">
                        {group.modules.length}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-2 p-3 sm:grid-cols-2">
                      {group.modules.map((module) => (
                        <div
                          key={`${group.section}-${module.id || module.label}`}
                          className="flex min-h-[44px] items-center rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2 text-[12px] font-pmedium leading-snug text-slate-800"
                        >
                          {module.label}
                        </div>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <DataTable
          tableTourId="plan-billing-payments-table"
          searchTourId="plan-billing-search"
          rows={filteredInvoices}
          rowKey={(invoice) => String(invoice._id || invoice.id || `${invoice.plan}-${invoice.paidAt}`)}
          loading={invoicesLoading}
          emptyText={planId === "basic" ? "Basic plan has no payment history." : "No payment history yet."}
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search payment history..."
          columns={paymentColumns}
          filters={
            <div data-tour="plan-billing-filters" className="relative flex items-center">
              <select
                aria-label="Filter payment history by status"
                value={paymentFilter}
                onChange={(event) => setPaymentFilter(event.target.value)}
                className={FILTER_SELECT_CLASS}
              >
                <option value="All">All statuses</option>
                <option value="Paid">Paid</option>
                <option value="Pending">Pending</option>
                <option value="Failed">Failed</option>
              </select>
              <ChevronDown
                size={13}
                aria-hidden="true"
                className="pointer-events-none absolute right-3 text-slate-400"
              />
            </div>
          }
          actions={(invoice) => (
            <button
              type="button"
              onClick={() => setSelectedInvoice(invoice)}
              title="View payment details"
              aria-label="View payment details"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600"
            >
              <Eye size={14} />
            </button>
          )}
        />
      )}

      {isRenewModalOpen && (
        <PlanRenewModal
          planId={renewPlanId}
          planLabel={PLAN_LABELS[renewPlanId]}
          companyId={summary?.companyId}
          planExpiryDate={summary?.planExpiryDate}
          onClose={() => setIsRenewModalOpen(false)}
        />
      )}

      {selectedInvoice && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <p className="text-[10px] font-pmedium uppercase tracking-widest text-blue-600">Payment Record</p>
                <h3 className="mt-1 text-sm font-pmedium text-slate-900">
                  {selectedInvoice.invoiceNumber || "Plan payment details"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedInvoice(null)}
                title="Close"
                aria-label="Close payment details"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-800"
              >
                <X size={15} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 p-5">
              {[
                ["Plan", PLAN_LABELS[selectedInvoice.plan] || selectedInvoice.plan || "Plan Payment"],
                ["Amount", formatAmount(selectedInvoice.amount, selectedInvoice.currency || "USD")],
                ["Paid On", formatDate(selectedInvoice.paidAt || selectedInvoice.createdAt)],
                ["Status", selectedInvoice.status || "Paid"],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-3">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">{label}</p>
                  <p className="mt-1 text-[12px] font-pmedium capitalize text-slate-800">{value}</p>
                </div>
              ))}
            </div>
            {getInvoiceUrl(selectedInvoice) && (
              <div className="border-t border-slate-100 px-5 py-4 text-right">
                <a
                  href={getInvoiceUrl(selectedInvoice)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-[11px] font-pmedium text-white transition-colors hover:bg-blue-700"
                >
                  <FileText size={14} />
                  Open Invoice
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </PageShell>
  );
};

export default PlanBillingTab;
