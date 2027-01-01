import { useState, useEffect, useMemo, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Building2, Plus, Eye, Pencil, RefreshCw, ShieldCheck, AlertTriangle,
  Users, Wallet, Receipt, CheckCircle2, Clock, CreditCard, UploadCloud,
} from "lucide-react";
import { toast } from "sonner";
import {
  getVirtualOffices,
  deleteVirtualOffice,
} from "../../../services/virtual-offices";
import useWorkspacePreferences from "../../../hooks/useWorkspacePreferences";
import { formatWorkspaceCurrency } from "../../../lib/workspaceLocalization";
import UnitScopeSelector from "../../../components/UnitScopeSelector";
import useUnitReadScope from "../../../hooks/useUnitReadScope";
import PageFrame from "../../../components/Pages/PageFrame";
import PageShell from "../../../components/page/PageShell";
import ModuleHeader from "../../../components/page/ModuleHeader";
import MetricCardGrid, {
  type MetricCard,
} from "../../../components/page/MetricCardGrid";
import DataTable from "../../../components/page/DataTable";
import { SalesTenantCompaniesSkeleton } from "../../../components/ui/SalesPageSkeletons";
import VirtualOfficeFormModal from "./VirtualOfficeFormModal";
import VirtualOfficeRenewModal from "./VirtualOfficeRenewModal";
import VirtualOfficePaymentModal from "./VirtualOfficePaymentModal";
import VirtualOfficeRentDetailsModal from "./VirtualOfficeRentDetailsModal";
import VirtualOfficeBulkUploadModal from "./VirtualOfficeBulkUploadModal";

