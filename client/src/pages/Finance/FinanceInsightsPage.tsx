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
  Building2,
  Plus,
  X,
} from "lucide-react";
import { toast } from "sonner";
import PageFrame from "@/components/Pages/PageFrame";
import { TablePageSkeleton } from "@/components/ui/Skeleton";
import useWorkspacePreferences from "@/hooks/useWorkspacePreferences";
import { formatWorkspaceCurrency } from "@/lib/workspaceLocalization";
import {
  archiveUtilityMeter,
  createUtilityMeter,
  getFinanceCashflowProjection,
  getFinanceDepartmentProjection,
  getFinanceMultiYearSnapshot,
  getFinancePnlTrend,
  getFinanceSqftMetrics,
  getUtilityMeters,
  recordUtilityReading,
} from "@/services/financeOps";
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

type Tab = "trend" | "forecast" | "departments" | "snapshot" | "space";

const EMPTY_METER = {
  name: "",
  meterNumber: "",
  meterType: "Electricity",
  building: "",
  floor: "",
  unitLabel: "",
  ratePerUnit: "",
  fixedCharge: "",
  openingReading: "",
  readingUnit: "kWh",
};

const EMPTY_READING = { periodKey: "", currentReading: "", ratePerUnit: "", fixedCharge: "", readingDate: "", note: "" };

const errorMessage = (error: any, fallback: string) =>
  error?.response?.data?.message || error?.message || fallback;

