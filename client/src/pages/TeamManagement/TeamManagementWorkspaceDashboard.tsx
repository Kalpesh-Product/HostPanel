import { useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  BriefcaseBusiness,
  Building2,
  CheckCircle2,
  FileCheck2,
  FileText,
  ShieldCheck,
  UserCheck,
  UserCog,
  Users,
  UsersRound,
} from "lucide-react";
import DonutChart from "@/pages/Dashboard/FrontendDashboard/dashboard/InsightDonutChart";
import PageShell from "@/components/page/PageShell";
import HeroBanner from "@/components/page/HeroBanner";
import MetricCardGrid, { type MetricCard } from "@/components/page/MetricCardGrid";
import ModuleGridSection from "@/components/page/ModuleGridSection";
import UnitScopeSelector, { type UnitScope } from "@/components/UnitScopeSelector";
import useAxiosPrivate from "@/hooks/useAxiosPrivate";
import useDashboardAccess from "@/hooks/useDashboardAccess";
import useManagedDepartment from "@/hooks/useManagedDepartment";
import { getOrganizationOverview } from "@/services/organization";
import teamBannerImage from "@/assets/hr-dashboard-banner.webp";

type RecordValue = Record<string, any>;

const normalize = (value: unknown) => String(value || "").trim().toLowerCase().replace(/[\s-]+/g, "_");

const readable = (value: unknown, fallback = "Not recorded") => {
  const text = String(value || "").trim();
  return text ? text.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()) : fallback;
};

const nestedLabel = (value: unknown, keys: string[], fallback = "Not recorded") => {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of keys) {
      const label = String(record[key] || "").trim();
      if (label) return label;
    }
  }
  return fallback;
};

const shareOf = (value: number, total: number) => (total ? Math.round((value / total) * 100) : 0);

const roleBand = (value: unknown) => {
  const role = normalize(value);
  if (["owner", "founder"].includes(role)) return "owner";
  if (["super_admin", "superadmin"].includes(role)) return "super_admin";
  if (["admin", "admin_manager"].includes(role)) return "admin";
  if (role === "manager" || role.endsWith("_manager")) return "manager";
  return "employee";
};

