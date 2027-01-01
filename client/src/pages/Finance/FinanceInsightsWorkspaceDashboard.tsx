import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Building2,
  CalendarClock,
  Landmark,
  Ruler,
  TrendingUp,
} from "lucide-react";
import MetricCardGrid from "@/components/page/MetricCardGrid";
import ModuleGridSection from "@/components/page/ModuleGridSection";
import DonutChart from "@/components/graphs/DonutChart";
import GroupedBarGraph from "@/components/graphs/GroupedBarGraph";
import useWorkspacePreferences from "@/hooks/useWorkspacePreferences";
import { formatWorkspaceCurrency } from "@/lib/workspaceLocalization";
import insightsBannerImage from "@/assets/finance-dashboard-banner.png";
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
  mergeFinanceMonths,
  numeric,
  rows,
  sumFinanceSummaries,
  type FinanceRow,
  type FinanceUnitRead,
} from "./FinanceModuleDashboardShared";
import { isFounderFinanceRole } from "./FinanceManagementWorkspaceDashboard";
import {
  getFinanceCashflowProjection,
  getFinancePnlTrend,
  getUtilityMeters,
} from "@/services/financeOps";

type InsightsDashboardData = {
  trend: FinanceRow[];
  trendSummary: FinanceRow;
  projection: FinanceRow[];
  projectionSummary: FinanceRow;
  runRate: FinanceRow;
  utilityMonths: FinanceRow[];
  utilitySummary: FinanceRow;
};

const EMPTY: InsightsDashboardData = {
  trend: [],
  trendSummary: {},
  projection: [],
  projectionSummary: {},
  runRate: {},
  utilityMonths: [],
  utilitySummary: {},
};

async function fetchInsightsDashboard(read: FinanceUnitRead): Promise<{
  unitName?: string;
  data: InsightsDashboardData;
  failed: boolean;
}> {
  const scoped = read.workspaceId ? { workspaceId: read.workspaceId } : {};
  const results = await Promise.allSettled([
    getFinancePnlTrend({ months: 12, ...scoped }),
    getFinanceCashflowProjection({ months: 3, ...scoped }),
    getUtilityMeters(scoped),
  ]);
  const payload = (index: number): FinanceRow =>
    results[index].status === "fulfilled"
      ? ((results[index] as PromiseFulfilledResult<any>).value || {})
      : {};
  const trendPayload = payload(0);
  const projectionPayload = payload(1);
  const utilityPayload = payload(2);
  return {
    unitName: read.unitName,
    failed: results.some((result) => result.status === "rejected"),
    data: {
      trend: rows(trendPayload.months),
      trendSummary: trendPayload.summary || {},
      projection: rows(projectionPayload.months),
      projectionSummary: projectionPayload.summary || {},
      runRate: projectionPayload.runRate || {},
      utilityMonths: rows(utilityPayload.months),
      utilitySummary: utilityPayload.summary || {},
    },
  };
}

function mergeInsightsDashboards(
  perUnit: Array<{ unitName?: string; data: InsightsDashboardData }>,
): InsightsDashboardData {
  if (perUnit.length === 1) return perUnit[0].data;

  const trend = mergeFinanceMonths(perUnit.flatMap((unit) => unit.data.trend));
  const trendSummary = sumFinanceSummaries(
    perUnit.map((unit) => unit.data.trendSummary),
  );
  const projectionSummary = sumFinanceSummaries(
    perUnit.map((unit) => unit.data.projectionSummary),
  );
  const revenue = numeric(trendSummary.revenue);
  const netOperating = numeric(trendSummary.netOperating);
  const committedIn = numeric(projectionSummary.totalCommittedIn);
  const committedOut = numeric(projectionSummary.totalCommittedOut);
  return {
    trend,
    trendSummary: {
      ...trendSummary,
      margin: revenue ? Math.round((netOperating / revenue) * 100) : 0,
      avgMonthlyRevenue: trend.length ? revenue / trend.length : 0,
    },
    projection: mergeFinanceMonths(
      perUnit.flatMap((unit) => unit.data.projection),
    ),
    projectionSummary: {
      ...projectionSummary,
      coverageRatio: committedOut
        ? committedIn / committedOut
        : projectionSummary.coverageRatio ?? null,
    },
    runRate: sumFinanceSummaries(perUnit.map((unit) => unit.data.runRate)),
    utilityMonths: mergeFinanceMonths(
      perUnit.flatMap((unit) => unit.data.utilityMonths),
    ),
    utilitySummary: sumFinanceSummaries(
      perUnit.map((unit) => unit.data.utilitySummary),
    ),
  };
}

