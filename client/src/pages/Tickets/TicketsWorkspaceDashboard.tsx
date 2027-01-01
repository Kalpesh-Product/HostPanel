import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock3,
  Inbox,
  Lock,
  Send,
  TicketCheck,
  UserCheck,
  Users,
} from "lucide-react";
import ReactApexChart from "react-apexcharts";
import DonutChart from "@/pages/Dashboard/FrontendDashboard/dashboard/InsightDonutChart";
import GroupedBarGraph from "../../components/graphs/GroupedBarGraph";
import ActivityPeriodChart from "../../components/graphs/ActivityPeriodChart";
import PageShell from "../../components/page/PageShell";
import HeroBanner from "../../components/page/HeroBanner";
import MetricCardGrid, {
  type MetricCard,
} from "../../components/page/MetricCardGrid";
import ModuleGridSection from "../../components/page/ModuleGridSection";
import ticketBannerImage from "../../assets/module-banners/ticket-management-banner.webp";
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
import { getTenantCompanies } from "../../services/tenant-companies";
import { getTickets } from "../../services/tickets";
import { useActivityPeriods, type ActivityBand } from "../../hooks/useActivityPeriods";
import UnitScopeSelector, {
  unitScopeQueryParam,
  type UnitScope,
} from "../../components/UnitScopeSelector";

type TicketRecord = Record<string, any>;

const normalize = (value: unknown) =>
  String(value || "")
    .trim()
    .toLowerCase();

