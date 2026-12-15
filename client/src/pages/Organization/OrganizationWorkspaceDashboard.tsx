import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import {
  AlertTriangle,
  Building2,
  Crown,
  Mail,
  ShieldCheck,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";
import organizationBannerImage from "../../assets/WONO_images/img/website-builder/emerald-studio-professional-team.png";
import MetricCardGrid from "../../components/page/MetricCardGrid";
import ModuleGridSection from "../../components/page/ModuleGridSection";
import UnitScopeSelector, { type UnitScope } from "../../components/UnitScopeSelector";
import DonutChart from "@/pages/Dashboard/FrontendDashboard/dashboard/InsightDonutChart";
import GroupedBarGraph from "../../components/graphs/GroupedBarGraph";
import PageFrame from "../../components/Pages/PageFrame";
import useAuth from "../../hooks/useAuth";
import useAxiosPrivate from "../../hooks/useAxiosPrivate";
import useDashboardAccess from "../../hooks/useDashboardAccess";
import { statusPillClass } from "../../lib/status-pill";
import { getOrganizationOverview } from "../../services/organization";
import { isDepartmentAllowedForPlan } from "../../utils/workspacePlanAccess";
import {
  ORGANIZATION_DASHBOARD_MODULES,
  type OrganizationDashboardModule,
} from "./organizationDashboardModules";

type OrganizationMember = {
  id?: string;
  _id?: string;
  userId?: string;
  name?: string;
  fullName?: string;
  email?: string;
  employeeId?: string;
  role?: string;
  status?: string;
  departmentNames?: string[];
  joinedAt?: string;
  createdAt?: string;
};

type OrganizationDepartment = {
  id?: string;
  _id?: string;
  name?: string;
  employeeCount?: number;
  managerName?: string;
  managerId?: string;
  managerUserId?: string;
  employees?: OrganizationMember[];
  isActive?: boolean;
};

type OrganizationOverview = {
  teamMembers?: OrganizationMember[];
  departments?: OrganizationDepartment[];
  workspace?: {
    selectedPlan?: string;
  };
  accountUserLimits?: {
    limit?: number | null;
    activeCount?: number;
    canAddUser?: boolean;
  };
};

const ROLE_COLORS = ["#1E3D73", "#2563EB", "#7C3AED", "#0D9488", "#F59E0B"];

const normalize = (value: unknown) => String(value || "").trim().toLowerCase();

const readable = (value: unknown, fallback = "Unspecified") => {
  const text = String(value || fallback).replace(/[-_]+/g, " ");
  return text.replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const memberName = (member: OrganizationMember) =>
  member.fullName || member.name || member.email || "Unnamed user";

const memberDate = (member: OrganizationMember) => {
  const value = member.joinedAt || member.createdAt;
  if (!value) return "Not recorded";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not recorded";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

function SectionCard({
  title,
  subtitle,
  dataTour,
  children,
  bodyClassName = "p-5",
}: {
  title: string;
  subtitle: string;
  dataTour?: string;
  children: ReactNode;
  bodyClassName?: string;
}) {
  return (
    <section
      data-tour={dataTour}
      className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
    >
      <div className="border-b border-slate-100 px-5 py-4">
        <h2 className="text-[11px] font-pmedium uppercase tracking-[0.08em] text-[#1E3D73]">{title}</h2>
        <p className="mt-1 text-[11px] text-slate-500">{subtitle}</p>
      </div>
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

export default function OrganizationWorkspaceDashboard() {
  const axiosPrivate = useAxiosPrivate();
  const { auth } = useAuth();
  const access = useDashboardAccess();
  const user = auth?.user as {
    workspaceMembership?: { grantedModules?: string[] };
    grantedModules?: string[];
    permissions?: { permissions?: string[] };
  } | null;

  // Founders/super-admins who belong to more than one unit can view one unit
  // or every unit together from the banner.
  const [unitScope, setUnitScope] = useState<UnitScope>("current");
  const unitScopeParam = unitScope === "current" ? undefined : unitScope;

  const { data: overview, isPending, isError } = useQuery<OrganizationOverview>({
    queryKey: ["organization-workspace-dashboard", unitScope],
    queryFn: async () => {
      const response = await getOrganizationOverview(axiosPrivate, unitScopeParam);
      return response?.data?.data || response?.data || {};
    },
    retry: false,
  });

  const grantIds = new Set(
    [
      ...Array.from(access.grantedModuleIds),
      ...(user?.workspaceMembership?.grantedModules || []),
      ...(user?.grantedModules || []),
      ...(user?.permissions?.permissions || []),
    ]
      .map(normalize)
      .filter(Boolean),
  );
  const hasOrganizationGrant = grantIds.has("organization-management");
  const hasExplicitTabGrant = ORGANIZATION_DASHBOARD_MODULES.some((module) =>
    grantIds.has(module.permission),
  );
  const isModuleEnabled = (module: OrganizationDashboardModule) => {
    if (module.id === "organization-departments" && access.plan === "basic") return false;
    const workspaceEnabled = access.enabledModuleIds.has(module.permission);
    const roleEnabled =
      access.roleBand === "owner" ||
      access.roleBand === "super_admin" ||
      grantIds.has(module.permission) ||
      (hasOrganizationGrant && !hasExplicitTabGrant);
    return workspaceEnabled && roleEnabled;
  };
  const enabledModules = ORGANIZATION_DASHBOARD_MODULES.filter(isModuleEnabled);

  const members = useMemo(
    () => (Array.isArray(overview?.teamMembers) ? overview.teamMembers : []),
    [overview?.teamMembers],
  );
  const departments = useMemo(
    () =>
      (Array.isArray(overview?.departments) ? overview.departments : []).filter(
        (department) =>
          department.isActive !== false &&
          isDepartmentAllowedForPlan(access.plan, department.name || ""),
      ),
    [access.plan, overview?.departments],
  );

  const activeMembers = members.filter((member) => normalize(member.status) !== "disabled");
  const disabledMembers = members.filter((member) => normalize(member.status) === "disabled");
  const invitedMembers = members.filter((member) =>
    ["invited", "pending"].includes(normalize(member.status)),
  );
  const managersAssigned = departments.filter(
    (department) => department.managerName || department.managerId || department.managerUserId,
  ).length;
  const departmentsNeedingManager = Math.max(0, departments.length - managersAssigned);
  const departmentAssignments = departments.reduce(
    (sum, department) =>
      sum +
      (Number(department.employeeCount) ||
        (Array.isArray(department.employees) ? department.employees.length : 0)),
    0,
  );
  const activeCount = overview?.accountUserLimits?.activeCount ?? activeMembers.length;
  const userLimit = overview?.accountUserLimits?.limit;

  const roleMix = useMemo(() => {
    const counts = new Map<string, number>();
    members.forEach((member) => {
      const label = readable(member.role, "Unassigned");
      counts.set(label, (counts.get(label) || 0) + 1);
    });
    return [...counts.entries()]
      .map(([label, value]) => ({ label, value }))
      .sort((left, right) => right.value - left.value);
  }, [members]);

  const statusMix = useMemo(() => {
    const counts = new Map<string, number>();
    members.forEach((member) => {
      const label = readable(member.status, "Active");
      counts.set(label, (counts.get(label) || 0) + 1);
    });
    return [...counts.entries()]
      .map(([label, value]) => ({ label, value }))
      .sort((left, right) => right.value - left.value);
  }, [members]);

  const departmentRows = useMemo(
    () =>
      [...departments]
        .map((department) => ({
          label: department.name || "Unnamed",
          members:
            Number(department.employeeCount) ||
            (Array.isArray(department.employees) ? department.employees.length : 0),
        }))
        .sort((left, right) => right.members - left.members)
        .slice(0, 8),
    [departments],
  );

  const recentMembers = useMemo(
    () =>
      [...members]
        .sort(
          (left, right) =>
            new Date(right.joinedAt || right.createdAt || 0).getTime() -
            new Date(left.joinedAt || left.createdAt || 0).getTime(),
        )
        .slice(0, 8),
    [members],
  );

  const departmentChartOptions = {
    chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold" },
    plotOptions: { bar: { borderRadius: 4, columnWidth: "44%" } },
    dataLabels: { enabled: false },
    grid: { borderColor: "#EEF2F7" },
    xaxis: { categories: departmentRows.map((department) => department.label) },
    colors: ["#2563EB"],
    stroke: { show: true, width: 2, colors: ["transparent"] },
    tooltip: { theme: "light" },
  };

  const loading = isPending || access.isLoading;

  return (
    <div className="min-h-full font-pmedium text-[12px] text-slate-900">
      <PageFrame>
        <div
          data-tour="organization-dashboard-banner"
          className="relative mb-6 overflow-hidden rounded-xl border border-blue-100 bg-white shadow-[0_12px_30px_rgba(37,99,235,0.1)]"
        >
          <div className="relative h-44 w-full sm:h-[12rem]">
            <img
              src={organizationBannerImage}
              alt=""
              aria-hidden="true"
              className="absolute inset-y-0 right-0 h-full w-full object-cover object-center sm:w-[64%]"
              style={{
                WebkitMaskImage: "linear-gradient(to right, transparent 0%, black 22%, black 100%)",
                maskImage: "linear-gradient(to right, transparent 0%, black 22%, black 100%)",
              }}
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-br from-[#2563EB]/45 via-[#3b82f6]/25 to-[#60a5fa]/15"
            />
            <div
              aria-hidden="true"
              className="absolute inset-y-0 left-0 w-full bg-white/90 sm:w-[66%]"
              style={{
                WebkitMaskImage: "linear-gradient(to right, black 0%, black 76%, transparent 100%)",
                maskImage: "linear-gradient(to right, black 0%, black 76%, transparent 100%)",
              }}
            />
            <div className="absolute inset-y-0 left-0 flex w-full flex-col justify-center gap-2.5 px-6 py-6 sm:w-[78%]">
              <h1 className="flex flex-wrap items-center gap-x-1 text-[22px] font-pbold uppercase leading-[0.95] tracking-tight sm:text-[28px]">
                <span className="text-primary">Organization Management</span>{" "}
                <span className="text-accent">Dashboard</span>
              </h1>
              <p className="max-w-md text-[11px] font-pmedium leading-5 text-slate-500">
                Workspace users, roles, department ownership, and access health in one view.
              </p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {["Users", "Roles", "Departments", "Access"].map((tag) => (
                  <span key={tag} className="rounded-full border border-blue-100 bg-blue-50 px-2.5 py-1 text-[9px] font-pmedium uppercase tracking-[0.06em] text-blue-600">
                    {tag}
                  </span>
                ))}
              </div>
            </div>
            <div data-tour="organization-dashboard-unit-scope" className="absolute right-6 top-5 z-10">
              <UnitScopeSelector value={unitScope} onChange={setUnitScope} variant="banner" />
            </div>
          </div>
        </div>

        {isError && !loading ? (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] text-amber-800">
            <AlertTriangle size={16} /> Organization data could not be refreshed just now.
          </div>
        ) : null}

        {loading ? (
          <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 8 }, (_, index) => (
              <div key={index} className="h-[112px] animate-pulse rounded-xl bg-slate-100" />
            ))}
          </div>
        ) : (
          <div className="mb-6">
            <MetricCardGrid
              tourId="organization-dashboard-stats"
              columns={4}
              cards={[
                {
                  label: "Total users",
                  value: members.length,
                  note: "All workspace user records",
                  badge: "Users",
                  progress: 100,
                  icon: Users,
                  tone: "blue",
                },
                {
                  label: "Active users",
                  value: activeCount,
                  note: userLimit
                    ? `${activeCount}/${userLimit} account capacity used`
                    : "Enabled workspace accounts",
                  badge: "Active",
                  progress: userLimit ? Math.round((activeCount / userLimit) * 100) : 100,
                  icon: UserCheck,
                  tone: "emerald",
                },
                {
                  label: "Disabled users",
                  value: disabledMembers.length,
                  note: "Accounts without workspace access",
                  badge: "Disabled",
                  progress: members.length
                    ? Math.round((disabledMembers.length / members.length) * 100)
                    : 0,
                  icon: UserX,
                  tone: "rose",
                },
                {
                  label: "Pending invites",
                  value: invitedMembers.length,
                  note: "Invitations awaiting onboarding",
                  badge: "Invited",
                  progress: members.length
                    ? Math.round((invitedMembers.length / members.length) * 100)
                    : 0,
                  icon: Mail,
                  tone: "amber",
                },
                {
                  label: "Departments",
                  value: isModuleEnabled(ORGANIZATION_DASHBOARD_MODULES[1])
                    ? departments.length
                    : "—",
                  note: "Departments available on this plan",
                  badge: "Plan",
                  progress: isModuleEnabled(ORGANIZATION_DASHBOARD_MODULES[1]) ? 100 : 0,
                  icon: Building2,
                  tone: "violet",
                },
                {
                  label: "Managers assigned",
                  value: isModuleEnabled(ORGANIZATION_DASHBOARD_MODULES[1])
                    ? managersAssigned
                    : "—",
                  note: "Departments with accountable managers",
                  badge: "Managers",
                  progress: departments.length
                    ? Math.round((managersAssigned / departments.length) * 100)
                    : 0,
                  icon: Crown,
                  tone: "emerald",
                },
                {
                  label: "Need manager",
                  value: isModuleEnabled(ORGANIZATION_DASHBOARD_MODULES[1])
                    ? departmentsNeedingManager
                    : "—",
                  note: "Departments missing a manager",
                  badge: "Action",
                  progress: departments.length
                    ? Math.round((departmentsNeedingManager / departments.length) * 100)
                    : 0,
                  icon: AlertTriangle,
                  tone: "amber",
                },
                {
                  label: "Member assignments",
                  value: isModuleEnabled(ORGANIZATION_DASHBOARD_MODULES[1])
                    ? departmentAssignments
                    : "—",
                  note: "Department-linked member records",
                  badge: "Linked",
                  progress: members.length
                    ? Math.round((departmentAssignments / members.length) * 100)
                    : 0,
                  icon: ShieldCheck,
                  tone: "cyan",
                },
              ]}
            />
          </div>
        )}

        <div className="mb-6">
          <ModuleGridSection
            tourId="organization-dashboard-modules"
            title="Manage organization"
            description="Open the organization sections enabled for your plan and access."
            columns={2}
            items={ORGANIZATION_DASHBOARD_MODULES.map((module) => {
              const Icon = module.icon;
              const locked = !isModuleEnabled(module);
              return {
                icon: <Icon size={19} />,
                title: module.label,
                route: module.route,
                description: module.description,
                color: module.color,
                meta: module.id === "platform-users"
                  ? `${members.length} platform users`
                  : locked
                    ? undefined
                    : `${departments.length} departments`,
                locked,
                lockedReason: locked
                  ? access.plan === "basic"
                    ? "Available on Professional and eligible Custom plans"
                    : "This section has not been granted for your access"
                  : undefined,
                state: { fromSection: "organization-dashboard" },
              };
            })}
          />
        </div>

        {!loading ? (
          <>
            <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
              <SectionCard dataTour="organization-dashboard-roles" title="Users by role" subtitle="Current workspace users grouped by access role.">
                {roleMix.length ? (
                  <DonutChart centerLabel="Users" labels={roleMix.map((item) => item.label)} series={roleMix.map((item) => item.value)} colors={ROLE_COLORS.slice(0, roleMix.length)} tooltipValue={roleMix.map((item) => `${item.value} users`)} wrapLabels />
                ) : (
                  <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">No users recorded yet.</div>
                )}
              </SectionCard>
              <SectionCard dataTour="organization-dashboard-status" title="Account status" subtitle="Workspace users grouped by onboarding and access status.">
                {statusMix.length ? (
                  <DonutChart centerLabel="Users" labels={statusMix.map((item) => item.label)} series={statusMix.map((item) => item.value)} colors={["#22C55E", "#F59E0B", "#EF4444", "#2563EB"].slice(0, statusMix.length)} tooltipValue={statusMix.map((item) => `${item.value} users`)} wrapLabels />
                ) : (
                  <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">No account status data yet.</div>
                )}
              </SectionCard>
              <SectionCard dataTour="organization-dashboard-departments" title="Department size" subtitle="Top enabled departments by assigned member count.">
                {isModuleEnabled(ORGANIZATION_DASHBOARD_MODULES[1]) && departmentRows.length ? (
                  <GroupedBarGraph options={departmentChartOptions} series={[{ name: "Members", data: departmentRows.map((department) => department.members) }]} />
                ) : (
                  <div className="flex h-[280px] items-center justify-center px-6 text-center text-[11px] text-slate-500">
                    {access.plan === "basic" ? "Department management is available on higher plans." : "No department assignments recorded yet."}
                  </div>
                )}
              </SectionCard>
            </div>

            <SectionCard dataTour="organization-dashboard-recent" title="Recent platform users" subtitle="Latest user and invitation records from Organization Management." bodyClassName="">
              {recentMembers.length ? (
                <div className="max-h-[360px] min-h-[240px] overflow-y-auto overflow-x-hidden">
                  <table className="w-full table-fixed border-collapse text-left">
                    <thead className="sticky top-0 z-10 bg-slate-50 text-[10px] font-pmedium uppercase tracking-[0.06em] text-slate-500">
                      <tr>
                        <th className="w-[24%] px-5 py-3">Platform user</th>
                        <th className="w-[26%] px-4 py-3">Email</th>
                        <th className="w-[15%] px-4 py-3">Role</th>
                        <th className="w-[18%] px-4 py-3">Department</th>
                        <th className="w-[10%] px-4 py-3">Status</th>
                        <th className="w-[12%] px-5 py-3">Joined</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {recentMembers.map((member, index) => (
                        <tr key={member.userId || member.id || member._id || `${member.email}-${index}`} className="text-[11px] text-slate-600 hover:bg-blue-50/30">
                          <td className="truncate px-5 py-3 font-pmedium text-slate-900">{memberName(member)}</td>
                          <td className="truncate px-4 py-3">{member.email || "Not recorded"}</td>
                          <td className="truncate px-4 py-3">{readable(member.role, "Unassigned")}</td>
                          <td className="truncate px-4 py-3">{member.departmentNames?.join(", ") || "All Departments"}</td>
                          <td className="truncate px-4 py-3">
                            <span className={statusPillClass(member.status || "active")}>{readable(member.status, "Active")}</span>
                          </td>
                          <td className="truncate px-5 py-3">{memberDate(member)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="px-5 py-12 text-center text-[11px] text-slate-500">No organization users have been recorded yet.</div>
              )}
            </SectionCard>
          </>
        ) : null}
      </PageFrame>
    </div>
  );
}
