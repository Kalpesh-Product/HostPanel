import { useEffect, useMemo, useState, type FormEvent } from "react";
import { motion, AnimatePresence } from "framer-motion";
import PageShell from "@/components/page/PageShell";
import ModuleHeader from "@/components/page/ModuleHeader";
import MetricCardGrid, { type MetricCard } from "@/components/page/MetricCardGrid";
import DataTable, { type DataColumn } from "@/components/page/DataTable";
import FilterSelect from "@/components/page/FilterSelect";
import { toast } from "sonner";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Clock,
  Key,
  Package2,
  ShieldCheck,
  User,
  Users,
  X,
  Loader2,
} from "lucide-react";
import { getAssets, updateAsset } from "../../services/assets";
import { getWorkspaceMembers } from "../../services/auth";

const SOFTWARE_CATEGORY = "Software";

function normalizeText(value?: string) {
  return String(value || "").trim().toLowerCase();
}

function formatTitle(value?: string) {
  return String(value || "")
    .trim()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function parseDate(value?: string) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function getDaysUntil(dateValue?: string) {
  const date = parseDate(dateValue);
  if (!date) return null;
  return Math.ceil((date.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

function getExpiryState(asset: any) {
  const days = getDaysUntil(asset.expiryDate || asset.warrantyExpiry);
  if (days === null) return { label: "No expiry", tone: "neutral" as const };
  if (days < 0) return { label: "Expired", tone: "danger" as const };
  if (days <= 30) return { label: "Expiring Soon", tone: "warning" as const };
  return { label: "Valid", tone: "success" as const };
}

function getStatusTone(status?: string) {
  const s = normalizeText(status);
  if (s === "active") return "bg-green-50 text-green-700 border-green-200";
  if (s === "maintenance") return "bg-amber-50 text-amber-700 border-amber-200";
  if (s === "decommissioned") return "bg-slate-100 text-slate-500 border-slate-200";
  return "bg-slate-50 text-slate-600 border-slate-200";
}

function getExpiryTone(tone: string) {
  if (tone === "danger") return "bg-red-50 text-red-700 border-red-200";
  if (tone === "warning") return "bg-amber-50 text-amber-700 border-amber-200";
  if (tone === "success") return "bg-green-50 text-green-700 border-green-200";
  return "bg-slate-50 text-slate-600 border-slate-200";
}

function getAssignmentLabel(asset: any) {
  if (asset.assignedToUserId) return asset.assignedTo || "Employee";
  if (asset.assignedToDepartment && asset.assignedToRole)
    return `${formatTitle(asset.assignedToDepartment)} · ${formatTitle(asset.assignedToRole)}`;
  if (asset.assignedToDepartment) return formatTitle(asset.assignedToDepartment);
  if (asset.assignedToRole) return formatTitle(asset.assignedToRole);
  return asset.assignedTo || "Unassigned";
}

const DEFAULT_AUDIENCE_OPTIONS = [
  { value: "department", label: "Department" },
  { value: "role", label: "Role" },
  { value: "employee", label: "Employee" },
];

export default function SystemAccessManagementPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("All Departments");
  const [roleFilter, setRoleFilter] = useState("All Roles");
  const [statusFilter, setStatusFilter] = useState("All Status");
  const [assets, setAssets] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [assignmentForm, setAssignmentForm] = useState({
    assetId: "",
    targetDepartment: "",
    targetAudience: "department",
    targetRole: "Manager",
    targetEmployeeId: "",
    notes: "",
  });

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const [assetsRes, membersRes] = await Promise.all([
          getAssets(),
          getWorkspaceMembers(),
        ]);

        if (!active) return;

        const nextAssets = Array.isArray(assetsRes?.assets ?? assetsRes) ? (assetsRes?.assets ?? assetsRes) : [];
        const nextMembers = Array.isArray(membersRes?.data?.members ?? membersRes?.members ?? membersRes)
          ? (membersRes?.data?.members ?? membersRes?.members ?? membersRes)
          : [];

        setAssets(nextAssets);
        setMembers(nextMembers);
      } catch (e: any) {
        if (!active) return;
        setError(e?.response?.data?.message || e?.message || "Unable to load system access records");
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, []);

  const softwareAssets = useMemo(
    () => assets.filter((a) => normalizeText(a.category) === normalizeText(SOFTWARE_CATEGORY)),
    [assets],
  );

  const departmentOptions = useMemo(() => {
    const set = new Set<string>();
    softwareAssets.forEach((a) => {
      if (a.department) set.add(formatTitle(a.department));
      if (a.assignedToDepartment) set.add(formatTitle(a.assignedToDepartment));
    });
    members.forEach((m) => {
      if (Array.isArray(m.departments)) m.departments.forEach((d: string) => set.add(formatTitle(d)));
    });
    return ["All Departments", ...Array.from(set).sort()];
  }, [softwareAssets, members]);

  const roleOptions = useMemo(() => {
    const set = new Set(["Manager", "Employee", "Admin", "Owner", "Super Admin"]);
    members.forEach((m) => {
      const r = m.role ? formatTitle(m.role) : "";
      if (r) set.add(r);
    });
    return ["All Roles", ...Array.from(set)];
  }, [members]);

  const expiringSoonCount = useMemo(
    () => softwareAssets.filter((a) => getExpiryState(a).tone === "warning").length,
    [softwareAssets],
  );

  const expiredCount = useMemo(
    () => softwareAssets.filter((a) => getExpiryState(a).tone === "danger").length,
    [softwareAssets],
  );

  const assignedCount = useMemo(
    () => softwareAssets.filter((a) => Boolean(a.assignedToUserId || a.assignedToDepartment || a.assignedToRole || a.assignedTo)).length,
    [softwareAssets],
  );

  const displayedAssets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return softwareAssets.filter((a) => {
      const matchesDept = departmentFilter === "All Departments" || formatTitle(a.department) === departmentFilter || formatTitle(a.assignedToDepartment) === departmentFilter;
      const matchesRole = roleFilter === "All Roles" || formatTitle(a.assignedToRole) === roleFilter;
      const matchesStatus = statusFilter === "All Status" || formatTitle(a.status) === statusFilter;
      const matchesSearch = !q || [a.name, a.assetCode, a.department, a.assignedTo, a.assignedToDepartment, a.assignedToRole, a.serialNumber]
        .filter(Boolean).some((v) => String(v).toLowerCase().includes(q));
      return matchesDept && matchesRole && matchesStatus && matchesSearch;
    });
  }, [softwareAssets, departmentFilter, roleFilter, statusFilter, searchQuery]);

  const selectableAssets = useMemo(
    () => softwareAssets.filter((a) => normalizeText(a.status) !== "decommissioned"),
    [softwareAssets],
  );

  const employeeOptions = useMemo(() => {
    return members
      .map((m) => ({
        value: String(m.userId || m.id || m._id || "").trim(),
        label: m.fullName || m.name || `${m.firstName || ""} ${m.lastName || ""}`.trim(),
        role: formatTitle(m.role),
        departments: Array.isArray(m.departments) ? m.departments.map(formatTitle) : [],
      }))
      .filter((e) => e.value && e.label);
  }, [members]);

  const selectableEmployees = useMemo(() => {
    if (!assignmentForm.targetDepartment) return employeeOptions;
    return employeeOptions.filter((e) => e.departments.includes(assignmentForm.targetDepartment));
  }, [assignmentForm.targetDepartment, employeeOptions]);

  const openModal = (asset: any = null) => {
    setAssignmentForm({
      assetId: asset?.id || asset?._id || asset?.recordId || "",
      targetDepartment: asset?.department ? formatTitle(asset.department) : departmentOptions[1] || "",
      targetAudience: "department",
      targetRole: "Manager",
      targetEmployeeId: "",
      notes: "",
    });
    setIsModalOpen(true);
  };

  const handleProvision = async (e: FormEvent) => {
    e.preventDefault();
    if (!assignmentForm.assetId) return;

    setIsSaving(true);
    setError("");

    const selectedAsset = softwareAssets.find((a) => String(a.id || a._id) === String(assignmentForm.assetId));
    if (!selectedAsset) {
      setError("Select a valid software asset");
      setIsSaving(false);
      return;
    }

    const selectedEmployee = assignmentForm.targetAudience === "employee"
      ? selectableEmployees.find((e) => e.value === assignmentForm.targetEmployeeId)
      : null;

    if (assignmentForm.targetAudience === "employee" && !selectedEmployee) {
      setError("Select an employee");
      setIsSaving(false);
      return;
    }

    try {
      const nextDepartment = formatTitle(assignmentForm.targetDepartment);
      const nextRole = assignmentForm.targetAudience === "role"
        ? formatTitle(assignmentForm.targetRole)
        : assignmentForm.targetAudience === "employee"
          ? selectedEmployee?.role || ""
          : "";

      const assetId = selectedAsset._id || selectedAsset.id || selectedAsset.recordId;
      await updateAsset(assetId, {
        assignedTo: assignmentForm.targetAudience === "department" ? nextDepartment : assignmentForm.targetAudience === "role" ? nextRole : selectedEmployee?.label || "",
        assignedToDepartment: nextDepartment,
        assignedToRole: nextRole,
        assignedToUserId: assignmentForm.targetAudience === "employee" ? selectedEmployee?.value || null : null,
        notes: assignmentForm.notes,
      });

      toast.success("Access provisioned successfully");

      const freshAssets = await getAssets();
      setAssets(Array.isArray(freshAssets?.assets ?? freshAssets) ? (freshAssets?.assets ?? freshAssets) : []);
      setIsModalOpen(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to provision access");
    } finally {
      setIsSaving(false);
    }
  };

  const share = (value: number) => (softwareAssets.length ? Math.round((value / softwareAssets.length) * 100) : 0);
  const summaryCards: MetricCard[] = [
    { label: "Software Assets", value: loading ? "--" : softwareAssets.length, note: "Assets in the Software category", icon: Package2, tone: "blue" },
    { label: "Assigned", value: loading ? "--" : assignedCount, note: "Given to a team, role, or person", icon: CheckCircle2, tone: "emerald", progress: share(assignedCount) },
    { label: "Expiring Soon", value: loading ? "--" : expiringSoonCount, note: "Within the next 30 days", icon: Clock, tone: "amber", progress: share(expiringSoonCount) },
    { label: "Expired", value: loading ? "--" : expiredCount, note: "Past the expiry date", icon: AlertTriangle, tone: "rose", progress: share(expiredCount) },
  ];

  const columns: DataColumn<any>[] = [
    {
      key: "asset",
      header: "Software Asset",
      render: (asset) => (
        <>
          <span className="text-slate-800">{asset.name || asset.assetName || "--"}</span>
          <p className="mt-0.5 text-[10px] text-slate-400">
            {asset.assetCode || asset._id || asset.id || asset.recordId}
            {asset.serialNumber ? ` · SN: ${asset.serialNumber}` : ""}
          </p>
        </>
      ),
    },
    { key: "department", header: "Owning Dept", render: (asset) => formatTitle(asset.department) || "--" },
    {
      key: "assignment",
      header: "Assignment",
      render: (asset) => (
        <>
          {getAssignmentLabel(asset)}
          <p className="mt-0.5 text-[10px] text-slate-400">
            {asset.assignedToUserId ? "Employee" : asset.assignedToRole ? "Role" : asset.assignedToDepartment ? "Department" : "Unassigned"}
          </p>
        </>
      ),
    },
    { key: "purchased", header: "Purchased", render: (asset) => asset.purchaseDate || "--" },
    {
      key: "expires",
      header: "Expires",
      render: (asset) => {
        const days = getDaysUntil(asset.expiryDate || asset.warrantyExpiry);
        return (
          <>
            <span className={`inline-flex w-max items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] ${getExpiryTone(getExpiryState(asset).tone)}`}>
              <CalendarDays size={12} /> {asset.expiryDate || asset.warrantyExpiry || "No expiry"}
            </span>
            {days !== null ? (
              <p className="mt-1 text-[10px] text-slate-400">{days < 0 ? `${Math.abs(days)} day(s) overdue` : `${days} day(s) left`}</p>
            ) : null}
          </>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      className: "text-center",
      render: (asset) => (
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] ${getStatusTone(asset.status)}`}>
          <ShieldCheck size={12} /> {formatTitle(asset.status)}
        </span>
      ),
    },
  ];

  return (
    <>
      <PageShell>
          <ModuleHeader
            tourId="it-access-header"
            icon={ShieldCheck}
            title="System Access Management"
            subtitle="Software access, who it is assigned to, and when it expires."
          />

          {error ? (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[12px] font-pmedium text-red-600">
              <span>{error}</span>
            </div>
          ) : null}

          <MetricCardGrid tourId="it-access-summary" cards={summaryCards} columns={4} />

          <DataTable
            tableTourId="it-access-table"
            searchTourId="it-access-search"
            rowActionsTourId="it-access-row-actions"
            columns={columns}
            rows={displayedAssets}
            rowKey={(asset) => String(asset._id || asset.id || asset.recordId)}
            loading={loading}
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search software, owner, department..."
            emptyText={softwareAssets.length ? "No software assets match the current search and filters." : "No software assets yet. Add assets with the Software category in Assets."}
            emptyIcon={Package2}
            filters={
              <>
                <FilterSelect data-tour="it-access-department-filter" aria-label="Filter by department" value={departmentFilter} onChange={(e) => setDepartmentFilter(e.target.value)}>
                  {departmentOptions.map((d) => <option key={d} value={d}>{d}</option>)}
                </FilterSelect>
                <FilterSelect data-tour="it-access-role-filter" aria-label="Filter by role" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
                  {roleOptions.map((r) => <option key={r} value={r}>{r}</option>)}
                </FilterSelect>
                <FilterSelect data-tour="it-access-status-filter" aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                  <option value="All Status">All Statuses</option>
                  <option value="Active">Active</option>
                  <option value="Maintenance">Maintenance</option>
                  <option value="Decommissioned">Decommissioned</option>
                </FilterSelect>
              </>
            }
            toolbarActions={
              <button type="button" data-tour="it-access-add-btn" onClick={() => openModal()} className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#2563EB] px-4 py-2.5 text-[10px] font-pmedium text-white shadow-sm transition-all hover:bg-blue-700 active:scale-95">
                <Key size={13} /> Provision access
              </button>
            }
            actions={(asset) => (
              <button type="button" onClick={() => openModal(asset)} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-[10px] font-pmedium text-blue-700 transition-all hover:bg-blue-100">
                <Key size={12} /> Assign
              </button>
            )}
          />
      </PageShell>

      {/* ─── Provision Access Modal ──────────────────────────────────────── */}
      <AnimatePresence>
        {isModalOpen ? (
          <motion.div
            className="fixed inset-0 z-[150] flex items-center justify-center px-4 py-6"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          >
            <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm" />
            <motion.div
              className="relative w-full max-w-4xl overflow-hidden rounded-[2.5rem] border border-white/70 bg-white shadow-2xl max-h-[90dvh] flex flex-col"
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <div className="flex items-start justify-between gap-4 border-b border-slate-100 bg-slate-50/70 p-6">
                <div>
                  <p className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-[10px] font-pmedium uppercase tracking-widest text-blue-600">
                    <Key size={12} /> Provision software access
                  </p>
                  <h2 className="mt-3 text-xl font-black text-slate-900">Assign access by department, role, or employee</h2>
                  <p className="mt-1 max-w-2xl text-xs font-bold text-slate-500">
                    Keep the owning department intact while mapping the software asset to the right team, role, or person.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => !isSaving && setIsModalOpen(false)}
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-500 transition-all hover:bg-slate-100"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleProvision} className="grid gap-0 lg:grid-cols-[1.2fr_0.8fr] flex-1 min-h-0">
                <div className="p-6 space-y-5 overflow-y-auto">
                  <div className="space-y-2">
                    <label className="text-[10px] font-pmedium uppercase tracking-widest text-slate-400">Software asset</label>
                    <select
                      required
                      value={assignmentForm.assetId}
                      onChange={(e) => setAssignmentForm((f) => ({ ...f, assetId: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-bold text-slate-900 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    >
                      <option value="">Select a software asset</option>
                      {selectableAssets.map((a) => {
                        const id = a._id || a.id || a.recordId;
                        return <option key={id} value={id}>{a.name || a.assetName} ({a.assetCode || id})</option>;
                      })}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-pmedium uppercase tracking-widest text-slate-400">Target department</label>
                    <select
                      required
                      value={assignmentForm.targetDepartment}
                      onChange={(e) => setAssignmentForm((f) => ({ ...f, targetDepartment: e.target.value, targetEmployeeId: "" }))}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-bold text-slate-900 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    >
                      <option value="">Select department</option>
                      {departmentOptions.filter((d) => d !== "All Departments").map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-pmedium uppercase tracking-widest text-slate-400">Audience type</label>
                    <div className="grid grid-cols-3 gap-2">
                      {DEFAULT_AUDIENCE_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setAssignmentForm((f) => ({ ...f, targetAudience: opt.value, targetEmployeeId: "" }))}
                          className={`rounded-xl border px-1.5 py-3 text-[10px] font-pmedium uppercase tracking-wide sm:px-3 sm:text-xs sm:tracking-wider transition-all ${
                            assignmentForm.targetAudience === opt.value
                              ? "border-slate-900 bg-slate-900 text-white"
                              : "border-slate-200 bg-white text-slate-500 hover:border-slate-300"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {assignmentForm.targetAudience === "role" ? (
                    <div className="space-y-2">
                      <label className="text-[10px] font-pmedium uppercase tracking-widest text-slate-400">Role</label>
                      <select
                        required
                        value={assignmentForm.targetRole}
                        onChange={(e) => setAssignmentForm((f) => ({ ...f, targetRole: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-bold text-slate-900 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    >
                      {roleOptions.filter((r) => r !== "All Roles").map((r) => <option key={r} value={r}>{r}</option>)}
                      </select>
                    </div>
                  ) : null}

                  {assignmentForm.targetAudience === "employee" ? (
                    <div className="space-y-2">
                      <label className="text-[10px] font-pmedium uppercase tracking-widest text-slate-400">Employee</label>
                      <select
                        required
                        value={assignmentForm.targetEmployeeId}
                        onChange={(e) => setAssignmentForm((f) => ({ ...f, targetEmployeeId: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-bold text-slate-900 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    >
                      <option value="">Select employee</option>
                        {selectableEmployees.map((e) => (
                          <option key={e.value} value={e.value}>{e.label} · {e.role}</option>
                        ))}
                      </select>
                    </div>
                  ) : null}

                  <div className="space-y-2">
                    <label className="text-[10px] font-pmedium uppercase tracking-widest text-slate-400">Notes</label>
                    <textarea
                      value={assignmentForm.notes}
                      onChange={(e) => setAssignmentForm((f) => ({ ...f, notes: e.target.value }))}
                      rows={3}
                      placeholder="Provisioning note, ticket reference, or expiry context"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-bold text-slate-900 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 resize-none"
                    />
                  </div>
                </div>

                <aside className="border-t lg:border-t-0 lg:border-l border-slate-100 bg-slate-50/70 p-6 flex flex-col gap-4">
                  <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                    <p className="text-[10px] font-pmedium uppercase tracking-widest text-slate-400">Preview</p>
                    <div className="mt-3 space-y-3 text-xs font-bold text-slate-700">
                      <div className="flex items-center justify-between gap-3">
                        <span>Department</span>
                        <span className="text-slate-900">{assignmentForm.targetDepartment || "--"}</span>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <span>Audience</span>
                        <span className="text-slate-900">{formatTitle(assignmentForm.targetAudience)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <span>Role</span>
                        <span className="text-slate-900">
                          {assignmentForm.targetAudience === "role" ? assignmentForm.targetRole :
                           assignmentForm.targetAudience === "employee" ? "From employee profile" : "Not required"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex-1 rounded-xl border border-dashed border-slate-200 bg-white p-5 shadow-sm">
                    <p className="text-[10px] font-pmedium uppercase tracking-widest text-slate-400">What this does</p>
                    <ul className="mt-3 space-y-3 text-xs font-bold text-slate-600">
                      <li className="flex gap-2"><Users size={16} className="mt-0.5 text-blue-600 shrink-0" /> Keeps the owning department on the asset record.</li>
                      <li className="flex gap-2"><User size={16} className="mt-0.5 text-blue-600 shrink-0" /> Targets a department, role, or single employee for visibility.</li>
                      <li className="flex gap-2"><Clock size={16} className="mt-0.5 text-blue-600 shrink-0" /> Preserves purchase and expiry dates for review and renewal.</li>
                    </ul>
                  </div>

                  <div className="flex gap-3 pt-2">
                    <button type="button" disabled={isSaving} onClick={() => setIsModalOpen(false)}
                      className="flex-1 rounded-2xl border border-slate-200 bg-white py-4 font-bold text-slate-700 shadow-sm">
                      Cancel
                    </button>
                    <button data-readonly-write type="submit" disabled={isSaving || !assignmentForm.assetId || !assignmentForm.targetDepartment || (assignmentForm.targetAudience === "employee" && !assignmentForm.targetEmployeeId) || (assignmentForm.targetAudience === "role" && !assignmentForm.targetRole)}
                      className="inline-flex items-center justify-center gap-1.5 flex-1 rounded-2xl bg-blue-600 py-4 font-black text-white shadow-sm disabled:bg-slate-300">
                      {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                      {isSaving ? "Saving..." : "Confirm Access"}
                    </button>
                  </div>
                </aside>
              </form>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
