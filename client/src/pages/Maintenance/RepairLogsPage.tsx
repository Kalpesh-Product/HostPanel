import { useEffect, useMemo, useState, type FormEvent } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import {
  Building2,
  CheckCircle2,
  Clock3,
  Plus,
  X,
  AlertCircle,
  Wrench,
  User,
  FileText,
  Eye,
  History,
  Loader2,
} from "lucide-react";
import useAxiosPrivate from "../../hooks/useAxiosPrivate";
import useAuth from "../../hooks/useAuth";
import {
  getRepairLogs,
  createRepairLog,
  updateRepairLog,
  getRepairLogOptions,
} from "../../services/repair-logs";
import PageShell from "@/components/page/PageShell";
import ModuleHeader from "@/components/page/ModuleHeader";
import MetricCardGrid, { type MetricCard } from "@/components/page/MetricCardGrid";
import DataTable, { type DataColumn } from "@/components/page/DataTable";
import FilterSelect from "@/components/page/FilterSelect";
import { createReport } from "../../services/reports";
import { downloadReportFile } from "../../utils/report-download";
import ExportReportModal, { type ExportParams } from "../../components/ExportReportModal";
import ReportExportButton from "@/components/ReportExportButton";
import UnitScopeSelector, {
  useUnitScopeOptions,
  type UnitScope,
} from "../../components/UnitScopeSelector";
import { isFounderScopeRole } from "../../utils/unitScopeReads";
import { isDateInExportPeriod } from '@/utils/export-period';

type RepairLog = {
  _id: string;
  repairLogNumber: number;
  repairLogCode: string;
  assetId: string;
  assetCode: string;
  assetName: string;
  issueType: string;
  issueDescription: string;
  assignedTo: string;
  assigneeUserId?: string;
  requestedBy: string;
  requestedByUserId?: string;
  sourceTicketCode?: string;
  sourceTicketTitle?: string;
  notes?: string;
  status: "Open" | "In Progress" | "Resolved" | "Closed";
  resolutionNote?: string;
  createdAt: string;
  updatedAt: string;
};

type FormState = {
  assetId: string;
  assetCode: string;
  assetName: string;
  issueType: string;
  issueDescription: string;
  assignedTo: string;
  notes: string;
};

type AssetOption = {
  _id: string;
  name: string;
  assetCode: string;
  department?: string;
};

type MemberOption = {
  id: string;
  userId: string;
  name: string;
  departmentNames: string[];
};

const ISSUE_TYPES = ["Electrical", "Mechanical", "Plumbing", "Furniture", "HVAC", "Housekeeping", "Other"];

export type RepairLogModulePage = "team-active" | "my-work" | "history";

const MODULE_TABS: Array<{ id: RepairLogModulePage; label: string; icon: typeof Wrench; subtitle: string; emptyText: string }> = [
  { id: "team-active", label: "Team Active Logs", icon: Wrench, subtitle: "Every open and in-progress repair across the department.", emptyText: "No active repair logs." },
  { id: "my-work", label: "My Work", icon: User, subtitle: "Active repairs assigned to you or raised by you.", emptyText: "No active repairs assigned to you or raised by you." },
  { id: "history", label: "History", icon: History, subtitle: "Resolved and closed repairs kept for reference.", emptyText: "No resolved or closed repair logs yet." },
];

const initialForm: FormState = {
  assetId: "",
  assetCode: "",
  assetName: "",
  issueType: "Electrical",
  issueDescription: "",
  assignedTo: "",
  notes: "",
};

function formatDate(dateStr?: string) {
  if (!dateStr) return "--";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
}

function StatusBadge({ status }: { status: string }) {
  const isDone = status === "Resolved" || status === "Closed";
  const isActive = status === "In Progress";
  const base =
    "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-pmedium uppercase tracking-widest";

  if (isDone)
    return (
      <span className={`${base} border border-emerald-200 bg-emerald-50 text-emerald-700`}>
        <CheckCircle2 size={12} /> {status}
      </span>
    );
  if (isActive)
    return (
      <span className={`${base} border border-blue-200 bg-blue-50 text-blue-700`}>
        <Clock3 size={12} /> {status}
      </span>
    );
  return (
    <span className={`${base} border border-amber-200 bg-amber-50 text-amber-700`}>
      <AlertCircle size={12} /> {status}
    </span>
  );
}

