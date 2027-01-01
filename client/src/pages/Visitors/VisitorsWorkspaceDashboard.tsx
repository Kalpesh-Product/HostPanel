import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import {
  AlertTriangle,
  BadgeCheck,
  Building2,
  CheckCircle2,
  Clock,
  ContactRound,
  Users,
} from "lucide-react";
import visitorBannerImage from "../../assets/module-banners/visitor-management-banner.webp";
import PageShell from "../../components/page/PageShell";
import HeroBanner from "../../components/page/HeroBanner";
import MetricCardGrid, { type MetricCard } from "../../components/page/MetricCardGrid";
import ModuleGridSection from "../../components/page/ModuleGridSection";
import DonutChart from "@/pages/Dashboard/FrontendDashboard/dashboard/InsightDonutChart";
import ActivityPeriodChart from "../../components/graphs/ActivityPeriodChart";
import useAuth from "../../hooks/useAuth";
import useDashboardAccess from "../../hooks/useDashboardAccess";
import UnitScopeSelector, { type UnitScope } from "../../components/UnitScopeSelector";
import {
  getMeetingRoomBookings,
} from "../../services/meeting-room-bookings";
import {
  getVisitorManagementOverview,
} from "../../services/visitors";
import {
  VISITOR_DASHBOARD_MODULES,
  type VisitorDashboardModule,
} from "./visitorDashboardModules";
import { useActivityPeriods, type ActivityBand } from "../../hooks/useActivityPeriods";

const DONUT_PALETTE = [
  "#1E3D73",
  "#2563EB",
  "#3B82F6",
  "#60A5FA",
  "#93C5FD",
  "#64748B",
];

const normalize = (value: unknown) =>
  String(value || "").trim().toLowerCase();

const readableLabel = (value?: string) =>
  String(value || "Unspecified")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

const dateOf = (visitor: any) =>
  visitor?.checkInAt ||
  visitor?.checkIn ||
  visitor?.createdAt ||
  visitor?.date;

const VISITOR_ACTIVITY_BANDS: ActivityBand<any>[] = [
  { key: "visitors", label: "Visitors" },
];

const dateLabel = (value?: unknown) => {
  if (!value) return "Not recorded";
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return "Not recorded";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const visitorName = (visitor: any) =>
  visitor?.name ||
  visitor?.fullName ||
  [visitor?.firstName, visitor?.lastName].filter(Boolean).join(" ").trim() ||
  "Unnamed visitor";

function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-[280px] items-center justify-center px-6 text-center text-[11px] text-[#7B89A6]">
      {children}
    </div>
  );
}

function ChartCard({
  title,
  subtitle,
  action,
  dataTour,
  bodyClassName = "p-3 sm:p-5",
  children,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  dataTour?: string;
  bodyClassName?: string;
  children: ReactNode;
}) {
  return (
    <div
      data-tour={dataTour}
      className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
    >
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-3 sm:px-5 sm:py-4">
        <div className="min-w-0">
          <h2 className="text-[11px] font-pmedium uppercase tracking-[0.08em] text-[#1E3D73]">
            {title}
          </h2>
          {subtitle ? (
            <p className="mt-1 text-[11px] text-slate-500">{subtitle}</p>
          ) : null}
        </div>
        {action ?? null}
      </div>
      <div className={bodyClassName}>{children}</div>
    </div>
  );
}

function RecordCountChip({ count }: { count: number }) {
  return (
    <span className="shrink-0 rounded-md bg-blue-50 px-2.5 py-1 text-[10px] font-pmedium text-blue-700">
      {count} records
    </span>
  );
}



const statusTone = (visitor: any) => {
  const value = normalize(
    visitor?.statusKey ||
      visitor?.status ||
      visitor?.approvalStatus ||
      visitor?.hostPanelStatus,
  );
  if (
    value.includes("approve") ||
    value.includes("live") ||
    value.includes("check in") ||
    value.includes("checkin") ||
    value.includes("checked in") ||
    value.includes("completed") ||
    value.includes("confirm")
  )
    return "bg-emerald-50 text-emerald-700";
  if (
    value.includes("reject") ||
    value.includes("cancel") ||
    value.includes("loss")
  )
    return "bg-rose-50 text-rose-700";
  if (value.includes("progress") || value.includes("scheduled"))
    return "bg-blue-50 text-blue-700";
  return "bg-amber-50 text-amber-700";
};

