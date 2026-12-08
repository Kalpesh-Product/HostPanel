import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useParams } from "react-router-dom";
import { toast } from "sonner";
import {
  AlertTriangle,
  Ban,
  BookOpen,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  History,
  Pencil,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  ShieldCheck,
  FileSignature,
  X,
} from "lucide-react";
import PageFrame from "@/components/Pages/PageFrame";
import ComplianceDocumentsPanel from "./ComplianceDocumentsPanel";
import { TablePageSkeleton } from "@/components/ui/Skeleton";
import useWorkspacePreferences from "@/hooks/useWorkspacePreferences";
import { formatWorkspaceCurrency } from "@/lib/workspaceLocalization";
import {
  archiveFinanceSop,
  cancelStatutoryObligation,
  createFinanceSop,
  createStatutoryObligation,
  getFinanceAgreementVault,
  getFinanceAuditTrail,
  getFinanceSops,
  getStatutoryObligations,
  payStatutoryObligation,
  updateFinanceSop,
  updateStatutoryObligation,
} from "@/services/financeOps";

/**
 * Compliance — the statutory filing register, the finance SOP/policy register
 * and the finance audit trail.
 *
 * Why these three live together: they are the "prove it" surfaces. A filing
 * without a challan reference, a process without a current version, and a money
 * movement with no actor are the same audit finding — the company cannot show
 * its work. Every row here is append-only: cancellations keep history, SOPs are
 * archived rather than deleted, and audit events are never edited.
 */

type Tab = "statutory" | "sops" | "documents" | "agreements" | "activity";

const OBLIGATION_TYPES = ["GST", "TDS", "PF", "ESI", "PT", "Advance Tax", "Other"];
const SOP_CATEGORIES = ["SOP", "Policy", "Checklist", "Template"];

const currentPeriodKey = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
};

const periodLabel = (periodKey: string) => {
  const [year, month] = String(periodKey || "").split("-").map(Number);
  if (!year || !month) return periodKey || "—";
  return new Date(year, month - 1, 1).toLocaleDateString("en-IN", { month: "short", year: "numeric" });
};

const todayInput = () => new Date().toISOString().slice(0, 10);

