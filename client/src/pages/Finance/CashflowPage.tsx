import { useCallback, useEffect, useState } from "react";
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
import { TablePageSkeleton } from "@/components/ui/Skeleton";
import { exportRowsAsCsv, type ExportColumn } from "@/utils/exportTable";
import useWorkspacePreferences from "@/hooks/useWorkspacePreferences";
import { formatWorkspaceCurrency } from "@/lib/workspaceLocalization";
import { getFinanceCashflow, getFinancePaymentCalendar } from "@/services/financeOps";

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

  const loadCashflow = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const data: any = await getFinanceCashflow({ months });
      setRows(Array.isArray(data?.rows) ? data.rows : []);
      setSummary(data?.summary || {});
      setByUnit(Array.isArray(data?.byUnit) ? data.byUnit : []);
    } catch (loadError: any) {
      setError(errorMessage(loadError, "Could not load cashflow."));
    } finally {
      setIsLoading(false);
    }
  }, [months]);

  const loadCalendar = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const data: any = await getFinancePaymentCalendar({ from, to });
      setEvents(Array.isArray(data?.events) ? data.events : []);
      setCalendarSummary(data?.summary || {});
    } catch (loadError: any) {
      setError(errorMessage(loadError, "Could not load the payment calendar."));
    } finally {
      setIsLoading(false);
    }
  }, [from, to]);

  const load = useCallback(async () => {
    if (isByUnit || tab === "cashflow") await loadCashflow();
    else await loadCalendar();
  }, [isByUnit, tab, loadCashflow, loadCalendar]);

  useEffect(() => {
    void load();
  }, [load]);

  const cashCards = [
    {
      key: "in",
      label: `Cash In (${months}m)`,
      value: money(Number(summary.totalIn || 0)),
      sub: `${money(Number(summary.avgMonthlyIn || 0))} / month`,
      icon: TrendingUp,
      accent: "border-l-emerald-500",
      iconClass: "bg-emerald-50 text-emerald-600",
    },
    {
      key: "out",
      label: `Cash Out (${months}m)`,
      value: money(Number(summary.totalOut || 0)),
      sub: `${money(Number(summary.avgMonthlyOut || 0))} / month burn`,
      icon: TrendingDown,
      accent: "border-l-rose-500",
      iconClass: "bg-rose-50 text-rose-600",
    },
    {
      key: "net",
      label: "Net Movement",
      value: money(Number(summary.net || 0)),
      sub: summary.isCashPositive ? "Cash positive in this window" : "Cash negative in this window",
      icon: Wallet,
      accent: summary.isCashPositive ? "border-l-emerald-500" : "border-l-rose-500",
      iconClass: summary.isCashPositive ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600",
    },
    {
      key: "current",
      label: "This Month Net",
      value: money(Number(summary.currentNet || 0)),
      sub: `${money(Number(summary.currentInflow || 0))} in · ${money(Number(summary.currentOutflow || 0))} out`,
      icon: Clock,
      accent: "border-l-blue-500",
      iconClass: "bg-blue-50 text-blue-600",
    },
  ];

  const unitTotalPaid = byUnit.reduce((sum, unit) => sum + Number(unit.amount || 0), 0);
  const unitPaymentCount = byUnit.reduce((sum, unit) => sum + Number(unit.count || 0), 0);
  const unitCards = [
    {
      key: "paid",
      label: `Total cash out (${months}m)`,
      value: money(unitTotalPaid),
      sub: "Landlord rent actually paid",
      icon: TrendingDown,
      accent: "border-l-rose-500",
      iconClass: "bg-rose-50 text-rose-600",
    },
    {
      key: "units",
      label: "Properties / units",
      value: String(byUnit.length),
      sub: "Units with a payment in this window",
      icon: Building2,
      accent: "border-l-blue-500",
      iconClass: "bg-blue-50 text-blue-600",
    },
    {
      key: "payments",
      label: "Payments",
      value: String(unitPaymentCount),
      sub: "Individual rent disbursements",
      icon: Wallet,
      accent: "border-l-amber-500",
      iconClass: "bg-amber-50 text-amber-600",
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

  return (
    <div className="p-2 lg:p-2.5 min-h-full text-[#0F172A] font-sans text-[12px]">
      <PageFrame>
        <div className="flex flex-col gap-4">
          {/* ── Header ── */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-1.5">
            <div>
              <h2 className="text-title font-pmedium text-primary uppercase flex items-center gap-1.5">
                {pageTitle}
              </h2>
              <p className="text-xs font-pmedium text-slate-500 mt-1">{pageSubtitle}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              {tab === "cashflow" || isByUnit ? (
                <div className="flex items-center gap-2 bg-white border border-slate-200 px-4 py-2.5 rounded-xl shadow-sm">
                  <CalendarDays size={18} className="text-[#2563EB]" />
                  <select
                    value={months}
                    onChange={(event) => setMonths(Number(event.target.value))}
                    className="bg-transparent font-pmedium text-[#0F172A] outline-none cursor-pointer border-none text-xs"
                  >
                    <option value={3}>Last 3 months</option>
                    <option value={6}>Last 6 months</option>
                    <option value={12}>Last 12 months</option>
                  </select>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2 bg-white border border-slate-200 px-3 py-2.5 rounded-xl shadow-sm">
                    <input
                      type="date"
                      value={from}
                      onChange={(event) => setFrom(event.target.value)}
                      className="bg-transparent text-[11px] font-pmedium outline-none"
                    />
                    <span className="text-slate-400">→</span>
                    <input
                      type="date"
                      value={to}
                      onChange={(event) => setTo(event.target.value)}
                      className="bg-transparent text-[11px] font-pmedium outline-none"
                    />
                  </div>
                </>
              )}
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
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-slate-600 shadow-sm transition hover:border-blue-200 hover:text-blue-700"
              >
                <Download size={14} /> Export
              </button>
              <button
                type="button"
                onClick={() => void load()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-slate-600 shadow-sm transition hover:border-blue-200 hover:text-blue-700"
              >
                <RefreshCw size={14} /> Refresh
              </button>
            </div>
          </div>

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
          <div
            className={`grid gap-3 shrink-0 ${
              isByUnit ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-2 md:grid-cols-4"
            }`}
          >
            {(isByUnit
              ? unitCards
              : tab === "cashflow"
              ? cashCards
              : [
                  {
                    key: "inDue",
                    label: "Incoming Due",
                    value: money(Number(calendarSummary.inflowDue || 0)),
                    sub: "Tenant rent in this window",
                    icon: ArrowDownRight,
                    accent: "border-l-emerald-500",
                    iconClass: "bg-emerald-50 text-emerald-600",
                  },
                  {
                    key: "outDue",
                    label: "Outgoing Due",
                    value: money(Number(calendarSummary.outflowDue || 0)),
                    sub: "Rent, statutory, vendor bills",
                    icon: ArrowUpRight,
                    accent: "border-l-rose-500",
                    iconClass: "bg-rose-50 text-rose-600",
                  },
                  {
                    key: "netDue",
                    label: "Net Due",
                    value: money(Number(calendarSummary.net || 0)),
                    sub: "Incoming minus outgoing",
                    icon: Wallet,
                    accent: "border-l-blue-500",
                    iconClass: "bg-blue-50 text-blue-600",
                  },
                  {
                    key: "overdue",
                    label: "Overdue",
                    value: money(Number(calendarSummary.overdueAmount || 0)),
                    sub: `${calendarSummary.overdueCount ?? 0} items past due`,
                    icon: AlertTriangle,
                    accent: "border-l-amber-500",
                    iconClass: "bg-amber-50 text-amber-600",
                  },
                ]
            ).map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.key}
                  className={`bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm flex justify-between items-center transition-all hover:shadow-md border-l-4 ${card.accent}`}
                >
                  <div className="min-w-0">
                    <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">{card.label}</p>
                    <p className="mt-1 truncate text-[15px] font-pmedium text-slate-900">{card.value}</p>
                    <p className="mt-0.5 truncate text-[10px] text-slate-400">{card.sub}</p>
                  </div>
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${card.iconClass}`}>
                    <Icon size={18} />
                  </span>
                </div>
              );
            })}
          </div>

          {/* ── Cashflow by month ── */}
          {tab === "cashflow" && !isByUnit ? (
            <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[900px] border-collapse text-left">
                    <thead className="bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                      <tr>
                        <th className="px-5 py-3">Month</th>
                        <th className="px-3 py-3 text-right">In</th>
                        <th className="px-3 py-3 text-right">Out</th>
                        <th className="px-3 py-3 text-right">Net</th>
                        <th className="px-3 py-3 text-right">Landlord rent</th>
                        <th className="px-3 py-3 text-right">Payroll</th>
                        <th className="px-3 py-3 text-right">Vendor bills</th>
                        <th className="px-5 py-3 text-right">Statutory</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {rows.map((row) => (
                        <tr key={row.periodKey} className="text-[11px] text-slate-600 hover:bg-slate-50/60">
                          <td className="px-5 py-3 font-pmedium text-slate-900">{row.periodLabel}</td>
                          <td className="px-3 py-3 text-right text-emerald-700">{money(row.inflow)}</td>
                          <td className="px-3 py-3 text-right text-rose-600">{money(row.outflow)}</td>
                          <td
                            className={`px-3 py-3 text-right font-pmedium ${
                              row.net >= 0 ? "text-emerald-700" : "text-rose-600"
                            }`}
                          >
                            {money(row.net)}
                          </td>
                          <td className="px-3 py-3 text-right">{money(row.breakdown?.landlordRent || 0)}</td>
                          <td className="px-3 py-3 text-right">{money(row.breakdown?.payroll || 0)}</td>
                          <td className="px-3 py-3 text-right">{money(row.breakdown?.expenses || 0)}</td>
                          <td className="px-5 py-3 text-right">{money(row.breakdown?.statutory || 0)}</td>
                        </tr>
                      ))}
                      {!rows.length ? (
                        <tr>
                          <td colSpan={8} className="px-5 py-10 text-center text-[11px] text-slate-400">
                            No movement in this window yet. Cashflow fills in as rent, payroll, statutory deposits and expenses are recorded.
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
            </div>
          ) : null}

          {/* ── Cash out by property / unit ── */}
          {isByUnit ? (
            <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] border-collapse text-left">
                  <thead className="bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Unit / property</th>
                      <th className="px-3 py-3 text-right">Payments</th>
                      <th className="px-5 py-3 text-right">Paid</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {byUnit.map((unit) => (
                      <tr key={unit.label} className="text-[11px] text-slate-600 hover:bg-slate-50/60">
                        <td className="px-5 py-3 font-pmedium text-slate-900">{unit.label}</td>
                        <td className="px-3 py-3 text-right">{unit.count}</td>
                        <td className="px-5 py-3 text-right font-pmedium text-slate-900">{money(unit.amount)}</td>
                      </tr>
                    ))}
                    {!byUnit.length ? (
                      <tr>
                        <td colSpan={3} className="px-5 py-10 text-center text-[11px] text-slate-400">
                          No landlord rent paid in this window. Record a payment in Landlord Payables to populate this.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                  {byUnit.length ? (
                    <tfoot className="border-t border-slate-200 bg-slate-50/70 text-[11px]">
                      <tr>
                        <td className="px-5 py-3 font-pmedium uppercase tracking-wider text-slate-500">Total</td>
                        <td className="px-3 py-3 text-right font-pmedium text-slate-900">{unitPaymentCount}</td>
                        <td className="px-5 py-3 text-right font-pmedium text-slate-900">{money(unitTotalPaid)}</td>
                      </tr>
                    </tfoot>
                  ) : null}
                </table>
              </div>
            </div>
          ) : null}

          {/* ── Payment calendar ── */}
          {tab === "calendar" ? (
            <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] border-collapse text-left">
                  <thead className="bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Due date</th>
                      <th className="px-3 py-3">Direction</th>
                      <th className="px-3 py-3">Category</th>
                      <th className="px-3 py-3">Party</th>
                      <th className="px-3 py-3">Period</th>
                      <th className="px-3 py-3 text-right">Amount</th>
                      <th className="px-5 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {events.map((event) => (
                      <tr
                        key={event.id}
                        className={`text-[11px] hover:bg-slate-50/60 ${event.overdue ? "bg-rose-50/40" : ""}`}
                      >
                        <td className="px-5 py-3 whitespace-nowrap">
                          <p className="font-pmedium text-slate-900">{event.dateLabel}</p>
                          {event.overdue ? (
                            <p className="text-[9px] uppercase tracking-wider text-rose-600">Overdue</p>
                          ) : null}
                        </td>
                        <td className="px-3 py-3">
                          <DirectionPill direction={event.direction} />
                        </td>
                        <td className="px-3 py-3">{event.category}</td>
                        <td className="px-3 py-3">
                          <p className="truncate font-pmedium text-slate-900">{event.title}</p>
                          {event.party ? (
                            <p className="truncate text-[9px] uppercase tracking-wider text-slate-400">{event.party}</p>
                          ) : null}
                        </td>
                        <td className="px-3 py-3">{event.periodLabel || "—"}</td>
                        <td className="px-3 py-3 text-right font-pmedium text-slate-900">{money(event.amount)}</td>
                        <td className="px-5 py-3">{event.status}</td>
                      </tr>
                    ))}
                    {!events.length ? (
                      <tr>
                        <td colSpan={7} className="px-5 py-10 text-center text-[11px] text-slate-400">
                          Nothing due in this window. Widen the dates, or raise this month&apos;s rent in Landlord Payables.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </div>
      </PageFrame>
    </div>
  );
}