export default function FinanceInsightsPage() {
  const preferences = useWorkspacePreferences();
  const money = (value: number) =>
    formatWorkspaceCurrency(Number(value || 0), preferences.currency, { maximumFractionDigits: 0 });
  const fieldClass =
    "w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[12px] font-pmedium text-slate-900 outline-none transition-all focus:border-[#2563EB] focus:bg-white";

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

  const [snapshotRows, setSnapshotRows] = useState<any[]>([]);
  const [snapshotOccupancy, setSnapshotOccupancy] = useState<any>({});
  const [snapshotSummary, setSnapshotSummary] = useState<any>({});

  const [spaceData, setSpaceData] = useState<any>({});
  const [utilityData, setUtilityData] = useState<any>({});
  const [utilityFy, setUtilityFy] = useState<number | null>(null);
  const [meterForm, setMeterForm] = useState<any>(null);
  const [readingForm, setReadingForm] = useState<any>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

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

  // 3-year fiscal snapshot — reads the income ledger and cost ledgers, so it is
  // loaded separately from the monthly trend.
  useEffect(() => {
    if (tab !== "snapshot") return;
    let cancelled = false;
    (async () => {
      setIsLoading(true);
      setError("");
      try {
        const data: any = await getFinanceMultiYearSnapshot({ years: 3 });
        if (cancelled) return;
        setSnapshotRows(Array.isArray(data?.rows) ? data.rows : []);
        setSnapshotOccupancy(data?.occupancy || {});
        setSnapshotSummary(data?.summary || {});
      } catch (loadError: any) {
        if (!cancelled) setError(errorMessage(loadError, "Could not load the 3-year snapshot."));
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tab, reloadToken]);

  // Space metrics + utility register share one load because the utilities block
  // sits under the per-sq-ft tables.
  useEffect(() => {
    if (tab !== "space") return;
    let cancelled = false;
    (async () => {
      setIsLoading(true);
      setError("");
      try {
        const [space, utilities]: any[] = await Promise.all([
          getFinanceSqftMetrics(),
          getUtilityMeters(utilityFy ? { fyStartYear: utilityFy } : undefined),
        ]);
        if (cancelled) return;
        setSpaceData(space || {});
        setUtilityData(utilities || {});
      } catch (loadError: any) {
        if (!cancelled) setError(errorMessage(loadError, "Could not load space and utility data."));
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tab, utilityFy, reloadToken]);

  const submitMeter = async () => {
    if (!meterForm) return;
    if (!String(meterForm.name || "").trim()) {
      toast.error("Meter name is required.");
      return;
    }
    setIsSaving(true);
    try {
      await createUtilityMeter({
        ...meterForm,
        ratePerUnit: Number(meterForm.ratePerUnit || 0),
        fixedCharge: Number(meterForm.fixedCharge || 0),
        openingReading: Number(meterForm.openingReading || 0),
      });
      toast.success("Meter added to the register.");
      setMeterForm(null);
      setReloadToken((token) => token + 1);
    } catch (saveError: any) {
      toast.error(errorMessage(saveError, "Could not add the meter."));
    } finally {
      setIsSaving(false);
    }
  };

  const submitReading = async () => {
    if (!readingForm?.meter?.id) return;
    setIsSaving(true);
    try {
      await recordUtilityReading(readingForm.meter.id, {
        periodKey: readingForm.periodKey,
        currentReading: Number(readingForm.currentReading || 0),
        ratePerUnit: readingForm.ratePerUnit === "" ? undefined : Number(readingForm.ratePerUnit),
        fixedCharge: readingForm.fixedCharge === "" ? undefined : Number(readingForm.fixedCharge),
        readingDate: readingForm.readingDate || undefined,
        note: readingForm.note,
      });
      toast.success("Reading recorded; bill computed from meter movement.");
      setReadingForm(null);
      setReloadToken((token) => token + 1);
    } catch (saveError: any) {
      toast.error(errorMessage(saveError, "Could not record this reading."));
    } finally {
      setIsSaving(false);
    }
  };

  const archiveMeter = async (meter: any) => {
    try {
      await archiveUtilityMeter(meter.id, true);
      toast.success("Meter archived; historic readings retained.");
      setReloadToken((token) => token + 1);
    } catch (saveError: any) {
      toast.error(errorMessage(saveError, "Could not archive this meter."));
    }
  };

  const load = useCallback(async () => {
    // The snapshot and space views own their fetches below; without this guard a
    // tab switch would also pull a forecast the user never asked for.
    if (tab === "snapshot" || tab === "space") return;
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
                  if (tab === "snapshot") {
                    const columns: ExportColumn[] = [
                      { header: "Fiscal year", key: "label", width: 1.2 },
                      { header: "Revenue", key: "revenue", width: 1 },
                      { header: "Landlord rent", key: "landlordRent", width: 1 },
                      { header: "Payroll", key: "payroll", width: 1 },
                      { header: "Vendor bills", key: "bills", width: 1 },
                      { header: "Operating result", key: "netOperating", width: 1 },
                      { header: "Margin %", key: "margin", width: 0.8 },
                    ];
                    if (!snapshotRows.length) {
                      toast.error("Nothing to export yet.");
                      return;
                    }
                    exportRowsAsCsv(`finance-3-year-${stamp}`, columns, snapshotRows as Record<string, any>[]);
                    return;
                  }
                  if (tab === "space") {
                    toast.error("Space metrics are exported from the unit master, not this view.");
                    return;
                  }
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
                onClick={() => {
                  setReloadToken((token) => token + 1);
                  void load();
                }}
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
                { key: "snapshot" as Tab, label: "3-Year Snapshot", icon: CalendarClock },
                { key: "space" as Tab, label: "Space & Utilities", icon: Building2 },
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

          {/* ── 3-year fiscal snapshot ── */}
          {tab === "snapshot" ? (
            <>
              <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[980px] border-collapse text-left">
                    <thead className="bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                      <tr>
                        <th className="px-5 py-3">Fiscal year</th>
                        <th className="px-3 py-3 text-right">Revenue</th>
                        <th className="px-3 py-3 text-right">Landlord rent</th>
                        <th className="px-3 py-3 text-right">Payroll</th>
                        <th className="px-3 py-3 text-right">Vendor bills</th>
                        <th className="px-3 py-3 text-right">Result</th>
                        <th className="px-3 py-3 text-right">Margin</th>
                        <th className="px-5 py-3 text-right">Revenue YoY</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {snapshotRows.map((row) => (
                        <tr key={row.fiscalYear} className="text-[11px] text-slate-600 hover:bg-slate-50/60">
                          <td className="px-5 py-3">
                            <p className="font-pmedium text-slate-900">{row.label}</p>
                            <p className="text-[9px] uppercase tracking-wider text-slate-400">
                              {row.isCurrent ? "In progress" : "Closed"}
                            </p>
                          </td>
                          <td className="px-3 py-3 text-right text-emerald-700">{money(Number(row.revenue || 0))}</td>
                          <td className="px-3 py-3 text-right">{money(Number(row.landlordRent || 0))}</td>
                          <td className="px-3 py-3 text-right">{money(Number(row.payroll || 0))}</td>
                          <td className="px-3 py-3 text-right">{money(Number(row.bills || 0))}</td>
                          <td
                            className={`px-3 py-3 text-right font-pmedium ${
                              Number(row.netOperating || 0) >= 0 ? "text-emerald-700" : "text-rose-600"
                            }`}
                          >
                            {money(Number(row.netOperating || 0))}
                          </td>
                          <td className="px-3 py-3 text-right">{row.margin}%</td>
                          <td className="px-5 py-3 text-right">
                            {row.revenueGrowthPct === null || row.revenueGrowthPct === undefined
                              ? "—"
                              : `${row.revenueGrowthPct}%`}
                          </td>
                        </tr>
                      ))}
                      {!snapshotRows.length ? (
                        <tr>
                          <td colSpan={8} className="px-5 py-10 text-center text-[11px] text-slate-400">
                            No ledger activity in the last three fiscal years.
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  {
                    label: "Revenue across years",
                    value: money(Number(snapshotSummary.totalRevenue || 0)),
                    sub: `${snapshotSummary.lossYears ?? 0} loss-making year(s)`,
                  },
                  {
                    label: "Best year",
                    value: snapshotSummary.bestYear?.label || "—",
                    sub: money(Number(snapshotSummary.bestYear?.netOperating || 0)),
                  },
                  {
                    label: "Occupancy (as of today)",
                    value: `${snapshotOccupancy.occupancyPct ?? 0}%`,
                    sub: `${Number(snapshotOccupancy.occupiedSqft || 0).toLocaleString("en-IN")} of ${Number(
                      snapshotOccupancy.measuredSqft || 0,
                    ).toLocaleString("en-IN")} sq ft let`,
                  },
                ].map((item) => (
                  <div key={item.label} className="rounded-2xl border border-slate-100 bg-white px-5 py-4 shadow-sm">
                    <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">{item.label}</p>
                    <p className="mt-1 text-[14px] font-pmedium text-slate-900">{item.value}</p>
                    <p className="mt-0.5 text-[10px] text-slate-400">{item.sub}</p>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-slate-100 bg-white px-5 py-4 shadow-sm">
                <p className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500">What this is</p>
                <p className="mt-1 text-[11px] text-slate-600">
                  Cash-basis operating result per Indian fiscal year (April–March), from the same ledgers as the P&L
                  trend. There is no projected year and no property valuation: HostPanel has no asset-valuation ledger,
                  so an appreciation figure would be invented. Occupancy is measured from the unit master and is shown
                  as of today, because assignment history is not stored.
                </p>
              </div>
            </>
          ) : null}

          {/* ── Space metrics + utility sub-meter billing ── */}
          {tab === "space" ? (
            <>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {[
                  {
                    key: "area",
                    label: "Measured Area",
                    value: `${Number(spaceData?.totals?.sqft || 0).toLocaleString("en-IN")} sq ft`,
                    sub: `${spaceData?.totals?.measuredCount ?? 0} of ${spaceData?.totals?.resourceCount ?? 0} spaces measured`,
                    accent: "border-l-blue-500",
                    iconClass: "bg-blue-50 text-blue-600",
                    icon: Building2,
                  },
                  {
                    key: "occupancy",
                    label: "Occupancy",
                    value: `${spaceData?.totals?.occupancyPct ?? 0}%`,
                    sub: `${Number(spaceData?.totals?.occupiedSqft || 0).toLocaleString("en-IN")} sq ft let`,
                    accent: "border-l-emerald-500",
                    iconClass: "bg-emerald-50 text-emerald-600",
                    icon: Building2,
                  },
                  {
                    key: "revenue",
                    label: "Revenue / sq ft",
                    value: money(Number(spaceData?.totals?.revenuePerSqft || 0)),
                    sub: "Tenant rent, last 12 months",
                    accent: "border-l-indigo-500",
                    iconClass: "bg-indigo-50 text-indigo-600",
                    icon: TrendingUp,
                  },
                  {
                    key: "profit",
                    label: "Profit / sq ft",
                    value: money(Number(spaceData?.totals?.profitPerSqft || 0)),
                    sub: "Rent less operating cost",
                    accent: Number(spaceData?.totals?.profitPerSqft || 0) >= 0 ? "border-l-emerald-500" : "border-l-rose-500",
                    iconClass:
                      Number(spaceData?.totals?.profitPerSqft || 0) >= 0
                        ? "bg-emerald-50 text-emerald-600"
                        : "bg-rose-50 text-rose-600",
                    icon: Wallet,
                  },
                ].map((card) => {
                  const Icon = card.icon;
                  return (
                    <div
                      key={card.key}
                      className={`flex items-center justify-between rounded-[2rem] border border-slate-100 bg-white p-5 shadow-sm transition-all hover:shadow-md border-l-4 ${card.accent}`}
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

              <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
                  <p className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500">Per building</p>
                  <p className="text-[10px] text-slate-400">Cost is a sq-ft allocation of real operating cost</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[980px] border-collapse text-left">
                    <thead className="bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                      <tr>
                        <th className="px-5 py-3">Building</th>
                        <th className="px-3 py-3 text-right">Area (sq ft)</th>
                        <th className="px-3 py-3 text-right">Occupancy</th>
                        <th className="px-3 py-3 text-right">Revenue</th>
                        <th className="px-3 py-3 text-right">Allocated cost</th>
                        <th className="px-3 py-3 text-right">Profit</th>
                        <th className="px-3 py-3 text-right">Rev / sq ft</th>
                        <th className="px-5 py-3 text-right">Profit / sq ft</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(spaceData?.buildings || []).map((row: any) => (
                        <tr key={row.name} className="text-[11px] text-slate-600 hover:bg-slate-50/60">
                          <td className="px-5 py-3">
                            <p className="font-pmedium text-slate-900">{row.name}</p>
                            <p className="text-[9px] uppercase tracking-wider text-slate-400">
                              {row.tenantCount} tenant(s) · {row.measuredCount}/{row.resourceCount} measured
                            </p>
                          </td>
                          <td className="px-3 py-3 text-right">{Number(row.sqft || 0).toLocaleString("en-IN")}</td>
                          <td className="px-3 py-3 text-right">{row.occupancyPct}%</td>
                          <td className="px-3 py-3 text-right text-emerald-700">{money(Number(row.revenue || 0))}</td>
                          <td className="px-3 py-3 text-right">{money(Number(row.allocatedExpense || 0))}</td>
                          <td
                            className={`px-3 py-3 text-right font-pmedium ${
                              Number(row.profit || 0) >= 0 ? "text-emerald-700" : "text-rose-600"
                            }`}
                          >
                            {money(Number(row.profit || 0))}
                          </td>
                          <td className="px-3 py-3 text-right">{money(Number(row.revenuePerSqft || 0))}</td>
                          <td className="px-5 py-3 text-right">{money(Number(row.profitPerSqft || 0))}</td>
                        </tr>
                      ))}
                      {!(spaceData?.buildings || []).length ? (
                        <tr>
                          <td colSpan={8} className="px-5 py-10 text-center text-[11px] text-slate-400">
                            No spaces with a recorded area yet. Add area (sq ft) on the unit master to unlock per-sq-ft
                            reporting.
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
                  <p className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500">Spaces</p>
                  <p className="text-[10px] text-slate-400">Revenue split across a tenant's spaces by area</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[900px] border-collapse text-left">
                    <thead className="bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                      <tr>
                        <th className="px-5 py-3">Space</th>
                        <th className="px-3 py-3">Building</th>
                        <th className="px-3 py-3">Floor / wing</th>
                        <th className="px-3 py-3 text-right">Area (sq ft)</th>
                        <th className="px-3 py-3">Occupant</th>
                        <th className="px-3 py-3 text-right">Revenue (12m)</th>
                        <th className="px-5 py-3 text-right">Rev / sq ft</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(spaceData?.spaces || []).slice(0, 100).map((row: any) => (
                        <tr key={row.id || row.name} className="text-[11px] text-slate-600 hover:bg-slate-50/60">
                          <td className="px-5 py-3">
                            <p className="font-pmedium text-slate-900">{row.name}</p>
                            <p className="text-[9px] uppercase tracking-wider text-slate-400">
                              {row.type} {row.code ? `· ${row.code}` : ""}
                            </p>
                          </td>
                          <td className="px-3 py-3">{row.building}</td>
                          <td className="px-3 py-3">{[row.floor, row.wing].filter(Boolean).join(" · ") || "—"}</td>
                          <td className="px-3 py-3 text-right">
                            {row.sqft > 0 ? Number(row.sqft).toLocaleString("en-IN") : "Not measured"}
                          </td>
                          <td className="px-3 py-3">{row.tenantLabel || "Vacant"}</td>
                          <td className="px-3 py-3 text-right">{money(Number(row.revenue || 0))}</td>
                          <td className="px-5 py-3 text-right">
                            {row.sqft > 0 ? money(Number(row.revenuePerSqft || 0)) : "—"}
                          </td>
                        </tr>
                      ))}
                      {!(spaceData?.spaces || []).length ? (
                        <tr>
                          <td colSpan={7} className="px-5 py-10 text-center text-[11px] text-slate-400">
                            No spaces on the unit master yet.
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
              </div>

              {(spaceData?.unmeasured || []).length ? (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4">
                  <p className="text-[10px] font-pmedium uppercase tracking-widest text-amber-700">
                    {spaceData.unmeasured.length} space(s) without an area
                  </p>
                  <p className="mt-1 text-[11px] text-amber-800">
                    Per-sq-ft figures exclude these because the area is unknown — it is never guessed from seat count.
                    Record area on each unit to include it:{" "}
                    {spaceData.unmeasured.map((row: any) => row.name).join(", ")}
                  </p>
                </div>
              ) : null}

              {/* ── Utility sub-meter billing ── */}
              <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
                <div className="flex flex-col gap-2 border-b border-slate-100 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500">
                      Utility &amp; energy billing
                    </p>
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      Reading deltas become the bill: units used × tariff + fixed charge.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={utilityFy ?? utilityData?.fiscalYear?.startYear ?? ""}
                      onChange={(event) => setUtilityFy(Number(event.target.value))}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] font-pmedium text-slate-700 shadow-sm outline-none"
                    >
                      {(utilityData?.fiscalYear?.startYears || []).map((option: any) => (
                        <option key={option.startYear} value={option.startYear}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setMeterForm({ ...EMPTY_METER })}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-3 py-2 text-[10px] font-pmedium uppercase tracking-wider text-white shadow-sm hover:bg-primary/95"
                    >
                      <Plus size={13} /> Meter
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 px-5 py-4 md:grid-cols-4">
                  {[
                    { label: "Meters", value: String(utilityData?.summary?.meterCount ?? 0), sub: `${utilityData?.summary?.activeCount ?? 0} active` },
                    { label: "Units consumed", value: Number(utilityData?.summary?.unitsConsumed || 0).toLocaleString("en-IN"), sub: utilityData?.fiscalYear?.label || "" },
                    { label: "Billed", value: money(Number(utilityData?.summary?.billedAmount || 0)), sub: "Computed from readings" },
                    { label: "No readings", value: String(utilityData?.summary?.metersWithoutReadings ?? 0), sub: "Meters awaiting first reading" },
                  ].map((item) => (
                    <div key={item.label} className="rounded-xl border border-slate-100 bg-slate-50/60 px-4 py-3">
                      <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">{item.label}</p>
                      <p className="mt-0.5 text-[13px] font-pmedium text-slate-900">{item.value}</p>
                      <p className="text-[9px] text-slate-400">{item.sub}</p>
                    </div>
                  ))}
                </div>

                <div className="overflow-x-auto border-t border-slate-100">
                  <table className="w-full min-w-[980px] border-collapse text-left">
                    <thead className="bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                      <tr>
                        <th className="px-5 py-3">Meter</th>
                        <th className="px-3 py-3">Type</th>
                        <th className="px-3 py-3">Location</th>
                        <th className="px-3 py-3 text-right">Tariff</th>
                        <th className="px-3 py-3 text-right">Last reading</th>
                        <th className="px-3 py-3 text-right">Units ({utilityData?.fiscalYear?.label || "FY"})</th>
                        <th className="px-3 py-3 text-right">Billed</th>
                        <th className="px-5 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(utilityData?.meters || []).map((meter: any) => (
                        <tr key={meter.id} className="text-[11px] text-slate-600 hover:bg-slate-50/60">
                          <td className="px-5 py-3">
                            <p className="font-pmedium text-slate-900">{meter.name}</p>
                            <p className="text-[9px] uppercase tracking-wider text-slate-400">
                              {meter.meterNumber || meter.meterKey}
                              {meter.isActive ? "" : " · archived"}
                            </p>
                          </td>
                          <td className="px-3 py-3">{meter.meterType}</td>
                          <td className="px-3 py-3">
                            {[meter.building, meter.floor, meter.unitLabel].filter(Boolean).join(" · ") || "—"}
                          </td>
                          <td className="px-3 py-3 text-right">
                            {money(Number(meter.ratePerUnit || 0))} / {meter.readingUnit}
                          </td>
                          <td className="px-3 py-3 text-right">
                            {meter.lastReading
                              ? `${Number(meter.lastReading.currentReading).toLocaleString("en-IN")} (${meter.lastReading.periodLabel})`
                              : "—"}
                          </td>
                          <td className="px-3 py-3 text-right">{Number(meter.totals?.unitsConsumed || 0).toLocaleString("en-IN")}</td>
                          <td className="px-3 py-3 text-right font-pmedium text-slate-900">
                            {money(Number(meter.totals?.amount || 0))}
                          </td>
                          <td className="px-5 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setReadingForm({
                                    meter,
                                    ...EMPTY_READING,
                                    ratePerUnit: meter.ratePerUnit,
                                    fixedCharge: meter.fixedCharge,
                                  })
                                }
                                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[9px] font-pmedium uppercase tracking-wider text-slate-600 hover:border-blue-200 hover:text-blue-700"
                              >
                                Reading
                              </button>
                              {meter.isActive ? (
                                <button
                                  type="button"
                                  onClick={() => void archiveMeter(meter)}
                                  className="rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-[9px] font-pmedium uppercase tracking-wider text-rose-600 hover:bg-rose-50"
                                >
                                  Archive
                                </button>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      ))}
                      {!(utilityData?.meters || []).length ? (
                        <tr>
                          <td colSpan={8} className="px-5 py-10 text-center text-[11px] text-slate-400">
                            No meters yet. Add a meter, then record its monthly reading to generate a bill.
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
                <div className="border-b border-slate-100 px-5 py-3">
                  <p className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500">
                    Consumption &amp; billing by month
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] border-collapse text-left">
                    <thead className="bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                      <tr>
                        <th className="px-5 py-3">Month</th>
                        <th className="px-3 py-3 text-right">Units</th>
                        <th className="px-3 py-3 text-right">Billed</th>
                        <th className="px-5 py-3 text-right">Readings</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(utilityData?.months || []).map((row: any) => (
                        <tr key={row.periodKey} className="text-[11px] text-slate-600 hover:bg-slate-50/60">
                          <td className="px-5 py-3 font-pmedium text-slate-900">{row.periodLabel}</td>
                          <td className="px-3 py-3 text-right">{Number(row.unitsConsumed || 0).toLocaleString("en-IN")}</td>
                          <td className="px-3 py-3 text-right">{money(Number(row.amount || 0))}</td>
                          <td className="px-5 py-3 text-right">{row.meterCount}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-100 bg-white px-5 py-4 shadow-sm">
                <p className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500">How these numbers are built</p>
                <p className="mt-1 text-[11px] text-slate-600">
                  Revenue per sq ft is tenant rent from the income ledger for the last 12 months, split across a
                  tenant's spaces by measured area. Operating cost has no per-building cost centre in the ledger, so
                  the cost shown per building is a sq-ft-proportional allocation of real company-wide cost — it is an
                  allocation, not a ledger fact. Utility bills are computed from meter movement for the selected
                  fiscal year; nothing is typed in as a total.
                </p>
              </div>

              {meterForm ? (
                <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/40 p-4">
                  <div className="w-full max-w-xl rounded-2xl bg-white p-5 shadow-xl">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[13px] font-pmedium text-slate-900">Add utility meter</p>
                        <p className="text-[10px] text-slate-400">Tariff here is only the default for future readings.</p>
                      </div>
                      <button type="button" onClick={() => setMeterForm(null)} className="text-slate-400 hover:text-slate-700">
                        <X size={16} />
                      </button>
                    </div>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <label className="space-y-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                        Name
                        <input
                          value={meterForm.name}
                          onChange={(event) => setMeterForm({ ...meterForm, name: event.target.value })}
                          className={fieldClass}
                          placeholder="Tower A main meter"
                        />
                      </label>
                      <label className="space-y-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                        Meter number
                        <input
                          value={meterForm.meterNumber}
                          onChange={(event) => setMeterForm({ ...meterForm, meterNumber: event.target.value })}
                          className={fieldClass}
                        />
                      </label>
                      <label className="space-y-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                        Type
                        <select
                          value={meterForm.meterType}
                          onChange={(event) =>
                            setMeterForm({
                              ...meterForm,
                              meterType: event.target.value,
                              readingUnit: event.target.value === "Water" ? "kL" : "kWh",
                            })
                          }
                          className={fieldClass}
                        >
                          {["Electricity", "Water", "Gas", "Other"].map((type) => (
                            <option key={type} value={type}>
                              {type}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                        Building
                        <input
                          value={meterForm.building}
                          onChange={(event) => setMeterForm({ ...meterForm, building: event.target.value })}
                          className={fieldClass}
                        />
                      </label>
                      <label className="space-y-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                        Floor / wing
                        <input
                          value={meterForm.floor}
                          onChange={(event) => setMeterForm({ ...meterForm, floor: event.target.value })}
                          className={fieldClass}
                        />
                      </label>
                      <label className="space-y-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                        Unit label
                        <input
                          value={meterForm.unitLabel}
                          onChange={(event) => setMeterForm({ ...meterForm, unitLabel: event.target.value })}
                          className={fieldClass}
                        />
                      </label>
                      <label className="space-y-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                        Tariff per unit
                        <input
                          type="number"
                          value={meterForm.ratePerUnit}
                          onChange={(event) => setMeterForm({ ...meterForm, ratePerUnit: event.target.value })}
                          className={fieldClass}
                        />
                      </label>
                      <label className="space-y-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                        Fixed charge
                        <input
                          type="number"
                          value={meterForm.fixedCharge}
                          onChange={(event) => setMeterForm({ ...meterForm, fixedCharge: event.target.value })}
                          className={fieldClass}
                        />
                      </label>
                      <label className="space-y-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                        Opening reading
                        <input
                          type="number"
                          value={meterForm.openingReading}
                          onChange={(event) => setMeterForm({ ...meterForm, openingReading: event.target.value })}
                          className={fieldClass}
                        />
                      </label>
                      <label className="space-y-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                        Unit of measure
                        <input
                          value={meterForm.readingUnit}
                          onChange={(event) => setMeterForm({ ...meterForm, readingUnit: event.target.value })}
                          className={fieldClass}
                        />
                      </label>
                    </div>
                    <div className="mt-5 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setMeterForm(null)}
                        className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-[10px] font-pmedium uppercase tracking-wider text-slate-600"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => void submitMeter()}
                        className="rounded-xl bg-[#2563EB] px-4 py-2 text-[10px] font-pmedium uppercase tracking-wider text-white disabled:opacity-60"
                      >
                        {isSaving ? "Saving…" : "Add meter"}
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}

              {readingForm ? (
                <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/40 p-4">
                  <div className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[13px] font-pmedium text-slate-900">Record reading — {readingForm.meter.name}</p>
                        <p className="text-[10px] text-slate-400">
                          Bill = (current − previous) × tariff + fixed charge. Readings never move backwards.
                        </p>
                      </div>
                      <button type="button" onClick={() => setReadingForm(null)} className="text-slate-400 hover:text-slate-700">
                        <X size={16} />
                      </button>
                    </div>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <label className="space-y-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                        Billing period
                        <input
                          type="month"
                          value={readingForm.periodKey}
                          onChange={(event) => setReadingForm({ ...readingForm, periodKey: event.target.value })}
                          className={fieldClass}
                        />
                      </label>
                      <label className="space-y-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                        Current reading
                        <input
                          type="number"
                          value={readingForm.currentReading}
                          onChange={(event) => setReadingForm({ ...readingForm, currentReading: event.target.value })}
                          className={fieldClass}
                        />
                      </label>
                      <label className="space-y-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                        Tariff per unit
                        <input
                          type="number"
                          value={readingForm.ratePerUnit}
                          onChange={(event) => setReadingForm({ ...readingForm, ratePerUnit: event.target.value })}
                          className={fieldClass}
                        />
                      </label>
                      <label className="space-y-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                        Fixed charge
                        <input
                          type="number"
                          value={readingForm.fixedCharge}
                          onChange={(event) => setReadingForm({ ...readingForm, fixedCharge: event.target.value })}
                          className={fieldClass}
                        />
                      </label>
                      <label className="space-y-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                        Reading date
                        <input
                          type="date"
                          value={readingForm.readingDate}
                          onChange={(event) => setReadingForm({ ...readingForm, readingDate: event.target.value })}
                          className={fieldClass}
                        />
                      </label>
                      <label className="space-y-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                        Note
                        <input
                          value={readingForm.note}
                          onChange={(event) => setReadingForm({ ...readingForm, note: event.target.value })}
                          className={fieldClass}
                        />
                      </label>
                    </div>
                    <div className="mt-5 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setReadingForm(null)}
                        className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-[10px] font-pmedium uppercase tracking-wider text-slate-600"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => void submitReading()}
                        className="rounded-xl bg-[#2563EB] px-4 py-2 text-[10px] font-pmedium uppercase tracking-wider text-white disabled:opacity-60"
                      >
                        {isSaving ? "Saving…" : "Record reading"}
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}
            </>
          ) : null}
        </div>
      </PageFrame>
    </div>
  );
}
