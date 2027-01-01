import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  Clock3,
  Eye,
  FileCheck2,
  Send,
  ShieldCheck,
  UserCheck,
  Users,
  XCircle,
} from "lucide-react";
import DonutChart from "@/pages/Dashboard/FrontendDashboard/dashboard/InsightDonutChart";
import GroupedBarGraph from "../../components/graphs/GroupedBarGraph";
import PageShell from "../../components/page/PageShell";
import HeroBanner from "../../components/page/HeroBanner";
import MetricCardGrid, { type MetricCard } from "../../components/page/MetricCardGrid";
import ModuleGridSection from "../../components/page/ModuleGridSection";
import leaveBannerImage from "../../assets/module-banners/leave-requests-banner.webp";
import {
  canAccessAdminDashboard,
  canAccessAdministrationDashboard,
  canAccessFinanceDashboard,
  canAccessHRDashboard,
  canAccessITDashboard,
  canAccessMaintenanceDashboard,
  canAccessSalesDashboard,
  canAccessTechDashboard,
  getStoredUser,
} from "../../lib/auth-session";
import { statusPillClass } from "../../lib/status-pill";
import { getLeaveRequests } from "../../services/leave-requests";
import { extractDepartmentLabel } from "../../utils/user-helpers";
import UnitScopeSelector, { unitScopeQueryParam, type UnitScope } from "../../components/UnitScopeSelector";

type LeaveRecord = Record<string, any>;

const normalize = (value: unknown) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

