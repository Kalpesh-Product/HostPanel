import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  Bed,
  Building2,
  CalendarCheck,
  CheckCircle2,
  ContactRound,
  HandCoins,
  Printer,
  RefreshCw,
  Sparkles,
  Store,
  Users,
  WalletCards,
} from "lucide-react";
import { Link } from "react-router-dom";
import MetricCardGrid, {
  type MetricCard,
} from "../../components/page/MetricCardGrid";
import ModuleGridSection from "../../components/page/ModuleGridSection";
import InsightDonutChart from "@/pages/Dashboard/FrontendDashboard/dashboard/InsightDonutChart";
import GroupedBarGraph from "../../components/graphs/GroupedBarGraph";
import PageFrame from "../../components/Pages/PageFrame";
import { DepartmentVisitorsCard } from "../Dashboard/FrontendDashboard/dashboard/DepartmentVisitorsCard";
import { TeamLiveStatusCard } from "../Dashboard/FrontendDashboard/dashboard/TeamLiveStatusCard";
import { isModuleUsable } from "../Dashboard/FrontendDashboard/dashboard/dashboardUtils";
import administrationBannerImage from "../../assets/module-banners/administration-operations-banner.png";
import { DEFAULT_FISCAL_YEAR } from "../../features/finance/utils/fiscalYear";
import useDashboardAccess from "../../hooks/useDashboardAccess";
import { getStoredUser } from "../../lib/auth-session";
import { getDepartmentFinanceData } from "../../services/finance";
import { getHousekeepingOverview } from "../../services/housekeeping";
import { getMeetingRoomBookings } from "../../services/meeting-room-bookings";
import { getPrintoutRequests } from "../../services/printouts";
import { getResources } from "../../services/resources";
import { getTenantCompanies } from "../../services/tenant-companies";
import { getVisitorManagementOverview } from "../../services/visitors";
import UnitScopeSelector, {
  useUnitScopeOptions,
  type UnitScope,
} from "../../components/UnitScopeSelector";
import {
  isFounderScopeRole,
  tagUnitRows,
  unitScopeReads,
} from "../../utils/unitScopeReads";
import { isLoadFailure } from "@/utils/loadFailure";

type DataRecord = Record<string, any>;
type AdministrationDashboardData = {
  tenants: DataRecord[];
  bookings: DataRecord[];
  resources: DataRecord[];
  housekeepingTasks: DataRecord[];
  housekeepingSummary: DataRecord;
  dailyVisitors: DataRecord[];
  liveVisitors: DataRecord[];
  printoutRequests: DataRecord[];
  departmentFinance: DataRecord | null;
};

const EMPTY_DATA: AdministrationDashboardData = {
  tenants: [],
  bookings: [],
  resources: [],
  housekeepingTasks: [],
  housekeepingSummary: {},
  dailyVisitors: [],
  liveVisitors: [],
  printoutRequests: [],
  departmentFinance: null,
};

const ADMINISTRATION_MODULES = [
  {
    id: "tenant-companies-admin",
    label: "Tenant Companies",
    icon: Store,
    route: "/department-accesses/administration-department/tenant-companies",
    description: "Manage tenant companies and workspace records",
    color: "#2563EB",
  },
  {
    id: "bookings",
    label: "Bookings",
    icon: Bed,
    route: "/department-accesses/administration-department/bookings",
    description: "Review and coordinate workspace bookings",
    color: "#7C3AED",
  },
  {
    id: "visitors-management",
    accessId: "visitor-management",
    label: "Visitors Management",
    icon: ContactRound,
    route: "/visitors/dashboard",
    description: "Register visitors and manage front-desk activity",
    color: "#0D9488",
  },
  {
    id: "resource-management",
    label: "Resource Management",
    icon: HandCoins,
    route: "/department-accesses/administration-department/resource-management",
    description: "Track shared resources and administrative inventory",
    color: "#EA580C",
  },
  {
    id: "house-keeping",
    label: "House Keeping",
    icon: Sparkles,
    route: "/department-accesses/administration-department/house-keeping",
    description: "Plan and monitor housekeeping operations",
    color: "#0891B2",
  },
  {
    id: "printout-management",
    label: "Printout Management",
    icon: Printer,
    route: "/department-accesses/administration-department/printouts",
    description: "Manage print requests, attachments, and completion",
    color: "#1E3D73",
  },
] as const;

const DONUT_PALETTE = [
  "#1E3D73",
  "#2563EB",
  "#22C55E",
  "#F59E0B",
  "#7C3AED",
  "#EF4444",
];
const normalize = (value: unknown) =>
  String(value || "")
    .trim()
    .toLowerCase();
const numeric = (value: unknown) =>
  Number(String(value ?? "0").replace(/,/g, "")) || 0;
const list = (value: unknown) =>
  Array.isArray(value) ? (value as DataRecord[]) : [];
const currency = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    notation: Math.abs(value) >= 100000 ? "compact" : "standard",
    maximumFractionDigits: Math.abs(value) >= 100000 ? 1 : 0,
  }).format(value || 0);
const readableLabel = (value: unknown) =>
  String(value || "Pending")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
const dateLabel = (value: unknown) => {
  if (!value) return "Not recorded";
  const date = new Date(String(value));
  return Number.isNaN(date.getTime())
    ? "Not recorded"
    : date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
};
const statusTone = (status: unknown) => {
  const value = normalize(status);
  if (
    value.includes("active") ||
    value.includes("confirm") ||
    value.includes("complete") ||
    value.includes("checked in")
  )
    return "bg-emerald-50 text-emerald-700";
  if (
    value.includes("cancel") ||
    value.includes("expired") ||
    value.includes("maintenance")
  )
    return "bg-rose-50 text-rose-700";
  if (value.includes("progress") || value.includes("assigned"))
    return "bg-blue-50 text-blue-700";
  return "bg-amber-50 text-amber-700";
};

