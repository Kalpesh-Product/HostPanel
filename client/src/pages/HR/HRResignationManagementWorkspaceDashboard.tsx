import { useEffect, useMemo, useState } from "react";
import {
  Archive,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  Clock3,
  ListChecks,
  LogOut,
  ShieldCheck,
  UserMinus,
  Users,
  XCircle,
} from "lucide-react";
import ReactApexChart from "react-apexcharts";
import MetricCardGrid from "@/components/page/MetricCardGrid";
import ModuleGridSection from "@/components/page/ModuleGridSection";
import DonutChart from "@/pages/Dashboard/FrontendDashboard/dashboard/InsightDonutChart";
import ActivityPeriodChart from "@/components/graphs/ActivityPeriodChart";
import PageFrame from "@/components/Pages/PageFrame";
import resignationBannerImage from "@/assets/resignation-management-dashboard-banner.png";
import { getResignationRequests } from "@/services/resignation-management";
import UnitScopeSelector from "@/components/UnitScopeSelector";
import useHrUnitScope from "@/hooks/useHrUnitScope";
import { tagUnitRows } from "@/utils/unitScopeReads";
import {
  DashboardBanner,
  DashboardSection,
} from "../Administration/AdministrationModuleDashboardShared";
import { useActivityPeriods, type ActivityBand } from "@/hooks/useActivityPeriods";

type ResignationRecord = Record<string, any>;

const normalize = (value: unknown) => String(value || "").trim().toLowerCase();

const titleCase = (value: unknown, fallback = "Pending") =>
  String(value || fallback)
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

