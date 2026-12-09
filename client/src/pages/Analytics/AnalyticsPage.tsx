import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  Building2,
  ChevronDown,
  ChevronUp,
  Clock10,
  Database,
  Layers3,
  ListTodo,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import analyticsBannerImage from "../../assets/finance-dashboard-banner.webp";
import PageFrame from "../../components/Pages/PageFrame";
import WidgetSection from "../../components/WidgetSection";
import DonutChart from "@/pages/Dashboard/FrontendDashboard/dashboard/InsightDonutChart";
import GroupedBarGraph from "../../components/graphs/GroupedBarGraph";
import LineGraph from "../../components/graphs/LineGraph";
import useDashboardAccess from "../../hooks/useDashboardAccess";
import { getAnalyticsOverview } from "../../services/analytics";
import type { AnalyticsBreakdownSegment, AnalyticsModuleEntry } from "../../services/analytics";

const formatNumber = (value: number | null | undefined) =>
  value === null || value === undefined ? "--" : Number(value).toLocaleString("en-IN");

const planChipClass = (availability?: string) => {
  switch (availability) {
    case "All Plans":
      return "bg-green-50 text-green-700";
    case "Professional +":
      return "bg-blue-50 text-blue-700";
    case "Custom":
      return "bg-amber-50 text-amber-700";
    default:
      return "bg-slate-50 text-slate-500";
  }
};

const SkeletonBlock = ({ className = "" }: { className?: string }) => (
  <div className={`animate-pulse rounded-xl bg-slate-100 ${className}`} />
);

// Full-page skeleton shown while the analytics payload loads.
const AnalyticsSkeleton = () => (
  <>
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">
      {[0, 1, 2, 3].map((index) => (
        <SkeletonBlock key={index} className="h-24 border border-slate-100 bg-white" />
      ))}
    </div>
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <SkeletonBlock className="h-80 border border-slate-100 bg-white" />
      <SkeletonBlock className="h-80 border border-slate-100 bg-white" />
    </div>
    <div className="mb-4 space-y-4">
      <SkeletonBlock className="h-64 border border-slate-100 bg-white" />
      <SkeletonBlock className="h-64 border border-slate-100 bg-white" />
    </div>
  </>
);

// Mounts heavy chart sections only once they approach the viewport so the
// top of the page paints fast and the rest streams in while scrolling.
const LazyMount = ({
  children,
  minHeight = 320,
}: {
  children: ReactNode;
  minHeight?: number;
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "600px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref}>
      {visible ? (
        children
      ) : (
        <div style={{ minHeight }}>
          <SkeletonBlock className="h-full min-h-[240px] w-full border border-slate-100 bg-white" />
        </div>
      )}
    </div>
  );
};

const MODULE_DESCRIPTIONS: Record<string, string> = {
  tickets: "Internal support queue — volume, resolution speed and priority mix.",
  "customer-support": "Customer-facing helpdesk tickets and resolution pipeline health.",
  "meeting-room-system": "Room bookings across internal, external and tenant guests.",
  calendar: "Holidays and leave requests driving the workspace calendar.",
  assets: "Physical asset inventory, category mix and repair lifecycle.",
  "team-management": "Team roster and sidebar access, plus department SOPs and policies.",
  "website-builder": "Published websites plus every edit/push logged by the builder.",
  "website-leads": "Leads captured from the public website pipeline.",
  "website-review": "Guest reviews with rating spread and moderation queue.",
  "organization-management": "Workspace membership growth and department structure.",
  "access-grants": "Roles shaping who can access what inside the unit.",
  "visitors-management": "Visitor passes by type with live check-in status.",
  "leads-management": "Sales CRM lead pipeline and conversion rate.",
  "tenant-companies-sales": "Tenant companies managed by the sales desk.",
  "resource-pricing": "Bookable resources and their availability state.",
  "exit-management": "Resignation requests moving through the exit pipeline.",
  tasks: "Task board throughput across departments and priorities.",
  attendance: "Attendance entries and their review approvals.",
  "leave-requests": "Leave requests with duration patterns.",
  inventory: "Inventory items split into consumables and returnables.",
  "finance-management": "Finance transactions, expenses and vendor records.",
  reports: "Generated reports by category and outcome.",
  "hr-documents": "SOP and policy documents by scope.",
  recruitment: "Job openings and the candidate pipeline.",
  "payroll-management": "Payroll cycles and payslip processing stages.",
  "house-keeping": "Housekeeping task flow and staff attendance.",
  "finance-budget": "Department budget plans and approval flow.",
  "billing-payments": "Tenant credit requests and invoice outcomes.",
  accounting: "Accounting transactions, expenses and vendors.",
  "maintenance-repair-logs": "Repair logs and preventive maintenance schedules.",
  "amc-maintenance-scheduler": "AMC service schedule adherence and overdue work.",
  "employee-management": "Company Management — employees, departments and the onboarding pipeline.",
  "wono-nomad": "Nomad Listings — listings published on the Nomads network by type and activation state.",
  "workspace-settings": "Unit Settings — your unit's profile, preferences and branding setup progress.",
  "workspace-management": "Unit Management — linked memberships and member transfer activity across units.",
};