const readable = (value: unknown, fallback = "Not recorded") => {
  const label = String(value || "").trim();
  if (!label) return fallback;
  return label.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const ticketDate = (ticket: TicketRecord) =>
  ticket.updatedAt || ticket.createdAt || ticket.requestedAt;

const dateLabel = (value: unknown) => {
  const date = new Date(String(value || ""));
  if (Number.isNaN(date.getTime())) return "Not recorded";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const indiaDateKey = (value: unknown = new Date()) => {
  const date = new Date(String(value || ""));
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
};

const isCompletedStatus = (status: unknown) =>
  ["resolved", "closed"].includes(normalize(status));

const getTicketActivityDate = (ticket: TicketRecord) => ticket.createdAt || ticket.requestedAt;

const TICKET_ACTIVITY_BANDS: ActivityBand<TicketRecord>[] = [
  { key: "total", label: "Total Tickets" },
  { key: "completed", label: "Resolved / Closed", predicate: (ticket) => isCompletedStatus(ticket.status) },
  { key: "open", label: "Open", predicate: (ticket) => normalize(ticket.status).replace("_", " ") === "open" },
  { key: "inProgress", label: "In Progress", predicate: (ticket) => normalize(ticket.status).replace("_", " ") === "in progress" },
];

const ticketAgeDays = (ticket: TicketRecord) => {
  const createdAt = new Date(String(ticket.createdAt || ticket.requestedAt || ""));
  if (Number.isNaN(createdAt.getTime())) return 0;
  return Math.max(0, Math.floor((Date.now() - createdAt.getTime()) / 86400000));
};

function SectionCard({
  title,
  subtitle,
  bodyClassName = "p-3 sm:p-5",
  tourId,
  children,
}: {
  title: string;
  subtitle: string;
  bodyClassName?: string;
  tourId?: string;
  children: ReactNode;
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

export default function TicketsWorkspaceDashboard() {
  const [tickets, setTickets] = useState<TicketRecord[]>([]);
  const [tenantCompanyCount, setTenantCompanyCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const {
    period: activityPeriod,
    setPeriod: setActivityPeriod,
    movePeriod: moveActivityPeriod,
    canMovePrevious,
    canMoveNext,
    categories: activityCategories,
    series: activitySeriesMap,
    total: activityTotal,
    periodLabel: activityPeriodLabel,
  } = useActivityPeriods<TicketRecord>({
    records: tickets,
    getDate: getTicketActivityDate,
    bands: TICKET_ACTIVITY_BANDS,
  });
  const user = useMemo(() => getStoredUser(), []);

  const normalizedRole = normalize(user?.workspaceMembership?.role || user?.role || "owner");
  const isOwner = normalizedRole === "owner" || normalizedRole === "founder";
  const isSuperAdmin = normalizedRole === "super_admin" || normalizedRole === "super-admin";
  const isFounderScope = isOwner || isSuperAdmin;
  const [unitScope, setUnitScope] = useState<UnitScope>("current");
  const isAdmin = canAccessAdminDashboard(user);
  const isDepartmentManager =
    canAccessHRDashboard(user) ||
    canAccessAdministrationDashboard(user) ||
    canAccessSalesDashboard(user) ||
    canAccessFinanceDashboard(user) ||
    canAccessTechDashboard(user) ||
    canAccessITDashboard(user) ||
    canAccessMaintenanceDashboard(user) ||
    normalizedRole === "manager" ||
    normalizedRole.endsWith("_manager") ||
    normalizedRole.endsWith("-manager");
  const isEmployee = !isOwner && !isSuperAdmin && !isAdmin && !isDepartmentManager;
  const departmentNames = [
    ...(Array.isArray(user?.workspaceMembership?.departments)
      ? user.workspaceMembership.departments
      : []),
    user?.workspaceMembership?.department,
    user?.department,
  ]
    .map((department) =>
      typeof department === "string"
        ? department
        : department?.name || department?.departmentName || department?.label,
    )
    .map(normalize)
    .filter(Boolean);
  const canSeeTenantCompany =
    isOwner ||
    isSuperAdmin ||
    (isAdmin && departmentNames.includes("administration")) ||
    ((isDepartmentManager || isEmployee) && departmentNames.includes("administration"));

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    Promise.allSettled([
      getTickets({
        page: 1,
        limit: 500,
        ...(isFounderScope ? unitScopeQueryParam(unitScope) : {}),
      }),
      getTenantCompanies({ page: 1, limit: 1 }),
    ])
      .then(([ticketsResult, tenantCompaniesResult]) => {
        if (cancelled) return;
        if (ticketsResult.status === "fulfilled") {
          const response = ticketsResult.value;
          const records = Array.isArray(response)
            ? response
            : response?.tickets || response?.items || [];
          setTickets(Array.isArray(records) ? records : []);
          setLoadError("");
        } else {
          setTickets([]);
          setLoadError("Ticket data could not be refreshed just now.");
        }

        if (tenantCompaniesResult.status === "fulfilled") {
          const payload = tenantCompaniesResult.value?.data || {};
          const companies = Array.isArray(payload.tenants) ? payload.tenants : [];
          setTenantCompanyCount(Number(payload.total || payload.totalCount || companies.length || 0));
        } else {
          setTenantCompanyCount(0);
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isFounderScope, unitScope]);

  const stats = useMemo(() => {
    const countStatus = (status: string) =>
      tickets.filter((ticket) => normalize(ticket.status) === status).length;
    const departments = new Set(
      tickets.map((ticket) => normalize(ticket.department)).filter(Boolean),
    );

    return {
      total: tickets.length,
      open: countStatus("open"),
      inProgress: tickets.filter((ticket) =>
        ["in progress", "in_progress"].includes(normalize(ticket.status)),
      ).length,
      resolved: countStatus("resolved"),
      closed: countStatus("closed"),
      unassigned: tickets.filter(
        (ticket) => !ticket.assigneeUserId && !ticket.assignedTo && !ticket.assignee,
      ).length,
      urgent: tickets.filter((ticket) =>
        ["high", "urgent", "critical"].includes(normalize(ticket.priority)),
      ).length,
      departments: departments.size,
    };
  }, [tickets]);

  const statusBreakdown = useMemo(() => {
    const groups = new Map<string, number>();
    tickets.forEach((ticket) => {
      const label = readable(ticket.status, "Open");
      groups.set(label, (groups.get(label) || 0) + 1);
    });
    return [...groups.entries()].sort((left, right) => right[1] - left[1]);
  }, [tickets]);

  const departmentBreakdown = useMemo(() => {
    const groups = new Map<string, number>();
    tickets.forEach((ticket) => {
      const label = readable(ticket.department, "Unassigned");
      groups.set(label, (groups.get(label) || 0) + 1);
    });
    return [...groups.entries()]
      .sort((left, right) => right[1] - left[1])
      .slice(0, 8);
  }, [tickets]);

  const priorityBreakdown = useMemo(() => {
    const groups = new Map<string, number>();
    tickets.forEach((ticket) => {
      const label = readable(ticket.priority, "Not Set");
      groups.set(label, (groups.get(label) || 0) + 1);
    });
    return [...groups.entries()].sort((left, right) => right[1] - left[1]);
  }, [tickets]);

  const todaySnapshot = useMemo(() => {
    const today = indiaDateKey();
    const todayTickets = tickets.filter(
      (ticket) => indiaDateKey(ticket.createdAt || ticket.requestedAt) === today,
    );
    const completedToday = tickets.filter(
      (ticket) =>
        isCompletedStatus(ticket.status) &&
        indiaDateKey(ticket.resolvedAt || ticket.closedAt || ticket.updatedAt) === today,
    ).length;

    return {
      raised: todayTickets.length,
      completed: completedToday,
      open: todayTickets.filter((ticket) => normalize(ticket.status) === "open").length,
      high: todayTickets.filter((ticket) =>
        ["high", "urgent", "critical"].includes(normalize(ticket.priority)),
      ).length,
      medium: todayTickets.filter((ticket) => normalize(ticket.priority) === "medium").length,
      low: todayTickets.filter((ticket) => normalize(ticket.priority) === "low").length,
      assigned: tickets.filter(
        (ticket) =>
          indiaDateKey(ticket.assignedAt) === today &&
          (ticket.assigneeUserId || ticket.assignedTo || ticket.assignee),
      ).length,
      unassigned: todayTickets.filter(
        (ticket) => !ticket.assigneeUserId && !ticket.assignedTo && !ticket.assignee,
      ).length,
      inProgress: tickets.filter(
        (ticket) => normalize(ticket.status).replace("_", " ") === "in progress",
      ).length,
    };
  }, [tickets]);

  const agingRows = useMemo(() => {
    const openTickets = tickets.filter((ticket) => !isCompletedStatus(ticket.status));
    const buckets = [
      { label: "0–1 days", value: 0 },
      { label: "2–3 days", value: 0 },
      { label: "4–7 days", value: 0 },
      { label: "8+ days", value: 0 },
    ];
    openTickets.forEach((ticket) => {
      const age = ticketAgeDays(ticket);
      if (age <= 1) buckets[0].value += 1;
      else if (age <= 3) buckets[1].value += 1;
      else if (age <= 7) buckets[2].value += 1;
      else buckets[3].value += 1;
    });
    return buckets;
  }, [tickets]);

  const departmentHealth = useMemo(() => {
    const groups = new Map<string, { total: number; completed: number }>();
    tickets.forEach((ticket) => {
      const department = readable(ticket.department, "Unassigned");
      const values = groups.get(department) || { total: 0, completed: 0 };
      values.total += 1;
      if (isCompletedStatus(ticket.status)) values.completed += 1;
      groups.set(department, values);
    });
    return [...groups.entries()]
      .map(([department, values]) => ({
        department,
        resolutionRate: values.total
          ? Math.round((values.completed / values.total) * 100)
          : 0,
      }))
      .sort((left, right) => right.resolutionRate - left.resolutionRate)
      .slice(0, 8);
  }, [tickets]);

  const attentionTickets = useMemo(
    () =>
      tickets
        .filter((ticket) => {
          if (isCompletedStatus(ticket.status)) return false;
          const isHigh = ["high", "urgent", "critical"].includes(
            normalize(ticket.priority),
          );
          const isUnassigned =
            !ticket.assigneeUserId && !ticket.assignedTo && !ticket.assignee;
          const dueDate = new Date(String(ticket.dueDate || ""));
          const isOverdue =
            !Number.isNaN(dueDate.getTime()) && dueDate.getTime() < Date.now();
          return isHigh || isUnassigned || isOverdue || ticketAgeDays(ticket) >= 4;
        })
        .sort((left, right) => {
          const score = (ticket: TicketRecord) => {
            const dueDate = new Date(String(ticket.dueDate || ""));
            const overdue = !Number.isNaN(dueDate.getTime()) && dueDate.getTime() < Date.now();
            const unassigned = !ticket.assigneeUserId && !ticket.assignedTo && !ticket.assignee;
            const high = ["high", "urgent", "critical"].includes(normalize(ticket.priority));
            return Number(overdue) * 100 + Number(unassigned) * 50 + Number(high) * 25 + ticketAgeDays(ticket);
          };
          return score(right) - score(left);
        })
        .slice(0, 8),
    [tickets],
  );

  const recentTickets = useMemo(
    () =>
      [...tickets]
        .sort(
          (left, right) =>
            new Date(ticketDate(right) || 0).getTime() -
            new Date(ticketDate(left) || 0).getTime(),
        )
        .slice(0, 10),
    [tickets],
  );

  const queueLabel = isAdmin
    ? "Assigned Departments"
    : isDepartmentManager
      ? "Department Tickets"
      : isEmployee
        ? "Department Queue"
        : "Company Tickets";
  const hasTenantCompanies =
    tenantCompanyCount > 0 ||
    tickets.some((ticket) => ticket.tenantCompanyId || ticket.tenantCompanyName);
  const tenantCompanyCardEnabled = hasTenantCompanies && canSeeTenantCompany;
  const modules = [
    {
      id: "queue",
      label: queueLabel,
      icon: Inbox,
      route: "/common-modules/tickets/list?tab=queue",
      description: "Review incoming tickets for your company or department",
      meta: "Incoming queue",
      color: "#2563EB",
    },
    {
      id: "my_raised",
      label: "Raised Tickets",
      icon: Send,
      route: "/common-modules/tickets/list?tab=my_raised",
      description: "Raise new issues and track them through resolution",
      meta: "You raised",
      color: "#EA580C",
    },
    {
      id: "my_assigned",
      label: "Assigned Tickets",
      icon: UserCheck,
      route: "/common-modules/tickets/list?tab=my_assigned",
      description: "Work on assigned tickets and update their progress",
      meta: "Your workload",
      color: "#059669",
    },
    {
      id: "tenant_company",
      label: "Tenant Company Tickets",
      icon: Building2,
      route: "/common-modules/tickets/list?tab=tenant_company",
      description: "Review tickets raised through tenant company operations",
      meta: "Tenant raised",
      color: "#7C3AED",
    },
  ];

  const share = (value: number) =>
    stats.total ? Math.round((value / stats.total) * 100) : 0;

  const metricCards: MetricCard[] = [
    {
      label: "Total tickets",
      value: stats.total,
      note: "All tickets visible in this unit",
      badge: stats.open ? `${stats.open} open` : "No open work",
      progress: stats.total ? 100 : 0,
      icon: TicketCheck,
      tone: "blue",
    },
    {
      label: "Open",
      value: stats.open,
      note: "Raised tickets awaiting action",
      badge: stats.open ? "Waiting" : "Clear",
      progress: share(stats.open),
      icon: AlertCircle,
      tone: "amber",
    },
    {
      label: "In progress",
      value: stats.inProgress,
      note: "Tickets currently being worked",
      badge: stats.inProgress ? "Active work" : "None",
      progress: share(stats.inProgress),
      icon: Clock3,
      tone: "cyan",
    },
    {
      label: "Resolved",
      value: stats.resolved,
      note: "Issues marked as resolved",
      badge: `${share(stats.resolved)}% done`,
      progress: share(stats.resolved),
      icon: CheckCircle2,
      tone: "emerald",
    },
    {
      label: "Closed",
      value: stats.closed,
      note: "Confirmed and completed tickets",
      badge: stats.closed ? "Archived" : "None",
      progress: share(stats.closed),
      icon: Lock,
      tone: "slate",
    },
    {
      label: "Unassigned",
      value: stats.unassigned,
      note: "Tickets without a current owner",
      badge: stats.unassigned ? "In queue" : "Covered",
      progress: share(stats.unassigned),
      icon: Users,
      tone: "rose",
    },
    {
      label: "High priority",
      value: stats.urgent,
      note: "Urgent or critical ticket records",
      badge: stats.urgent ? "Needs focus" : "None",
      progress: share(stats.urgent),
      icon: AlertTriangle,
      tone: "violet",
    },
    {
      label: "Departments",
      value: stats.departments,
      note: "Departments represented in tickets",
      badge: `${stats.departments} mapped`,
      progress: share(stats.departments),
      icon: Building2,
      tone: "blue",
    },
  ];
  const departmentChartOptions = {
    chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold" },
    plotOptions: { bar: { borderRadius: 4, columnWidth: "48%" } },
    dataLabels: { enabled: false },
    grid: { borderColor: "#EEF2F7" },
    xaxis: { categories: departmentBreakdown.map(([label]) => label) },
    colors: ["#2563EB"],
    stroke: { show: true, width: 2, colors: ["transparent"] },
    tooltip: { theme: "light" },
  };

  const agingChartOptions = {
    chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold, sans-serif" },
    colors: ["#2563EB", "#0D9488", "#F59E0B", "#EF4444"],
    plotOptions: { bar: { borderRadius: 5, columnWidth: "48%", distributed: true } },
    dataLabels: { enabled: false },
    legend: { show: false },
    grid: { borderColor: "#E2E8F0", strokeDashArray: 4 },
    xaxis: { categories: agingRows.map((row) => row.label), labels: { style: { colors: "#64748B", fontSize: "10px" } }, axisBorder: { show: false }, axisTicks: { show: false } },
    yaxis: { min: 0, forceNiceScale: true, labels: { style: { colors: "#64748B", fontSize: "10px" }, formatter: (value: number) => String(Math.round(value)) } },
    tooltip: { y: { formatter: (value: number) => `${value} open tickets` } },
  };

  const departmentHealthOptions = {
    chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold, sans-serif" },
    colors: ["#10B981"],
    plotOptions: { bar: { horizontal: true, borderRadius: 5, barHeight: "48%" } },
    dataLabels: { enabled: true, formatter: (value: number) => `${Math.round(value)}%`, style: { colors: ["#FFFFFF"], fontSize: "10px" } },
    grid: { borderColor: "#E2E8F0", strokeDashArray: 4 },
    xaxis: { categories: departmentHealth.map((row) => row.department), min: 0, max: 100, tickAmount: 4, labels: { style: { colors: "#64748B", fontSize: "10px" }, formatter: (value: string) => `${Math.round(Number(value))}%` } },
    yaxis: { labels: { maxWidth: 135, style: { colors: "#475569", fontSize: "10px" } } },
    tooltip: { y: { formatter: (value: number) => `${Math.round(value)}% resolved or closed` } },
  };

  return (
    <PageShell>
      <div className="relative">
        {isFounderScope ? (
          <div
            data-tour="tickets-dashboard-unit-scope"
            className="absolute right-6 top-5 z-10"
          >
            <UnitScopeSelector
              value={unitScope}
              onChange={setUnitScope}
              variant="banner"
            />
          </div>
        ) : null}
        <HeroBanner
          tourId="tickets-dashboard-banner"
          image={ticketBannerImage}
          titlePrimary="Tickets"
          titleAccent="Dashboard"
          description="Live visibility into ticket queues, ownership, response progress, and resolution health."
          tags={["Queue", "Assignments", "Progress", "Resolution"]}
        />
      </div>

      {loadError && !isLoading ? (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] text-amber-800">
            <AlertTriangle size={16} /> {loadError}
          </div>
        ) : null}

      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {Array.from({ length: 8 }, (_, index) => (
            <div key={index} className="h-[112px] animate-pulse rounded-2xl bg-slate-100" />
          ))}
        </div>
      ) : (
        <div className="mb-6">
          <MetricCardGrid
            tourId="tickets-dashboard-stats"
            columns={4}
            cards={metricCards}
          />
        </div>
      )}

      <ModuleGridSection
        tourId="tickets-dashboard-modules"
        title="Manage tickets"
        description="Open the ticket views available for your role and department."
        items={modules.map((module) => {
          const Icon = module.icon;
          const locked = module.id === "tenant_company" && !tenantCompanyCardEnabled;
          return {
            icon: <Icon size={19} />,
            title: module.label,
            route: module.route,
            description: module.description,
            color: module.color,
            meta: module.meta,
            locked,
            lockedReason: locked
              ? !hasTenantCompanies
                ? "Add a tenant company to unlock this ticket view"
                : "Available to the Administration ticket chain"
              : undefined,
            state: {
              fromSection: "tickets-dashboard",
              moduleTitle: module.label,
            },
          };
        })}
      />

      {!isLoading ? (
        <>
            <div>
              <SectionCard tourId="tickets-dashboard-today" title="Today's ticket operations" subtitle="Live priority, workflow, and ownership signals for tickets raised or completed today." bodyClassName="p-0">
                <div className="grid grid-cols-1 divide-y divide-slate-100 md:grid-cols-3 md:divide-x md:divide-y-0">
                  {[
                    { title: "Priority today", rows: [["High", todaySnapshot.high, "text-rose-600"], ["Medium", todaySnapshot.medium, "text-amber-600"], ["Low", todaySnapshot.low, "text-emerald-600"]] },
                    { title: "Ticket flow", rows: [["Raised", todaySnapshot.raised, "text-blue-600"], ["Open", todaySnapshot.open, "text-amber-600"], ["Completed", todaySnapshot.completed, "text-emerald-600"]] },
                    { title: "Ownership health", rows: [["Assigned today", todaySnapshot.assigned, "text-blue-600"], ["Unassigned today", todaySnapshot.unassigned, "text-rose-600"], ["In progress now", todaySnapshot.inProgress, "text-violet-600"]] },
                  ].map((group) => (
                    <div key={group.title} className="px-5 py-4">
                      <p className="text-[10px] font-pmedium uppercase tracking-[0.08em] text-slate-500">{group.title}</p>
                      <div className="mt-3 space-y-2.5">
                        {group.rows.map(([rowLabel, value, valueClass]) => (
                          <div key={String(rowLabel)} className="flex items-center justify-between rounded-lg bg-slate-50/80 px-3 py-2.5">
                            <span className="text-[10px] text-slate-600">{rowLabel}</span>
                            <span className={`text-[14px] font-pmedium ${valueClass}`}>{value}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </SectionCard>
            </div>

            <div>
              <SectionCard tourId="tickets-dashboard-activity" title="Ticket activity" subtitle="Switch between fiscal-year, month, and week views to understand when tickets were raised and their current outcome.">
                {tickets.length ? (
                  <ActivityPeriodChart
                    period={activityPeriod}
                    onPeriodChange={setActivityPeriod}
                    onMove={moveActivityPeriod}
                    canMovePrevious={canMovePrevious}
                    canMoveNext={canMoveNext}
                    periodLabel={activityPeriodLabel}
                    categories={activityCategories}
                    total={activityTotal}
                    totalLabel="tickets"
                    height={350}
                    series={[
                      { name: "Total Tickets", data: activitySeriesMap.total, color: "#2563EB" },
                      { name: "Resolved / Closed", data: activitySeriesMap.completed, color: "#10B981" },
                      { name: "Open", data: activitySeriesMap.open, color: "#EF4444" },
                      { name: "In Progress", data: activitySeriesMap.inProgress, color: "#F59E0B" },
                    ]}
                  />
                ) : (
                  <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">No ticket activity recorded yet.</div>
                )}
              </SectionCard>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <SectionCard tourId="tickets-dashboard-status" title="Ticket status" subtitle="Current ticket workload grouped by workflow status.">
                {statusBreakdown.length ? (
                  <DonutChart
                    centerLabel="Tickets"
                    labels={statusBreakdown.map(([label]) => label)}
                    series={statusBreakdown.map(([, value]) => value)}
                    colors={["#F59E0B", "#2563EB", "#10B981", "#64748B", "#7C3AED", "#EF4444"]}
                    tooltipValue={statusBreakdown.map(([, value]) => `${value} tickets`)}
                    wrapLabels
                  />
                ) : (
                  <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">No ticket status data yet.</div>
                )}
              </SectionCard>
              <SectionCard tourId="tickets-dashboard-priority" title="Priority mix" subtitle="Current workload split by ticket priority.">
                {priorityBreakdown.length ? (
                  <DonutChart
                    centerLabel="Tickets"
                    labels={priorityBreakdown.map(([label]) => label)}
                    series={priorityBreakdown.map(([, value]) => value)}
                    colors={["#EF4444", "#F59E0B", "#10B981", "#64748B"]}
                    tooltipValue={priorityBreakdown.map(([, value]) => `${value} tickets`)}
                    wrapLabels
                  />
                ) : (
                  <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">No priority data recorded yet.</div>
                )}
              </SectionCard>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <SectionCard tourId="tickets-dashboard-aging" title="Open-ticket aging" subtitle="Unresolved workload grouped by how long each ticket has remained open.">
                {tickets.length ? <ReactApexChart type="bar" height={310} options={agingChartOptions} series={[{ name: "Open tickets", data: agingRows.map((row) => row.value) }]} /> : <div className="flex h-[310px] items-center justify-center text-[11px] text-slate-500">No ticket-aging data is available yet.</div>}
              </SectionCard>
              <SectionCard tourId="tickets-dashboard-department-health" title="Department resolution health" subtitle="Resolved or closed share of visible tickets by responsible department.">
                {departmentHealth.length ? <ReactApexChart type="bar" height={310} options={departmentHealthOptions} series={[{ name: "Resolution rate", data: departmentHealth.map((row) => row.resolutionRate) }]} /> : <div className="flex h-[310px] items-center justify-center text-[11px] text-slate-500">No department resolution data is available yet.</div>}
              </SectionCard>
            </div>

            <div>
              <SectionCard tourId="tickets-dashboard-by-department" title="Tickets by department" subtitle="Ticket volume grouped by the department responsible for the issue.">
                {departmentBreakdown.length ? (
                  <GroupedBarGraph
                    options={departmentChartOptions}
                    series={[{ name: "Tickets", data: departmentBreakdown.map(([, value]) => value) }]}
                  />
                ) : (
                  <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">No department ticket data yet.</div>
                )}
              </SectionCard>
            </div>

            <div>
              <SectionCard tourId="tickets-dashboard-attention" title="Ticket attention queue" subtitle="High-priority, unassigned, overdue, or aging tickets that need operational follow-up." bodyClassName="p-0">
                {attentionTickets.length ? <div className="divide-y divide-slate-100">{attentionTickets.map((ticket, index) => {
                  const dueDate = new Date(String(ticket.dueDate || ""));
                  const overdue = !Number.isNaN(dueDate.getTime()) && dueDate.getTime() < Date.now();
                  const unassigned = !ticket.assigneeUserId && !ticket.assignedTo && !ticket.assignee;
                  const high = ["high", "urgent", "critical"].includes(normalize(ticket.priority));
                  const reason = overdue ? "Overdue" : unassigned ? "Unassigned" : high ? "High priority" : `${ticketAgeDays(ticket)} days open`;
                  const reasonClass = overdue || high ? "bg-rose-50 text-rose-700" : unassigned ? "bg-amber-50 text-amber-700" : "bg-blue-50 text-blue-700";
                  return <div key={ticket._id || ticket.recordId || ticket.ticketCode || index} className="grid gap-3 px-5 py-4 transition-colors hover:bg-slate-50/70 md:grid-cols-[150px_minmax(0,1fr)_170px_120px] md:items-center"><p className="truncate text-[10px] font-pmedium text-slate-900">{ticket.ticketCode || ticket.id || "Ticket"}</p><div className="min-w-0"><p className="truncate text-[11px] font-pmedium text-slate-800">{ticket.title || "Untitled issue"}</p><p className="mt-1 truncate text-[9px] text-slate-500">{readable(ticket.department, "Unassigned department")} · {ticket.assignedTo || ticket.assigneeUserId?.name || "No owner"}</p></div><p className="text-[10px] text-slate-600">{ticketAgeDays(ticket)} days open</p><div className="md:text-right"><span className={`inline-flex rounded-full px-2.5 py-1 text-[9px] font-pmedium uppercase ${reasonClass}`}>{reason}</span></div></div>;
                })}</div> : <div className="flex min-h-[145px] items-center justify-center px-5 py-10 text-[11px] text-slate-500">No visible tickets currently require priority attention.</div>}
              </SectionCard>
            </div>

            <SectionCard tourId="tickets-dashboard-recent" title="Recent tickets" subtitle="The latest ticket activity visible in this unit." bodyClassName="">
              {recentTickets.length ? (
                <div className="max-h-[360px] min-h-[240px] overflow-y-auto overflow-x-auto md:overflow-x-hidden max-lg:max-h-none max-lg:min-h-0">
                  <table className="phone-cards w-full table-fixed border-collapse text-left">
                    <thead className="sticky top-0 z-10 bg-slate-50 text-[10px] font-pmedium uppercase tracking-[0.06em] text-slate-500">
                      <tr>
                        <th className="w-[16%] px-5 py-3">Ticket</th>
                        <th className="w-[28%] px-4 py-3">Issue</th>
                        <th className="w-[18%] px-4 py-3">Raised by department</th>
                        <th className="w-[17%] px-4 py-3">Raised by</th>
                        <th className="w-[12%] px-4 py-3">Date raised</th>
                        <th className="w-[12%] px-5 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {recentTickets.map((ticket, index) => (
                        <tr key={ticket._id || ticket.recordId || ticket.ticketCode || index} className="text-[11px] text-slate-600 transition hover:bg-blue-50/30">
                          <td data-label="Ticket" className="truncate px-5 py-3 font-pmedium text-slate-900">{ticket.ticketCode || ticket.id || "Ticket"}</td>
                          <td data-label="Issue" className="truncate px-4 py-3">{ticket.title || ticket.description || "Untitled issue"}</td>
                          <td data-label="Raised by department" className="truncate px-4 py-3">{readable(ticket.submittedByDept || ticket.requesterDepartment || ticket.department, "Not recorded")}</td>
                          <td data-label="Raised by" className="truncate px-4 py-3">{ticket.submittedBy || ticket.requestedBy || ticket.requester?.name || "Not recorded"}</td>
                          <td data-label="Date raised" className="truncate px-4 py-3">{dateLabel(ticket.createdAt || ticket.requestedAt)}</td>
                          <td data-label="Status" className="truncate px-5 py-3"><span className={statusPillClass(ticket.status || "Open")}>{readable(ticket.status, "Open")}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="flex h-[240px] items-center justify-center px-6 text-center text-[11px] text-slate-500">No tickets have been recorded yet.</div>
              )}
            </SectionCard>
          </>
        ) : null}
    </PageShell>
  );
}
