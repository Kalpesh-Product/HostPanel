import { useEffect, useMemo, useState, type FormEvent } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  Plus,
  X,
  AlertCircle,
  Monitor,
  FileText,
  Eye,
  History,
  User,
  Loader2,
} from "lucide-react";
import useAxiosPrivate from "../../hooks/useAxiosPrivate";
import useAuth from "../../hooks/useAuth";
import { getITRepairLogs, createITRepairLog, updateITRepairLog } from "../../services/it";
import { getRepairLogOptions } from "../../services/repair-logs";
import PageShell from "@/components/page/PageShell";
import ModuleHeader from "@/components/page/ModuleHeader";
import MetricCardGrid, { type MetricCard } from "@/components/page/MetricCardGrid";
import DataTable, { type DataColumn } from "@/components/page/DataTable";
import FilterSelect from "@/components/page/FilterSelect";
import { createReport } from "../../services/reports";
import { downloadReportFile } from "../../utils/report-download";
import ExportReportModal, { type ExportParams } from "../../components/ExportReportModal";
import UnitScopeSelector, {
  useUnitScopeOptions,
  type UnitScope,
} from "../../components/UnitScopeSelector";
import { isFounderScopeRole } from "../../utils/unitScopeReads";
import ReportExportButton from "@/components/ReportExportButton";
import { isDateInExportPeriod } from '@/utils/export-period';

const IT_ISSUE_TYPES = ["Hardware", "Software", "Network", "Peripheral", "Infrastructure", "Security", "Other"];

export type ITRepairLogModulePage = "active" | "my-work" | "history";

const MODULE_TABS: Array<{ id: ITRepairLogModulePage; label: string; icon: typeof Monitor; subtitle: string; emptyText: string }> = [
  { id: "active", label: "Active Logs", icon: Monitor, subtitle: "Open and in-progress device, network, and system repairs.", emptyText: "No active repair logs." },
  { id: "my-work", label: "My Work", icon: User, subtitle: "Repairs assigned to you, whatever their status.", emptyText: "No repairs are assigned to you." },
  { id: "history", label: "History", icon: History, subtitle: "Resolved and closed repairs kept for reference.", emptyText: "No resolved or closed repair logs yet." },
];

function formatDate(dateStr?: string) {
  if (!dateStr) return "--";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
}

function getStatusBadge(status?: string) {
  const base = "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-pmedium uppercase tracking-widest";
  switch (status) {
    case "Open":
      return <span className={`${base} bg-amber-50 text-amber-700`}><AlertCircle className="w-3 h-3" />Open</span>;
    case "In Progress":
      return <span className={`${base} bg-blue-50 text-blue-700`}><Clock3 className="w-3 h-3" />In Progress</span>;
    case "Resolved":
      return <span className={`${base} bg-emerald-50 text-emerald-700`}><CheckCircle2 className="w-3 h-3" />Resolved</span>;
    case "Closed":
      return <span className={`${base} bg-slate-100 text-slate-600`}><CheckCircle2 className="w-3 h-3" />Closed</span>;
    default:
      return <span className={`${base} bg-slate-50 text-slate-600`}>{status || "--"}</span>;
  }
}

type RepairLog = {
  _id?: string;
  repairLogCode?: string;
  assetId?: string;
  assetCode?: string;
  assetName?: string;
  issueType?: string;
  assigneeUserId?: string;
  issueDescription?: string;
  assignedTo?: string;
  requestedBy?: string;
  status?: string;
  notes?: string;
  resolutionNote?: string;
  createdAt?: string;
  updatedAt?: string;
  resolvedAt?: string;
};

/** The one "is this mine" rule, shared by the My Work list and the cards. */
const isAssignedTo = (log: RepairLog, user: any) => {
  const userId = String(user?._id || user?.id || "");
  const names = [`${user?.firstName || ""} ${user?.lastName || ""}`.trim(), user?.name, user?.email].filter(Boolean);
  return names.includes(log.assignedTo) || (userId !== "" && String(log.assigneeUserId || "") === userId);
};

