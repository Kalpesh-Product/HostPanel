import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useParams } from "react-router-dom";
import { toast } from "sonner";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  Pencil,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Send,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import PageFrame from "@/components/Pages/PageFrame";
import { TablePageSkeleton } from "@/components/ui/Skeleton";
import { exportRowsAsCsv, type ExportColumn } from "@/utils/exportTable";
import useWorkspacePreferences from "@/hooks/useWorkspacePreferences";
import { formatWorkspaceCurrency } from "@/lib/workspaceLocalization";
import {
  cancelClientInvoice,
  createClientInvoice,
  downloadClientInvoicePdf,
  getClientInvoice,
  getClientInvoices,
  issueClientInvoice,
  recordClientInvoicePayment,
  updateClientInvoice,
  voidClientInvoicePayment,
} from "@/services/financeOps";

/**
 * Client invoices (accounts receivable).
 *
 * Every rule the finance head cares about is enforced on the server and
 * mirrored here so the user never hits a wall without knowing why:
 *  - numbers are allocated by the server (never typed by a human);
 *  - totals are computed from line items, tax included per line;
 *  - an invoice with money against it can't be edited or cancelled;
 *  - a wrong payment is voided with a reason, never deleted.
 *
 * Collections post NET revenue to the income ledger, so they appear in the P&L
 * and the cashflow — an invoice register that doesn't reach the books is just a
 * spreadsheet with nicer fonts.
 */

type LineItem = { description: string; hsnSac: string; quantity: string; rate: string; taxPercent: string };

const EMPTY_LINE: LineItem = { description: "", hsnSac: "", quantity: "1", rate: "", taxPercent: "" };

const todayInput = () => new Date().toISOString().slice(0, 10);
const addDaysInput = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
};

const currentPeriodKey = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
};

const periodLabel = (periodKey: string) => {
  const [year, month] = String(periodKey || "").split("-").map(Number);
  if (!year || !month) return periodKey || "—";
  return new Date(year, month - 1, 1).toLocaleDateString("en-IN", { month: "short", year: "numeric" });
};

const errorMessage = (error: any, fallback: string) =>
  error?.response?.data?.message || error?.message || fallback;

const inputClass =
  "w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all";

