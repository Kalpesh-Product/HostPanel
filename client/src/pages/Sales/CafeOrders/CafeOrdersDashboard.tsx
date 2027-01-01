import { useEffect, useMemo, useState, type ReactNode } from "react";
import ReactApexChart from "react-apexcharts";
import {
  AlertTriangle,
  Armchair,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  ChefHat,
  Clock3,
  Receipt,
  TrendingUp,
  Users,
} from "lucide-react";
import DonutChart from "@/pages/Dashboard/FrontendDashboard/dashboard/InsightDonutChart";
import PageShell from "../../../components/page/PageShell";
import HeroBanner from "../../../components/page/HeroBanner";
import MetricCardGrid, { type MetricCard } from "../../../components/page/MetricCardGrid";
import ModuleGridSection from "../../../components/page/ModuleGridSection";
import cafeBannerImage from "../../../assets/cafe-banner.jpg";
import useWorkspacePreferences from "../../../hooks/useWorkspacePreferences";
import { getStoredUser } from "../../../lib/auth-session";
import UnitScopeSelector, { unitScopeQueryParam, type UnitScope } from "../../../components/UnitScopeSelector";
import { formatWorkspaceCurrency } from "../../../lib/workspaceLocalization";
import {
  getCafeAnalytics,
  getCafeOrders,
  getCafeReservations,
  getCafeTables,
  type CafeOrder,
  type CafeReservation,
  type CafeTable,
} from "../../../services/cafe";

type CafeAnalytics = {
  summary?: { revenue?: number; billedOrders?: number; averageBill?: number };
  topItems?: Array<{ menuItemId: string; name: string; quantity: number; revenue: number }>;
  peakHours?: Array<{ hour: number; orders: number; revenue: number }>;
  daily?: Array<{ date: string; orders: number; revenue: number }>;
};

const localDateInput = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

const toList = <T,>(response: any): T[] => {
  const payload = response?.data?.data ?? response?.data ?? response;
  return Array.isArray(payload) ? payload : [];
};

const hourLabel = (hour: number) => {
  const normalized = Number(hour) || 0;
  const suffix = normalized >= 12 ? "PM" : "AM";
  const display = normalized % 12 || 12;
  return `${display} ${suffix}`;
};