const toIsoDate = (value: string) => {
  if (!value) return null;
  const parsed = new Date(`${value}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
};

const errorMessage = (error: any, fallback: string) =>
  error?.response?.data?.message || error?.message || fallback;

const inputClass =
  "w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all";

const EMPTY_OBLIGATION = {
  obligationType: "GST",
  label: "",
  periodKey: currentPeriodKey(),
  dueDate: "",
  amount: "",
  penaltyAmount: "",
  notes: "",
};

const EMPTY_SOP = {
  title: "",
  category: "SOP",
  version: "1.0",
  ownerName: "",
  documentUrl: "",
  reviewDate: "",
  notes: "",
};

function Field({ label, required, hint, children }: { label: string; required?: boolean; hint?: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <label className="block text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
        {label} {required ? <span className="text-red-400">*</span> : null}
      </label>
      {children}
      {hint ? <p className="text-[9px] text-slate-400">{hint}</p> : null}
    </div>
  );
}

function Modal({
  title,
  subtitle,
  badge,
  icon,
  onClose,
  children,
  footer,
  maxWidth = "max-w-2xl",
}: {
  title: string;
  subtitle?: string;
  badge?: string;
  icon?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  maxWidth?: string;
}) {
  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-6 bg-[#0F172A]/80 backdrop-blur-sm">
      <div className={`bg-white rounded-[1.75rem] w-full ${maxWidth} shadow-2xl overflow-hidden flex flex-col max-h-[90vh]`}>
        <div className="px-6 py-5 bg-slate-50 border-b border-slate-100 flex justify-between items-start shrink-0">
          <div className="min-w-0">
            {badge ? (
              <span className="px-2 py-0.5 rounded border text-[9px] font-pmedium uppercase tracking-widest bg-blue-50 text-blue-600 border-blue-200 mb-2 inline-block">
                {badge}
              </span>
            ) : null}
            <h2 className="text-lg font-pmedium text-slate-900 flex items-center gap-2 mt-1">
              {icon}
              <span className="truncate">{title}</span>
            </h2>
            {subtitle ? (
              <p className="text-[10px] font-pmedium text-slate-400 uppercase mt-0.5">{subtitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-full bg-white p-2 text-slate-500 shadow-sm transition-transform hover:scale-110"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>
        <div className="overflow-y-auto flex-1 bg-white px-6 sm:px-8 py-5">{children}</div>
        {footer ? (
          <div className="shrink-0 border-t border-slate-100 bg-slate-50 px-6 py-4 flex items-center justify-end gap-2">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const tone =
    status === "Paid"
      ? "bg-emerald-100 text-emerald-700"
      : status === "Overdue"
        ? "bg-rose-100 text-rose-700"
        : status === "Cancelled"
          ? "bg-slate-100 text-slate-500"
          : "bg-amber-100 text-amber-700";
  return (
    <span className={`rounded-full px-2.5 py-1 text-[9px] font-pmedium uppercase tracking-wider ${tone}`}>
      {status}
    </span>
  );
}

export default function StatutoryCompliancePage() {
  const preferences = useWorkspacePreferences();
  const money = (value: number) =>
    formatWorkspaceCurrency(Number(value || 0), preferences.currency, { maximumFractionDigits: 0 });

  // Reached directly as its own page (e.g. /statutory-payments/sops) from a
  // workspace dashboard card: the tab bar is hidden and the tab is locked to
  // the URL segment.
  const { section: routeSection } = useParams<{ section?: string }>();
  const isDedicatedRoute = Boolean(
    routeSection &&
      ["statutory", "sops", "documents", "agreements", "activity"].includes(
        routeSection,
      ),
  );
  const [tab, setTab] = useState<Tab>(
    isDedicatedRoute ? (routeSection as Tab) : "statutory",
  );
  useEffect(() => {
    if (isDedicatedRoute) setTab(routeSection as Tab);
  }, [isDedicatedRoute, routeSection]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  const [obligations, setObligations] = useState<any[]>([]);
  const [statutorySummary, setStatutorySummary] = useState<any>({});
  const [status, setStatus] = useState("All");
  const [typeFilter, setTypeFilter] = useState("All");
  const [search, setSearch] = useState("");

  const [sops, setSops] = useState<any[]>([]);
  const [sopSummary, setSopSummary] = useState<any>({});
  const [categoryFilter, setCategoryFilter] = useState("All");

  const [auditEvents, setAuditEvents] = useState<any[]>([]);
  const [auditEntity, setAuditEntity] = useState("All");

  // Agreement vault: tenant leases (from onboarding) + landlord leases (from the
  // landlord master) in one register, read-only here.
  const [vault, setVault] = useState<any>({ tenants: [], landlords: [] });
  const [vaultSummary, setVaultSummary] = useState<any>({});

  const [obligationForm, setObligationForm] = useState<any>(null);
  const [payFor, setPayFor] = useState<any>(null);
  const [payForm, setPayForm] = useState({ paidAmount: "", paidOn: todayInput(), referenceNumber: "" });
  const [cancelFor, setCancelFor] = useState<any>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [sopForm, setSopForm] = useState<any>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      if (tab === "statutory") {
        const data: any = await getStatutoryObligations({
          status,
          obligationType: typeFilter,
        });
        setObligations(Array.isArray(data?.obligations) ? data.obligations : []);
        setStatutorySummary(data?.summary || {});
      } else if (tab === "sops") {
        const data: any = await getFinanceSops({ category: categoryFilter });
        setSops(Array.isArray(data?.sops) ? data.sops : []);
        setSopSummary(data?.summary || {});
      } else if (tab === "documents") {
        // The documents panel owns its own fetch (type filter + archived toggle).
      } else if (tab === "agreements") {
        const data: any = await getFinanceAgreementVault();
        setVault({
          tenants: Array.isArray(data?.tenants) ? data.tenants : [],
          landlords: Array.isArray(data?.landlords) ? data.landlords : [],
        });
        setVaultSummary(data?.summary || {});
      } else {
        const data: any = await getFinanceAuditTrail({ entityType: auditEntity, limit: 200 });
        setAuditEvents(Array.isArray(data?.events) ? data.events : []);
      }
    } catch (loadError: any) {
      setError(errorMessage(loadError, "Could not load compliance data."));
    } finally {
      setIsLoading(false);
    }
  }, [tab, status, typeFilter, categoryFilter, auditEntity]);

  useEffect(() => {
    void load();
  }, [load]);

  const visibleObligations = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return obligations;
    return obligations.filter((entry) =>
      [entry.obligationType, entry.label, entry.periodLabel, entry.referenceNumber, entry.notes]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query)),
    );
  }, [obligations, search]);

  const statCards = [
    {
      key: "pending",
      label: "Pending Filings",
      value: String(statutorySummary.pendingCount ?? 0),
      sub: money(Number(statutorySummary.pendingAmount || 0)),
      icon: Clock,
      accent: "border-l-blue-500",
      iconClass: "bg-blue-50 text-blue-600",
    },
    {
      key: "overdue",
      label: "Overdue",
      value: money(Number(statutorySummary.overdueAmount || 0)),
      sub: `${statutorySummary.overdueCount ?? 0} past due date`,
      icon: AlertTriangle,
      accent: "border-l-rose-500",
      iconClass: "bg-rose-50 text-rose-600",
    },
    {
      key: "paid",
      label: "Deposited This Year",
      value: money(Number(statutorySummary.paidThisYear || 0)),
      sub: "Paid filings in this calendar year",
      icon: CheckCircle2,
      accent: "border-l-emerald-500",
      iconClass: "bg-emerald-50 text-emerald-600",
    },
    {
      key: "proof",
      label: "Missing Challan Ref",
      value: String(statutorySummary.missingReferenceCount ?? 0),
      sub: "Paid but no CIN/challan recorded",
      icon: ShieldCheck,
      accent: "border-l-amber-500",
      iconClass: "bg-amber-50 text-amber-600",
    },
  ];

  const openCreateObligation = () => {
    const [year, month] = currentPeriodKey().split("-").map(Number);
    const dueDate = new Date(year, month - 1, 20);
    setObligationForm({
      ...EMPTY_OBLIGATION,
      dueDate: dueDate.toISOString().slice(0, 10),
    });
  };

  const submitObligation = async () => {
    if (!obligationForm) return;
    if (!Number(obligationForm.amount)) {
      toast.error("Enter the tax amount for this filing.");
      return;
    }
    setIsSaving(true);
    try {
      const payload = {
        obligationType: obligationForm.obligationType,
        label: obligationForm.label,
        periodKey: obligationForm.periodKey,
        dueDate: toIsoDate(obligationForm.dueDate),
        amount: Number(obligationForm.amount || 0),
        penaltyAmount: Number(obligationForm.penaltyAmount || 0),
        notes: obligationForm.notes,
      };
      if (obligationForm.id) {
        await updateStatutoryObligation(obligationForm.id, payload);
        toast.success("Filing updated.");
      } else {
        await createStatutoryObligation(payload);
        toast.success("Filing added to the compliance register.");
      }
      setObligationForm(null);
      await load();
    } catch (saveError: any) {
      toast.error(errorMessage(saveError, "Could not save this filing."));
    } finally {
      setIsSaving(false);
    }
  };

  const submitPayment = async () => {
    if (!payFor) return;
    setIsSaving(true);
    try {
      await payStatutoryObligation(payFor.id, {
        paidAmount: payForm.paidAmount ? Number(payForm.paidAmount) : undefined,
        paidOn: toIsoDate(payForm.paidOn),
        referenceNumber: payForm.referenceNumber,
      });
      toast.success("Payment recorded against the filing.");
      setPayFor(null);
      await load();
    } catch (saveError: any) {
      toast.error(errorMessage(saveError, "Could not record the payment."));
    } finally {
      setIsSaving(false);
    }
  };

  const submitCancel = async () => {
    if (!cancelFor) return;
    if (cancelReason.trim().length < 3) {
      toast.error("Give a reason so the cancellation is auditable.");
      return;
    }
    setIsSaving(true);
    try {
      await cancelStatutoryObligation(cancelFor.id, cancelReason.trim());
      toast.success("Filing cancelled; the record stays in history.");
      setCancelFor(null);
      setCancelReason("");
      await load();
    } catch (saveError: any) {
      toast.error(errorMessage(saveError, "Could not cancel this filing."));
    } finally {
      setIsSaving(false);
    }
  };

  const submitSop = async () => {
    if (!sopForm) return;
    if (!sopForm.title.trim()) {
      toast.error("Give the document a title.");
      return;
    }
    setIsSaving(true);
    try {
      const payload = {
        title: sopForm.title,
        category: sopForm.category,
        version: sopForm.version,
        ownerName: sopForm.ownerName,
        documentUrl: sopForm.documentUrl,
        reviewDate: toIsoDate(sopForm.reviewDate),
        notes: sopForm.notes,
      };
      if (sopForm.id) {
        await updateFinanceSop(sopForm.id, payload);
        toast.success("Document register entry updated.");
      } else {
        await createFinanceSop(payload);
        toast.success("Document added to the register.");
      }
      setSopForm(null);
      await load();
    } catch (saveError: any) {
      toast.error(errorMessage(saveError, "Could not save this document."));
    } finally {
      setIsSaving(false);
    }
  };

  const toggleSop = async (sop: any) => {
    try {
      await archiveFinanceSop(sop.id, sop.isActive);
      toast.success(sop.isActive ? "Document archived." : "Document reactivated.");
      await load();
    } catch (archiveError: any) {
      toast.error(errorMessage(archiveError, "Could not update this document."));
    }
  };

  if (isLoading && !obligations.length && !sops.length && !auditEvents.length) {
    return <TablePageSkeleton rows={6} columns={6} />;
  }

  return (
    <div className="p-2 lg:p-2.5 min-h-full text-[#0F172A] font-sans text-[12px]">
      <PageFrame>
        <div className="flex flex-col gap-4">
          {/* ── Header ── */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-1.5">
            <div>
              <h2 className="text-title font-pmedium text-primary uppercase flex items-center gap-1.5">
                Compliance
              </h2>
              <p className="text-xs font-pmedium text-slate-500 mt-1">
                Core Module | Statutory filing register, finance SOPs and the audit trail of every money movement
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => void load()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-slate-600 shadow-sm transition hover:border-blue-200 hover:text-blue-700"
              >
                <RefreshCw size={14} /> Refresh
              </button>
              {tab === "statutory" ? (
                <button
                  type="button"
                  onClick={openCreateObligation}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2.5 text-xs font-pmedium text-white shadow-sm transition-all hover:bg-primary/95"
                >
                  <Plus size={14} /> Add filing
                </button>
              ) : null}
              {tab === "sops" ? (
                <button
                  type="button"
                  onClick={() => setSopForm({ ...EMPTY_SOP })}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2.5 text-xs font-pmedium text-white shadow-sm transition-all hover:bg-primary/95"
                >
                  <Plus size={14} /> Add document
                </button>
              ) : null}
            </div>
          </div>

          {error ? (
            <div className="flex items-center justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-pmedium text-rose-700">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => void load()}
                className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-[10px] font-pmedium uppercase tracking-wider text-rose-700"
              >
                Retry
              </button>
            </div>
          ) : null}

          {/* ── Tabs (hidden when a dashboard card routes straight into a section) ── */}
          <div
            className={
              isDedicatedRoute
                ? "hidden"
                : "overflow-x-auto overscroll-x-contain rounded-2xl border border-slate-100 bg-white p-1 shadow-sm [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            }
          >
            <div className="flex w-full min-w-max flex-nowrap gap-1.5" role="tablist" aria-label="Compliance sections">
              {[
                { key: "statutory" as Tab, label: "Statutory Payments", icon: Receipt },
                { key: "sops" as Tab, label: "SOPs & Policies", icon: BookOpen },
                { key: "documents" as Tab, label: "Documents", icon: FileText },
                { key: "agreements" as Tab, label: "Agreements", icon: FileSignature },
                { key: "activity" as Tab, label: "Audit Trail", icon: History },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="tab"
                    aria-selected={tab === item.key}
                    onClick={() => setTab(item.key)}
                    className={`flex min-w-[8.5rem] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2 text-[10px] font-pmedium uppercase tracking-widest transition-all sm:min-w-[10rem] ${
                      tab === item.key
                        ? "bg-[#2563EB] text-white shadow-sm"
                        : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                  >
                    <Icon size={14} className="shrink-0" />
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* ── Stats ── */}
          <div
            className={`grid grid-cols-2 md:grid-cols-4 gap-3 shrink-0 ${tab === "documents" ? "hidden" : ""}`}
          >
            {(tab === "statutory"
              ? statCards
              : tab === "agreements"
                ? [
                    {
                      key: "tenants",
                      label: "Tenants Covered",
                      value: String(vaultSummary.tenantCount ?? 0),
                      sub: `${vaultSummary.tenantDocuments ?? 0} documents filed`,
                      icon: FileSignature,
                      accent: "border-l-blue-500",
                      iconClass: "bg-blue-50 text-blue-600",
                    },
                    {
                      key: "missing",
                      label: "Missing Documents",
                      value: String(
                        Number(vaultSummary.tenantsMissingDocuments ?? 0) +
                          Number(vaultSummary.landlordsMissingDocuments ?? 0),
                      ),
                      sub: "Tenants + landlords with no copy on file",
                      icon: AlertTriangle,
                      accent: "border-l-amber-500",
                      iconClass: "bg-amber-50 text-amber-600",
                    },
                    {
                      key: "expiring",
                      label: "Expiring in 90 Days",
                      value: String(
                        Number(vaultSummary.tenantsExpiringIn90 ?? 0) + Number(vaultSummary.landlordsExpiringIn90 ?? 0),
                      ),
                      sub: "Renewal window open",
                      icon: Clock,
                      accent: "border-l-rose-500",
                      iconClass: "bg-rose-50 text-rose-600",
                    },
                    {
                      key: "expired",
                      label: "Expired Leases",
                      value: String(vaultSummary.expiredLeases ?? 0),
                      sub: "Past their end date",
                      icon: Ban,
                      accent: "border-l-slate-400",
                      iconClass: "bg-slate-100 text-slate-600",
                    },
                  ]
                : [
                  {
                    key: "docs",
                    label: "Registered Documents",
                    value: String(sopSummary.total ?? 0),
                    sub: `${sopSummary.active ?? 0} active`,
                    icon: FileText,
                    accent: "border-l-blue-500",
                    iconClass: "bg-blue-50 text-blue-600",
                  },
                  {
                    key: "review",
                    label: "Review Overdue",
                    value: String(sopSummary.reviewOverdue ?? 0),
                    sub: "Past their review date",
                    icon: AlertTriangle,
                    accent: "border-l-rose-500",
                    iconClass: "bg-rose-50 text-rose-600",
                  },
                  {
                    key: "archived",
                    label: "Archived",
                    value: String(sops.filter((doc) => !doc.isActive).length),
                    sub: "Kept for audit history",
                    icon: History,
                    accent: "border-l-emerald-500",
                    iconClass: "bg-emerald-50 text-emerald-600",
                  },
                  {
                    key: "categories",
                    label: "Categories in Use",
                    value: String((sopSummary.byCategory || []).filter((entry: any) => entry.count > 0).length),
                    sub: "SOPs, policies, checklists, templates",
                    icon: BookOpen,
                    accent: "border-l-amber-500",
                    iconClass: "bg-amber-50 text-amber-600",
                  },
                ]
            ).map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.key}
                  className={`bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm flex justify-between items-center transition-all hover:shadow-md border-l-4 ${card.accent}`}
                >
                  <div className="min-w-0">
                    <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">{card.label}</p>
                    <p className="mt-1 truncate text-[15px] font-pmedium text-slate-900">{card.value}</p>
                    <p className="mt-0.5 truncate text-[10px] text-slate-400">{card.sub}</p>
                  </div>
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${card.iconClass}`}>
                    <Icon size={18} />
                  </span>
                </div>
              );
            })}
          </div>

          {/* ── Filters ── */}
          <div
            className={`${tab === "documents" || tab === "agreements" ? "hidden" : "flex"} flex-col gap-2 sm:flex-row sm:items-center sm:justify-between`}
          >
            <div className="flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 shadow-sm sm:max-w-sm">
              <Search size={15} className="text-slate-400" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={
                  tab === "statutory"
                    ? "Search type, reference or notes"
                    : tab === "sops"
                      ? "Search title, owner, version"
                      : "Search action, actor or entity"
                }
                className="w-full bg-transparent text-[12px] font-pmedium text-slate-900 outline-none placeholder:text-slate-400"
              />
            </div>
            {tab === "statutory" ? (
              <div className="flex items-center gap-2">
                <select
                  value={typeFilter}
                  onChange={(event) => setTypeFilter(event.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[11px] font-pmedium text-slate-700 shadow-sm outline-none"
                >
                  <option value="All">All types</option>
                  {OBLIGATION_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
                <select
                  value={status}
                  onChange={(event) => setStatus(event.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[11px] font-pmedium text-slate-700 shadow-sm outline-none"
                >
                  <option value="All">All statuses</option>
                  <option value="Pending">Pending</option>
                  <option value="Overdue">Overdue</option>
                  <option value="Paid">Paid</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>
            ) : null}
            {tab === "sops" ? (
              <select
                value={categoryFilter}
                onChange={(event) => setCategoryFilter(event.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[11px] font-pmedium text-slate-700 shadow-sm outline-none"
              >
                <option value="All">All categories</option>
                {SOP_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            ) : null}
            {tab === "activity" ? (
              <select
                value={auditEntity}
                onChange={(event) => setAuditEntity(event.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[11px] font-pmedium text-slate-700 shadow-sm outline-none"
              >
                <option value="All">All entities</option>
                <option value="landlord">Landlord</option>
                <option value="landlord-rent">Landlord rent</option>
                <option value="statutory">Statutory</option>
                <option value="vendor">Vendor</option>
                <option value="sop">SOP</option>
              </select>
            ) : null}
          </div>

          {/* ── Agreement vault ── */}
          {tab === "agreements" ? (
            <>
              <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
                  <p className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500">Client agreements</p>
                  <p className="text-[10px] text-slate-400">Uploaded from tenant onboarding — read-only here</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[900px] border-collapse text-left">
                    <thead className="bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                      <tr>
                        <th className="px-5 py-3">Tenant</th>
                        <th className="px-3 py-3">Contract</th>
                        <th className="px-3 py-3 text-right">Monthly rent</th>
                        <th className="px-3 py-3">Lease</th>
                        <th className="px-3 py-3">Coverage</th>
                        <th className="px-5 py-3">Documents</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {vault.tenants.map((row: any) => (
                        <tr key={row.companyId || row.companyName} className="text-[11px] text-slate-600 hover:bg-slate-50/60">
                          <td className="px-5 py-3">
                            <p className="font-pmedium text-slate-900">{row.companyName}</p>
                            <p className="text-[9px] uppercase tracking-wider text-slate-400">{row.status || "—"}</p>
                          </td>
                          <td className="px-3 py-3">
                            {row.startDateLabel || "—"} → {row.endDateLabel || "—"}
                          </td>
                          <td className="px-3 py-3 text-right">{money(Number(row.monthlyRent || 0))}</td>
                          <td className="px-3 py-3">
                            <span
                              className={
                                typeof row.daysToExpiry === "number" && row.daysToExpiry < 0
                                  ? "text-rose-600"
                                  : typeof row.daysToExpiry === "number" && row.daysToExpiry <= 90
                                    ? "text-amber-600"
                                    : "text-slate-500"
                              }
                            >
                              {row.leaseState}
                            </span>
                          </td>
                          <td className="px-3 py-3">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[9px] font-pmedium uppercase tracking-wider ${
                                row.coverage === "Filed"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-rose-50 text-rose-700"
                              }`}
                            >
                              {row.coverage}
                            </span>
                          </td>
                          <td className="px-5 py-3">
                            {row.documentCount ? (
                              <div className="space-y-0.5">
                                {row.documents.slice(0, 2).map((document: any) => (
                                  <a
                                    key={document.id}
                                    href={document.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="flex items-center gap-1 text-[10px] font-pmedium text-blue-700 hover:underline"
                                  >
                                    <ExternalLink size={11} /> {document.name}
                                  </a>
                                ))}
                                {row.documentCount > 2 ? (
                                  <p className="text-[9px] text-slate-400">+{row.documentCount - 2} more</p>
                                ) : null}
                              </div>
                            ) : (
                              <span className="text-[10px] text-slate-400">No copy on file</span>
                            )}
                          </td>
                        </tr>
                      ))}
                      {!vault.tenants.length ? (
                        <tr>
                          <td colSpan={6} className="px-5 py-10 text-center text-[11px] text-slate-400">
                            No tenant companies yet.
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
                  <p className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500">Landlord leases</p>
                  <p className="text-[10px] text-slate-400">Executed lease copies from Landlord Payables</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[880px] border-collapse text-left">
                    <thead className="bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                      <tr>
                        <th className="px-5 py-3">Landlord</th>
                        <th className="px-3 py-3">Property</th>
                        <th className="px-3 py-3">Agreement no.</th>
                        <th className="px-3 py-3">Lease</th>
                        <th className="px-3 py-3">Coverage</th>
                        <th className="px-5 py-3">Document</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {vault.landlords.map((row: any) => (
                        <tr key={row.id || row.name} className="text-[11px] text-slate-600 hover:bg-slate-50/60">
                          <td className="px-5 py-3 font-pmedium text-slate-900">{row.name}</td>
                          <td className="px-3 py-3">{[row.propertyName, row.unitLabel].filter(Boolean).join(" · ") || "—"}</td>
                          <td className="px-3 py-3">{row.agreementNumber || "—"}</td>
                          <td className="px-3 py-3">
                            {row.startDateLabel || "—"} → {row.endDateLabel || "—"}
                          </td>
                          <td className="px-3 py-3">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[9px] font-pmedium uppercase tracking-wider ${
                                row.coverage === "Filed"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-rose-50 text-rose-700"
                              }`}
                            >
                              {row.coverage}
                            </span>
                          </td>
                          <td className="px-5 py-3">
                            {row.documentUrl ? (
                              <a
                                href={row.documentUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="flex items-center gap-1 text-[10px] font-pmedium text-blue-700 hover:underline"
                              >
                                <ExternalLink size={11} /> {row.documentName || "Open lease"}
                              </a>
                            ) : (
                              <span className="text-[10px] text-slate-400">No copy on file</span>
                            )}
                          </td>
                        </tr>
                      ))}
                      {!vault.landlords.length ? (
                        <tr>
                          <td colSpan={6} className="px-5 py-10 text-center text-[11px] text-slate-400">
                            No landlords on file yet.
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* <div className="rounded-2xl border border-slate-100 bg-white px-5 py-4 shadow-sm">
                <p className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500">Why this register exists</p>
                <p className="mt-1 text-[11px] text-slate-600">
                  During an audit finance is asked "show me the signed agreement" for a tenant and for a landlord. Both
                  exist in HostPanel, but in different flows (tenant onboarding and the landlord master). This tab
                  gathers them without duplicating them: uploads still happen where the agreement is created, and this
                  view only reports what is filed, what is missing and what expires in the next 90 days.
                </p>
              </div> */}
            </>
          ) : null}

          {/* ── Statutory table ── */}
          {tab === "statutory" ? (
            <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] border-collapse text-left">
                  <thead className="bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Filing</th>
                      <th className="px-3 py-3">Period</th>
                      <th className="px-3 py-3">Due date</th>
                      <th className="px-3 py-3 text-right">Tax</th>
                      <th className="px-3 py-3 text-right">Penalty</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-3 py-3">Reference</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleObligations.map((entry) => (
                      <tr key={entry.id} className="text-[11px] text-slate-600 hover:bg-slate-50/60">
                        <td className="px-5 py-3">
                          <p className="truncate font-pmedium text-slate-900">
                            {entry.obligationType}
                            {entry.label ? ` — ${entry.label}` : ""}
                          </p>
                          <p className="truncate text-[9px] uppercase tracking-wider text-slate-400">
                            {entry.notes || "No note"}
                          </p>
                        </td>
                        <td className="px-3 py-3">{entry.periodLabel || periodLabel(entry.periodKey)}</td>
                        <td className="px-3 py-3">{entry.dueDateLabel || "—"}</td>
                        <td className="px-3 py-3 text-right font-pmedium text-slate-900">{money(entry.amount)}</td>
                        <td className="px-3 py-3 text-right">{entry.penaltyAmount ? money(entry.penaltyAmount) : "—"}</td>
                        <td className="px-3 py-3">
                          <StatusPill status={entry.displayStatus} />
                        </td>
                        <td className="px-3 py-3">
                          {entry.referenceNumber ? (
                            <span className="font-pmedium text-slate-700">{entry.referenceNumber}</span>
                          ) : (
                            <span className="text-[10px] text-amber-600">
                              {entry.status === "Paid" ? "Missing challan/CIN" : "—"}
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            {entry.status === "Pending" ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPayFor(entry);
                                    setPayForm({
                                      paidAmount: String(entry.totalAmount || entry.amount || ""),
                                      paidOn: todayInput(),
                                      referenceNumber: entry.referenceNumber || "",
                                    });
                                  }}
                                  className="rounded-lg border border-emerald-200 bg-emerald-50 p-2 text-emerald-700 transition hover:bg-emerald-100"
                                  title="Record deposit"
                                >
                                  <CheckCircle2 size={13} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setObligationForm({
                                      id: entry.id,
                                      obligationType: entry.obligationType,
                                      label: entry.label,
                                      periodKey: entry.periodKey,
                                      dueDate: entry.dueDate ? entry.dueDate.slice(0, 10) : "",
                                      amount: String(entry.amount ?? ""),
                                      penaltyAmount: entry.penaltyAmount ? String(entry.penaltyAmount) : "",
                                      notes: entry.notes || "",
                                    })
                                  }
                                  className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-blue-200 hover:text-blue-700"
                                  title="Edit before payment"
                                >
                                  <Pencil size={13} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setCancelFor(entry)}
                                  className="rounded-lg border border-slate-200 bg-white p-2 text-slate-500 transition hover:border-rose-200 hover:text-rose-600"
                                  title="Cancel with reason"
                                >
                                  <Ban size={13} />
                                </button>
                              </>
                            ) : (
                              <span className="text-[10px] text-slate-400">
                                {entry.paidOnLabel ? `Paid ${entry.paidOnLabel}` : "Closed"}
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {!visibleObligations.length ? (
                      <tr>
                        <td colSpan={8} className="px-5 py-10 text-center text-[11px] text-slate-400">
                          No filings recorded yet. Add GST, TDS, PF or ESI due dates so a deadline can never be missed silently.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {/* ── Compliance documents (registrations + director KYC) ── */}
          {tab === "documents" ? <ComplianceDocumentsPanel /> : null}

          {/* ── SOP table ── */}
          {tab === "sops" ? (
            <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] border-collapse text-left">
                  <thead className="bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Document</th>
                      <th className="px-3 py-3">Category</th>
                      <th className="px-3 py-3">Version</th>
                      <th className="px-3 py-3">Owner</th>
                      <th className="px-3 py-3">Next review</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sops.map((doc) => (
                      <tr key={doc.id} className="text-[11px] text-slate-600 hover:bg-slate-50/60">
                        <td className="px-5 py-3">
                          <p className="truncate font-pmedium text-slate-900">{doc.title}</p>
                          <p className="truncate text-[9px] uppercase tracking-wider text-slate-400">
                            {doc.notes || "No note"}
                          </p>
                        </td>
                        <td className="px-3 py-3">{doc.category}</td>
                        <td className="px-3 py-3">{doc.version}</td>
                        <td className="px-3 py-3">{doc.ownerName || "—"}</td>
                        <td className="px-3 py-3">
                          <span className={doc.reviewOverdue ? "font-pmedium text-rose-600" : ""}>
                            {doc.reviewDateLabel || "—"}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <StatusPill status={doc.isActive ? "Active" : "Archived"} />
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            {doc.documentUrl ? (
                              <a
                                href={doc.documentUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-blue-200 hover:text-blue-700"
                                title="Open document"
                              >
                                <ExternalLink size={13} />
                              </a>
                            ) : null}
                            <button
                              type="button"
                              onClick={() =>
                                setSopForm({
                                  id: doc.id,
                                  title: doc.title,
                                  category: doc.category,
                                  version: doc.version,
                                  ownerName: doc.ownerName,
                                  documentUrl: doc.documentUrl,
                                  reviewDate: doc.reviewDate ? doc.reviewDate.slice(0, 10) : "",
                                  notes: doc.notes,
                                })
                              }
                              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-blue-200 hover:text-blue-700"
                              title="Edit entry"
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => void toggleSop(doc)}
                              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-500 transition hover:border-rose-200 hover:text-rose-600"
                              title={doc.isActive ? "Archive document" : "Reactivate document"}
                            >
                              <Ban size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {!sops.length ? (
                      <tr>
                        <td colSpan={7} className="px-5 py-10 text-center text-[11px] text-slate-400">
                          No finance documents registered. Add the vendor-payment SOP, approval matrix and close checklist so the current version is never in doubt.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {/* ── Audit trail ── */}
          {tab === "activity" ? (
            <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] border-collapse text-left">
                  <thead className="bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                    <tr>
                      <th className="px-5 py-3">When</th>
                      <th className="px-3 py-3">Action</th>
                      <th className="px-3 py-3">Entity</th>
                      <th className="px-3 py-3 text-right">Amount</th>
                      <th className="px-3 py-3">Actor</th>
                      <th className="px-5 py-3">Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {auditEvents.map((event) => (
                      <tr key={event.id} className="text-[11px] text-slate-600 hover:bg-slate-50/60">
                        <td className="px-5 py-3 whitespace-nowrap">
                          {event.at
                            ? new Date(event.at).toLocaleString("en-IN", {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : "—"}
                        </td>
                        <td className="px-3 py-3">
                          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[9px] font-pmedium uppercase tracking-wider text-slate-600">
                            {event.action}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <p className="truncate font-pmedium text-slate-900">{event.entityLabel || event.entityType}</p>
                          <p className="truncate text-[9px] uppercase tracking-wider text-slate-400">
                            {event.entityType} {event.entityId ? `· ${event.entityId}` : ""}
                          </p>
                        </td>
                        <td className="px-3 py-3 text-right font-pmedium text-slate-900">
                          {typeof event.amount === "number" ? money(event.amount) : "—"}
                        </td>
                        <td className="px-3 py-3">{event.actorName || "System"}</td>
                        <td className="px-5 py-3">
                          <p className="truncate text-slate-500">{event.note || "—"}</p>
                        </td>
                      </tr>
                    ))}
                    {!auditEvents.length ? (
                      <tr>
                        <td colSpan={6} className="px-5 py-10 text-center text-[11px] text-slate-400">
                          No audited finance actions yet. Landlord, statutory, vendor and SOP changes appear here automatically.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </div>
      </PageFrame>

      {/* ── Filing modal ── */}
      {obligationForm ? (
        <Modal
          title={obligationForm.id ? "Edit filing" : "Record statutory filing"}
          subtitle={obligationForm.id ? "Unpaid filing" : "GST · TDS · PF · ESI · PT"}
          badge="Compliance"
          icon={<Receipt size={16} className="text-[#2563EB]" />}
          onClose={() => setObligationForm(null)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setObligationForm(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void submitObligation()}
                disabled={isSaving}
                className="rounded-xl bg-[#2563EB] px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-white disabled:opacity-60"
              >
                {isSaving ? "Saving…" : obligationForm.id ? "Save changes" : "Add filing"}
              </button>
            </>
          }
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Obligation type" required>
              <select
                value={obligationForm.obligationType}
                onChange={(event) => setObligationForm({ ...obligationForm, obligationType: event.target.value })}
                className={inputClass}
              >
                {OBLIGATION_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Sub-head" hint="e.g. GSTR-3B, TDS 194I on rent">
              <input
                value={obligationForm.label}
                onChange={(event) => setObligationForm({ ...obligationForm, label: event.target.value })}
                className={inputClass}
                placeholder="Optional label"
              />
            </Field>
            <Field label="Filing period" required hint="One line per type per month; duplicates are blocked.">
              <input
                type="month"
                value={obligationForm.periodKey}
                onChange={(event) => setObligationForm({ ...obligationForm, periodKey: event.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="Due date" required>
              <input
                type="date"
                value={obligationForm.dueDate}
                onChange={(event) => setObligationForm({ ...obligationForm, dueDate: event.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="Tax amount" required>
              <input
                type="number"
                min="0"
                value={obligationForm.amount}
                onChange={(event) => setObligationForm({ ...obligationForm, amount: event.target.value })}
                className={inputClass}
                placeholder="0"
              />
            </Field>
            <Field label="Penalty / interest" hint="Kept separate so the tax figure stays clean.">
              <input
                type="number"
                min="0"
                value={obligationForm.penaltyAmount}
                onChange={(event) => setObligationForm({ ...obligationForm, penaltyAmount: event.target.value })}
                className={inputClass}
                placeholder="0"
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Notes">
                <textarea
                  rows={3}
                  value={obligationForm.notes}
                  onChange={(event) => setObligationForm({ ...obligationForm, notes: event.target.value })}
                  className={inputClass}
                  placeholder="What this filing covers, who prepared it…"
                />
              </Field>
            </div>
          </div>
        </Modal>
      ) : null}

      {/* ── Pay modal ── */}
      {payFor ? (
        <Modal
          title="Record statutory deposit"
          subtitle={`${payFor.obligationType} · ${payFor.periodLabel}`}
          badge="Compliance"
          icon={<CheckCircle2 size={16} className="text-emerald-600" />}
          onClose={() => setPayFor(null)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setPayFor(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void submitPayment()}
                disabled={isSaving}
                className="rounded-xl bg-emerald-600 px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-white disabled:opacity-60"
              >
                {isSaving ? "Saving…" : "Mark paid"}
              </button>
            </>
          }
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Deposited amount" hint={`Filing total is ${money(payFor.totalAmount || payFor.amount)}.`}>
              <input
                type="number"
                min="0"
                value={payForm.paidAmount}
                onChange={(event) => setPayForm({ ...payForm, paidAmount: event.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="Deposit date" required>
              <input
                type="date"
                value={payForm.paidOn}
                onChange={(event) => setPayForm({ ...payForm, paidOn: event.target.value })}
                className={inputClass}
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Challan / CIN reference" hint="Without this the filing is paid but not provable to an auditor.">
                <input
                  value={payForm.referenceNumber}
                  onChange={(event) => setPayForm({ ...payForm, referenceNumber: event.target.value })}
                  className={inputClass}
                  placeholder="CIN / challan number"
                />
              </Field>
            </div>
          </div>
        </Modal>
      ) : null}

      {/* ── Cancel modal ── */}
      {cancelFor ? (
        <Modal
          title="Cancel filing"
          subtitle="Kept in history with your reason"
          badge="Compliance"
          icon={<Ban size={16} className="text-rose-600" />}
          onClose={() => setCancelFor(null)}
          maxWidth="max-w-xl"
          footer={
            <>
              <button
                type="button"
                onClick={() => setCancelFor(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-slate-600"
              >
                Keep filing
              </button>
              <button
                type="button"
                onClick={() => void submitCancel()}
                disabled={isSaving}
                className="rounded-xl bg-rose-600 px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-white disabled:opacity-60"
              >
                {isSaving ? "Cancelling…" : "Cancel filing"}
              </button>
            </>
          }
        >
          <Field label="Reason" required hint="Minimum 3 characters. Never deleted — compliance history must stay reconstructable.">
            <textarea
              rows={3}
              value={cancelReason}
              onChange={(event) => setCancelReason(event.target.value)}
              className={inputClass}
              placeholder="e.g. Duplicate entry, correct one already filed under GSTR-3B"
            />
          </Field>
        </Modal>
      ) : null}

      {/* ── SOP modal ── */}
      {sopForm ? (
        <Modal
          title={sopForm.id ? "Edit document" : "Add finance document"}
          subtitle="SOP · Policy · Checklist · Template"
          badge="Register"
          icon={<BookOpen size={16} className="text-[#2563EB]" />}
          onClose={() => setSopForm(null)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setSopForm(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void submitSop()}
                disabled={isSaving}
                className="rounded-xl bg-[#2563EB] px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-white disabled:opacity-60"
              >
                {isSaving ? "Saving…" : sopForm.id ? "Save changes" : "Add document"}
              </button>
            </>
          }
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label="Title" required>
                <input
                  value={sopForm.title}
                  onChange={(event) => setSopForm({ ...sopForm, title: event.target.value })}
                  className={inputClass}
                  placeholder="Vendor payment SOP"
                />
              </Field>
            </div>
            <Field label="Category" required>
              <select
                value={sopForm.category}
                onChange={(event) => setSopForm({ ...sopForm, category: event.target.value })}
                className={inputClass}
              >
                {SOP_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Version">
              <input
                value={sopForm.version}
                onChange={(event) => setSopForm({ ...sopForm, version: event.target.value })}
                className={inputClass}
                placeholder="1.0"
              />
            </Field>
            <Field label="Owner">
              <input
                value={sopForm.ownerName}
                onChange={(event) => setSopForm({ ...sopForm, ownerName: event.target.value })}
                className={inputClass}
                placeholder="Who keeps this current"
              />
            </Field>
            <Field label="Next review">
              <input
                type="date"
                value={sopForm.reviewDate}
                onChange={(event) => setSopForm({ ...sopForm, reviewDate: event.target.value })}
                className={inputClass}
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Document link" hint="Where the authoritative copy lives (Drive, Notion, document portal).">
                <input
                  value={sopForm.documentUrl}
                  onChange={(event) => setSopForm({ ...sopForm, documentUrl: event.target.value })}
                  className={inputClass}
                  placeholder="https://…"
                />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Notes">
                <textarea
                  rows={3}
                  value={sopForm.notes}
                  onChange={(event) => setSopForm({ ...sopForm, notes: event.target.value })}
                  className={inputClass}
                  placeholder="What changed in this version, who approved it…"
                />
              </Field>
            </div>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