const initialForm = { assetId: "", assetName: "", assetCode: "", issueType: "", issueDescription: "", assignedTo: "", requestedBy: "", notes: "" };

export default function ITRepairLogsPage({
  modulePage,
}: {
  modulePage?: ITRepairLogModulePage;
}) {
  const axiosPrivate = useAxiosPrivate();
  const { auth } = useAuth();
  const currentUser: any = auth?.user;
  const isManager = [
    "owner",
    "super_admin",
    "admin",
    "it_manager",
    "it-manager",
    "it",
  ].includes(
    String(
      currentUser?.workspaceMembership?.role || currentUser?.role || "",
    ).toLowerCase(),
  );

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [logs, setLogs] = useState<RepairLog[]>([]);
  const [unitScope, setUnitScope] = useState<UnitScope>("current");
  const { units: accessibleUnits, activeUnitId } = useUnitScopeOptions();
  const canScopeUnits = isFounderScopeRole();
  const scopeParams =
    canScopeUnits && unitScope !== "current"
      ? { workspaceId: unitScope }
      : {};
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [activeTab, setActiveTab] = useState<ITRepairLogModulePage>(
    modulePage || (isManager ? "active" : "my-work"),
  );
  const [showExportModal, setShowExportModal] = useState(false);

  const [selectedLog, setSelectedLog] = useState<RepairLog | null>(null);
  const [selectedSchedule, setSelectedSchedule] = useState<RepairLog | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [formErrors, setFormErrors] = useState<Partial<Record<string, string>>>({});
  const [formOptions, setFormOptions] = useState<{ assets: any[]; members: any[] }>({ assets: [], members: [] });
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const data = await getITRepairLogs({ limit: 200, ...scopeParams });
        if (!active) return;
        setLogs(Array.isArray(data?.repairLogs ?? data) ? (data?.repairLogs ?? data) : []);
      } catch (e: any) {
        if (!active) return;
        setError(e?.response?.data?.message || e?.message || "Failed to load IT repair logs");
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [unitScope, canScopeUnits, accessibleUnits.length, activeUnitId]);

  useEffect(() => {
    if (!modulePage) return;
    setActiveTab(modulePage);
    setStatusFilter("All");
  }, [modulePage]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((log) => {
      const matchesSearch = !q || [log.repairLogCode, log.assetName, log.assetCode, log.issueType, log.issueDescription, log.assignedTo].filter(Boolean).some((v) => String(v).toLowerCase().includes(q));
      const matchesStatus = statusFilter === "All" || log.status === statusFilter;

      if (activeTab === "my-work") {
        return matchesSearch && matchesStatus && isAssignedTo(log, currentUser);
      }
      if (activeTab === "history") {
        return matchesSearch && matchesStatus && (log.status === "Resolved" || log.status === "Closed");
      }
      return matchesSearch && matchesStatus && log.status !== "Resolved" && log.status !== "Closed";
    });
  }, [activeTab, statusFilter, searchQuery, logs, currentUser]);

  const handleExportReport = async ({ format, dataWindow, period, reportMonth, dateFrom, dateTo }: ExportParams) => {
    const reportFormat = format === "Excel" ? "Excel" : "PDF";
    const exportRows = filteredLogs
      .filter((log) => isDateInExportPeriod(log.createdAt || log.requestedAt || log.updatedAt, { dateFrom, dateTo }))
      .map((log, index) => ({
      label: `${index + 1}. ${log.assetName || log.assetCode || "Asset"}${log.repairLogCode ? ` (${log.repairLogCode})` : ""}`,
      value: [
        `Asset Code: ${log.assetCode || "-"}`,
        `Issue Type: ${log.issueType || "-"}`,
        `Description: ${log.issueDescription || "-"}`,
        `Requested By: ${log.requestedBy || "-"}`,
        `Assigned To: ${log.assignedTo || "-"}`,
        `Status: ${log.status || "-"}`,
        `Created: ${formatDate(log.createdAt)}`,
        log.resolvedAt ? `Resolved: ${formatDate(log.resolvedAt)}` : "",
      ].filter(Boolean).join(" | "),
      }));
    if (exportRows.length === 0) {
      toast.error("There are no repair logs to export.");
      return;
    }
    try {
      const response = await createReport({
        title: "IT Repair Logs",
        department: "IT",
        category: "Other",
        dataWindow,
        reportMonth,
        period: period || "Current view",
        generatedBy: myName || "IT Manager",
        format: reportFormat,
        description: `IT repair logs for the current view (${activeTabLabel}).`,
        sourceType: "custom",
        sourceRef: "it-repair-logs",
        reportRows: exportRows,
        monthlyData: [],
      });
      await downloadReportFile(response?.data?.download?.url, { openInNewTab: false });
      window.dispatchEvent(new Event("reports:refresh"));
      toast.success(`${reportFormat} repair log report saved to Reports.`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to export repair log report.");
    }
  };

  const myName = `${currentUser?.firstName || ""} ${currentUser?.lastName || ""}`.trim();
  const myEmail = currentUser?.email || "";
  const myId = currentUser?._id || currentUser?.id || "";

  const tabs = MODULE_TABS.filter((tab) => isManager || tab.id !== "active");
  const activeTabMeta = MODULE_TABS.find((tab) => tab.id === activeTab) || MODULE_TABS[0];
  const activeTabLabel = activeTabMeta.label;
  const statusOptions =
    activeTab === "history" ? ["Resolved", "Closed"] : activeTab === "active" ? ["Open", "In Progress"] : ["Open", "In Progress", "Resolved", "Closed"];

  const summaryCards: MetricCard[] = useMemo(() => {
    const activeLogs = logs.filter((l) => l.status === "Open" || l.status === "In Progress");
    const myLogs = logs.filter((l) => isAssignedTo(l, currentUser));
    const myActiveLogs = myLogs.filter((l) => l.status === "Open" || l.status === "In Progress");
    const resolvedLogs = logs.filter((l) => l.status === "Resolved" || l.status === "Closed");
    const now = new Date();
    const thisMonth = resolvedLogs.filter((l) => {
      const d = new Date(l.updatedAt || l.createdAt);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const lastWeek = resolvedLogs.filter((l) => {
      const d = new Date(l.updatedAt || l.createdAt);
      return d >= sevenDaysAgo;
    });

    if (activeTab === "my-work") {
      return [
        { label: "My Total", value: myLogs.length, note: "Assigned to you", icon: Monitor, tone: "slate" },
        { label: "My Open", value: myLogs.filter((l) => l.status === "Open").length, note: "Waiting to be started", icon: AlertCircle, tone: "amber" },
        { label: "My In Progress", value: myActiveLogs.filter((l) => l.status === "In Progress").length, note: "You are working on these", icon: Clock3, tone: "blue" },
        { label: "My Resolved", value: myLogs.filter((l) => l.status === "Resolved" || l.status === "Closed").length, note: "Resolved or closed", icon: CheckCircle2, tone: "emerald" },
      ];
    }
    if (activeTab === "history") {
      return [
        { label: "Resolved", value: resolvedLogs.filter((l) => l.status === "Resolved").length, note: "Fixed, not closed yet", icon: CheckCircle2, tone: "emerald" },
        { label: "Closed", value: resolvedLogs.filter((l) => l.status === "Closed").length, note: "Finished and closed", icon: CheckCircle2, tone: "slate" },
        { label: "This Month", value: thisMonth.length, note: "Completed this month", icon: Clock3, tone: "blue" },
        { label: "Last 7 Days", value: lastWeek.length, note: "Completed recently", icon: AlertCircle, tone: "amber" },
      ];
    }
    return [
      { label: "Total Active", value: activeLogs.length, note: "Open and in progress", icon: Monitor, tone: "slate" },
      { label: "Open", value: activeLogs.filter((l) => l.status === "Open").length, note: "Waiting to be started", icon: AlertCircle, tone: "amber" },
      { label: "In Progress", value: activeLogs.filter((l) => l.status === "In Progress").length, note: "Being worked on now", icon: Clock3, tone: "blue" },
      { label: "Assigned to Me", value: activeLogs.filter((l) => isAssignedTo(l, currentUser)).length, note: "Active and yours", icon: CheckCircle2, tone: "emerald" },
    ];
  }, [activeTab, logs, currentUser]);

  const refreshLogs = async () => {
    try {
      const data = await getITRepairLogs({ limit: 200, ...scopeParams });
      setLogs(Array.isArray(data?.repairLogs ?? data) ? (data?.repairLogs ?? data) : []);
    } catch { /* ignore */ }
  };

  const handleOpenCreate = async () => {
    setShowCreate(true);
    setForm(initialForm);
    setFormErrors({});
    setLoadingOptions(true);
    const opts = await getRepairLogOptions();
    setFormOptions(opts);
    setLoadingOptions(false);
  };

  const validate = () => {
    const e: Partial<Record<string, string>> = {};
    if (!form.assetId) e.assetId = "Required";
    if (!form.issueType) e.issueType = "Required";
    if (!form.issueDescription.trim()) e.issueDescription = "Required";
    setFormErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setIsSaving(true);
    try {
      const selectedAsset = formOptions.assets.find((a) => a._id === form.assetId);
      const assignedTo = form.assignedTo || `${currentUser?.firstName || ""} ${currentUser?.lastName || ""}`.trim() || "IT Staff";
      await createITRepairLog({
        ...form,
        assignedTo,
        assetName: selectedAsset?.assetName || selectedAsset?.name || form.assetName || "",
        assetCode: selectedAsset?.assetCode || selectedAsset?.code || form.assetCode || "",
        requestedBy: `${currentUser?.firstName || ""} ${currentUser?.lastName || ""}`.trim() || "IT Staff",
      });
      toast.success("IT repair log created");
      setShowCreate(false);
      await refreshLogs();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to create");
    } finally {
      setIsSaving(false);
    }
  };

  const handleStatusUpdate = async (log: RepairLog, newStatus: string) => {
    const id = log._id;
    if (!id) return;
    setIsUpdating(true);
    try {
      await updateITRepairLog(id, { status: newStatus, resolutionNote: newStatus === "Resolved" ? `Resolved by ${currentUser?.firstName || "System"}` : undefined });
      toast.success(`Status updated to ${newStatus}`);
      await refreshLogs();
      setSelectedSchedule(null);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to update");
    } finally {
      setIsUpdating(false);
    }
  };

  const viewLog = (log: RepairLog) => {
    setSelectedLog(log);
    setSelectedSchedule(log);
  };

  const nextAction = (status?: string) => {
    if (status === "Open") return { label: "Start Work", next: "In Progress" };
    if (status === "In Progress") return { label: "Mark Resolved", next: "Resolved" };
    if (status === "Resolved") return { label: "Close Log", next: "Closed" };
    return null;
  };

  const columns: DataColumn<RepairLog>[] = [
    {
      key: "log",
      header: "Log & Asset",
      render: (log) => (
        <>
          <span className="text-[10px] text-[#2563EB]">{log.repairLogCode || "--"}</span>
          <p className="text-slate-800">{log.assetName || "--"}</p>
        </>
      ),
    },
    { key: "issue", header: "Issue Type", render: (log) => log.issueType || "--" },
    { key: "assigned", header: "Assigned To", render: (log) => log.assignedTo || "Unassigned" },
    { key: "created", header: "Created", render: (log) => formatDate(log.createdAt) },
    { key: "status", header: "Status", className: "text-center", render: (log) => getStatusBadge(log.status) },
  ];

  return (
    <>
      <PageShell>
          <ModuleHeader
            tourId="it-repair-header"
            icon={modulePage ? activeTabMeta.icon : Monitor}
            title={modulePage ? activeTabMeta.label : "IT Repair Logs"}
            subtitle={activeTabMeta.subtitle}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                {canScopeUnits ? (
                  <UnitScopeSelector tourId="it-repair-page-unit-scope" value={unitScope} onChange={setUnitScope} allowAllUnits={false} />
                ) : null}
                <ReportExportButton data-tour="it-repair-export-btn" onClick={() => setShowExportModal(true)} />
              </div>
            }
          />

          {error ? (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[12px] font-pmedium text-red-600">
              <span>{error}</span>
            </div>
          ) : null}

          {!modulePage ? (
            <div data-tour="it-repair-tabs" data-active-tab={activeTab} className="tab-strip flex flex-wrap gap-1.5 rounded-2xl border border-slate-100 bg-white p-1 shadow-sm">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => { setActiveTab(tab.id); setStatusFilter("All"); }}
                  className={`flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2 text-[10px] font-pmedium uppercase tracking-widest transition-all ${
                    activeTab === tab.id
                      ? "bg-[#2563EB] text-white shadow-sm"
                      : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          ) : null}

          <MetricCardGrid tourId="it-repair-stats" cards={loading ? summaryCards.map((card) => ({ ...card, value: "--" })) : summaryCards} columns={4} />

          <DataTable
            key={activeTab}
            tableTourId="it-repair-table"
            searchTourId="it-repair-search"
            rowActionsTourId="it-repair-row-actions"
            columns={columns}
            rows={filteredLogs}
            rowKey={(log) => log._id || log.repairLogCode || ""}
            loading={loading}
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search code, asset, issue, or person..."
            emptyText={searchQuery || statusFilter !== "All" ? "No repair logs match the current search and filter." : activeTabMeta.emptyText}
            emptyIcon={activeTabMeta.icon}
            filters={
              <FilterSelect
                data-tour="it-repair-status-filter"
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="All">All Statuses</option>
                {statusOptions.map((status) => <option key={status} value={status}>{status}</option>)}
              </FilterSelect>
            }
            toolbarActions={
              <button type="button" data-tour="it-repair-add-btn" onClick={handleOpenCreate} className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#2563EB] px-4 py-2.5 text-[10px] font-pmedium text-white shadow-sm transition-all hover:bg-blue-700 active:scale-95">
                <Plus size={13} strokeWidth={3} /> Log IT repair
              </button>
            }
            actions={(log) => (
              <button type="button" onClick={() => viewLog(log)} title="View repair log" aria-label={`View repair log ${log.repairLogCode || ""}`} className="rounded-lg bg-slate-100 p-1.5 text-slate-600 transition-all hover:bg-blue-100 hover:text-blue-700">
                <Eye size={15} strokeWidth={2.5} />
              </button>
            )}
          />
      </PageShell>

      {/* ─── View Detail Modal ───────────────────────────────────────────── */}
      <AnimatePresence>
        {selectedSchedule ? (
          <motion.div
            key="detail-modal"
            className="fixed inset-0 z-[150] flex items-end sm:items-center justify-center"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
          >
            <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" />
            <motion.div
              className="relative w-full sm:max-w-lg bg-white rounded-[2.5rem] shadow-2xl max-h-[85dvh] flex flex-col overflow-hidden border border-white/70"
              initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
            >
              <div className="flex items-start justify-between gap-4 border-b border-slate-100 bg-slate-50/70 px-6 py-5 shrink-0">
                <div>
                  <h2 className="flex items-center gap-2 text-xl font-pmedium text-primary tracking-tight">
                    <FileText size={20} />
                    {selectedSchedule.repairLogCode || "Log Detail"}
                  </h2>
                  <p className="mt-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-500">IT Repair Log Detail</p>
                </div>
                <button type="button" onClick={() => { setSelectedSchedule(null); setSelectedLog(null); }} className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-500 transition-all hover:bg-slate-100">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4">
                    <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-500 mb-1">Asset</p>
                    <p className="font-bold text-slate-900">{selectedSchedule.assetName || "--"}</p>
                    <p className="text-[10px] text-slate-500">{selectedSchedule.assetCode || ""}</p>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4">
                    <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-500 mb-1">Issue Type</p>
                    <p className="font-bold text-slate-900">{selectedSchedule.issueType || "--"}</p>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4">
                    <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-500 mb-1">Assigned To</p>
                    <p className="font-bold text-slate-900">{selectedSchedule.assignedTo || "Unassigned"}</p>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4">
                    <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-500 mb-1">Status</p>
                    <div className="mt-1">{getStatusBadge(selectedSchedule.status)}</div>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4">
                    <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-500 mb-1">Created</p>
                    <p className="font-bold text-slate-900">{formatDate(selectedSchedule.createdAt)}</p>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4">
                    <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-500 mb-1">Requested By</p>
                    <p className="font-bold text-slate-900">{selectedSchedule.requestedBy || "--"}</p>
                  </div>
                </div>

                {selectedSchedule.issueDescription ? (
                  <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4">
                    <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-500 mb-1">Issue Description</p>
                    <p className="text-sm text-slate-700">{selectedSchedule.issueDescription}</p>
                  </div>
                ) : null}

                {selectedSchedule.resolutionNote ? (
                  <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-4">
                    <p className="text-[9px] font-pmedium uppercase tracking-widest text-emerald-600 mb-1">Resolution Note</p>
                    <p className="text-sm text-emerald-800">{selectedSchedule.resolutionNote}</p>
                  </div>
                ) : null}

                {selectedSchedule.notes ? (
                  <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4">
                    <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-500 mb-1">Notes</p>
                    <p className="text-sm text-slate-700">{selectedSchedule.notes}</p>
                  </div>
                ) : null}
              </div>

              <div className="flex items-center justify-between px-6 py-4 border-t border-slate-100 bg-slate-50/50 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => { setSelectedSchedule(null); setSelectedLog(null); }}
                  className="px-4 py-2 text-xs font-pmedium uppercase tracking-wider text-slate-600 hover:text-slate-900 transition-colors"
                >
                  Close
                </button>
                {nextAction(selectedSchedule.status) ? (
                  <button
                    type="button"
                    onClick={() => handleStatusUpdate(selectedSchedule, nextAction(selectedSchedule.status)!.next)}
                    disabled={isUpdating}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-blue-600 text-white rounded-xl text-xs font-pmedium uppercase tracking-wider hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors shadow-sm"
                  >
                    {isUpdating ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                    {isUpdating ? "Updating..." : nextAction(selectedSchedule.status)!.label}
                  </button>
                ) : null}
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* ─── Create Modal ────────────────────────────────────────────────── */}
      <AnimatePresence>
        {showCreate ? (
          <motion.div
            key="create-modal"
            className="fixed inset-0 z-[150] flex items-end sm:items-center justify-center"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
          >
            <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" />
            <motion.div
              className="relative w-full sm:max-w-lg bg-white rounded-[2.5rem] shadow-2xl max-h-[85dvh] flex flex-col overflow-hidden border border-white/70"
              initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
            >
              <div className="flex items-start justify-between gap-4 border-b border-slate-100 bg-slate-50/70 px-6 py-5 shrink-0">
                <div>
                  <h2 className="flex items-center gap-2 text-xl font-pmedium text-primary tracking-tight">
                    <Monitor size={20} />
                    Log IT Repair
                  </h2>
                  <p className="mt-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-500">Track network, device, and system repairs</p>
                </div>
                <button type="button" onClick={() => setShowCreate(false)} className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-500 transition-all hover:bg-slate-100">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {loadingOptions ? (
                <div className="flex-1 flex items-center justify-center p-12">
                  <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
                </div>
              ) : (
                <form onSubmit={handleCreate} className="flex-1 overflow-y-auto p-6 space-y-4">
                  {Object.keys(formErrors).length > 0 ? (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700">Please fill in all required fields.</div>
                  ) : null}

                  <div>
                    <label className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500 mb-1.5 block">Asset *</label>
                    <select
                      className={`w-full px-4 py-2.5 bg-white border rounded-xl text-xs font-bold text-slate-700 outline-none ${formErrors.assetId ? "border-rose-300" : "border-slate-200"}`}
                      value={form.assetId}
                      onChange={(e) => {
                        const asset = formOptions.assets.find((a: any) => a._id === e.target.value);
                        setForm({ ...form, assetId: e.target.value, assetName: asset?.assetName || asset?.name || "", assetCode: asset?.assetCode || asset?.code || "" });
                        if (formErrors.assetId) setFormErrors({ ...formErrors, assetId: undefined });
                      }}
                    >
                      <option value="">Select asset...</option>
                      {formOptions.assets.map((a: any) => (
                        <option key={a._id} value={a._id}>{a.assetName || a.name || a.assetCode || a.code}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500 mb-1.5 block">Issue Type *</label>
                    <select
                      className={`w-full px-4 py-2.5 bg-white border rounded-xl text-xs font-bold text-slate-700 outline-none ${formErrors.issueType ? "border-rose-300" : "border-slate-200"}`}
                      value={form.issueType}
                      onChange={(e) => { setForm({ ...form, issueType: e.target.value }); if (formErrors.issueType) setFormErrors({ ...formErrors, issueType: undefined }); }}
                    >
                      <option value="">Select issue type...</option>
                      {IT_ISSUE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500 mb-1.5 block">Issue Description *</label>
                    <textarea
                      className={`w-full px-4 py-2.5 bg-white border rounded-xl text-xs font-bold text-slate-700 outline-none resize-none ${formErrors.issueDescription ? "border-rose-300" : "border-slate-200"}`}
                      rows={3}
                      placeholder="Describe the issue..."
                      value={form.issueDescription}
                      onChange={(e) => { setForm({ ...form, issueDescription: e.target.value }); if (formErrors.issueDescription) setFormErrors({ ...formErrors, issueDescription: undefined }); }}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500 mb-1.5 block">Assigned To</label>
                    <select
                      className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none"
                      value={form.assignedTo}
                      onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}
                    >
                      <option value="">Self (assign to me)</option>
                      {formOptions.members.map((m: any) => (
                        <option key={m._id} value={`${m.firstName || ""} ${m.lastName || ""}`.trim()}>
                          {m.firstName || ""} {m.lastName || ""} {m.email ? `(${m.email})` : ""}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500 mb-1.5 block">Notes</label>
                    <textarea
                      className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none resize-none"
                      rows={2}
                      placeholder="Optional notes..."
                      value={form.notes}
                      onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    />
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
                    <button type="button" onClick={() => setShowCreate(false)} className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-6 py-3 font-pmedium text-slate-700 shadow-sm transition-all hover:bg-slate-50 text-xs uppercase tracking-wider">Cancel</button>
                    <button data-readonly-write type="submit" disabled={isSaving} className="inline-flex items-center gap-1.5 px-6 py-3 bg-blue-600 text-white rounded-2xl text-xs font-pmedium uppercase tracking-wider hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed shadow-sm transition-colors">
                      {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                      {isSaving ? "Creating..." : "Create Log"}
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <ExportReportModal
        isOpen={showExportModal}
        onClose={() => setShowExportModal(false)}
        title="Export IT Repair Logs"
        subtitle="Select format and date range to export."
        department="IT"
        category="RepairLogs"
        sourceRef="it-repair-logs"
        reportTitle="IT Repair Logs"
        defaultDataWindow="Monthly"
        onExport={handleExportReport}
      />
    </>
  );
}
