import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  CalendarDays,
  CalendarClock,
  Clock,
  Landmark,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import MetricCardGrid from "@/components/page/MetricCardGrid";
import ModuleGridSection from "@/components/page/ModuleGridSection";
import DonutChart from "@/components/graphs/DonutChart";
import GroupedBarGraph from "@/components/graphs/GroupedBarGraph";
import useWorkspacePreferences from "@/hooks/useWorkspacePreferences";
import { formatWorkspaceCurrency } from "@/lib/workspaceLocalization";
import cashflowBannerImage from "@/assets/module-banners/accounting-finance-banner.png";
import { getStoredUser } from "@/lib/auth-session";
import UnitScopeSelector, {
  useUnitScopeOptions,
  type UnitScope,
} from "@/components/UnitScopeSelector";
import {
  DashboardBanner,
  DashboardSection,
} from "../Administration/AdministrationModuleDashboardShared";
import {
  FinanceDashboardEmpty,
  FinanceDashboardFrame,
  FinanceDashboardLoading,
  financeShare,
  financeUnitReads,
  formatDashboardDate,
  mergeFinanceMonths,
  numeric,
  prettyLabel,
  rows,
  sumFinanceSummaries,
  tagFinanceRows,
  type FinanceRow,
  type FinanceUnitRead,
} from "./FinanceModuleDashboardShared";
import { isFounderFinanceRole } from "./FinanceManagementWorkspaceDashboard";
import { getFinanceCashflow, getFinancePaymentCalendar } from "@/services/financeOps";

type CashflowDashboardData = {
  months: FinanceRow[];
  summary: FinanceRow;
  byUnit: FinanceRow[];
  events: FinanceRow[];
  calendarSummary: FinanceRow;
};

const EMPTY: CashflowDashboardData = {
  months: [],
  summary: {},
  byUnit: [],
  events: [],
  calendarSummary: {},
};

const todayInput = () => new Date().toISOString().slice(0, 10);

const addDaysInput = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
};

async function fetchCashflowDashboard(read: FinanceUnitRead): Promise<{
  unitName?: string;
  data: CashflowDashboardData;
  failed: boolean;
}> {
  const scoped = read.workspaceId ? { workspaceId: read.workspaceId } : {};
  const results = await Promise.allSettled([
    getFinanceCashflow({ months: 12, ...scoped }),
    getFinancePaymentCalendar({ from: todayInput(), to: addDaysInput(45), ...scoped }),
  ]);
  const payload = (index: number): FinanceRow =>
    results[index].status === "fulfilled"
      ? ((results[index] as PromiseFulfilledResult<any>).value || {})
      : {};
  const cashflowPayload = payload(0);
  const calendarPayload = payload(1);
  return {
    unitName: read.unitName,
    failed: results.some((result) => result.status === "rejected"),
    data: {
      months: rows(cashflowPayload.rows),
      summary: cashflowPayload.summary || {},
      byUnit: rows(cashflowPayload.byUnit),
      events: rows(calendarPayload.events),
      calendarSummary: calendarPayload.summary || {},
    },
  };
}

function mergeCashflowDashboards(
  perUnit: Array<{ unitName?: string; data: CashflowDashboardData }>,
): CashflowDashboardData {
  const single = perUnit.length === 1 ? perUnit[0].data : null;
  const summary = sumFinanceSummaries(perUnit.map((unit) => unit.data.summary));
  return {
    months:
      single?.months ??
      mergeFinanceMonths(perUnit.flatMap((unit) => unit.data.months)),
    summary: {
      ...summary,
      isCashPositive: numeric(summary.net) >= 0,
    },
    byUnit: perUnit.flatMap((unit) =>
      tagFinanceRows(unit.data.byUnit, unit.unitName),
    ),
    events: perUnit.flatMap((unit) =>
      tagFinanceRows(unit.data.events, unit.unitName),
    ),
    calendarSummary: sumFinanceSummaries(
      perUnit.map((unit) => unit.data.calendarSummary),
    ),
  };
}

/**
 * Cashflow & Payment Calendar workspace dashboard.
 *
 * Both sections of this module are read models over ledgers that already exist,
 * so nothing here can move money. The dashboard shows direction and mix for
 * twelve closed months plus the next 45 days of open due dates — the two
 * questions finance actually asks: "how did cash move" and "what leaves the
 * bank next".
 */
