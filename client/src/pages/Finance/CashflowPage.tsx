import FinanceWorkingPageScope, { type FinanceWorkingPageProps } from "./FinanceWorkingPageScope";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  CalendarDays,
  Clock,
  Download,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import PageFrame from "@/components/Pages/PageFrame";
import DataTable from "@/components/page/DataTable";
import MetricCardGrid from "@/components/page/MetricCardGrid";
import ModuleHeader from "@/components/page/ModuleHeader";
import { financeShare } from "./FinanceModuleDashboardShared";
import { TablePageSkeleton } from "@/components/ui/Skeleton";
import { exportRowsAsCsv, type ExportColumn } from "@/utils/exportTable";
import useWorkspacePreferences from "@/hooks/useWorkspacePreferences";
import { formatWorkspaceCurrency } from "@/lib/workspaceLocalization";
import { getFinanceCashflow, getFinancePaymentCalendar } from "@/services/financeOps";
import FilterSelect from "@/components/page/FilterSelect";

/**
 * Cashflow + payment calendar.
 *
 * This is a READ model over ledgers that already exist: the append-only income
 * ledger (money in), landlord rent payments, payroll disbursements, statutory
 * deposits and closed department expenses (money out). Nothing here writes
 * money, so a wrong number can never move funds — and no figure is invented:
 * there is deliberately no "runway", because HostPanel has no bank-balance
 * model, so monthly burn is reported instead of a fabricated months-left.
 *
 * The calendar is the operational half: every open due date (tenant rent in;
 * landlord rent, statutory, vendor bills out) on one timeline, so "what leaves
 * the bank this week" is one screen instead of four.
 */

type Tab = "cashflow" | "calendar";

const todayInput = () => new Date().toISOString().slice(0, 10);

const addDaysInput = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
};

const errorMessage = (error: any, fallback: string) =>
  error?.response?.data?.message || error?.message || fallback;