const toIsoDate = (value: string) => {
  if (!value) return null;
  const parsed = new Date(`${value}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
};

function StatusPill({ invoice }: { invoice: any }) {
  const status = invoice?.displayStatus || invoice?.status || "Draft";
  const tone =
    status === "Paid"
      ? "bg-emerald-100 text-emerald-700"
      : status === "Overdue"
        ? "bg-rose-100 text-rose-700"
        : status === "Cancelled"
          ? "bg-slate-100 text-slate-500"
          : status === "Partially Paid"
            ? "bg-indigo-100 text-indigo-700"
            : status === "Draft"
              ? "bg-slate-100 text-slate-600"
              : "bg-amber-100 text-amber-700";
  return (
    <span className={`rounded-full px-2.5 py-1 text-[9px] font-pmedium uppercase tracking-wider ${tone}`}>
      {status}
    </span>
  );
}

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
  maxWidth = "max-w-3xl",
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

// A workspace dashboard card routes straight into a pre-filtered view of this
// register, so the section segment decides the initial status filter.
const INVOICE_SECTION_STATUS: Record<string, string> = {
  register: "All",
  overdue: "Overdue",
  drafts: "Draft",
  collections: "Issued",
};

export default function ClientInvoicesPage() {
  const preferences = useWorkspacePreferences();
  const money = (value: number) =>
    formatWorkspaceCurrency(Number(value || 0), preferences.currency, { maximumFractionDigits: 0 });

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const { section: routeSection } = useParams<{ section?: string }>();
  const [status, setStatus] = useState(
    INVOICE_SECTION_STATUS[routeSection || ""] || "All",
  );
  useEffect(() => {
    setStatus(INVOICE_SECTION_STATUS[routeSection || ""] || "All");
  }, [routeSection]);
  const [period, setPeriod] = useState("All");

  const [invoices, setInvoices] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});

  const [form, setForm] = useState<any>(null);
  const [detail, setDetail] = useState<any>(null);
  const [payFor, setPayFor] = useState<any>(null);
  const [payForm, setPayForm] = useState({ amount: "", paidOn: todayInput(), method: "Bank Transfer", reference: "", note: "" });
  const [cancelFor, setCancelFor] = useState<any>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [voidTarget, setVoidTarget] = useState<any>(null);
  const [voidReason, setVoidReason] = useState("");

  const periodOptions = useMemo(() => {
    const options: string[] = [];
    const now = new Date();
    for (let offset = 0; offset < 12; offset += 1) {
      const date = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      options.push(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`);
    }
    return options;
  }, []);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const data: any = await getClientInvoices({ status, periodKey: period });
      setInvoices(Array.isArray(data?.invoices) ? data.invoices : []);
      setSummary(data?.summary || {});
    } catch (loadError: any) {
      setError(errorMessage(loadError, "Could not load client invoices."));
    } finally {
      setIsLoading(false);
    }
  }, [status, period]);

  useEffect(() => {
    void load();
  }, [load]);

  const visibleInvoices = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return invoices;
    return invoices.filter((invoice) =>
      [invoice.invoiceNumber, invoice.customerName, invoice.customerGstin, invoice.notes]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query)),
    );
  }, [invoices, search]);

  const formTotals = useMemo(() => {
    const items = Array.isArray(form?.lineItems) ? form.lineItems : [];
    let subtotal = 0;
    let taxTotal = 0;
    items.forEach((item: LineItem) => {
      const amount = (Number(item.quantity) || 0) * (Number(item.rate) || 0);
      subtotal += amount;
      taxTotal += (amount * (Number(item.taxPercent) || 0)) / 100;
    });
    return { subtotal, taxTotal, total: subtotal + taxTotal };
  }, [form]);

  const openCreate = () => {
    setForm({
      customerName: "",
      customerGstin: "",
      billingAddress: "",
      placeOfSupply: "",
      issueDate: todayInput(),
      dueDate: addDaysInput(15),
      periodKey: currentPeriodKey(),
      notes: "",
      lineItems: [{ ...EMPTY_LINE }],
      issueNow: true,
    });
  };

  const openEdit = async (invoice: any) => {
    try {
      const data: any = await getClientInvoice(invoice.id);
      const record = data?.invoice;
      setForm({
        id: record.id,
        customerName: record.customerName,
        customerGstin: record.customerGstin,
        billingAddress: record.billingAddress,
        placeOfSupply: record.placeOfSupply,
        issueDate: record.issueDate ? record.issueDate.slice(0, 10) : todayInput(),
        dueDate: record.dueDate ? record.dueDate.slice(0, 10) : addDaysInput(15),
        periodKey: record.periodKey || currentPeriodKey(),
        notes: record.notes,
        lineItems: (record.lineItems || []).map((item: any) => ({
          description: item.description,
          hsnSac: item.hsnSac || "",
          quantity: String(item.quantity ?? 1),
          rate: String(item.rate ?? ""),
          taxPercent: String(item.taxPercent ?? ""),
        })),
        issueNow: false,
      });
    } catch (openError: any) {
      toast.error(errorMessage(openError, "Could not open this invoice."));
    }
  };

  const updateLine = (index: number, patch: Partial<LineItem>) => {
    setForm((previous: any) => ({
      ...previous,
      lineItems: previous.lineItems.map((item: LineItem, itemIndex: number) =>
        itemIndex === index ? { ...item, ...patch } : item,
      ),
    }));
  };

  const submitForm = async () => {
    if (!form) return;
    if (!String(form.customerName || "").trim()) {
      toast.error("Customer name is required.");
      return;
    }
    const lineItems = (form.lineItems || []).filter(
      (item: LineItem) => String(item.description || "").trim() && Number(item.rate) > 0,
    );
    if (!lineItems.length) {
      toast.error("Add at least one line item with a description and rate.");
      return;
    }
    setIsSaving(true);
    try {
      const payload = {
        customerName: form.customerName,
        customerGstin: form.customerGstin,
        billingAddress: form.billingAddress,
        placeOfSupply: form.placeOfSupply,
        issueDate: toIsoDate(form.issueDate),
        dueDate: toIsoDate(form.dueDate),
        periodKey: form.periodKey,
        notes: form.notes,
        lineItems: lineItems.map((item: LineItem) => ({
          description: item.description,
          hsnSac: item.hsnSac,
          quantity: Number(item.quantity) || 1,
          rate: Number(item.rate) || 0,
          taxPercent: Number(item.taxPercent) || 0,
        })),
      };
      if (form.id) {
        await updateClientInvoice(form.id, payload);
        toast.success("Invoice updated.");
      } else {
        await createClientInvoice({ ...payload, status: form.issueNow ? "Issued" : "Draft" });
        toast.success(form.issueNow ? "Invoice created and issued." : "Draft invoice saved.");
      }
      setForm(null);
      await load();
    } catch (saveError: any) {
      toast.error(errorMessage(saveError, "Could not save this invoice."));
    } finally {
      setIsSaving(false);
    }
  };

  const submitIssue = async (invoice: any) => {
    try {
      await issueClientInvoice(invoice.id);
      toast.success("Invoice issued.");
      setDetail(null);
      await load();
    } catch (issueError: any) {
      toast.error(errorMessage(issueError, "Could not issue this invoice."));
    }
  };

  const submitPayment = async () => {
    if (!payFor) return;
    const amount = Number(payForm.amount);
    if (!(amount > 0)) {
      toast.error("Enter a payment amount.");
      return;
    }
    setIsSaving(true);
    try {
      await recordClientInvoicePayment(payFor.id, {
        amount,
        paidOn: toIsoDate(payForm.paidOn),
        method: payForm.method,
        reference: payForm.reference,
        note: payForm.note,
      });
      toast.success("Payment recorded and posted to the income ledger.");
      setPayFor(null);
      setDetail(null);
      await load();
    } catch (paymentError: any) {
      toast.error(errorMessage(paymentError, "Could not record this payment."));
    } finally {
      setIsSaving(false);
    }
  };

  const submitVoid = async () => {
    if (!voidTarget) return;
    if (voidReason.trim().length < 3) {
      toast.error("Give a reason so the reversal is auditable.");
      return;
    }
    setIsSaving(true);
    try {
      await voidClientInvoicePayment(voidTarget.invoiceId, voidTarget.paymentId, voidReason.trim());
      toast.success("Payment voided and revenue reversed.");
      setVoidTarget(null);
      setVoidReason("");
      setDetail(null);
      await load();
    } catch (voidError: any) {
      toast.error(errorMessage(voidError, "Could not void this payment."));
    } finally {
      setIsSaving(false);
    }
  };

  const submitCancel = async () => {
    if (!cancelFor) return;
    if (cancelReason.trim().length < 3) {
      toast.error("Give a reason for cancelling the invoice.");
      return;
    }
    setIsSaving(true);
    try {
      await cancelClientInvoice(cancelFor.id, cancelReason.trim());
      toast.success("Invoice cancelled. The record stays for audit.");
      setCancelFor(null);
      setCancelReason("");
      setDetail(null);
      await load();
    } catch (cancelError: any) {
      toast.error(errorMessage(cancelError, "Could not cancel this invoice."));
    } finally {
      setIsSaving(false);
    }
  };

  const statCards = [
    {
      key: "outstanding",
      label: "Outstanding",
      value: money(Number(summary.outstanding || 0)),
      sub: `${summary.overdueCount ?? 0} overdue`,
      icon: Wallet,
      accent: "border-l-amber-500",
      iconClass: "bg-amber-50 text-amber-600",
    },
    {
      key: "overdue",
      label: "Overdue",
      value: money(Number(summary.overdueAmount || 0)),
      sub: "Past the due date",
      icon: AlertTriangle,
      accent: "border-l-rose-500",
      iconClass: "bg-rose-50 text-rose-600",
    },
    {
      key: "collected",
      label: "Collected",
      value: money(Number(summary.collected || 0)),
      sub: "Posted to income ledger",
      icon: CheckCircle2,
      accent: "border-l-emerald-500",
      iconClass: "bg-emerald-50 text-emerald-600",
    },
    {
      key: "drafts",
      label: "Drafts",
      value: String(summary.draftCount ?? 0),
      sub: "Not issued to the customer yet",
      icon: Clock,
      accent: "border-l-blue-500",
      iconClass: "bg-blue-50 text-blue-600",
    },
  ];

  if (isLoading && !invoices.length) {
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
                Client Invoices
              </h2>
              <p className="text-xs font-pmedium text-slate-500 mt-1">
                Core Module | Numbered receivables with tax, ageing and a collections ledger that posts to the books
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <div className="flex items-center gap-2 bg-white border border-slate-200 px-4 py-2.5 rounded-xl shadow-sm">
                <Receipt size={18} className="text-[#2563EB]" />
                <select
                  value={period}
                  onChange={(event) => setPeriod(event.target.value)}
                  className="bg-transparent font-pmedium text-[#0F172A] outline-none cursor-pointer border-none text-xs"
                >
                  <option value="All">All months</option>
                  {periodOptions.map((key) => (
                    <option key={key} value={key}>
                      {periodLabel(key)}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => {
                  const columns: ExportColumn[] = [
                    { header: "Invoice", key: "invoiceNumber", width: 1.2 },
                    { header: "Customer", key: "customerName", width: 1.6 },
                    { header: "Status", key: "displayStatus", width: 1 },
                    { header: "Issue date", key: "issueDateLabel", width: 1 },
                    { header: "Due date", key: "dueDateLabel", width: 1 },
                    { header: "Total", key: "total", width: 1 },
                    { header: "Collected", key: "paidAmount", width: 1 },
                    { header: "Balance", key: "balance", width: 1 },
                    { header: "Ageing", key: "ageingBucket", width: 1 },
                  ];
                  if (!invoices.length) {
                    toast.error("Nothing to export yet.");
                    return;
                  }
                  exportRowsAsCsv(
                    `client-invoices-${new Date().toISOString().slice(0, 10)}`,
                    columns,
                    invoices as unknown as Record<string, any>[],
                  );
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-slate-600 shadow-sm transition hover:border-blue-200 hover:text-blue-700"
              >
                <Download size={14} /> Export
              </button>
              <button
                type="button"
                onClick={() => void load()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-slate-600 shadow-sm transition hover:border-blue-200 hover:text-blue-700"
              >
                <RefreshCw size={14} /> Refresh
              </button>
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2.5 text-xs font-pmedium text-white shadow-sm transition-all hover:bg-primary/95"
              >
                <Plus size={14} /> New invoice
              </button>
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

          {/* ── Stats ── */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 shrink-0">
            {statCards.map((card) => {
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

          {/* ── Ageing ── */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {[
              { key: "notDue", label: "Not due" },
              { key: "days30", label: "1–30 days" },
              { key: "days60", label: "31–60 days" },
              { key: "days90", label: "61–90 days" },
              { key: "days90Plus", label: "90+ days" },
            ].map((bucket) => (
              <div key={bucket.key} className="rounded-xl border border-slate-100 bg-white px-3 py-2.5 shadow-sm">
                <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">{bucket.label}</p>
                <p className="mt-0.5 text-[12px] font-pmedium text-slate-900">
                  {money(Number(summary.ageing?.[bucket.key] || 0))}
                </p>
              </div>
            ))}
          </div>

          {/* ── Filters ── */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 shadow-sm sm:max-w-sm">
              <Search size={15} className="text-slate-400" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search invoice no., customer, GSTIN"
                className="w-full bg-transparent text-[12px] font-pmedium text-slate-900 outline-none placeholder:text-slate-400"
              />
            </div>
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[11px] font-pmedium text-slate-700 shadow-sm outline-none"
            >
              <option value="All">All statuses</option>
              <option value="Draft">Draft</option>
              <option value="Issued">Issued</option>
              <option value="Partially Paid">Partially paid</option>
              <option value="Paid">Paid</option>
              <option value="Overdue">Overdue</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>

          {/* ── Table ── */}
          <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1000px] border-collapse text-left">
                <thead className="bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Invoice</th>
                    <th className="px-3 py-3">Issued</th>
                    <th className="px-3 py-3">Due</th>
                    <th className="px-3 py-3 text-right">Total</th>
                    <th className="px-3 py-3 text-right">Paid</th>
                    <th className="px-3 py-3 text-right">Balance</th>
                    <th className="px-3 py-3">Ageing</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleInvoices.map((invoice) => (
                    <tr key={invoice.id} className="text-[11px] text-slate-600 hover:bg-slate-50/60">
                      <td className="px-5 py-3">
                        <p className="truncate font-pmedium text-slate-900">{invoice.customerName}</p>
                        <p className="truncate text-[9px] uppercase tracking-wider text-slate-400">
                          {invoice.invoiceNumber}
                          {invoice.customerGstin ? ` · ${invoice.customerGstin}` : ""}
                        </p>
                      </td>
                      <td className="px-3 py-3">{invoice.issueDateLabel || "—"}</td>
                      <td className="px-3 py-3">{invoice.dueDateLabel || "—"}</td>
                      <td className="px-3 py-3 text-right font-pmedium text-slate-900">{money(invoice.total)}</td>
                      <td className="px-3 py-3 text-right">{money(invoice.paidAmount)}</td>
                      <td className="px-3 py-3 text-right font-pmedium text-slate-900">{money(invoice.balance)}</td>
                      <td className="px-3 py-3">
                        <span className={invoice.isOverdue ? "font-pmedium text-rose-600" : "text-slate-500"}>
                          {invoice.ageingBucket || "—"}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <StatusPill invoice={invoice} />
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                const data: any = await getClientInvoice(invoice.id);
                                setDetail(data?.invoice || null);
                              } catch (detailError: any) {
                                toast.error(errorMessage(detailError, "Could not open this invoice."));
                              }
                            }}
                            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-blue-200 hover:text-blue-700"
                            title="View invoice"
                          >
                            <Eye size={13} />
                          </button>
                          {invoice.status === "Draft" || (invoice.status === "Issued" && invoice.paidAmount === 0) ? (
                            <button
                              type="button"
                              onClick={() => void openEdit(invoice)}
                              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-blue-200 hover:text-blue-700"
                              title="Edit before payment"
                            >
                              <Pencil size={13} />
                            </button>
                          ) : null}
                          {invoice.status === "Draft" ? (
                            <button
                              type="button"
                              onClick={() => void submitIssue(invoice)}
                              className="rounded-lg border border-blue-200 bg-blue-50 p-2 text-blue-700 transition hover:bg-blue-100"
                              title="Issue to customer"
                            >
                              <Send size={13} />
                            </button>
                          ) : null}
                          {invoice.status !== "Draft" && invoice.status !== "Cancelled" && invoice.balance > 0 ? (
                            <button
                              type="button"
                              onClick={() => {
                                setPayFor(invoice);
                                setPayForm({
                                  amount: String(invoice.balance ?? ""),
                                  paidOn: todayInput(),
                                  method: "Bank Transfer",
                                  reference: "",
                                  note: "",
                                });
                              }}
                              className="rounded-lg border border-emerald-200 bg-emerald-50 p-2 text-emerald-700 transition hover:bg-emerald-100"
                              title="Record collection"
                            >
                              <CheckCircle2 size={13} />
                            </button>
                          ) : null}
                          {invoice.status !== "Cancelled" && invoice.paidAmount === 0 ? (
                            <button
                              type="button"
                              onClick={() => setCancelFor(invoice)}
                              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-500 transition hover:border-rose-200 hover:text-rose-600"
                              title="Cancel invoice"
                            >
                              <Ban size={13} />
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!visibleInvoices.length ? (
                    <tr>
                      <td colSpan={9} className="px-5 py-10 text-center text-[11px] text-slate-400">
                        No client invoices yet. Raise one for a month of co-working, a fit-out charge or a damage recovery.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </PageFrame>

      {/* ── Create / edit ── */}
      {form ? (
        <Modal
          title={form.id ? "Edit invoice" : "New client invoice"}
          subtitle={form.id ? "Before any payment" : "Draft or issue immediately"}
          badge="Receivable"
          icon={<Receipt size={16} className="text-[#2563EB]" />}
          maxWidth="max-w-4xl"
          onClose={() => setForm(null)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setForm(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void submitForm()}
                disabled={isSaving}
                className="rounded-xl bg-[#2563EB] px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-white disabled:opacity-60"
              >
                {isSaving ? "Saving…" : form.id ? "Save changes" : form.issueNow ? "Create & issue" : "Save draft"}
              </button>
            </>
          }
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Customer name" required>
              <input
                value={form.customerName}
                onChange={(event) => setForm({ ...form, customerName: event.target.value })}
                className={inputClass}
                placeholder="Acme Pvt Ltd"
              />
            </Field>
            <Field label="Customer GSTIN">
              <input
                value={form.customerGstin}
                onChange={(event) => setForm({ ...form, customerGstin: event.target.value })}
                className={inputClass}
                placeholder="29ABCDE1234F1Z5"
              />
            </Field>
            <Field label="Invoice date" required>
              <input
                type="date"
                value={form.issueDate}
                onChange={(event) => setForm({ ...form, issueDate: event.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="Due date" required hint="Ageing is driven by this date.">
              <input
                type="date"
                value={form.dueDate}
                onChange={(event) => setForm({ ...form, dueDate: event.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="Billing month">
              <input
                type="month"
                value={form.periodKey}
                onChange={(event) => setForm({ ...form, periodKey: event.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="Place of supply">
              <input
                value={form.placeOfSupply}
                onChange={(event) => setForm({ ...form, placeOfSupply: event.target.value })}
                className={inputClass}
                placeholder="Karnataka"
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Billing address">
                <input
                  value={form.billingAddress}
                  onChange={(event) => setForm({ ...form, billingAddress: event.target.value })}
                  className={inputClass}
                />
              </Field>
            </div>
          </div>

          <div className="mt-5">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500">Line items</p>
              <button
                type="button"
                onClick={() => setForm({ ...form, lineItems: [...form.lineItems, { ...EMPTY_LINE }] })}
                className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[10px] font-pmedium uppercase tracking-wider text-blue-700"
              >
                <Plus size={12} /> Add line
              </button>
            </div>
            <div className="overflow-hidden rounded-xl border border-slate-100">
              <table className="w-full border-collapse text-left">
                <thead className="bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                  <tr>
                    <th className="px-3 py-2">Description</th>
                    <th className="px-2 py-2 w-24">HSN/SAC</th>
                    <th className="px-2 py-2 w-20">Qty</th>
                    <th className="px-2 py-2 w-28">Rate</th>
                    <th className="px-2 py-2 w-20">Tax %</th>
                    <th className="px-3 py-2 w-28 text-right">Line total</th>
                    <th className="px-2 py-2 w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(form.lineItems || []).map((item: LineItem, index: number) => {
                    const amount = (Number(item.quantity) || 0) * (Number(item.rate) || 0);
                    const lineTotal = amount + (amount * (Number(item.taxPercent) || 0)) / 100;
                    return (
                      <tr key={index} className="text-[11px]">
                        <td className="px-2 py-1.5">
                          <input
                            value={item.description}
                            onChange={(event) => updateLine(index, { description: event.target.value })}
                            className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-[11px] outline-none focus:border-[#2563EB]"
                            placeholder="Desk seats — Nov 2026"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            value={item.hsnSac}
                            onChange={(event) => updateLine(index, { hsnSac: event.target.value })}
                            className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-[11px] outline-none focus:border-[#2563EB]"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="number"
                            min="0"
                            value={item.quantity}
                            onChange={(event) => updateLine(index, { quantity: event.target.value })}
                            className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-[11px] outline-none focus:border-[#2563EB]"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="number"
                            min="0"
                            value={item.rate}
                            onChange={(event) => updateLine(index, { rate: event.target.value })}
                            className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-[11px] outline-none focus:border-[#2563EB]"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={item.taxPercent}
                            onChange={(event) => updateLine(index, { taxPercent: event.target.value })}
                            className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-[11px] outline-none focus:border-[#2563EB]"
                          />
                        </td>
                        <td className="px-3 py-1.5 text-right font-pmedium text-slate-900">{money(lineTotal)}</td>
                        <td className="px-2 py-1.5 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setForm({
                                ...form,
                                lineItems: form.lineItems.filter((_: LineItem, itemIndex: number) => itemIndex !== index),
                              })
                            }
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 transition hover:border-rose-200 hover:text-rose-600"
                            title="Remove line"
                          >
                            <Trash2 size={12} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mt-3 flex flex-col items-end gap-1 text-[11px]">
              <div className="flex w-56 justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{money(formTotals.subtotal)}</span>
              </div>
              <div className="flex w-56 justify-between text-slate-600">
                <span>Tax</span>
                <span>{money(formTotals.taxTotal)}</span>
              </div>
              <div className="flex w-56 justify-between border-t border-slate-200 pt-1 font-pmedium text-slate-900">
                <span>Total</span>
                <span>{money(formTotals.total)}</span>
              </div>
            </div>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label="Notes">
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(event) => setForm({ ...form, notes: event.target.value })}
                  className={inputClass}
                  placeholder="Payment terms, PO reference…"
                />
              </Field>
            </div>
            {!form.id ? (
              <label className="flex items-center gap-2 text-[11px] font-pmedium text-slate-600">
                <input
                  type="checkbox"
                  checked={Boolean(form.issueNow)}
                  onChange={(event) => setForm({ ...form, issueNow: event.target.checked })}
                  className="h-3.5 w-3.5 rounded border-slate-300"
                />
                Issue immediately (otherwise saved as draft)
              </label>
            ) : null}
          </div>
        </Modal>
      ) : null}

      {/* ── Detail ── */}
      {detail ? (
        <Modal
          title={`${detail.invoiceNumber} — ${detail.customerName}`}
          subtitle={`${detail.displayStatus} · ${money(detail.balance)} outstanding`}
          badge="Invoice"
          icon={<Receipt size={16} className="text-[#2563EB]" />}
          onClose={() => setDetail(null)}
          footer={
            <>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await downloadClientInvoicePdf(detail.id, `${detail.invoiceNumber || "invoice"}.pdf`);
                  } catch (pdfError: any) {
                    toast.error(errorMessage(pdfError, "Could not generate the invoice PDF."));
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-slate-600 hover:border-blue-200 hover:text-blue-700"
              >
                <Download size={13} /> Invoice PDF
              </button>
              {detail.status === "Draft" ? (
                <button
                  type="button"
                  onClick={() => void submitIssue(detail)}
                  className="rounded-xl bg-[#2563EB] px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-white"
                >
                  Issue invoice
                </button>
              ) : null}
              {detail.status !== "Draft" && detail.status !== "Cancelled" && detail.balance > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setPayFor(detail);
                    setPayForm({
                      amount: String(detail.balance ?? ""),
                      paidOn: todayInput(),
                      method: "Bank Transfer",
                      reference: "",
                      note: "",
                    });
                  }}
                  className="rounded-xl bg-emerald-600 px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-white"
                >
                  Record collection
                </button>
              ) : null}
            </>
          }
        >
          <div className="grid gap-3 sm:grid-cols-4">
            {[
              { label: "Issue date", value: detail.issueDateLabel || "—" },
              { label: "Due date", value: detail.dueDateLabel || "—" },
              { label: "Total", value: money(detail.total) },
              { label: "Balance", value: money(detail.balance) },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2">
                <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">{item.label}</p>
                <p className="mt-0.5 text-[12px] font-pmedium text-slate-900">{item.value}</p>
              </div>
            ))}
          </div>

          <div className="mt-4 overflow-hidden rounded-xl border border-slate-100">
            <table className="w-full border-collapse text-left">
              <thead className="bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Description</th>
                  <th className="px-2 py-2.5 text-right">Qty</th>
                  <th className="px-2 py-2.5 text-right">Rate</th>
                  <th className="px-2 py-2.5 text-right">Tax %</th>
                  <th className="px-4 py-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(detail.lineItems || []).map((item: any, index: number) => (
                  <tr key={index} className="text-[11px] text-slate-600">
                    <td className="px-4 py-2.5">
                      <p className="font-pmedium text-slate-900">{item.description}</p>
                      {item.hsnSac ? (
                        <p className="text-[9px] uppercase tracking-wider text-slate-400">HSN {item.hsnSac}</p>
                      ) : null}
                    </td>
                    <td className="px-2 py-2.5 text-right">{item.quantity}</td>
                    <td className="px-2 py-2.5 text-right">{money(item.rate)}</td>
                    <td className="px-2 py-2.5 text-right">{item.taxPercent}</td>
                    <td className="px-4 py-2.5 text-right font-pmedium text-slate-900">{money(item.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4">
            <p className="mb-2 text-[10px] font-pmedium uppercase tracking-widest text-slate-500">Collections</p>
            <div className="overflow-hidden rounded-xl border border-slate-100">
              <table className="w-full border-collapse text-left">
                <thead className="bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-2 py-2.5">Method / ref</th>
                    <th className="px-2 py-2.5 text-right">Amount</th>
                    <th className="px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(detail.payments || []).map((payment: any) => (
                    <tr key={payment.id} className="text-[11px] text-slate-600">
                      <td className="px-4 py-2.5">{payment.paidOnLabel || "—"}</td>
                      <td className="px-2 py-2.5">
                        <p>{payment.method || "—"}</p>
                        <p className="text-[9px] uppercase tracking-wider text-slate-400">
                          {payment.reference || payment.recordedByName || ""}
                        </p>
                      </td>
                      <td
                        className={`px-2 py-2.5 text-right font-pmedium ${
                          payment.voided ? "text-slate-400 line-through" : "text-slate-900"
                        }`}
                      >
                        {money(payment.amount)}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {payment.voided ? (
                          <span className="text-[9px] uppercase tracking-wider text-slate-400">Voided</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setVoidTarget({ invoiceId: detail.id, paymentId: payment.id });
                              setVoidReason("");
                            }}
                            className="rounded-lg border border-slate-200 px-2 py-1 text-[9px] font-pmedium uppercase tracking-wider text-slate-600 transition hover:border-rose-200 hover:text-rose-600"
                          >
                            Void
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {!(detail.payments || []).length ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-6 text-center text-[11px] text-slate-400">
                        No collections recorded yet.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </div>
        </Modal>
      ) : null}

      {/* ── Payment ── */}
      {payFor ? (
        <Modal
          title="Record collection"
          subtitle={`${payFor.invoiceNumber} · balance ${money(payFor.balance)}`}
          badge="Receivable"
          icon={<Wallet size={16} className="text-emerald-600" />}
          maxWidth="max-w-xl"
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
                {isSaving ? "Saving…" : "Record payment"}
              </button>
            </>
          }
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Amount" required hint="Full or partial; the balance updates automatically.">
              <input
                type="number"
                min="0"
                value={payForm.amount}
                onChange={(event) => setPayForm({ ...payForm, amount: event.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="Received on" required>
              <input
                type="date"
                value={payForm.paidOn}
                onChange={(event) => setPayForm({ ...payForm, paidOn: event.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="Method">
              <input
                value={payForm.method}
                onChange={(event) => setPayForm({ ...payForm, method: event.target.value })}
                className={inputClass}
                placeholder="Bank Transfer / UPI / Cheque"
              />
            </Field>
            <Field label="Reference" hint="UTR / cheque no. — proof for the auditor.">
              <input
                value={payForm.reference}
                onChange={(event) => setPayForm({ ...payForm, reference: event.target.value })}
                className={inputClass}
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Note">
                <input
                  value={payForm.note}
                  onChange={(event) => setPayForm({ ...payForm, note: event.target.value })}
                  className={inputClass}
                />
              </Field>
            </div>
          </div>
        </Modal>
      ) : null}

      {/* ── Void payment ── */}
      {voidTarget ? (
        <Modal
          title="Void collection"
          subtitle="Revenue is reversed, the payment stays on record"
          badge="Correction"
          icon={<Ban size={16} className="text-rose-600" />}
          maxWidth="max-w-xl"
          onClose={() => setVoidTarget(null)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setVoidTarget(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-slate-600"
              >
                Keep payment
              </button>
              <button
                type="button"
                onClick={() => void submitVoid()}
                disabled={isSaving}
                className="rounded-xl bg-rose-600 px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-white disabled:opacity-60"
              >
                {isSaving ? "Voiding…" : "Void payment"}
              </button>
            </>
          }
        >
          <Field label="Reason" required hint="Minimum 3 characters. Recorded against the reversal.">
            <textarea
              rows={3}
              value={voidReason}
              onChange={(event) => setVoidReason(event.target.value)}
              className={inputClass}
              placeholder="e.g. Cheque bounced, reissued against the correct invoice"
            />
          </Field>
        </Modal>
      ) : null}

      {/* ── Cancel invoice ── */}
      {cancelFor ? (
        <Modal
          title="Cancel invoice"
          subtitle="Kept in history, excluded from receivables"
          badge="Receivable"
          icon={<Ban size={16} className="text-rose-600" />}
          maxWidth="max-w-xl"
          onClose={() => setCancelFor(null)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setCancelFor(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-slate-600"
              >
                Keep invoice
              </button>
              <button
                type="button"
                onClick={() => void submitCancel()}
                disabled={isSaving}
                className="rounded-xl bg-rose-600 px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-white disabled:opacity-60"
              >
                {isSaving ? "Cancelling…" : "Cancel invoice"}
              </button>
            </>
          }
        >
          <Field label="Reason" required hint="Only an invoice with no collection can be cancelled.">
            <textarea
              rows={3}
              value={cancelReason}
              onChange={(event) => setCancelReason(event.target.value)}
              className={inputClass}
              placeholder="e.g. Raised against the wrong customer"
            />
          </Field>
        </Modal>
      ) : null}
    </div>
  );
}
