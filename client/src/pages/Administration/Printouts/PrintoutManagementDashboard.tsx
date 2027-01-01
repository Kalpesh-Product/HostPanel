import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Hourglass,
  ListChecks,
  Monitor,
  TriangleAlert,
  XCircle,
} from "lucide-react";
import PageShell from "../../../components/page/PageShell";
import HeroBanner from "../../../components/page/HeroBanner";
import MetricCardGrid, { type MetricCard } from "../../../components/page/MetricCardGrid";
import ModuleGridSection from "../../../components/page/ModuleGridSection";
import DonutChart from "@/pages/Dashboard/FrontendDashboard/dashboard/InsightDonutChart";
import GroupedBarGraph from "../../../components/graphs/GroupedBarGraph";
import administrationBannerImage from "../../../assets/module-banners/printout-management-banner.webp";
import { getPrintoutRequests } from "../../../services/printouts";
import { statusPillClass } from "../../../lib/status-pill";
import UnitScopeSelector, {
  useUnitScopeOptions,
  type UnitScope,
} from "../../../components/UnitScopeSelector";
import { isFounderScopeRole } from "../../../utils/unitScopeReads";

// Mirrors the console record shape (PrintoutManagementPage) — the front desk
// needs requester and source context on top of the self-service fields.
type PrintoutRequestRecord = {
  _id?: string;
  requestCode?: string;
  title?: string;
  copies?: number;
  priority?: string;
  status?: string;
  requestedByName?: string;
  requestedByType?: "internal" | "tenant";
  tenantCompanyName?: string;
  sourceType?: "self" | "walk-in";
  createdAt?: string;
};

const REFRESH_INTERVAL_MS = 15000;
const DONUT_PALETTE = ["#F59E0B", "#2563EB", "#10B981", "#EF4444", "#64748B"];

const normalize = (value: unknown) =>
  String(value || "")
    .trim()
    .toLowerCase();

const asDate = (value?: string | null) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const dateLabel = (value?: string | null) => {
  const date = asDate(value);
  if (!date) return "Not recorded";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const requesterLabel = (request: PrintoutRequestRecord) => {
  if (request.sourceType === "walk-in") {
    return request.requestedByName || "Walk-in guest";
  }
  return request.requestedByName || "Unknown requester";
};

const sourceLabel = (request: PrintoutRequestRecord) => {
  if (request.sourceType === "walk-in") return "Walk-in";
  if (request.requestedByType === "tenant") return "Tenant company";
  return "Internal staff";
};

const sourceTone = (label: string) => {
  if (label === "Walk-in") return "bg-violet-50 text-violet-700";
  if (label === "Tenant company") return "bg-blue-50 text-blue-700";
  return "bg-emerald-50 text-emerald-700";
};

function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-[320px] items-center justify-center px-6 text-center text-[11px] font-pmedium text-[#7B89A6]">
      {children}
    </div>
  );
}

