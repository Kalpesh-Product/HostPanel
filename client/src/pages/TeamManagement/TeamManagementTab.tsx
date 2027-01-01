import { useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock3, Loader2, Search, Shield, UserCheck, Users, UserX, X } from "lucide-react";
import { toast } from "sonner";
import useAxiosPrivate from "@/hooks/useAxiosPrivate";
import useDashboardAccess from "@/hooks/useDashboardAccess";
import MetricCardGrid, { type MetricCard } from "@/components/page/MetricCardGrid";
import DataTable, { type DataColumn } from "@/components/page/DataTable";
import useManagedDepartment from "@/hooks/useManagedDepartment";
import { TeamManagementContentSkeleton } from "@/components/ui/Skeleton";
import { formatTime12h } from "@/utils/time";
import { getOrganizationOverview } from "@/services/organization";
import type { UnitScope } from "@/components/UnitScopeSelector";
import ManageSidebarAccessDialog, {
  type ManageSidebarAccessMember,
  type ManageSidebarAccessModuleGroup,
} from "./ManageSidebarAccessDialog";

const flattenModuleMeta = (sections: any[] = []) => {
  const labelById: Record<string, string> = {};
  const unlockedIds = new Set<string>();
  const moduleIdsBySection: Record<string, string[]> = {};
  for (const section of sections) {
    const sectionModuleIds: string[] = [];
    for (const item of section?.items || []) {
      if (Array.isArray(item?.tabs) && item.tabs.length) {
        for (const tab of item.tabs) {
          if (!tab?.id) continue;
          labelById[tab.id] = tab.label || tab.id;
          sectionModuleIds.push(tab.id);
          if (tab?.unlockedInWorkspace === true) unlockedIds.add(tab.id);
        }
      } else if (item?.id) {
        labelById[item.id] = item.label || item.id;
        sectionModuleIds.push(item.id);
        if (item?.unlockedInWorkspace === true) unlockedIds.add(item.id);
      }
    }
    if (section?.sectionId) moduleIdsBySection[section.sectionId] = sectionModuleIds;
  }
  return { labelById, unlockedIds, moduleIdsBySection };
};

const selectClass =
  "h-10 cursor-pointer rounded-xl border border-slate-200 bg-white px-3 text-[11px] font-pmedium text-slate-600 outline-none transition focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20";


type TeamShiftOption = { id: string; name: string; startTime: string; endTime: string };
type ShiftMember = { id: string; name: string; shiftId: string };

const formatRoleLabel = (role?: string): string => {
  const raw = String(role || "").trim();
  if (!raw) return "Employee";
  return raw
    .replace(/[_\s]+/g, "-")
    .split("-")
    .filter(Boolean)
    .map((word) => (word.toLowerCase() === "hr" || word.toLowerCase() === "it" ? word.toUpperCase() : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()))
    .join(" ");
};

const formatDepartmentLabel = (departmentNames?: string[]): string =>
  Array.isArray(departmentNames) && departmentNames.length > 0 ? departmentNames.join(" / ") : "-";

