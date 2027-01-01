import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  CalendarDays,
  CalendarRange,
  FileSpreadsheet,
  FileText,
  FileDown,
  FolderTree,
  Layers,
  LayoutList,
  Users,
} from "lucide-react";
import DonutChart from "@/pages/Dashboard/FrontendDashboard/dashboard/InsightDonutChart";
import GroupedBarGraph from "../../components/graphs/GroupedBarGraph";
import PageShell from "../../components/page/PageShell";
import HeroBanner from "../../components/page/HeroBanner";
import MetricCardGrid, { type MetricCard } from "../../components/page/MetricCardGrid";
import ModuleGridSection from "../../components/page/ModuleGridSection";
import UnitScopeSelector, { type UnitScope } from "../../components/UnitScopeSelector";
import reportsBannerImage from "../../assets/reports-management-banner.jpg";
import { statusPillClass } from "../../lib/status-pill";
import { getReports } from "../../services/reports";

type ReportRecord = Record<string, any>;

const readable = (value: unknown, fallback = "Not recorded") => {
  const text = String(value || "").trim();
  return text
    ? text.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase())
    : fallback;
};

const reportMonthKey = (report: ReportRecord) => {
  if (report.reportMonth) return report.reportMonth;
  const parsed = new Date(report.generatedAt || report.createdAt || "");
  if (Number.isNaN(parsed.getTime())) return "";
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}`;
};

const reportDepartment = (report: ReportRecord) =>
  String(report.department || "").trim() || "General";

const topGroups = (groups: Map<string, number>, limit = 5) => {
  const entries = [...groups.entries()].sort((left, right) => right[1] - left[1]);
  if (entries.length <= limit) return entries;
  const visible = entries.slice(0, limit);
  const remaining = entries
    .slice(limit)
    .reduce((sum, [, value]) => sum + value, 0);
  return [...visible, ["Others", remaining] as [string, number]];
};

const shareOf = (value: number, total: number) => (total ? Math.round((value / total) * 100) : 0);

const CATEGORY_COLORS: Record<string, string> = {
  attendance: "#2563EB",
  employee: "#06B6D4",
  financial: "#10B981",
  task: "#7C3AED",
  ticket: "#F59E0B",
  other: "#94A3B8",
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

const formatBadgeClass = (format: string) => {
  switch (String(format || "").toUpperCase()) {
    case "PDF":
      return "bg-red-50 text-red-700 border-red-200";
    case "EXCEL":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    default:
      return "bg-slate-50 text-slate-700 border-slate-200";
  }
};

export default function ReportsWorkspaceDashboard() {
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  // Reports belong to one unit; All Units reads every unit the caller reaches.
  const [unitScope, setUnitScope] = useState<UnitScope>("current");
  const isAllUnits = unitScope === "all";

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    getReports({
      page: 1,
      limit: 1000,
      ...(unitScope === "current" ? {} : { unitScope }),
    })
      .then((response) => {
        if (cancelled) return;
        const payload = response?.data ?? response;
        setReports(
          Array.isArray(payload?.reports) ? payload.reports : [],
        );
        setLoadError("");
      })
      .catch(() => {
        if (!cancelled) {
          setReports([]);
          setLoadError("Report data could not be refreshed just now.");
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [unitScope]);

  const stats = useMemo(() => {
    const now = new Date();
    const thisMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const previous = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevMonthKey = `${previous.getFullYear()}-${String(previous.getMonth() + 1).padStart(2, "0")}`;
    const countInMonth = (key: string) =>
      reports.filter((report) => reportMonthKey(report) === key).length;
    return {
      total: reports.length,
      thisMonth: countInMonth(thisMonthKey),
      prevMonth: countInMonth(prevMonthKey),
      pdf: reports.filter(
        (report) => String(report.format || "").toUpperCase() === "PDF",
      ).length,
      excel: reports.filter(
        (report) => String(report.format || "").toUpperCase() === "EXCEL",
      ).length,
      downloads: reports.reduce(
        (sum, report) => sum + (Number(report.downloadCount) || 0),
        0,
      ),
      categories: new Set(
        reports.map((report) => readable(report.category, "Other")),
      ).size,
      departments: new Set(
        reports.map((report) => reportDepartment(report)),
      ).size,
    };
  }, [reports]);

  const now = useMemo(() => new Date(), []);
  const monthLabels = useMemo(
    () =>
      Array.from({ length: 6 }, (_, index) =>
        new Date(
          now.getFullYear(),
          now.getMonth() - 5 + index,
          1,
        ).toLocaleDateString("en-US", { month: "short" }),
      ),
    [now],
  );

  const generationTrend = useMemo(() => {
    const generated = new Array(6).fill(0);
    reports.forEach((report) => {
      const [year, month] = reportMonthKey(report)
        .split("-")
        .map(Number);
      if (!Number.isFinite(year) || !Number.isFinite(month)) return;
      const monthsAgo =
        (now.getFullYear() - year) * 12 + now.getMonth() - (month - 1);
      if (monthsAgo < 0 || monthsAgo > 5) return;
      generated[5 - monthsAgo] += 1;
    });
    return generated;
  }, [reports, now]);

  const trendOptions = {
    chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold" },
    plotOptions: { bar: { borderRadius: 4, columnWidth: "52%" } },
    dataLabels: { enabled: false },
    grid: { borderColor: "#EEF2F7" },
    xaxis: { categories: monthLabels },
    colors: ["#2563EB"],
    stroke: { show: true, width: 2, colors: ["transparent"] },
    tooltip: { theme: "light" },
  };

  const categoryRows = useMemo(() => {
    const groups = new Map<string, number>();
    reports.forEach((report) => {
      const label = readable(report.category, "Other");
      groups.set(label, (groups.get(label) || 0) + 1);
    });
    const rows = topGroups(groups);
    return rows;
  }, [reports]);

  const departmentRows = useMemo(() => {
    const groups = new Map<string, number>();
    reports.forEach((report) => {
      const label = reportDepartment(report);
      groups.set(label, (groups.get(label) || 0) + 1);
    });
    return topGroups(groups);
  }, [reports]);

  const formatRows = useMemo(() => {
    const groups = new Map<string, number>();
    reports.forEach((report) => {
      const label = String(report.format || "").toUpperCase() || "Other";
      groups.set(label, (groups.get(label) || 0) + 1);
    });
    return topGroups(groups, 2);
  }, [reports]);

  const categoryColorFor = (label: string, index: number) =>
    CATEGORY_COLORS[label.toLowerCase()] ||
    ["#1E3D73", "#2563EB", "#60A5FA", "#10B981", "#F59E0B", "#94A3B8"][
      index % 6
    ];

  const recentReports = useMemo(
    () =>
      [...reports]
        .sort(
          (left, right) =>
            new Date(right.generatedAt || right.createdAt || 0).getTime() -
            new Date(left.generatedAt || left.createdAt || 0).getTime(),
        )
        .slice(0, 10),
    [reports],
  );

  const metricCards: MetricCard[] = [
    { label: "Total reports", value: stats.total, note: "Reports visible within your role scope", badge: "All", progress: 100, icon: Layers, tone: "blue" },
    { label: "This month", value: stats.thisMonth, note: "Reports generated in the current month", badge: "Month", progress: shareOf(stats.thisMonth, stats.total), icon: CalendarDays, tone: "emerald" },
    { label: "Previous month", value: stats.prevMonth, note: "Reports generated last month", badge: "Month", progress: shareOf(stats.prevMonth, stats.total), icon: CalendarRange, tone: "violet" },
    { label: "PDF reports", value: stats.pdf, note: "Reports stored in PDF format", badge: "PDF", progress: shareOf(stats.pdf, stats.total), icon: FileText, tone: "rose" },
    { label: "Excel reports", value: stats.excel, note: "Reports stored in Excel format", badge: "Excel", progress: shareOf(stats.excel, stats.total), icon: FileSpreadsheet, tone: "cyan" },
    { label: "Downloads", value: stats.downloads, note: "Total downloads across all reports", badge: "Usage", progress: 100, icon: FileDown, tone: "amber" },
    { label: "Categories", value: stats.categories, note: "Report categories in the archive", badge: "Mix", progress: shareOf(stats.categories, 6), icon: FolderTree, tone: "slate" },
    { label: "Departments", value: stats.departments, note: "Departments represented in the archive", badge: "Scope", progress: 100, icon: Users, tone: "blue" },
  ];

  const modules = [
    {
      title: "Manage Reports",
      description: "Browse, preview, and download department reports as PDF or Excel",
      icon: <LayoutList size={19} />,
      route: "/extra-common-modules/reports/manage",
      color: "#2563EB",
      state: { fromSection: "reports-dashboard", moduleTitle: "Manage Reports" },
    },
  ];

  return (
    <PageShell>
      <HeroBanner
        tourId="reports-dashboard-banner"
        image={reportsBannerImage}
        titlePrimary="Reports"
        titleAccent="Dashboard"
        description="Report archive, generation activity, categories, formats, and download usage within your role and department scope."
        tags={["Archive", "Categories", "Formats", "Downloads"]}
        rightSlot={<UnitScopeSelector tourId="reports-dashboard-unit-scope" value={unitScope} onChange={setUnitScope} variant="banner" />}
      />

      {loadError && !isLoading ? (
        <div data-tour="reports-dashboard-load-error" className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] text-amber-800">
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
          <MetricCardGrid tourId="reports-dashboard-stats" columns={4} cards={metricCards} />
        </div>
      )}

      <ModuleGridSection
        tourId="reports-dashboard-modules"
        title="Manage reports"
        description="Open the report archive curated for your role and department scope."
        items={modules}
      />

      {!isLoading ? (
        <>
          <SectionCard
            tourId="reports-dashboard-trend"
            title="Report generation trend"
            subtitle="Reports generated each month across the last six months."
          >
            {stats.total ? (
              <GroupedBarGraph
                options={trendOptions}
                series={[{ name: "Reports generated", data: generationTrend }]}
              />
            ) : (
              <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                No report generation recorded yet.
              </div>
            )}
          </SectionCard>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <SectionCard
              tourId="reports-dashboard-categories"
              title="Report categories"
              subtitle="Archive mix across attendance, employee, financial, task, and ticket reports."
            >
              {categoryRows.length ? (
                <DonutChart
                  centerLabel="Reports"
                  labels={categoryRows.map(([label]) => label)}
                  series={categoryRows.map(([, value]) => value)}
                  colors={categoryRows.map(([label], index) =>
                    categoryColorFor(label, index),
                  )}
                  tooltipValue={categoryRows.map(
                    ([, value]) => `${value} reports`,
                  )}
                  wrapLabels
                />
              ) : (
                <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                  No report category data yet.
                </div>
              )}
            </SectionCard>

            <SectionCard
              tourId="reports-dashboard-departments"
              title="Department-wise reports"
              subtitle="Reports distributed across departments in your scope."
            >
              {departmentRows.length ? (
                <DonutChart
                  centerLabel="Reports"
                  labels={departmentRows.map(([label]) => label)}
                  series={departmentRows.map(([, value]) => value)}
                  colors={["#1E3D73", "#2563EB", "#60A5FA", "#10B981", "#F59E0B", "#94A3B8"]}
                  tooltipValue={departmentRows.map(
                    ([, value]) => `${value} reports`,
                  )}
                  wrapLabels
                />
              ) : (
                <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                  No department distribution data yet.
                </div>
              )}
            </SectionCard>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <SectionCard
              tourId="reports-dashboard-formats"
              title="Export formats"
              subtitle="Archive split between PDF and Excel exports."
            >
              {formatRows.length ? (
                <DonutChart
                  centerLabel="Reports"
                  labels={formatRows.map(([label]) => label)}
                  series={formatRows.map(([, value]) => value)}
                  colors={["#EF4444", "#10B981", "#94A3B8"]}
                  tooltipValue={formatRows.map(
                    ([, value]) => `${value} reports`,
                  )}
                  wrapLabels
                />
              ) : (
                <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                  No format data yet.
                </div>
              )}
            </SectionCard>

            <SectionCard
              tourId="reports-dashboard-downloads"
              title="Download usage"
              subtitle="Reports ranked by how often they have been downloaded."
              bodyClassName="max-h-[390px] overflow-y-auto p-0 max-lg:max-h-none"
            >
              <table className="phone-cards w-full table-fixed border-collapse text-left">
                <thead className="sticky top-0 z-10 bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                  <tr>
                    <th className="w-[42%] px-5 py-3 font-pmedium">Report</th>
                    <th className="w-[28%] px-3 py-3 font-pmedium">Department</th>
                    <th className="w-[30%] px-3 py-3 text-center font-pmedium">Downloads</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(() => {
                    const downloaded = [...reports]
                      .sort(
                        (left, right) =>
                          (Number(right.downloadCount) || 0) -
                          (Number(left.downloadCount) || 0),
                      )
                      .slice(0, 8);
                    return downloaded.length ? (
                      downloaded.map((report, index) => (
                        <tr
                          key={report.recordId || `download-${index}`}
                          className="bg-white text-[11px] text-slate-600"
                        >
                          <td data-label="Report"
                            className="truncate px-5 py-3 font-pmedium text-slate-900"
                            title={report.title || "Untitled report"}
                          >
                            {report.title || "Untitled report"}
                          </td>
                          <td data-label="Department"
                            className="truncate px-3 py-3"
                            title={reportDepartment(report)}
                          >
                            {reportDepartment(report)}
                          </td>
                          <td data-label="Downloads" className="px-3 py-3 text-center font-pmedium text-slate-800">
                            {Number(report.downloadCount) || 0}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          colSpan={3}
                          className="px-5 py-12 text-center text-[11px] text-slate-500"
                        >
                          No download activity recorded yet.
                        </td>
                      </tr>
                    );
                  })()}
                </tbody>
              </table>
            </SectionCard>
          </div>

          <SectionCard
            tourId="reports-dashboard-recent"
            title="Recent reports"
            subtitle="Latest reports generated within your current role scope."
            bodyClassName="max-h-[390px] overflow-y-auto p-0 max-lg:max-h-none"
          >
            <table className="phone-cards w-full table-fixed border-collapse text-left">
              <thead className="sticky top-0 z-10 bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                <tr>
                  <th className="w-[22%] px-5 py-3 font-pmedium">Report title</th>
                  <th className="w-[10%] px-3 py-3 font-pmedium">Report ID</th>
                  <th className="w-[12%] px-3 py-3 font-pmedium">Department</th>
                  {isAllUnits ? <th className="w-[12%] px-3 py-3 font-pmedium">Unit</th> : null}
                  <th className="w-[11%] px-3 py-3 font-pmedium">Category</th>
                  <th className="w-[10%] px-3 py-3 font-pmedium">Window</th>
                  <th className="w-[13%] px-3 py-3 font-pmedium">Generated by</th>
                  <th className="w-[9%] px-3 py-3 text-center font-pmedium">Format</th>
                  <th className="w-[13%] px-3 py-3 font-pmedium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentReports.length ? (
                  recentReports.map((report, index) => (
                    <tr
                      key={report.recordId || report.id || `report-${index}`}
                      className="bg-white text-[11px] text-slate-600"
                    >
                      <td data-label="Report title"
                        className="truncate px-5 py-3 font-pmedium text-slate-900"
                        title={report.title || "Untitled report"}
                      >
                        {report.title || "Untitled report"}
                      </td>
                      <td data-label="Report ID"
                        className="truncate px-3 py-3 text-[#2563EB]"
                        title={String(report.reportCode || report.recordId || "Not set")}
                      >
                        {report.reportCode || report.recordId || "Not set"}
                      </td>
                      <td data-label="Department"
                        className="truncate px-3 py-3"
                        title={reportDepartment(report)}
                      >
                        {reportDepartment(report)}
                      </td>
                      {isAllUnits ? (
                        <td data-label="Unit"
                          className="truncate px-3 py-3"
                          title={report.unitName || "Not recorded"}
                        >
                          {report.unitName || "Not recorded"}
                        </td>
                      ) : null}
                      <td data-label="Category"
                        className="truncate px-3 py-3"
                        title={readable(report.category, "Other")}
                      >
                        {readable(report.category, "Other")}
                      </td>
                      <td data-label="Window"
                        className="truncate px-3 py-3"
                        title={readable(report.dataWindow, "Monthly")}
                      >
                        {readable(report.dataWindow, "Monthly")}
                      </td>
                      <td data-label="Generated by"
                        className="truncate px-3 py-3"
                        title={String(report.generatedBy || "Not recorded")}
                      >
                        {report.generatedBy || "Not recorded"}
                      </td>
                      <td data-label="Format" className="px-3 py-3 text-center">
                        <span
                          className={`inline-block rounded-md border px-2 py-0.5 text-[9px] font-pmedium uppercase tracking-wider ${formatBadgeClass(
                            report.format,
                          )}`}
                        >
                          {String(report.format || "PDF").toUpperCase()}
                        </span>
                      </td>
                      <td data-label="Status" className="px-3 py-3">
                        <span className={statusPillClass(report.status || "Completed")}>
                          {readable(report.status, "Completed")}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={isAllUnits ? 9 : 8}
                      className="px-5 py-12 text-center text-[11px] text-slate-500"
                    >
                      No reports are available yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </SectionCard>
        </>
      ) : null}
    </PageShell>
  );
}