const readable = (value: unknown, fallback = "Not recorded") => {
  const text = String(value || "").trim();
  if (!text) return fallback;
  return text
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const dateKey = (value: unknown) => String(value || "").slice(0, 10);

const formatDate = (value: unknown) => {
  const text = dateKey(value);
  const date = new Date(text ? `${text}T12:00:00` : "");
  if (Number.isNaN(date.getTime())) return "Not recorded";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const requestDate = (record: LeaveRecord) =>
  record.createdAt || record.requestedAt || record.startDate;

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
    <section
      data-tour={tourId}
      className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
    >
      <div className="border-b border-slate-100 px-4 py-3 sm:px-5 sm:py-4">
        <h2 className="text-[11px] font-pmedium uppercase tracking-[0.08em] text-[#1E3D73]">
          {title}
        </h2>
        <p className="mt-1 text-[11px] text-slate-500">{subtitle}</p>
      </div>
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

export default function LeaveRequestsDashboard() {
  const navigate = useNavigate();
  const [records, setRecords] = useState<LeaveRecord[]>([]);
  const [leaveBalances, setLeaveBalances] = useState<
    Record<string, { total?: number; used?: number; remaining?: number }>
  >({});
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const user = useMemo(() => getStoredUser(), []);
  const role = normalize(user?.workspaceMembership?.role || user?.role);
  const departments = useMemo(
    () =>
      [
        ...(Array.isArray(user?.workspaceMembership?.departments)
          ? user.workspaceMembership.departments
          : []),
        user?.workspaceMembership?.department,
        user?.department,
        user?.workspace?.department,
      ]
        .map(extractDepartmentLabel)
        .filter(Boolean),
    [user],
  );
  const isOwner = role === "owner" || role === "founder";
  const isSuperAdmin = role === "super_admin";
  const isFounderScope = isOwner || isSuperAdmin;
  const [unitScope, setUnitScope] = useState<UnitScope>("current");
  const isAdmin =
    canAccessAdminDashboard(user) ||
    role === "admin" ||
    role === "admin_manager";
  const canApprove =
    isOwner ||
    isSuperAdmin ||
    isAdmin ||
    role === "manager" ||
    role.endsWith("_manager") ||
    canAccessHRDashboard(user) ||
    canAccessAdministrationDashboard(user) ||
    canAccessSalesDashboard(user) ||
    canAccessFinanceDashboard(user) ||
    canAccessTechDashboard(user) ||
    canAccessITDashboard(user) ||
    canAccessMaintenanceDashboard(user);
  const canSeeAssignedDepartments = isAdmin && departments.length > 0;
  const canSeeCompany = isOwner || isSuperAdmin;

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    getLeaveRequests(isFounderScope ? unitScopeQueryParam(unitScope) : undefined)
      .then((response) => {
        if (cancelled) return;
        const data = response?.data || response || {};
        setRecords(Array.isArray(data.leaveRequests) ? data.leaveRequests : []);
        setLeaveBalances(data.leaveBalances?.balances || {});
        setLoadError("");
      })
      .catch(() => {
        if (!cancelled) {
          setRecords([]);
          setLeaveBalances({});
          setLoadError("Leave request data could not be refreshed just now.");
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isFounderScope, unitScope]);

  const todayKey = new Date().toISOString().slice(0, 10);
  const currentUserId = String(user?.id || user?._id || "");
  const currentUserName = String(user?.fullName || user?.name || "")
    .trim()
    .toLowerCase();

  const isMine = (record: LeaveRecord) =>
    record.isMe === true ||
    (currentUserId && String(record.requesterUserId || "") === currentUserId) ||
    (currentUserName &&
      String(record.employeeName || "")
        .trim()
        .toLowerCase() === currentUserName);

  const stats = useMemo(() => {
    const countStatus = (status: string) =>
      records.filter((record) => normalize(record.status) === status).length;
    const approved = records.filter(
      (record) => normalize(record.status) === "approved",
    );
    const availableBalance = Object.values(leaveBalances).reduce(
      (sum, balance) => sum + Math.max(0, Number(balance?.remaining || 0)),
      0,
    );
    const totalBalance = Object.values(leaveBalances).reduce(
      (sum, balance) => sum + Math.max(0, Number(balance?.total || 0)),
      0,
    );
    const requestedDays = records.reduce(
      (sum, record) => sum + Math.max(0, Number(record.days || 0)),
      0,
    );

    return {
      total: records.length,
      pending: countStatus("pending"),
      approved: approved.length,
      rejected: countStatus("rejected"),
      onLeaveToday: approved.filter(
        (record) =>
          dateKey(record.startDate) <= todayKey &&
          dateKey(record.endDate || record.startDate) >= todayKey,
      ).length,
      upcoming: approved.filter(
        (record) => dateKey(record.startDate) > todayKey,
      ).length,
      approvedDays: approved.reduce(
        (sum, record) => sum + Math.max(0, Number(record.days || 0)),
        0,
      ),
      availableBalance,
      totalBalance,
      requestedDays,
    };
  }, [leaveBalances, records, todayKey]);

  const statusBreakdown = useMemo(() => {
    const groups = new Map<string, number>();
    records.forEach((record) => {
      const label = readable(record.status, "Pending");
      groups.set(label, (groups.get(label) || 0) + 1);
    });
    return [...groups.entries()].sort((left, right) => right[1] - left[1]);
  }, [records]);

  const typeBreakdown = useMemo(() => {
    const groups = new Map<string, number>();
    records.forEach((record) => {
      const label = readable(record.leaveType, "Leave");
      groups.set(label, (groups.get(label) || 0) + 1);
    });
    return [...groups.entries()].sort((left, right) => right[1] - left[1]);
  }, [records]);

  const monthLabels = useMemo(() => {
    const anchor = new Date();
    return Array.from({ length: 12 }, (_, index) => {
      const date = new Date(
        anchor.getFullYear(),
        anchor.getMonth() - (11 - index),
        1,
      );
      return date.toLocaleDateString("en-US", { month: "short" });
    });
  }, []);

  const monthlyTrend = useMemo(() => {
    const anchor = new Date();
    const submitted = new Array(12).fill(0);
    const approved = new Array(12).fill(0);
    const monthIndex = (value: unknown) => {
      const date = new Date(String(value || ""));
      if (Number.isNaN(date.getTime())) return -1;
      const difference =
        (anchor.getFullYear() - date.getFullYear()) * 12 +
        anchor.getMonth() -
        date.getMonth();
      const index = 11 - difference;
      return index >= 0 && index < 12 ? index : -1;
    };

    records.forEach((record) => {
      const submittedIndex = monthIndex(requestDate(record));
      if (submittedIndex >= 0) submitted[submittedIndex] += 1;
      if (normalize(record.status) === "approved") {
        const approvedIndex = monthIndex(
          record.actionedAt || requestDate(record),
        );
        if (approvedIndex >= 0) approved[approvedIndex] += 1;
      }
    });
    return { submitted, approved };
  }, [records]);

  const departmentBreakdown = useMemo(() => {
    const groups = new Map<string, { requested: number; approved: number }>();
    records.forEach((record) => {
      const department = readable(record.department, "Unassigned");
      const entry = groups.get(department) || { requested: 0, approved: 0 };
      entry.requested += Number(record.days || 0);
      if (normalize(record.status) === "approved")
        entry.approved += Number(record.days || 0);
      groups.set(department, entry);
    });
    return [...groups.entries()]
      .sort((left, right) => right[1].requested - left[1].requested)
      .slice(0, 8);
  }, [records]);

  const recentRecords = useMemo(
    () =>
      [...records]
        .sort(
          (left, right) =>
            new Date(requestDate(right) || 0).getTime() -
            new Date(requestDate(left) || 0).getTime(),
        )
        .slice(0, 10),
    [records],
  );

  const metricCards: MetricCard[] = [
    {
      label: "Total requests",
      value: stats.total,
      note: "All requests visible to your role",
      icon: CalendarClock,
      tone: "blue",
      badge: "All",
      progress: stats.total ? 100 : 0,
    },
    {
      label: "Pending",
      value: stats.pending,
      note: "Awaiting approval action",
      icon: Clock3,
      tone: "amber",
      badge: "Open",
      progress: stats.total ? (stats.pending / stats.total) * 100 : 0,
    },
    {
      label: "Approved",
      value: stats.approved,
      note: "Approved in current data",
      icon: CheckCircle2,
      tone: "emerald",
      badge: stats.approved ? "Approved" : "None",
      progress: stats.total ? (stats.approved / stats.total) * 100 : 0,
    },
    {
      label: "Rejected",
      value: stats.rejected,
      note: "Declined by approval chain",
      icon: XCircle,
      tone: "rose",
      badge: stats.rejected ? "Declined" : "None",
      progress: stats.total ? (stats.rejected / stats.total) * 100 : 0,
    },
    {
      label: "On leave today",
      value: stats.onLeaveToday,
      note: "Approved leave active today",
      icon: UserCheck,
      tone: "violet",
      badge: "Today",
      progress: stats.total ? (stats.onLeaveToday / stats.total) * 100 : 0,
    },
    {
      label: "Upcoming leave",
      value: stats.upcoming,
      note: "Starts after today",
      icon: CalendarCheck,
      tone: "cyan",
      badge: stats.upcoming ? "Scheduled" : "None",
      progress: stats.total ? (stats.upcoming / stats.total) * 100 : 0,
    },
    {
      label: "Approved days",
      value: stats.approvedDays.toFixed(1),
      note: "Approved leave days total",
      icon: FileCheck2,
      tone: "blue",
      badge: "Days",
      progress: stats.requestedDays
        ? (stats.approvedDays / stats.requestedDays) * 100
        : 0,
    },
    {
      label: "Available balance",
      value: stats.availableBalance.toFixed(1),
      note: "Remaining configured leave balance",
      icon: AlertCircle,
      tone: "slate",
      badge: "Remaining",
      progress: stats.totalBalance
        ? (stats.availableBalance / stats.totalBalance) * 100
        : 0,
    },
  ];

  const modules = [
    {
      title: "My Leaves",
      icon: <Send size={19} />,
      route: "/common-modules/leave-requests/my-leaves",
      description:
        "Apply for leave and track your balances and request history",
      color: "#2563EB",
      meta: `${records.filter(isMine).length} requests`,
      state: {
        fromSection: "leave-requests-dashboard",
        moduleTitle: "My Leaves",
      },
      enabled: true,
    },
    {
      title: "Approval Queue",
      icon: <ShieldCheck size={19} />,
      route: "/common-modules/leave-requests/approval-queue",
      description: "Review pending requests routed to your approval chain",
      color: "#059669",
      meta: `${stats.pending} pending`,
      state: {
        fromSection: "leave-requests-dashboard",
        moduleTitle: "Approval Queue",
      },
      enabled: canApprove,
    },
    {
      title: "Assigned Department Leaves",
      icon: <Users size={19} />,
      route: "/common-modules/leave-requests/assigned-department-leaves",
      description: "Monitor leave activity across your assigned departments",
      color: "#EA580C",
      meta: `${departments.length} departments`,
      state: {
        fromSection: "leave-requests-dashboard",
        moduleTitle: "Assigned Department Leaves",
      },
      enabled: canSeeAssignedDepartments,
    },
    {
      title: "Company Leaves",
      icon: <Building2 size={19} />,
      route: "/common-modules/leave-requests/company-leaves",
      description: "Review company-wide leave records and workforce impact",
      color: "#7C3AED",
      meta: `${records.length} records`,
      state: {
        fromSection: "leave-requests-dashboard",
        moduleTitle: "Company Leaves",
      },
      enabled: canSeeCompany,
    },
  ].filter((module) => module.enabled);

  const trendOptions = {
    chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold" },
    plotOptions: { bar: { borderRadius: 4, columnWidth: "52%" } },
    dataLabels: { enabled: false },
    grid: { borderColor: "#EEF2F7" },
    xaxis: { categories: monthLabels },
    colors: ["#2563EB", "#10B981"],
    stroke: { show: true, width: 2, colors: ["transparent"] },
    tooltip: { theme: "light" },
  };

  const departmentOptions = {
    chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold" },
    plotOptions: { bar: { borderRadius: 4, columnWidth: "50%" } },
    dataLabels: { enabled: false },
    grid: { borderColor: "#EEF2F7" },
    xaxis: { categories: departmentBreakdown.map(([label]) => label) },
    colors: ["#2563EB", "#10B981"],
    stroke: { show: true, width: 2, colors: ["transparent"] },
    tooltip: { theme: "light" },
  };

  return (
    <PageShell>
      <HeroBanner
        tourId="leave-requests-dashboard-banner"
        image={leaveBannerImage}
        titlePrimary="Leave Requests"
        titleAccent="Dashboard"
        description="Live leave balances, approval workload, workforce availability, and request outcomes for the current workspace."
        tags={["Requests", "Approvals", "Balances", "Availability"]}
        rightSlot={
          isFounderScope ? (
            <div data-tour="leave-requests-dashboard-unit-scope">
              <UnitScopeSelector
                value={unitScope}
                onChange={setUnitScope}
                variant="banner"
              />
            </div>
          ) : undefined
        }
      />

      {loadError && !isLoading ? (
        <div data-tour="leave-requests-dashboard-load-error" className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] text-amber-800">
          <AlertTriangle size={16} /> {loadError}
        </div>
      ) : null}

      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {Array.from({ length: 8 }, (_, index) => (
            <div
              key={index}
              className="h-[112px] animate-pulse rounded-2xl bg-slate-100"
            />
          ))}
        </div>
      ) : (
        <div className="mb-6">
          <MetricCardGrid
            tourId="leave-requests-dashboard-stats"
            columns={4}
            cards={metricCards}
          />
        </div>
      )}

      <ModuleGridSection
        tourId="leave-requests-dashboard-modules"
        title="Manage leave requests"
        description="Open the leave views available for your role and approval scope."
        items={modules}
      />

      {!isLoading ? (
        <>
          <SectionCard
            tourId="leave-requests-dashboard-trend"
            title="Leave request trend"
            subtitle="Requests submitted versus approved across the last 12 calendar months."
          >
            {records.length ? (
              <GroupedBarGraph
                options={trendOptions}
                series={[
                  { name: "Submitted", data: monthlyTrend.submitted },
                  { name: "Approved", data: monthlyTrend.approved },
                ]}
              />
            ) : (
              <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                No leave activity recorded yet.
              </div>
            )}
          </SectionCard>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <SectionCard
              tourId="leave-requests-dashboard-status"
              title="Request status"
              subtitle="Current requests grouped by approval outcome."
            >
              {statusBreakdown.length ? (
                <DonutChart
                  centerLabel="Requests"
                  labels={statusBreakdown.map(([label]) => label)}
                  series={statusBreakdown.map(([, value]) => value)}
                />
              ) : (
                <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                  No request statuses available yet.
                </div>
              )}
            </SectionCard>
            <SectionCard
              tourId="leave-requests-dashboard-types"
              title="Leave type mix"
              subtitle="Leave demand grouped by configured leave type."
            >
              {typeBreakdown.length ? (
                <DonutChart
                  centerLabel="Leave types"
                  labels={typeBreakdown.map(([label]) => label)}
                  series={typeBreakdown.map(([, value]) => value)}
                />
              ) : (
                <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                  No leave type data available yet.
                </div>
              )}
            </SectionCard>
          </div>

          {canApprove ? (
            <SectionCard
              tourId="leave-requests-dashboard-departments"
              title="Leave impact by department"
              subtitle="Requested leave days compared with approved days across departments."
            >
              {departmentBreakdown.length ? (
                <GroupedBarGraph
                  options={departmentOptions}
                  series={[
                    {
                      name: "Requested days",
                      data: departmentBreakdown.map(
                        ([, values]) => values.requested,
                      ),
                    },
                    {
                      name: "Approved days",
                      data: departmentBreakdown.map(
                        ([, values]) => values.approved,
                      ),
                    },
                  ]}
                />
              ) : (
                <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                  No department leave data available yet.
                </div>
              )}
            </SectionCard>
          ) : null}

          <SectionCard
            tourId="leave-requests-dashboard-recent"
            title="Recent leave requests"
            subtitle="Latest request activity with employee, dates, duration, type, and approval status."
            bodyClassName="p-0"
          >
            <div className="overflow-x-auto">
              <table className="phone-cards w-full lg:min-w-[900px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[10px] font-pmedium uppercase tracking-[0.06em] text-slate-500">
                    <th className="px-5 py-3.5">Employee</th>
                    <th className="px-5 py-3.5">Department</th>
                    <th className="px-5 py-3.5">Leave type</th>
                    <th className="px-5 py-3.5">From</th>
                    <th className="px-5 py-3.5">To</th>
                    <th className="px-5 py-3.5">Days</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">View</th>
                  </tr>
                </thead>
                <tbody>
                  {recentRecords.length ? (
                    recentRecords.map((record, index) => (
                      <tr
                        key={String(
                          record.recordId ||
                            record.id ||
                            `${record.employeeName}-${dateKey(record.startDate)}-${index}`,
                        )}
                        className="border-b border-slate-100 text-[11px] last:border-0 hover:bg-slate-50/60"
                      >
                        <td data-label="Employee" className="px-5 py-3.5 font-pmedium text-slate-900">
                          {record.employeeName || "Employee"}
                        </td>
                        <td data-label="Department" className="px-5 py-3.5 text-slate-600">
                          {readable(record.department, "Unassigned")}
                        </td>
                        <td data-label="Leave type" className="px-5 py-3.5 text-slate-600">
                          {readable(record.leaveType, "Leave")}
                        </td>
                        <td data-label="From" className="px-5 py-3.5 text-slate-600">
                          {formatDate(record.startDate)}
                        </td>
                        <td data-label="To" className="px-5 py-3.5 text-slate-600">
                          {formatDate(record.endDate || record.startDate)}
                        </td>
                        <td data-label="Days" className="px-5 py-3.5 text-slate-600">
                          {Number(record.days || 0).toFixed(1)}
                        </td>
                        <td data-label="Status" className="px-5 py-3.5">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-[9px] font-pmedium ${statusPillClass(record.status)}`}
                          >
                            {readable(record.status, "Pending")}
                          </span>
                        </td>
                        <td data-label="View" className="px-5 py-3.5 text-right">
                          <button
                            type="button"
                            title="Open leave request"
                            onClick={() =>
                              navigate(
                                canApprove && !isMine(record)
                                  ? "/common-modules/leave-requests/approval-queue"
                                  : "/common-modules/leave-requests/my-leaves",
                              )
                            }
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-blue-100 bg-blue-50 text-blue-600 transition hover:border-blue-200 hover:bg-blue-100"
                          >
                            <Eye size={14} />
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-5 py-12 text-center text-[11px] text-slate-500"
                      >
                        No leave requests available yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </>
      ) : null}
    </PageShell>
  );
}