const dateLabel = (value?: string | null) => {
  if (!value) return "Not recorded";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not recorded";
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

const statusClass = (status?: string) => {
  const value = String(status || "").toLowerCase();
  if (value === "paid" || value === "served") return "bg-emerald-50 text-emerald-700";
  if (value === "ready") return "bg-violet-50 text-violet-700";
  if (value === "preparing") return "bg-amber-50 text-amber-700";
  if (value === "cancelled") return "bg-red-50 text-red-700";
  return "bg-blue-50 text-blue-700";
};

function SectionCard({
  title,
  subtitle,
  bodyClassName = "p-3 sm:p-5",
  dataTour,
  children,
}: {
  title: string;
  subtitle: string;
  bodyClassName?: string;
  dataTour?: string;
  children: ReactNode;
}) {
  return (
    <section data-tour={dataTour} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="border-b border-slate-100 px-4 py-3 sm:px-5 sm:py-4">
        <h2 className="text-[11px] font-pmedium uppercase tracking-[0.08em] text-[#1E3D73]">{title}</h2>
        <p className="mt-1 text-[11px] text-slate-500">{subtitle}</p>
      </div>
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

export default function CafeOrdersDashboard() {
  const workspacePreferences = useWorkspacePreferences();
  const [tables, setTables] = useState<CafeTable[]>([]);
  const [openOrders, setOpenOrders] = useState<CafeOrder[]>([]);
  const [historyOrders, setHistoryOrders] = useState<CafeOrder[]>([]);
  const [reservations, setReservations] = useState<CafeReservation[]>([]);
  const [analytics, setAnalytics] = useState<CafeAnalytics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const user = useMemo(() => getStoredUser(), []);
  const role = String(user?.workspaceMembership?.role || user?.role || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  const isFounderScope = role === "owner" || role === "founder" || role === "super_admin";
  const [unitScope, setUnitScope] = useState<UnitScope>("current");
  const scopeParams = useMemo(
    () => isFounderScope ? unitScopeQueryParam(unitScope) : {},
    [isFounderScope, unitScope],
  );

  const formatCurrency = (value = 0) =>
    formatWorkspaceCurrency(Number(value || 0), workspacePreferences.currency, { maximumFractionDigits: 0 });

  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([
      getCafeTables(scopeParams),
      getCafeOrders({ scope: "open", ...scopeParams }),
      getCafeOrders({ scope: "history", ...scopeParams }),
      getCafeReservations(localDateInput(), scopeParams),
      getCafeAnalytics(30, scopeParams),
    ]).then((results) => {
      if (cancelled) return;
      const [tablesResult, openResult, historyResult, reservationsResult, analyticsResult] = results;
      if (tablesResult.status === "fulfilled") setTables(toList<CafeTable>(tablesResult.value));
      if (openResult.status === "fulfilled") setOpenOrders(toList<CafeOrder>(openResult.value));
      if (historyResult.status === "fulfilled") setHistoryOrders(toList<CafeOrder>(historyResult.value));
      if (reservationsResult.status === "fulfilled") setReservations(toList<CafeReservation>(reservationsResult.value));
      if (analyticsResult.status === "fulfilled") setAnalytics(analyticsResult.value?.data?.data || null);
      if (results.some((result) => result.status === "rejected")) {
        setLoadError("Some café order data could not be refreshed.");
      }
      setIsLoading(false);
    });
    return () => { cancelled = true; };
  }, [scopeParams]);

  const paidOrders = historyOrders.filter((order) => order.status === "Paid");
  const orderStatuses = useMemo(() => {
    const labels = ["Placed", "Preparing", "Ready", "Served", "Paid", "Cancelled"];
    return labels.map((label) => ({
      label,
      value: [...openOrders, ...historyOrders].filter((order) => order.status === label).length,
    })).filter((item) => item.value > 0);
  }, [openOrders, historyOrders]);

  const paymentMix = useMemo(() => {
    const counts = new Map<string, number>();
    paidOrders.forEach((order) => {
      const method = String(order.paymentMethod || "Not recorded").trim() || "Not recorded";
      counts.set(method, (counts.get(method) || 0) + 1);
    });
    return [...counts.entries()].map(([label, value]) => ({ label, value }));
  }, [paidOrders]);

  const recentOrders = useMemo(
    () => [...openOrders, ...historyOrders]
      .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime())
      .slice(0, 8),
    [openOrders, historyOrders],
  );

  const activeTables = tables.filter((table) => table.isActive).length;
  const occupiedTables = new Set(openOrders.map((order) => String(order.tableId || "")).filter(Boolean)).size;
  const kitchenOrders = openOrders.filter((order) => ["Placed", "Preparing"].includes(order.status)).length;
  const readyOrders = openOrders.filter((order) => order.status === "Ready").length;
  const confirmedReservations = reservations.filter((reservation) => reservation.status === "Confirmed").length;

  const occupancyRate = activeTables ? Math.round((occupiedTables / activeTables) * 100) : 0;
  const openShare = (value: number) => (openOrders.length ? Math.round((value / openOrders.length) * 100) : 0);

  const modules = [
    { id: "live", title: "Live Tables", description: "Take table orders and track service status", icon: Armchair, color: "#2563EB", meta: `${occupiedTables} occupied · ${readyOrders} ready` },
    { id: "reservations", title: "Reservations", description: "Review arrivals and seat reserved guests", icon: CalendarClock, color: "#4F46E5", meta: `${confirmedReservations} confirmed today` },
    { id: "insights", title: "Insights", description: "Monitor sales, demand, and popular items", icon: BarChart3, color: "#7C3AED", meta: `${analytics?.summary?.billedOrders || 0} settled in 30 days` },
    { id: "history", title: "Order History", description: "Review settled and cancelled café orders", icon: Receipt, color: "#0F766E", meta: `${historyOrders.length} historical orders` },
  ];

  const metricCards: MetricCard[] = [
    { label: "Active tables", value: activeTables, note: `${occupiedTables} currently occupied`, badge: `${occupancyRate}% occupied`, progress: occupancyRate, icon: Armchair, tone: "blue" },
    { label: "Open orders", value: openOrders.length, note: "Across live tables", badge: openOrders.length ? "Live" : "Clear", progress: openOrders.length ? 100 : 0, icon: Receipt, tone: "amber" },
    { label: "In kitchen", value: kitchenOrders, note: "Placed or preparing", badge: kitchenOrders ? "Cooking" : "Clear", progress: openShare(kitchenOrders), icon: ChefHat, tone: "amber" },
    { label: "Ready", value: readyOrders, note: "Awaiting service", badge: readyOrders ? "Awaiting pickup" : "Clear", progress: openShare(readyOrders), icon: Clock3, tone: "violet" },
    { label: "Reservations", value: confirmedReservations, note: "Confirmed today", badge: confirmedReservations ? "Confirmed" : "None", progress: confirmedReservations ? 100 : 0, icon: Users, tone: "cyan" },
    { label: "Revenue", value: formatCurrency(analytics?.summary?.revenue || 0), note: "Last 30 days", badge: "30-day", progress: analytics?.summary?.revenue ? 100 : 0, icon: TrendingUp, tone: "emerald" },
    { label: "Bills settled", value: analytics?.summary?.billedOrders || 0, note: "Last 30 days", badge: "Settled", progress: analytics?.summary?.billedOrders ? 100 : 0, icon: CheckCircle2, tone: "emerald" },
    { label: "Average bill", value: formatCurrency(analytics?.summary?.averageBill || 0), note: "Settled orders", badge: "Avg", progress: analytics?.summary?.averageBill ? 100 : 0, icon: Receipt, tone: "violet" },
  ];

  const dailyCategories = (analytics?.daily || []).map((item) =>
    dateLabel(item.date).replace(/ \d{4}$/, ""),
  );

  const orderTrendOptions = {
    chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold" },
    plotOptions: { bar: { borderRadius: 4, columnWidth: "56%" } },
    dataLabels: { enabled: false },
    colors: ["#2563EB"],
    xaxis: { categories: dailyCategories },
    yaxis: { title: { text: "Orders" }, min: 0, forceNiceScale: true },
    grid: { borderColor: "#EEF2F7" },
    tooltip: { theme: "light" },
  };

  const revenueTrendOptions = {
    chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold" },
    dataLabels: { enabled: false },
    stroke: { width: 3, curve: "smooth" as const },
    colors: ["#10B981"],
    fill: {
      type: "gradient",
      gradient: { shadeIntensity: 1, opacityFrom: 0.3, opacityTo: 0.04, stops: [0, 95, 100] },
    },
    xaxis: { categories: dailyCategories },
    yaxis: {
      title: { text: "Revenue" },
      min: 0,
      labels: { formatter: (value: number) => formatCurrency(value) },
    },
    grid: { borderColor: "#EEF2F7" },
    tooltip: { y: { formatter: (value: number) => formatCurrency(value) } },
  };

  const peakOptions = {
    chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold" },
    plotOptions: { bar: { borderRadius: 4, columnWidth: "58%" } },
    dataLabels: { enabled: false },
    colors: ["#2563EB"],
    xaxis: { categories: (analytics?.peakHours || []).map((item) => hourLabel(item.hour)) },
    grid: { borderColor: "#EEF2F7" },
    tooltip: { theme: "light" },
  };

  const topItems = (analytics?.topItems || []).slice(0, 8);
  const topItemsOptions = {
    chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold" },
    plotOptions: { bar: { horizontal: true, borderRadius: 4, barHeight: "58%" } },
    dataLabels: { enabled: false },
    colors: ["#4F46E5"],
    xaxis: { categories: topItems.map((item) => item.name) },
    grid: { borderColor: "#EEF2F7" },
    tooltip: { theme: "light" },
  };

  return (
    <PageShell>
      <div className="relative">
        {isFounderScope ? (
          <div data-tour="cafe-orders-dashboard-unit-scope" className="absolute right-6 top-5 z-10">
            <UnitScopeSelector value={unitScope} onChange={setUnitScope} variant="banner" />
          </div>
        ) : null}
        <HeroBanner
          tourId="cafe-orders-dashboard-banner"
          image={cafeBannerImage}
          titlePrimary="Cafe Orders"
          titleAccent="Dashboard"
          description="Live table service, reservations, kitchen flow, sales performance, and order history."
          tags={["Tables", "Kitchen", "Sales", "Reservations"]}
        />
      </div>

      {loadError && !isLoading ? <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] text-amber-800"><AlertTriangle size={16} />{loadError}</div> : null}

      {!isLoading ? <>
          <MetricCardGrid tourId="cafe-orders-dashboard-stats" columns={4} cards={metricCards} />

          <ModuleGridSection
            tourId="cafe-orders-dashboard-modules"
            title="Manage café order operations"
            description="Open a module to work with its dedicated café order view."
            items={modules.map((module) => {
              const Icon = module.icon;
              return {
                icon: <Icon size={19} />,
                title: module.title,
                route: `/common-modules/cafe-orders/list?tab=${module.id}`,
                description: module.description,
                color: module.color,
                meta: module.meta,
                state: { moduleTitle: module.title },
              };
            })}
          />

          <div className="flex flex-col gap-4">
            <SectionCard dataTour="cafe-orders-dashboard-order-trend" title="Order trend" subtitle="Settled café order count across the last 30 days.">
              {(analytics?.daily || []).length ? <ReactApexChart type="bar" height={320} options={orderTrendOptions} series={[{ name: "Orders", data: (analytics?.daily || []).map((item) => item.orders) }]} /> : <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">No settled-order trend recorded yet.</div>}
            </SectionCard>
            <SectionCard dataTour="cafe-orders-dashboard-revenue-trend" title="Revenue trend" subtitle="Revenue collected from settled café orders across the last 30 days.">
              {(analytics?.daily || []).length ? <ReactApexChart type="area" height={320} options={revenueTrendOptions} series={[{ name: "Revenue", data: (analytics?.daily || []).map((item) => item.revenue) }]} /> : <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">No café revenue trend recorded yet.</div>}
            </SectionCard>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <SectionCard dataTour="cafe-orders-dashboard-status" title="Order status" subtitle="Current operational and historical order distribution.">
              {orderStatuses.length ? <DonutChart centerLabel="Orders" labels={orderStatuses.map((item) => item.label)} series={orderStatuses.map((item) => item.value)} colors={["#2563EB", "#F59E0B", "#7C3AED", "#10B981", "#0F766E", "#EF4444"]} tooltipValue={orderStatuses.map((item) => `${item.value} orders`)} wrapLabels /> : <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">No order-status data yet.</div>}
            </SectionCard>
            <SectionCard dataTour="cafe-orders-dashboard-payments" title="Payment methods" subtitle="How settled café bills were collected.">
              {paymentMix.length ? <DonutChart centerLabel="Bills" labels={paymentMix.map((item) => item.label)} series={paymentMix.map((item) => item.value)} colors={["#2563EB", "#10B981", "#7C3AED", "#F59E0B", "#64748B"]} tooltipValue={paymentMix.map((item) => `${item.value} bills`)} wrapLabels /> : <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">No payment-method data yet.</div>}
            </SectionCard>
          </div>

          <div className="flex flex-col gap-4">
            <SectionCard dataTour="cafe-orders-dashboard-peak" title="Peak order hours" subtitle="Settled bills grouped by the hour they were completed.">
              {(analytics?.peakHours || []).length ? <ReactApexChart type="bar" height={320} options={peakOptions} series={[{ name: "Orders", data: (analytics?.peakHours || []).map((item) => item.orders) }]} /> : <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">No hourly order demand recorded yet.</div>}
            </SectionCard>
            <SectionCard dataTour="cafe-orders-dashboard-top-items" title="Top-selling items" subtitle="Highest-volume menu items across settled bills.">
              {topItems.length ? <ReactApexChart type="bar" height={320} options={topItemsOptions} series={[{ name: "Quantity sold", data: topItems.map((item) => item.quantity) }]} /> : <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">No item-sales data recorded yet.</div>}
            </SectionCard>
          </div>

          <SectionCard dataTour="cafe-orders-dashboard-recent" title="Recent orders" subtitle="Latest live, settled, and cancelled café orders." bodyClassName="max-h-[390px] overflow-y-auto p-0 max-lg:max-h-none">
            <table className="phone-cards w-full table-fixed border-collapse text-left">
              <thead className="sticky top-0 z-10 bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500"><tr><th className="w-[16%] px-5 py-3">Order</th><th className="w-[21%] px-5 py-3">Table / customer</th><th className="w-[18%] px-5 py-3">Waiter</th><th className="w-[17%] px-5 py-3">Created</th><th className="w-[14%] px-5 py-3">Total</th><th className="w-[14%] px-5 py-3">Status</th></tr></thead>
              <tbody className="divide-y divide-slate-100 text-[11px]">
                {recentOrders.length ? recentOrders.map((order) => <tr key={order._id} className="hover:bg-slate-50/70"><td data-label="Order" className="truncate px-5 py-3 font-pmedium text-slate-900">#{order.orderNumber}</td><td data-label="Table / customer" className="truncate px-5 py-3 text-slate-600">{order.tableLabel || order.customerName || "Table order"}</td><td data-label="Waiter" className="truncate px-5 py-3 text-slate-600">{order.waiterName || "Not recorded"}</td><td data-label="Created" className="truncate px-5 py-3 text-slate-600">{dateLabel(order.createdAt)}</td><td data-label="Total" className="truncate px-5 py-3 font-pmedium text-slate-900">{formatCurrency(order.total)}</td><td data-label="Status" className="px-5 py-3"><span className={`inline-flex rounded-full px-2.5 py-1 text-[9px] font-pmedium uppercase tracking-wide ${statusClass(order.status)}`}>{order.status}</span></td></tr>) : <tr><td colSpan={6} className="px-5 py-12 text-center text-[11px] text-slate-500">No café orders recorded yet.</td></tr>}
              </tbody>
            </table>
          </SectionCard>
        </> : <div className="flex min-h-[300px] items-center justify-center text-[11px] text-slate-500">Loading café order dashboard...</div>}
    </PageShell>
  );
}