function ChartCard({
  title,
  subtitle,
  bodyClassName = "p-3 sm:p-5",
  dataTour,
  children,
}: {
  title: string;
  subtitle?: string;
  bodyClassName?: string;
  dataTour?: string;
  children: ReactNode;
}) {
  return (
    <section data-tour={dataTour} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="border-b border-slate-100 px-4 py-3 sm:px-5 sm:py-4">
        <h2 className="text-[11px] font-pmedium uppercase tracking-[0.08em] text-[#1E3D73]">
          {title}
        </h2>
        {subtitle ? (
          <p className="mt-1 text-[11px] font-pmedium text-slate-500">
            {subtitle}
          </p>
        ) : null}
      </div>
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

export default function PrintoutManagementDashboard() {
  const [requests, setRequests] = useState<PrintoutRequestRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [unitScope, setUnitScope] = useState<UnitScope>("current");
  const { units: accessibleUnits, activeUnitId } = useUnitScopeOptions();
  const isFounder = isFounderScopeRole();
  const scopeParam = isFounder && unitScope !== "current" ? unitScope : undefined;
  const scoped = scopeParam ? { unitScope: scopeParam } : {};

  useEffect(() => {
    let cancelled = false;

    const load = (silent = false) => {
      if (!silent) setIsLoading(true);
      getPrintoutRequests({ includeCancelled: "true", ...scoped })
        .then((payload) => {
          if (cancelled) return;
          setRequests(Array.isArray(payload) ? payload : []);
          setLoadError("");
        })
        .catch(() => {
          if (cancelled) return;
          if (!silent) setRequests([]);
          setLoadError("Printout management data could not be refreshed.");
        })
        .finally(() => {
          if (!cancelled && !silent) setIsLoading(false);
        });
    };

    load();
    // Same live-queue behaviour as the console — the front desk should see
    // accept/reject/complete activity from teammates without a manual refresh.
    const interval = setInterval(() => load(true), REFRESH_INTERVAL_MS);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [unitScope, isFounder, accessibleUnits.length, activeUnitId]);

  const stats = useMemo(() => {
    const count = (predicate: (request: PrintoutRequestRecord) => boolean) =>
      requests.filter(predicate).length;

    const isOpen = (request: PrintoutRequestRecord) =>
      ["pending", "in progress"].includes(normalize(request.status));

    return {
      total: requests.length,
      pending: count((request) => normalize(request.status) === "pending"),
      inProgress: count(
        (request) => normalize(request.status) === "in progress",
      ),
      completed: count((request) => normalize(request.status) === "completed"),
      rejected: count((request) => normalize(request.status) === "rejected"),
      highPriorityOpen: count(
        (request) =>
          isOpen(request) && normalize(request.priority) === "high",
      ),
      today: count((request) => {
        const created = asDate(request.createdAt);
        if (!created) return false;
        const now = new Date();
        return created.toDateString() === now.toDateString();
      }),
      walkIns: count(
        (request) => request.sourceType === "walk-in",
      ),
      tenantRequests: count(
        (request) =>
          request.sourceType !== "walk-in" &&
          request.requestedByType === "tenant",
      ),
    };
  }, [requests]);

  const share = (value: number) => (stats.total ? Math.round((value / stats.total) * 100) : 0);

  const metricCards: MetricCard[] = [
    { label: "Total requests", value: stats.total, note: `${stats.today} submitted today`, badge: stats.pending ? `${stats.pending} pending` : "Up to date", progress: stats.total ? 100 : 0, icon: ListChecks, tone: "blue" },
    { label: "Pending", value: stats.pending, note: "Awaiting front-desk action", badge: stats.pending ? "Waiting" : "Clear", progress: share(stats.pending), icon: Hourglass, tone: "amber" },
    { label: "In progress", value: stats.inProgress, note: "Currently being printed", badge: stats.inProgress ? "In progress" : "None", progress: share(stats.inProgress), icon: Clock3, tone: "violet" },
    { label: "Completed", value: stats.completed, note: "Ready for pickup or delivered", badge: `${share(stats.completed)}% done`, progress: share(stats.completed), icon: CheckCircle2, tone: "emerald" },
    { label: "Rejected", value: stats.rejected, note: "Requests declined by the desk", badge: stats.rejected ? "Declined" : "None", progress: share(stats.rejected), icon: XCircle, tone: "rose" },
    { label: "High priority open", value: stats.highPriorityOpen, note: "Urgent requests still in the queue", badge: stats.highPriorityOpen ? "Needs focus" : "None", progress: share(stats.highPriorityOpen), icon: TriangleAlert, tone: "cyan" },
  ];

  const statusBreakdown = useMemo(() => {
    const buckets = new Map<string, number>();
    requests.forEach((request) => {
      const rawStatus = String(request.status || "Pending").replace(/_/g, " ");
      const label = rawStatus.replace(/\b\w/g, (character) =>
        character.toUpperCase(),
      );
      buckets.set(label, (buckets.get(label) || 0) + 1);
    });
    return [...buckets.entries()].sort((left, right) => right[1] - left[1]);
  }, [requests]);

  const priorityBreakdown = useMemo(() => {
    const order = ["High", "Medium", "Low"];
    const buckets = new Map<string, number>([
      ["High", 0],
      ["Medium", 0],
      ["Low", 0],
    ]);
    requests.forEach((request) => {
      const label = order.includes(String(request.priority))
        ? String(request.priority)
        : "Medium";
      buckets.set(label, (buckets.get(label) || 0) + 1);
    });
    return order
      .map((label) => [label, buckets.get(label) || 0] as [string, number])
      .filter(([, value]) => value > 0);
  }, [requests]);

  const sourceBreakdown = useMemo(() => {
    const buckets = new Map<string, number>();
    requests.forEach((request) => {
      const label = sourceLabel(request);
      buckets.set(label, (buckets.get(label) || 0) + 1);
    });
    return [...buckets.entries()].sort((left, right) => right[1] - left[1]);
  }, [requests]);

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

  const monthlyActivity = useMemo(() => {
    const anchor = new Date();
    const indexFor = (value?: string | null) => {
      const date = asDate(value);
      if (!date) return -1;
      const difference =
        (anchor.getFullYear() - date.getFullYear()) * 12 +
        anchor.getMonth() -
        date.getMonth();
      const index = 11 - difference;
      return index >= 0 && index < 12 ? index : -1;
    };

    const counts = new Array(12).fill(0);
    requests.forEach((request) => {
      const index = indexFor(request.createdAt);
      if (index >= 0) counts[index] += 1;
    });
    return counts;
  }, [requests]);

  const recentRequests = useMemo(
    () =>
      [...requests]
        .sort(
          (left, right) =>
            new Date(right.createdAt || 0).getTime() -
            new Date(left.createdAt || 0).getTime(),
        )
        .slice(0, 8),
    [requests],
  );

  const trendOptions = {
    chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold" },
    plotOptions: { bar: { borderRadius: 4, columnWidth: "55%" } },
    dataLabels: { enabled: false },
    grid: { borderColor: "#EEF2F7" },
    xaxis: { categories: monthLabels },
    colors: ["#2563EB"],
    stroke: { show: true, width: 2, colors: ["transparent"] },
    tooltip: { theme: "light" },
  };

  return (
    <PageShell>
      <HeroBanner
        tourId="printout-management-dashboard-banner"
        image={administrationBannerImage}
        titlePrimary="Printout"
        titleAccent="Management"
        description="The front-desk view of every printout request from internal staff, tenant companies, and walk-in guests."
        tags={["Pending", "In Progress", "Completed", "Rejected"]}
        rightSlot={
          isFounder ? (
            <div data-tour="printout-management-unit-scope">
              <UnitScopeSelector
                value={unitScope}
                onChange={setUnitScope}
                variant="banner"
              />
            </div>
          ) : undefined
        }
      />

      {loadError ? (
        <div data-tour="printout-management-dashboard-load-error" className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] font-pmedium text-amber-800">
          <AlertTriangle size={16} />
          {loadError}
        </div>
      ) : null}

      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {Array.from({ length: 6 }, (_, key) => (
            <div
              key={key}
              className="h-[112px] animate-pulse rounded-xl bg-slate-100"
            />
          ))}
        </div>
      ) : (
        <div className="mb-6">
          <MetricCardGrid tourId="printout-management-dashboard-summary" columns={3} cards={metricCards} />
        </div>
      )}

      <ModuleGridSection
        tourId="printout-management-dashboard-modules"
        title="Work the printout queue"
        description="Open the front-desk console to accept, reject, print, and complete requests."
        items={[
          {
            icon: <Monitor size={19} />,
            title: "Management Console",
            route: "/department-accesses/administration-department/printouts/dashboard",
            description: "Accept, reject, print, and complete requests from the front desk",
            color: "#2563EB",
          },
        ]}
      />

      {!isLoading ? (
          <>
            <div
              className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]"
            >
              <ChartCard
                dataTour="printout-management-dashboard-activity"
                title="Monthly Printout Activity"
                subtitle="Requests handled by the front desk over the last 12 calendar months."
              >
                <GroupedBarGraph
                  options={trendOptions}
                  series={[{ name: "Requests", data: monthlyActivity }]}
                />
              </ChartCard>
              <ChartCard
                dataTour="printout-management-dashboard-status"
                title="Request Status Breakdown"
                subtitle="Every printout request grouped by its current status."
              >
                {statusBreakdown.length ? (
                  <DonutChart
                    centerLabel="Requests"
                    labels={statusBreakdown.map(([label]) => label)}
                    series={statusBreakdown.map(([, value]) => value)}
                    colors={DONUT_PALETTE.slice(0, statusBreakdown.length)}
                    tooltipValue={statusBreakdown.map(
                      ([, value]) => `${value} requests`,
                    )}
                  />
                ) : (
                  <Empty>No printout-status data is available yet.</Empty>
                )}
              </ChartCard>
            </div>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div data-tour="printout-management-dashboard-priority">
                <ChartCard
                  title="Priority Mix"
                  subtitle="How the workload is split across request priorities."
                >
                  {priorityBreakdown.length ? (
                    <DonutChart
                      centerLabel="Requests"
                      labels={priorityBreakdown.map(([label]) => label)}
                      series={priorityBreakdown.map(([, value]) => value)}
                      colors={["#EF4444", "#F59E0B", "#64748B"].slice(
                        0,
                        priorityBreakdown.length,
                      )}
                      tooltipValue={priorityBreakdown.map(
                        ([, value]) => `${value} requests`,
                      )}
                    />
                  ) : (
                    <Empty>No priority data is available yet.</Empty>
                  )}
                </ChartCard>
              </div>
              <div data-tour="printout-management-dashboard-source">
                <ChartCard
                  title="Request Sources"
                  subtitle="Internal staff, tenant companies, and walk-in guests side by side."
                >
                  {sourceBreakdown.length ? (
                    <DonutChart
                      centerLabel="Requests"
                      labels={sourceBreakdown.map(([label]) => label)}
                      series={sourceBreakdown.map(([, value]) => value)}
                      colors={DONUT_PALETTE.slice(0, sourceBreakdown.length)}
                      tooltipValue={sourceBreakdown.map(
                        ([, value]) => `${value} requests`,
                      )}
                    />
                  ) : (
                    <Empty>No request-source data is available yet.</Empty>
                  )}
                </ChartCard>
              </div>
            </div>

            <div data-tour="printout-management-dashboard-table">
              <ChartCard
                title="Recent Printout Requests"
                subtitle="The latest requests submitted across the workspace."
                bodyClassName=""
              >
                {recentRequests.length ? (
                  <div className="max-h-[360px] overflow-y-auto overflow-x-hidden max-lg:max-h-none">
                    <table className="phone-cards w-full table-fixed border-collapse text-left">
                      <thead className="sticky top-0 z-10 bg-slate-50 text-[10px] font-pmedium uppercase tracking-[0.06em] text-slate-500">
                        <tr>
                          <th className="w-[16%] px-5 py-3">Print ID</th>
                          <th className="w-[28%] px-4 py-3">Request</th>
                          <th className="w-[18%] px-4 py-3">Requester</th>
                          <th className="w-[14%] px-4 py-3">Source</th>
                          <th className="w-[10%] px-4 py-3">Priority</th>
                          <th className="w-[14%] px-5 py-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {recentRequests.map((request, index) => (
                          <tr
                            key={request._id || `${request.requestCode}-${index}`}
                            className="text-[11px] font-pmedium text-slate-600 transition hover:bg-blue-50/30"
                          >
                            <td data-label="Print ID" className="truncate px-5 py-3 text-slate-900">
                              {request.requestCode || "Request"}
                            </td>
                            <td data-label="Request" className="truncate px-4 py-3">
                              {request.title || "Printout request"}
                            </td>
                            <td data-label="Requester" className="truncate px-4 py-3">
                              {requesterLabel(request)}
                            </td>
                            <td data-label="Source" className="truncate px-4 py-3">
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] ${sourceTone(
                                  sourceLabel(request),
                                )}`}
                              >
                                {sourceLabel(request)}
                              </span>
                            </td>
                            <td data-label="Priority" className="truncate px-4 py-3">
                              {request.priority || "Medium"}
                            </td>
                            <td data-label="Status" className="truncate px-5 py-3">
                              <span
                                className={statusPillClass(
                                  request.status || "Pending",
                                )}
                              >
                                {request.status || "Pending"}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="px-5 py-12 text-center text-[11px] font-pmedium text-slate-500">
                    No printout requests are available yet.
                  </div>
                )}
              </ChartCard>
            </div>
          </>
        ) : null}
    </PageShell>
  );
}