const formatDate = (value: unknown) => {
  if (!value) return "—";
  const date = new Date(String(value).slice(0, 10));
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const dateValue = (value: unknown) => {
  const date = new Date(String(value || ""));
  return Number.isNaN(date.getTime()) ? null : date;
};

type ResignationActivityEvent = { kind: "submitted" | "completed"; date: string };

const getResignationActivityDate = (event: ResignationActivityEvent) => event.date;

const RESIGNATION_ACTIVITY_BANDS: ActivityBand<ResignationActivityEvent>[] = [
  { key: "submitted", label: "Requests submitted", predicate: (event) => event.kind === "submitted" },
  { key: "completed", label: "Exits completed", predicate: (event) => event.kind === "completed" },
];

export default function HRResignationManagementWorkspaceDashboard() {
  const [requests, setRequests] = useState<ResignationRecord[]>([]);
  const [activeNotice, setActiveNotice] = useState<ResignationRecord[]>([]);
  const [history, setHistory] = useState<ResignationRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const { unitScope, setUnitScope, isFounder, reads } = useHrUnitScope();

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    Promise.allSettled(
      reads.map((read) =>
        getResignationRequests(
          read.workspaceId ? { workspaceId: read.workspaceId } : undefined,
        ),
      ),
    )
      .then((results) => {
        if (cancelled) return;
        const payloads = results.map((result) =>
          result.status === "fulfilled" ? (result.value?.data || result.value || {}) : {},
        );
        const collect = (key: string) =>
          results.flatMap((result, index) => {
            if (result.status !== "fulfilled") return [];
            const list = Array.isArray(payloads[index]?.[key]) ? payloads[index][key] : [];
            return tagUnitRows(list, reads[index]?.unitName);
          });
        setRequests(collect("exitRequests"));
        setActiveNotice(collect("activeNoticeRequests"));
        setHistory(collect("historyRequests"));
        setLoadError(
          results.some((result) => result.status === "rejected")
            ? "Resignation management data could not be refreshed just now."
            : "",
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [unitScope, isFounder]);

  const stats = useMemo(() => {
    const statusCount = (status: string) =>
      requests.filter((request) => normalize(request.status) === status).length;
    const readyToComplete = activeNotice.filter((request) => Boolean(request.canComplete)).length;
    const checklistItems = activeNotice.flatMap((request) =>
      Array.isArray(request.checklist) ? request.checklist : [],
    );
    const completedChecklistItems = checklistItems.filter((item) => Boolean(item.completed)).length;

    return {
      total: requests.length,
      pending: statusCount("pending"),
      activeNotice: activeNotice.length,
      readyToComplete,
      completed: history.filter((request) => normalize(request.status) === "completed").length,
      rejected: history.filter((request) => normalize(request.status) === "rejected").length,
      checklistItems: checklistItems.length,
      completedChecklistItems,
    };
  }, [activeNotice, history, requests]);

  const statusRows = useMemo(
    () =>
      [
        ["Pending", stats.pending],
        ["Active Notice", stats.activeNotice],
        ["Completed", stats.completed],
        ["Rejected", stats.rejected],
      ].filter(([, value]) => Number(value) > 0) as Array<[string, number]>,
    [stats.activeNotice, stats.completed, stats.pending, stats.rejected],
  );

  const departmentRows = useMemo(() => {
    const groups = new Map<string, number>();
    requests.forEach((request) => {
      const key = String(request.department || "Not assigned");
      groups.set(key, (groups.get(key) || 0) + 1);
    });
    return [...groups.entries()].sort((left, right) => right[1] - left[1]);
  }, [requests]);

  const resignationActivityEvents = useMemo(() => {
    const events: ResignationActivityEvent[] = [];
    requests.forEach((request) => {
      events.push({ kind: "submitted", date: request.createdAt || "" });
    });
    history.forEach((request) => {
      if (normalize(request.status) !== "completed") return;
      events.push({ kind: "completed", date: request.completedAt || request.updatedAt || "" });
    });
    return events;
  }, [history, requests]);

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
  } = useActivityPeriods<ResignationActivityEvent>({
    records: resignationActivityEvents,
    getDate: getResignationActivityDate,
    bands: RESIGNATION_ACTIVITY_BANDS,
  });

  const checklistProgressRows = useMemo(
    () =>
      [...activeNotice]
        .map((request) => ({
          employee: String(request.employeeName || request.employeeId || "Employee"),
          progress: Math.max(0, Math.min(100, Number(request.checklistProgress || 0))),
        }))
        .sort((left, right) => right.progress - left.progress)
        .slice(0, 8),
    [activeNotice],
  );

  const noticeWindowRows = useMemo(() => {
    const buckets: Array<{ label: string; min: number; max: number; count: number }> = [
      { label: "0–7 days", min: 0, max: 7, count: 0 },
      { label: "8–14 days", min: 8, max: 14, count: 0 },
      { label: "15–30 days", min: 15, max: 30, count: 0 },
      { label: "30+ days", min: 31, max: Infinity, count: 0 },
    ];
    activeNotice.forEach((request) => {
      const exitDate = dateValue(
        request.noticeEndAt || request.noticeEndDate || request.expectedLastWorkingDate,
      );
      if (!exitDate) return;
      const daysRemaining = Math.ceil((Number(exitDate) - Date.now()) / 86400000);
      const bucket =
        buckets.find((item) => daysRemaining >= item.min && daysRemaining <= item.max) ||
        buckets[buckets.length - 1];
      bucket.count += 1;
    });
    return buckets
      .filter((bucket) => bucket.count > 0)
      .map((bucket) => [bucket.label, bucket.count] as [string, number]);
  }, [activeNotice]);

  const upcomingExits = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return activeNotice
      .map((request) => ({
        request,
        exitDate: dateValue(
          request.noticeEndAt || request.noticeEndDate || request.expectedLastWorkingDate,
        ),
      }))
      .filter(({ exitDate }) => exitDate && exitDate >= today)
      .sort((left, right) => Number(left.exitDate) - Number(right.exitDate))
      .slice(0, 6);
  }, [activeNotice]);


  const checklistChartOptions = useMemo(
    () => ({
      chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold, sans-serif" },
      colors: ["#2563EB"],
      plotOptions: {
        bar: {
          horizontal: true,
          borderRadius: 5,
          barHeight: "48%",
          dataLabels: { position: "top" as const },
        },
      },
      dataLabels: {
        enabled: true,
        offsetX: 22,
        formatter: (value: number) => `${Math.round(value)}%`,
        style: { colors: ["#475569"], fontSize: "10px" },
      },
      grid: { borderColor: "#E2E8F0", strokeDashArray: 4 },
      xaxis: {
        categories: checklistProgressRows.map((row) => row.employee),
        min: 0,
        max: 100,
        tickAmount: 4,
        labels: {
          style: { colors: "#64748B", fontSize: "10px" },
          formatter: (value: string) => `${Math.round(Number(value))}%`,
        },
      },
      yaxis: { labels: { maxWidth: 135, style: { colors: "#475569", fontSize: "10px" } } },
      tooltip: { y: { formatter: (value: number) => `${Math.round(value)}% completed` } },
    }),
    [checklistProgressRows],
  );

  const recentRequests = useMemo(
    () =>
      [...requests]
        .sort(
          (left, right) =>
            new Date(right.createdAt || right.updatedAt || 0).getTime() -
            new Date(left.createdAt || left.updatedAt || 0).getTime(),
        )
        .slice(0, 10),
    [requests],
  );

  return (
    <div className="min-h-full font-pmedium text-[12px] text-slate-900">
      <PageFrame>
        <DashboardBanner dataTour="hr-resignation-banner"
          title="Resignation Management"
          description="A live offboarding view across resignation requests, active notice periods, checklist progress, and completed employee exits."
          tags={["Requests", "Notice Period", "Handover", "History"]}
          image={resignationBannerImage}
          rightSlot={
            isFounder ? (
              <div data-tour="hr-resignation-unit-scope">
                <UnitScopeSelector
                  value={unitScope}
                  onChange={setUnitScope}
                  variant="banner"
                />
              </div>
            ) : undefined
          }
          moduleCount={3}
        />

        {loadError && !isLoading ? (
          <div data-tour="hr-resignation-load-error" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] text-amber-800">{loadError}</div>
        ) : null}

        {isLoading ? (
          <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 8 }, (_, index) => <div key={index} className="h-[112px] animate-pulse rounded-xl bg-slate-100" />)}
          </div>
        ) : (
          <div className="mb-6">
            <MetricCardGrid
              tourId="hr-resignation-stats"
              columns={4}
              cards={[
                { label: "Total Requests", value: stats.total, note: "Resignation requests received", badge: "Total", progress: stats.total ? 100 : 0, icon: ListChecks, tone: "blue" },
                { label: "Pending Review", value: stats.pending, note: "Requests awaiting HR action", badge: "Pending", progress: stats.total ? Math.round((stats.pending / stats.total) * 100) : 0, icon: Clock3, tone: "amber" },
                { label: "Active Notice", value: stats.activeNotice, note: "Employees serving notice", badge: "Notice", progress: stats.total ? Math.round((stats.activeNotice / stats.total) * 100) : 0, icon: UserMinus, tone: "cyan" },
                { label: "Ready To Complete", value: stats.readyToComplete, note: "Offboarding checklists completed", badge: "Ready", progress: stats.total ? Math.round((stats.readyToComplete / stats.total) * 100) : 0, icon: CheckSquare, tone: "emerald" },
                { label: "Completed Exits", value: stats.completed, note: "Completed resignation workflows", badge: "Done", progress: stats.total ? Math.round((stats.completed / stats.total) * 100) : 0, icon: CheckCircle2, tone: "emerald" },
                { label: "Rejected", value: stats.rejected, note: "Rejected resignation requests", badge: "Rejected", progress: stats.total ? Math.round((stats.rejected / stats.total) * 100) : 0, icon: XCircle, tone: "rose" },
                { label: "Checklist Items", value: stats.checklistItems, note: "Handover and clearance requirements", badge: "Items", progress: stats.checklistItems ? 100 : 0, icon: ShieldCheck, tone: "violet" },
                { label: "Checklist Completed", value: stats.completedChecklistItems, note: "Completed offboarding requirements", badge: "Cleared", progress: stats.checklistItems ? Math.round((stats.completedChecklistItems / stats.checklistItems) * 100) : 0, icon: Archive, tone: "slate" },
              ]}
            />
          </div>
        )}

        <div className="mb-6">
          <ModuleGridSection
            tourId="hr-resignation-modules"
            title="Resignation management modules"
            description="Open the request queue, active notice workflow, or historical exit records directly."
            columns={3}
            items={[
              { icon: <LogOut size={19} />, title: "Resignation Requests", route: "/department-accesses/hr-department/resignation-management/requests", description: "Review, approve, or reject newly submitted resignation requests", color: "#2563EB", meta: `${stats.pending} pending` },
              { icon: <Clock3 size={19} />, title: "Active Notice", route: "/department-accesses/hr-department/resignation-management/notice", description: "Manage notice periods, handover checklists, extensions, and completion", color: "#EA580C", meta: `${stats.activeNotice} in notice` },
              { icon: <Archive size={19} />, title: "Resignation History", route: "/department-accesses/hr-department/resignation-management/history", description: "Review completed and rejected resignation records", color: "#7C3AED", meta: `${stats.completed} completed` },
            ]}
          />
        </div>

        {!isLoading ? (
          <>
            <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
              <DashboardSection dataTour="hr-resignation-status" title="Workflow status" subtitle="Current resignation-request and offboarding outcome mix.">
                {statusRows.length ? <DonutChart centerLabel="Requests" labels={statusRows.map(([name]) => name)} series={statusRows.map(([, value]) => value)} colors={["#F59E0B", "#06B6D4", "#10B981", "#EF4444"]} tooltipValue={statusRows.map(([, value]) => `${value} requests`)} wrapLabels /> : <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">No resignation activity recorded yet.</div>}
              </DashboardSection>
              <DashboardSection dataTour="hr-resignation-departments" title="Requests by department" subtitle="Resignation requests grouped by employee department.">
                {departmentRows.length ? <DonutChart centerLabel="Requests" labels={departmentRows.map(([name]) => name)} series={departmentRows.map(([, value]) => value)} colors={["#2563EB", "#0D9488", "#7C3AED", "#F59E0B", "#EF4444", "#94A3B8"]} tooltipValue={departmentRows.map(([, value]) => `${value} requests`)} wrapLabels /> : <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">No department resignation data recorded yet.</div>}
              </DashboardSection>
            </div>

            <div className="mb-4">
              <DashboardSection
                dataTour="hr-resignation-activity"
                title="Resignation activity"
                subtitle="Switch between fiscal-year, month, and week views to see requests submitted versus offboarding completed."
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
                  totalLabel="requests submitted"
                  height={310}
                  series={[
                    { name: "Requests submitted", data: activitySeriesMap.submitted, color: "#2563EB" },
                    { name: "Exits completed", data: activitySeriesMap.completed, color: "#10B981" },
                  ]}
                />
              </DashboardSection>
            </div>

            <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
              <DashboardSection
                dataTour="hr-resignation-handover"
                title="Active handover progress"
                subtitle="Checklist completion for employees currently serving notice."
              >
                {checklistProgressRows.length ? (
                  <ReactApexChart
                    type="bar"
                    height={310}
                    options={checklistChartOptions}
                    series={[
                      {
                        name: "Checklist completed",
                        data: checklistProgressRows.map((row) => row.progress),
                      },
                    ]}
                  />
                ) : (
                  <div className="flex h-[310px] items-center justify-center text-[11px] text-slate-500">
                    No active handover checklist data recorded yet.
                  </div>
                )}
              </DashboardSection>
              <DashboardSection
                dataTour="hr-resignation-notice-window"
                title="Notice window"
                subtitle="Active notices grouped by how many days remain until the last working day."
              >
                {noticeWindowRows.length ? (
                  <DonutChart
                    centerLabel="Exits"
                    labels={noticeWindowRows.map(([name]) => name)}
                    series={noticeWindowRows.map(([, value]) => value)}
                    colors={["#EF4444", "#F59E0B", "#2563EB", "#94A3B8"]}
                    tooltipValue={noticeWindowRows.map(
                      ([, value]) => `${value} exits`,
                    )}
                    wrapLabels
                  />
                ) : (
                  <div className="flex h-[310px] items-center justify-center text-[11px] text-slate-500">
                    No active notice periods recorded yet.
                  </div>
                )}
              </DashboardSection>
            </div>

            <DashboardSection
              dataTour="hr-resignation-outlook"
              title="Notice-period outlook"
              subtitle="Upcoming last working days and the readiness of each active handover."
              bodyClassName="p-0"
            >
              {upcomingExits.length ? (
                <div className="divide-y divide-slate-100">
                  {upcomingExits.map(({ request, exitDate }, index) => {
                    const progress = Math.max(
                      0,
                      Math.min(100, Number(request.checklistProgress || 0)),
                    );
                    const daysRemaining = Math.max(
                      0,
                      Math.ceil((Number(exitDate) - Date.now()) / 86400000),
                    );

                    return (
                      <div
                        key={request.id || request.recordId || index}
                        className="grid gap-4 px-5 py-4 transition-colors hover:bg-slate-50/70 md:grid-cols-[minmax(0,1.1fr)_minmax(220px,1fr)_170px] md:items-center"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[11px] font-pmedium text-slate-900">
                            {request.employeeName || "Employee"}
                          </p>
                          <p className="mt-1 truncate text-[9px] text-slate-500">
                            {request.department || "Not assigned"} · {request.exitCode || "Active notice"}
                          </p>
                        </div>

                        <div>
                          <div className="mb-1.5 flex items-center justify-between text-[9px] text-slate-500">
                            <span>Handover checklist</span>
                            <span className="font-pmedium text-slate-700">{progress}%</span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                progress === 100 ? "bg-emerald-500" : "bg-[#2563EB]"
                              }`}
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                        </div>

                        <div className="flex items-center gap-3 md:justify-end">
                          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
                            <CalendarClock size={17} />
                          </div>
                          <div>
                            <p className="text-[10px] font-pmedium text-slate-800">
                              {formatDate(exitDate)}
                            </p>
                            <p className="mt-0.5 text-[9px] text-slate-500">
                              {daysRemaining === 0 ? "Due today" : `${daysRemaining} days remaining`}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex min-h-[150px] items-center justify-center px-5 py-10 text-[11px] text-slate-500">
                  No upcoming last working days are currently scheduled.
                </div>
              )}
            </DashboardSection>

            <div className="mt-4">
            <DashboardSection dataTour="hr-resignation-recent" title="Recent resignation requests" subtitle="Latest employee offboarding requests received by HR." bodyClassName="max-h-[420px] overflow-auto p-0 max-lg:max-h-none">
              <table className="phone-cards w-full lg:min-w-[840px] table-fixed border-collapse text-left">
                <thead className="sticky top-0 z-10 bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500"><tr><th className="w-[25%] px-5 py-3 font-pmedium">Employee</th><th className="w-[18%] px-3 py-3 font-pmedium">Department</th><th className="w-[16%] px-3 py-3 font-pmedium">Exit Code</th><th className="w-[17%] px-3 py-3 font-pmedium">Requested</th><th className="w-[14%] px-3 py-3 font-pmedium">Last Working Day</th><th className="w-[10%] px-3 py-3 text-center font-pmedium">Status</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {recentRequests.length ? recentRequests.map((request, index) => <tr key={request.id || request.recordId || index} className="bg-white text-[11px] text-slate-600"><td data-label="Employee" className="px-5 py-3"><p className="truncate font-pmedium text-slate-900">{request.employeeName || "Employee"}</p><p className="mt-0.5 truncate text-[9px] text-slate-400">{request.employeeId || request.email || "Employee record"}</p></td><td data-label="Department" className="truncate px-3 py-3">{request.department || "Not assigned"}</td><td data-label="Exit Code" className="truncate px-3 py-3">{request.exitCode || "—"}</td><td data-label="Requested" className="px-3 py-3">{formatDate(request.createdAt)}</td><td data-label="Last Working Day" className="px-3 py-3">{formatDate(request.expectedLastWorkingDate || request.noticeEndDate || request.noticeEndAt)}</td><td data-label="Status" className="px-3 py-3 text-center"><span className="rounded-full bg-slate-100 px-2 py-1 text-[9px] font-pmedium uppercase text-slate-600">{titleCase(request.statusLabel || request.status)}</span></td></tr>) : <tr><td colSpan={6} className="px-5 py-12 text-center text-[11px] text-slate-500">No resignation requests recorded yet.</td></tr>}
                </tbody>
              </table>
            </DashboardSection>
            </div>
          </>
        ) : null}
      </PageFrame>
    </div>
  );
}
