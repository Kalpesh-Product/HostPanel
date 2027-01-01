import FinanceWorkingPageScope, { type FinanceWorkingPageProps } from "./FinanceWorkingPageScope";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  Ban,
  Building2,
  FileText,
  Pencil,
  RefreshCw,
  Users,
  Wallet,
  X,
} from "lucide-react";
import PageFrame from "@/components/Pages/PageFrame";
import DataTable from "@/components/page/DataTable";
import MetricCardGrid from "@/components/page/MetricCardGrid";
import ModuleHeader from "@/components/page/ModuleHeader";
import ReportExportButton from "@/components/ReportExportButton";
import { financeShare } from "./FinanceModuleDashboardShared";
import { TablePageSkeleton } from "@/components/ui/Skeleton";
import { exportRowsAsCsv, type ExportColumn } from "@/utils/exportTable";
import useWorkspacePreferences from "@/hooks/useWorkspacePreferences";
import { formatWorkspaceCurrency } from "@/lib/workspaceLocalization";
import {
  archiveFinanceVendor,
  getFinanceVendorDetail,
  getFinanceVendorLedger,
  updateFinanceVendor,
} from "@/services/financeOps";
import FilterSelect from "@/components/page/FilterSelect";

/**
 * Vendors & Payables — the vendor MASTER (editable) plus a per-vendor ledger.
 *
 * Before this, a vendor could only be created in passing while raising an
 * expense, and never corrected: a wrong GSTIN or a duplicate name was permanent,
 * which is the first thing a vendor audit picks up. Two rules here:
 *  - The master is editable, the BILLS are not. Historic spend never changes
 *    because someone renamed a vendor.
 *  - Archive is soft. A vendor with history can disappear from pickers, never
 *    from the ledger.
 */

const VENDOR_TYPES = ["Company", "Individual", "Government"];

const errorMessage = (error: any, fallback: string) =>
  error?.response?.data?.message || error?.message || fallback;

const inputClass =
  "w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all";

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
      <div className={`bg-white rounded-[1.75rem] w-full ${maxWidth} shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]`}>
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

const EMPTY_VENDOR = {
  name: "",
  vendorType: "Company",
  contactPerson: "",
  phone: "",
  email: "",
  address: "",
  paymentTerms: "",
  category: "",
  gstin: "",
  panNumber: "",
  bankName: "",
  accountName: "",
  accountNumber: "",
  ifscCode: "",
  upiId: "",
  website: "",
  notes: "",
};

export default function VendorsPage() {
  return <FinanceWorkingPageScope>{(scope) => <VendorsPageContent {...scope} />}</FinanceWorkingPageScope>;
}