const BREAKDOWN_TITLES: Record<string, [string, string]> = {
  tickets: ["By Status", "By Priority"],
  "customer-support": ["By Status", "Resolution"],
  "meeting-room-system": ["By Booking Type", "By Status"],
  calendar: ["Leave Status", "Leave Duration"],
  assets: ["By Category", "By Status"],
  "team-management": ["Member Status", "SOPs & Policies"],
  "website-builder": ["Publish State", "Coverage"],
  "website-leads": ["Pipeline", "Conversion"],
  "website-review": ["Rating Spread", "Moderation"],
  "organization-management": ["Membership", "Engagement"],
  "access-grants": ["Role Mix", "Freshness"],
  "visitors-management": ["Visitor Types", "Pass Status"],
  "leads-management": ["Pipeline", "Conversion"],
  "tenant-companies-sales": ["Company Status", "Growth"],
  "resource-pricing": ["Resource Status", "Utilisation"],
  "exit-management": ["Exit Pipeline", "Outcomes"],
  tasks: ["By Status", "By Priority"],
  attendance: ["Review Status", "Trend"],
  "leave-requests": ["Request Status", "Duration"],
  inventory: ["Item Status", "Tracking Type"],
  "finance-management": ["Record Types", "Transaction Status"],
  reports: ["By Category", "By Outcome"],
  "hr-documents": ["By Type", "By Scope"],
  recruitment: ["Volume Split", "Candidate Stages"],
  "payroll-management": ["Cycle Status", "Volume"],
  "house-keeping": ["Task Status", "Staff Attendance"],
  "finance-budget": ["Approval Status", "Requests"],
  "billing-payments": ["Invoice Status", "Flow"],
  accounting: ["Record Types", "Movement"],
  "maintenance-repair-logs": ["Repair Status", "Service Schedule"],
  "amc-maintenance-scheduler": ["Schedule Status", "Adherence"],
  "employee-management": ["Employee Status", "Onboarding"],
  "wono-nomad": ["Listing Status", "By Product Type"],
  "workspace-settings": ["Setup Progress", "Profile Fields"],
  "workspace-management": ["Transfer Flow", "Members"],
};

