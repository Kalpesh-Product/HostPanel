import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  ClipboardList,
  Clock3,
  History,
  ListChecks,
  PlayCircle,
  UserCog,
  Wrench,
} from "lucide-react";
import ReactApexChart from "react-apexcharts";
import MetricCardGrid, {
  type MetricCard,
} from "@/components/page/MetricCardGrid";
import ModuleGridSection from "@/components/page/ModuleGridSection";
import DonutChart from "@/pages/Dashboard/FrontendDashboard/dashboard/InsightDonutChart";
import ActivityPeriodChart from "@/components/graphs/ActivityPeriodChart";
import PageFrame from "@/components/Pages/PageFrame";
import useAuth from "@/hooks/useAuth";
import maintenanceBannerImage from "@/assets/maintenance-dashboard-banner.webp";
import { getRepairLogOptions, getRepairLogs } from "@/services/repair-logs";
import UnitScopeSelector, {
  useUnitScopeOptions,
  type UnitScope,
} from "@/components/UnitScopeSelector";
import {
  isFounderScopeRole,
  tagUnitRows,
  unitScopeReads,
} from "@/utils/unitScopeReads";
import { useActivityPeriods, type ActivityBand } from "@/hooks/useActivityPeriods";
import {
  DashboardBanner,
  DashboardSection,
} from "../Administration/AdministrationModuleDashboardShared";

type RepairRow = Record<string, any>;

type RepairLogsDashboardData = {
  logs: RepairRow[];
  assets: RepairRow[];
};

const EMPTY: RepairLogsDashboardData = { logs: [], assets: [] };

const MODULES = [
  {
    title: "Team Active Logs",
    section: "team-active",
    icon: ListChecks,
    color: "#2563EB",
    description: "Review all open and in-progress repairs across the team",
    managerOnly: true,
  },
  {
    title: "My Work",
    section: "my-work",
    icon: UserCog,
    color: "#0D9488",
    description: "Focus on repair work orders assigned to or raised by you",
    managerOnly: false,
  },
  {
    title: "History",
    section: "history",
    icon: History,
    color: "#475569",
    description: "Search the complete archive of resolved and closed logs",
    managerOnly: false,
  },
] as const;

const rows = (value: unknown): RepairRow[] => (Array.isArray(value) ? value : []);

const normalize = (value: unknown) => String(value || "").trim().toLowerCase();

const titleCase = (value: unknown, fallback = "Unspecified") =>
  String(value || fallback)
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

const formatDate = (value: unknown) => {
  const date = new Date(String(value || ""));
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
};

type RepairActivityEvent = { kind: "raised" | "completed"; date: string };

const getRepairActivityDate = (event: RepairActivityEvent) => event.date;

const REPAIR_ACTIVITY_BANDS: ActivityBand<RepairActivityEvent>[] = [
  { key: "raised", label: "Raised", predicate: (event) => event.kind === "raised" },
  { key: "completed", label: "Completed", predicate: (event) => event.kind === "completed" },
];

const daysSince = (value: unknown) => {
  const date = new Date(String(value || ""));
  if (Number.isNaN(date.getTime())) return 0;
  return Math.max(
    0,
    Math.floor((Date.now() - date.getTime()) / (24 * 60 * 60 * 1000)),
  );
};

const statusOf = (row: RepairRow) => titleCase(row?.status, "Open");
const issueTypeOf = (row: RepairRow) => titleCase(row?.issueType || row?.type, "Other");
const assetOf = (row: RepairRow) =>
  row?.assetName || row?.asset?.name || row?.assetCode || "Unassigned asset";

const statusClass = (status: string) => {
  const value = normalize(status);
  if (value === "resolved" || value === "closed")
    return "bg-emerald-50 text-emerald-700";
  if (value === "in progress") return "bg-blue-50 text-blue-700";
  return "bg-amber-50 text-amber-700";
};