function SectionCard({
  title,
  subtitle,
  children,
  bodyClassName = "p-3 sm:p-5",
  tourId,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  bodyClassName?: string;
  tourId?: string;
}) {
  return (
    <section data-tour={tourId} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="border-b border-slate-100 px-4 py-3 sm:px-5 sm:py-4">
        <h2 className="text-[11px] font-pmedium uppercase tracking-[0.08em] text-[#1E3D73]">{title}</h2>
        <p className="mt-1 text-[11px] text-slate-500">{subtitle}</p>
      </div>
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

export default function TeamManagementWorkspaceDashboard() {
  const axiosPrivate = useAxiosPrivate();
  const { plan, roleBand: band } = useDashboardAccess();
  const { managedDepartment, isLoading: isDepartmentLoading, isManager, isOwnerOrSuperAdmin } = useManagedDepartment();
  const [unitScope, setUnitScope] = useState<UnitScope>("current");
  const isFounder = band === "owner";
  const isCustomPlan = String(plan || "basic").trim().toLowerCase() === "custom";
  // Team records live in one unit. A founder can view a single unit or opt in to
  // all units; access grants/SOP/policy actions stay read-only until one unit is chosen.
  const canSwitchUnits = isFounder;
  const scope: UnitScope = canSwitchUnits ? unitScope : "current";
  const isAllUnits = scope === "all";
  const allUnitsState = isAllUnits ? { unitScope: "all", isAllUnits: true } : undefined;

  const { data, isLoading, error } = useQuery({
    queryKey: ["team-management-dashboard", scope, managedDepartment?.id || "all"],
    queryFn: async () => {
      const response = await getOrganizationOverview(axiosPrivate, scope);
      return response?.data?.data ?? response?.data ?? {};
    },
    enabled: canSwitchUnits || isManager || isOwnerOrSuperAdmin,
  });

  const members = useMemo(() => {
    const departments = Array.isArray(data?.departments) ? data.departments : [];
    const list = departments.flatMap((department: RecordValue) =>
      (Array.isArray(department.employees) ? department.employees : []).map((employee: RecordValue) => ({
        id: String(employee.id || employee._id || `${department.id}-${employee.email || employee.name || "member"}`),
        name: String(employee.name || "Unnamed employee"),
        email: String(employee.email || ""),
        role: readable(employee.roleBand || employee.role || "employee"),
        status: readable(employee.status || "active"),
        statusKey: normalize(employee.status || "active"),
        department: nestedLabel(department, ["name", "departmentName"], "Unassigned"),
      })),
    );
    const unique = new Map<string, (typeof list)[number]>();
    list.forEach((member) => unique.set(member.id, member));
    return [...unique.values()].sort((left, right) => left.name.localeCompare(right.name));
  }, [data]);

  const totalMembers = members.length;
  const activeMembers = members.filter((member) => member.statusKey === "active").length;
  const inactiveMembers = members.filter((member) => member.statusKey && member.statusKey !== "active").length;
  const adminMembers = members.filter((member) => ["owner", "super_admin", "admin"].includes(normalize(member.role))).length;
  const managerMembers = members.filter((member) => normalize(member.role) === "manager").length;

  const statusCounts = useMemo(() => {
    const groups = new Map<string, number>();
    members.forEach((member) => {
      const key = member.status || "Active";
      groups.set(key, (groups.get(key) || 0) + 1);
    });
    return [...groups.entries()].sort((left, right) => right[1] - left[1]);
  }, [members]);

  const roleCounts = useMemo(() => {
    const groups = new Map<string, number>();
    members.forEach((member) => {
      const key = member.role || "Employee";
      groups.set(key, (groups.get(key) || 0) + 1);
    });
    return [...groups.entries()].sort((left, right) => right[1] - left[1]).slice(0, 6);
  }, [members]);

  const recentMembers = useMemo(() => members.slice(0, 6), [members]);

  const showSops = isCustomPlan;
  const showPolicies = isCustomPlan;

  const modules = [
    {
      icon: <ShieldCheck size={20} />,
      title: "Team Access Control",
      route: "/extra-common-modules/team-management/access-control",
      description: "Review members and manage the sidebar modules each person can access.",
      color: "#2563EB",
      meta: `${totalMembers} team members`,
      state: allUnitsState,
    },
    showSops
      ? {
          icon: <FileText size={20} />,
          title: "Department SOPs",
          route: "/extra-common-modules/team-management/sops",
          description: "Maintain standard operating procedures for your department.",
          color: "#0F766E",
          meta: "Custom plan",
          state: allUnitsState,
        }
      : null,
    showPolicies
      ? {
          icon: <FileCheck2 size={20} />,
          title: "Department Policies",
          route: "/extra-common-modules/team-management/policies",
          description: "Publish and control visibility of department policy documents.",
          color: "#7C3AED",
          meta: "Custom plan",
          state: allUnitsState,
        }
      : null,
  ].filter(Boolean) as Array<{ icon: ReactNode; title: string; route: string; description: string; color: string; meta: string; state?: Record<string, unknown> }>;

  const metrics: MetricCard[] = [
    { label: "Total members", value: totalMembers, note: isAllUnits ? "Across all units" : "In your team scope", icon: Users, tone: "blue", progress: 100 },
    { label: "Active members", value: activeMembers, note: "Currently active", icon: UserCheck, tone: "emerald", badge: `${shareOf(activeMembers, totalMembers)}%`, progress: shareOf(activeMembers, totalMembers) },
    { label: "Inactive members", value: inactiveMembers, note: "Not currently active", icon: AlertTriangle, tone: "amber", badge: inactiveMembers ? "Review" : "Clear", progress: shareOf(inactiveMembers, totalMembers) },
    { label: "Leads and admins", value: adminMembers + managerMembers, note: "Managers and admins in scope", icon: UserCog, tone: "violet", progress: shareOf(adminMembers + managerMembers, totalMembers) },
  ];

  if (isDepartmentLoading || (isLoading && (canSwitchUnits || isManager || isOwnerOrSuperAdmin))) {
    return <PageShell><div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-500">Loading team dashboard...</div></PageShell>;
  }

  if (!isManager && !isOwnerOrSuperAdmin && !canSwitchUnits) {
    return <PageShell><div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-500">Team management is available to managers and workspace admins.</div></PageShell>;
  }

  return (
    <PageShell>
      <HeroBanner
        tourId="team-management-header"
        image={teamBannerImage}
        titlePrimary="Team Management"
        titleAccent="Dashboard"
        description="Review your team, control module access, and keep department SOPs and policies in one place."
        tags={["Team access", "SOPs", "Policies", "Roles"]}
        rightSlot={canSwitchUnits ? (
          <div data-tour="team-management-unit-scope">
            <UnitScopeSelector value={scope} onChange={setUnitScope} variant="banner" />
          </div>
        ) : undefined}
      />

      {isAllUnits ? (
        <div data-tour="team-management-read-only" className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600" />
          <p className="text-[11px] font-pmedium">All units is read-only for access grants, shift changes, SOPs, and policies. Pick one unit before making changes.</p>
        </div>
      ) : null}

      {!isAllUnits && !managedDepartment && !isOwnerOrSuperAdmin ? (
        <div data-tour="team-management-no-department" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] font-pmedium text-amber-800">
          No managed department is assigned to this account yet.
        </div>
      ) : null}

      {error ? (
        <div data-tour="team-management-error" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[11px] font-pmedium text-rose-700">
          {(error as any)?.response?.data?.message || "Failed to load team dashboard data."}
        </div>
      ) : null}

      <MetricCardGrid tourId="team-management-stats" cards={metrics} />

      <ModuleGridSection
        tourId="team-management-modules"
        title="Team modules"
        description="Open a module to manage access or department documents."
        items={modules}
      />

      <div className="grid gap-4 xl:grid-cols-2">
        <SectionCard tourId="team-management-status-chart" title="Status mix" subtitle="How team members are distributed by status.">
          {statusCounts.length === 0 ? (
            <p className="text-[11px] text-slate-500">No team members found for this scope.</p>
          ) : (
            <DonutChart
              centerLabel="Members"
              labels={statusCounts.map(([label]) => label)}
              series={statusCounts.map(([, value]) => value)}
              colors={["#2563EB", "#10B981", "#F59E0B", "#8B5CF6", "#EF4444", "#06B6D4"]}
              tooltipValue={statusCounts.map(([, value]) => `${value} members`)}
              wrapLabels
            />
          )}
        </SectionCard>

        <SectionCard tourId="team-management-role-chart" title="Role mix" subtitle="Members by role in the selected scope.">
          {roleCounts.length === 0 ? (
            <p className="text-[11px] text-slate-500">No role data available.</p>
          ) : (
            <div className="space-y-3">
              {roleCounts.map(([label, value]) => {
                const width = totalMembers ? Math.max(6, Math.round((value / totalMembers) * 100)) : 0;
                return (
                  <div key={label}>
                    <div className="mb-1 flex items-center justify-between gap-3 text-[11px]">
                      <span className="font-pmedium text-slate-700">{label}</span>
                      <span className="text-slate-500">{value}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-blue-600" style={{ width: `${width}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </SectionCard>
      </div>

      <SectionCard
        tourId="team-management-recent"
        title="Recent team members"
        subtitle="A quick view of people in the selected scope."
        bodyClassName="p-0"
      >
        {recentMembers.length === 0 ? (
          <div className="p-5 text-[11px] text-slate-500">No members to show.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="phone-cards min-w-full text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80">
                  <th className="px-5 py-3 text-[10px] font-pmedium uppercase tracking-[0.08em] text-slate-500">Name</th>
                  <th className="px-5 py-3 text-[10px] font-pmedium uppercase tracking-[0.08em] text-slate-500">Role</th>
                  <th className="px-5 py-3 text-[10px] font-pmedium uppercase tracking-[0.08em] text-slate-500">Department</th>
                  <th className="px-5 py-3 text-[10px] font-pmedium uppercase tracking-[0.08em] text-slate-500">Status</th>
                </tr>
              </thead>
              <tbody>
                {recentMembers.map((member) => (
                  <tr key={member.id} className="border-b border-slate-100 last:border-b-0">
                    <td data-label="Name" className="px-5 py-3">
                      <p className="text-[12px] font-pmedium text-slate-800">{member.name}</p>
                      {member.email ? <p className="mt-0.5 text-[10px] text-slate-400">{member.email}</p> : null}
                    </td>
                    <td data-label="Role" className="px-5 py-3 text-[11px] text-slate-600">{member.role}</td>
                    <td data-label="Department" className="px-5 py-3 text-[11px] text-slate-600">{member.department}</td>
                    <td data-label="Status" className="px-5 py-3">
                      <span className={`inline-flex rounded-md border px-2 py-1 text-[10px] font-pmedium uppercase tracking-wider ${member.statusKey === "active" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-slate-50 text-slate-600"}`}>
                        {member.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
    </PageShell>
  );
}
