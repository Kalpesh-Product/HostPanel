import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  TrendingDown,
  TrendingUp,
  Wallet,
  RefreshCw,
  CalendarClock,
  Download,
} from "lucide-react";
import { toast } from "sonner";
import PageFrame from "@/components/Pages/PageFrame";
import { TablePageSkeleton } from "@/components/ui/Skeleton";
import useWorkspacePreferences from "@/hooks/useWorkspacePreferences";
import { formatWorkspaceCurrency } from "@/lib/workspaceLocalization";
import { getFinanceCashflowProjection, getFinanceDepartmentProjection, getFinancePnlTrend } from "@/services/financeOps";
import { exportRowsAsCsv, type ExportColumn } from "@/utils/exportTable";

/**
 * Finance insights: month-by-month operating result and a forward view of
 * committed money.
 *
 * Two honesty rules drive this page:
 *  1. The P&L view is labelled CASH-BASIS operating result. HostPanel has no
 *     accrual engine, so presenting it as "net profit" would overstate what the
 *     data supports. Statutory deposits are shown but excluded from cost.
 *  2. The forecast contains ONLY committed documents (unpaid rent, landlord
 *     payables, statutory filings, vendor bills). The 3-month run-rate is shown
 *     separately as context — blending the two produces a number nobody can
 *     reconcile.
 */

type Tab = "trend" | "forecast" | "departments";

const errorMessage = (error: any, fallback: string) =>
  error?.response?.data?.message || error?.message || fallback;

