import { useEffect, useMemo, useState, type FormEvent } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import {
  CheckCircle2,
  Clock3,
  Plus,
  X,
  AlertCircle,
  Wrench,
  FileText,
  Eye,
  Bell,
  Loader2,
  Calendar,
} from "lucide-react";
import {
  getMaintenanceSchedules,
  createMaintenanceSchedule,
  completeMaintenanceSchedule,
  getMaintenanceOptions,
} from "../../services/maintenance";
import PageShell from "@/components/page/PageShell";
import ModuleHeader from "@/components/page/ModuleHeader";
import MetricCardGrid, { type MetricCard } from "@/components/page/MetricCardGrid";
import DataTable, { type DataColumn } from "@/components/page/DataTable";
import FilterSelect from "@/components/page/FilterSelect";
import UnitScopeSelector, {
  useUnitScopeOptions,
  type UnitScope,
} from "../../components/UnitScopeSelector";
import { isFounderScopeRole } from "../../utils/unitScopeReads";

type MaintenanceSchedule = {
  _id?: string;
  scheduleId?: string;
  recordId?: string;
  id?: string;
  scheduleCode?: string;
  assetId?: string;
  assetCode?: string;
  assetName?: string;
  assetCategory?: string;
  departmentId?: string;
  department?: string;
  maintenanceType?: string;
  type?: string;
  frequency?: string;
  lastServiceDate?: string;
  nextServiceDate?: string;
  technician?: string;
  notes?: string;
  enableReminders?: boolean;
  currentStatus?: "Scheduled" | "Due Soon" | "Overdue" | "Completed";
  status?: "Scheduled" | "Due Soon" | "Overdue" | "Completed";
  history?: { date: string; note: string; actionType: string; performedBy?: string }[];
  createdAt?: string;
  updatedAt?: string;
};

type FormData = {
  assetId: string;
  assetCode: string;
  assetName: string;
  assetCategory: string;
  maintenanceType: string;
  frequency: string;
  technician: string;
  nextServiceDate: string;
  lastServiceDate: string;
  notes: string;
  enableReminders: boolean;
};

function formatDateDisplay(dateStr?: string) {
  if (!dateStr || dateStr === "--") return "--";
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
}

const STATUSES = ["Scheduled", "Due Soon", "Overdue", "Completed"] as const;

export type AmcModulePage = "schedules" | "alerts";

const MODULE_TABS: Array<{ id: AmcModulePage; label: string; icon: typeof Wrench; subtitle: string; emptyText: string }> = [
  { id: "schedules", label: "Master AMC Schedule", icon: Calendar, subtitle: "Every preventive servicing plan with its frequency, technician, and next due date.", emptyText: "No AMC schedules yet." },
  { id: "alerts", label: "Upcoming Alerts", icon: Bell, subtitle: "Services that are due soon or already overdue.", emptyText: "No services are due soon or overdue." },
];

function getStatusBadge(status?: string) {
  const s = status || "Scheduled";
  const base =
    "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-pmedium uppercase tracking-widest";

  if (s === "Scheduled") {
    return (
      <span className={`${base} bg-emerald-50 text-emerald-700`}>
        <CheckCircle2 className="w-3 h-3" />
        Scheduled
      </span>
    );
  }
  if (s === "Due Soon") {
    return (
      <span className={`${base} bg-amber-50 text-amber-700`}>
        <Clock3 className="w-3 h-3" />
        Due Soon
      </span>
    );
  }
  if (s === "Overdue") {
    return (
      <span className={`${base} bg-red-50 text-red-700`}>
        <AlertCircle className="w-3 h-3" />
        Overdue
      </span>
    );
  }
  if (s === "Completed") {
    return (
      <span className={`${base} bg-blue-50 text-blue-700`}>
        <CheckCircle2 className="w-3 h-3" />
        Completed
      </span>
    );
  }
  return <span className={`${base} bg-slate-50 text-slate-700`}>{s}</span>;
}