function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-[300px] items-center justify-center px-6 text-center text-[11px] text-slate-500">
      {children}
    </div>
  );
}
function ChartCard({
  title,
  subtitle,
  action,
  bodyClassName = "p-5",
  dataTour,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  bodyClassName?: string;
  dataTour?: string;
  children: ReactNode;
}) {
  return (
    <section data-tour={dataTour} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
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
    </section>
  );
}
function SummaryCard({
  title,
  icon,
  rows,
}: {
  title: string;
  icon: ReactNode;
  rows: Array<{ label: string; value: string | number; tone?: string }>;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
          {icon}
        </span>
        <h2 className="text-[11px] font-pmedium uppercase tracking-[0.08em] text-[#1E3D73]">
          {title}
        </h2>
      </div>
      <div className="divide-y divide-slate-100 px-5">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-center justify-between gap-4 py-3.5"
          >
            <span className="text-[10px] font-pmedium text-slate-500">
              {row.label}
            </span>
            <span
              className={`text-right text-[13px] font-pmedium ${row.tone || "text-slate-900"}`}
            >
              {row.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function RecordsTable({
  records,
  columns,
  emptyLabel,
}: {
  records: DataRecord[];
  columns: Array<{
    label: string;
    render: (record: DataRecord, index: number) => ReactNode;
  }>;
  emptyLabel: string;
}) {
  if (!records.length) return <Empty>{emptyLabel}</Empty>;

  return (
    <div className="min-h-[240px] max-h-[360px] overflow-y-auto overflow-x-hidden">
      <table className="w-full table-fixed border-collapse text-left [&_td]:overflow-hidden [&_td]:text-ellipsis [&_td]:whitespace-nowrap [&_th]:overflow-hidden [&_th]:text-ellipsis [&_th]:whitespace-nowrap">
        <thead className="sticky top-0 bg-slate-50 text-[10px] uppercase tracking-[0.06em] text-slate-500">
          <tr>
            {columns.map((column) => (
              <th key={column.label} className="px-5 py-3">
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {records.map((record, index) => (
            <tr
              key={
                record.id ||
                record._id ||
                record.recordId ||
                record.requestCode ||
                index
              }
              className="text-[11px] text-slate-600 hover:bg-blue-50/30"
            >
              {columns.map((column) => (
                <td key={column.label} className="px-5 py-3">
                  {column.render(record, index)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function AdministrationWorkspaceDashboardPage() {
  const access = useDashboardAccess();
  const showFinance = !access.isLoading && access.hasModule("finance-management");
  const showAttendance = !access.isLoading && access.hasModule("attendance");
  const [data, setData] = useState<AdministrationDashboardData>(EMPTY_DATA);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [unitScope, setUnitScope] = useState<UnitScope>("current");
  const { units: accessibleUnits, activeUnitId } = useUnitScopeOptions();
  const isFounder = isFounderScopeRole();

  useEffect(() => {
    let cancelled = false;
    const storedUser = getStoredUser();
    const workspaceId = String(
      storedUser?.workspaceMembership?.workspaceId ||
        storedUser?.workspaceMembership?.workspace ||
        storedUser?.primaryWorkspace ||
        storedUser?.workspace?.id ||
        storedUser?.workspaceId ||
        "",
    );
    // Tenants, bookings, visitors, and printouts can read every unit in one
    // call; housekeeping and resources read one unit at a time, so they loop.
    const scopeParam = isFounder && unitScope !== "current" ? unitScope : undefined;
    const scoped = scopeParam ? { unitScope: scopeParam } : {};
    const reads = unitScopeReads(unitScope, isFounder, accessibleUnits, activeUnitId);

    setIsLoading(true);
    setLoadError("");
    Promise.all([
      Promise.allSettled([
        getTenantCompanies(scoped),
        scopeParam
          ? getMeetingRoomBookings({ unitScope: scopeParam })
          : workspaceId
            ? getMeetingRoomBookings(workspaceId)
            : Promise.resolve(null),
        getVisitorManagementOverview(scopeParam),
        getPrintoutRequests(scoped),
        showFinance
          ? getDepartmentFinanceData(DEFAULT_FISCAL_YEAR, "Administration")
          : Promise.resolve(null),
      ]),
      Promise.all(
        reads.map(async (read) => {
          const unitParams = read.workspaceId
            ? { workspaceId: read.workspaceId }
            : {};
          const results = await Promise.allSettled([
            getHousekeepingOverview(unitParams),
            getResources(unitParams),
          ]);
          return { read, results };
        }),
      ),
    ]).then(([results, unitResults]) => {
      if (cancelled) return;
      const [
        tenantsResult,
        bookingsResult,
        visitorsResult,
        printoutsResult,
        financeResult,
      ] = results;
      const tenantPayload =
        tenantsResult.status === "fulfilled"
          ? tenantsResult.value?.data || {}
          : {};
      const bookingPayload =
        bookingsResult.status === "fulfilled" ? bookingsResult.value || {} : {};
      const visitorPayload =
        visitorsResult.status === "fulfilled" ? visitorsResult.value || {} : {};
      const printoutPayload =
        printoutsResult.status === "fulfilled"
          ? printoutsResult.value || []
          : [];
      const financePayload =
        financeResult.status === "fulfilled"
          ? financeResult.value || null
          : null;

      const housekeepingTasks = unitResults.flatMap(({ read, results: unitReads }) =>
        unitReads[0].status === "fulfilled"
          ? tagUnitRows(
              list(unitReads[0].value?.data?.tasks),
              read.unitName,
            )
          : [],
      );
      const housekeepingSummary = unitResults.reduce(
        (totals: DataRecord, { results: unitReads }) => {
          const summary: DataRecord =
            (unitReads[0].status === "fulfilled"
              ? unitReads[0].value?.data?.summary
              : {}) || {};
          return {
            pendingTasks: numeric(totals.pendingTasks) + numeric(summary.pendingTasks),
            activeTasks: numeric(totals.activeTasks) + numeric(summary.activeTasks),
            completedToday: numeric(totals.completedToday) + numeric(summary.completedToday),
            bookingTriggers: numeric(totals.bookingTriggers) + numeric(summary.bookingTriggers),
          };
        },
        {} as DataRecord,
      );
      const resources = unitResults.flatMap(({ read, results: unitReads }) => {
        if (unitReads[1].status !== "fulfilled") return [];
        const payload =
          unitReads[1].value?.data?.data || unitReads[1].value?.data || {};
        return tagUnitRows(list(payload.resources), read.unitName);
      });

      setData({
        tenants: list(
          tenantPayload.tenants ||
            tenantPayload.data?.tenants ||
            tenantPayload.data,
        ),
        bookings: list(
          bookingPayload.bookings ||
            bookingPayload.data?.bookings ||
            bookingPayload.data ||
            bookingPayload,
        ),
        resources,
        housekeepingTasks,
        housekeepingSummary,
        dailyVisitors: list(
          visitorPayload.dailyVisitors || visitorPayload.data?.dailyVisitors,
        ),
        liveVisitors: list(
          visitorPayload.liveVisitors || visitorPayload.data?.liveVisitors,
        ),
        printoutRequests: list(
          printoutPayload.requests ||
            printoutPayload.data?.requests ||
            printoutPayload.data ||
            printoutPayload,
        ),
        departmentFinance:
          financePayload?.data?.data || financePayload?.data || financePayload,
      });
      setLoadError(
        [...results, ...unitResults.flatMap(({ results: unitReads }) => unitReads)].some(
          isLoadFailure,
        )
          ? "Some tenant, booking, visitor, facilities, housekeeping, printout, or budget data could not be refreshed."
          : "",
      );
      setIsLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [refreshKey, unitScope, isFounder, accessibleUnits.length, activeUnitId, showFinance]);

  const enabledModules = useMemo(() => {
    if (access.isLoading) return [...ADMINISTRATION_MODULES];
    return ADMINISTRATION_MODULES.filter((module) =>
      isModuleUsable(
        access.grantedModuleIds,
        access.enabledModuleIds,
        "accessId" in module && module.accessId ? module.accessId : module.id,
        (module as { verticals?: string[] }).verticals,
        access.verticalKeys,
      ),
    );
  }, [access]);
  const stats = useMemo(() => {
    const activeTenants = data.tenants.filter(
      (tenant) => normalize(tenant.status) === "active",
    ).length;
    const pendingTenants = data.tenants.filter((tenant) => {
      const status = normalize(tenant.status);
      return (
        status.includes("pending") ||
        status.includes("expired") ||
        status.includes("expiring")
      );
    }).length;
    const confirmedBookings = data.bookings.filter((booking) =>
      normalize(booking.status).includes("confirm"),
    ).length;
    const pendingBookings = data.bookings.filter((booking) =>
      normalize(booking.status).includes("pending"),
    ).length;
    const todayKey = new Date().toISOString().slice(0, 10);
    const todayBookings = data.bookings.filter((booking) =>
      String(
        booking.date || booking.startDate || booking.createdAt || "",
      ).startsWith(todayKey),
    ).length;
    const activeResources = data.resources.filter(
      (resource) => !resource.status || normalize(resource.status) === "active",
    ).length;
    const availableResources = data.resources.filter(
      (resource) =>
        (!resource.status || normalize(resource.status) === "active") &&
        !resource.currentlyBooked &&
        !resource.assignedTenantCompanyId,
    ).length;
    const maintenanceResources = data.resources.filter((resource) =>
      normalize(resource.status).includes("maintenance"),
    ).length;
    const pendingHousekeeping =
      numeric(data.housekeepingSummary.pendingTasks) ||
      data.housekeepingTasks.filter((task) =>
        normalize(task.status).includes("pending"),
      ).length;
    const activeHousekeeping =
      numeric(data.housekeepingSummary.activeTasks) ||
      data.housekeepingTasks.filter(
        (task) =>
          normalize(task.status).includes("progress") ||
          normalize(task.status).includes("assigned"),
      ).length;
    const pendingPrintouts = data.printoutRequests.filter(
      (request) => normalize(request.status) === "pending",
    ).length;
    const inProgressPrintouts = data.printoutRequests.filter((request) =>
      normalize(request.status).includes("progress"),
    ).length;
    return {
      activeTenants,
      pendingTenants,
      confirmedBookings,
      pendingBookings,
      todayBookings,
      activeResources,
      availableResources,
      maintenanceResources,
      pendingHousekeeping,
      activeHousekeeping,
      pendingPrintouts,
      inProgressPrintouts,
    };
  }, [data]);
  const budget = useMemo(() => {
    const rows = list(data.departmentFinance?.monthlyPlan).map(
      (month, index) => {
        const expenses = list(month.expenses);
        const projectedExpenses = expenses.reduce(
          (sum, expense) =>
            sum + numeric(expense.projectedAmount ?? expense.amount),
          0,
        );
        const actualExpenses = expenses.reduce(
          (sum, expense) =>
            sum + numeric(expense.actualSpent ?? expense.actualAmount),
          0,
        );
        return {
          label: String(
            month.month ||
              month.monthLabel ||
              month.monthKey ||
              `M${index + 1}`,
          ).slice(0, 3),
          projected:
            projectedExpenses ||
            numeric(
              month.projectedBudget ?? month.projectedAmount ?? month.amount,
            ),
          actual:
            actualExpenses || numeric(month.actualSpent ?? month.actualAmount),
        };
      },
    );
    const projected = rows.reduce((sum, row) => sum + row.projected, 0);
    const actual = rows.reduce((sum, row) => sum + row.actual, 0);
    return {
      rows,
      projected,
      actual,
      remaining: Math.max(0, projected - actual),
      hasData: rows.some((row) => row.projected > 0 || row.actual > 0),
    };
  }, [data.departmentFinance]);
  const grouped = (
    records: DataRecord[],
    value: (record: DataRecord) => unknown,
  ) => {
    const map = new Map<string, number>();
    records.forEach((record) => {
      const label = readableLabel(value(record));
      map.set(label, (map.get(label) || 0) + 1);
    });
    return [...map.entries()].slice(0, 6);
  };
  const tenantStatus = useMemo(
    () => grouped(data.tenants, (tenant) => tenant.status || "Pending"),
    [data.tenants],
  );
  const bookingStatus = useMemo(
    () => grouped(data.bookings, (booking) => booking.status || "Pending"),
    [data.bookings],
  );
  const visitorTypes = useMemo(
    () =>
      grouped(
        data.dailyVisitors,
        (visitor) => visitor.visitorType || "Standard",
      ),
    [data.dailyVisitors],
  );
  const resourceStatus = useMemo(
    () => grouped(data.resources, (resource) => resource.status || "Active"),
    [data.resources],
  );
  const housekeepingStatus = useMemo(
    () => grouped(data.housekeepingTasks, (task) => task.status || "Pending"),
    [data.housekeepingTasks],
  );
  const printoutStatus = useMemo(
    () =>
      grouped(data.printoutRequests, (request) => request.status || "Pending"),
    [data.printoutRequests],
  );
  const monthlyBookings = useMemo(() => {
    const now = new Date();
    const months = Array.from({ length: 12 }, (_, index) => {
      const date = new Date(now.getFullYear(), now.getMonth() - 11 + index, 1);
      return {
        key: `${date.getFullYear()}-${date.getMonth()}`,
        label: date.toLocaleDateString("en-IN", { month: "short" }),
      };
    });
    const counts = months.map(
      (month) =>
        data.bookings.filter((booking) => {
          const raw = booking.date || booking.startDate || booking.createdAt;
          if (!raw) return false;
          const date = new Date(raw);
          return (
            !Number.isNaN(date.getTime()) &&
            `${date.getFullYear()}-${date.getMonth()}` === month.key
          );
        }).length,
    );
    return { labels: months.map((month) => month.label), counts };
  }, [data.bookings]);
  const recentVisitors = useMemo(
    () =>
      [...data.dailyVisitors]
        .sort(
          (a, b) =>
            new Date(
              b.checkInAt || b.dateOfVisit || b.createdAt || 0,
            ).getTime() -
            new Date(
              a.checkInAt || a.dateOfVisit || a.createdAt || 0,
            ).getTime(),
        )
        .slice(0, 8),
    [data.dailyVisitors],
  );
  const housekeepingQueue = useMemo(
    () =>
      [...data.housekeepingTasks]
        .filter((task) => !normalize(task.status).includes("cancel"))
        .sort(
          (a, b) =>
            new Date(b.createdAt || 0).getTime() -
            new Date(a.createdAt || 0).getTime(),
        )
        .slice(0, 8),
    [data.housekeepingTasks],
  );
  const recentTenants = useMemo(
    () =>
      [...data.tenants]
        .sort(
          (a, b) =>
            new Date(b.createdAt || 0).getTime() -
            new Date(a.createdAt || 0).getTime(),
        )
        .slice(0, 8),
    [data.tenants],
  );
  const recentBookings = useMemo(
    () =>
      [...data.bookings]
        .sort(
          (a, b) =>
            new Date(b.date || b.startDate || b.createdAt || 0).getTime() -
            new Date(a.date || a.startDate || a.createdAt || 0).getTime(),
        )
        .slice(0, 8),
    [data.bookings],
  );
  const recentResources = useMemo(
    () =>
      [...data.resources]
        .sort(
          (a, b) =>
            new Date(b.createdAt || 0).getTime() -
            new Date(a.createdAt || 0).getTime(),
        )
        .slice(0, 8),
    [data.resources],
  );
  const recentPrintouts = useMemo(
    () =>
      [...data.printoutRequests]
        .sort(
          (a, b) =>
            new Date(b.createdAt || 0).getTime() -
            new Date(a.createdAt || 0).getTime(),
        )
        .slice(0, 8),
    [data.printoutRequests],
  );
  const baseChartOptions = {
    chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold" },
    plotOptions: { bar: { borderRadius: 4, columnWidth: "48%" } },
    dataLabels: { enabled: false },
    grid: { borderColor: "#EEF2F7" },
    xaxis: { categories: monthlyBookings.labels },
    colors: ["#2563EB"],
    tooltip: { theme: "light" },
  };
  const budgetChartOptions = {
    ...baseChartOptions,
    xaxis: { categories: budget.rows.map((row) => row.label) },
    colors: ["#2563EB", "#22C55E"],
    yaxis: { labels: { formatter: (value: number) => currency(value) } },
    tooltip: {
      theme: "light",
      y: { formatter: (value: number) => currency(value) },
    },
  };

  const share = (value: number, total: number) =>
    total ? Math.round((value / total) * 100) : 0;

  const metricCards: MetricCard[] = [
    {
      label: "Tenant companies",
      value: data.tenants.length,
      note: `${stats.activeTenants} active tenants`,
      badge: "Tenants",
      progress: share(stats.activeTenants, data.tenants.length),
      icon: Building2,
      tone: "blue",
    },
    {
      label: "Active tenants",
      value: stats.activeTenants,
      note: `${stats.pendingTenants} need attention`,
      badge: stats.pendingTenants ? "Action" : "Clear",
      progress: share(stats.activeTenants, data.tenants.length),
      icon: CheckCircle2,
      tone: "emerald",
    },
    {
      label: "Bookings today",
      value: stats.todayBookings,
      note: `${stats.confirmedBookings} confirmed overall`,
      badge: "Today",
      icon: CalendarCheck,
      tone: "violet",
    },
    {
      label: "Active resources",
      value: stats.activeResources,
      note: `${stats.availableResources} currently available`,
      badge: "Resources",
      progress: share(stats.availableResources, stats.activeResources),
      icon: HandCoins,
      tone: "cyan",
    },
    {
      label: "Visitors today",
      value: data.dailyVisitors.length,
      note: `${data.liveVisitors.length} currently checked in`,
      badge: "Front desk",
      icon: ContactRound,
      tone: "amber",
    },
    {
      label: "Housekeeping pending",
      value: stats.pendingHousekeeping,
      note: `${stats.activeHousekeeping} assigned or in progress`,
      badge: stats.pendingHousekeeping ? "Action" : "Clear",
      progress: share(
        stats.activeHousekeeping,
        stats.activeHousekeeping + stats.pendingHousekeeping,
      ),
      icon: Sparkles,
      tone: "rose",
    },
    {
      label: "Available resources",
      value: stats.availableResources,
      note: `${stats.maintenanceResources} under maintenance`,
      badge: stats.maintenanceResources ? "Maintenance" : "Ready",
      progress: share(stats.availableResources, stats.activeResources),
      icon: Store,
      tone: "emerald",
    },
    {
      label: "Open printout requests",
      value: stats.pendingPrintouts + stats.inProgressPrintouts,
      note: `${stats.pendingPrintouts} pending \u00b7 ${stats.inProgressPrintouts} in progress`,
      badge: stats.pendingPrintouts ? "Pending" : "Clear",
      progress: share(
        stats.inProgressPrintouts,
        stats.pendingPrintouts + stats.inProgressPrintouts,
      ),
      icon: Printer,
      tone: "slate",
    },
  ];

  const moduleMeta: Record<string, string> = {
    "tenant-companies-admin": `${data.tenants.length} tenants`,
    bookings: `${stats.todayBookings} today`,
    "visitors-management": `${data.dailyVisitors.length} today`,
    "resource-management": `${stats.availableResources} available`,
    "house-keeping": `${stats.pendingHousekeeping} pending`,
    "printout-management": `${stats.pendingPrintouts + stats.inProgressPrintouts} open`,
  };

  return (
    <div className="min-h-full font-pmedium text-[12px] text-slate-900">
      <PageFrame>
        <header data-tour="administration-dashboard-banner" className="relative mb-6 overflow-hidden rounded-xl border border-blue-100 bg-white shadow-[0_12px_30px_rgba(37,99,235,0.1)]">
          <div className="relative h-44 w-full sm:h-[12rem]">
            <img
              src={administrationBannerImage}
              alt=""
              aria-hidden="true"
              className="absolute inset-y-0 right-0 h-full w-full object-cover object-center sm:w-[64%]"
              style={{
                WebkitMaskImage:
                  "linear-gradient(to right, transparent 0%, black 22%, black 100%)",
                maskImage:
                  "linear-gradient(to right, transparent 0%, black 22%, black 100%)",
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
                WebkitMaskImage:
                  "linear-gradient(to right, black 0%, black 76%, transparent 100%)",
                maskImage:
                  "linear-gradient(to right, black 0%, black 76%, transparent 100%)",
              }}
            />
            {isFounder ? (
              <div
                data-tour="administration-unit-scope"
                className="absolute right-4 top-4 z-10"
              >
                <UnitScopeSelector
                  value={unitScope}
                  onChange={setUnitScope}
                  variant="banner"
                />
              </div>
            ) : null}
            <div className="absolute inset-y-0 left-0 flex w-full flex-col justify-center gap-2.5 px-6 py-6 sm:w-[58%]">
              <h1 className="text-[22px] font-pbold uppercase leading-[0.95] tracking-tight sm:text-[28px]">
                <span className="text-primary">Administration</span>{" "}
                <span className="text-accent">Dashboard</span>
              </h1>
              <p className="max-w-md text-[11px] font-pmedium leading-5 text-slate-500">
                Live tenant, front-desk, booking, visitor, resource,
                housekeeping, printout, and departmental budget visibility.
              </p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {["Tenants", "Bookings", "Visitors", "Facilities"].map(
                  (tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-blue-100 bg-blue-50 px-2.5 py-1 text-[9px] font-pmedium uppercase tracking-[0.06em] text-blue-600"
                    >
                      {tag}
                    </span>
                  ),
                )}
              </div>
            </div>
          </div>
        </header>
        {loadError ? (
          <div data-tour="administration-dept-load-error" className="mb-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] text-amber-800">
            <AlertTriangle size={16} />
            {loadError} Existing values may be incomplete.
          </div>
        ) : null}
        {isLoading || access.isLoading ? (
          <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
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
              tourId="administration-dept-stats"
              columns={4}
              cards={metricCards}
            />
          </div>
        )}
        {!isLoading ? (
          <section
            data-tour="administration-dept-activity"
            className={`mb-6 grid grid-cols-1 gap-4 ${showAttendance ? "xl:grid-cols-2" : ""}`}
          >
            {showAttendance ? (
              <TeamLiveStatusCard
                department="administration"
                viewAllRoute="/department-accesses/administration-department/bookings"
              />
            ) : null}
            <DepartmentVisitorsCard
              department="administration"
              title="Administration Visitors"
            />
          </section>
        ) : null}
        {!isLoading ? (
          <section data-tour="administration-dept-overview" className="mb-6">
            <div className="mb-3">
              <h2 className="text-sm font-pmedium text-slate-900">
                Administration operations overview
              </h2>
              <p className="mt-1 text-[10px] text-slate-500">
                Front-desk activity, facilities workload{showFinance ? ", and approved budget position" : ""}.
              </p>
            </div>
            <div className={`grid grid-cols-1 gap-4 ${showFinance ? "xl:grid-cols-3" : "xl:grid-cols-2"}`}>
              <SummaryCard
                title="Tenant operations"
                icon={<Building2 size={18} />}
                rows={[
                  { label: "Total companies", value: data.tenants.length },
                  { label: "Active companies", value: stats.activeTenants },
                  {
                    label: "Pending / expiring",
                    value: stats.pendingTenants,
                    tone: stats.pendingTenants
                      ? "text-amber-700"
                      : "text-emerald-700",
                  },
                  {
                    label: "Available resources",
                    value: stats.availableResources,
                  },
                ]}
              />
              <SummaryCard
                title="Front desk & facilities"
                icon={<ContactRound size={18} />}
                rows={[
                  { label: "Visitors today", value: data.dailyVisitors.length },
                  { label: "Checked in", value: data.liveVisitors.length },
                  { label: "Bookings today", value: stats.todayBookings },
                  {
                    label: "Housekeeping pending",
                    value: stats.pendingHousekeeping,
                  },
                ]}
              />
              {showFinance ? (
                <SummaryCard
                  title="Administration budget"
                  icon={<WalletCards size={18} />}
                  rows={[
                    {
                      label: "Projected budget",
                      value: currency(budget.projected),
                    },
                    { label: "Actual spent", value: currency(budget.actual) },
                    { label: "Remaining", value: currency(budget.remaining) },
                    {
                      label: "Open printout requests",
                      value: stats.pendingPrintouts + stats.inProgressPrintouts,
                    },
                  ]}
                />
              ) : null}
            </div>
          </section>
        ) : null}
        <section className="mb-6">
         
          <ModuleGridSection
            tourId="administration-dept-modules"
            title="Manage administration operations"
            description="Open the same enabled modules available in the Administration Dashboard dropdown."
            items={enabledModules.map((module) => {
              const Icon = module.icon;
              return {
                icon: <Icon size={19} />,
                title: module.label,
                route: module.route,
                description: module.description,
                color: module.color,
                meta: moduleMeta[module.id],
                state: { fromSection: "administration-department" },
              };
            })}
          />
        </section>
        {!isLoading ? (
          <>
            {showFinance ? (
              <div data-tour="administration-dept-budget-chart" className="mb-4">
                <ChartCard
                  title="Administration Budget: Projected vs Actual Spent"
                  subtitle={`${DEFAULT_FISCAL_YEAR} monthly Finance Management plan for Administration.`}
                  action={
                    <Link
                      to="/extra-common-modules/finance-management"
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-[9px] uppercase tracking-[0.06em] text-slate-600 hover:border-blue-200 hover:text-blue-700"
                    >
                      Finance Management
                    </Link>
                  }
                >
                  {budget.hasData ? (
                    <GroupedBarGraph
                      options={budgetChartOptions}
                      series={[
                        {
                          name: "Projected budget",
                          data: budget.rows.map((row) => row.projected),
                        },
                        {
                          name: "Actual spent",
                          data: budget.rows.map((row) => row.actual),
                        },
                      ]}
                    />
                  ) : (
                    <Empty>
                      No approved Administration monthly budget is available for{" "}
                      {DEFAULT_FISCAL_YEAR}.
                    </Empty>
                  )}
                </ChartCard>
              </div>
            ) : null}
            <div data-tour="administration-dept-booking-trend" className="mb-4">
              <ChartCard
                title="Monthly Booking Activity"
                subtitle="Meeting-room bookings recorded during the last 12 calendar months."
              >
                <GroupedBarGraph
                  options={baseChartOptions}
                  series={[{ name: "Bookings", data: monthlyBookings.counts }]}
                />
              </ChartCard>
            </div>
            <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
              <ChartCard
                dataTour="administration-dept-booking-status"
                title="Booking Status"
                subtitle="Bookings grouped by their current workflow status."
              >
                {bookingStatus.length ? (
                  <InsightDonutChart
                    centerLabel="Bookings"
                    labels={bookingStatus.map(([label]) => label)}
                    series={bookingStatus.map(([, value]) => value)}
                    colors={DONUT_PALETTE.slice(0, bookingStatus.length)}
                    tooltipValue={bookingStatus.map(
                      ([, value]) => `${value} bookings`,
                    )}
                    wrapLabels
                  />
                ) : (
                  <Empty>No booking status data is available.</Empty>
                )}
              </ChartCard>
              <ChartCard
                dataTour="administration-dept-tenant-status"
                title="Tenant Status"
                subtitle="Tenant companies grouped by status."
              >
                {tenantStatus.length ? (
                  <InsightDonutChart
                    centerLabel="Tenants"
                    labels={tenantStatus.map(([label]) => label)}
                    series={tenantStatus.map(([, value]) => value)}
                    colors={DONUT_PALETTE.slice(0, tenantStatus.length)}
                    tooltipValue={tenantStatus.map(
                      ([, value]) => `${value} tenants`,
                    )}
                    wrapLabels
                  />
                ) : (
                  <Empty>No tenant status data is available.</Empty>
                )}
              </ChartCard>
              <ChartCard
                dataTour="administration-dept-visitor-type"
                title="Visitor Type"
                subtitle="Today’s visitors grouped by visit type."
              >
                {visitorTypes.length ? (
                  <InsightDonutChart
                    centerLabel="Visitors"
                    labels={visitorTypes.map(([label]) => label)}
                    series={visitorTypes.map(([, value]) => value)}
                    colors={DONUT_PALETTE.slice(0, visitorTypes.length)}
                    tooltipValue={visitorTypes.map(
                      ([, value]) => `${value} visitors`,
                    )}
                    wrapLabels
                  />
                ) : (
                  <Empty>No visitor data is available today.</Empty>
                )}
              </ChartCard>
              <ChartCard
                dataTour="administration-dept-resource-status"
                title="Resource Status"
                subtitle="Administration resources grouped by status."
              >
                {resourceStatus.length ? (
                  <InsightDonutChart
                    centerLabel="Resources"
                    labels={resourceStatus.map(([label]) => label)}
                    series={resourceStatus.map(([, value]) => value)}
                    colors={DONUT_PALETTE.slice(0, resourceStatus.length)}
                    tooltipValue={resourceStatus.map(
                      ([, value]) => `${value} resources`,
                    )}
                    wrapLabels
                  />
                ) : (
                  <Empty>No resource data is available.</Empty>
                )}
              </ChartCard>
              <ChartCard
                dataTour="administration-dept-housekeeping-status"
                title="Housekeeping Status"
                subtitle="Facilities tasks grouped by operational status."
              >
                {housekeepingStatus.length ? (
                  <InsightDonutChart
                    centerLabel="Tasks"
                    labels={housekeepingStatus.map(([label]) => label)}
                    series={housekeepingStatus.map(([, value]) => value)}
                    colors={DONUT_PALETTE.slice(0, housekeepingStatus.length)}
                    tooltipValue={housekeepingStatus.map(
                      ([, value]) => `${value} tasks`,
                    )}
                    wrapLabels
                  />
                ) : (
                  <Empty>No housekeeping tasks are available.</Empty>
                )}
              </ChartCard>
              <ChartCard
                dataTour="administration-dept-printout-status"
                title="Printout Status"
                subtitle="Printout requests grouped by their current workflow status."
              >
                {printoutStatus.length ? (
                  <InsightDonutChart
                    centerLabel="Printouts"
                    labels={printoutStatus.map(([label]) => label)}
                    series={printoutStatus.map(([, value]) => value)}
                    colors={DONUT_PALETTE.slice(0, printoutStatus.length)}
                    tooltipValue={printoutStatus.map(
                      ([, value]) => `${value} requests`,
                    )}
                    wrapLabels
                  />
                ) : (
                  <Empty>No printout requests are available.</Empty>
                )}
              </ChartCard>
            </div>
            <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
              <ChartCard
                dataTour="administration-dept-recent-visitors"
                title="Recent Visitors"
                subtitle="Latest visitor activity at the front desk."
                bodyClassName=""
              >
                {recentVisitors.length ? (
                  <div className="min-h-[240px] max-h-[360px] overflow-y-auto overflow-x-hidden">
                    <table className="w-full table-fixed border-collapse text-left [&_td]:overflow-hidden [&_td]:text-ellipsis [&_td]:whitespace-nowrap [&_th]:overflow-hidden [&_th]:text-ellipsis [&_th]:whitespace-nowrap">
                      <thead className="sticky top-0 bg-slate-50 text-[10px] uppercase tracking-[0.06em] text-slate-500">
                        <tr>
                          <th className="px-5 py-3">Visitor</th>
                          <th className="px-4 py-3">Purpose</th>
                          <th className="px-4 py-3">Visit date</th>
                          <th className="px-5 py-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {recentVisitors.map((visitor, index) => {
                          const status =
                            visitor.checkInAt && !visitor.checkOutAt
                              ? "Checked In"
                              : visitor.checkOutAt
                                ? "Checked Out"
                                : visitor.status || "Logged";
                          return (
                            <tr
                              key={visitor.id || visitor.recordId || index}
                              className="text-[11px] text-slate-600 hover:bg-blue-50/30"
                            >
                              <td className="px-5 py-3 text-slate-900">
                                {visitor.fullName || visitor.name || "Visitor"}
                              </td>
                              <td className="px-4 py-3">
                                {visitor.purpose ||
                                  visitor.visitorType ||
                                  "Not recorded"}
                              </td>
                              <td className="px-4 py-3">
                                {dateLabel(
                                  visitor.checkInAt ||
                                    visitor.dateOfVisit ||
                                    visitor.createdAt,
                                )}
                              </td>
                              <td className="px-5 py-3">
                                <span
                                  className={`rounded-md px-2 py-1 text-[9px] ${statusTone(status)}`}
                                >
                                  {status}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <Empty>No visitors are available today.</Empty>
                )}
              </ChartCard>
              <ChartCard
                dataTour="administration-dept-housekeeping-queue"
                title="Housekeeping Queue"
                subtitle="Latest facilities tasks requiring Administration visibility."
                bodyClassName=""
              >
                {housekeepingQueue.length ? (
                  <div className="min-h-[240px] max-h-[360px] overflow-y-auto overflow-x-hidden">
                    <table className="w-full table-fixed border-collapse text-left [&_td]:overflow-hidden [&_td]:text-ellipsis [&_td]:whitespace-nowrap [&_th]:overflow-hidden [&_th]:text-ellipsis [&_th]:whitespace-nowrap">
                      <thead className="sticky top-0 bg-slate-50 text-[10px] uppercase tracking-[0.06em] text-slate-500">
                        <tr>
                          <th className="px-5 py-3">Task</th>
                          <th className="px-4 py-3">Area / assignee</th>
                          <th className="px-4 py-3">Created</th>
                          <th className="px-5 py-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {housekeepingQueue.map((task, index) => (
                          <tr
                            key={task.id || task.taskCode || index}
                            className="text-[11px] text-slate-600 hover:bg-blue-50/30"
                          >
                            <td className="px-5 py-3 text-slate-900">
                              {task.taskName ||
                                task.taskType ||
                                "Housekeeping task"}
                            </td>
                            <td className="px-4 py-3">
                              {task.area ||
                                task.roomName ||
                                task.assignedTo ||
                                "Unassigned"}
                            </td>
                            <td className="px-4 py-3">
                              {dateLabel(task.createdAt)}
                            </td>
                            <td className="px-5 py-3">
                              <span
                                className={`rounded-md px-2 py-1 text-[9px] ${statusTone(task.status)}`}
                              >
                                {readableLabel(task.status)}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <Empty>No housekeeping tasks are available.</Empty>
                )}
              </ChartCard>
            </div>
            <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
              <ChartCard
                dataTour="administration-dept-recent-tenants"
                title="Recent Tenant Companies"
                subtitle="Latest tenant records and their current account status."
                bodyClassName=""
              >
                <RecordsTable
                  records={recentTenants}
                  emptyLabel="No tenant companies are available."
                  columns={[
                    {
                      label: "Company",
                      render: (tenant) => (
                        <span className="text-slate-900">
                          {tenant.companyName ||
                            tenant.name ||
                            "Tenant company"}
                        </span>
                      ),
                    },
                    {
                      label: "Code",
                      render: (tenant) =>
                        tenant.companyCode || tenant.id || "—",
                    },
                    {
                      label: "Created",
                      render: (tenant) => dateLabel(tenant.createdAt),
                    },
                    {
                      label: "Status",
                      render: (tenant) => (
                        <span
                          className={`rounded-md px-2 py-1 text-[9px] ${statusTone(tenant.status)}`}
                        >
                          {readableLabel(tenant.status)}
                        </span>
                      ),
                    },
                  ]}
                />
              </ChartCard>
              <ChartCard
                dataTour="administration-dept-recent-bookings"
                title="Recent Bookings"
                subtitle="Latest meeting-room bookings and confirmation status."
                bodyClassName=""
              >
                <RecordsTable
                  records={recentBookings}
                  emptyLabel="No bookings are available."
                  columns={[
                    {
                      label: "Booked by",
                      render: (booking) => (
                        <span className="text-slate-900">
                          {booking.bookedByName ||
                            booking.clientName ||
                            "Guest"}
                        </span>
                      ),
                    },
                    {
                      label: "Room",
                      render: (booking) =>
                        booking.roomName ||
                        booking.resourceName ||
                        "Not recorded",
                    },
                    {
                      label: "Booking date",
                      render: (booking) =>
                        dateLabel(
                          booking.date ||
                            booking.startDate ||
                            booking.createdAt,
                        ),
                    },
                    {
                      label: "Status",
                      render: (booking) => (
                        <span
                          className={`rounded-md px-2 py-1 text-[9px] ${statusTone(booking.status)}`}
                        >
                          {readableLabel(booking.status)}
                        </span>
                      ),
                    },
                  ]}
                />
              </ChartCard>
            </div>
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <ChartCard
                dataTour="administration-dept-resource-directory"
                title="Resource Directory"
                subtitle="Recently added resources and current availability status."
                bodyClassName=""
              >
                <RecordsTable
                  records={recentResources}
                  emptyLabel="No resources are available."
                  columns={[
                    {
                      label: "Resource",
                      render: (resource) => (
                        <span className="text-slate-900">
                          {resource.name || resource.resourceCode || "Resource"}
                        </span>
                      ),
                    },
                    {
                      label: "Category",
                      render: (resource) =>
                        resource.resourceCategory ||
                        resource.type ||
                        "Not recorded",
                    },
                    {
                      label: "Assignment",
                      render: (resource) =>
                        resource.assignedTenantCompanyName ||
                        (resource.currentlyBooked ? "Booked" : "Available"),
                    },
                    {
                      label: "Status",
                      render: (resource) => (
                        <span
                          className={`rounded-md px-2 py-1 text-[9px] ${statusTone(resource.status || "Active")}`}
                        >
                          {readableLabel(resource.status || "Active")}
                        </span>
                      ),
                    },
                  ]}
                />
              </ChartCard>
              <ChartCard
                dataTour="administration-dept-recent-printouts"
                title="Recent Printout Requests"
                subtitle="Latest internal and tenant print jobs in the Administration queue."
                bodyClassName=""
              >
                <RecordsTable
                  records={recentPrintouts}
                  emptyLabel="No printout requests are available."
                  columns={[
                    {
                      label: "Request",
                      render: (request) => (
                        <span className="text-slate-900">
                          {request.title ||
                            request.requestCode ||
                            "Printout request"}
                        </span>
                      ),
                    },
                    {
                      label: "Requested by",
                      render: (request) =>
                        request.requestedByName ||
                        request.tenantCompanyName ||
                        "Not recorded",
                    },
                    {
                      label: "Copies",
                      render: (request) => request.copies || 1,
                    },
                    {
                      label: "Status",
                      render: (request) => (
                        <span
                          className={`rounded-md px-2 py-1 text-[9px] ${statusTone(request.status)}`}
                        >
                          {readableLabel(request.status)}
                        </span>
                      ),
                    },
                  ]}
                />
              </ChartCard>
            </div>
          </>
        ) : null}
      </PageFrame>
    </div>
  );
}