export default function CashflowWorkspaceDashboard() {
  const [data, setData] = useState<CashflowDashboardData>(EMPTY);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [unitScope, setUnitScope] = useState<UnitScope>("current");
  const { units: accessibleUnits, activeUnitId } = useUnitScopeOptions();
  const isFounder = isFounderFinanceRole(
    (getStoredUser() as any)?.workspaceMembership?.role ||
      (getStoredUser() as any)?.role,
  );
  const preferences = useWorkspacePreferences();
  const money = (value: number) =>
    formatWorkspaceCurrency(value, preferences.currency, {
      maximumFractionDigits: 0,
    });

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setLoadError("");
    const reads = financeUnitReads(
      unitScope,
      isFounder,
      accessibleUnits,
      activeUnitId,
    );
    Promise.all(reads.map((read) => fetchCashflowDashboard(read)))
      .then((perUnit) => {
        if (cancelled) return;
        setData(mergeCashflowDashboards(perUnit));
        if (perUnit.some((unit) => unit.failed)) {
          setLoadError(
            "Some cashflow records could not be refreshed. Available values are shown below.",
          );
        }
        setIsLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setData(EMPTY);
        setLoadError(
          "Cashflow records could not be refreshed. Available values are shown below.",
        );
        setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey, unitScope, isFounder, accessibleUnits.length, activeUnitId]);

  const refresh = useCallback(() => setRefreshKey((value) => value + 1), []);

  const outflowMix = useMemo(
    () => [
      {
        label: "Landlord rent",
        value: data.months.reduce(
          (sum, month) => sum + numeric(month.breakdown?.landlordRent),
          0,
        ),
      },
      {
        label: "Payroll",
        value: data.months.reduce(
          (sum, month) => sum + numeric(month.breakdown?.payroll),
          0,
        ),
      },
      {
        label: "Vendor bills",
        value: data.months.reduce(
          (sum, month) => sum + numeric(month.breakdown?.expenses),
          0,
        ),
      },
      {
        label: "Statutory",
        value: data.months.reduce(
          (sum, month) => sum + numeric(month.breakdown?.statutory),
          0,
        ),
      },
    ],
    [data.months],
  );

  const upcoming = useMemo(
    () =>
      [...data.events]
        .sort(
          (left, right) =>
            new Date(String(left.date || 0)).getTime() -
            new Date(String(right.date || 0)).getTime(),
        )
        .slice(0, 10),
    [data.events],
  );

  const chartOptions = {
    chart: { toolbar: { show: false }, fontFamily: "Poppins, sans-serif" },
    colors: ["#10B981", "#EF4444"],
    dataLabels: { enabled: false },
    grid: { borderColor: "#E2E8F0", strokeDashArray: 4 },
    plotOptions: { bar: { borderRadius: 5, columnWidth: "52%" } },
    xaxis: {
      categories: data.months.map((month) => String(month.periodLabel || "")),
      labels: {
        rotate: -30,
        style: { colors: "#64748B", fontSize: "10px" },
      },
    },
    yaxis: {
      labels: {
        style: { colors: "#64748B", fontSize: "10px" },
        formatter: (value: number) => money(value),
      },
    },
    tooltip: {
      shared: true,
      intersect: false,
      y: { formatter: (value: number) => money(value) },
    },
  };

  return (
    <FinanceDashboardFrame loadError={loadError} onRefresh={refresh}>
      <DashboardBanner
        dataTour="finance-cashflow-banner"
        title="Cashflow & Calendar"
        description="Money in against money out for the closed months, what is still owed in either direction, and every open due date for the next six weeks."
        tags={["Cash In / Out", "Burn", "Open Dues", "Payment Calendar"]}
        image={cashflowBannerImage}
        rightSlot={
          <UnitScopeSelector
            tourId="finance-unit-scope"
            value={unitScope}
            onChange={setUnitScope}
            variant="banner"
          />
        }
      />
      {isLoading ? (
        <FinanceDashboardLoading />
      ) : (
        <div className="mb-6">
          <MetricCardGrid
            tourId="finance-cashflow-stats"
            columns={4}
            cards={[
              {
                label: "Cash In (12m)",
                value: money(numeric(data.summary.totalIn)),
                note: `${money(numeric(data.summary.avgMonthlyIn))} a month`,
                badge: "Inflow",
                icon: TrendingUp,
                tone: "emerald",
                progress: financeShare(
                  numeric(data.summary.totalIn),
                  numeric(data.summary.totalIn) + numeric(data.summary.totalOut),
                ),
              },
              {
                label: "Cash Out (12m)",
                value: money(numeric(data.summary.totalOut)),
                note: `${money(numeric(data.summary.avgMonthlyOut))} monthly burn`,
                badge: "Outflow",
                icon: TrendingDown,
                tone: "rose",
                progress: financeShare(
                  numeric(data.summary.totalOut),
                  numeric(data.summary.totalIn) + numeric(data.summary.totalOut),
                ),
              },
              {
                label: "Net Movement",
                value: money(numeric(data.summary.net)),
                note: data.summary.isCashPositive
                  ? "Cash positive in this window"
                  : "Cash negative in this window",
                badge: data.summary.isCashPositive ? "Positive" : "Negative",
                icon: Wallet,
                tone: data.summary.isCashPositive ? "emerald" : "rose",
                progress: financeShare(
                  Math.abs(numeric(data.summary.net)),
                  Math.abs(numeric(data.summary.totalIn)) +
                    Math.abs(numeric(data.summary.totalOut)),
                ),
              },
              {
                label: "This Month Net",
                value: money(numeric(data.summary.currentNet)),
                note: `${money(numeric(data.summary.currentInflow))} in · ${money(numeric(data.summary.currentOutflow))} out`,
                badge: numeric(data.summary.currentNet) >= 0 ? "Positive" : "Negative",
                icon: Clock,
                tone: numeric(data.summary.currentNet) >= 0 ? "blue" : "rose",
                progress: financeShare(
                  Math.abs(numeric(data.summary.currentNet)),
                  numeric(data.summary.currentInflow) + numeric(data.summary.currentOutflow),
                ),
              },
              {
                label: "Receivables Outstanding",
                value: money(numeric(data.summary.receivablesOutstanding)),
                note: "Tenant rent still unpaid",
                badge: numeric(data.summary.receivablesOutstanding) ? "Due" : "Clear",
                icon: ArrowDownRight,
                tone: numeric(data.summary.receivablesOutstanding) ? "amber" : "emerald",
                progress: financeShare(
                  numeric(data.summary.receivablesOutstanding),
                  numeric(data.summary.totalIn),
                ),
              },
              {
                label: "Landlord Outstanding",
                value: money(numeric(data.summary.landlordOutstanding)),
                note: "Rent owed to property owners",
                badge: numeric(data.summary.landlordOutstanding) ? "Due" : "Clear",
                icon: Landmark,
                tone: numeric(data.summary.landlordOutstanding) ? "amber" : "emerald",
                progress: financeShare(
                  numeric(data.summary.landlordOutstanding),
                  numeric(data.summary.totalOut),
                ),
              },
              {
                label: "Due Out (45 days)",
                value: money(numeric(data.calendarSummary.outflowDue)),
                note: `${money(numeric(data.calendarSummary.inflowDue))} due in`,
                badge: "45 days",
                icon: CalendarClock,
                tone: "violet",
                progress: financeShare(
                  numeric(data.calendarSummary.outflowDue),
                  numeric(data.calendarSummary.outflowDue) +
                    numeric(data.calendarSummary.inflowDue),
                ),
              },
              {
                label: "Overdue Items",
                value: money(numeric(data.calendarSummary.overdueAmount)),
                note: `${numeric(data.calendarSummary.overdueCount)} due dates already passed`,
                badge: numeric(data.calendarSummary.overdueAmount) ? "Past due" : "None",
                icon: AlertTriangle,
                tone: numeric(data.calendarSummary.overdueAmount) ? "rose" : "emerald",
                progress: financeShare(
                  numeric(data.calendarSummary.overdueAmount),
                  numeric(data.calendarSummary.outflowDue),
                ),
              },
            ]}
          />
        </div>
      )}

      <div className="mb-6">
        <ModuleGridSection
          tourId="finance-cashflow-modules"
          title="Cashflow & Calendar modules"
          description="The movement ledger, the operational due calendar and the cash-out breakdown."
          items={[
            {
              icon: <TrendingUp size={19} />,
              title: "Cashflow Ledger",
              route: "/department-accesses/finance-department/cashflow/ledger",
              description: "Month-by-month in and out, split by the ledger it came from",
              color: "#10B981",
              meta: "Ledger",
            },
            {
              icon: <CalendarDays size={19} />,
              title: "Payment Calendar",
              route: "/department-accesses/finance-department/cashflow/calendar",
              description: "Every open due date in and out, with the overdue ones flagged",
              color: "#F59E0B",
              meta: "Calendar",
            },
            {
              icon: <Building2 size={19} />,
              title: "Cash Out by Property / Unit",
              route: "/department-accesses/finance-department/cashflow/by-unit",
              description: "Landlord rent actually paid, grouped by the unit on the agreement",
              color: "#2563EB",
              meta: "By unit",
            },
          ]}
        />
      </div>

      {!isLoading ? (
        <>
          <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
            <DashboardSection
              dataTour="finance-cashflow-trend"
              title="Cash in versus cash out"
              subtitle="Twelve closed months of recognised money, not promises."
            >
              {data.months.length ? (
                <GroupedBarGraph
                  options={chartOptions}
                  series={[
                    {
                      name: "Cash in",
                      data: data.months.map((month) => numeric(month.inflow)),
                    },
                    {
                      name: "Cash out",
                      data: data.months.map((month) => numeric(month.outflow)),
                    },
                  ]}
                />
              ) : (
                <FinanceDashboardEmpty>
                  No cash movement in this window yet. Cashflow fills in as rent,
                  payroll, statutory deposits and expenses are recorded.
                </FinanceDashboardEmpty>
              )}
            </DashboardSection>
            <DashboardSection
              dataTour="finance-cashflow-mix"
              title="What the money leaves for"
              subtitle="Outflow mix over the same twelve months."
            >
              {outflowMix.some((entry) => entry.value > 0) ? (
                <DonutChart
                  centerLabel="Cash out"
                  labels={outflowMix.map((entry) => entry.label)}
                  series={outflowMix.map((entry) => entry.value)}
                  colors={["#2563EB", "#DC2626", "#F59E0B", "#7C3AED"]}
                  tooltipValue={outflowMix.map((entry) => money(entry.value))}
                  isMonetary
                  wrapLabels
                />
              ) : (
                <FinanceDashboardEmpty>
                  No outflow has been recorded in this window.
                </FinanceDashboardEmpty>
              )}
            </DashboardSection>
          </div>
          <DashboardSection
            dataTour="finance-cashflow-calendar"
            title="Next 45 days of due dates"
            subtitle="Open tenant rent in, and landlord rent, statutory filings and vendor bills out — soonest first."
            bodyClassName="max-h-[430px] overflow-y-auto p-0 max-lg:max-h-none"
          >
            {upcoming.length ? (
              <table className="phone-cards w-full table-fixed border-collapse text-left">
                <thead className="sticky top-0 z-10 bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                  <tr>
                    <th className="w-[15%] px-5 py-3">Due date</th>
                    <th className="w-[10%] px-3 py-3">Direction</th>
                    <th className="w-[16%] px-3 py-3">Category</th>
                    <th className="w-[27%] px-3 py-3">Party</th>
                    <th className="w-[16%] px-3 py-3">Amount</th>
                    <th className="w-[16%] px-5 py-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {upcoming.map((event, index) => (
                    <tr
                      key={event.id || index}
                      className={`text-[11px] text-slate-600 ${
                        event.overdue ? "bg-rose-50/40" : "bg-white"
                      }`}
                    >
                      <td data-label="Due date" className="truncate px-5 py-3">
                        <p className="font-pmedium text-slate-900">
                          {event.dateLabel || formatDashboardDate(event.date)}
                        </p>
                        {event.overdue ? (
                          <p className="text-[9px] uppercase tracking-wider text-rose-600">
                            Overdue
                          </p>
                        ) : null}
                      </td>
                      <td data-label="Direction" className="px-3 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[9px] uppercase tracking-wider ${
                            event.direction === "in"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {event.direction === "in" ? (
                            <ArrowDownRight size={10} />
                          ) : (
                            <ArrowUpRight size={10} />
                          )}
                          {event.direction === "in" ? "In" : "Out"}
                        </span>
                      </td>
                      <td data-label="Category" className="truncate px-3 py-3">
                        {prettyLabel(event.category || "Due")}
                      </td>
                      <td data-label="Party" className="truncate px-3 py-3">
                        <p className="truncate font-pmedium text-slate-900">
                          {event.title || "—"}
                        </p>
                        {event.party ? (
                          <p className="truncate text-[9px] uppercase tracking-wider text-slate-400">
                            {event.party}
                          </p>
                        ) : null}
                      </td>
                      <td data-label="Amount" className="truncate px-3 py-3 font-pmedium text-slate-900">
                        {money(numeric(event.amount))}
                      </td>
                      <td data-label="Status" className="truncate px-5 py-3 text-center">
                        <span
                          className={`rounded-full px-2 py-1 text-[9px] ${
                            event.overdue
                              ? "bg-rose-50 text-rose-700"
                              : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {event.status || "Pending"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <FinanceDashboardEmpty>
                Nothing is due in the next 45 days. Raise rent or record a filing
                and it appears here.
              </FinanceDashboardEmpty>
            )}
          </DashboardSection>
        </>
      ) : null}
    </FinanceDashboardFrame>
  );
}