const TeamManagementTab = () => {
  const axiosPrivate = useAxiosPrivate();
  const outletContext = useOutletContext<{ unitScope?: UnitScope; isAllUnits?: boolean } | null>();
  const unitScope = outletContext?.unitScope || "current";
  const isAllUnits = Boolean(outletContext?.isAllUnits);
  const { isOwnerOrSuperAdmin, managedDepartment } = useManagedDepartment();
  const {
    moduleMap,
    enabledModuleIds,
    grantedModuleIds,
    roleBand,
    departments: assignedDepartments,
  } = useDashboardAccess();
  const isAdmin = roleBand === "admin";
  const queryClient = useQueryClient();
  const [selectedMember, setSelectedMember] = useState<ManageSidebarAccessMember | null>(null);
  const [shiftMember, setShiftMember] = useState<ShiftMember | null>(null);
  const [selectedShiftId, setSelectedShiftId] = useState("");
  const [isShiftSaving, setIsShiftSaving] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDepartmentId, setSelectedDepartmentId] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["team-management-overview", unitScope],
    queryFn: async () => {
      const response = await getOrganizationOverview(axiosPrivate, unitScope);
      return response?.data?.data ?? response?.data ?? {};
    },
    staleTime: 60 * 1000,
  });
  const attendanceShifts = useMemo<TeamShiftOption[]>(() => (
    Array.isArray(data?.attendanceShifts)
      ? data.attendanceShifts.map((shift: any) => ({
          id: String(shift?.id || ""), name: String(shift?.name || ""),
          startTime: String(shift?.startTime || ""), endTime: String(shift?.endTime || ""),
        })).filter((shift: TeamShiftOption) => shift.id && shift.name)
      : []
  ), [data]);

  const {
    labelById: moduleLabelById,
    unlockedIds: unlockedModuleIds,
    moduleIdsBySection,
  } = useMemo(
    () => flattenModuleMeta(moduleMap?.sections),
    [moduleMap],
  );

  const overviewDepartments = useMemo(
    () => (Array.isArray(data?.departments) ? data.departments : []),
    [data],
  );
  const departments = useMemo(() => {
    if (isOwnerOrSuperAdmin) return overviewDepartments;
    if (isAdmin) {
      const assignedIds = new Set(assignedDepartments.map((item) => String(item.id)));
      const assignedNames = new Set(assignedDepartments.map((item) => String(item.name || "").trim().toLowerCase()));
      return overviewDepartments.filter((item: any) =>
        assignedIds.has(String(item?.id)) || assignedNames.has(String(item?.name || "").trim().toLowerCase()),
      );
    }
    const managerId = String(managedDepartment?.id || "");
    return overviewDepartments.filter((item: any) => String(item?.id) === managerId);
  }, [assignedDepartments, isAdmin, isOwnerOrSuperAdmin, managedDepartment?.id, overviewDepartments]);

  useEffect(() => {
    if (!departments.length) {
      if (selectedDepartmentId !== "all") setSelectedDepartmentId("all");
      return;
    }
    if (isOwnerOrSuperAdmin || isAdmin) {
      const valid = selectedDepartmentId === "all" || departments.some((item: any) => String(item.id) === selectedDepartmentId);
      if (!valid) setSelectedDepartmentId("all");
      return;
    }
    const managerDepartmentId = String(managedDepartment?.id || "");
    const nextId = managerDepartmentId || String(departments[0]?.id || "");
    if (nextId !== selectedDepartmentId) setSelectedDepartmentId(nextId);
  }, [departments, isAdmin, isOwnerOrSuperAdmin, managedDepartment?.id, selectedDepartmentId]);

  const isAllDepartments = selectedDepartmentId === "all";
  const department = useMemo(
    () => (isAllDepartments ? null : (departments.find((item: any) => String(item?.id) === String(selectedDepartmentId)) || null)),
    [departments, isAllDepartments, selectedDepartmentId],
  );

  // A manager may delegate only modules they can currently access: the
  // workspace-enabled Common and Extra Common baseline, plus the Core
  // Modules selected for their own department. Team Management is a
  // manager-only capability and is intentionally not delegable to employees.
  const moduleGroups = useMemo<ManageSidebarAccessModuleGroup[]>(() => {
    const isManagerAccessible = (id: string) =>
      grantedModuleIds.has(id) && (unlockedModuleIds.has(id) || enabledModuleIds.has(id));
    const filterAccessible = (ids: string[] = []) =>
      Array.from(new Set(ids)).filter(isManagerAccessible);

    return [
      {
        id: "common-modules",
        label: "Common Modules",
        moduleIds: filterAccessible(moduleIdsBySection["common-modules"]),
      },
      {
        id: "extra-common-modules",
        label: "Extra Common Modules",
        moduleIds: filterAccessible(
          (moduleIdsBySection["extra-common-modules"] || []).filter((id) => id !== "team-management"),
        ),
      },
      {
        id: "core-modules",
        label: "Core Modules",
        moduleIds: filterAccessible(
          isAllDepartments
            ? departments.flatMap((item: any) => (Array.isArray(item?.moduleIds) ? item.moduleIds : []))
            : (Array.isArray((department as any)?.moduleIds) ? (department as any).moduleIds : []),
        ),
      },
    ];
  }, [department, departments, enabledModuleIds, grantedModuleIds, isAllDepartments, moduleIdsBySection, unlockedModuleIds]);

  const availableModuleIds = useMemo(
    () => moduleGroups.flatMap((group) => group.moduleIds),
    [moduleGroups],
  );

  // `department.employees` is the server-computed, department-scoped roster
  // (role band manager/admin/employee); `teamMembers` is the flat list that
  // additionally carries each member's grantedModules. Join on `id` so the
  // roster always matches what's actually in this department, while still
  // getting each member's current grants for the access dialog's prefill.
  const employees = useMemo(() => {
    const rosterSource = isAllDepartments
      ? departments.flatMap((item: any) => (Array.isArray(item?.employees) ? item.employees : []))
      : (Array.isArray((department as any)?.employees) ? (department as any).employees : []);
    const teamMembers = Array.isArray((data as any)?.teamMembers) ? (data as any).teamMembers : [];
    const grantedModulesById = new Map<string, any>(
      teamMembers.map((member: any) => [String(member?.id || ""), member]),
    );
    const seen = new Set<string>();
    return rosterSource
      .filter((member: any) => String(member?.roleBand || "").trim().toLowerCase() === "employee")
      .filter((member: any) => {
        const id = String(member?.id || "");
        if (!id) return true;
        if (seen.has(id)) return false;
        seen.add(id);
        return true;
      })
      .map((member: any) => ({
        ...member,
        grantedModules: grantedModulesById.get(String(member?.id || ""))?.grantedModules || [],
      }));
  }, [data, department, departments, isAllDepartments]);

  const stats = useMemo(() => {
    const total = employees.length;
    const active = employees.filter((m: any) => String(m.status || "").trim().toLowerCase() === "active").length;
    const inactive = total - active;
    return { total, active, inactive };
  }, [employees]);

  const statCards: MetricCard[] = [
    { label: "Total Members", value: stats.total, note: "In selected scope", icon: Users, tone: "blue", progress: 100 },
    { label: "Active Members", value: stats.active, note: "Currently active", icon: UserCheck, tone: "emerald", badge: stats.total ? `${Math.round((stats.active / stats.total) * 100)}%` : "0%", progress: stats.total ? Math.round((stats.active / stats.total) * 100) : 0 },
    { label: "Inactive Members", value: stats.inactive, note: "Not currently active", icon: UserX, tone: "rose", badge: stats.inactive ? "Review" : "Clear", progress: stats.total ? Math.round((stats.inactive / stats.total) * 100) : 0 },
  ];

  const visible = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return employees.filter((member: any) => {
      const isActive = String(member.status || "").trim().toLowerCase() === "active";
      if (statusFilter === "active" && !isActive) return false;
      if (statusFilter === "inactive" && isActive) return false;
      if (!query) return true;
      return (
        String(member.name || "").toLowerCase().includes(query) ||
        String(member.email || "").toLowerCase().includes(query) ||
        String(member.employeeId || "").toLowerCase().includes(query)
      );
    });
  }, [employees, statusFilter, searchQuery]);

  const saveEmployeeShift = async () => {
    if (isAllUnits) {
      toast.error("Pick one unit before changing a shift.");
      return;
    }
    if (!shiftMember || !selectedShiftId || isShiftSaving) return;
    setIsShiftSaving(true);
    try {
      await axiosPrivate.patch(`/api/organization/members/${shiftMember.id}/shift`, { shiftId: selectedShiftId });
      toast.success(`${shiftMember.name}'s shift was updated and they were notified.`);
      setShiftMember(null);
      setSelectedShiftId("");
      await queryClient.invalidateQueries({ queryKey: ["team-management-overview"] });
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message || "Failed to update employee shift.");
    } finally {
      setIsShiftSaving(false);
    }
  };
  if (isLoading) {
    return <TeamManagementContentSkeleton />;
  }

  if (!departments.length && !department) {
    return (
      <p className="text-[11px] font-pmedium text-slate-400 text-center py-10">
        No managed department found for this account.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <MetricCardGrid tourId="team-mgmt-summary" cards={statCards} columns={3} />
      <DataTable
        loading={isLoading}
        columns={[
          {
            key: "name",
            header: "Employee Name",
            render: (member: any) => (
              <div>
                <div className="flex items-center gap-2 font-pmedium text-slate-900">
                  <UserCheck size={14} className="text-slate-400" />
                  <span className="text-[12px] text-slate-800">{member.name}</span>
                </div>
                {member.email ? <p className="mt-0.5 text-[10px] font-pmedium text-slate-400">{member.email}</p> : null}
              </div>
            ),
          },
          { key: "role", header: "Role", render: (member: any) => <span className="capitalize">{formatRoleLabel(member.role)}</span> },
          { key: "department", header: "Department", render: (member: any) => formatDepartmentLabel(member.departmentNames) },
          {
            key: "shift",
            header: "Shift",
            render: (member: any) => (
              <span className="inline-flex rounded-md border border-blue-100 bg-blue-50 px-2 py-1 text-[10px] text-blue-700 whitespace-nowrap">
                {member.shiftName || "Not assigned"}
              </span>
            ),
          },
          {
            key: "status",
            header: "Status",
            className: "text-center",
            render: (member: any) => {
              const isActive = String(member.status || "").trim().toLowerCase() === "active";
              return (
                <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-[10px] font-pmedium uppercase tracking-wider border ${isActive ? "text-emerald-600 bg-emerald-50 border-emerald-200" : "text-slate-500 bg-slate-50 border-slate-200"}`}>
                  {member.status || "-"}
                </span>
              );
            },
          },
        ] as DataColumn<any>[]}
        rows={visible}
        rowKey={(member: any) => String(member.id)}
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search employee name, email, or ID..."
        searchTourId="team-mgmt-search"
        tableTourId="team-mgmt-table"
        rowActionsTourId="team-mgmt-row-actions"
        emptyText="No employees match the current search."
        emptyIcon={Users}
        filters={(
          <div className="flex flex-wrap items-center gap-2">
            <select
              data-tour="team-mgmt-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "all" | "active" | "inactive")}
              aria-label="Filter by status"
              className={selectClass}
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
            {(isOwnerOrSuperAdmin || isAdmin) ? (
              <select
                data-tour="team-mgmt-dept-filter"
                value={selectedDepartmentId}
                onChange={(event) => setSelectedDepartmentId(event.target.value)}
                aria-label="Filter by department"
                className={selectClass}
              >
                <option value="all">All Departments</option>
                {departments.map((item: any) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
            ) : null}
          </div>
        )}
        actions={(member: any) => (
          <>
            <button
              type="button"
              disabled={isAllUnits}
              onClick={() =>
                setSelectedMember({
                  id: member.id,
                  name: member.name,
                  grantedModules: Array.isArray(member.grantedModules) ? member.grantedModules : [],
                })
              }
              className="rounded-lg bg-slate-100 p-1.5 text-slate-600 transition-all hover:bg-blue-100 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              aria-label={`Manage sidebar access for ${member.name}`}
              title={isAllUnits ? "Pick one unit to manage access" : "Manage Sidebar Access"}
            >
              <Shield size={15} strokeWidth={2.5} />
            </button>
            <button
              type="button"
              disabled={isAllUnits}
              onClick={() => {
                setShiftMember({ id: member.id, name: member.name, shiftId: String(member.shiftId || "") });
                setSelectedShiftId(String(member.shiftId || ""));
              }}
              className="rounded-lg bg-slate-100 p-1.5 text-slate-600 transition-all hover:bg-amber-100 hover:text-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
              aria-label={`Change shift for ${member.name}`}
              title={isAllUnits ? "Pick one unit to change a shift" : "Change Shift"}
            >
              <Clock3 size={15} strokeWidth={2.5} />
            </button>
          </>
        )}
      />

      <ManageSidebarAccessDialog
        open={Boolean(selectedMember)}
        onClose={() => setSelectedMember(null)}
        member={selectedMember}
        moduleIds={availableModuleIds}
        moduleGroups={moduleGroups}
        moduleLabelById={moduleLabelById}
        onSaved={() => {
          queryClient.invalidateQueries({ queryKey: ["team-management-overview"] });
        }}
      />

      {shiftMember && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 sm:px-5 sm:py-4">
              <div>
                <p className="text-[10px] font-pmedium uppercase tracking-[0.2em] text-amber-600">Change Shift</p>
                <h3 className="mt-1 text-sm font-pmedium text-slate-900">{shiftMember.name}</h3>
              </div>
              <button type="button" disabled={isShiftSaving} onClick={() => setShiftMember(null)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"><X size={16} /></button>
            </div>
            <div className="space-y-4 p-5">
              <div>
                <label className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500">Assigned Shift</label>
                <select
                  value={selectedShiftId}
                  onChange={(event) => setSelectedShiftId(event.target.value)}
                  disabled={attendanceShifts.length === 0 || isShiftSaving}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[12px] font-pmedium text-slate-900 outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-100 disabled:bg-slate-50 disabled:text-slate-400"
                >
                  <option value="">Select Shift</option>
                  {attendanceShifts.map((shift) => (
                    <option key={shift.id} value={shift.id}>{shift.name} ({formatTime12h(shift.startTime)} - {formatTime12h(shift.endTime)})</option>
                  ))}
                </select>
                {attendanceShifts.length === 0 && <p className="mt-2 text-[10px] font-pmedium text-amber-600">HR must configure shifts in Attendance Settings first.</p>}
              </div>
              <p className="rounded-xl bg-blue-50 px-3 py-2 text-[10px] font-pmedium leading-relaxed text-blue-700">The employee will receive a notification. Attendance, clock-in eligibility, and leave hours will immediately follow the new shift.</p>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-4">
              <button type="button" disabled={isShiftSaving} onClick={() => setShiftMember(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-[11px] font-pmedium text-slate-600 hover:bg-slate-50 disabled:opacity-50">Cancel</button>
              <button type="button" disabled={!selectedShiftId || isShiftSaving} onClick={saveEmployeeShift} className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-[11px] font-pmedium text-white hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-50">
                {isShiftSaving && <Loader2 size={13} className="animate-spin" />} Save Shift
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TeamManagementTab;