export default function FinanceInsightsPage() {
  const preferences = useWorkspacePreferences();
  const money = (value: number) =>
    formatWorkspaceCurrency(Number(value || 0), preferences.currency, { maximumFractionDigits: 0 });

  const [tab, setTab] = useState<Tab>("trend");
  const [months, setMonths] = useState(6);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const [trendRows, setTrendRows] = useState<any[]>([]);
  const [trendSummary, setTrendSummary] = useState<any>({});

  const [projectionRows, setProjectionRows] = useState<any[]>([]);
  const [projectionSummary, setProjectionSummary] = useState<any>({});
  const [runRate, setRunRate] = useState<any>({});

  const [deptRows, setDeptRows] = useState<any[]>([]);
  const [deptSummary, setDeptSummary] = useState<any>({});

  // The department view reads frozen department plans, so it is loaded on its
  // own instead of mixing a plan/spend read into the ledger-based load().
  useEffect(() => {
    if (tab !== "departments") return;
    let cancelled = false;
    (async () => {
      setIsLoading(true);
      setError("");
      try {
        const data: any = await getFinanceDepartmentProjection();
        if (cancelled) return;
        setDeptRows(Array.isArray(data?.departments) ? data.departments : []);
        setDeptSummary(data?.summary || {});
      } catch (loadError: any) {
        if (!cancelled) setError(errorMessage(loadError, "Could not load the department view."));
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tab]);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      if (tab === "trend") {
        const data: any = await getFinancePnlTrend({ months });
        setTrendRows(Array.isArray(data?.months) ? data.months : []);
        setTrendSummary(data?.summary || {});
      } else {
        const data: any = await getFinanceCashflowProjection({ months: 3 });
        setProjectionRows(Array.isArray(data?.months) ? data.months : []);
        setProjectionSummary(data?.summary || {});
        setRunRate(data?.runRate || {});
      }
    } catch (loadError: any) {
      setError(errorMessage(loadError, "Could not load finance insights."));
    } finally {
      setIsLoading(false);
    }
  }, [tab, months]);

  useEffect(() => {
    void load();
  }, [load]);

  const statCards = useMemo(() => {
    if (tab === "trend") {
      return [
        {
          key: "revenue",
          label: "Revenue",
          value: money(Number(trendSummary.revenue || 0)),
          sub: `${money(Number(trendSummary.avgMonthlyRevenue || 0))} / month avg`,
          icon: TrendingUp,
          accent: "border-l-emerald-500",
          iconClass: "bg-emerald-50 text-emerald-600",
        },
        {
          key: "cost",
          label: "Operating Cost",
          value: money(Number(trendSummary.operatingCost || 0)),
          sub: "Landlord rent + payroll + bills",
          icon: TrendingDown,
          accent: "border-l-rose-500",
          iconClass: "bg-rose-50 text-rose-600",
        },
        {
          key: "net",
          label: "Operating Result",
          value: money(Number(trendSummary.netOperating || 0)),
          sub: `${trendSummary.margin ?? 0}% margin`,
          icon: Wallet,
          accent: Number(trendSummary.netOperating || 0) >= 0 ? "border-l-emerald-500" : "border-l-rose-500",
          iconClass:
            Number(trendSummary.netOperating || 0) >= 0
              ? "bg-emerald-50 text-emerald-600"
              : "bg-rose-50 text-rose-600",
        },
        {
          key: "ytd",
          label: "This Year",
          value: money(Number(trendSummary.ytdNet || 0)),
          sub: `${money(Number(trendSummary.ytdRevenue || 0))} revenue YTD`,
          icon: CalendarClock,
          accent: "border-l-blue-500",
          iconClass: "bg-blue-50 text-blue-600",
        },
      ];
    }

    return [
      {
        key: "in",
        label: "Committed In",
        value: money(Number(projectionSummary.totalCommittedIn || 0)),
        sub: "Unpaid tenant rent due",
        icon: ArrowDownRight,
        accent: "border-l-emerald-500",
        iconClass: "bg-emerald-50 text-emerald-600",
      },
      {
        key: "out",
        label: "Committed Out",
        value: money(Number(projectionSummary.totalCommittedOut || 0)),
        sub: "Rent, statutory and vendor bills",
        icon: ArrowUpRight,
        accent: "border-l-rose-500",
        iconClass: "bg-rose-50 text-rose-600",
      },
      {
        key: "net",
        label: "Net Committed",
        value: money(Number(projectionSummary.netCommitted || 0)),
        sub: `${projectionSummary.shortfallMonths ?? 0} months in shortfall`,
        icon: Wallet,
        accent: Number(projectionSummary.netCommitted || 0) >= 0 ? "border-l-emerald-500" : "border-l-rose-500",
        iconClass:
          Number(projectionSummary.netCommitted || 0) >= 0
            ? "bg-emerald-50 text-emerald-600"
            : "bg-rose-50 text-rose-600",
      },
      {
        key: "coverage",
        label: "Coverage",
        value: projectionSummary.coverageRatio === null || projectionSummary.coverageRatio === undefined
          ? "—"
          : `${projectionSummary.coverageRatio}x`,
        sub: "Committed in ÷ committed out",
        icon: AlertTriangle,
        accent: "border-l-amber-500",
        iconClass: "bg-amber-50 text-amber-600",
      },
    ];
  }, [tab, trendSummary, projectionSummary]);

  if (isLoading && !trendRows.length && !projectionRows.length) {
    return <TablePageSkeleton rows={6} columns={6} />;
  }

  return (
    <div className="p-2 lg:p-2.5 min-h-full text-[#0F172A] font-sans text-[12px]">
      <PageFrame>
        <div className="flex flex-col gap-4">
          {/* ── Header ── */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-1.5">
            <div>
              <h2 className="text-title font-pmedium text-primary uppercase flex items-center gap-1.5">
                Finance Insights
              </h2>
              <p className="text-xs font-pmedium text-slate-500 mt-1">
                Core Module | Month-by-month operating result and a forward view of committed money
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              {tab === "trend" ? (
                <div className="flex items-center gap-2 bg-white border border-slate-200 px-4 py-2.5 rounded-xl shadow-sm">
                  <CalendarClock size={18} className="text-[#2563EB]" />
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
              ) : null}
              <button
                type="button"
                onClick={() => {
                  const stamp = new Date().toISOString().slice(0, 10);
                  if (tab === "trend") {
                    const columns: ExportColumn[] = [
                      { header: "Month", key: "periodLabel", width: 1.2 },
                      { header: "Revenue", key: "revenue", width: 1 },
                      { header: "Operating cost", key: "operatingCost", width: 1 },
                      { header: "Net operating", key: "netOperating", width: 1 },
                      { header: "Margin %", key: "margin", width: 0.8 },
                    ];
                    if (!trendRows.length) {
                      toast.error("Nothing to export yet.");
                      return;
                    }
                    exportRowsAsCsv(`finance-pnl-trend-${stamp}`, columns, trendRows as Record<string, any>[]);
                    return;
                  }
                  if (tab === "forecast") {
                    const columns: ExportColumn[] = [
                      { header: "Month", key: "periodLabel", width: 1.2 },
                      { header: "Committed in", key: "committedIn", width: 1 },
                      { header: "Committed out", key: "committedOut", width: 1 },
                      { header: "Net committed", key: "netCommitted", width: 1 },
                      { header: "In items", key: "inItems", width: 0.8 },
                      { header: "Out items", key: "outItems", width: 0.8 },
                    ];
                    if (!projectionRows.length) {
                      toast.error("Nothing to export yet.");
                      return;
                    }
                    exportRowsAsCsv(`finance-forecast-${stamp}`, columns, projectionRows as Record<string, any>[]);
                    return;
                  }
                  const columns: ExportColumn[] = [
                    { header: "Department", key: "department", width: 1.6 },
                    { header: "Status", key: "status", width: 1 },
                    { header: "Planned", key: "plannedTotal", width: 1 },
                    { header: "Actual", key: "actualTotal", width: 1 },
                    { header: "Variance", key: "variance", width: 1 },
                    { header: "Utilisation %", key: "utilization", width: 1 },
                  ];
                  if (!deptRows.length) {
                    toast.error("Nothing to export yet.");
                    return;
                  }
                  exportRowsAsCsv(`finance-departments-${stamp}`, columns, deptRows as Record<string, any>[]);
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

          {/* ── Tabs ── */}
          <div className="overflow-x-auto overscroll-x-contain rounded-2xl border border-slate-100 bg-white p-1 shadow-sm [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="flex w-full min-w-max flex-nowrap gap-1.5" role="tablist" aria-label="Finance insight sections">
              {[
                { key: "trend" as Tab, label: "P&L Trend", icon: TrendingUp },
                { key: "forecast" as Tab, label: "Forecast", icon: CalendarClock },
                { key: "departments" as Tab, label: "Departments", icon: Wallet },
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
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 shrink-0">
            {statCards.map((card) => {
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

          {/* ── Trend table ── */}
          {tab === "trend" ? (
            <>
              <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[960px] border-collapse text-left">
                    <thead className="bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                      <tr>
                        <th className="px-5 py-3">Month</th>
                        <th className="px-3 py-3 text-right">Revenue</th>
                        <th className="px-3 py-3 text-right">Landlord rent</th>
                        <th className="px-3 py-3 text-right">Payroll</th>
                        <th className="px-3 py-3 text-right">Vendor bills</th>
                        <th className="px-3 py-3 text-right">Operating cost</th>
                        <th className="px-3 py-3 text-right">Result</th>
                        <th className="px-5 py-3 text-right">Margin</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {trendRows.map((row) => (
                        <tr key={row.periodKey} className="text-[11px] text-slate-600 hover:bg-slate-50/60">
                          <td className="px-5 py-3 font-pmedium text-slate-900">{row.periodLabel}</td>
                          <td className="px-3 py-3 text-right text-emerald-700">{money(row.revenue)}</td>
                          <td className="px-3 py-3 text-right">{money(row.landlordRent)}</td>
                          <td className="px-3 py-3 text-right">{money(row.payroll)}</td>
                          <td className="px-3 py-3 text-right">{money(row.bills)}</td>
                          <td className="px-3 py-3 text-right">{money(row.operatingCost)}</td>
                          <td
                            className={`px-3 py-3 text-right font-pmedium ${
                              row.netOperating >= 0 ? "text-emerald-700" : "text-rose-600"
                            }`}
                          >
                            {money(row.netOperating)}
                          </td>
                          <td className="px-5 py-3 text-right">{row.margin}%</td>
                        </tr>
                      ))}
                      {!trendRows.length ? (
                        <tr>
                          <td colSpan={8} className="px-5 py-10 text-center text-[11px] text-slate-400">
                            No movement in this window yet.
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-100 bg-white px-5 py-4 shadow-sm">
                <p className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500">Read this as</p>
                <p className="mt-1 text-[11px] text-slate-600">
                  Cash-basis operating result, not accrual profit: revenue is money recognised as received, costs are
                  rent, payroll and bills actually closed. Statutory deposits (GST/TDS/PF/ESI) appear in cashflow but are
                  excluded here because they are liabilities, not expenses.
                </p>
                {trendSummary.bestMonth || trendSummary.worstMonth ? (
                  <p className="mt-2 text-[11px] text-slate-500">
                    Best month: {trendSummary.bestMonth?.periodLabel || "—"} (
                    {money(Number(trendSummary.bestMonth?.netOperating || 0))}) · Weakest month:{" "}
                    {trendSummary.worstMonth?.periodLabel || "—"} (
                    {money(Number(trendSummary.worstMonth?.netOperating || 0))})
                  </p>
                ) : null}
              </div>
            </>
          ) : null}

          {/* ── Forecast table ── */}
          {tab === "forecast" ? (
            <>
              <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[900px] border-collapse text-left">
                    <thead className="bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                      <tr>
                        <th className="px-5 py-3">Month</th>
                        <th className="px-3 py-3 text-right">Committed in</th>
                        <th className="px-3 py-3 text-right">Committed out</th>
                        <th className="px-3 py-3 text-right">Net</th>
                        <th className="px-3 py-3 text-right">In items</th>
                        <th className="px-5 py-3 text-right">Out items</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {projectionRows.map((row) => (
                        <tr
                          key={row.periodKey}
                          className={`text-[11px] hover:bg-slate-50/60 ${row.isShortfall ? "bg-rose-50/40" : ""}`}
                        >
                          <td className="px-5 py-3 font-pmedium text-slate-900">{row.periodLabel}</td>
                          <td className="px-3 py-3 text-right text-emerald-700">{money(row.committedIn)}</td>
                          <td className="px-3 py-3 text-right text-rose-600">{money(row.committedOut)}</td>
                          <td
                            className={`px-3 py-3 text-right font-pmedium ${
                              row.netCommitted >= 0 ? "text-emerald-700" : "text-rose-600"
                            }`}
                          >
                            {money(row.netCommitted)}
                          </td>
                          <td className="px-3 py-3 text-right">{row.inItems}</td>
                          <td className="px-5 py-3 text-right">{row.outItems}</td>
                        </tr>
                      ))}
                      {!projectionRows.length ? (
                        <tr>
                          <td colSpan={6} className="px-5 py-10 text-center text-[11px] text-slate-400">
                            Nothing committed in the next three months — no unpaid rent, payables, filings or bills.
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  { label: "Run-rate in (3m avg)", value: money(Number(runRate.avgInflow || 0)) },
                  { label: "Run-rate out (3m avg)", value: money(Number(runRate.avgOutflow || 0)) },
                  { label: "Run-rate net (3m avg)", value: money(Number(runRate.avgNet || 0)) },
                ].map((item) => (
                  <div key={item.label} className="rounded-2xl border border-slate-100 bg-white px-5 py-4 shadow-sm">
                    <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">{item.label}</p>
                    <p className="mt-1 text-[14px] font-pmedium text-slate-900">{item.value}</p>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-slate-100 bg-white px-5 py-4 shadow-sm">
                <p className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500">What this forecast is</p>
                <p className="mt-1 text-[11px] text-slate-600">
                  Only documents that already exist: unpaid tenant rent, landlord payables, pending statutory filings and
                  unpaid vendor bills, bucketed by due month. The run-rate above is shown separately — combining a
                  projection with historical averages would produce a number nobody can reconcile against the ledger.
                </p>
              </div>
            </>
          ) : null}

          {/* ── Department plan vs spend ── */}
          {tab === "departments" ? (
            <>
              <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[880px] border-collapse text-left">
                    <thead className="bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                      <tr>
                        <th className="px-5 py-3">Department</th>
                        <th className="px-3 py-3">Plan status</th>
                        <th className="px-3 py-3 text-right">Planned</th>
                        <th className="px-3 py-3 text-right">Actual</th>
                        <th className="px-3 py-3 text-right">Variance</th>
                        <th className="px-5 py-3 text-right">Utilisation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {deptRows.map((row) => (
                        <tr
                          key={row.planId || row.department}
                          className={`text-[11px] hover:bg-slate-50/60 ${
                            Number(row.actualTotal || 0) > Number(row.plannedTotal || 0) + 0.009 ? "bg-rose-50/40" : ""
                          }`}
                        >
                          <td className="px-5 py-3 font-pmedium text-slate-900">{row.department}</td>
                          <td className="px-3 py-3 text-slate-500">{row.status || "—"}</td>
                          <td className="px-3 py-3 text-right">{money(Number(row.plannedTotal || 0))}</td>
                          <td className="px-3 py-3 text-right">{money(Number(row.actualTotal || 0))}</td>
                          <td
                            className={`px-3 py-3 text-right font-pmedium ${
                              Number(row.variance || 0) >= 0 ? "text-emerald-700" : "text-rose-600"
                            }`}
                          >
                            {money(Number(row.variance || 0))}
                          </td>
                          <td className="px-5 py-3 text-right">{Number(row.utilization || 0)}%</td>
                        </tr>
                      ))}
                      {!deptRows.length ? (
                        <tr>
                          <td colSpan={6} className="px-5 py-10 text-center text-[11px] text-slate-400">
                            No department plans on file yet. Once a department budget is created, its planned vs actual spend appears here.
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-100 bg-white px-5 py-4 shadow-sm">
                <p className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500">What this view is</p>
                <p className="mt-1 text-[11px] text-slate-600">
                  Planned budget against actual spend for each department, read from the frozen department plan for
                  {deptSummary?.fiscalYear ? ` FY ${deptSummary.fiscalYear}` : " the latest fiscal year on file"}. Red rows are
                  already over their planned budget. Nothing here is forecast — the workspace-level Forecast tab holds the
                  only forward-looking numbers, and it counts committed documents only.
                </p>
              </div>
            </>
          ) : null}
        </div>
      </PageFrame>
    </div>
  );
}