function getFrequencyBadge(freq?: string) {
  const base = "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[9px] font-pmedium uppercase tracking-widest";
  switch (freq) {
    case "Monthly": return <span className={`${base} bg-indigo-50 text-indigo-700`}>Monthly</span>;
    case "Quarterly": return <span className={`${base} bg-violet-50 text-violet-700`}>Quarterly</span>;
    case "Half-Yearly": return <span className={`${base} bg-sky-50 text-sky-700`}>Half-Yearly</span>;
    case "Yearly": return <span className={`${base} bg-teal-50 text-teal-700`}>Yearly</span>;
    default: return <span className={`${base} bg-slate-50 text-slate-600`}>{freq || "--"}</span>;
  }
}

const initialFormData: FormData = {
  assetId: "",
  assetCode: "",
  assetName: "",
  assetCategory: "",
  maintenanceType: "",
  frequency: "Monthly",
  technician: "",
  nextServiceDate: "",
  lastServiceDate: "",
  notes: "",
  enableReminders: true,
};

export default function AMCMaintenanceSchedulerPage({
  modulePage,
}: {
  modulePage?: AmcModulePage;
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [activeTab, setActiveTab] = useState<AmcModulePage>(modulePage || "schedules");
  const [searchQuery, setSearchQuery] = useState("");
  const [deptFilter, setDeptFilter] = useState("All Departments");
  const [statusFilter, setStatusFilter] = useState("All Statuses");

  const [schedules, setSchedules] = useState<MaintenanceSchedule[]>([]);
  const [unitScope, setUnitScope] = useState<UnitScope>("current");
  const { units: accessibleUnits, activeUnitId } = useUnitScopeOptions();
  const canScopeUnits = isFounderScopeRole();
  const scopeParams =
    canScopeUnits && unitScope !== "current"
      ? { workspaceId: unitScope }
      : {};

  const [selectedSchedule, setSelectedSchedule] = useState<MaintenanceSchedule | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formData, setFormData] = useState<FormData>(initialFormData);
  const [formErrors, setFormErrors] = useState<Partial<Record<keyof FormData, string>>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [formOptions, setFormOptions] = useState<{ assets: any[]; members: any[] }>({ assets: [], members: [] });
  const [loadingOptions, setLoadingOptions] = useState(false);

  useEffect(() => {
    if (!modulePage) return;
    setActiveTab(modulePage);
    setStatusFilter("All Statuses");
  }, [modulePage]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const data = await getMaintenanceSchedules({ limit: 200, ...scopeParams });
        const list = data?.schedules ?? data ?? [];
        if (!active) return;
        setSchedules(Array.isArray(list) ? list : []);
      } catch (e: any) {
        if (!active) return;
        setError(e?.response?.data?.message || e?.message || "Unable to load AMC schedules");
        setSchedules([]);
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [unitScope, canScopeUnits, accessibleUnits.length, activeUnitId]);

  const availableDepartments = useMemo(() => {
    const set = new Set<string>();
    schedules.forEach((s) => {
      const dept = s.department || "";
      if (dept) set.add(dept);
    });
    return ["All Departments", ...Array.from(set).sort()];
  }, [schedules]);

  const availableStatuses = useMemo(() => {
    const set = new Set<string>();
    schedules.forEach((s) => {
      const st = s.currentStatus || s.status || "";
      if (st && (activeTab !== "alerts" || st === "Due Soon" || st === "Overdue")) set.add(st);
    });
    return ["All Statuses", ...Array.from(set).sort()];
  }, [activeTab, schedules]);

  const filteredSchedules = useMemo(() => {
    const normalized = searchQuery.trim().toLowerCase();
    return schedules.filter((s) => {
      const st = s.currentStatus || s.status || "";

      const matchesSearch =
        !normalized ||
        [s.scheduleCode, s.assetCode, s.assetName, s.department, s.maintenanceType, s.type, s.frequency, s.technician, st, s.notes]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(normalized));

      const matchesDept = deptFilter === "All Departments" || s.department === deptFilter;
      const matchesStatus = statusFilter === "All Statuses" || st === statusFilter;

      if (activeTab === "alerts") {
        return matchesSearch && matchesDept && matchesStatus && (st === "Due Soon" || st === "Overdue");
      }

      return matchesSearch && matchesDept && matchesStatus;
    });
  }, [activeTab, deptFilter, statusFilter, searchQuery, schedules]);

  const stats = useMemo(() => {
    const total = schedules.length;
    const dueSoon = schedules.filter((s) => (s.currentStatus || s.status) === "Due Soon").length;
    const overdue = schedules.filter((s) => (s.currentStatus || s.status) === "Overdue").length;
    const healthy = schedules.filter((s) => (s.currentStatus || s.status) === "Scheduled").length;
    const completed = schedules.filter((s) => (s.currentStatus || s.status) === "Completed").length;
    return { total, dueSoon, overdue, healthy, completed };
  }, [schedules]);

  const handleSelectSchedule = (schedule: MaintenanceSchedule) => {
    setSelectedSchedule(schedule);
  };

  const handleCloseDetail = () => {
    setSelectedSchedule(null);
  };

  const handleOpenCreate = async () => {
    setShowCreateModal(true);
    setFormData(initialFormData);
    setFormErrors({});
    setLoadingOptions(true);
    const opts = await getMaintenanceOptions();
    setFormOptions(opts);
    setLoadingOptions(false);
  };

  const handleCloseCreate = () => {
    setShowCreateModal(false);
  };

  const validateForm = (): boolean => {
    const errors: Partial<Record<keyof FormData, string>> = {};
    if (!formData.assetId) errors.assetId = "Asset is required";
    if (!formData.maintenanceType.trim()) errors.maintenanceType = "Maintenance type is required";
    if (!formData.frequency) errors.frequency = "Frequency is required";
    if (!formData.technician.trim()) errors.technician = "Technician is required";
    if (!formData.nextServiceDate) errors.nextServiceDate = "Next service date is required";
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsSaving(true);
    try {
      await createMaintenanceSchedule(formData);
      toast.success("AMC schedule created successfully");
      setShowCreateModal(false);
      const data = await getMaintenanceSchedules({ limit: 200, ...scopeParams });
      setSchedules(Array.isArray(data?.schedules ?? data ?? []) ? (data?.schedules ?? data ?? []) : []);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to create schedule");
    } finally {
      setIsSaving(false);
    }
  };

  const handleComplete = async (schedule: MaintenanceSchedule) => {
    const id = schedule._id || schedule.scheduleId || schedule.recordId || schedule.id;
    if (!id) return;
    setIsUpdating(true);
    try {
      await completeMaintenanceSchedule(id, { note: `Service completed by ${formData.technician || "System"}.` });
      toast.success("Service marked as completed");
      const data = await getMaintenanceSchedules({ limit: 200, ...scopeParams });
      setSchedules(Array.isArray(data?.schedules ?? data ?? []) ? (data?.schedules ?? data ?? []) : []);
      setSelectedSchedule(null);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to complete service");
    } finally {
      setIsUpdating(false);
    }
  };

  const getScheduleId = (s: MaintenanceSchedule) => s._id || s.scheduleId || s.recordId || s.id || "";

  const activeTabMeta = MODULE_TABS.find((tab) => tab.id === activeTab) || MODULE_TABS[0];
  const alertCount = stats.dueSoon + stats.overdue;
  const share = (value: number) => (stats.total ? Math.round((value / stats.total) * 100) : 0);
  const summaryCards: MetricCard[] = [
    { label: "Total AMCs", value: loading ? "--" : stats.total, note: "All servicing plans", icon: Wrench, tone: "slate" },
    { label: "Scheduled", value: loading ? "--" : stats.healthy, note: "On track", icon: CheckCircle2, tone: "emerald", progress: share(stats.healthy) },
    { label: "Due Soon", value: loading ? "--" : stats.dueSoon, note: "Service date is close", icon: Clock3, tone: "amber", progress: share(stats.dueSoon) },
    { label: "Overdue", value: loading ? "--" : stats.overdue, note: "Service date has passed", icon: AlertCircle, tone: "rose", progress: share(stats.overdue) },
    { label: "Completed", value: loading ? "--" : stats.completed, note: "Plans marked completed", icon: CheckCircle2, tone: "blue", progress: share(stats.completed) },
  ];
  const isFiltered = Boolean(searchQuery) || deptFilter !== "All Departments" || statusFilter !== "All Statuses";

  const columns: DataColumn<MaintenanceSchedule>[] = [
    {
      key: "asset",
      header: "Schedule & Asset",
      render: (s) => (
        <>
          <span className="text-[10px] text-[#2563EB]">{s.scheduleCode || getScheduleId(s)}</span>
          <p className="text-slate-800">{s.assetName || "--"}</p>
          <p className="mt-0.5 text-[10px] text-slate-400">{s.department || "--"}</p>
        </>
      ),
    },
    {
      key: "type",
      header: "Maintenance Type",
      render: (s) => (
        <>
          {s.maintenanceType || s.type || "--"}
          {s.assetCategory ? <p className="mt-0.5 text-[10px] text-slate-400">{s.assetCategory}</p> : null}
        </>
      ),
    },
    { key: "frequency", header: "Frequency", render: (s) => getFrequencyBadge(s.frequency) },
    { key: "technician", header: "Technician", render: (s) => s.technician || "--" },
    { key: "last", header: "Last Serviced", render: (s) => formatDateDisplay(s.lastServiceDate) },
    {
      key: "next",
      header: "Next Service Due",
      render: (s) => {
        const st = s.currentStatus || s.status;
        return (
          <span className={`inline-flex items-center gap-1.5 ${st === "Overdue" ? "text-red-600" : st === "Due Soon" ? "text-amber-600" : "text-slate-800"}`}>
            <Calendar size={13} /> {formatDateDisplay(s.nextServiceDate)}
          </span>
        );
      },
    },
    { key: "status", header: "Status", className: "text-center", render: (s) => getStatusBadge(s.currentStatus || s.status || "Scheduled") },
  ];

  return (
    <>
      <PageShell>
          <ModuleHeader
            tourId="amc-scheduler-header"
            icon={modulePage ? activeTabMeta.icon : Wrench}
            title={modulePage ? activeTabMeta.label : "AMC Maintenance Scheduler"}
            subtitle={activeTabMeta.subtitle}
            actions={
              canScopeUnits ? (
                <UnitScopeSelector tourId="amc-scheduler-page-unit-scope" value={unitScope} onChange={setUnitScope} allowAllUnits={false} />
              ) : null
            }
          />

          {error ? (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[12px] font-pmedium text-red-600">
              <span>{error}</span>
            </div>
          ) : null}

          {!modulePage ? (
            <div data-tour="amc-scheduler-tabs" data-active-tab={activeTab} className="tab-strip flex flex-wrap gap-1.5 rounded-2xl border border-slate-100 bg-white p-1 shadow-sm">
              {MODULE_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => { setActiveTab(tab.id); setStatusFilter("All Statuses"); }}
                  className={`flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2 text-[10px] font-pmedium uppercase tracking-widest transition-all ${
                    activeTab === tab.id
                      ? "bg-[#2563EB] text-white shadow-sm"
                      : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                  {tab.id === "alerts" && alertCount > 0 ? (
                    <span className="rounded-full bg-red-500 px-2 py-0.5 text-[9px] text-white">{alertCount}</span>
                  ) : null}
                </button>
              ))}
            </div>
          ) : null}

          <MetricCardGrid tourId="amc-scheduler-stats" cards={summaryCards} columns={5} />

          <DataTable
            key={activeTab}
            tableTourId="amc-scheduler-table"
            searchTourId="amc-scheduler-search"
            rowActionsTourId="amc-scheduler-row-actions"
            columns={columns}
            rows={filteredSchedules}
            rowKey={(s) => getScheduleId(s) || s.scheduleCode || s.assetCode || ""}
            loading={loading}
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search asset, code, technician..."
            emptyText={isFiltered ? "No schedules match the current search and filters." : activeTabMeta.emptyText}
            emptyIcon={activeTabMeta.icon}
            filters={
              <>
                <FilterSelect data-tour="amc-scheduler-department-filter" aria-label="Filter by department" value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)}>
                  {availableDepartments.map((d) => <option key={d} value={d}>{d}</option>)}
                </FilterSelect>
                <FilterSelect data-tour="amc-scheduler-status-filter" aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                  {availableStatuses.map((s) => <option key={s} value={s}>{s}</option>)}
                </FilterSelect>
              </>
            }
            toolbarActions={
              <button type="button" data-tour="amc-scheduler-add-btn" onClick={handleOpenCreate} className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#2563EB] px-4 py-2.5 text-[10px] font-pmedium text-white shadow-sm transition-all hover:bg-blue-700 active:scale-95">
                <Plus size={13} strokeWidth={3} /> Add AMC schedule
              </button>
            }
            actions={(s) => (
              <button type="button" onClick={() => handleSelectSchedule(s)} title="View schedule" aria-label={`View schedule ${s.scheduleCode || s.assetName || ""}`} className="rounded-lg bg-slate-100 p-1.5 text-slate-600 transition-all hover:bg-blue-100 hover:text-blue-700">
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
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div
              className="relative w-full sm:max-w-2xl bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl max-h-[85dvh] flex flex-col overflow-hidden"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
            >
              <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white flex-shrink-0">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4" />
                  <span className="text-xs font-pmedium uppercase tracking-widest">
                    {selectedSchedule.scheduleCode || "Schedule Detail"}
                  </span>
                </div>
                <button type="button" onClick={handleCloseDetail} className="p-1 rounded-lg hover:bg-white/10 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-5">
                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4">
                    <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-500 mb-1">Asset</p>
                    <p className="font-bold text-slate-900">{selectedSchedule.assetName || "--"}</p>
                    <p className="text-[10px] text-slate-500">{selectedSchedule.assetCode || ""}</p>
                    {selectedSchedule.assetCategory ? (
                      <p className="text-[9px] font-bold text-slate-500 uppercase mt-1">{selectedSchedule.assetCategory}</p>
                    ) : null}
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4">
                    <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-500 mb-1">Department</p>
                    <p className="font-bold text-slate-900">{selectedSchedule.department || "--"}</p>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4">
                    <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-500 mb-1">Maintenance Type</p>
                    <p className="font-bold text-slate-900">{selectedSchedule.maintenanceType || selectedSchedule.type || "--"}</p>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4">
                    <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-500 mb-1">Frequency</p>
                    <p className="font-bold text-slate-900">{selectedSchedule.frequency || "--"}</p>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4">
                    <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-500 mb-1">Technician</p>
                    <p className="font-bold text-slate-900">{selectedSchedule.technician || "--"}</p>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4">
                    <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-500 mb-1">Status</p>
                    <div className="mt-1">{getStatusBadge(selectedSchedule.currentStatus || selectedSchedule.status)}</div>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4">
                    <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-500 mb-1">Last Serviced</p>
                    <p className="font-bold text-slate-900">{formatDateDisplay(selectedSchedule.lastServiceDate)}</p>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4">
                    <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-500 mb-1">Next Service Due</p>
                    <p className={`font-bold ${
                      (selectedSchedule.currentStatus || selectedSchedule.status) === "Overdue" ? "text-red-600" :
                      (selectedSchedule.currentStatus || selectedSchedule.status) === "Due Soon" ? "text-amber-600" : "text-slate-900"
                    }`}>
                      {formatDateDisplay(selectedSchedule.nextServiceDate)}
                    </p>
                  </div>
                </div>

                {selectedSchedule.notes ? (
                  <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4">
                    <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-500 mb-1">Notes</p>
                    <p className="text-sm text-slate-700">{selectedSchedule.notes}</p>
                  </div>
                ) : null}

                {Array.isArray(selectedSchedule.history) && selectedSchedule.history.length > 0 ? (
                  <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4">
                    <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-500 mb-2">Service History</p>
                    <div className="space-y-2">
                      {selectedSchedule.history.map((h, idx) => (
                        <div key={idx} className="flex items-start gap-2 text-xs">
                          <div className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5 flex-shrink-0" />
                          <div>
                            <p className="font-bold text-slate-800">{h.note}</p>
                            <p className="text-[10px] text-slate-500">{h.date} {h.performedBy ? `by ${h.performedBy}` : ""}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="flex items-center justify-between px-6 py-4 border-t border-slate-100 bg-slate-50/50 flex-shrink-0">
                <button
                  type="button"
                  onClick={handleCloseDetail}
                  className="px-4 py-2 text-xs font-pmedium uppercase tracking-wider text-slate-600 hover:text-slate-900 transition-colors"
                >
                  Close
                </button>
                {(selectedSchedule.currentStatus || selectedSchedule.status) !== "Completed" ? (
                  <button
                    type="button"
                    onClick={() => handleComplete(selectedSchedule)}
                    disabled={isUpdating}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-emerald-600 text-white rounded-xl text-xs font-pmedium uppercase tracking-wider hover:bg-emerald-700 disabled:opacity-50 transition-colors shadow-sm"
                  >
                    {isUpdating ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                    {isUpdating ? "Completing..." : "Complete Service"}
                  </button>
                ) : null}
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* ─── Create Schedule Modal ───────────────────────────────────────── */}
      <AnimatePresence>
        {showCreateModal ? (
          <motion.div
            key="create-modal"
            className="fixed inset-0 z-[150] flex items-end sm:items-center justify-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div
              className="relative w-full sm:max-w-2xl bg-white rounded-[2.5rem] shadow-2xl max-h-[85dvh] flex flex-col overflow-hidden border border-white/70"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
            >
              <div className="flex items-start justify-between gap-4 border-b border-slate-100 bg-slate-50/70 px-6 py-5 shrink-0">
                <div>
                  <h2 className="flex items-center gap-2 text-xl font-pmedium text-primary tracking-tight">
                    <Calendar size={20} />
                    Add AMC Schedule
                  </h2>
                  <p className="mt-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-500">
                    Create a preventive servicing schedule for an asset
                  </p>
                </div>
                <button type="button" onClick={handleCloseCreate} className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-500 transition-all hover:bg-slate-100">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {loadingOptions ? (
                <div className="flex-1 flex items-center justify-center p-12">
                  <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
                </div>
              ) : (
                <form onSubmit={handleCreateSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
                  {Object.keys(formErrors).length > 0 ? (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700">
                      Please fill in all required fields.
                    </div>
                  ) : null}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2">
                      <label className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500 mb-1.5 block">Asset *</label>
                      <select
                        className={`w-full px-4 py-2.5 bg-white border rounded-xl text-xs font-bold text-slate-700 outline-none ${
                          formErrors.assetId ? "border-rose-300" : "border-slate-200"
                        }`}
                        value={formData.assetId}
                        onChange={(e) => {
                          const asset = formOptions.assets.find((a: any) => a._id === e.target.value);
                          setFormData({
                            ...formData,
                            assetId: e.target.value,
                            assetCode: asset?.assetCode || asset?.code || "",
                            assetName: asset?.assetName || asset?.name || "",
                            assetCategory: asset?.assetCategory || asset?.category || "",
                          });
                          if (formErrors.assetId) setFormErrors({ ...formErrors, assetId: undefined });
                        }}
                      >
                        <option value="">Select asset...</option>
                        {formOptions.assets.map((a: any) => (
                          <option key={a._id} value={a._id}>
                            {a.assetName || a.name || a.assetCode || a.code}
                          </option>
                        ))}
                      </select>
                      {formErrors.assetId ? <p className="text-[10px] font-pmedium text-rose-500 mt-1">{formErrors.assetId}</p> : null}
                    </div>

                    <div>
                      <label className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500 mb-1.5 block">Maintenance Type *</label>
                      <input
                        type="text"
                        className={`w-full px-4 py-2.5 bg-white border rounded-xl text-xs font-bold text-slate-700 outline-none ${
                          formErrors.maintenanceType ? "border-rose-300" : "border-slate-200"
                        }`}
                        placeholder="e.g. HVAC, Electrical"
                        value={formData.maintenanceType}
                        onChange={(e) => {
                          setFormData({ ...formData, maintenanceType: e.target.value });
                          if (formErrors.maintenanceType) setFormErrors({ ...formErrors, maintenanceType: undefined });
                        }}
                      />
                      {formErrors.maintenanceType ? <p className="text-[10px] font-pmedium text-rose-500 mt-1">{formErrors.maintenanceType}</p> : null}
                    </div>

                    <div>
                      <label className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500 mb-1.5 block">Frequency *</label>
                      <select
                        className={`w-full px-4 py-2.5 bg-white border rounded-xl text-xs font-bold text-slate-700 outline-none ${
                          formErrors.frequency ? "border-rose-300" : "border-slate-200"
                        }`}
                        value={formData.frequency}
                        onChange={(e) => {
                          setFormData({ ...formData, frequency: e.target.value });
                          if (formErrors.frequency) setFormErrors({ ...formErrors, frequency: undefined });
                        }}
                      >
                        <option value="Monthly">Monthly</option>
                        <option value="Quarterly">Quarterly</option>
                        <option value="Half-Yearly">Half-Yearly</option>
                        <option value="Yearly">Yearly</option>
                      </select>
                      {formErrors.frequency ? <p className="text-[10px] font-pmedium text-rose-500 mt-1">{formErrors.frequency}</p> : null}
                    </div>

                    <div>
                      <label className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500 mb-1.5 block">Technician *</label>
                      <input
                        type="text"
                        className={`w-full px-4 py-2.5 bg-white border rounded-xl text-xs font-bold text-slate-700 outline-none ${
                          formErrors.technician ? "border-rose-300" : "border-slate-200"
                        }`}
                        placeholder="Technician name"
                        value={formData.technician}
                        onChange={(e) => {
                          setFormData({ ...formData, technician: e.target.value });
                          if (formErrors.technician) setFormErrors({ ...formErrors, technician: undefined });
                        }}
                      />
                      {formErrors.technician ? <p className="text-[10px] font-pmedium text-rose-500 mt-1">{formErrors.technician}</p> : null}
                    </div>

                    <div>
                      <label className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500 mb-1.5 block">Next Service Date *</label>
                      <input
                        type="date"
                        className={`w-full px-4 py-2.5 bg-white border rounded-xl text-xs font-bold text-slate-700 outline-none ${
                          formErrors.nextServiceDate ? "border-rose-300" : "border-slate-200"
                        }`}
                        value={formData.nextServiceDate}
                        onChange={(e) => {
                          setFormData({ ...formData, nextServiceDate: e.target.value });
                          if (formErrors.nextServiceDate) setFormErrors({ ...formErrors, nextServiceDate: undefined });
                        }}
                      />
                      {formErrors.nextServiceDate ? <p className="text-[10px] font-pmedium text-rose-500 mt-1">{formErrors.nextServiceDate}</p> : null}
                    </div>

                    <div>
                      <label className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500 mb-1.5 block">Last Service Date</label>
                      <input
                        type="date"
                        className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none"
                        value={formData.lastServiceDate}
                        onChange={(e) => setFormData({ ...formData, lastServiceDate: e.target.value })}
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500 mb-1.5 block">Notes</label>
                      <textarea
                        className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none resize-none"
                        rows={2}
                        placeholder="Optional notes..."
                        value={formData.notes}
                        onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      />
                    </div>

                    <div className="sm:col-span-2 flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="enableReminders"
                        className="rounded border-slate-300"
                        checked={formData.enableReminders}
                        onChange={(e) => setFormData({ ...formData, enableReminders: e.target.checked })}
                      />
                      <label htmlFor="enableReminders" className="text-xs font-bold text-slate-600 cursor-pointer">
                        Enable reminders
                      </label>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={handleCloseCreate}
                      className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-6 py-3 font-pmedium text-slate-700 shadow-sm transition-all hover:bg-slate-50 text-xs uppercase tracking-wider"
                    >
                      Cancel
                    </button>
                    <button data-readonly-write
                      type="submit"
                      disabled={isSaving}
                      className="inline-flex items-center gap-1.5 px-6 py-3 bg-blue-600 text-white rounded-2xl text-xs font-pmedium uppercase tracking-wider hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed shadow-sm transition-colors"
                    >
                      {isSaving ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Plus className="w-4 h-4" />
                      )}
                      {isSaving ? "Creating..." : "Create Schedule"}
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