export default function RepairLogsWorkspaceDashboard() {
  const [data, setData] = useState<RepairLogsDashboardData>(EMPTY);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [unitScope, setUnitScope] = useState<UnitScope>("current");
  const { units: accessibleUnits, activeUnitId } = useUnitScopeOptions();
  const canScopeUnits = isFounderScopeRole();
  const { auth } = useAuth();
  const currentUser: any = auth?.user;
  const isManager = [
    "owner",
    "super_admin",
    "admin",
    "maintenance_manager",
    "maintenance-manager",
    "maintenance",
  ].includes(
    String(
      currentUser?.workspaceMembership?.role || currentUser?.role || "",
    ).toLowerCase(),
  );
  const visibleModules = MODULES.filter(
    (module) => !module.managerOnly || isManager,
  );

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setLoadError("");
    const reads = unitScopeReads(
      unitScope,
      canScopeUnits,
      accessibleUnits,
      activeUnitId,
    );
    Promise.all([
      Promise.allSettled(
        reads.map((read) =>
          getRepairLogs({
            limit: 500,
            ...(read.workspaceId ? { workspaceId: read.workspaceId } : {}),
          }),
        ),
      ),
      Promise.allSettled([getRepairLogOptions()]),
    ]).then(([logResults, optionsResults]) => {
      if (cancelled) return;
      const optionsResult = optionsResults[0];

      const optionsPayload: any =
        optionsResult.status === "fulfilled" ? optionsResult.value : {};

      const logs = logResults.flatMap((result, index) => {
        const payload: any = result.status === "fulfilled" ? result.value : {};
        return tagUnitRows(
          rows(payload?.repairLogs || payload?.items || payload),
          reads[index]?.unitName,
        );
      });
      setData({
        logs,
        assets: rows(optionsPayload?.assets),
      });
      if (logResults.some((result) => result.status === "rejected")) {
        setLoadError("Repair log records could not be refreshed just now.");
      } else if (optionsResult.status === "rejected") {
        setLoadError(
          "Some maintenance context could not be refreshed. Available repair logs are shown below.",
        );
      }
      setIsLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [unitScope, canScopeUnits, accessibleUnits.length, activeUnitId]);

  const stats = useMemo(() => {
    const count = (status: string) =>
      data.logs.filter((log) => normalize(log.status) === status).length;
    const open = count("open");
    const inProgress = count("in progress");
    const resolved = count("resolved");
    const closed = count("closed");
    const active = open + inProgress;
    const aging = data.logs.filter(
      (log) =>
        ["open", "in progress"].includes(normalize(log.status)) &&
        daysSince(log.createdAt) > 7,
    ).length;
    const affectedAssets = new Set(
      data.logs
        .map((log) => String(log.assetId || log.assetCode || log.assetName || ""))
        .filter(Boolean),
    ).size;

    return {
      total: data.logs.length,
      open,
      inProgress,
      resolved,
      closed,
      active,
      aging,
      affectedAssets,
      completionRate: data.logs.length
        ? Math.round(((resolved + closed) / data.logs.length) * 100)
        : 0,
    };
  }, [data.logs]);

  const statusRows = useMemo(
    () =>
      [
        ["Open", stats.open],
        ["In Progress", stats.inProgress],
        ["Resolved", stats.resolved],
        ["Closed", stats.closed],
      ].filter(([, value]) => Number(value) > 0) as Array<[string, number]>,
    [stats.closed, stats.inProgress, stats.open, stats.resolved],
  );

  const issueTypeRows = useMemo(() => {
    const groups = new Map<string, number>();
    data.logs.forEach((log) => {
      const type = issueTypeOf(log);
      groups.set(type, (groups.get(type) || 0) + 1);
    });
    return [...groups.entries()].sort((left, right) => right[1] - left[1]);
  }, [data.logs]);

  const assetRows = useMemo(() => {
    const groups = new Map<string, number>();
    data.logs.forEach((log) => {
      const name = assetOf(log);
      groups.set(name, (groups.get(name) || 0) + 1);
    });
    return [...groups.entries()].sort((left, right) => right[1] - left[1]).slice(0, 6);
  }, [data.logs]);

  const assigneeRows = useMemo(() => {
    const groups = new Map<string, number>();
    data.logs
      .filter((log) => normalize(log.status) === "open" || normalize(log.status) === "in progress")
      .forEach((log) => {
        const name = titleCase(log.assignedTo, "Unassigned");
        groups.set(name, (groups.get(name) || 0) + 1);
      });
    return [...groups.entries()]
      .sort((left, right) => right[1] - left[1])
      .slice(0, 6);
  }, [data.logs]);

  const repairActivityEvents = useMemo(() => {
    const events: RepairActivityEvent[] = [];
    data.logs.forEach((log) => {
      events.push({ kind: "raised", date: log.createdAt || "" });
      if (["resolved", "closed"].includes(normalize(log.status))) {
        events.push({
          kind: "completed",
          date: log.updatedAt || log.resolvedAt || log.closedAt || log.createdAt || "",
        });
      }
    });
    return events;
  }, [data.logs]);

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
  } = useActivityPeriods<RepairActivityEvent>({
    records: repairActivityEvents,
    getDate: getRepairActivityDate,
    bands: REPAIR_ACTIVITY_BANDS,
  });

  const recentLogs = useMemo(
    () =>
      [...data.logs]
        .sort(
          (left, right) =>
            new Date(right.createdAt || right.updatedAt || 0).getTime() -
            new Date(left.createdAt || left.updatedAt || 0).getTime(),
        )
        .slice(0, 10),
    [data.logs],
  );

  const agingLogs = useMemo(
    () =>
      data.logs
        .filter(
          (log) =>
            ["open", "in progress"].includes(normalize(log.status)) &&
            daysSince(log.createdAt) > 7,
        )
        .sort(
          (left, right) =>
            daysSince(right.createdAt) - daysSince(left.createdAt),
        )
        .slice(0, 6),
    [data.logs],
  );

  const share = (value: number, total: number) =>
    total ? Math.round((value / total) * 100) : 0;
  const metricCards: MetricCard[] = [
    {
      label: "Total logs",
      value: stats.total,
      note: "Repair work orders recorded",
      badge: "Logs",
      progress: stats.total ? 100 : 0,
      icon: ClipboardList,
      tone: "blue",
    },
    {
      label: "Open",
      value: stats.open,
      note: "Reported and awaiting action",
      badge: stats.open ? "Action" : "Clear",
      progress: share(stats.open, stats.total),
      icon: AlertTriangle,
      tone: "amber",
    },
    {
      label: "In progress",
      value: stats.inProgress,
      note: "Active repairs being worked on",
      badge: "Live",
      progress: share(stats.inProgress, stats.total),
      icon: PlayCircle,
      tone: "violet",
    },
    {
      label: "Active workload",
      value: stats.active,
      note: "Open and in-progress repairs",
      badge: "Active",
      progress: share(stats.active, stats.total),
      icon: Wrench,
      tone: "cyan",
    },
    {
      label: "Resolved",
      value: stats.resolved,
      note: "Repairs awaiting final closure",
      badge: "Done",
      progress: share(stats.resolved, stats.total),
      icon: CheckCircle2,
      tone: "emerald",
    },
    {
      label: "Completion rate",
      value: `${stats.completionRate}%`,
      note: "Resolved or closed out of all logs",
      badge: "Close rate",
      progress: stats.completionRate,
      icon: History,
      tone: "slate",
    },
    {
      label: "Aging logs",
      value: stats.aging,
      note: "Active repairs older than 7 days",
      badge: stats.aging ? "Watch" : "Clear",
      progress: share(stats.aging, stats.total),
      icon: Clock3,
      tone: "rose",
    },
    {
      label: "Assets affected",
      value: stats.affectedAssets,
      note: data.assets.length
        ? `of ${data.assets.length} registered assets with a log`
        : "Distinct assets with a repair log",
      badge: "Assets",
      progress: share(stats.affectedAssets, data.assets.length),
      icon: Boxes,
      tone: "blue",
    },
  ];

  const workloadOptions = useMemo(
    () => ({
      chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold, sans-serif" },
      colors: ["#2563EB"],
      plotOptions: {
        bar: { horizontal: true, borderRadius: 5, barHeight: "48%" },
      },
      dataLabels: {
        enabled: true,
        offsetX: 14,
        formatter: (value: number) => `${value}`,
        style: { colors: ["#475569"], fontSize: "10px" },
      },
      grid: { borderColor: "#E2E8F0", strokeDashArray: 4 },
      xaxis: {
        categories: assigneeRows.map(([name]) => name),
        min: 0,
        labels: { style: { colors: "#64748B", fontSize: "10px" } },
      },
      yaxis: {
        labels: { maxWidth: 135, style: { colors: "#475569", fontSize: "10px" } },
      },
      tooltip: { y: { formatter: (value: number) => `${value} active repairs` } },
    }),
    [assigneeRows],
  );

  return (
    <div className="min-h-full font-pmedium text-[12px] text-slate-900">
      <PageFrame>
        <DashboardBanner
          dataTour="maintenance-repair-dashboard-banner"
          title="Maintenance Repair Logs"
          description="Track repair work orders from reporting to closure, monitor technician workload, and keep aging issues in view."
          tags={["Work Orders", "Issue Tracking", "Team Workload", "History"]}
          image={maintenanceBannerImage}
          rightSlot={
            canScopeUnits ? (
              <div data-tour="maintenance-repair-unit-scope">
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
          <div data-tour="maintenance-repair-dashboard-load-error" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] text-amber-800">
            {loadError}
          </div>
        ) : null}

        {isLoading ? (
          <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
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
              tourId="maintenance-repair-dashboard-stats"
              columns={4}
              cards={metricCards}
            />
          </div>
        )}

        <div className="mb-6">
          <ModuleGridSection
            tourId="maintenance-repair-dashboard-modules"
            title="Repair log modules"
            description="Open the exact repair-log workspace required for the current task."
            items={visibleModules.map((module) => {
              const Icon = module.icon;
              const meta: Record<string, string> = {
                "team-active": `${stats.active} active`,
                "my-work": "Assigned to you",
                history: `${stats.resolved + stats.closed} closed`,
              };
              return {
                icon: <Icon size={19} />,
                title: module.title,
                route: `/department-accesses/maintenance-department/repair-logs/${module.section}`,
                description: module.description,
                color: module.color,
                meta: meta[module.section],
              };
            })}
          />
        </div>

        {!isLoading ? (
          <>
            <div className="mb-4">
              <DashboardSection
                dataTour="maintenance-repair-dashboard-activity"
                title="Repair activity"
                subtitle="Switch between fiscal-year, month, and week views to see repairs raised versus completed."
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
                  totalLabel="repairs raised"
                  height={320}
                  series={[
                    { name: "Raised", data: activitySeriesMap.raised, color: "#EA580C" },
                    { name: "Completed", data: activitySeriesMap.completed, color: "#10B981" },
                  ]}
                />
              </DashboardSection>
            </div>

            <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
              <DashboardSection
                dataTour="maintenance-repair-dashboard-status"
                title="Repair log status"
                subtitle="Current mix of open, active, resolved, and closed work orders."
              >
                {statusRows.length ? (
                  <DonutChart
                    centerLabel="Logs"
                    labels={statusRows.map(([name]) => name)}
                    series={statusRows.map(([, value]) => value)}
                    colors={["#F59E0B", "#2563EB", "#10B981", "#94A3B8"]}
                    tooltipValue={statusRows.map(
                      ([, value]) => `${value} logs`,
                    )}
                    wrapLabels
                  />
                ) : (
                  <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                    No repair logs recorded yet.
                  </div>
                )}
              </DashboardSection>
              <DashboardSection
                dataTour="maintenance-repair-dashboard-assets"
                title="Repairs by asset"
                subtitle="Which assets have needed the most repair logs."
              >
                {assetRows.length ? (
                  <DonutChart
                    centerLabel="Logs"
                    labels={assetRows.map(([name]) => name)}
                    series={assetRows.map(([, value]) => value)}
                    colors={["#2563EB", "#EA580C", "#0D9488", "#7C3AED", "#F59E0B", "#0891B2"]}
                    tooltipValue={assetRows.map(
                      ([, value]) => `${value} logs`,
                    )}
                    wrapLabels
                  />
                ) : (
                  <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                    No asset repair data recorded yet.
                  </div>
                )}
              </DashboardSection>
            </div>

            <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
              <DashboardSection
                dataTour="maintenance-repair-dashboard-issue-types"
                title="Issues by type"
                subtitle="Repair volume grouped by the reported issue category."
              >
                {issueTypeRows.length ? (
                  <DonutChart
                    centerLabel="Logs"
                    labels={issueTypeRows.map(([name]) => name)}
                    series={issueTypeRows.map(([, value]) => value)}
                    colors={[
                      "#EA580C",
                      "#2563EB",
                      "#0D9488",
                      "#7C3AED",
                      "#F59E0B",
                      "#0891B2",
                    ]}
                    tooltipValue={issueTypeRows.map(
                      ([, value]) => `${value} logs`,
                    )}
                    wrapLabels
                  />
                ) : (
                  <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                    No issue-type activity recorded yet.
                  </div>
                )}
              </DashboardSection>
              <DashboardSection
                dataTour="maintenance-repair-dashboard-workload"
                title="Active workload by assignee"
                subtitle="Open and in-progress repairs assigned to each technician."
              >
                {assigneeRows.length ? (
                  <ReactApexChart
                    type="bar"
                    height={310}
                    options={workloadOptions}
                    series={[
                      {
                        name: "Active repairs",
                        data: assigneeRows.map(([, value]) => value),
                      },
                    ]}
                  />
                ) : (
                  <div className="flex h-[310px] items-center justify-center text-[11px] text-slate-500">
                    No active repairs are assigned yet.
                  </div>
                )}
              </DashboardSection>
            </div>

            {agingLogs.length ? (
              <div className="mb-4">
                <DashboardSection
                  dataTour="maintenance-repair-dashboard-aging"
                  title="Aging repair logs"
                  subtitle="Active work orders open for more than seven days."
                  bodyClassName="max-h-[360px] overflow-y-auto p-0 max-lg:max-h-none"
                >
                  <table className="phone-cards w-full table-fixed border-collapse text-left">
                    <thead className="sticky top-0 z-10 bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                      <tr>
                        <th className="w-[17%] px-5 py-3">Log</th>
                        <th className="w-[26%] px-3 py-3">Asset</th>
                        <th className="w-[22%] px-3 py-3">Issue</th>
                        <th className="w-[18%] px-3 py-3">Assigned to</th>
                        <th className="w-[17%] px-3 py-3 text-center">Age / status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {agingLogs.map((log, index) => (
                        <tr
                          key={log._id || log.repairLogCode || index}
                          className="bg-white text-[11px] text-slate-600"
                        >
                          <td data-label="Log" className="truncate px-5 py-3 font-pmedium text-slate-900">
                            {log.repairLogCode || `LOG-${index + 1}`}
                          </td>
                          <td data-label="Asset" className="truncate px-3 py-3">{assetOf(log)}</td>
                          <td data-label="Issue" className="truncate px-3 py-3">
                            {titleCase(log.issueType, "Other")}
                          </td>
                          <td data-label="Assigned to" className="truncate px-3 py-3">
                            {titleCase(log.assignedTo, "Unassigned")}
                          </td>
                          <td data-label="Age / status" className="px-3 py-3 text-center">
                            <p className="text-[10px] font-pmedium text-rose-600">
                              {daysSince(log.createdAt)} days
                            </p>
                            <span
                              className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[9px] ${statusClass(statusOf(log))}`}
                            >
                              {statusOf(log)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </DashboardSection>
              </div>
            ) : null}

            <DashboardSection
              dataTour="maintenance-repair-dashboard-recent"
              title="Recent repair logs"
              subtitle="Latest repair work orders raised across the workspace."
              bodyClassName="max-h-[430px] overflow-y-auto p-0 max-lg:max-h-none"
            >
              {recentLogs.length ? (
                <table className="phone-cards w-full table-fixed border-collapse text-left">
                  <thead className="sticky top-0 z-10 bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                    <tr>
                      <th className="w-[18%] px-5 py-3">Log</th>
                      <th className="w-[24%] px-3 py-3">Asset</th>
                      <th className="w-[21%] px-3 py-3">Issue</th>
                      <th className="w-[17%] px-3 py-3">Raised</th>
                      <th className="w-[20%] px-3 py-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {recentLogs.map((log, index) => (
                      <tr
                        key={log._id || log.repairLogCode || index}
                        className="bg-white text-[11px] text-slate-600"
                      >
                        <td data-label="Log" className="px-5 py-3">
                          <p className="truncate font-pmedium text-slate-900">
                            {log.repairLogCode || `LOG-${index + 1}`}
                          </p>
                          <p className="mt-0.5 truncate text-[9px] text-slate-400">
                            {titleCase(log.assignedTo, "Unassigned")}
                          </p>
                        </td>
                        <td data-label="Asset" className="truncate px-3 py-3">{assetOf(log)}</td>
                        <td data-label="Issue" className="truncate px-3 py-3">
                          {issueTypeOf(log)}
                        </td>
                        <td data-label="Raised" className="truncate px-3 py-3">
                          {formatDate(log.createdAt)}
                        </td>
                        <td data-label="Status" className="px-3 py-3 text-center">
                          <span
                            className={`rounded-full px-2 py-1 text-[9px] ${statusClass(statusOf(log))}`}
                          >
                            {statusOf(log)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="flex h-[300px] items-center justify-center px-6 text-center text-[11px] text-slate-500">
                  No repair logs recorded yet.
                </div>
              )}
            </DashboardSection>
          </>
        ) : null}
      </PageFrame>
    </div>
  );
}