// Matches the StatTile pattern every other dashboard (Customer Support,
// Nomad Listings, Website Builder, Access Grants, All Leads) uses — icon
// chip, big number, and a plain-language sub-caption instead of a bare label.
function StatTile({
  icon,
  label,
  value,
  sub,
  status = "default",
}: {
  icon: ReactNode;
  label: string;
  value: number | string;
  sub?: string;
  status?: "default" | "success" | "attention";
}) {
  const statuses = {
    default: "border-l-blue-600 bg-blue-50 text-blue-700",
    success: "border-l-emerald-500 bg-emerald-50 text-emerald-700",
    attention: "border-l-amber-500 bg-amber-50 text-amber-700",
  };
  const hoverBorders = {
    default: "hover:border-blue-200 hover:border-l-blue-600",
    success: "hover:border-emerald-200 hover:border-l-emerald-500",
    attention: "hover:border-amber-200 hover:border-l-amber-500",
  };

  return (
    <div className={`flex min-h-[112px] items-center gap-4 rounded-xl border border-slate-200 border-l-4 border-l-transparent bg-white px-5 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:shadow-md ${hoverBorders[status]}`}>
      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border-l-2 ${statuses[status]}`}>
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-pmedium uppercase tracking-[0.08em] text-slate-500">{label}</p>
        <p className="mt-1 text-[22px] font-pmedium leading-none text-slate-900">{value}</p>
        {sub ? <p className="mt-2 truncate text-[10px] text-slate-500">{sub}</p> : null}
      </div>
    </div>
  );
}

const ANALYTICS_ID_ALIASES: Record<string, string[]> = {
  "visitor-management": ["visitors-management"],
  "visitors-management": ["visitor-management"],
  "tenant-companies-admin": ["tenant-companies-sales"],
  "tech-website-builder": ["website-builder"],
};

const ROUTE_FALLBACKS: Record<string, string> = {
  attendance: "/common-modules/attendance",
  tasks: "/common-modules/tasks",
  "leave-requests": "/calendar",
  inventory: "/extra-common-modules/inventory",
  "finance-management": "/extra-common-modules/finance-management",
  reports: "/dashboard/reports",
  "employee-management": "/hr/employee-management",
  "hr-documents": "/department-accesses/hr-department/documents",
  recruitment: "/department-accesses/hr-department/recruitment",
  "leave-request-processing": "/department-accesses/hr-department/leave-request-processing",
  "attendance-review": "/department-accesses/hr-department/attendance-review",
  "payroll-management": "/department-accesses/hr-department/payroll-management",
  "exit-management": "/department-accesses/hr-department/resignation-management",
  "tenant-companies-admin": "/department-accesses/administration-department/tenant-companies",
  bookings: "/department-accesses/administration-department/bookings",
  "resource-management": "/department-accesses/administration-department/resource-management",
  "house-keeping": "/administration/housekeeping",
  "finance-budget": "/finance/budget",
  "billing-payments": "/department-accesses/finance-department/billing-payments",
  accounting: "/department-accesses/finance-department/accounting",
  "maintenance-repair-logs": "/department-accesses/maintenance-department/repair-logs",
  "amc-maintenance-scheduler": "/department-accesses/maintenance-department/amc-scheduler",
  "it-repair-logs": "/department-accesses/it-department/repair-logs",
};

const resolveAnalyticsEntry = (
  id: string,
  analyticsById: Map<string, AnalyticsModuleEntry>,
) => {
  const candidates = [id, ...(ANALYTICS_ID_ALIASES[id] || [])];
  return candidates.map((candidate) => analyticsById.get(candidate)).find(Boolean) || null;
};

const MAX_DONUT_SEGMENTS = 5;

// Caps a breakdown to the top N segments + an "Others" bucket, same rule the
// old BreakdownDonut applied, before handing off to the shared DonutChart.
const capSegments = (segments: AnalyticsBreakdownSegment[]) => {
  const sorted = [...segments].sort((a, b) => b.value - a.value);
  const top = sorted.slice(0, MAX_DONUT_SEGMENTS);
  const restValue = sorted.slice(MAX_DONUT_SEGMENTS).reduce((sum, segment) => sum + segment.value, 0);
  return restValue > 0 ? [...top, { label: "Others", value: restValue }] : top;
};

// Same rotation used by the other module dashboards' donuts (Nomad
// Listings, Website Builder, Visitor Management, All Leads).
const DONUT_PALETTE = ["#2563EB", "#7C3AED", "#F59E0B", "#10B981", "#EF4444", "#64748B"];

// Thin card chrome around each ApexCharts instance — same title/subtitle
// header the module dashboards use, so a chart never renders "naked".
function ChartCard({ title, subtitle, children, dataTour }: { title: string; subtitle?: string; children: ReactNode; dataTour?: string }) {
  return (
    <div data-tour={dataTour} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="border-b border-slate-100 px-4 py-3">
        <h3 className="text-[11px] font-pmedium uppercase tracking-[0.08em] text-[#1E3D73]">{title}</h3>
        {subtitle ? <p className="mt-0.5 text-[10px] text-slate-500">{subtitle}</p> : null}
      </div>
      <div className="p-3">{children}</div>
    </div>
  );
}

const barChartOptions = (categories: string[], colors: string[] = ["#2563EB"]) => ({
  chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold" },
  plotOptions: { bar: { borderRadius: 4, columnWidth: "50%" } },
  dataLabels: { enabled: false },
  grid: { borderColor: "#EEF2F7" },
  xaxis: { categories, labels: { style: { fontSize: "10px" } } },
  colors,
  stroke: { show: true, width: 2, colors: ["transparent"] },
  tooltip: { theme: "light" },
});

const horizontalBarChartOptions = (categories: string[]) => ({
  chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold" },
  plotOptions: { bar: { horizontal: true, borderRadius: 4, barHeight: "55%" } },
  dataLabels: { enabled: true, style: { fontSize: "10px" } },
  grid: { borderColor: "#EEF2F7" },
  xaxis: { categories, labels: { style: { fontSize: "10px" } } },
  colors: ["#2563EB"],
  tooltip: { theme: "light", y: { formatter: (value: number) => `${value}/100` } },
});

const horizontalCountBarChartOptions = (categories: string[], colors: string[] = ["#EF4444"]) => ({
  chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold" },
  plotOptions: { bar: { horizontal: true, borderRadius: 4, barHeight: "55%" } },
  dataLabels: { enabled: true, style: { fontSize: "10px" } },
  grid: { borderColor: "#EEF2F7" },
  xaxis: { categories, labels: { style: { fontSize: "10px" } } },
  colors,
  tooltip: { theme: "light" },
});

const horizontalGroupedBarChartOptions = (categories: string[]) => ({
  chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold" },
  plotOptions: { bar: { horizontal: true, borderRadius: 4, barHeight: "65%" } },
  dataLabels: { enabled: false },
  grid: { borderColor: "#EEF2F7" },
  xaxis: { categories, labels: { style: { fontSize: "10px" } } },
  colors: ["#94A3B8", "#2563EB"],
  legend: { position: "top", fontSize: "11px" },
  tooltip: { theme: "light" },
});

const lineChartOptions = (categories: string[]) => ({
  chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold" },
  dataLabels: { enabled: false },
  stroke: { curve: "smooth", width: 2.5 },
  grid: { borderColor: "#EEF2F7" },
  xaxis: { categories, labels: { style: { fontSize: "9px" } }, tickAmount: 8 },
  colors: ["#2563EB"],
  fill: { type: "gradient", gradient: { shadeIntensity: 1, opacityFrom: 0.35, opacityTo: 0, stops: [0, 90, 100] } },
  tooltip: { theme: "light" },
});

const DeepDiveCard = ({ entry }: { entry: AnalyticsModuleEntry }) => {
  const navigate = useNavigate();
  const stats = entry.stats;
  const kpis = Array.isArray(stats?.kpis) ? stats.kpis : [];
  const breakdown = Array.isArray(stats?.breakdown) ? stats.breakdown : [];
  const secondary = Array.isArray(stats?.secondaryBreakdown) ? stats.secondaryBreakdown : [];
  const monthly = Array.isArray(stats?.monthly) ? stats.monthly : [];
  const deptSplit = Array.isArray(stats?.deptBreakdown) ? stats.deptBreakdown : [];
  const insights = stats?.insights;
  const hasMonthly = monthly.some((point) => (point?.count ?? 0) > 0);
  const titles = BREAKDOWN_TITLES[entry.id] ?? ["Distribution", "Breakdown"];
  const description = MODULE_DESCRIPTIONS[entry.id];
  const completionValue =
    stats?.completionRate === null || stats?.completionRate === undefined
      ? `${entry.activityScore}/100`
      : `${stats.completionRate}%`;
  const moduleSummaryCards = [
    { label: "Total Records", value: formatNumber(stats?.totalRecords), icon: Database, color: "#2563EB", borderClass: "border-l-blue-500" },
    { label: "Last 30 Days", value: formatNumber(stats?.activeLast30Days), icon: Activity, color: "#80bf01", borderClass: "border-l-[#80bf01]" },
    { label: "Open Items", value: formatNumber(stats?.openItems), icon: ListTodo, color: "#f59e0b", borderClass: "border-l-amber-500" },
    { label: stats?.completionRate === null || stats?.completionRate === undefined ? "Activity Score" : "Completion", value: completionValue, icon: BarChart3, color: "#7c3aed", borderClass: "border-l-violet-500" },
  ];
  const hasPeakDay = (insights?.byDay ?? []).some((point) => point.count > 0);
  const hasPeakHour = (insights?.byHour ?? []).some((point) => point.count > 0);
  // Plain-language answer to "when is this module actually used" — pairs
  // with the Peak Days / Peak Hours charts below instead of making someone
  // read 7 bars or 24 points to find the answer themselves.
  const usageHeadline =
    hasPeakDay || hasPeakHour
      ? [
          hasPeakDay ? `Busiest day: ${insights!.peakDayLabel}` : null,
          hasPeakHour ? `Busiest time: ${insights!.peakHourLabel}` : null,
        ]
          .filter(Boolean)
          .join(" · ")
      : null;

  type Tile =
    | { key: string; title: string; type: "donut"; segments: AnalyticsBreakdownSegment[] }
    | { key: string; title: string; type: "bars"; categories: string[]; values: number[] }
    | { key: string; title: string; type: "line"; categories: string[]; values: number[] };

  const tiles: Tile[] = [];
  if (breakdown.length > 0) tiles.push({ key: "primary", title: titles[0] || "Distribution", type: "donut", segments: capSegments(breakdown) });
  if (secondary.length > 0) tiles.push({ key: "secondary", title: titles[1] || "Breakdown", type: "donut", segments: capSegments(secondary) });
  if (deptSplit.length > 0) tiles.push({ key: "dept", title: "Dept-wise", type: "donut", segments: capSegments(deptSplit) });
  if (hasMonthly)
    tiles.push({
      key: "monthly",
      title: "Monthly Trend",
      type: "bars",
      categories: monthly.map((point) => point.label),
      values: monthly.map((point) => point.count),
    });
  if (hasPeakDay)
    tiles.push({
      key: "peakDay",
      title: "Peak Days (last 90d)",
      type: "bars",
      categories: insights!.byDay.map((point) => point.label),
      values: insights!.byDay.map((point) => point.count),
    });
  if (hasPeakHour)
    tiles.push({
      key: "peakHour",
      title: "Peak Hours (last 90d)",
      type: "line",
      categories: insights!.byHour.map((point) => point.label),
      values: insights!.byHour.map((point) => point.count),
    });

  return (
    <div className="bg-white/80 backdrop-blur-md rounded-2xl border border-slate-100 shadow-sm overflow-hidden flex flex-col">
      <div data-tour="analytics-module-detail" className="p-3 sm:p-4 lg:p-5 border-b border-slate-100/60 bg-slate-50/50 flex items-start justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <span className="text-mobileTitle lg:text-widgetTitle text-primary font-pmedium block truncate">
            {entry.label}
          </span>
          {description ? (
            <p className="text-small font-pmedium text-slate-400 mt-1 normal-case max-w-2xl">{description}</p>
          ) : null}
          <div className="flex items-center gap-1.5 mt-2 flex-wrap">
            {entry.sectionLabel ? (
              <span className="rounded-full bg-slate-50 px-2.5 py-1 text-[9px] font-pmedium uppercase tracking-widest text-slate-500">
                {entry.sectionLabel}
              </span>
            ) : null}
            {entry.enabled === false ? (
              <span className="rounded-full bg-rose-50 px-2.5 py-1 text-[9px] font-pmedium uppercase tracking-widest text-rose-600">
                Not Enabled
              </span>
            ) : null}
            {entry.planAvailability ? (
              <span className={`rounded-full px-2.5 py-1 text-[9px] font-pmedium uppercase tracking-widest ${planChipClass(entry.planAvailability)}`}>
                {entry.planAvailability}
              </span>
            ) : null}
          </div>
        </div>
        {entry.route ? (
          <button
            type="button"
            onClick={() => navigate(entry.route)}
            data-tour="analytics-open-page"
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2563EB] text-white text-[10px] font-pmedium uppercase tracking-widest shadow-sm shadow-blue-200 transition-all hover:opacity-90 shrink-0"
          >
            Open Page <ArrowUpRight size={13} />
          </button>
        ) : null}
      </div>

      <div data-tour="analytics-module-tiles" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-3 pb-1">
        {moduleSummaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className={`bg-white p-5 rounded-[2rem] border border-slate-100 border-l-4 ${card.borderClass} shadow-sm flex justify-between items-center transition-all hover:shadow-md`}
            >
              <div className="min-w-0">
                <p className="text-[9px] font-pmedium uppercase tracking-widest mb-1" style={{ color: card.color }}>{card.label}</p>
                <p className="text-[14px] font-pmedium text-slate-900">{card.value}</p>
              </div>
              <div className="p-2 rounded-2xl shrink-0" style={{ backgroundColor: `${card.color}18` }}>
                <Icon size={16} style={{ color: card.color }} />
              </div>
            </div>
          );
        })}
      </div>

      {kpis.length > 0 || usageHeadline ? (
        <div className="px-5 pt-3 pb-1 flex flex-wrap gap-2">
          {kpis.map((kpi) => (
            <div key={kpi.label} className="rounded-full bg-slate-50 border border-slate-100 px-3 py-1.5 flex items-baseline gap-1.5">
              <span className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">{kpi.label}</span>
              <span className="text-[11px] font-pmedium text-slate-900">
                {typeof kpi.value === "number" ? formatNumber(kpi.value) : kpi.value}
                {kpi.suffix || ""}
              </span>
            </div>
          ))}
          {usageHeadline ? (
            <div className="rounded-full bg-blue-50 border border-blue-100 px-3 py-1.5 flex items-center gap-1.5">
              <Clock10 size={11} className="text-[#2563EB]" />
              <span className="text-[11px] font-pmedium text-[#1E3D73]">{usageHeadline}</span>
            </div>
          ) : null}
        </div>
      ) : null}

      {tiles.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 p-3 lg:grid-cols-2">
          {tiles.map((tile) => {
            const key = `${entry.id}-${tile.key}`;
            if (tile.type === "donut") {
              return (
                <ChartCard key={key} title={tile.title}>
                  <DonutChart
                    centerLabel={tile.title}
                    labels={tile.segments.map((segment) => segment.label)}
                    series={tile.segments.map((segment) => segment.value)}
                    colors={DONUT_PALETTE.slice(0, tile.segments.length)}
                    tooltipValue={tile.segments.map((segment) => `${segment.value}`)}
                    wrapLabels
                  />
                </ChartCard>
              );
            }
            if (tile.type === "line") {
              return (
                <div key={key} className="lg:col-span-2">
                  <ChartCard title={tile.title}>
                    <LineGraph
                      options={lineChartOptions(tile.categories)}
                      data={[{ name: tile.title, data: tile.values }]}
                    />
                  </ChartCard>
                </div>
              );
            }
            return (
              <ChartCard key={key} title={tile.title}>
                <GroupedBarGraph
                  options={barChartOptions(tile.categories)}
                  series={[{ name: tile.title, data: tile.values }]}
                />
              </ChartCard>
            );
          })}
        </div>
      ) : (
        <div className="h-40 flex items-center justify-center text-gray-400 text-content">No activity recorded yet</div>
      )}
    </div>
  );
};

const AnalyticsPage = () => {
  const navigate = useNavigate();
  const [unitId, setUnitId] = useState("");
  const access = useDashboardAccess();
  const { roleBand, plan, isLoading: isAccessLoading, enabledModuleIds, moduleMap } = access;

  const isAllowed = roleBand === "owner" || roleBand === "super_admin";

  const { data, isLoading, isRefetching, refetch, error } = useQuery({
    queryKey: ["analytics-overview", unitId],
    queryFn: () => getAnalyticsOverview(unitId || undefined),
    enabled: isAllowed,
    staleTime: 2 * 60 * 1000,
  });

  const modules = useMemo(() => (Array.isArray(data?.modules) ? data.modules : []), [data]);
  const trend = useMemo(() => (Array.isArray(data?.trend) ? data.trend : []), [data]);
  const moduleGroups = useMemo(() => {
    const analyticsById = new Map(modules.map((entry) => [entry.id, entry]));
    const sections = Array.isArray(moduleMap?.sections) ? moduleMap.sections : [];
    const enabledIds = enabledModuleIds instanceof Set ? enabledModuleIds : new Set<string>();
    const sectionOrder = ["common-modules", "extra-common-modules", "key-apps", "founder-core-modules", "department-accesses"];
    const sectionById = new Map(sections.map((section: any) => [String(section?.sectionId || ""), section]));

    const makeEntry = (raw: any, sectionLabel: string): AnalyticsModuleEntry | null => {
      const id = String(raw?.id || "").trim();
      if (!id || !enabledIds.has(id)) return null;
      const existing = resolveAnalyticsEntry(id, analyticsById);
      if (existing) {
        return {
          ...existing,
          label: String(raw?.label || existing.label || id),
          route: raw?.route || existing.route || ROUTE_FALLBACKS[id] || "",
          sectionLabel,
        };
      }
      return {
        id,
        label: String(raw?.label || id),
        sectionLabel,
        route: raw?.route || ROUTE_FALLBACKS[id] || "",
        trackable: false,
        enabled: true,
        activityScore: 0,
        stats: null,
      };
    };

    const buildFlatGroup = (sectionId: string, title: string, excludeIds: Set<string>) => {
      const section: any = sectionById.get(sectionId);
      const entries = (Array.isArray(section?.items) ? section.items : [])
        .filter((item: any) => !excludeIds.has(String(item?.id || "")))
        .map((item: any) => makeEntry(item, title))
        .filter(Boolean) as AnalyticsModuleEntry[];
      return entries.length ? { key: sectionId, title, modules: entries } : null;
    };

    const groups = [
      buildFlatGroup("common-modules", "Common Modules", new Set(["dashboard", "calendar"])),
      buildFlatGroup("extra-common-modules", "Extra Common Modules", new Set()),
      buildFlatGroup("key-apps", "Key Apps", new Set()),
      // Basic doesn't get Unit Management (see workspaceModuleCatalog.ts
      // BASIC_DEFAULT_IDS) — exclude it here too in case a given workspace's
      // own enabledModuleIds still carries it from before/around a plan change.
      buildFlatGroup(
        "founder-core-modules",
        "Core Modules",
        String(plan || "").trim().toLowerCase() === "basic"
          ? new Set(["analytics", "workspace-management"])
          : new Set(["analytics"]),
      ),
    ].filter(Boolean) as { key: string; title: string; modules: AnalyticsModuleEntry[] }[];

    const departmentSection: any = sectionById.get("department-accesses");
    (Array.isArray(departmentSection?.items) ? departmentSection.items : []).forEach((department: any) => {
      const tabs = Array.isArray(department?.tabs) ? department.tabs : [];
      const entries = tabs
        .map((tab: any) => makeEntry(tab, String(department?.label || "Department")))
        .filter(Boolean) as AnalyticsModuleEntry[];
      if (entries.length) {
        groups.push({
          key: String(department?.id || String(department?.label || "department").toLowerCase().replace(/[^a-z0-9]+/g, "-")),
          title: String(department?.label || "Department"),
          modules: entries,
        });
      }
    });

    return groups.sort((a, b) => {
      const aIndex = sectionOrder.indexOf(a.key);
      const bIndex = sectionOrder.indexOf(b.key);
      if (aIndex !== -1 || bIndex !== -1) {
        return (aIndex === -1 ? sectionOrder.length : aIndex) - (bIndex === -1 ? sectionOrder.length : bIndex);
      }
      return 0;
    });
  }, [enabledModuleIds, moduleMap?.sections, modules, plan]);
  const [expandedModuleSections, setExpandedModuleSections] = useState<Set<string>>(() => new Set());
  const [activeModuleTabs, setActiveModuleTabs] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!moduleGroups.length) return;
    setExpandedModuleSections((current) =>
      current.size ? current : new Set([moduleGroups[0].key]),
    );
    setActiveModuleTabs((current) => {
      let changed = false;
      const next = { ...current };
      moduleGroups.forEach((group) => {
        if (!next[group.key] && group.modules[0]) {
          next[group.key] = group.modules[0].id;
          changed = true;
        }
      });
      return changed ? next : current;
    });
  }, [moduleGroups]);

  const toggleModuleSection = (key: string) => {
    setExpandedModuleSections((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  // Every chart below should only ever describe what this workspace can
  // actually use on its current plan — `entry.enabled` is the backend's
  // authoritative "unlocked for this workspace" flag (plan defaults +
  // whatever was toggled on), so locked/other-plan modules never leak into
  // activity, backlog, or momentum rankings.
  const enabledModules = useMemo(
    () => modules.filter((entry) => entry.enabled !== false),
    [modules],
  );

  const activityBars = useMemo(() => {
    const sorted = [...enabledModules]
      .sort((a, b) => b.activityScore - a.activityScore)
      .slice(0, 10);
    return {
      categories: sorted.map((entry) => entry.label),
      values: sorted.map((entry) => entry.activityScore),
    };
  }, [enabledModules]);

  // How much of THIS workspace's own plan is actually in use — scoped to
  // modules this plan unlocks, never compared against other plans' modules.
  const planCoverage = useMemo(() => {
    const inUse = enabledModules.filter((entry) => (Number(entry.stats?.totalRecords) || 0) > 0).length;
    const notYetUsed = enabledModules.length - inUse;
    return [
      { label: "In use", value: inUse },
      { label: "Not used yet", value: notYetUsed },
    ].filter((entry) => entry.value > 0);
  }, [enabledModules]);

  // Quick links to enabled modules — each opens the module itself, not
  // Analytics, so this card is a shortcut shelf rather than another report.
  const quickLinkModules = useMemo(
    () =>
      enabledModules
        .filter((entry) => entry.route)
        .sort((a, b) => a.label.localeCompare(b.label)),
    [enabledModules],
  );

  // Tracked modules grouped by actual health, not just raw score — tells a
  // founder where to focus instead of just ranking "most used".
  const healthMix = useMemo(() => {
    let healthy = 0;
    let needsAttention = 0;
    let dormant = 0;
    enabledModules.forEach((entry) => {
      const records = Number(entry.stats?.totalRecords) || 0;
      if (records === 0) {
        dormant += 1;
        return;
      }
      if (entry.activityScore >= 70) healthy += 1;
      else needsAttention += 1;
    });
    return [
      { label: "Healthy", value: healthy },
      { label: "Needs Attention", value: needsAttention },
      { label: "Dormant (no records)", value: dormant },
    ].filter((entry) => entry.value > 0);
  }, [enabledModules]);

  // Backlog ranking — which modules are piling up open/pending work, a
  // different and more actionable lens than the activity-score leaderboard.
  const openItemsBars = useMemo(() => {
    const sorted = [...enabledModules]
      .filter((entry) => Number(entry.stats?.openItems) > 0)
      .sort((a, b) => (Number(b.stats?.openItems) || 0) - (Number(a.stats?.openItems) || 0))
      .slice(0, 8);
    return {
      categories: sorted.map((entry) => entry.label),
      values: sorted.map((entry) => Number(entry.stats?.openItems) || 0),
    };
  }, [enabledModules]);

  // Momentum — this month vs last month per module, using each module's own
  // monthly series, so growth/decline is visible module-by-module instead
  // of only as one combined workspace-wide trend line.
  const momentumBars = useMemo(() => {
    const withMomentum = enabledModules
      .map((entry) => {
        const monthly = Array.isArray(entry.stats?.monthly) ? entry.stats!.monthly : [];
        const thisMonth = monthly[monthly.length - 1]?.count ?? 0;
        const lastMonth = monthly[monthly.length - 2]?.count ?? 0;
        return { label: entry.label, thisMonth, lastMonth, total: thisMonth + lastMonth };
      })
      .filter((entry) => entry.total > 0)
      .sort((a, b) => b.total - a.total)
      .slice(0, 8);
    return {
      categories: withMomentum.map((entry) => entry.label),
      thisMonth: withMomentum.map((entry) => entry.thisMonth),
      lastMonth: withMomentum.map((entry) => entry.lastMonth),
    };
  }, [enabledModules]);

  const trendSummary = useMemo(() => {
    const counts = trend.map((point) => point.count ?? 0);
    const labels = trend.map((point) => point.label);
    const total = counts.reduce((sum, value) => sum + value, 0);
    const bestIndex = counts.length ? counts.indexOf(Math.max(...counts)) : -1;
    return {
      thisMonth: counts[counts.length - 1] ?? 0,
      lastMonth: counts[counts.length - 2] ?? 0,
      bestLabel: bestIndex >= 0 ? labels[bestIndex] : "--",
      bestValue: bestIndex >= 0 ? counts[bestIndex] : 0,
      avg: counts.length ? Math.round(total / counts.length) : 0,
    };
  }, [trend]);

  // Same ApexCharts options shape the module deep-dive cards below use, so
  // the overview section and the detail section render with one consistent
  // chart library instead of mixing two different renderers.
  const trendSeries = useMemo(
    () => [{ name: "New records", data: trend.map((point) => point.count ?? 0) }],
    [trend],
  );
  const trendChartOptions = useMemo(() => lineChartOptions(trend.map((point) => point.label)), [trend]);

  const activitySeries = useMemo(
    () => [{ name: "Activity score", data: activityBars.values }],
    [activityBars],
  );
  const activityChartOptions = useMemo(
    () => horizontalBarChartOptions(activityBars.categories),
    [activityBars],
  );

  if (!isAllowed && !isAccessLoading) {
    return (
      <PageFrame>
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
          <div className="p-3 rounded-full bg-rose-50">
            <ShieldAlert size={26} className="text-rose-600" />
          </div>
          <h2 className="text-subtitle font-pmedium text-primary uppercase">Restricted</h2>
          <p className="text-content font-pmedium text-slate-500">
            Only founders and super admins can view workspace analytics.
          </p>
        </div>
      </PageFrame>
    );
  }

  if (isAccessLoading || (isAllowed && isLoading)) {
    return (
      <PageFrame>
        <div className="mb-3">
          <SkeletonBlock className="h-9 w-56" />
          <SkeletonBlock className="h-4 w-96 mt-2" />
        </div>
        <AnalyticsSkeleton />
      </PageFrame>
    );
  }

  const requestFailed = Boolean(error);
  const units = Array.isArray(data?.units) ? data.units : [];
  // Unit switching (viewing another owned unit's analytics) is a
  // Professional/Custom perk, same as the department dropdown elsewhere —
  // Basic workspaces only ever have the one unit anyway.
  const canSwitchUnits = String(data?.plan || plan || "").trim().toLowerCase() !== "basic" && units.length > 1;

  return (
    <div className="min-h-full font-pmedium text-[12px] text-slate-900">
      <PageFrame>
        {/* 1. Banner — same hero treatment as the other module dashboards. */}
        <div data-tour="analytics-banner" className="relative mb-6 overflow-hidden rounded-xl border border-blue-100 bg-white shadow-[0_12px_30px_rgba(37,99,235,0.1)]">
          <div className="relative h-44 w-full sm:h-[12rem]">
            <img
              src={analyticsBannerImage}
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
            <div className="absolute inset-y-0 left-0 flex w-full flex-col justify-center gap-2.5 px-6 py-6 sm:w-[68%]">
              <h1 className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[22px] font-pbold uppercase leading-[0.95] tracking-tight sm:text-[28px]">
                <span className="text-primary">Analytics</span>
                <span className="text-accent">Dashboard</span>
              </h1>
              <p className="max-w-sm text-[11px] font-pmedium leading-5 text-slate-500">
                Performance across every module enabled for{" "}
                <span className="text-slate-700">{data?.workspaceName || "this workspace"}</span> on the{" "}
                <span className="capitalize text-slate-700">{data?.plan || plan || "current"}</span> plan.
              </p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {["Modules", "Activity", "Trends", "Usage Patterns"].map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-blue-100 bg-blue-50 px-2.5 py-1 text-[9px] font-pmedium uppercase tracking-[0.06em] text-blue-600"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
            {canSwitchUnits ? (
              <label data-tour="analytics-unit-switch" className="absolute right-6 top-5 z-10 flex items-center gap-2 rounded-lg border border-white/25 bg-white/15 px-3 py-2 backdrop-blur-sm cursor-pointer">
                <Building2 size={13} className="text-white/80 shrink-0" />
                <div className="flex flex-col">
                  <span className="text-[9px] font-pmedium uppercase tracking-[0.1em] text-white/75">Unit</span>
                  <select
                    value={unitId || data?.workspaceId || ""}
                    onChange={(event) => setUnitId(event.target.value)}
                    className="-ml-0.5 bg-transparent font-pmedium text-[12px] text-white focus:outline-none cursor-pointer max-w-[160px]"
                  >
                    {units.map((unit) => (
                      <option key={unit.id} value={unit.id} className="text-slate-900">
                        {unit.name}
                      </option>
                    ))}
                  </select>
                </div>
              </label>
            ) : null}
          </div>
        </div>

        {/* Controls — last-updated time, refresh. */}
        {/* <div className="mb-6 flex flex-wrap items-center justify-end gap-2">
          {data?.generatedAt ? (
            <span className="text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
              Updated {new Date(data.generatedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isRefetching}
            className="inline-flex items-center gap-1.5 bg-[#2563EB] text-white px-4 py-2.5 rounded-2xl font-pmedium text-[10px] shadow-sm hover:bg-primary/95 active:scale-95 transition-all whitespace-nowrap disabled:opacity-60"
          >
            <RefreshCw size={13} strokeWidth={3} className={isRefetching ? "animate-spin" : ""} />
            REFRESH
          </button>
        </div> */}

        {requestFailed ? (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] font-pmedium text-amber-800">
            <ShieldAlert size={16} />
            Unable to load analytics right now. Please try refreshing in a moment.
          </div>
        ) : null}

        {/* 2. Stat tiles */}
        <div data-tour="analytics-stats" className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          <StatTile
            icon={<Layers3 size={20} />}
            label="Modules tracked"
            value={data?.totals?.trackedModules ?? 0}
            sub="Modules with real operational data"
          />
          <StatTile
            icon={<Activity size={20} />}
            label="Avg activity score"
            value={`${data?.totals?.avgActivityScore ?? 0}/100`}
            sub="How actively your team uses enabled modules"
            status={(data?.totals?.avgActivityScore ?? 0) >= 40 ? "success" : "attention"}
          />
          <StatTile
            icon={<Database size={20} />}
            label="Total records"
            value={formatNumber(data?.totals?.totalRecords ?? 0)}
            sub="Every tracked record across all modules"
          />
          <StatTile
            icon={<ListTodo size={20} />}
            label="Open items"
            value={formatNumber(data?.totals?.openItems ?? 0)}
            sub="Still pending action somewhere in the workspace"
            status={(data?.totals?.openItems ?? 0) > 0 ? "attention" : "success"}
          />
          <StatTile
            icon={<Clock10 size={20} />}
            label="Active in last 30 days"
            value={formatNumber(data?.totals?.activeLast30Days ?? 0)}
            sub="New records created workspace-wide this month"
            status={(data?.totals?.activeLast30Days ?? 0) > 0 ? "success" : "attention"}
          />
        </div>

        {/* 3. Overview charts — same ApexCharts-based components used by
            every other module dashboard, so nothing overflows its card and
            the whole page renders with one consistent chart library. */}
        <div className="mb-6 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div className="flex flex-col gap-3">
            <ChartCard
              title="Platform Activity Trend"
              dataTour="analytics-trend"
              subtitle="How much new work your unit creates each month (last 6 months)."
            >
              <LineGraph options={trendChartOptions} data={trendSeries} />
            </ChartCard>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { label: "This month", value: formatNumber(trendSummary.thisMonth) },
                { label: "Last month", value: formatNumber(trendSummary.lastMonth) },
                { label: "Best month", value: `${trendSummary.bestLabel} · ${formatNumber(trendSummary.bestValue)}` },
                { label: "Monthly avg", value: formatNumber(trendSummary.avg) },
              ].map((chip) => (
                <div
                  key={chip.label}
                  className="rounded-xl bg-white border border-slate-100 px-3 py-2 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
                >
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">{chip.label}</p>
                  <p className="mt-0.5 text-[11px] font-pmedium text-slate-900">{chip.value}</p>
                </div>
              ))}
            </div>
          </div>

          {activityBars.categories.length > 0 ? (
            <ChartCard
              title="Module Activity Scores"
              dataTour="analytics-activity-scores"
              subtitle="Which modules your team actually uses — score out of 100 (top 10)."
            >
              <GroupedBarGraph options={activityChartOptions} series={activitySeries} />
            </ChartCard>
          ) : (
            <div className="flex h-full min-h-[280px] items-center justify-center rounded-xl border border-slate-200 bg-white text-[11px] text-slate-400">
              No tracked modules yet
            </div>
          )}
        </div>

        {/* 3b. This plan's own coverage — scoped entirely to modules this
            workspace's plan actually unlocks, never mixed with other
            plans' modules — plus a quick-link shelf to jump straight into
            any enabled module instead of another report. */}
        <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {planCoverage.length > 0 ? (
            <ChartCard
              title={`${String(data?.plan || plan || "Your").replace(/^\w/, (c) => c.toUpperCase())} Plan Coverage`}
              subtitle="How many of the modules your plan unlocks are actually in use."
              dataTour="analytics-plan-coverage"
            >
              <DonutChart
                centerLabel="Modules"
                labels={planCoverage.map((item) => item.label)}
                series={planCoverage.map((item) => item.value)}
                colors={["#2563EB", "#CBD5E1"]}
                tooltipValue={planCoverage.map((item) => `${item.value} modules`)}
                wrapLabels
              />
            </ChartCard>
          ) : null}

          <ChartCard title="Quick Links" subtitle="Jump straight into any module enabled on your plan." dataTour="analytics-quick-links">
            {quickLinkModules.length > 0 ? (
              <div className="flex max-h-[280px] flex-col gap-1.5 overflow-y-auto pr-1">
                {quickLinkModules.map((module) => (
                  <button
                    key={module.id}
                    type="button"
                    onClick={() => navigate(module.route)}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2 text-left transition hover:border-blue-200 hover:bg-blue-50/40"
                  >
                    <span className="truncate text-[11px] font-pmedium text-slate-700">{module.label}</span>
                    <ArrowUpRight size={13} className="shrink-0 text-slate-400" />
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex h-[200px] items-center justify-center text-[11px] text-slate-400">
                No enabled modules with a direct link yet.
              </div>
            )}
          </ChartCard>
        </div>

        {/* 3c. Health, backlog, and momentum — all scoped to enabled
            modules only, giving a founder three different, actionable
            lenses beyond the plain activity-score leaderboard. */}
        <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
          {healthMix.length > 0 ? (
            <ChartCard title="Module Health" subtitle="Enabled modules grouped by whether they're actually being used." dataTour="analytics-health">
              <DonutChart
                centerLabel="Modules"
                labels={healthMix.map((item) => item.label)}
                series={healthMix.map((item) => item.value)}
                colors={["#10B981", "#F59E0B", "#94A3B8"].slice(0, healthMix.length)}
                tooltipValue={healthMix.map((item) => `${item.value} modules`)}
                wrapLabels
              />
            </ChartCard>
          ) : null}

          {openItemsBars.categories.length > 0 ? (
            <div className="lg:col-span-2">
              <ChartCard title="Biggest Backlogs" subtitle="Enabled modules with the most open or pending items right now." dataTour="analytics-backlogs">
                <GroupedBarGraph
                  options={horizontalCountBarChartOptions(openItemsBars.categories)}
                  series={[{ name: "Open items", data: openItemsBars.values }]}
                />
              </ChartCard>
            </div>
          ) : null}
        </div>

        {momentumBars.categories.length > 0 ? (
          <div className="mb-6">
            <ChartCard
              title="Module Momentum"
              dataTour="analytics-momentum"
              subtitle="This month versus last month, per enabled module — where activity is growing or slowing down."
            >
              <GroupedBarGraph
                options={horizontalGroupedBarChartOptions(momentumBars.categories)}
                series={[
                  { name: "Last month", data: momentumBars.lastMonth },
                  { name: "This month", data: momentumBars.thisMonth },
                ]}
              />
            </ChartCard>
          </div>
        ) : null}

        {/* 4. Module-wise deep dive — section dropdowns with module tabs inside. */}
        {moduleGroups.length > 0 ? (
          <div data-tour="analytics-modules-intro" className="mb-3">
            <p className="text-sm font-pmedium text-slate-900">All module details</p>
            <p className="mt-1 text-[10px] font-pmedium text-slate-500">
              Open any section below for the full breakdown, trend, and peak-usage charts for that module.
            </p>
          </div>
        ) : null}
        {moduleGroups.length > 0 ? (
          <WidgetSection border normalCase layout={1}>
          <div data-tour="analytics-modules" className="flex flex-col gap-3">
            {moduleGroups.map((group) => {
              const isOpen = expandedModuleSections.has(group.key);
              const activeModule =
                group.modules.find((entry) => entry.id === activeModuleTabs[group.key]) ??
                group.modules[0];

              return (
                <div key={group.key} className="rounded-2xl border border-slate-100 bg-white overflow-hidden">
                  <button
                    type="button"
                    data-tour="analytics-module-group"
                    onClick={() => toggleModuleSection(group.key)}
                    className={`w-full flex items-center justify-between px-5 py-4 text-left transition-colors ${
                      isOpen ? "border-b border-slate-100 bg-slate-50/50" : "hover:bg-slate-50/50"
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <span className="p-2 rounded-xl bg-slate-100/70 text-slate-600 shrink-0">
                        <BarChart3 size={16} />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-pmedium text-slate-900 uppercase tracking-wide">
                          {group.title}
                        </span>
                        <span className="mt-1 block text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                          {group.modules.length} tab{group.modules.length === 1 ? "" : "s"}
                        </span>
                      </span>
                    </span>
                    {isOpen ? (
                      <ChevronUp size={16} className="text-slate-400 shrink-0" />
                    ) : (
                      <ChevronDown size={16} className="text-slate-400 shrink-0" />
                    )}
                  </button>

                  {isOpen ? (
                    <div className="p-4 flex flex-col gap-4">
                      {group.modules.length > 1 ? (
                        <div data-tour="analytics-module-tabs" className="flex gap-1.5 rounded-2xl border border-slate-100 bg-white p-1 shadow-sm overflow-x-auto [&::-webkit-scrollbar]:hidden">
                          {group.modules.map((entry) => {
                            const isActive = activeModule?.id === entry.id;
                            return (
                              <button
                                type="button"
                                key={entry.id}
                                onClick={() =>
                                  setActiveModuleTabs((current) => ({
                                    ...current,
                                    [group.key]: entry.id,
                                  }))
                                }
                                className={`flex-1 shrink-0 rounded-xl px-4 py-2 text-[10px] font-pmedium uppercase tracking-widest transition-all text-center whitespace-nowrap flex items-center justify-center gap-1.5 ${
                                  isActive
                                    ? "bg-[#2563EB] text-white shadow-sm"
                                    : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                                }`}
                              >
                                {entry.label}
                              </button>
                            );
                          })}
                        </div>
                      ) : null}

                      {activeModule ? (
                        <LazyMount key={`module-wise-${activeModule.id}`} minHeight={420}>
                          <DeepDiveCard entry={activeModule} />
                        </LazyMount>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
          </WidgetSection>
        ) : null}
      </PageFrame>
    </div>
  );
};

export default AnalyticsPage;