export default function VisitorsWorkspaceDashboard() {
  const { auth } = useAuth();
  const access = useDashboardAccess();
  const user = auth?.user;
  const visitorGrantIds = new Set(
    [
      ...Array.from(access.grantedModuleIds),
      ...((user?.workspaceMembership as { grantedModules?: string[] } | undefined)
        ?.grantedModules || []),
      ...(((user as { grantedModules?: string[] } | undefined)?.grantedModules) || []),
    ]
      .map((value) => String(value || "").trim().toLowerCase())
      .filter(Boolean),
  );
  const rolePermissionIds = new Set(
    (((user?.permissions as { permissions?: string[] } | undefined)
      ?.permissions || []) as string[])
      .map((value) => String(value || "").trim().toLowerCase())
      .filter(Boolean),
  );
  const hasVisitorModuleGrant =
    visitorGrantIds.has("visitor-management") ||
    visitorGrantIds.has("visitors-management");
  const hasExplicitVisitorTabGrants = VISITOR_DASHBOARD_MODULES.some(
    (module) => visitorGrantIds.has(module.permission),
  );
  const isVisitorTabEnabled = (module: VisitorDashboardModule) => {
    // Day Pass needs an Open Desk resource, which only Resource Management
    // (not on Basic) can create, so it is locked on Basic like Bookings/Clients.
    if (
      access.plan === "basic" &&
      !["visitor-daily", "visitor-history"].includes(module.id)
    ) {
      return false;
    }
    return (
      visitorGrantIds.has(module.permission) ||
      rolePermissionIds.has(module.permission) ||
      (hasVisitorModuleGrant && !hasExplicitVisitorTabGrants)
    );
  };
  const enabledVisitorModules = VISITOR_DASHBOARD_MODULES.filter(
    isVisitorTabEnabled,
  );
  const canUseBookings = enabledVisitorModules.some(
    (module) => module.id === "visitor-bookings",
  );

  // Visitor records are per unit, so this picker decides which unit the whole
  // dashboard reads. It stays hidden for users who can reach only one unit.
  const [unitScope, setUnitScope] = useState<UnitScope>("current");
  const unitTargetId = unitScope === "current" ? undefined : unitScope;

  // Overview endpoint — same source the frontdesk terminal polls, so the
  // live/pending/approved/history lists always agree with it.
  const { data: overview, isPending: isOverviewPending, isError: isOverviewError } = useQuery({
    queryKey: ["visitor-overview-dashboard", unitScope],
    queryFn: () => getVisitorManagementOverview(unitScope),
    retry: false,
  });

  // Meeting-room walks/booking pipeline for the walk-in tile.
  const workspaceId = String(
    user?.primaryWorkspace ||
      (user?.workspaceMembership as { workspace?: string } | undefined)
        ?.workspace ||
      user?.workspaceId ||
      "",
  );
  const scopedWorkspaceId = unitTargetId || workspaceId;
  const { data: bookings = [], isPending: isBookingsPending } = useQuery({
    queryKey: ["visitor-bookings-dashboard", scopedWorkspaceId],
    enabled: Boolean(scopedWorkspaceId) && !access.isLoading && canUseBookings,
    queryFn: async () => {
      const result = await getMeetingRoomBookings(scopedWorkspaceId);
      const data = result?.data || result || {};
      return Array.isArray(data.bookings) ? data.bookings : [];
    },
  });

  const isLoading =
    isOverviewPending ||
    access.isLoading ||
    (canUseBookings && isBookingsPending);
  const isError = isOverviewError;

  const lists = useMemo(() => {
    const pull = (value: unknown) =>
      Array.isArray(value) ? value : [];
    return {
      liveVisitors: pull(overview?.liveVisitors),
      pendingVisitors: pull(overview?.pendingVisitors),
      approvedVisitors: pull(overview?.approvedVisitors),
      visitorHistory: pull(overview?.visitorHistory),
      clients: pull(overview?.clients),
      tenantCompanies: pull(overview?.tenantCompanies),
      employeeRoster: pull(overview?.employeeRoster),
    };
  }, [overview]);

  const allTrackedVisitors = useMemo(
    () => [
      ...lists.visitorHistory,
      ...lists.liveVisitors,
      ...lists.pendingVisitors,
      ...lists.approvedVisitors,
    ],
    [lists],
  );

  const purposeMix = useMemo(() => {
    const map = new Map<string, number>();
    allTrackedVisitors.forEach((visitor) => {
      const label = readableLabel(
        visitor?.purpose || visitor?.purposeOfVisit || "Unspecified",
      );
      map.set(label, (map.get(label) || 0) + 1);
    });
    return [...map.entries()]
      .map(([label, value]) => ({ label, value }))
      .sort((left, right) => right.value - left.value)
      .slice(0, 6);
  }, [allTrackedVisitors]);

  const hostMix = useMemo(() => {
    const map = new Map<string, number>();
    allTrackedVisitors.forEach((visitor) => {
      const host =
        visitor?.host?.firstName ||
        (typeof visitor?.host === "string" ? visitor.host : "") ||
        visitor?.hostName ||
        visitor?.toMeet?.firstName ||
        "Unassigned";
      const label = readableLabel(host);
      map.set(label, (map.get(label) || 0) + 1);
    });
    return [...map.entries()]
      .map(([label, value]) => ({ label, value }))
      .sort((left, right) => right.value - left.value)
      .slice(0, 6);
  }, [allTrackedVisitors]);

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
  } = useActivityPeriods({
    records: allTrackedVisitors,
    getDate: dateOf,
    bands: VISITOR_ACTIVITY_BANDS,
  });

  const recentVisitors = useMemo(
    () =>
      [...allTrackedVisitors]
        .sort(
          (left, right) =>
            new Date(String(dateOf(right) || 0)).getTime() -
            new Date(String(dateOf(left) || 0)).getTime(),
        )
        .slice(0, 8),
    [allTrackedVisitors],
  );

  const moduleMetric = (moduleId: string) => {
    if (moduleId === "visitor-daily") return lists.liveVisitors.length;
    if (moduleId === "visitor-day-pass") return "Flexi";
    if (moduleId === "visitor-history") return lists.visitorHistory.length;
    if (moduleId === "visitor-bookings") return bookings.length;
    if (moduleId === "visitor-clients") return lists.clients.length;
    return "—";
  };

  const metricCounts = [
    lists.liveVisitors.length,
    lists.pendingVisitors.length,
    lists.approvedVisitors.length,
    lists.visitorHistory.length,
    lists.clients.length,
    lists.tenantCompanies.length,
    bookings.length,
    lists.employeeRoster.length,
  ];
  const metricPeak = Math.max(1, ...metricCounts);
  const metricShare = (value: number) => Math.round((value / metricPeak) * 100);

  const metricCards: MetricCard[] = [
    {
      label: "Live visitors",
      value: lists.liveVisitors.length,
      note: "Currently checked in",
      badge: `${lists.liveVisitors.length} inside`,
      progress: metricShare(lists.liveVisitors.length),
      icon: ContactRound,
      tone: "emerald",
    },
    {
      label: "Pending approvals",
      value: lists.pendingVisitors.length,
      note: "Requests awaiting a decision",
      badge: lists.pendingVisitors.length ? "Action needed" : "Clear",
      progress: metricShare(lists.pendingVisitors.length),
      icon: Clock,
      tone: "amber",
    },
    {
      label: "Approved upcoming",
      value: lists.approvedVisitors.length,
      note: "Scheduled visits ahead",
      badge: `${lists.approvedVisitors.length} scheduled`,
      progress: metricShare(lists.approvedVisitors.length),
      icon: CheckCircle2,
      tone: "blue",
    },
    {
      label: "Visitor history",
      value: lists.visitorHistory.length,
      note: "Completed visitor logs",
      badge: `${lists.visitorHistory.length} logged`,
      progress: metricShare(lists.visitorHistory.length),
      icon: Users,
      tone: "violet",
    },
    {
      label: "External clients",
      value: lists.clients.length,
      note: "Client companies on record",
      badge: `${lists.clients.length} clients`,
      progress: metricShare(lists.clients.length),
      icon: Building2,
      tone: "cyan",
    },
    {
      label: "Tenant companies",
      value: lists.tenantCompanies.length,
      note: "Host companies mapped",
      badge: `${lists.tenantCompanies.length} mapped`,
      progress: metricShare(lists.tenantCompanies.length),
      icon: Building2,
      tone: "slate",
    },
    {
      label: "Meeting bookings",
      value: bookings.length,
      note: "Walk-in and booked meetings",
      badge: `${bookings.length} bookings`,
      progress: metricShare(bookings.length),
      icon: BadgeCheck,
      tone: "rose",
    },
    {
      label: "Available hosts",
      value: lists.employeeRoster.length,
      note: "Employees available for visits",
      badge: `${lists.employeeRoster.length} hosts`,
      progress: metricShare(lists.employeeRoster.length),
      icon: Users,
      tone: "blue",
    },
  ];

  return (
    <PageShell>
      <div className="relative">
        <div
          data-tour="visitors-dashboard-unit-scope"
          className="absolute right-6 top-5 z-10"
        >
          <UnitScopeSelector
            value={unitScope}
            onChange={setUnitScope}
            variant="banner"
          />
        </div>
        <HeroBanner
          tourId="visitors-dashboard-banner"
          image={visitorBannerImage}
          titlePrimary="Visitor Management"
          titleAccent="Dashboard"
          description="Live check-ins, approvals, visitor history, bookings, and client activity across the front desk workspace."
          tags={["Daily Visitors", "History", "Bookings", "Clients"]}
        />
      </div>
        {isError && !isLoading ? (
          <div data-tour="visitors-dashboard-error" className="mb-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] font-pmedium text-amber-800">
            <AlertTriangle size={16} />
            Visitor data could not be refreshed just now — existing values may be
            incomplete.
          </div>
        ) : null}

        {isLoading ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {Array.from({ length: 8 }, (_, key) => (
              <div
                key={key}
                className="h-[112px] animate-pulse rounded-2xl bg-slate-100"
              />
            ))}
          </div>
        ) : (
          <div className="mb-6">
            <MetricCardGrid
              cards={metricCards}
              columns={4}
              tourId="visitors-dashboard-stats"
            />
          </div>
        )}
        <ModuleGridSection
          tourId="visitors-dashboard-modules"
          title="Manage visitor operations"
          description="Open the Visitor Management sections enabled for your plan and access."
          columns={3}
          // Open modules first, locked ones after (stable sort keeps the catalog
          // order within each group) — on Basic: Daily, History, then Day Pass.
          items={[...VISITOR_DASHBOARD_MODULES]
            .sort((a, b) => Number(!isVisitorTabEnabled(a)) - Number(!isVisitorTabEnabled(b)))
            .map((module) => {
            const Icon = module.icon;
            const moduleMeta: Record<string, string> = {
              "visitor-daily": `${lists.liveVisitors.length + lists.pendingVisitors.length + lists.approvedVisitors.length} today`,
              "visitor-day-pass": `${lists.liveVisitors.length + lists.pendingVisitors.length + lists.approvedVisitors.length} today`,
              "visitor-history": `${lists.visitorHistory.length} logged`,
              "visitor-bookings": `${bookings.length} bookings`,
              "visitor-clients": `${lists.clients.length} clients`,
            };
            return {
              icon: <Icon size={19} />,
              title: module.label,
              route: module.route,
              description: module.description,
              color: module.color,
              meta: moduleMeta[module.id],
              locked: !isVisitorTabEnabled(module),
              lockedReason:
                access.plan === "basic"
                  ? "Available on Professional and eligible Custom plans"
                  : "This tab has not been granted for your access",
              state: {
                fromSection: "visitors-dashboard",
                openDayPassWalkIn: module.id === "visitor-day-pass",
              },
            };
          })}
        />
        {!isLoading ? (
          <>
            <div className="mb-4">
              <ChartCard
                dataTour="visitors-dashboard-trend"
                title="Visitor Activity"
                subtitle="Switch between fiscal-year, month, and week views to see visitor log volume."
              >
                <ActivityPeriodChart
                  period={activityPeriod}
                  onPeriodChange={setActivityPeriod}
                  onMove={moveActivityPeriod}
                  canMovePrevious={canMovePrevious}
                  canMoveNext={canMoveNext}
                  periodLabel={activityPeriodLabel}
                  categories={activityCategories}
                  total={activityTotal}
                  totalLabel="visitors"
                  height={320}
                  series={[{ name: "Visitors", data: activitySeriesMap.visitors, color: "#2563EB" }]}
                />
              </ChartCard>
            </div>

            <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
              <ChartCard
                dataTour="visitors-dashboard-purposes"
                title="Visit Purposes"
                subtitle="Tracked visitors grouped by their recorded purpose of visit."
              >
                {purposeMix.length ? (
                  <DonutChart
                    centerLabel="Visitors"
                    labels={purposeMix.map((item) => item.label)}
                    series={purposeMix.map((item) => item.value)}
                    colors={DONUT_PALETTE.slice(0, purposeMix.length)}
                    tooltipValue={purposeMix.map(
                      (item) => `${item.value} visitors`,
                    )}
                    wrapLabels
                  />
                ) : (
                  <Empty>No visitor logs are recorded yet.</Empty>
                )}
              </ChartCard>
              <ChartCard
                dataTour="visitors-dashboard-hosts"
                title="Visitors by Host"
                subtitle="Tracked visitors grouped by the member hosting them."
              >
                {hostMix.length ? (
                  <DonutChart
                    centerLabel="Visitors"
                    labels={hostMix.map((item) => item.label)}
                    series={hostMix.map((item) => item.value)}
                    colors={DONUT_PALETTE.slice(0, hostMix.length)}
                    tooltipValue={hostMix.map(
                      (item) => `${item.value} visitors`,
                    )}
                    wrapLabels
                  />
                ) : (
                  <Empty>No hosted visits are recorded yet.</Empty>
                )}
              </ChartCard>
            </div>

            <div className="mb-4">
              <ChartCard dataTour="visitors-dashboard-snapshot" title="Module Snapshot">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {VISITOR_DASHBOARD_MODULES.map((module, index) => {
                    const Icon = module.icon;
                    return (
                      <div
                        key={module.id}
                        className="flex items-center justify-between rounded-2xl border border-slate-100 px-4 py-3"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white"
                            style={{
                              backgroundColor:
                                DONUT_PALETTE[index % DONUT_PALETTE.length],
                            }}
                          >
                            <Icon size={14} />
                          </span>
                          <span className="truncate text-[11px] font-pmedium text-slate-600">
                            {module.label}
                          </span>
                        </div>
                        <span className="ml-3 text-[13px] font-pmedium text-slate-900">
                          {moduleMetric(module.id)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </ChartCard>
            </div>

            <div className="mb-4 grid grid-cols-1 gap-4">
              <ChartCard
                dataTour="visitors-dashboard-recent"
                title="Recent Visitors"
                subtitle="The latest visitor logs across history, live, and upcoming lists."
                action={<RecordCountChip count={allTrackedVisitors.length} />}
                bodyClassName=""
              >
                {recentVisitors.length ? (
                  <div className="min-h-[240px] max-h-[360px] overflow-y-auto overflow-x-auto md:overflow-x-hidden max-lg:max-h-none max-lg:min-h-0">
                    <table className="phone-cards w-full table-fixed border-collapse text-left">
                      <thead className="sticky top-0 z-10 bg-slate-50 text-[10px] font-pmedium uppercase tracking-[0.06em] text-slate-500">
                        <tr>
                          <th className="w-[24%] px-5 py-3">Visitor</th>
                          <th className="w-[20%] px-4 py-3">Company</th>
                          <th className="w-[18%] px-4 py-3">Host</th>
                          <th className="w-[18%] px-4 py-3">Purpose</th>
                          <th className="w-[12%] px-4 py-3">Date</th>
                          <th className="w-[16%] px-5 py-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {recentVisitors.map((visitor, index) => (
                          <tr
                            key={
                              visitor?.recordId ||
                              visitor?.id ||
                              visitor?._id ||
                              `${visitorName(visitor)}-${index}`
                            }
                            className="text-[11px] font-pmedium text-slate-600 transition hover:bg-blue-50/30"
                          >
                            <td data-label="Visitor" className="truncate px-5 py-3 text-slate-900">
                              {visitorName(visitor)}
                            </td>
                            <td data-label="Company" className="truncate px-4 py-3">
                              {visitor?.company ||
                                visitor?.visitorCompany ||
                                "Not recorded"}
                            </td>
                            <td data-label="Host" className="truncate px-4 py-3">
                              {visitor?.host?.firstName ||
                                (typeof visitor?.host === "string"
                                  ? visitor.host
                                  : "") ||
                                visitor?.hostName ||
                                "Unassigned"}
                            </td>
                            <td data-label="Purpose" className="truncate px-4 py-3">
                              {visitor?.purpose || visitor?.purposeOfVisit || "—"}
                            </td>
                            <td data-label="Date" className="truncate px-4 py-3">
                              {dateLabel(dateOf(visitor))}
                            </td>
                            <td data-label="Status" className="truncate px-5 py-3">
                              <span
                                className={`rounded-md px-2 py-1 text-[9px] font-pmedium ${statusTone(visitor)}`}
                              >
                                {readableLabel(
                                  visitor?.statusKey ||
                                    visitor?.status ||
                                    visitor?.approvalStatus,
                                )}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="px-5 py-12 text-center text-[11px] font-pmedium text-slate-500">
                    No visitor logs have been recorded yet.
                  </div>
                )}
              </ChartCard>

              <ChartCard
                dataTour="visitors-dashboard-pending"
                title="Pending Approvals"
                subtitle="Visitor requests waiting for a host or manager decision."
                action={<RecordCountChip count={lists.pendingVisitors.length} />}
                bodyClassName=""
              >
                {lists.pendingVisitors.length ? (
                  <div className="min-h-[200px] max-h-[360px] overflow-y-auto overflow-x-auto md:overflow-x-hidden max-lg:max-h-none max-lg:min-h-0">
                    <table className="phone-cards w-full table-fixed border-collapse text-left">
                      <thead className="sticky top-0 z-10 bg-slate-50 text-[10px] font-pmedium uppercase tracking-[0.06em] text-slate-500">
                        <tr>
                          <th className="w-[26%] px-5 py-3">Visitor</th>
                          <th className="w-[22%] px-4 py-3">Company</th>
                          <th className="w-[18%] px-4 py-3">Host</th>
                          <th className="w-[16%] px-4 py-3">Purpose</th>
                          <th className="w-[18%] px-5 py-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {lists.pendingVisitors.map((visitor, index) => (
                          <tr
                            key={
                              visitor?.recordId ||
                              visitor?.id ||
                              visitor?._id ||
                              `${visitorName(visitor)}-${index}`
                            }
                            className="text-[11px] font-pmedium text-slate-600 transition hover:bg-blue-50/30"
                          >
                            <td data-label="Visitor" className="truncate px-5 py-3 text-slate-900">
                              {visitorName(visitor)}
                            </td>
                            <td data-label="Company" className="truncate px-4 py-3">
                              {visitor?.company ||
                                visitor?.visitorCompany ||
                                "Not recorded"}
                            </td>
                            <td data-label="Host" className="truncate px-4 py-3">
                              {visitor?.host?.firstName ||
                                (typeof visitor?.host === "string"
                                  ? visitor.host
                                  : "") ||
                                visitor?.hostName ||
                                "Unassigned"}
                            </td>
                            <td data-label="Purpose" className="truncate px-4 py-3">
                              {visitor?.purpose || visitor?.purposeOfVisit || "—"}
                            </td>
                            <td data-label="Status" className="truncate px-5 py-3">
                              <span
                                className={`rounded-md px-2 py-1 text-[9px] font-pmedium ${statusTone(visitor)}`}
                              >
                                {readableLabel(
                                  visitor?.statusKey ||
                                    visitor?.status ||
                                    visitor?.approvalStatus,
                                )}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="px-5 py-12 text-center text-[11px] font-pmedium text-slate-500">
                    No visitor requests are awaiting approval — you're all clear.
                  </div>
                )}
              </ChartCard>
            </div>
          </>
        ) : null}
    </PageShell>
  );
}