function matchesSearch(log: RepairLog, query: string) {
  if (!query) return true;
  const hay = [
    log.repairLogCode,
    log.assetCode,
    log.assetName,
    log.issueType,
    log.issueDescription,
    log.assignedTo,
    log.requestedBy,
    log.sourceTicketCode,
    log.notes,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return hay.includes(query.toLowerCase());
}

export default function RepairLogsPage({
  modulePage,
}: {
  modulePage?: RepairLogModulePage;
}) {
  const axiosPrivate = useAxiosPrivate();
  const { auth } = useAuth();
  const currentUser: any = auth?.user;
  const currentUserId = String(currentUser?._id || currentUser?.id || "");
  const currentUserName = String(
    currentUser?.fullName ||
      [currentUser?.firstName, currentUser?.lastName].filter(Boolean).join(" ") ||
      currentUser?.name ||
      ""
  ).toLowerCase();
  const isManager = ["owner", "super_admin", "admin", "maintenance_manager", "maintenance-manager", "maintenance"].includes(
    String(currentUser?.workspaceMembership?.role || currentUser?.role || "").toLowerCase()
  );

  const [initialLoading, setInitialLoading] = useState(true);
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
  const [activeTab, setActiveTab] = useState<RepairLogModulePage>(
    modulePage || (isManager ? "team-active" : "my-work"),
  );
  const [showExportModal, setShowExportModal] = useState(false);
  const [selectedLog, setSelectedLog] = useState<RepairLog | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [formState, setFormState] = useState<FormState>(initialForm);
  const [assetOptions, setAssetOptions] = useState<AssetOption[]>([]);
  const [memberOptions, setMemberOptions] = useState<MemberOption[]>([]);
  const [isLoadingOptions, setIsLoadingOptions] = useState(false);

  async function loadLogs() {
    setInitialLoading(true);
    setError("");
    try {
      const res = await getRepairLogs({ limit: 200, ...scopeParams });
      const list = Array.isArray(res?.repairLogs) ? res.repairLogs : Array.isArray(res?.items) ? res.items : [];
      setLogs(list);
    } catch (e: any) {
      setError(e?.response?.data?.message || e?.message || "Failed to load repair logs");
      setLogs([]);
    } finally {
      setInitialLoading(false);
    }
  }

  useEffect(() => {
    loadLogs();
  }, [unitScope, canScopeUnits, accessibleUnits.length, activeUnitId]);

  useEffect(() => {
    if (!modulePage) {
      setActiveTab(isManager ? "team-active" : "my-work");
      return;
    }
    setActiveTab(modulePage);
    setStatusFilter("All");
    setSearchQuery("");
  }, [isManager, modulePage]);

  async function openFormModal() {
    setIsFormOpen(true);
    setFormError("");
    setFormState(initialForm);
    setIsLoadingOptions(true);
    try {
      const { assets, members } = await getRepairLogOptions();
      setAssetOptions(Array.isArray(assets) ? assets : []);
      setMemberOptions(Array.isArray(members) ? members : []);
    } catch {
      setAssetOptions([]);
      setMemberOptions([]);
    } finally {
      setIsLoadingOptions(false);
    }
  }

  const visibleLogs = useMemo(() => {
    return logs.filter((log) => {
      const assignedUserId = String(log.assigneeUserId || "").trim();
      const assignedToName = String(log.assignedTo || "").trim().toLowerCase();
      const requestedByUserId = String(log.requestedByUserId || "").trim();
      const requestedByName = String(log.requestedBy || "").trim().toLowerCase();
      const isMyLog =
        (assignedUserId && assignedUserId === currentUserId) ||
        (assignedToName && assignedToName === currentUserName) ||
        requestedByUserId === currentUserId ||
        (requestedByName && requestedByName === currentUserName);

      const matchesTab =
        activeTab === "team-active"
          ? log.status === "Open" || log.status === "In Progress"
          : activeTab === "my-work"
            ? isMyLog && (log.status === "Open" || log.status === "In Progress")
            : log.status === "Resolved" || log.status === "Closed";

      const matchesStatus = statusFilter === "All" || log.status === statusFilter;

      return matchesTab && matchesStatus && matchesSearch(log, searchQuery);
    });
  }, [activeTab, currentUserId, currentUserName, logs, searchQuery, statusFilter]);

  const handleExportReport = async ({ format, dataWindow, period, reportMonth, dateFrom, dateTo }: ExportParams) => {
    const reportFormat = format === "Excel" ? "Excel" : "PDF";
    const exportRows = visibleLogs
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
        log.sourceTicketCode ? `Ticket: ${log.sourceTicketCode}` : "",
      ].filter(Boolean).join(" | "),
      }));
    if (exportRows.length === 0) {
      toast.error("There are no repair logs to export.");
      return;
    }
    try {
      const response = await createReport({
        title: "Maintenance Repair Logs",
        department: "Maintenance",
        category: "Other",
        dataWindow,
        reportMonth,
        period: period || "Current view",
        generatedBy: currentUserName || "Maintenance Manager",
        format: reportFormat,
        description: `Maintenance repair work orders for the current view (${activeTab}).`,
        sourceType: "custom",
        sourceRef: "maintenance-repair-logs",
        reportRows: exportRows,
        monthlyData: [],
      });
      await downloadReportFile(response?.data?.download?.url, { openInNewTab: false });
      window.dispatchEvent(new Event("reports:refresh"));
      toast.success(`${reportFormat} repair log report saved to Reports.`);
    } catch (e: any) {
      toast.error(e?.response?.data?.message || e?.message || "Failed to export repair log report.");
    }
  };

  const allDepartmentLogs = useMemo(() => logs, [logs]);

  const stats = useMemo(
    () => ({
      total: allDepartmentLogs.length,
      open: allDepartmentLogs.filter((l) => l.status === "Open").length,
      active: allDepartmentLogs.filter((l) => l.status === "In Progress").length,
      done: allDepartmentLogs.filter((l) => l.status === "Resolved" || l.status === "Closed").length,
    }),
    [allDepartmentLogs]
  );

  const tabs = MODULE_TABS.filter((tab) => isManager || tab.id !== "team-active");
  const activeTabMeta = MODULE_TABS.find((tab) => tab.id === activeTab) || MODULE_TABS[0];
  const statusOptions = activeTab === "history" ? ["Resolved", "Closed"] : ["Open", "In Progress"];

  const share = (value: number) => (stats.total ? Math.round((value / stats.total) * 100) : 0);
  const summaryCards: MetricCard[] = [
    { label: "Total Logs", value: initialLoading ? "--" : stats.total, note: "All repair logs on file", icon: Wrench, tone: "slate" },
    { label: "Open", value: initialLoading ? "--" : stats.open, note: "Waiting to be started", icon: AlertCircle, tone: "amber", progress: share(stats.open) },
    { label: "In Progress", value: initialLoading ? "--" : stats.active, note: "Being worked on now", icon: Clock3, tone: "blue", progress: share(stats.active) },
    { label: "Resolved / Closed", value: initialLoading ? "--" : stats.done, note: "Work finished", icon: CheckCircle2, tone: "emerald", progress: share(stats.done) },
  ];

  const columns: DataColumn<RepairLog>[] = [
    {
      key: "log",
      header: "Log",
      render: (log) => (
        <>
          <span className="text-[#2563EB]">{log.repairLogCode || log._id?.slice(-6).toUpperCase()}</span>
          <p className="mt-0.5 text-[10px] text-slate-400">{log.requestedBy}</p>
        </>
      ),
    },
    {
      key: "asset",
      header: "Asset",
      render: (log) => (
        <>
          <span className="text-slate-800">{log.assetName || "--"}</span>
          <p className="mt-0.5 flex items-center gap-1 text-[10px] text-slate-400"><Building2 size={11} /> {log.assetCode || "--"}</p>
        </>
      ),
    },
    {
      key: "issue",
      header: "Issue",
      render: (log) => (
        <>
          <span>{log.issueType}</span>
          <p className="mt-0.5 max-w-[280px] truncate text-[10px] text-slate-400" title={log.issueDescription}>{log.issueDescription}</p>
        </>
      ),
    },
    {
      key: "assigned",
      header: "Assigned To",
      render: (log) => (
        <>
          <span>{log.assignedTo || "Unassigned"}</span>
          {log.sourceTicketCode ? <p className="mt-0.5 text-[10px] text-[#2563EB]">From ticket {log.sourceTicketCode}</p> : null}
        </>
      ),
    },
    { key: "created", header: "Created", render: (log) => formatDate(log.createdAt) },
    { key: "status", header: "Status", className: "text-center", render: (log) => <StatusBadge status={log.status} /> },
  ];

  function getStatusActions(log: RepairLog) {
    if (!log || log.status === "Closed") return [];

    if (log.status === "Open") return [{ label: "Start Work", nextStatus: "In Progress" as const }];
    if (log.status === "In Progress")
      return [
        { label: "Mark Resolved", nextStatus: "Resolved" as const },
        { label: "Close Log", nextStatus: "Closed" as const },
      ];
    if (log.status === "Resolved") return [{ label: "Close Log", nextStatus: "Closed" as const }];
    return [];
  }

  async function handleStatusChange(nextStatus: RepairLog["status"]) {
    if (!selectedLog || isUpdating) return;
    const logId = selectedLog._id || selectedLog.repairLogCode;
    if (!logId) return;

    setIsUpdating(true);
    try {
      const response = await updateRepairLog(selectedLog._id, { status: nextStatus });
      const updatedLog = response?.repairLog || null;
      if (updatedLog) {
        setLogs((prev) => prev.map((l) => ((l._id || l.repairLogCode) === (updatedLog._id || updatedLog.repairLogCode) ? updatedLog : l)));
        setSelectedLog(updatedLog);
      } else {
        setLogs((prev) => prev.map((l) => ((l._id || l.repairLogCode) === logId ? { ...l, status: nextStatus } : l)));
        setSelectedLog((prev) => (prev ? { ...prev, status: nextStatus } : prev));
      }
      toast.success(`Repair log ${nextStatus.toLowerCase()}`);
    } catch (e: any) {
      toast.error(e?.response?.data?.message || e?.message || "Failed to update status");
    } finally {
      setIsUpdating(false);
    }
  }

  function handleAssetSelect(assetId: string) {
    const asset = assetOptions.find((a) => a._id === assetId || a.assetCode === assetId);
    setFormState((prev) => ({
      ...prev,
      assetId: asset?._id || assetId,
      assetCode: asset?.assetCode || "",
      assetName: asset?.name || "",
    }));
  }

  async function handleCreateLog(e: FormEvent) {
    e.preventDefault();
    setFormError("");

    if (!formState.assetId) {
      setFormError("Please select an asset.");
      return;
    }
    if (!formState.issueDescription.trim()) {
      setFormError("Please describe the issue.");
      return;
    }

    setIsSaving(true);
    try {
      const payload: Record<string, any> = {
        assetId: formState.assetId,
        assetCode: formState.assetCode,
        assetName: formState.assetName,
        issueType: formState.issueType,
        issueDescription: formState.issueDescription.trim(),
        assignedTo: formState.assignedTo.trim() || currentUser?.fullName || currentUser?.name || "Unassigned",
        requestedBy: currentUser?.fullName || currentUser?.name || "Employee",
        notes: formState.notes.trim(),
      };

      await createRepairLog(payload);
      toast.success("Repair log created successfully");
      setIsFormOpen(false);
      setFormState(initialForm);
      await loadLogs();
    } catch (e: any) {
      setFormError(e?.response?.data?.message || e?.message || "Failed to create repair log");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <>
      <PageShell>
          <ModuleHeader
            tourId="maintenance-repair-header"
            icon={modulePage ? activeTabMeta.icon : Wrench}
            title={modulePage ? activeTabMeta.label : "Repair Logs"}
            subtitle={activeTabMeta.subtitle}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                {canScopeUnits ? (
                  <UnitScopeSelector tourId="maintenance-repair-page-unit-scope" value={unitScope} onChange={setUnitScope} allowAllUnits={false} />
                ) : null}
                <ReportExportButton data-tour="maintenance-repair-export-btn" onClick={() => setShowExportModal(true)} />
              </div>
            }
          />

          {error ? (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[12px] font-pmedium text-red-600">
              <span>{error}</span>
              <button type="button" onClick={loadLogs} className="shrink-0 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-[10px] text-red-600 hover:bg-red-50">
                Retry
              </button>
            </div>
          ) : null}

          {!modulePage ? (
            <div data-tour="maintenance-repair-tabs" data-active-tab={activeTab} className="tab-strip flex flex-wrap gap-1.5 rounded-2xl border border-slate-100 bg-white p-1 shadow-sm">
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

          <MetricCardGrid tourId="maintenance-repair-stats" cards={summaryCards} columns={4} />

          <DataTable
            key={activeTab}
            tableTourId="maintenance-repair-table"
            searchTourId="maintenance-repair-search"
            rowActionsTourId="maintenance-repair-row-actions"
            columns={columns}
            rows={visibleLogs}
            rowKey={(log) => log._id || log.repairLogCode}
            loading={initialLoading}
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search code, asset, issue, or person..."
            emptyText={searchQuery || statusFilter !== "All" ? "No repair logs match the current search and filter." : activeTabMeta.emptyText}
            emptyIcon={activeTabMeta.icon}
            filters={
              <FilterSelect
                data-tour="maintenance-repair-status-filter"
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="All">All Statuses</option>
                {statusOptions.map((status) => <option key={status} value={status}>{status}</option>)}
              </FilterSelect>
            }
            toolbarActions={
              <button type="button" data-tour="maintenance-repair-add-btn" onClick={openFormModal} className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#2563EB] px-4 py-2.5 text-[10px] font-pmedium text-white shadow-sm transition-all hover:bg-blue-700 active:scale-95">
                <Plus size={13} strokeWidth={3} /> Log repair
              </button>
            }
            actions={(log) => (
              <button type="button" onClick={() => setSelectedLog(log)} title="View repair log" aria-label={`View repair log ${log.repairLogCode || ""}`} className="rounded-lg bg-slate-100 p-1.5 text-slate-600 transition-all hover:bg-blue-100 hover:text-blue-700">
                <Eye size={15} strokeWidth={2.5} />
              </button>
            )}
          />
      </PageShell>

      <AnimatePresence>
        {selectedLog && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[150] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/40 backdrop-blur-sm"
          >
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", bounce: 0, duration: 0.4 }}
              className="bg-white rounded-t-4xl sm:rounded-4xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]"
            >
              <div className="flex items-start justify-between gap-4 bg-slate-900 px-5 py-4 text-white shrink-0">
                <div>
                  <p className="text-[10px] font-pmedium uppercase tracking-[0.3em] text-cyan-300">Repair Log Detail</p>
                  <h3 className="mt-1 text-xl font-black">{selectedLog.repairLogCode || selectedLog._id?.slice(-6).toUpperCase()}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedLog(null)}
                  className="rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="overflow-y-auto flex-1 space-y-4 p-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                    <div className="text-[10px] font-pmedium uppercase tracking-widest text-slate-400">Asset</div>
                    <div className="mt-1 font-bold text-slate-900">{selectedLog.assetName}</div>
                    <div className="mt-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-500">
                      {selectedLog.assetCode}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                    <div className="text-[10px] font-pmedium uppercase tracking-widest text-slate-400">Assigned To</div>
                    <div className="mt-1 font-bold text-slate-900 flex items-center gap-1.5">
                      <User size={14} /> {selectedLog.assignedTo || "Unassigned"}
                    </div>
                    <div className="mt-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-500">
                      Requested by {selectedLog.requestedBy}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-100 bg-white p-4">
                  <div className="text-[10px] font-pmedium uppercase tracking-widest text-slate-400">Issue Type</div>
                  <div className="mt-1 inline-flex rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-700">
                    {selectedLog.issueType}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-100 bg-white p-4">
                  <div className="text-[10px] font-pmedium uppercase tracking-widest text-slate-400">Issue Description</div>
                  <div className="mt-2 text-sm leading-6 text-slate-700">{selectedLog.issueDescription}</div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-100 bg-white p-4">
                    <div className="text-[10px] font-pmedium uppercase tracking-widest text-slate-400">Created</div>
                    <div className="mt-2 text-sm font-semibold text-slate-700">{formatDate(selectedLog.createdAt)}</div>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-white p-4">
                    <div className="text-[10px] font-pmedium uppercase tracking-widest text-slate-400">Status</div>
                    <div className="mt-2">
                      <StatusBadge status={selectedLog.status} />
                    </div>
                    {getStatusActions(selectedLog).length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {getStatusActions(selectedLog).map((action) => (
                          <button
                            key={action.nextStatus}
                            type="button"
                            onClick={() => handleStatusChange(action.nextStatus)}
                            disabled={isUpdating}
                            className="inline-flex items-center rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[10px] font-pmedium uppercase tracking-widest text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {isUpdating ? "Updating..." : action.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {selectedLog.sourceTicketCode ? (
                  <div className="rounded-xl border border-cyan-100 bg-cyan-50 p-4">
                    <div className="text-[10px] font-pmedium uppercase tracking-widest text-cyan-700">Source Ticket</div>
                    <div className="mt-1 text-sm font-semibold text-cyan-900">
                      {selectedLog.sourceTicketCode}
                      {selectedLog.sourceTicketTitle ? ` - ${selectedLog.sourceTicketTitle}` : ""}
                    </div>
                  </div>
                ) : null}

                {selectedLog.notes ? (
                  <div className="rounded-xl border border-indigo-100 bg-indigo-50 p-4">
                    <div className="text-[10px] font-pmedium uppercase tracking-widest text-indigo-700">Notes</div>
                    <div className="mt-2 text-sm leading-6 text-indigo-950">{selectedLog.notes}</div>
                  </div>
                ) : null}

                {selectedLog.resolutionNote ? (
                  <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4">
                    <div className="text-[10px] font-pmedium uppercase tracking-widest text-emerald-700">Resolution</div>
                    <div className="mt-2 text-sm leading-6 text-emerald-950">{selectedLog.resolutionNote}</div>
                  </div>
                ) : null}
              </div>

              <div className="flex gap-3 border-t border-slate-100 bg-slate-50 p-5 shrink-0">
                <button
                  type="button"
                  onClick={() => setSelectedLog(null)}
                  className="flex-1 rounded-xl border border-slate-200 bg-white py-3 text-xs font-pmedium uppercase tracking-wider text-slate-700 transition hover:bg-slate-50"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isFormOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[150] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/40 backdrop-blur-sm"
          >
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", bounce: 0, duration: 0.4 }}
              className="bg-white rounded-[2.5rem] w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90dvh] border border-white/70"
            >
              <div className="flex items-start justify-between gap-4 border-b border-slate-100 bg-slate-50/70 px-6 py-5 shrink-0">
                <div>
                  <h2 className="flex items-center gap-2 text-xl font-pmedium text-primary tracking-tight">
                    <Wrench size={20} />
                    Maintenance Repair Log
                  </h2>
                  <p className="mt-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-500">
                    Log the issue, choose the asset, and assign it.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-500 transition-all hover:bg-slate-100"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleCreateLog} className="overflow-y-auto flex-1 space-y-4 p-5">
                {formError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 flex items-center gap-2">
                    <AlertCircle size={14} />
                    {formError}
                  </div>
                )}

                {isLoadingOptions ? (
                  <div className="flex items-center justify-center py-12 text-slate-400">
                    <Loader2 size={20} className="animate-spin mr-2" /> Loading form data...
                  </div>
                ) : (
                  <>
                    <div className="grid gap-4 md:grid-cols-2">
                      <label className="space-y-2">
                        <span className="text-xs font-pmedium uppercase tracking-widest text-slate-500">Asset *</span>
                        <select
                          required
                          value={formState.assetId}
                          onChange={(e) => handleAssetSelect(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                        >
                          <option value="">Select asset</option>
                          {assetOptions.map((asset) => (
                            <option key={asset._id} value={asset._id}>
                              {asset.name} ({asset.assetCode})
                            </option>
                          ))}
                        </select>
                      </label>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-2">
                          <span className="text-xs font-pmedium uppercase tracking-widest text-slate-500">Asset Code</span>
                          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700">
                            {formState.assetCode || "Auto"}
                          </div>
                        </div>
                        <div className="space-y-2">
                          <span className="text-xs font-pmedium uppercase tracking-widest text-slate-500">Department</span>
                          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700">
                            Maintenance
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      <label className="space-y-2">
                        <span className="text-xs font-pmedium uppercase tracking-widest text-slate-500">Issue Type *</span>
                        <select
                          required
                          value={formState.issueType}
                          onChange={(e) => setFormState((prev) => ({ ...prev, issueType: e.target.value }))}
                          className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                        >
                          {ISSUE_TYPES.map((type) => (
                            <option key={type} value={type}>{type}</option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-2">
                        <span className="text-xs font-pmedium uppercase tracking-widest text-slate-500">Assign To</span>
                        <input
                          type="text"
                          value={formState.assignedTo}
                          onChange={(e) => setFormState((prev) => ({ ...prev, assignedTo: e.target.value }))}
                          placeholder="Technician name"
                          className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                        />
                      </label>
                    </div>

                    <label className="block space-y-2">
                      <span className="text-xs font-pmedium uppercase tracking-widest text-slate-500">Issue Description *</span>
                      <textarea
                        required
                        rows={4}
                        value={formState.issueDescription}
                        onChange={(e) => setFormState((prev) => ({ ...prev, issueDescription: e.target.value }))}
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                        placeholder="Describe the AC issue, electrical fault, furniture damage, or any maintenance problem..."
                      />
                    </label>

                    <label className="block space-y-2">
                      <span className="text-xs font-pmedium uppercase tracking-widest text-slate-500">Notes</span>
                      <textarea
                        rows={2}
                        value={formState.notes}
                        onChange={(e) => setFormState((prev) => ({ ...prev, notes: e.target.value }))}
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                        placeholder="Optional internal note"
                      />
                    </label>
                  </>
                )}

                <div className="flex gap-3 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setIsFormOpen(false)}
                    className="flex flex-1 items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-4 font-pmedium text-slate-700 shadow-sm transition-all hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button data-readonly-write
                    type="submit"
                    disabled={isLoadingOptions || isSaving}
                    className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-blue-600 py-4 font-pmedium text-white shadow-sm transition-all hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {isSaving ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />}
                    {isSaving ? "Saving..." : "Submit Repair Log"}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <ExportReportModal
        isOpen={showExportModal}
        onClose={() => setShowExportModal(false)}
        title="Export Repair Logs"
        subtitle="Select format and date range to export."
        department="Maintenance"
        category="RepairLogs"
        sourceRef="maintenance-repair-logs"
        reportTitle="Maintenance Repair Logs"
        defaultDataWindow="Monthly"
        onExport={handleExportReport}
      />
    </>
  );
}