/**
 * Finance Insights workspace dashboard.
 *
 * Deliberately reads only the two read-models that answer "how did we do and
 * what is already committed": the cash-basis P&L trend and the committed-dues
 * projection. The forecast is never blended with a run-rate, because a combined
 * number cannot be reconciled back to a document — the run-rate stays a
 * separate tile.
 */
export default function FinanceInsightsWorkspaceDashboard() {
  const [data, setData] = useState<InsightsDashboardData>(EMPTY);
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
    Promise.all(reads.map((read) => fetchInsightsDashboard(read)))
      .then((perUnit) => {
        if (cancelled) return;
        setData(mergeInsightsDashboards(perUnit));
        if (perUnit.some((unit) => unit.failed)) {
          setLoadError(
            "Some finance insight data could not be refreshed. Available values are shown below.",
          );
        }
        setIsLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setData(EMPTY);
        setLoadError(
          "Finance insight data could not be refreshed. Available values are shown below.",
        );
        setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey, unitScope, isFounder, accessibleUnits.length, activeUnitId]);

  const refresh = useCallback(() => setRefreshKey((value) => value + 1), []);

  const costMix = useMemo(
    () => [
      {
        label: "Landlord rent",
        value: data.trend.reduce(
          (sum, month) => sum + numeric(month.landlordRent),
          0,
        ),
      },
      {
        label: "Payroll",
        value: data.trend.reduce((sum, month) => sum + numeric(month.payroll), 0),
      },
      {
        label: "Vendor bills",
        value: data.trend.reduce((sum, month) => sum + numeric(month.bills), 0),
      },
      {
        label: "Statutory",
        value: data.trend.reduce(
          (sum, month) => sum + numeric(month.statutory),
          0,
        ),
      },
    ],
    [data.trend],
  );

  const latestMonths = useMemo(
    () => [...data.trend].reverse().slice(0, 10),
    [data.trend],
  );

  const coverage =
    data.projectionSummary.coverageRatio === null ||
    data.projectionSummary.coverageRatio === undefined
      ? null
      : numeric(data.projectionSummary.coverageRatio);

  const activeMonths = data.trend
    .filter((month) => numeric(month.revenue) !== 0 || numeric(month.operatingCost) !== 0)
    .sort((left, right) => numeric(right.netOperating) - numeric(left.netOperating));
  const describeMonth = (month: FinanceRow) => {
    const result = numeric(month.netOperating);
    if (result === 0) return "broke even";
    return `recorded a net ${result < 0 ? "loss" : "profit"} of ${money(Math.abs(result))}`;
  };
  let trendSubtitle = "No recorded activity in this period.";
  if (activeMonths.length === 1) {
    const [month] = activeMonths;
    trendSubtitle = `Only ${month.periodLabel} had activity. It ${describeMonth(month)}.`;
  } else if (activeMonths.length > 1) {
    const best = activeMonths[0];
    const weakest = activeMonths[activeMonths.length - 1];
    trendSubtitle = `Best month ${best.periodLabel} (${money(numeric(best.netOperating))}) · weakest ${weakest.periodLabel} (${money(numeric(weakest.netOperating))}).`;
  }

  const chartOptions = {
    chart: { toolbar: { show: false }, fontFamily: "Poppins, sans-serif" },
    colors: ["#10B981", "#EF4444", "#2563EB"],
    dataLabels: { enabled: false },
    grid: { borderColor: "#E2E8F0", strokeDashArray: 4 },
    plotOptions: { bar: { borderRadius: 5, columnWidth: "52%" } },
    xaxis: {
      categories: data.trend.map((month) => String(month.periodLabel || "")),
      labels: {
        formatter: (label: string) => label.split(" ")[0],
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

  const utilityOptions = {
    chart: { toolbar: { show: false }, fontFamily: "Poppins, sans-serif" },
    colors: ["#7C3AED"],
    dataLabels: { enabled: false },
    grid: { borderColor: "#E2E8F0", strokeDashArray: 4 },
    plotOptions: { bar: { borderRadius: 5, columnWidth: "52%" } },
    xaxis: {
      categories: data.utilityMonths.map((month) =>
        String(month.periodLabel || ""),
      ),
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
    tooltip: { y: { formatter: (value: number) => money(value) } },
  };

  return (
    <FinanceDashboardFrame loadError={loadError} onRefresh={refresh}>
      <DashboardBanner
        dataTour="finance-insights-banner"
        title="Finance Insights"
        description="Cash-basis operating result month by month, cost mix, and the money already committed forward — the answer before the table."
        tags={["P&L Trend", "Forecast", "Cost Mix", "3-Year View"]}
        image={insightsBannerImage}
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
            tourId="finance-insights-stats"
            columns={4}
            cards={[
              {
                label: "Revenue (12 months)",
                value: money(numeric(data.trendSummary.revenue)),
                note: `Avg ${money(numeric(data.trendSummary.avgMonthlyRevenue))} a month`,
                badge: "12 months",
                icon: ArrowUpRight,
                tone: "emerald",
                progress: 100,
              },
              {
                label: "Operating Cost",
                value: money(numeric(data.trendSummary.operatingCost)),
                note: "Rent paid, payroll and bills",
                badge: `${financeShare(
                  numeric(data.trendSummary.operatingCost),
                  numeric(data.trendSummary.revenue),
                )}% of revenue`,
                icon: ArrowDownRight,
                tone: "rose",
                progress: financeShare(
                  numeric(data.trendSummary.operatingCost),
                  numeric(data.trendSummary.revenue),
                ),
              },
              {
                label: "Net Operating Result",
                value: money(numeric(data.trendSummary.netOperating)),
                note: "Cash basis, not accrual profit",
                badge: numeric(data.trendSummary.netOperating) >= 0 ? "Profit" : "Loss",
                icon: TrendingUp,
                tone: numeric(data.trendSummary.netOperating) >= 0 ? "emerald" : "rose",
                progress: financeShare(
                  Math.abs(numeric(data.trendSummary.netOperating)),
                  numeric(data.trendSummary.revenue),
                ),
              },
              {
                label: "Margin",
                value: `${numeric(data.trendSummary.margin)}%`,
                note: "Net result as a share of revenue",
                badge: "Margin",
                icon: BarChart3,
                tone: numeric(data.trendSummary.margin) >= 0 ? "blue" : "rose",
                progress: financeShare(numeric(data.trendSummary.margin), 100),
              },
              {
                label: "Committed Out",
                value: money(numeric(data.projectionSummary.totalCommittedOut)),
                note: "Next 3 months, documents only",
                badge: "Committed",
                icon: CalendarClock,
                tone: numeric(data.projectionSummary.totalCommittedOut) ? "amber" : "emerald",
                progress: financeShare(
                  numeric(data.projectionSummary.totalCommittedOut),
                  numeric(data.projectionSummary.totalCommittedOut) +
                    numeric(data.projectionSummary.totalCommittedIn),
                ),
              },
              {
                label: "Committed In",
                value: money(numeric(data.projectionSummary.totalCommittedIn)),
                note: "Unpaid rent already raised",
                badge: "Raised",
                icon: Landmark,
                tone: "cyan",
                progress: financeShare(
                  numeric(data.projectionSummary.totalCommittedIn),
                  numeric(data.projectionSummary.totalCommittedOut) +
                    numeric(data.projectionSummary.totalCommittedIn),
                ),
              },
              {
                label: "Coverage",
                value: coverage === null ? "—" : `${coverage}x`,
                note: `${numeric(data.projectionSummary.shortfallMonths)} shortfall months ahead`,
                badge:
                  coverage === null
                    ? "None"
                    : coverage >= 1
                      ? "Covered"
                      : "Short",
                icon: AlertTriangle,
                tone:
                  coverage !== null && coverage < 1
                    ? "rose"
                    : numeric(data.projectionSummary.shortfallMonths)
                      ? "amber"
                      : "emerald",
                progress: financeShare(coverage ?? 0, 2),
              },
              {
                label: "Run-rate Net",
                value: money(numeric(data.runRate.avgNet)),
                note: `${money(numeric(data.runRate.avgInflow))} in · ${money(numeric(data.runRate.avgOutflow))} out, 3-month avg`,
                badge: numeric(data.runRate.avgNet) >= 0 ? "Positive" : "Negative",
                icon: Building2,
                tone: numeric(data.runRate.avgNet) >= 0 ? "violet" : "rose",
                progress: financeShare(
                  Math.abs(numeric(data.runRate.avgNet)),
                  numeric(data.runRate.avgInflow) + numeric(data.runRate.avgOutflow),
                ),
              },
            ]}
          />
        </div>
      )}

      <div className="mb-6">
        <ModuleGridSection
          tourId="finance-insights-modules"
          title="Finance Insights modules"
          description="Each analysis below is also a direct entry point."
          items={[
            {
              icon: <TrendingUp size={19} />,
              title: "P&L Trend",
              route: "/department-accesses/finance-department/insights/trend",
              description: "Month-by-month revenue, cost, result and margin",
              color: "#10B981",
              meta: "Trend",
            },
            {
              icon: <CalendarClock size={19} />,
              title: "Committed Forecast",
              route: "/department-accesses/finance-department/insights/forecast",
              description: "What is already owed in and out over the next three months",
              color: "#F59E0B",
              meta: "Forecast",
            },
            {
              icon: <Building2 size={19} />,
              title: "Department View",
              route: "/department-accesses/finance-department/insights/departments",
              description: "Frozen department plans against the spend behind them",
              color: "#2563EB",
              meta: "Departments",
            },
            {
              icon: <BarChart3 size={19} />,
              title: "3-Year Snapshot",
              route: "/department-accesses/finance-department/insights/snapshot",
              description: "Fiscal-year comparison with occupancy context",
              color: "#7C3AED",
              meta: "3 years",
            },
            {
              icon: <Ruler size={19} />,
              title: "Space Metrics",
              route: "/department-accesses/finance-department/insights/space",
              description: "Revenue, cost and profit per sq ft, building by building",
              color: "#0D9488",
              meta: "Per sq ft",
            },
            {
              icon: <Building2 size={19} />,
              title: "Space Detail",
              route: "/department-accesses/finance-department/insights/spaces",
              description: "Per-unit area, occupant and revenue per sq ft",
              color: "#0891B2",
              meta: "Spaces",
            },
            {
              icon: <BarChart3 size={19} />,
              title: "Utility Meters",
              route: "/department-accesses/finance-department/insights/utilities",
              description: "Sub-meter readings, computed bills and monthly consumption",
              color: "#475569",
              meta: "Meters",
            },
          ]}
        />
      </div>

      {!isLoading ? (
        <>
          <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
            <DashboardSection
              dataTour="finance-insights-trend"
              title="Revenue, cost and net result"
              subtitle={trendSubtitle}
            >
              {data.trend.length ? (
                <GroupedBarGraph
                  options={chartOptions}
                  series={[
                    {
                      name: "Revenue",
                      data: data.trend.map((month) => numeric(month.revenue)),
                    },
                    {
                      name: "Operating cost",
                      data: data.trend.map((month) =>
                        numeric(month.operatingCost),
                      ),
                    },
                    {
                      name: "Net result",
                      data: data.trend.map((month) =>
                        numeric(month.netOperating),
                      ),
                    },
                  ]}
                />
              ) : (
                <FinanceDashboardEmpty>
                  No movement in this window yet.
                </FinanceDashboardEmpty>
              )}
            </DashboardSection>
            <DashboardSection
              dataTour="finance-insights-mix"
              title="Where the money goes"
              subtitle="Cost mix over the same window, split by the ledger it came from."
            >
              {costMix.some((entry) => entry.value > 0) ? (
                <DonutChart
                  centerLabel="Cost"
                  labels={costMix.map((entry) => entry.label)}
                  series={costMix.map((entry) => entry.value)}
                  colors={["#2563EB", "#DC2626", "#F59E0B", "#7C3AED"]}
                  tooltipValue={costMix.map((entry) => money(entry.value))}
                  isMonetary
                  wrapLabels
                />
              ) : (
                <FinanceDashboardEmpty>
                  No cost has been recorded in this window.
                </FinanceDashboardEmpty>
              )}
            </DashboardSection>
          </div>
          <div className="mb-4">
            <DashboardSection
              dataTour="finance-insights-utility"
              title="Utility billing by month"
              subtitle={`Computed from sub-meter reading deltas across ${numeric(data.utilitySummary.meterCount)} meters — units used × tariff plus the fixed charge, never a typed total.`}
            >
              {data.utilityMonths.length ? (
                <GroupedBarGraph
                  options={utilityOptions}
                  series={[
                    {
                      name: "Billed",
                      data: data.utilityMonths.map((month) =>
                        numeric(month.amount),
                      ),
                    },
                  ]}
                />
              ) : (
                <FinanceDashboardEmpty>
                  No utility bill yet. Record a meter reading to generate one.
                </FinanceDashboardEmpty>
              )}
            </DashboardSection>
          </div>
          <DashboardSection
            dataTour="finance-insights-table"
            title="Monthly operating result"
            subtitle="Latest ten months. Statutory deposits sit in cashflow but are excluded here — they are liabilities, not expenses."
            bodyClassName="max-h-[420px] overflow-y-auto p-0 max-lg:max-h-none"
          >
            {latestMonths.length ? (
              <table className="phone-cards w-full table-fixed border-collapse text-left">
                <thead className="sticky top-0 z-10 bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                  <tr>
                    <th className="w-[16%] px-5 py-3">Month</th>
                    <th className="w-[14%] px-3 py-3">Revenue</th>
                    <th className="w-[15%] px-3 py-3">Landlord rent</th>
                    <th className="w-[13%] px-3 py-3">Payroll</th>
                    <th className="w-[14%] px-3 py-3">Vendor bills</th>
                    <th className="w-[15%] px-3 py-3">Result</th>
                    <th className="w-[13%] px-3 py-3 text-right">Margin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {latestMonths.map((month) => (
                    <tr
                      key={month.periodKey}
                      className="bg-white text-[11px] text-slate-600"
                    >
                      <td data-label="Month" className="truncate px-5 py-3 font-pmedium text-slate-900">
                        {month.periodLabel}
                      </td>
                      <td data-label="Revenue" className="truncate px-3 py-3 text-emerald-700">
                        {money(numeric(month.revenue))}
                      </td>
                      <td data-label="Landlord rent" className="truncate px-3 py-3">
                        {money(numeric(month.landlordRent))}
                      </td>
                      <td data-label="Payroll" className="truncate px-3 py-3">
                        {money(numeric(month.payroll))}
                      </td>
                      <td data-label="Vendor bills" className="truncate px-3 py-3">
                        {money(numeric(month.bills))}
                      </td>
                      <td data-label="Result"
                        className={`truncate px-3 py-3 font-pmedium ${
                          numeric(month.netOperating) >= 0
                            ? "text-emerald-700"
                            : "text-rose-600"
                        }`}
                      >
                        {money(numeric(month.netOperating))}
                      </td>
                      <td data-label="Margin" className="truncate px-3 py-3 text-right">
                        {numeric(month.margin)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <FinanceDashboardEmpty>
                No operating result is available for this window.
              </FinanceDashboardEmpty>
            )}
          </DashboardSection>
        </>
      ) : null}
    </FinanceDashboardFrame>
  );
}