function DirectionPill({ direction }: { direction: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[9px] font-pmedium uppercase tracking-wider ${
        direction === "in" ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"
      }`}
    >
      {direction === "in" ? <ArrowDownRight size={10} /> : <ArrowUpRight size={10} />}
      {direction === "in" ? "In" : "Out"}
    </span>
  );
}

export default function CashflowPage() {
  return <FinanceWorkingPageScope>{(scope) => <CashflowPageContent {...scope} />}</FinanceWorkingPageScope>;
}

function CashflowPageContent({ workspaceId, unitSelector }: FinanceWorkingPageProps) {
  const preferences = useWorkspacePreferences();
  const money = (value: number) =>
    formatWorkspaceCurrency(Number(value || 0), preferences.currency, { maximumFractionDigits: 0 });

  // Reached directly as its own page (e.g. /cashflow/calendar) from a dashboard
  // card or a notification: the tab bar is hidden and the tab is locked to the
  // URL segment. Cashflow keeps opening on its own summary otherwise.
  const SECTION_TO_TAB: Record<string, Tab> = { ledger: "cashflow", calendar: "calendar" };
  const BY_UNIT_SECTION = "by-unit";
  const { section: routeSection } = useParams<{ section?: string }>();
  const routeTab = routeSection ? SECTION_TO_TAB[routeSection] : undefined;
  // The cash-out-by-unit report is its own page even though it reads the same
  // cashflow payload; it is not a tab, so it has no entry in SECTION_TO_TAB.
  const isByUnit = routeSection === BY_UNIT_SECTION;
  const isDedicatedRoute = Boolean(routeTab) || isByUnit;
  const [tab, setTab] = useState<Tab>(routeTab ?? "cashflow");
  useEffect(() => {
    if (routeTab) setTab(routeTab);
  }, [routeTab]);
  const [months, setMonths] = useState(6);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const [rows, setRows] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [byUnit, setByUnit] = useState<any[]>([]);

  const [from, setFrom] = useState(todayInput());
  const [to, setTo] = useState(addDaysInput(45));
  const [events, setEvents] = useState<any[]>([]);
  const [calendarSummary, setCalendarSummary] = useState<any>({});
  const [eventSearch, setEventSearch] = useState("");

  const loadCashflow = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const data: any = await getFinanceCashflow({ months }, workspaceId);
      setRows(Array.isArray(data?.rows) ? data.rows : []);
      setSummary(data?.summary || {});
      setByUnit(Array.isArray(data?.byUnit) ? data.byUnit : []);
    } catch (loadError: any) {
      setError(errorMessage(loadError, "Could not load cashflow."));
    } finally {
      setIsLoading(false);
    }
  }, [months, workspaceId]);

  const loadCalendar = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const data: any = await getFinancePaymentCalendar({ from, to }, workspaceId);
      setEvents(Array.isArray(data?.events) ? data.events : []);
      setCalendarSummary(data?.summary || {});
    } catch (loadError: any) {
      setError(errorMessage(loadError, "Could not load the payment calendar."));
    } finally {
      setIsLoading(false);
    }
  }, [from, to, workspaceId]);

  const load = useCallback(async () => {
    if (isByUnit || tab === "cashflow") await loadCashflow();
    else await loadCalendar();
  }, [isByUnit, tab, loadCashflow, loadCalendar]);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredEvents = useMemo(() => {
    const term = eventSearch.trim().toLowerCase();
    if (!term) return events;
    return events.filter((event) =>
      [event.title, event.party, event.category, event.status, event.periodLabel, event.dateLabel]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term)),
    );
  }, [events, eventSearch]);

  const cashCards = [
    {
      label: `Cash In (${months}m)`,
      value: money(Number(summary.totalIn || 0)),
      note: `${money(Number(summary.avgMonthlyIn || 0))} / month`,
      badge: "In",
      icon: TrendingUp,
      tone: "emerald" as const,
      progress: financeShare(
        Number(summary.totalIn || 0),
        Number(summary.totalIn || 0) + Number(summary.totalOut || 0),
      ),
    },
    {
      label: `Cash Out (${months}m)`,
      value: money(Number(summary.totalOut || 0)),
      note: `${money(Number(summary.avgMonthlyOut || 0))} / month burn`,
      badge: "Out",
      icon: TrendingDown,
      tone: "rose" as const,
      progress: financeShare(
        Number(summary.totalOut || 0),
        Number(summary.totalIn || 0) + Number(summary.totalOut || 0),
      ),
    },
    {
      label: "Net Movement",
      value: money(Number(summary.net || 0)),
      note: summary.isCashPositive ? "Cash positive in this window" : "Cash negative in this window",
      badge: summary.isCashPositive ? "Positive" : "Negative",
      icon: Wallet,
      tone: summary.isCashPositive ? ("emerald" as const) : ("rose" as const),
      progress: financeShare(
        Math.abs(Number(summary.net || 0)),
        Number(summary.totalIn || 0) + Number(summary.totalOut || 0),
      ),
    },
    {
      label: "This Month Net",
      value: money(Number(summary.currentNet || 0)),
      note: `${money(Number(summary.currentInflow || 0))} in · ${money(Number(summary.currentOutflow || 0))} out`,
      badge: "This month",
      icon: Clock,
      tone: "blue" as const,
    },
  ];

  const unitTotalPaid = byUnit.reduce((sum, unit) => sum + Number(unit.amount || 0), 0);
  const unitPaymentCount = byUnit.reduce((sum, unit) => sum + Number(unit.count || 0), 0);
  const unitCards = [
    {
      label: `Total cash out (${months}m)`,
      value: money(unitTotalPaid),
      note: "Landlord rent actually paid",
      badge: "Paid",
      icon: TrendingDown,
      tone: "rose" as const,
    },
    {
      label: "Properties / units",
      value: String(byUnit.length),
      note: "Units with a payment in this window",
      badge: "Units",
      icon: Building2,
      tone: "blue" as const,
    },
    {
      label: "Payments",
      value: String(unitPaymentCount),
      note: "Individual rent disbursements",
      badge: "Count",
      icon: Wallet,
      tone: "amber" as const,
    },
  ];

  if (isLoading && !rows.length && !events.length) {
    return <TablePageSkeleton rows={6} columns={6} />;
  }

  // The URL section names the exact page, so the page title should match the
  // breadcrumb instead of repeating the module name on every sub-page.
  const pageTitle = isByUnit
    ? "Cash Out by Property / Unit"
    : isDedicatedRoute
      ? tab === "calendar"
        ? "Payment Calendar"
        : "Cashflow Ledger"
      : "Cashflow & Calendar";
  const pageSubtitle = isByUnit
    ? "Core Module | Landlord rent actually paid, grouped by the unit on the agreement"
    : isDedicatedRoute
      ? tab === "calendar"
        ? "Core Module | Every open due date on one timeline"
        : "Core Module | Money in vs money out, month by month"
      : "Core Module | Money in vs money out each month, and every open due date on one timeline";

  const exportButton = (
    <button
      type="button"
      onClick={() => {
        const columns: ExportColumn[] = isByUnit
          ? [
              { header: "Unit / property", key: "label", width: 1.6 },
              { header: "Payments", key: "count", width: 1 },
              { header: "Paid", key: "amount", width: 1 },
            ]
          : [
              { header: "Month", key: "periodLabel", width: 1.2 },
              { header: "Inflow", key: "inflow", width: 1 },
              { header: "Outflow", key: "outflow", width: 1 },
              { header: "Net", key: "net", width: 1 },
              { header: "Landlord rent", key: "landlordRent", width: 1 },
              { header: "Payroll", key: "payroll", width: 1 },
              { header: "Expenses", key: "expenses", width: 1 },
              { header: "Statutory", key: "statutory", width: 1 },
            ];
        const exportRows = isByUnit
          ? byUnit.map((unit) => ({
              label: unit.label,
              count: unit.count,
              amount: unit.amount,
            }))
          : rows.map((row) => ({
              periodLabel: row.periodLabel,
              inflow: row.inflow,
              outflow: row.outflow,
              net: row.net,
              landlordRent: row.breakdown?.landlordRent ?? 0,
              payroll: row.breakdown?.payroll ?? 0,
              expenses: row.breakdown?.expenses ?? 0,
              statutory: row.breakdown?.statutory ?? 0,
            }));
        if (!exportRows.length) {
          toast.error("Nothing to export yet.");
          return;
        }
        exportRowsAsCsv(
          `${isByUnit ? "cash-out-by-unit" : "cashflow"}-${new Date().toISOString().slice(0, 10)}`,
          columns,
          exportRows,
        );
      }}
      data-tour="finance-export"
      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-slate-600 shadow-sm transition hover:border-blue-200 hover:text-blue-700"
    >
      <Download size={14} /> Export
    </button>
  );

  return (
    <div data-active-tab={tab} className="p-2 lg:p-2.5 min-h-full text-[#0F172A] font-sans text-[12px]">
      <PageFrame>
        <div className="flex flex-col gap-4">
          {/* ── Header ── */}
          <ModuleHeader
            tourId="finance-cashflow-page-header"
            icon={isByUnit ? Building2 : tab === "calendar" ? CalendarDays : TrendingUp}
            title={pageTitle}
            subtitle={pageSubtitle}
            actions={
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              {unitSelector}
              {exportButton}
            </div>
            }
          />

          {error ? (
            <div className="flex items-center justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-pmedium text-rose-700">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => void load()}
                className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-[10px] font-pmedium uppercase tracking-wider text-rose-700"
              >
                Retry
              </button>
            </div>
          ) : null}

          {/* ── Tabs (hidden when a dashboard card routes straight into a section) ── */}
          <div
            data-tour="finance-cashflow-page-tabs"
            className={
              isDedicatedRoute
                ? "hidden"
                : "overflow-x-auto overscroll-x-contain rounded-2xl border border-slate-100 bg-white p-1 shadow-sm [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            }
          >
            <div className="flex w-full min-w-max flex-nowrap gap-1.5" role="tablist" aria-label="Cashflow sections">
              {[
                { key: "cashflow" as Tab, label: "Cashflow", icon: TrendingUp },
                { key: "calendar" as Tab, label: "Payment Calendar", icon: CalendarDays },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="tab"
                    aria-selected={tab === item.key}
                    onClick={() => setTab(item.key)}
                    className={`flex min-w-[8.5rem] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2 text-[10px] font-pmedium uppercase tracking-widest transition-all sm:min-w-[10rem] ${
                      tab === item.key
                        ? "bg-[#2563EB] text-white shadow-sm"
                        : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                  >
                    <Icon size={14} className="shrink-0" />
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* ── Stats ── */}
          <MetricCardGrid
            tourId="finance-cashflow-page-stats"
            columns={isByUnit ? 3 : 4}
            cards={
              isByUnit
                ? unitCards
                : tab === "cashflow"
                  ? cashCards
                  : [
                      {
                        label: "Incoming Due",
                        value: money(Number(calendarSummary.inflowDue || 0)),
                        note: "Tenant rent in this window",
                        badge: "In",
                        icon: ArrowDownRight,
                        tone: "emerald" as const,
                      },
                      {
                        label: "Outgoing Due",
                        value: money(Number(calendarSummary.outflowDue || 0)),
                        note: "Rent, statutory, vendor bills",
                        badge: "Out",
                        icon: ArrowUpRight,
                        tone: "rose" as const,
                      },
                      {
                        label: "Net Due",
                        value: money(Number(calendarSummary.net || 0)),
                        note: "Incoming minus outgoing",
                        badge: Number(calendarSummary.net || 0) >= 0 ? "Positive" : "Negative",
                        icon: Wallet,
                        tone: "blue" as const,
                      },
                      {
                        label: "Overdue",
                        value: money(Number(calendarSummary.overdueAmount || 0)),
                        note: `${calendarSummary.overdueCount ?? 0} items past due`,
                        badge: Number(calendarSummary.overdueCount || 0) ? "Late" : "Clear",
                        icon: AlertTriangle,
                        tone: "amber" as const,
                      },
                    ]
            }
          />

          {/* ── Cashflow by month ── */}
          {tab === "cashflow" && !isByUnit ? (
            <DataTable
              tableTourId="finance-cashflow-page-records"
              rows={rows}
              rowKey={(row) => String(row.periodKey)}
              pageSize={12}
              emptyText="No movement in this window yet. Cashflow fills in as rent, payroll, statutory deposits and expenses are recorded."
              toolbarTourId="finance-cashflow-page-filters"
              filters={
                <FilterSelect
                  aria-label="Filter by reporting window"
                  value={months}
                  onChange={(event) => setMonths(Number(event.target.value))}
                >
                  <option value={3}>Last 3 months</option>
                  <option value={6}>Last 6 months</option>
                  <option value={12}>Last 12 months</option>
                </FilterSelect>
              }
              columns={[
                {
                  key: "month",
                  header: "Month",
                  className: "font-pmedium text-slate-900",
                  render: (row) => row.periodLabel,
                },
                {
                  key: "in",
                  header: "In",
                  className: "text-right text-emerald-700",
                  render: (row) => money(row.inflow),
                },
                {
                  key: "out",
                  header: "Out",
                  className: "text-right text-rose-600",
                  render: (row) => money(row.outflow),
                },
                {
                  key: "net",
                  header: "Net",
                  className: "text-right font-pmedium",
                  render: (row) => (
                    <span className={row.net >= 0 ? "text-emerald-700" : "text-rose-600"}>
                      {money(row.net)}
                    </span>
                  ),
                },
                {
                  key: "landlordRent",
                  header: "Landlord rent",
                  className: "text-right",
                  render: (row) => money(row.breakdown?.landlordRent || 0),
                },
                {
                  key: "payroll",
                  header: "Payroll",
                  className: "text-right",
                  render: (row) => money(row.breakdown?.payroll || 0),
                },
                {
                  key: "vendorBills",
                  header: "Vendor bills",
                  className: "text-right",
                  render: (row) => money(row.breakdown?.expenses || 0),
                },
                {
                  key: "statutory",
                  header: "Statutory",
                  className: "text-right",
                  render: (row) => money(row.breakdown?.statutory || 0),
                },
              ]}
            />
          ) : null}

          {/* ── Cash out by property / unit ── */}
          {isByUnit ? (
            <DataTable
              tableTourId="finance-cashflow-page-units"
              rows={byUnit}
              rowKey={(unit) => String(unit.label)}
              pageSize={15}
              emptyText="No landlord rent paid in this window. Record a payment in Landlord Payables to populate this."
              toolbarTourId="finance-cashflow-page-filters"
              filters={
                <FilterSelect
                  aria-label="Filter by reporting window"
                  value={months}
                  onChange={(event) => setMonths(Number(event.target.value))}
                >
                  <option value={3}>Last 3 months</option>
                  <option value={6}>Last 6 months</option>
                  <option value={12}>Last 12 months</option>
                </FilterSelect>
              }
              columns={[
                {
                  key: "unit",
                  header: "Unit / property",
                  className: "font-pmedium text-slate-900",
                  render: (unit) => unit.label,
                },
                {
                  key: "payments",
                  header: "Payments",
                  className: "text-right",
                  render: (unit) => unit.count,
                },
                {
                  key: "paid",
                  header: "Paid",
                  className: "text-right font-pmedium text-slate-900",
                  render: (unit) => money(unit.amount),
                },
              ]}
            />
          ) : null}

          {/* ── Payment calendar ── */}
          {tab === "calendar" ? (
            <DataTable
              tableTourId="finance-cashflow-page-calendar"
              searchTourId="finance-cashflow-page-search"
              rows={filteredEvents}
              rowKey={(event) => String(event.id)}
              pageSize={15}
              emptyText="Nothing due in this window. Widen the dates, or raise this month's rent in Landlord Payables."
              searchValue={eventSearch}
              onSearchChange={setEventSearch}
              searchPlaceholder="Search party, category, reference..."
              toolbarTourId="finance-cashflow-page-filters"
              filters={
                <div className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-[11px] font-pmedium text-slate-600 transition focus-within:border-[#2563EB] focus-within:ring-2 focus-within:ring-inset focus-within:ring-[#2563EB]/20">
                  <input
                    type="date"
                    aria-label="Start date"
                    value={from}
                    onChange={(event) => setFrom(event.target.value)}
                    className="bg-transparent text-[11px] font-pmedium outline-none"
                  />
                  <span className="text-slate-400">→</span>
                  <input
                    type="date"
                    aria-label="End date"
                    value={to}
                    onChange={(event) => setTo(event.target.value)}
                    className="bg-transparent text-[11px] font-pmedium outline-none"
                  />
                </div>
              }
              columns={[
                {
                  key: "due",
                  header: "Due date",
                  render: (event) => (
                    <div>
                      <p className="font-pmedium text-slate-900">{event.dateLabel}</p>
                      {event.overdue ? (
                        <p className="text-[9px] uppercase tracking-wider text-rose-600">Overdue</p>
                      ) : null}
                    </div>
                  ),
                },
                {
                  key: "direction",
                  header: "Direction",
                  render: (event) => <DirectionPill direction={event.direction} />,
                },
                {
                  key: "category",
                  header: "Category",
                  render: (event) => event.category,
                },
                {
                  key: "party",
                  header: "Party",
                  render: (event) => (
                    <div>
                      <p className="truncate font-pmedium text-slate-900">{event.title}</p>
                      {event.party ? (
                        <p className="truncate text-[9px] uppercase tracking-wider text-slate-400">
                          {event.party}
                        </p>
                      ) : null}
                    </div>
                  ),
                },
                {
                  key: "period",
                  header: "Period",
                  render: (event) => event.periodLabel || "—",
                },
                {
                  key: "amount",
                  header: "Amount",
                  className: "text-right font-pmedium text-slate-900",
                  render: (event) => money(event.amount),
                },
                {
                  key: "status",
                  header: "Status",
                  render: (event) => event.status,
                },
              ]}
            />
          ) : null}
        </div>
      </PageFrame>
    </div>
  );
}