function VendorsPageContent({ workspaceId, unitSelector }: FinanceWorkingPageProps) {
  const preferences = useWorkspacePreferences();
  const money = (value: number) =>
    formatWorkspaceCurrency(Number(value || 0), preferences.currency, { maximumFractionDigits: 0 });

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [includeArchived, setIncludeArchived] = useState(false);

  const [vendors, setVendors] = useState<any[]>([]);
  const [unregistered, setUnregistered] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});

  const [editForm, setEditForm] = useState<any>(null);
  const [ledger, setLedger] = useState<any>(null);
  const [archiveTarget, setArchiveTarget] = useState<any>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const data: any = await getFinanceVendorLedger({
        includeArchived: includeArchived ? "true" : "false",
        ...(search.trim() ? { search: search.trim() } : {}),
      }, workspaceId);
      setVendors(Array.isArray(data?.vendors) ? data.vendors : []);
      setUnregistered(Array.isArray(data?.unregisteredVendors) ? data.unregisteredVendors : []);
      setSummary(data?.summary || {});
    } catch (loadError: any) {
      setError(errorMessage(loadError, "Could not load the vendor ledger."));
    } finally {
      setIsLoading(false);
    }
  }, [includeArchived, search, workspaceId]);

  useEffect(() => {
    void load();
  }, [load]);


  const submitEdit = async () => {
    if (!editForm) return;
    if (!String(editForm.name || "").trim()) {
      toast.error("Vendor name cannot be empty.");
      return;
    }
    setIsSaving(true);
    try {
      await updateFinanceVendor(editForm.id, {
        name: editForm.name,
        vendorType: editForm.vendorType,
        contactPerson: editForm.contactPerson,
        phone: editForm.phone,
        email: editForm.email,
        address: editForm.address,
        paymentTerms: editForm.paymentTerms,
        category: editForm.category,
        gstin: editForm.gstin,
        panNumber: editForm.panNumber,
        bankName: editForm.bankName,
        accountName: editForm.accountName,
        accountNumber: editForm.accountNumber,
        ifscCode: editForm.ifscCode,
        upiId: editForm.upiId,
        website: editForm.website,
        notes: editForm.notes,
      }, workspaceId);
      toast.success("Vendor master updated. Past bills are unchanged.");
      setEditForm(null);
      await load();
    } catch (saveError: any) {
      toast.error(errorMessage(saveError, "Could not save this vendor."));
    } finally {
      setIsSaving(false);
    }
  };

  const openLedger = async (vendor: any) => {
    try {
      const data: any = await getFinanceVendorDetail(vendor.id, workspaceId);
      setLedger(data);
    } catch (ledgerError: any) {
      toast.error(errorMessage(ledgerError, "Could not open this vendor ledger."));
    }
  };

  const confirmArchive = async () => {
    if (!archiveTarget) return;
    setIsSaving(true);
    try {
      await archiveFinanceVendor(archiveTarget.id, archiveTarget.isActive, workspaceId);
      toast.success(archiveTarget.isActive ? "Vendor archived." : "Vendor reactivated.");
      setArchiveTarget(null);
      await load();
    } catch (archiveError: any) {
      toast.error(errorMessage(archiveError, "Could not update this vendor."));
    } finally {
      setIsSaving(false);
    }
  };

  const handleExport = () => {
    if (!vendors.length) {
      toast.error("Nothing to export yet.");
      return;
    }
    const columns: ExportColumn[] = [
      { header: "Vendor", key: "name", width: 1.4 },
      { header: "Type", key: "vendorType", width: 1 },
      { header: "Contact", key: "contactPerson", width: 1.2 },
      { header: "Phone", key: "phone", width: 1 },
      { header: "Email", key: "email", width: 1.2 },
      { header: "GSTIN", key: "gstin", width: 1 },
      { header: "Billed", key: "billed", width: 1 },
      { header: "Paid", key: "paid", width: 1 },
      { header: "Outstanding", key: "outstanding", width: 1 },
      { header: "Last bill", key: "lastBillDateLabel", width: 1 },
      { header: "Status", key: "status", width: 1 },
    ];
    exportRowsAsCsv(
      `vendors-${new Date().toISOString().slice(0, 10)}`,
      columns,
      vendors.map((vendor: any) => ({
        name: vendor.name,
        vendorType: vendor.vendorType || "Company",
        contactPerson: vendor.contactPerson || "",
        phone: vendor.phone || "",
        email: vendor.email || "",
        gstin: vendor.gstin || "",
        billed: vendor.billed,
        paid: vendor.paid,
        outstanding: vendor.outstanding,
        lastBillDateLabel: vendor.lastBillDateLabel || "",
        status: vendor.isActive ? "Active" : "Archived",
      })),
    );
  };

  if (isLoading && !vendors.length) {
    return <TablePageSkeleton rows={6} columns={6} />;
  }

  return (
    <div className="p-2 lg:p-2.5 min-h-full text-[#0F172A] font-sans text-[12px]">
      <PageFrame>
        <div className="flex flex-col gap-4">
          <ModuleHeader
            tourId="finance-vendors-page-header"
            icon={Users}
            title="Vendors & Payables"
            subtitle="Core Module | Vendor master with tax and bank details, and a per-vendor bill ledger"
            actions={
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                {unitSelector}
                <ReportExportButton data-tour="finance-export" onClick={handleExport} />
              </div>
            }
          />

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
          <MetricCardGrid
            tourId="finance-vendors-page-stats"
            columns={4}
            cards={[
              {
                label: "Vendors",
                value: String(summary.active ?? 0),
                note: `${summary.total ?? 0} in master`,
                badge: `${financeShare(Number(summary.active || 0), Number(summary.total || 0))}% active`,
                icon: Users,
                tone: "blue",
                progress: financeShare(
                  Number(summary.active || 0),
                  Number(summary.total || 0),
                ),
              },
              {
                label: "Total Billed",
                value: money(Number(summary.totalBilled || 0)),
                note: "All recorded vendor bills",
                badge: "Billed",
                icon: FileText,
                tone: "slate",
                progress: financeShare(
                  Number(summary.totalBilled || 0) - Number(summary.totalOutstanding || 0),
                  Number(summary.totalBilled || 0),
                ),
              },
              {
                label: "Outstanding",
                value: money(Number(summary.totalOutstanding || 0)),
                note: `${summary.vendorsWithDues ?? 0} vendors with dues`,
                badge: Number(summary.totalOutstanding || 0) ? "Due" : "Clear",
                icon: Wallet,
                tone: "amber",
                progress: financeShare(
                  Number(summary.totalOutstanding || 0),
                  Number(summary.totalBilled || 0),
                ),
              },
              {
                label: "Not in Master",
                value: String(summary.unregisteredCount ?? 0),
                note: "Bill payees without a vendor record",
                badge: Number(summary.unregisteredCount || 0) ? "Unlinked" : "None",
                icon: AlertTriangle,
                tone: "rose",
                progress: Number(summary.unregisteredCount || 0) ? 100 : 0,
              },
            ]}
          />

          {/* ── Vendor table ── */}
          <DataTable
            tableTourId="finance-vendors-page-master"
            searchTourId="finance-vendors-page-search"
            rows={vendors}
            rowKey={(vendor) => String(vendor.id)}
            pageSize={15}
            emptyText="No vendors in the master yet. A vendor is created when the first bill is entered in Expenses & Budget."
            emptyAction={{ label: "Open Expenses & Budget", to: "/department-accesses/finance-department/expenses-budget" }}
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search name, category, GSTIN, contact"
            toolbarTourId="finance-vendors-page-filters"
            filters={
              <FilterSelect
                aria-label="Filter by vendor archive status"
                value={includeArchived ? "all" : "active"}
                onChange={(event) => setIncludeArchived(event.target.value === "all")}
              >
                <option value="active">Active vendors</option>
                <option value="all">Include archived</option>
              </FilterSelect>
            }
            columns={[
              {
                key: "vendor",
                header: "Vendor",
                render: (vendor) => (
                  <div>
                    <p className="truncate font-pmedium text-slate-900">{vendor.name}</p>
                    <p className="truncate text-[9px] uppercase tracking-wider text-slate-400">
                      {vendor.gstin ? `GSTIN ${vendor.gstin}` : "No GSTIN"}
                      {vendor.isActive ? "" : " · Archived"}
                    </p>
                  </div>
                ),
              },
              {
                key: "type",
                header: "Type",
                render: (vendor) => vendor.vendorType || "Company",
              },
              {
                key: "contact",
                header: "Contact",
                render: (vendor) => (
                  <div>
                    <p className="truncate">{vendor.contactPerson || "—"}</p>
                    <p className="truncate text-[9px] text-slate-400">
                      {vendor.phone || vendor.email || ""}
                    </p>
                  </div>
                ),
              },
              {
                key: "billed",
                header: "Billed",
                className: "text-right font-pmedium text-slate-900",
                render: (vendor) => money(vendor.billed),
              },
              {
                key: "paid",
                header: "Paid",
                className: "text-right",
                render: (vendor) => money(vendor.paid),
              },
              {
                key: "outstanding",
                header: "Outstanding",
                className: "text-right font-pmedium text-amber-700",
                render: (vendor) => money(vendor.outstanding),
              },
              {
                key: "lastBill",
                header: "Last bill",
                render: (vendor) => vendor.lastBillDateLabel || "—",
              },
            ]}
            actions={(vendor) => (
              <>
                <button
                  type="button"
                  onClick={() => void openLedger(vendor)}
                  className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-blue-200 hover:text-blue-700"
                  title="View bill ledger"
                >
                  <FileText size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => setEditForm({ ...EMPTY_VENDOR, ...vendor })}
                  className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-blue-200 hover:text-blue-700"
                  title="Edit vendor master"
                >
                  <Pencil size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => setArchiveTarget(vendor)}
                  className="rounded-lg border border-slate-200 bg-white p-2 text-slate-500 transition hover:border-rose-200 hover:text-rose-600"
                  title={vendor.isActive ? "Archive vendor" : "Reactivate vendor"}
                >
                  <Ban size={13} />
                </button>
              </>
            )}
          />

          {/* ── Unregistered payees ── */}
          {unregistered.length ? (
            <div className="overflow-hidden rounded-2xl border border-amber-200 bg-amber-50/40 shadow-sm">
              <div className="border-b border-amber-200 px-5 py-3">
                <p className="text-[10px] font-pmedium uppercase tracking-widest text-amber-700">
                  Bill payees missing from the master
                </p>
                <p className="mt-0.5 text-[10px] text-amber-700/80">
                  These names were used on bills but never registered, so no GSTIN, bank or TDS detail exists for them.
                </p>
              </div>
              <DataTable
                tableTourId="finance-vendors-page-unregistered"
                compact
                paginate={false}
                rows={unregistered}
                rowKey={(entry) => String(entry.name)}
                emptyText="No unregistered payees."
                columns={[
                  {
                    key: "name",
                    header: "Name used on bills",
                    className: "font-pmedium",
                    render: (entry) => entry.name,
                  },
                  {
                    key: "bills",
                    header: "Bills",
                    className: "text-right",
                    render: (entry) => entry.billCount,
                  },
                  {
                    key: "billed",
                    header: "Billed",
                    className: "text-right font-pmedium",
                    render: (entry) => money(entry.billed),
                  },
                ]}
              />
            </div>
          ) : null}
        </div>
      </PageFrame>

      {/* ── Edit modal ── */}
      {editForm ? (
        <Modal
          title="Edit vendor master"
          subtitle="Tax · bank · contact"
          badge="Master data"
          icon={<Building2 size={16} className="text-[#2563EB]" />}
          maxWidth="max-w-3xl"
          onClose={() => setEditForm(null)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setEditForm(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void submitEdit()}
                disabled={isSaving}
                className="rounded-xl bg-[#2563EB] px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-white disabled:opacity-60"
              >
                {isSaving ? "Saving…" : "Save vendor"}
              </button>
            </>
          }
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Vendor name" required>
              <input
                value={editForm.name}
                onChange={(event) => setEditForm({ ...editForm, name: event.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="Vendor type" required hint="Individual and Government vendors follow different TDS sections.">
              <select
                value={editForm.vendorType || "Company"}
                onChange={(event) => setEditForm({ ...editForm, vendorType: event.target.value })}
                className={inputClass}
              >
                {VENDOR_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Contact person">
              <input
                value={editForm.contactPerson}
                onChange={(event) => setEditForm({ ...editForm, contactPerson: event.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="Phone">
              <input
                value={editForm.phone}
                onChange={(event) => setEditForm({ ...editForm, phone: event.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="Email">
              <input
                value={editForm.email}
                onChange={(event) => setEditForm({ ...editForm, email: event.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="Category">
              <input
                value={editForm.category}
                onChange={(event) => setEditForm({ ...editForm, category: event.target.value })}
                className={inputClass}
                placeholder="Housekeeping, IT, Repairs…"
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Address">
                <input
                  value={editForm.address}
                  onChange={(event) => setEditForm({ ...editForm, address: event.target.value })}
                  className={inputClass}
                />
              </Field>
            </div>
            <Field label="GSTIN">
              <input
                value={editForm.gstin}
                onChange={(event) => setEditForm({ ...editForm, gstin: event.target.value })}
                className={inputClass}
                placeholder="29ABCDE1234F1Z5"
              />
            </Field>
            <Field label="PAN">
              <input
                value={editForm.panNumber}
                onChange={(event) => setEditForm({ ...editForm, panNumber: event.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="Payment terms" hint="Used when a bill's due date is set.">
              <input
                value={editForm.paymentTerms}
                onChange={(event) => setEditForm({ ...editForm, paymentTerms: event.target.value })}
                className={inputClass}
                placeholder="Net 30"
              />
            </Field>
            <Field label="Bank name">
              <input
                value={editForm.bankName}
                onChange={(event) => setEditForm({ ...editForm, bankName: event.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="Account name">
              <input
                value={editForm.accountName}
                onChange={(event) => setEditForm({ ...editForm, accountName: event.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="Account number">
              <input
                value={editForm.accountNumber}
                onChange={(event) => setEditForm({ ...editForm, accountNumber: event.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="IFSC">
              <input
                value={editForm.ifscCode}
                onChange={(event) => setEditForm({ ...editForm, ifscCode: event.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="UPI ID">
              <input
                value={editForm.upiId}
                onChange={(event) => setEditForm({ ...editForm, upiId: event.target.value })}
                className={inputClass}
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Notes">
                <textarea
                  rows={3}
                  value={editForm.notes}
                  onChange={(event) => setEditForm({ ...editForm, notes: event.target.value })}
                  className={inputClass}
                />
              </Field>
            </div>
          </div>
        </Modal>
      ) : null}

      {/* ── Ledger modal ── */}
      {ledger ? (
        <Modal
          title={`${ledger?.vendor?.name || "Vendor"} ledger`}
          subtitle={`${ledger?.summary?.billCount ?? 0} bills · ${money(Number(ledger?.summary?.outstanding || 0))} outstanding`}
          badge="Vendor ledger"
          icon={<FileText size={16} className="text-[#2563EB]" />}
          onClose={() => setLedger(null)}
        >
          <div className="overflow-hidden rounded-xl border border-slate-100">
            <DataTable
              tableTourId="finance-vendors-page-ledger"
              compact
              paginate={false}
              rows={ledger?.bills || []}
              rowKey={(bill: any) => String(bill.id)}
              emptyText="No bills recorded against this vendor yet."
              columns={[
                {
                  key: "bill",
                  header: "Bill",
                  render: (bill: any) => (
                    <div>
                      <p className="truncate font-pmedium text-slate-900">{bill.title}</p>
                      <p className="truncate text-[9px] uppercase tracking-wider text-slate-400">
                        {bill.tag || bill.id}
                      </p>
                    </div>
                  ),
                },
                {
                  key: "month",
                  header: "Month",
                  render: (bill: any) => bill.monthLabel || bill.monthKey || "—",
                },
                {
                  key: "due",
                  header: "Due",
                  render: (bill: any) =>
                    bill.dueDate
                      ? new Date(bill.dueDate).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                        })
                      : "—",
                },
                {
                  key: "amount",
                  header: "Amount",
                  className: "text-right font-pmedium text-slate-900",
                  render: (bill: any) => money(bill.amount),
                },
                {
                  key: "status",
                  header: "Status",
                  render: (bill: any) => (
                    <span
                      className={`rounded-full px-2.5 py-1 text-[9px] font-pmedium uppercase tracking-wider ${
                        bill.paid
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-amber-100 text-amber-700"
                      }`}
                    >
                      {bill.status}
                    </span>
                  ),
                },
              ]}
            />
          </div>
        </Modal>
      ) : null}

      {/* ── Archive confirm ── */}
      {archiveTarget ? (
        <Modal
          title={archiveTarget.isActive ? "Archive vendor" : "Reactivate vendor"}
          subtitle="Historic bills are always kept"
          badge="Master data"
          icon={<Ban size={16} className="text-rose-600" />}
          maxWidth="max-w-lg"
          onClose={() => setArchiveTarget(null)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setArchiveTarget(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-slate-600"
              >
                Keep as is
              </button>
              <button
                type="button"
                onClick={() => void confirmArchive()}
                disabled={isSaving}
                className="rounded-xl bg-rose-600 px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-white disabled:opacity-60"
              >
                {isSaving ? "Saving…" : archiveTarget.isActive ? "Archive vendor" : "Reactivate"}
              </button>
            </>
          }
        >
          <p className="text-[12px] text-slate-600">
            {archiveTarget.isActive
              ? `${archiveTarget.name} will stop appearing in vendor pickers. Every bill already recorded stays readable and keeps its amount.`
              : `${archiveTarget.name} will be selectable again for new bills.`}
          </p>
        </Modal>
      ) : null}
    </div>
  );
}