const RENT_STATUS_OPTIONS = [
  { value: "Active", label: "Active", className: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  { value: "Overdue", label: "Overdue", className: "border-rose-200 bg-rose-50 text-rose-700" },
  { value: "Pending", label: "Pending", className: "border-amber-200 bg-amber-50 text-amber-700" },
  { value: "Cancelled", label: "Cancelled", className: "border-slate-200 bg-slate-100 text-slate-600" },
];

const RECORD_STATUS_OPTIONS = [
  { value: "Onboarding", label: "Onboarding", className: "border-sky-200 bg-sky-50 text-sky-700" },
  { value: "Onboarded", label: "Onboarded", className: "border-violet-200 bg-violet-50 text-violet-700" },
  { value: "Active", label: "Active", className: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  { value: "Expiring Soon", label: "Expiring Soon", className: "border-amber-200 bg-amber-50 text-amber-700" },
  { value: "Expired", label: "Expired", className: "border-rose-200 bg-rose-50 text-rose-700" },
  { value: "Cancelled", label: "Cancelled", className: "border-slate-200 bg-slate-100 text-slate-600" },
];

function formatDate(value) {
  if (!value) return "--";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "--";
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(d);
}

function getStatusMeta(value, list) {
  return list.find((item) => item.value === value) || { label: value || "--", className: "bg-slate-100 text-slate-600 border-slate-200" };
}

function getInitials(value) {
  return String(value || "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("") || "VO";
}

const RENEWABLE_STATUSES = new Set(["Expiring Soon", "Expired"]);

type VirtualOfficeRecord = Record<string, any>;

export default function VirtualOfficesPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [records, setRecords] = useState<VirtualOfficeRecord[]>([]);
  const [summary, setSummary] = useState({ total: 0, active: 0, overdue: 0, pending: 0 });
  const location = useLocation();
  const requestedTab = location.state?.tab;
  const [activeTab, setActiveTab] = useState(requestedTab === "collections" ? "collections" : "companies");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All Status");
  const [rentStatusFilter, setRentStatusFilter] = useState("All Rent Status");
  const [termEndFrom, setTermEndFrom] = useState("");
  const [collectionSearch, setCollectionSearch] = useState("");
  const [collectionStatusFilter, setCollectionStatusFilter] = useState("All Rent Status");
  const [viewingRecord, setViewingRecord] = useState<VirtualOfficeRecord | null>(null);
  const [payingRecord, setPayingRecord] = useState<VirtualOfficeRecord | null>(null);
  const [showPaymentPicker, setShowPaymentPicker] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState("create");
  const [editingRecord, setEditingRecord] = useState<VirtualOfficeRecord | null>(null);
  const [renewingRecord, setRenewingRecord] = useState<VirtualOfficeRecord | null>(null);
  const [bulkUploadType, setBulkUploadType] = useState<string | null>(null);

  const { unitScope, setUnitScope, isFounder, unitParams } = useUnitReadScope();
  const workspacePreferences = useWorkspacePreferences();
  const navigate = useNavigate();
  const currency = workspacePreferences.currency;
  const fmt = useCallback(
    (v) => formatWorkspaceCurrency(Math.round(Number(v || 0)), currency, { maximumFractionDigits: 0 }),
    [currency],
  );

  const openCreateModal = () => {
    setModalMode("create");
    setEditingRecord(null);
    setShowModal(true);
  };

  const openEditModal = (record) => {
    setModalMode("edit");
    setEditingRecord(record);
    setShowModal(true);
  };

  const handleModalSaved = () => {
    loadRecords();
  };

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearchQuery(searchQuery.trim()), 400);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const loadRecords = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await getVirtualOffices({
        page: 1,
        limit: 100,
        ...(unitParams.workspaceId ? { workspaceId: unitParams.workspaceId } : {}),
        ...(debouncedSearchQuery ? { search: debouncedSearchQuery } : {}),
        ...(statusFilter !== "All Status" ? { status: statusFilter } : {}),
        ...(rentStatusFilter !== "All Rent Status" ? { rentStatus: rentStatusFilter } : {}),
      });
      const payload = response?.data || {};
      setRecords(Array.isArray(payload.records) ? payload.records : []);
      if (payload.summary) setSummary(payload.summary);
    } catch (error) {
      toast.error((error as any)?.message || "Failed to load virtual office companies.");
    } finally {
      setIsLoading(false);
    }
  }, [debouncedSearchQuery, statusFilter, rentStatusFilter, unitScope, isFounder]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  const statusMeta = (value) => getStatusMeta(value, RECORD_STATUS_OPTIONS);
  const rentMeta = (value) => getStatusMeta(value, RENT_STATUS_OPTIONS);

  // Flatten every rent payment across the loaded records into a single
  // collection ledger, attaching the owning company for context.
  const paymentLedger = useMemo(() => {
    return records.flatMap((record) =>
      (Array.isArray(record.paymentRecords) ? record.paymentRecords : []).map((payment) => ({
        ...payment,
        companyId: record._id || record.recordId,
        companyName: record.clientName || record.brandName,
        companyCode: record.recordCode,
        companyInitials: record.initials || getInitials(record.clientName || record.brandName),
      })),
    );
  }, [records]);

  // Company-wise view for Rent Collections & Payments: one row per company,
  // expandable to show that company's month-wise payment history.
  const filteredCompanies = useMemo(() => {
    const q = collectionSearch.trim().toLowerCase();
    return records.filter((record) => {
      const companyName = record.clientName || record.brandName || "";
      const matchesSearch = !q ||
        companyName.toLowerCase().includes(q) ||
        String(record.recordCode || "").toLowerCase().includes(q);
      const matchesStatus = collectionStatusFilter === "All Rent Status" || record.rentStatus === collectionStatusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [records, collectionSearch, collectionStatusFilter]);

  const collectionSummary = useMemo(() => {
    const totalCollected = paymentLedger.reduce((sum, p) => sum + (p.status === "Paid" ? Number(p.amount || 0) : 0), 0);
    return {
      paidCount: paymentLedger.filter((p) => p.status === "Paid").length,
      pendingCount: paymentLedger.filter((p) => p.status === "Pending" || p.status === "Overdue").length,
      totalCollected,
    };
  }, [paymentLedger]);

  const handleDelete = async (record) => {
    if (!window.confirm(`Delete virtual office record for "${record.clientName}"? This cannot be undone.`)) return;
    try {
      await deleteVirtualOffice(record._id || record.recordId);
      toast.success("Virtual office record deleted.");
      await loadRecords();
    } catch (error) {
      toast.error((error as any)?.message || "Failed to delete record.");
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-full text-[#0F172A] font-sans text-[12px]">
        <PageFrame><SalesTenantCompaniesSkeleton /></PageFrame>
      </div>
    );
  }

  const selectClass =
    "h-10 cursor-pointer rounded-xl border border-slate-200 bg-white px-3 text-[11px] font-pmedium text-slate-600 outline-none transition focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20";
  const shareOf = (value: number, total: number) =>
    total ? Math.round((value / total) * 100) : 0;
  const paymentCount = collectionSummary.paidCount + collectionSummary.pendingCount;
  const companyCards: MetricCard[] = [
    {
      label: "Total Companies",
      value: summary.total,
      note: "Every virtual-office company on record",
      badge: `${summary.active} active`,
      progress: shareOf(summary.active, summary.total),
      icon: Building2,
      tone: "blue",
    },
    {
      label: "Active Rents",
      value: summary.active,
      note: "Companies on an active rent cycle",
      badge: "Running",
      progress: shareOf(summary.active, summary.total),
      icon: ShieldCheck,
      tone: "emerald",
    },
    {
      label: "Overdue Rents",
      value: summary.overdue,
      note: "Rent cycles past their due date",
      badge: summary.overdue ? "Action" : "Clear",
      progress: shareOf(summary.overdue, summary.total),
      icon: AlertTriangle,
      tone: "rose",
    },
    {
      label: "Pending Onboarding",
      value: summary.pending,
      note: "Companies yet to finish onboarding",
      badge: summary.pending ? "Waiting" : "Clear",
      progress: shareOf(summary.pending, summary.total),
      icon: Users,
      tone: "amber",
    },
  ];

  const collectionCards: MetricCard[] = [
    {
      label: "Collected",
      value: fmt(collectionSummary.totalCollected),
      note: `${collectionSummary.paidCount} rent records marked paid`,
      badge: "Collected",
      progress: shareOf(collectionSummary.paidCount, paymentCount),
      icon: CheckCircle2,
      tone: "emerald",
    },
    {
      label: "Paid Records",
      value: collectionSummary.paidCount,
      note: "Payments settled on record",
      badge: "Paid",
      progress: shareOf(collectionSummary.paidCount, paymentCount),
      icon: Receipt,
      tone: "blue",
    },
    {
      label: "Pending / Overdue",
      value: collectionSummary.pendingCount,
      note: "Payments still awaiting collection",
      badge: collectionSummary.pendingCount ? "To collect" : "Clear",
      progress: shareOf(collectionSummary.pendingCount, paymentCount),
      icon: Clock,
      tone: "amber",
    },
    {
      label: "Companies",
      value: records.length,
      note: "Companies in the collection ledger",
      badge: "Ledger",
      progress: 100,
      icon: Wallet,
      tone: "violet",
    },
  ];

  const dateFilteredRecords = termEndFrom
    ? records.filter(
        (record) =>
          !record.termEnd ||
          new Date(record.termEnd).getTime() >=
            new Date(`${termEndFrom}T00:00:00`).getTime(),
      )
    : records;

  return (
    <>
      <PageShell>
        <ModuleHeader
          tourId="vo-header"
          icon={Building2}
          title="Virtual Office Companies"
          subtitle="Onboard and manage companies using our virtual office services."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {isFounder ? (
                <div data-tour="sales-virtual-offices-page-unit-scope">
                  <UnitScopeSelector value={unitScope} onChange={setUnitScope} allowAllUnits={false} />
                </div>
              ) : null}
              <button
                type="button"
                data-tour="vo-bulk-upload"
                onClick={() =>
                  setBulkUploadType(
                    activeTab === "collections" ? "payments" : "companies",
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[10px] font-pmedium uppercase tracking-[0.06em] text-slate-600 shadow-sm transition hover:border-blue-200 hover:text-blue-700"
              >
                <UploadCloud size={15} className="text-blue-500" /> Bulk upload
              </button>
            </div>
          }
        />

        <div
          data-tour="vo-tabs"
          data-active-tab={activeTab}
          className="tab-strip flex flex-wrap gap-1.5 rounded-2xl border border-slate-100 bg-white p-1 shadow-sm"
        >
          <button
            type="button"
            onClick={() => setActiveTab("companies")}
            className={`flex-1 rounded-xl px-4 py-2 text-[10px] font-pmedium uppercase tracking-widest transition-all ${activeTab === "companies" ? "bg-[#2563EB] text-white shadow-sm" : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"}`}
          >
            Virtual office companies
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("collections")}
            className={`flex-1 rounded-xl px-4 py-2 text-[10px] font-pmedium uppercase tracking-widest transition-all ${activeTab === "collections" ? "bg-[#2563EB] text-white shadow-sm" : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"}`}
          >
            Rent collections &amp; payments
          </button>
        </div>

          <MetricCardGrid
            tourId="vo-summary"
            columns={4}
            cards={activeTab === "companies" ? companyCards : collectionCards}
          />

        {activeTab === "companies" ? (
          <DataTable
            tableTourId="vo-companies-table"
            searchTourId="vo-search"
            rows={dateFilteredRecords}
            rowKey={(record) =>
              record._id || record.recordId || record.clientName || ""
            }
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search company..."
            emptyText="No virtual office companies match the current filters."
            filters={
              <div
                data-tour="vo-status-filters"
                className="flex flex-wrap items-center gap-2"
              >
                <select
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                  aria-label="Filter by company status"
                  className={selectClass}
                >
                  {[
                    "All Status",
                    "Active",
                    "Onboarding",
                    "Expiring Soon",
                    "Expired",
                    "Cancelled",
                  ].map((status) => (
                    <option key={status} value={status}>
                      {status === "All Status" ? "All statuses" : status}
                    </option>
                  ))}
                </select>
                <select
                  data-tour="vo-rent-status-filter"
                  className={selectClass}
                  value={rentStatusFilter}
                  onChange={(event) => setRentStatusFilter(event.target.value)}
                  aria-label="Filter by rent status"
                >
                  {[
                    "All Rent Status",
                    ...RENT_STATUS_OPTIONS.map((option) => option.value),
                  ].map((value) => (
                    <option key={value} value={value}>
                      {value === "All Rent Status" ? "All rent statuses" : value}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  value={termEndFrom}
                  onChange={(event) => setTermEndFrom(event.target.value)}
                  aria-label="Show companies whose term ends on or after this date"
                  title="Term ends on or after"
                  className={selectClass}
                />
              </div>
            }
            toolbarActions={
              <button
                type="button"
                data-tour="vo-add-btn"
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#2563EB] px-4 py-2.5 text-[10px] font-pmedium text-white shadow-sm transition-all hover:bg-blue-700 active:scale-95"
              >
                <Plus size={13} strokeWidth={3} /> Onboard company
              </button>
            }
            columns={[
              {
                key: "company",
                header: "Company",
                render: (record) => (
                  <button
                    type="button"
                    onClick={() =>
                      navigate(
                        `/department-accesses/sales-department/virtual-offices/${record._id || record.recordId}`,
                      )
                    }
                    className="flex items-center gap-3 text-left"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-[11px] font-pmedium text-slate-700">
                      {record.initials ||
                        getInitials(record.clientName || record.brandName)}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-pmedium text-slate-900">
                        {record.clientName || record.brandName}
                      </span>
                      <span className="mt-0.5 block truncate text-[9px] font-pmedium uppercase tracking-widest text-blue-600">
                        {record.recordCode}
                      </span>
                    </span>
                  </button>
                ),
              },
              {
                key: "plan",
                header: "Plan",
                render: (record) => (
                  <div>
                    <p className="text-[12px] font-pmedium text-slate-800">
                      {record.serviceName || "Virtual Office"}
                    </p>
                    <p className="text-[10px] font-pmedium text-slate-400">
                      {record.totalDesks} desks · {record.totalMeetingCredits} credits
                    </p>
                  </div>
                ),
              },
              {
                key: "monthlyRent",
                header: "Monthly rent",
                render: (record) => fmt(record.monthlyRent),
              },
              {
                key: "advance",
                header: "Advance",
                render: (record) => fmt(record.advanceAmount),
              },
              {
                key: "termEnd",
                header: "Term end",
                render: (record) => formatDate(record.termEnd),
              },
              {
                key: "rentStatus",
                header: "Rent status",
                render: (record) => {
                  const rent = rentMeta(record.rentStatus);
                  return (
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[10px] font-pmedium uppercase tracking-widest ${rent.className}`}
                    >
                      {rent.label}
                    </span>
                  );
                },
              },
              {
                key: "status",
                header: "Status",
                render: (record) => {
                  const status = statusMeta(record.status);
                  return (
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[10px] font-pmedium uppercase tracking-widest ${status.className}`}
                    >
                      {status.label}
                    </span>
                  );
                },
              },
            ]}
            actions={(record) => (
              <>
                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      `/department-accesses/sales-department/virtual-offices/${record._id || record.recordId}`,
                    )
                  }
                  title="View details"
                  aria-label={`View details for ${record.clientName || record.brandName}`}
                  className="rounded-lg bg-slate-100 p-1.5 text-slate-600 transition-all hover:bg-blue-100 hover:text-blue-700"
                >
                  <Eye size={15} strokeWidth={2.5} />
                </button>
                <button
                  type="button"
                  onClick={() => openEditModal(record)}
                  title="Edit"
                  aria-label={`Edit ${record.clientName || record.brandName}`}
                  className="rounded-lg bg-blue-50 p-1.5 text-blue-700 transition-all hover:bg-blue-100"
                >
                  <Pencil size={15} strokeWidth={2.5} />
                </button>
                {RENEWABLE_STATUSES.has(record.status) ? (
                  <button
                    type="button"
                    onClick={() => setRenewingRecord(record)}
                    title="Renew contract"
                    aria-label={`Renew ${record.clientName || record.brandName}`}
                    className="rounded-lg bg-amber-50 p-1.5 text-amber-600 transition-all hover:bg-amber-100"
                  >
                    <RefreshCw size={15} strokeWidth={2.5} />
                  </button>
                ) : null}
              </>
            )}
          />
        ) : null}

            {/* ===== COLLECTIONS TAB ===== */}
        {activeTab === "collections" ? (
          <DataTable
            tableTourId="vo-collections-table"
            searchTourId="vo-search"
            rows={filteredCompanies}
            rowKey={(record) =>
              record._id || record.recordId || record.clientName || ""
            }
            searchValue={collectionSearch}
            onSearchChange={setCollectionSearch}
            searchPlaceholder="Search company..."
            emptyText="No companies match the current filters."
            filters={
              <div
                data-tour="vo-collection-status-filters"
                className="flex flex-wrap items-center gap-2"
              >
                <select
                  value={collectionStatusFilter}
                  onChange={(event) =>
                    setCollectionStatusFilter(event.target.value)
                  }
                  aria-label="Filter collections by rent status"
                  className={selectClass}
                >
                  {[
                    "All Rent Status",
                    ...RENT_STATUS_OPTIONS.map((option) => option.value),
                  ].map((value) => (
                    <option key={value} value={value}>
                      {value === "All Rent Status" ? "All rent statuses" : value}
                    </option>
                  ))}
                </select>
              </div>
            }
            toolbarActions={
              <button
                type="button"
                data-tour="vo-record-payment-btn"
                onClick={() => setShowPaymentPicker(true)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#2563EB] px-4 py-2.5 text-[10px] font-pmedium text-white shadow-sm transition-all hover:bg-blue-700 active:scale-95"
              >
                <CreditCard size={13} strokeWidth={2.5} /> Record payment
              </button>
            }
            columns={[
              {
                key: "company",
                header: "Company",
                render: (record) => {
                  const name = record.clientName || record.brandName;
                  return (
                    <button
                      type="button"
                      onClick={() => setViewingRecord(record)}
                      className="flex items-center gap-3 text-left"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-[11px] font-pmedium text-slate-700">
                        {record.initials || getInitials(name)}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-[13px] font-pmedium text-slate-900">
                          {name}
                        </span>
                        <span className="mt-0.5 block truncate text-[9px] font-pmedium uppercase tracking-widest text-blue-600">
                          {record.recordCode}
                        </span>
                      </span>
                    </button>
                  );
                },
              },
              {
                key: "monthlyRent",
                header: "Monthly rent",
                render: (record) => fmt(record.monthlyRent),
              },
              {
                key: "payments",
                header: "Payment records",
                render: (record) => {
                  const count = Array.isArray(record.paymentRecords)
                    ? record.paymentRecords.length
                    : 0;
                  return `${count} record${count === 1 ? "" : "s"}`;
                },
              },
              {
                key: "rentStatus",
                header: "Rent status",
                render: (record) => {
                  const rent = rentMeta(record.rentStatus);
                  return (
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[10px] font-pmedium uppercase tracking-widest ${rent.className}`}
                    >
                      {rent.label}
                    </span>
                  );
                },
              },
            ]}
            actions={(record) => (
              <>
                <button
                  type="button"
                  onClick={() => setViewingRecord(record)}
                  title="View rent details"
                  aria-label="View rent details"
                  className="rounded-lg bg-slate-100 p-1.5 text-slate-600 transition-all hover:bg-blue-100 hover:text-blue-700"
                >
                  <Eye size={15} strokeWidth={2.5} />
                </button>
                <button
                  type="button"
                  onClick={() => setPayingRecord(record)}
                  title="Record payment"
                  aria-label="Record payment"
                  className="rounded-lg bg-blue-50 p-1.5 text-blue-700 transition-all hover:bg-blue-100"
                >
                  <CreditCard size={15} strokeWidth={2.5} />
                </button>
              </>
            )}
          />
        ) : null}
      </PageShell>

      <VirtualOfficeFormModal
        open={showModal}
        mode={modalMode}
        initialRecord={editingRecord as any}
        onClose={() => setShowModal(false)}
        onSaved={handleModalSaved}
      />

      <VirtualOfficeRenewModal
        open={Boolean(renewingRecord)}
        record={renewingRecord as any}
        onClose={() => setRenewingRecord(null)}
        onRenewed={() => loadRecords()}
      />

      <VirtualOfficePaymentModal
        open={Boolean(payingRecord) || showPaymentPicker}
        record={payingRecord as any}
        records={records as any}
        onClose={() => {
          setPayingRecord(null);
          setShowPaymentPicker(false);
        }}
        onRecorded={() => loadRecords()}
      />

      <VirtualOfficeRentDetailsModal
        open={Boolean(viewingRecord)}
        record={viewingRecord}
        onClose={() => setViewingRecord(null)}
      />

      <VirtualOfficeBulkUploadModal
        open={Boolean(bulkUploadType)}
        type={bulkUploadType || "companies"}
        records={records as any}
        onClose={() => setBulkUploadType(null)}
        onImported={() => loadRecords()}
      />
    </>
  );
}
